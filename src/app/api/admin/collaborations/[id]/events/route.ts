import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/roles";

export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["CONTACT_LOGGED", "INTERNAL_REVIEW_COMPLETED", "DELIVERABLES_SENT_TO_BRAND", "BRAND_APPROVAL_RECORDED", "BRAND_CHANGES_REQUESTED", "OPERATIONS_NOTE"]),
  message: z.string().trim().min(3).max(2000),
  contactParty: z.enum(["BRAND", "CREATOR", "BOTH"]).optional(),
  channel: z.enum(["CALL", "WHATSAPP", "EMAIL", "OTHER"]).optional(),
  outcome: z.enum(["REACHED", "NO_ANSWER", "CONFIRMED", "FOLLOW_UP_REQUIRED"]).optional(),
  followUpAt: z.string().datetime().optional(),
  deliverableId: z.string().min(1).optional(),
});

async function canAccess(collaborationId: string, actor: { id: string; role: string }) {
  return prisma.collaboration.findFirst({
    where: {
      id: collaborationId,
      ...(actor.role === "CAMPAIGN_MANAGER" ? { assignment: { managerId: actor.id } } : {}),
    },
    select: { id: true },
  });
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isStaffRole(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  if (!await canAccess(id, actor)) return NextResponse.json({ error: "Collaboration not found or not assigned to you." }, { status: 404 });
  const events = await prisma.collaborationEvent.findMany({
    where: { collaborationId: id, action: { in: ["CONTACT_LOGGED", "INTERNAL_REVIEW_COMPLETED", "DELIVERABLES_SENT_TO_BRAND", "BRAND_APPROVAL_RECORDED", "BRAND_CHANGES_REQUESTED", "OPERATIONS_NOTE"] } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const actorIds = [...new Set(events.map(event => event.actorId).filter((value): value is string => Boolean(value)))];
  const actors = actorIds.length ? await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true, email: true } }) : [];
  const actorMap = new Map(actors.map(user => [user.id, user]));
  return NextResponse.json({ events: events.map(event => ({ ...event, actor: event.actorId ? actorMap.get(event.actorId) ?? null : null })) });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isStaffRole(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid operations event." }, { status: 400 });
  if (!await canAccess(id, actor)) return NextResponse.json({ error: "Collaboration not found or not assigned to you." }, { status: 404 });
  if (parsed.data.action === "CONTACT_LOGGED" && (!parsed.data.contactParty || !parsed.data.channel || !parsed.data.outcome)) {
    return NextResponse.json({ error: "Contact party, channel and outcome are required for a contact log." }, { status: 400 });
  }
  if (["INTERNAL_REVIEW_COMPLETED", "DELIVERABLES_SENT_TO_BRAND", "BRAND_APPROVAL_RECORDED", "BRAND_CHANGES_REQUESTED"].includes(parsed.data.action) && !parsed.data.deliverableId) {
    return NextResponse.json({ error: "Select the deliverable related to this review or brand response." }, { status: 400 });
  }
  if (parsed.data.deliverableId) {
    const deliverable = await prisma.deliverable.findFirst({ where: { id: parsed.data.deliverableId, collaborationId: id }, select: { id: true } });
    if (!deliverable) return NextResponse.json({ error: "Deliverable does not belong to this collaboration." }, { status: 400 });
  }
  const metadata = {
    ...(parsed.data.contactParty ? { contactParty: parsed.data.contactParty } : {}),
    ...(parsed.data.channel ? { channel: parsed.data.channel } : {}),
    ...(parsed.data.outcome ? { outcome: parsed.data.outcome } : {}),
    ...(parsed.data.followUpAt ? { followUpAt: parsed.data.followUpAt } : {}),
    ...(parsed.data.deliverableId ? { deliverableId: parsed.data.deliverableId } : {}),
  };
  const event = await prisma.$transaction(async tx => {
    const saved = await tx.collaborationEvent.create({
      data: { collaborationId: id, actorId: actor.id, action: parsed.data.action, message: parsed.data.message, metadata },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: `COLLABORATION_${parsed.data.action}`, entityType: "Collaboration", entityId: id, metadata: { ...metadata, message: parsed.data.message } },
    });
    return { ...saved, actor: { id: actor.id, name: actor.name, email: actor.email } };
  });
  return NextResponse.json({ event }, { status: 201 });
}
