import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

const allowed = ["ADMIN", "SUPER_ADMIN", "FINANCE_MANAGER"];

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!allowed.includes(actor.role)) return NextResponse.json({ error: "Only finance-authorized staff can pay creators." }, { status: 403 });
  const { id } = await context.params;

  const collaboration = await prisma.collaboration.findUnique({
    where: { id },
    select: {
      id: true, status: true, agreedAmount: true,
      creatorProfileId: true,
      creatorProfile: { select: { userId: true, displayName: true } },
      campaign: { select: { title: true } },
      pricing: { select: { creatorCompensation: true, creatorPlatformFee: true } },
      deliverables: { select: { id: true, assetUrl: true } },
    },
  });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  if (collaboration.status !== "READY_FOR_PAYOUT") return NextResponse.json({ error: "Record and finalize all deliverable URLs before paying the creator." }, { status: 409 });
  if (!collaboration.pricing) return NextResponse.json({ error: "Collaboration pricing has not been finalized." }, { status: 409 });
  if (!collaboration.deliverables.length || collaboration.deliverables.some(item => !item.assetUrl)) return NextResponse.json({ error: "Every required deliverable must have a saved published URL before payout." }, { status: 409 });

  const gross = collaboration.pricing.creatorCompensation;
  const creatorFee = collaboration.pricing.creatorPlatformFee;
  const payout = gross - creatorFee;
  if (!Number.isSafeInteger(payout) || payout <= 0) return NextResponse.json({ error: "Creator payout amount is invalid. Review collaboration pricing." }, { status: 409 });

  try {
    const result = await prisma.$transaction(async tx => {
      const changed = await tx.collaboration.updateMany({ where: { id, status: "READY_FOR_PAYOUT" }, data: { status: "COMPLETED" } });
      if (changed.count !== 1) throw new Error("STATE_CHANGED");
      const wallet = await tx.wallet.upsert({
        where: { creatorProfileId: collaboration.creatorProfileId },
        create: { creatorProfileId: collaboration.creatorProfileId, balance: payout },
        update: { balance: { increment: payout } },
        select: { id: true, balance: true },
      });
      const transaction = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id, amount: payout, direction: "CREDIT", type: "COLLABORATION_PAYOUT",
          status: "COMPLETED", note: "Creator payout for " + collaboration.campaign.title,
          reference: id, collaborationId: id, actorId: actor.id,
        },
        select: { id: true, amount: true, type: true, direction: true, createdAt: true },
      });
      await tx.collaborationEvent.create({ data: { collaborationId: id, actorId: actor.id, action: "CREATOR_PAYOUT_PAID", message: "Creator wallet credited by authorized Buildin staff.", metadata: { amount: payout, walletId: wallet.id, transactionId: transaction.id, creatorFee } } });
      await tx.auditLog.create({ data: { actorId: actor.id, action: "CREATOR_PAYOUT_PAID", entityType: "Collaboration", entityId: id, metadata: { amount: payout, creatorFee, walletId: wallet.id, transactionId: transaction.id } } });
      await tx.notification.create({ data: { userId: collaboration.creatorProfile.userId, type: "COLLABORATION_PAYOUT", title: "Creator payout received", body: "₹" + payout.toLocaleString("en-IN") + " has been credited to your Buildin wallet for " + collaboration.campaign.title + ".", href: "/dashboard/creator" } });
      return { walletBalance: wallet.balance, transaction, payout };
    });
    return NextResponse.json({ success: true, status: "COMPLETED", ...result });
  } catch (error) {
    if (error instanceof Error && error.message === "STATE_CHANGED") return NextResponse.json({ error: "This collaboration was already paid or its state changed. Refresh before retrying." }, { status: 409 });
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return NextResponse.json({ error: "A payout transaction already exists for this collaboration." }, { status: 409 });
    throw error;
  }
}
