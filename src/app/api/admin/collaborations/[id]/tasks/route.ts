import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/roles";

const createSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(2000).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  assigneeId: z.string().min(1).optional(),
  dueAt: z.string().datetime().optional(),
});
const updateSchema = z.object({
  taskId: z.string().min(1),
  status: z.enum(["TODO", "IN_PROGRESS", "BLOCKED", "COMPLETED"]),
});

async function accessibleCollaboration(id: string, actor: { id: string; role: string }) {
  return prisma.collaboration.findFirst({
    where: { id, ...(actor.role === "CAMPAIGN_MANAGER" ? { assignment: { managerId: actor.id } } : {}) },
    select: { id: true },
  });
}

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
  if (!await accessibleCollaboration(id, actor)) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  const tasks = await prisma.campaignTask.findMany({ where: { collaborationId: id }, orderBy: [{ dueAt: "asc" }, { createdAt: "asc" }], include: { assignee: { select: { id: true, name: true } }, creator: { select: { id: true, name: true } } } });
  return NextResponse.json({ tasks });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isStaffRole(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid task." }, { status: 400 });
  if (!await accessibleCollaboration(id, actor)) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  if (parsed.data.assigneeId) {
    const assignee = await prisma.user.findFirst({ where: { id: parsed.data.assigneeId, role: { in: ["CAMPAIGN_MANAGER", "FINANCE_MANAGER", "ADMIN", "SUPER_ADMIN"] }, status: "ACTIVE" }, select: { id: true } });
    if (!assignee) return NextResponse.json({ error: "Task assignee must be active Buildin staff." }, { status: 400 });
  }
  const task = await prisma.campaignTask.create({ data: { collaborationId: id, title: parsed.data.title, description: parsed.data.description, priority: parsed.data.priority, assigneeId: parsed.data.assigneeId, dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : undefined, createdById: actor.id } });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "CAMPAIGN_TASK_CREATED", entityType: "CampaignTask", entityId: task.id, metadata: { collaborationId: id, title: task.title } } });
  return NextResponse.json({ task }, { status: 201 });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isStaffRole(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid task update." }, { status: 400 });
  if (!await accessibleCollaboration(id, actor)) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  const result = await prisma.campaignTask.updateMany({ where: { id: parsed.data.taskId, collaborationId: id }, data: { status: parsed.data.status, completedAt: parsed.data.status === "COMPLETED" ? new Date() : null } });
  if (result.count !== 1) return NextResponse.json({ error: "Task not found." }, { status: 404 });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "CAMPAIGN_TASK_STATUS_CHANGED", entityType: "CampaignTask", entityId: parsed.data.taskId, metadata: { status: parsed.data.status } } });
  return NextResponse.json({ success: true });
}
