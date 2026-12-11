import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/roles";

const schema = z.object({
  shootLocation: z.string().trim().max(1000).nullable().optional(),
  locationContactName: z.string().trim().max(160).nullable().optional(),
  locationContactPhone: z.string().trim().max(40).nullable().optional(),
  shootAt: z.string().datetime().nullable().optional(),
  productRequired: z.boolean().optional(),
  productDescription: z.string().trim().max(1000).nullable().optional(),
  courierName: z.string().trim().max(120).nullable().optional(),
  trackingReference: z.string().trim().max(180).nullable().optional(),
  shipmentStatus: z.enum(["NOT_REQUIRED", "PENDING", "DISPATCHED", "DELIVERED", "ISSUE"]).optional(),
  deliveredAt: z.string().datetime().nullable().optional(),
  instructions: z.string().trim().max(3000).nullable().optional(),
}).refine(value => Object.keys(value).length > 0, "Provide at least one logistics field.");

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
  const collaboration = await prisma.collaboration.findFirst({ where: { id, ...(actor.role === "CAMPAIGN_MANAGER" ? { assignment: { managerId: actor.id } } : {}) }, select: { id: true } });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  const logistics = await prisma.campaignLogistics.findUnique({ where: { collaborationId: id } });
  return NextResponse.json({ logistics });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isStaffRole(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid logistics data." }, { status: 400 });
  const collaboration = await prisma.collaboration.findFirst({ where: { id, ...(actor.role === "CAMPAIGN_MANAGER" ? { assignment: { managerId: actor.id } } : {}) }, select: { id: true } });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  const data = { ...parsed.data, ...(parsed.data.shootAt !== undefined ? { shootAt: parsed.data.shootAt ? new Date(parsed.data.shootAt) : null } : {}), ...(parsed.data.deliveredAt !== undefined ? { deliveredAt: parsed.data.deliveredAt ? new Date(parsed.data.deliveredAt) : null } : {}) };
  const logistics = await prisma.campaignLogistics.upsert({ where: { collaborationId: id }, create: { collaborationId: id, ...data }, update: data });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "COLLABORATION_LOGISTICS_UPDATED", entityType: "Collaboration", entityId: id, metadata: { fields: Object.keys(parsed.data) } } });
  return NextResponse.json({ logistics });
}
