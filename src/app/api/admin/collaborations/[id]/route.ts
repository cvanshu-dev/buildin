import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/roles";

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
  const collaboration = await prisma.collaboration.findFirst({
    where: { id, ...(actor.role === "CAMPAIGN_MANAGER" ? { assignment: { managerId: actor.id } } : {}) },
    include: {
      campaign: { select: { id: true, title: true, status: true, brand: { select: { name: true } } } },
      creatorProfile: { select: { displayName: true, user: { select: { id: true, name: true, email: true } } } },
      assignment: { include: { manager: { select: { id: true, name: true, email: true } } } },
      pricing: true,
      tasks: { orderBy: [{ dueAt: "asc" }, { createdAt: "asc" }], include: { assignee: { select: { id: true, name: true } } } },
      logistics: true,
      deliverables: { include: { submissions: { orderBy: { version: "desc" }, take: 5 } } },
      agreement: { include: { versions: { orderBy: { version: "desc" } } } },
    },
  });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  const supportTickets = await prisma.campaignSupportTicket.findMany({
    where: { collaborationId: id },
    orderBy: { updatedAt: "desc" },
    include: { messages: { orderBy: { createdAt: "asc" }, include: { sender: { select: { name: true, role: true } } } } },
  });
  return NextResponse.json({ collaboration, supportTickets });
}
