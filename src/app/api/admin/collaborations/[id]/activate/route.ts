import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "SUPER_ADMIN", "CAMPAIGN_MANAGER"].includes(actor.role)) return NextResponse.json({ error: "Only Buildin operations staff can activate a managed collaboration." }, { status: 403 });
  const { id } = await context.params;
  const collaboration = await prisma.collaboration.findUnique({
    where: { id },
    select: {
      id: true, status: true, agreedAmount: true,
      campaign: { select: { title: true, brand: { select: { id: true, members: { select: { userId: true } } } } } },
      creatorProfile: { select: { id: true, userId: true } },
      assignment: { select: { managerId: true } },
    },
  });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  if (actor.role === "CAMPAIGN_MANAGER" && collaboration.assignment?.managerId !== actor.id) return NextResponse.json({ error: "This collaboration is not assigned to you." }, { status: 403 });
  if (collaboration.status !== "READY_TO_START" || !collaboration.agreedAmount) return NextResponse.json({ error: "This collaboration is not awaiting Buildin takeover." }, { status: 409 });
  if (!collaboration.assignment) return NextResponse.json({ error: "Assign a Buildin manager before starting managed execution." }, { status: 409 });
  const pricing = await prisma.collaborationPricing.findUnique({ where: { collaborationId: id }, select: { creatorCompensation: true, brandPlatformFee: true, managementFee: true } });
  if (!pricing || pricing.creatorCompensation !== collaboration.agreedAmount) return NextResponse.json({ error: "Finalize collaboration pricing before starting managed execution." }, { status: 409 });
  const expectedBrandFunding = pricing.creatorCompensation + pricing.brandPlatformFee + pricing.managementFee;
  const brandWallet = await prisma.wallet.findUnique({ where: { brandId: collaboration.campaign.brand.id }, select: { id: true, heldBalance: true } });
  if (!brandWallet) return NextResponse.json({ error: "Brand escrow wallet was not found. Do not start this collaboration." }, { status: 409 });
  const hold = await prisma.walletTransaction.findFirst({
    where: { walletId: brandWallet.id, collaborationId: id, type: "ESCROW_HOLD", direction: "DEBIT", status: "HELD" },
    select: { id: true, amount: true },
  });
  if (!hold || hold.amount !== expectedBrandFunding || brandWallet.heldBalance < hold.amount) {
    return NextResponse.json({ error: "The brand's escrow hold could not be verified against the agreed amount. Do not start this collaboration." }, { status: 409 });
  }
  const result = await prisma.$transaction(async tx => {
    const changed = await tx.collaboration.updateMany({ where: { id, status: "READY_TO_START" }, data: { status: "ACTIVE" } });
    if (changed.count !== 1) throw new Error("STATE_CHANGED");
    await tx.collaborationEvent.create({ data: { collaborationId: id, actorId: actor.id, action: "BUILDiN_TAKEOVER_ACTIVATED", message: "Buildin verified the brand wallet escrow, assigned a manager and took operational control.", metadata: { escrowTransactionId: hold.id, escrowAmount: hold.amount, managerId: collaboration.assignment?.managerId } } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "COLLABORATION_BUILDiN_TAKEOVER_ACTIVATED", entityType: "Collaboration", entityId: id, metadata: { escrowTransactionId: hold.id, escrowAmount: hold.amount, managerId: collaboration.assignment?.managerId } } });
    const recipients = [...new Set([collaboration.creatorProfile.userId, ...collaboration.campaign.brand.members.map(member => member.userId)])];
    if (recipients.length) await tx.notification.createMany({ data: recipients.map(userId => ({
      userId, type: "COLLABORATION_ACTIVATED", title: "Buildin operations has taken over",
      body: "Buildin has assigned a manager and started managed execution for " + collaboration.campaign.title + ".",
      href: "/dashboard/" + (userId === collaboration.creatorProfile.userId ? "creator" : "brand") + "/collaborations/" + id,
    })) });
    return tx.collaboration.findUnique({ where: { id }, select: { id: true, status: true, agreedAmount: true, updatedAt: true } });
  }).catch(error => {
    if (error instanceof Error && error.message === "STATE_CHANGED") return null;
    throw error;
  });
  if (!result) return NextResponse.json({ error: "The collaboration state changed. Refresh and retry." }, { status: 409 });
  return NextResponse.json({ collaboration: result });
}
