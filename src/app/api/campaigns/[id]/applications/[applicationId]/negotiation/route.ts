import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const schema = z.object({
  action: z.enum(["PROPOSE", "ACCEPT", "DECLINE"]),
  offerId: z.string().optional(),
  amount: z.number().int().min(0).max(100000000).optional(),
  deliverables: z.array(z.string().trim().min(1).max(160)).min(1).max(12).optional(),
  deadline: z.string().datetime().nullable().optional(),
  revisions: z.number().int().min(0).max(10).optional(),
  usageRights: z.string().trim().max(300).nullable().optional(),
  notes: z.string().trim().max(1000).optional(),
});

async function getApplication(applicationId: string, campaignId: string, userId: string) {
  return prisma.campaignApplication.findFirst({
    where: {
      id: applicationId,
      campaignId,
      OR: [
        { creatorProfile: { userId } },
        { campaign: { brand: { members: { some: { userId } } } } },
      ],
    },
    select: {
      id: true, status: true, proposedRate: true, pitch: true,
      creatorProfile: { select: { id: true, userId: true, displayName: true } },
      campaign: { select: { id: true, title: true, status: true, slots: true, brand: { select: { members: { select: { userId: true } } } } } },
    },
  });
}

export async function GET(_request: Request, context: { params: Promise<{ id: string; applicationId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, applicationId } = await context.params;
  const application = await getApplication(applicationId, id, user.id);
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  const offers = await prisma.applicationOffer.findMany({
    where: { applicationId },
    orderBy: { version: "asc" },
  });
  return NextResponse.json(
    { offers, currentUserId: user.id, applicationStatus: application.status },
    { headers: { "Cache-Control": "private, no-store, no-cache, max-age=0, must-revalidate", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request, context: { params: Promise<{ id: string; applicationId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, applicationId } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid negotiation action." }, { status: 400 });
  const app = await getApplication(applicationId, id, user.id);
  if (!app) return NextResponse.json({ error: "Application not found." }, { status: 404 });

  const isCreator = app.creatorProfile.userId === user.id;
  const isBrand = !isCreator && app.campaign.brand.members.some(member => member.userId === user.id);
  if (!isCreator && !isBrand) return NextResponse.json({ error: "You are not a participant in this application." }, { status: 403 });
  if (!["SUBMITTED", "SHORTLISTED", "NEGOTIATING"].includes(app.status)) {
    return NextResponse.json({ error: "This application is no longer open for negotiation." }, { status: 409 });
  }

  const recipients = [...new Set([app.creatorProfile.userId, ...app.campaign.brand.members.map(member => member.userId)])].filter(id => id !== user.id);
  const notify = async (tx: Prisma.TransactionClient, title: string, body: string) => {
    if (recipients.length) await tx.notification.createMany({ data: recipients.map(userId => ({
      userId, type: "APPLICATION_NEGOTIATION", title, body,
      href: userId === app.creatorProfile.userId ? `/dashboard/creator/collaborations/application/${applicationId}` : `/dashboard/brand/collaborations/application/${applicationId}`,
    })) });
  };

  try {
    if (parsed.data.action === "PROPOSE") {
      const { amount, deliverables, deadline, revisions, usageRights, notes } = parsed.data;
      if (amount === undefined || !deliverables || revisions === undefined) {
        return NextResponse.json({ error: "Add a price, deliverables and revision count before sending the offer." }, { status: 400 });
      }
      const offer = await prisma.$transaction(async tx => {
        const latest = await tx.applicationOffer.findFirst({ where: { applicationId }, orderBy: { version: "desc" } });
        if (latest?.status === "PENDING" && latest.proposedByRole === (isCreator ? "CREATOR" : "BRAND")) {
          throw new Error("WAIT_FOR_RESPONSE");
        }
        if (latest && latest.status === "PENDING") {
          await tx.applicationOffer.update({ where: { id: latest.id }, data: { status: "COUNTERED", respondedById: user.id, respondedAt: new Date() } });
        }
        const created = await tx.applicationOffer.create({
          data: {
            applicationId, version: (latest?.version || 0) + 1, proposedById: user.id,
            proposedByRole: isCreator ? "CREATOR" : "BRAND", amount, deliverables,
            deadline: deadline ? new Date(deadline) : null, revisions, usageRights: usageRights ?? null, notes: notes || null,
          },
        });
        const changed = await tx.campaignApplication.updateMany({ where: { id: applicationId, status: { in: ["SUBMITTED", "SHORTLISTED", "NEGOTIATING"] } }, data: { status: "NEGOTIATING" } });
        if (changed.count !== 1) throw new Error("APPLICATION_CHANGED");
        await notify(tx, "New application counteroffer", `${user.name} proposed ₹${amount.toLocaleString("en-IN")} and updated the collaboration terms for ${app.campaign.title}.`);
        return created;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return NextResponse.json({ offer, applicationStatus: "NEGOTIATING" }, { status: 201 });
    }

    if (!parsed.data.offerId) return NextResponse.json({ error: "Choose the offer you are responding to." }, { status: 400 });
    const result = await prisma.$transaction(async tx => {
      const offer = await tx.applicationOffer.findFirst({ where: { id: parsed.data.offerId, applicationId } });
      if (!offer || offer.status !== "PENDING") throw new Error("OFFER_NOT_PENDING");
      if (offer.proposedById === user.id) throw new Error("CANNOT_RESPOND_TO_OWN_OFFER");
      if (parsed.data.action === "DECLINE") {
        await tx.applicationOffer.update({ where: { id: offer.id }, data: { status: "DECLINED", respondedById: user.id, respondedAt: new Date() } });
        const updated = await tx.campaignApplication.updateMany({ where: { id: applicationId, status: { in: ["SUBMITTED", "SHORTLISTED", "NEGOTIATING"] } }, data: { status: isCreator ? "WITHDRAWN" : "REJECTED" } });
        if (updated.count !== 1) throw new Error("APPLICATION_CHANGED");
        await notify(tx, "Negotiation declined", `${user.name} declined the current offer for ${app.campaign.title}.`);
        return { declined: true };
      }
      const campaign = await tx.campaign.findUnique({ where: { id }, select: { status: true, slots: true } });
      if (!campaign || campaign.status !== "PUBLISHED") throw new Error("CAMPAIGN_NOT_ACCEPTING");
      const acceptedCount = await tx.campaignApplication.count({ where: { campaignId: id, status: "ACCEPTED" } });
      if (acceptedCount >= campaign.slots) throw new Error("CAMPAIGN_FULL");
      const updated = await tx.campaignApplication.updateMany({ where: { id: applicationId, status: { in: ["SUBMITTED", "SHORTLISTED", "NEGOTIATING"] } }, data: { status: "ACCEPTED" } });
      if (updated.count !== 1) throw new Error("APPLICATION_CHANGED");
      const acceptedOffer = await tx.applicationOffer.update({ where: { id: offer.id }, data: { status: "ACCEPTED", respondedById: user.id, respondedAt: new Date() } });
      const collaboration = await tx.collaboration.upsert({
        where: { applicationId },
        create: { applicationId, campaignId: id, creatorProfileId: app.creatorProfile.id, agreedAmount: offer.amount },
        update: { agreedAmount: offer.amount },
      });
      await notify(tx, "Application terms accepted", `Both parties agreed to ₹${offer.amount.toLocaleString("en-IN")} for ${app.campaign.title}. Your collaboration workspace is ready.`);
      await tx.auditLog.create({ data: { actorId: user.id, action: "APPLICATION_TERMS_ACCEPTED", entityType: "CampaignApplication", entityId: applicationId, metadata: { offerId: offer.id, version: offer.version, amount: offer.amount } } });
      return { offer: acceptedOffer, collaboration };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ ...result, applicationStatus: "declined" in result ? (isCreator ? "WITHDRAWN" : "REJECTED") : "ACCEPTED" });
  } catch (error) {
    if (error instanceof Error && ["OFFER_NOT_PENDING", "CANNOT_RESPOND_TO_OWN_OFFER", "APPLICATION_CHANGED", "CAMPAIGN_FULL", "CAMPAIGN_NOT_ACCEPTING", "WAIT_FOR_RESPONSE"].includes(error.message)) {
      const messages: Record<string, string> = { OFFER_NOT_PENDING: "That offer is no longer awaiting a response. Refresh the negotiation.", CANNOT_RESPOND_TO_OWN_OFFER: "You cannot respond to your own offer. Send a counteroffer instead.", APPLICATION_CHANGED: "This application has already been decided.", CAMPAIGN_FULL: "All creator slots for this campaign have been filled.", CAMPAIGN_NOT_ACCEPTING: "This campaign is no longer accepting creator selections.", WAIT_FOR_RESPONSE: "Wait for the other party to respond before sending another offer." };
      return NextResponse.json({ error: messages[error.message] }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return NextResponse.json({ error: "Another negotiation action happened at the same time. Refresh and try again." }, { status: 409 });
    throw error;
  }
}
