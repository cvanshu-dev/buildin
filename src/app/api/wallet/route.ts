import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.role === "BRAND") {
    const membership = await prisma.brandMember.findFirst({ where: { userId: user.id, title: "Owner" }, select: { brandId: true, brand: { select: { name: true } } } });
    if (!membership) return NextResponse.json({ error: "Brand owner access required." }, { status: 403 });
    const wallet = await prisma.wallet.upsert({ where: { brandId: membership.brandId }, create: { brandId: membership.brandId }, update: {}, include: { transactions: { orderBy: { createdAt: "desc" }, take: 30 } } });
    const collaborations = await prisma.collaboration.findMany({
      where: { campaign: { brandId: membership.brandId }, status: { in: ["READY_TO_START", "ACTIVE", "COMPLETED"] }, agreedAmount: { not: null } },
      orderBy: { updatedAt: "desc" }, take: 100,
      select: { id: true, status: true, agreedAmount: true, campaign: { select: { title: true } }, creatorProfile: { select: { displayName: true } }, },
    });
    const paidIds = await prisma.walletTransaction.findMany({ where: { walletId: wallet.id, type: "COLLABORATION_PAYMENT", direction: "DEBIT" }, select: { collaborationId: true } });
    const paid = new Set(paidIds.map(x => x.collaborationId));
    return NextResponse.json({ role: "BRAND", ownerName: membership.brand.name, wallet: { id: wallet.id, balance: wallet.balance, currency: wallet.currency }, transactions: wallet.transactions, collaborations: collaborations.filter(c => !paid.has(c.id)) });
  }

  if (user.role === "CREATOR") {
    const profile = await prisma.creatorProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!profile) return NextResponse.json({ error: "Creator profile not found." }, { status: 404 });
    const wallet = await prisma.wallet.upsert({ where: { creatorProfileId: profile.id }, create: { creatorProfileId: profile.id }, update: {}, include: { transactions: { orderBy: { createdAt: "desc" }, take: 30 } } });
    const earned = await prisma.walletTransaction.aggregate({ where: { walletId: wallet.id, direction: "CREDIT", type: "COLLABORATION_PAYMENT" }, _sum: { amount: true } });
    const paidOut = await prisma.walletTransaction.aggregate({ where: { walletId: wallet.id, direction: "DEBIT", type: "MANUAL_PAYOUT" }, _sum: { amount: true } });
    return NextResponse.json({ role: "CREATOR", wallet: { id: wallet.id, balance: wallet.balance, currency: wallet.currency, lifetimeEarned: earned._sum.amount ?? 0, lifetimePaidOut: paidOut._sum.amount ?? 0 }, transactions: wallet.transactions });
  }

  return NextResponse.json({ error: "Wallet is available to brand and creator accounts." }, { status: 403 });
}

const paymentSchema = z.object({ collaborationId: z.string().min(1).max(100) });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "BRAND") return NextResponse.json({ error: "Only brands can pay creators from this wallet." }, { status: 403 });
  const parsed = paymentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid collaboration." }, { status: 400 });
  const membership = await prisma.brandMember.findFirst({ where: { userId: user.id, title: "Owner" }, select: { brandId: true } });
  if (!membership) return NextResponse.json({ error: "Brand owner access required." }, { status: 403 });

  try {
    const result = await prisma.$transaction(async tx => {
      const collab = await tx.collaboration.findFirst({
        where: { id: parsed.data.collaborationId, campaign: { brandId: membership.brandId }, status: { in: ["READY_TO_START", "ACTIVE", "COMPLETED"] }, agreedAmount: { not: null } },
        select: { id: true, agreedAmount: true, campaign: { select: { title: true } }, creatorProfile: { select: { id: true, userId: true, displayName: true } } },
      });
      if (!collab || collab.agreedAmount == null) throw new Error("COLLABORATION_NOT_PAYABLE");
      const brandWallet = await tx.wallet.upsert({ where: { brandId: membership.brandId }, create: { brandId: membership.brandId }, update: {} });
      const creatorWallet = await tx.wallet.upsert({ where: { creatorProfileId: collab.creatorProfile.id }, create: { creatorProfileId: collab.creatorProfile.id }, update: {} });
      const existing = await tx.walletTransaction.findFirst({ where: { walletId: brandWallet.id, collaborationId: collab.id, type: "COLLABORATION_PAYMENT", direction: "DEBIT" } });
      if (existing) throw new Error("ALREADY_PAID");
      const debit = await tx.wallet.updateMany({ where: { id: brandWallet.id, balance: { gte: collab.agreedAmount } }, data: { balance: { decrement: collab.agreedAmount } } });
      if (debit.count !== 1) throw new Error("INSUFFICIENT_BALANCE");
      await tx.wallet.update({ where: { id: creatorWallet.id }, data: { balance: { increment: collab.agreedAmount } } });
      await tx.walletTransaction.createMany({ data: [
        { walletId: brandWallet.id, amount: collab.agreedAmount, direction: "DEBIT", type: "COLLABORATION_PAYMENT", status: "COMPLETED", collaborationId: collab.id, actorId: user.id, note: "Payment to creator for " + collab.campaign.title },
        { walletId: creatorWallet.id, amount: collab.agreedAmount, direction: "CREDIT", type: "COLLABORATION_PAYMENT", status: "COMPLETED", collaborationId: collab.id, actorId: user.id, note: "Payment received for " + collab.campaign.title },
      ] });
      await tx.notification.create({ data: { userId: collab.creatorProfile.userId, type: "WALLET_CREDITED", title: "Wallet credited", body: "₹" + collab.agreedAmount.toLocaleString("en-IN") + " has been added to your Buildin wallet for " + collab.campaign.title + ". Buildin will transfer it to your bank account manually.", href: "/dashboard/creator" } });
      await tx.auditLog.create({ data: { actorId: user.id, action: "WALLET_COLLABORATION_PAYMENT", entityType: "Collaboration", entityId: collab.id, metadata: { amount: collab.agreedAmount, brandWalletId: brandWallet.id, creatorWalletId: creatorWallet.id } } });
      return { amount: collab.agreedAmount };
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const errors: Record<string, string> = { COLLABORATION_NOT_PAYABLE: "This collaboration is not ready for payment.", ALREADY_PAID: "This collaboration has already been paid from the wallet.", INSUFFICIENT_BALANCE: "Insufficient wallet balance. Contact Buildin to add funds." };
    return NextResponse.json({ error: errors[message] ?? "Unable to process wallet payment." }, { status: 400 });
  }
}
