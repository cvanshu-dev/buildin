import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/roles";

const schema = z.object({
  subject: z.string().trim().min(3).max(180),
  category: z.enum(["LOCATION", "PRODUCT", "SCHEDULING", "BRIEF", "CONTENT", "PAYMENT", "OTHER"]),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  message: z.string().trim().min(2).max(4000),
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
  const collaboration = await prisma.collaboration.findFirst({ where: { id, ...(actor.role === "CAMPAIGN_MANAGER" ? { assignment: { managerId: actor.id } } : {}) }, select: { id: true } });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  const tickets = await prisma.campaignSupportTicket.findMany({ where: { collaborationId: id }, orderBy: { updatedAt: "desc" }, include: { messages: { orderBy: { createdAt: "asc" }, include: { sender: { select: { name: true, role: true } } } } } });
  return NextResponse.json({ tickets });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isStaffRole(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid support request." }, { status: 400 });
  const collaboration = await prisma.collaboration.findFirst({ where: { id, ...(actor.role === "CAMPAIGN_MANAGER" ? { assignment: { managerId: actor.id } } : {}) }, select: { id: true } });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  const ticket = await prisma.campaignSupportTicket.create({
    data: { collaborationId: id, openedById: actor.id, assignedToId: actor.id, category: parsed.data.category, subject: parsed.data.subject, priority: parsed.data.priority, messages: { create: { senderId: actor.id, body: parsed.data.message, internal: true } } },
    include: { messages: true },
  });
  return NextResponse.json({ ticket }, { status: 201 });
}
