import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/roles";

const publishedUrl = z.string().url().max(2048).refine(value => {
  const parsed = new URL(value);
  return parsed.protocol === "https:" && ["instagram.com", "www.instagram.com", "youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(parsed.hostname);
}, "Use a published Instagram or YouTube URL.");
const schema = z.object({
  submissions: z.array(z.object({
    deliverableId: z.string().min(1).optional(),
    title: z.string().trim().min(2).max(180),
    url: publishedUrl,
  })).min(1).max(30),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isStaffRole(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid deliverable URLs." }, { status: 400 });

  const collaboration = await prisma.collaboration.findFirst({
    where: { id, ...(actor.role === "CAMPAIGN_MANAGER" ? { assignment: { managerId: actor.id } } : {}) },
    include: { deliverables: true, assignment: { select: { managerId: true } } },
  });
  if (!collaboration) return NextResponse.json({ error: "Collaboration not found or not assigned to you." }, { status: 404 });
  if (!collaboration.assignment?.managerId) return NextResponse.json({ error: "Assign an operational manager before recording deliverable URLs." }, { status: 409 });
  if (!["READY_TO_START", "ACTIVE"].includes(collaboration.status)) return NextResponse.json({ error: "Deliverable URLs can only be finalized after brand approval." }, { status: 409 });

  const existingIds = new Set(collaboration.deliverables.map(item => item.id));
  const submittedIds = parsed.data.submissions.filter(item => item.deliverableId).map(item => item.deliverableId as string);
  if (new Set(submittedIds).size !== submittedIds.length || submittedIds.some(value => !existingIds.has(value))) {
    return NextResponse.json({ error: "One or more deliverable records are invalid or duplicated." }, { status: 400 });
  }
  if (collaboration.deliverables.length && collaboration.deliverables.some(item => !submittedIds.includes(item.id))) {
    return NextResponse.json({ error: "Submit a published URL for every required deliverable before payout." }, { status: 400 });
  }
  if (!collaboration.deliverables.length && parsed.data.submissions.some(item => item.deliverableId)) {
    return NextResponse.json({ error: "No existing deliverable records were found. Submit titles and URLs to create them." }, { status: 400 });
  }

  const result = await prisma.$transaction(async tx => {
    const saved = [];
    for (const submission of parsed.data.submissions) {
      let deliverableId = submission.deliverableId;
      let version = 1;
      if (deliverableId) {
        const current = collaboration.deliverables.find(item => item.id === deliverableId)!;
        version = current.submissionVersion + 1;
        await tx.deliverable.update({ where: { id: deliverableId }, data: { assetUrl: submission.url, status: "APPROVED", submittedAt: new Date(), reviewedAt: new Date(), submissionVersion: version } });
      } else {
        const created = await tx.deliverable.create({ data: { collaborationId: id, title: submission.title, assetUrl: submission.url, status: "APPROVED", submittedAt: new Date(), reviewedAt: new Date(), submissionVersion: version } });
        deliverableId = created.id;
      }
      await tx.deliverableSubmission.create({ data: { deliverableId, version, assetUrl: submission.url, submittedById: actor.id, note: "Published deliverable URL recorded by Buildin operations." } });
      saved.push({ deliverableId, title: submission.title, url: submission.url, version });
    }
    const changed = await tx.collaboration.updateMany({ where: { id, status: { in: ["READY_TO_START", "ACTIVE"] } }, data: { status: "READY_FOR_PAYOUT" } });
    if (changed.count !== 1) throw new Error("STATE_CHANGED");
    await tx.collaborationEvent.create({ data: { collaborationId: id, actorId: actor.id, action: "DELIVERABLE_URLS_RECORDED", message: "Buildin operations recorded the published deliverable URLs and marked the brand-approved collaboration ready for payout.", metadata: { submissions: saved } } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "COLLABORATION_DELIVERABLE_URLS_RECORDED", entityType: "Collaboration", entityId: id, metadata: { submissions: saved } } });
    return saved;
  }).catch(error => {
    if (error instanceof Error && error.message === "STATE_CHANGED") return null;
    throw error;
  });
  if (!result) return NextResponse.json({ error: "Collaboration state changed. Refresh and retry." }, { status: 409 });
  return NextResponse.json({ success: true, status: "READY_FOR_PAYOUT", deliverables: result });
}
