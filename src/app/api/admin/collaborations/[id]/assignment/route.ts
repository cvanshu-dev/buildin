import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

const schema = z.object({ managerId: z.string().min(1), notes: z.string().trim().max(2000).optional() });
const assignableRoles = ["CAMPAIGN_MANAGER", "ADMIN", "SUPER_ADMIN"] as const;

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "SUPER_ADMIN"].includes(actor.role)) return NextResponse.json({ error: "Only administrators can assign an operational owner." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid assignment." }, { status: 400 });

  const [collaboration, manager] = await Promise.all([
    prisma.collaboration.findUnique({ where: { id }, select: { id: true, status: true, campaign: { select: { title: true } } } }),
    prisma.user.findFirst({ where: { id: parsed.data.managerId, role: { in: [...assignableRoles] }, status: "ACTIVE" }, select: { id: true, name: true, role: true } }),
  ]);
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  if (!manager) return NextResponse.json({ error: "Choose an active campaign manager or administrator." }, { status: 400 });
  if (["CANCELLED", "COMPLETED"].includes(collaboration.status)) return NextResponse.json({ error: "Closed collaborations cannot be reassigned." }, { status: 409 });

  const assignment = await prisma.$transaction(async tx => {
    const saved = await tx.collaborationAssignment.upsert({
      where: { collaborationId: id },
      create: { collaborationId: id, managerId: manager.id, assignedById: actor.id, notes: parsed.data.notes },
      update: { managerId: manager.id, assignedById: actor.id, notes: parsed.data.notes },
      include: { manager: { select: { id: true, name: true, email: true, role: true } } },
    });
    await tx.collaborationEvent.create({ data: { collaborationId: id, actorId: actor.id, action: "CAMPAIGN_MANAGER_ASSIGNED", message: `Assigned to ${manager.name} (${manager.role.replaceAll("_", " ")}).`, metadata: { managerId: manager.id, managerRole: manager.role } } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "COLLABORATION_MANAGER_ASSIGNED", entityType: "Collaboration", entityId: id, metadata: { managerId: manager.id, managerRole: manager.role } } });
    await tx.notification.create({ data: { userId: manager.id, type: "COLLABORATION_ASSIGNED", title: "New managed collaboration", body: `You have been assigned to ${collaboration.campaign.title}.`, href: `/dashboard/admin/operations/${id}` } });
    return saved;
  });
  return NextResponse.json({ assignment });
}
