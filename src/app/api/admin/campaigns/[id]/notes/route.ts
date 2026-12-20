import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  category: z.enum(["BRAND_CALL", "CAMPAIGN_REVIEW", "FOLLOW_UP", "OTHER"]),
  note: z.string().trim().min(2).max(2000),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "SUPER_ADMIN", "CAMPAIGN_MANAGER"].includes(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid internal note." }, { status: 400 });
  const campaign = await prisma.campaign.findFirst({
    where: { id, ...(actor.role === "CAMPAIGN_MANAGER" ? { assignedManagerId: actor.id } : {}) },
    select: { id: true },
  });
  if (!campaign) return NextResponse.json({ error: "Campaign not found or not assigned to you." }, { status: 404 });
  const event = await prisma.auditLog.create({
    data: {
      actorId: actor.id, action: "CAMPAIGN_INTERNAL_NOTE_ADDED", entityType: "CAMPAIGN", entityId: id,
      metadata: { category: parsed.data.category, note: parsed.data.note },
    },
    include: { actor: { select: { name: true, email: true } } },
  });
  return NextResponse.json({ success: true, event });
}
