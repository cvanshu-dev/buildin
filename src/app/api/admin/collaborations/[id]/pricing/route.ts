import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/roles";
import { calculateCollaborationPricing } from "@/lib/buildin-pricing";

const schema = z.object({
  managementFee: z.number().int().min(0).max(100000000),
  managementFeeNote: z.string().trim().max(1000).optional(),
});

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isStaffRole(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (actor.role === "CAMPAIGN_MANAGER") {
    const assigned = await prisma.collaborationAssignment.findUnique({ where: { collaborationId: id }, select: { managerId: true } });
    if (assigned?.managerId !== actor.id) return NextResponse.json({ error: "This collaboration is not assigned to you." }, { status: 403 });
  }
  if (actor.role === "CAMPAIGN_MANAGER") {
    const assigned = await prisma.collaborationAssignment.findUnique({ where: { collaborationId: id }, select: { managerId: true } });
    if (assigned?.managerId !== actor.id) return NextResponse.json({ error: "This collaboration is not assigned to you." }, { status: 403 });
  }
  const { id } = await context.params;
  const collaboration = await prisma.collaboration.findUnique({
    where: { id },
    select: { id: true, agreedAmount: true, pricing: true },
  });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  return NextResponse.json({ pricing: collaboration.pricing });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "SUPER_ADMIN", "FINANCE_MANAGER"].includes(actor.role)) {
    return NextResponse.json({ error: "Only finance staff or administrators can set campaign pricing." }, { status: 403 });
  }
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid pricing." }, { status: 400 });

  const collaboration = await prisma.collaboration.findUnique({
    where: { id }, select: { id: true, agreedAmount: true, status: true },
  });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  if (!collaboration.agreedAmount) return NextResponse.json({ error: "The creator compensation must be agreed before pricing is calculated." }, { status: 409 });
  if (["ACTIVE", "COMPLETED"].includes(collaboration.status)) {
    return NextResponse.json({ error: "Pricing is locked after campaign activation." }, { status: 409 });
  }

  const calculated = calculateCollaborationPricing(collaboration.agreedAmount, parsed.data.managementFee);
  const pricing = await prisma.$transaction(async tx => {
    const saved = await tx.collaborationPricing.upsert({
      where: { collaborationId: id },
      create: { collaborationId: id, creatorCompensation: calculated.creatorCompensation, brandPlatformFee: calculated.brandPlatformFee, creatorPlatformFee: 0, managementFee: calculated.managementFee, feeRateBasisPoints: calculated.feeRateBasisPoints, managementFeeNote: parsed.data.managementFeeNote },
      update: { creatorCompensation: calculated.creatorCompensation, brandPlatformFee: calculated.brandPlatformFee, creatorPlatformFee: 0, managementFee: calculated.managementFee, feeRateBasisPoints: calculated.feeRateBasisPoints, managementFeeNote: parsed.data.managementFeeNote },
    });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "COLLABORATION_PRICING_SET", entityType: "Collaboration", entityId: id, metadata: calculated } });
    return saved;
  });
  return NextResponse.json({ pricing, quote: calculated });
}
