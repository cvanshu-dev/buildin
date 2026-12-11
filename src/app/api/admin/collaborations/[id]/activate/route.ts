import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/roles";

const schema = z.object({ paymentReference: z.string().trim().min(4).max(160), brandConfirmed: z.literal(true) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isStaffRole(actor.role) || actor.role === "CAMPAIGN_MANAGER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "A verified payment reference and explicit brand payment confirmation are required." }, { status: 400 });

  if (actor.role === "CAMPAIGN_MANAGER" || actor.role === "FINANCE_MANAGER") return NextResponse.json({ error: "Only administrators can activate paid collaborations." }, { status: 403 });
  const collaboration = await prisma.collaboration.findUnique({
    where: { id },
    select: { id: true, status: true, agreedAmount: true, campaign: { select: { title: true, brand: { select: { members: { select: { userId: true } } } } } }, creatorProfile: { select: { userId: true } } },
  });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  if (collaboration.status !== "AWAITING_PAYMENT" || !collaboration.agreedAmount) return NextResponse.json({ error: "This collaboration is not approved and awaiting payment." }, { status: 409 });
  const agreement = await prisma.collaborationAgreement.findUnique({ where: { collaborationId: id }, select: { status: true } });
  if (agreement?.status !== "EXECUTED") return NextResponse.json({ error: "Both parties must accept the final agreement before payment activation." }, { status: 409 });
  const [pricing, assignment] = await Promise.all([
    prisma.collaborationPricing.findUnique({ where: { collaborationId: id }, select: { creatorCompensation: true, creatorPlatformFee: true } }),
    prisma.collaborationAssignment.findUnique({ where: { collaborationId: id }, select: { id: true } }),
  ]);
  if (!pricing || pricing.creatorCompensation !== collaboration.agreedAmount || pricing.creatorPlatformFee !== 0) return NextResponse.json({ error: "Finance must calculate and save the brand-only platform fee and management fee before activation." }, { status: 409 });
  if (!assignment) return NextResponse.json({ error: "Assign a Buildin campaign manager before activation." }, { status: 409 });
  const [pricing, assignment] = await Promise.all([
    prisma.collaborationPricing.findUnique({ where: { collaborationId: id }, select: { brandPlatformFee: true, creatorPlatformFee: true, managementFee: true, creatorCompensation: true } }),
    prisma.collaborationAssignment.findUnique({ where: { collaborationId: id }, select: { id: true } }),
  ]);
  if (!pricing || pricing.creatorCompensation !== collaboration.agreedAmount || pricing.creatorPlatformFee !== 0) return NextResponse.json({ error: "Finance must calculate and save the brand-only platform fee and management fee before activation." }, { status: 409 });
  if (!assignment) return NextResponse.json({ error: "Assign a Buildin campaign manager before activation." }, { status: 409 });

  const result = await prisma.$transaction(async tx => {
    const changed = await tx.collaboration.updateMany({ where: { id, status: collaboration.status }, data: { status: "ACTIVE" } });
    if (changed.count !== 1) throw new Error("STATE_CHANGED");
    await tx.collaborationEvent.create({ data: { collaborationId: id, actorId: actor.id, action: "PAYMENT_VERIFIED_AND_ACTIVATED", message: "Staff verified the brand payment and activated the campaign.", metadata: { paymentReference: parsed.data.paymentReference, agreedAmount: collaboration.agreedAmount } } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "COLLABORATION_PAYMENT_VERIFIED_AND_ACTIVATED", entityType: "Collaboration", entityId: id, metadata: { paymentReference: parsed.data.paymentReference, agreedAmount: collaboration.agreedAmount } } });
    const recipients = [...new Set([collaboration.creatorProfile.userId, ...collaboration.campaign.brand.members.map(member => member.userId)])];
    if (recipients.length) await tx.notification.createMany({ data: recipients.map(userId => ({ userId, type: "COLLABORATION_ACTIVATED", title: "Campaign activated", body: `Buildin verified payment and activated ${collaboration.campaign.title}.`, href: `/dashboard/${userId === collaboration.creatorProfile.userId ? "creator" : "brand"}/collaborations/${id}` })) });
    return tx.collaboration.findUnique({ where: { id }, select: { id: true, status: true, agreedAmount: true, updatedAt: true } });
  }).catch(error => {
    if (error instanceof Error && error.message === "STATE_CHANGED") return null;
    throw error;
  });
  if (!result) return NextResponse.json({ error: "The collaboration state changed. Refresh and retry." }, { status: 409 });
  return NextResponse.json({ collaboration: result });
}
