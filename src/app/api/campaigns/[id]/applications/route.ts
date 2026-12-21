import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

const applySchema = z.object({
  pitch: z.string().trim().min(20).max(2000),
  proposedRate: z.number().int().min(0).max(100000000).optional().nullable(),
});

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "BRAND") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  const applications = await prisma.campaignApplication.findMany({
    where: { campaignId: id, campaign: { brand: { members: { some: { userId: user.id } } } } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, pitch: true, proposedRate: true, status: true, createdAt: true,
      creatorProfile: {
        select: {
          id: true, displayName: true, city: true, state: true, categories: true, specialties: true,
          socialAccounts: { select: { platform: true, followers: true } },
        },
      },
    },
  });
  return NextResponse.json({ applications });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "CREATOR") return NextResponse.json({ error: "Creator account required." }, { status: 403 });

  const { id } = await context.params;
  const parsed = applySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid application." }, { status: 400 });
  }

  const [profile, campaign] = await Promise.all([
    prisma.creatorProfile.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        isPublic: true,
        categories: true,
        specialties: true,
        city: true,
        state: true,
        socialAccounts: { select: { platform: true, followers: true } },
      },
    }),
    prisma.campaign.findFirst({
      where: {
        id, status: "PUBLISHED",
        OR: [{ applicationDeadline: null }, { applicationDeadline: { gte: new Date() } }],
      },
      select: {
        id: true,
        platforms: true,
        creatorCategories: true,
        categories: true,
        minimumFollowers: true,
        audienceLocation: true,
        slots: true,
        _count: { select: { applications: { where: { status: "ACCEPTED" } } } },
      },
    }),
  ]);

  if (!profile?.isPublic) {
    return NextResponse.json({ error: "Publish your creator profile before applying." }, { status: 403 });
  }
  if (!campaign) {
    return NextResponse.json({ error: "Campaign is not accepting applications." }, { status: 404 });
  }
  if (campaign._count.applications >= campaign.slots) {
    return NextResponse.json({ error: "All creator slots for this campaign have been filled." }, { status: 409 });
  }
  // Match the creator's saved profile categories against the campaign's
  // creator-fit categories. Older campaigns may only have general categories,
  // so use those as a fallback instead of rejecting an otherwise matching profile.
  const normalizeCategory = (value: string) => value.normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const profileCategories = profile.categories.map(normalizeCategory).filter(Boolean);
  const requiredCategories = [...campaign.creatorCategories, ...campaign.categories].map(normalizeCategory).filter(Boolean);
  const categoryMatches = requiredCategories.length === 0 || requiredCategories.some((required) =>
    profileCategories.some((category) => category === required || category.includes(required) || required.includes(category))
  );
  if (!categoryMatches) {
    return NextResponse.json({ error: "Your saved profile categories do not match this campaign’s creator requirements. Update your categories in your profile and try again." }, { status: 403 });
  }
  const socialAccounts = new Map(profile.socialAccounts.map((account) => [account.platform.toUpperCase(), account.followers]));
  const minimumFollowers = campaign.minimumFollowers as Record<string, number>;
  const missingPlatform = campaign.platforms.find((platform) => !socialAccounts.has(platform.toUpperCase()));
  if (missingPlatform) {
    return NextResponse.json({ error: `Add your ${missingPlatform} account to your creator profile before applying.` }, { status: 403 });
  }
  const belowMinimum = campaign.platforms.find((platform) => {
    const minimum = Number(minimumFollowers[platform] ?? 0);
    const followers = socialAccounts.get(platform.toUpperCase());
    return minimum > 0 && (followers == null || followers < minimum);
  });
  if (belowMinimum) {
    return NextResponse.json({ error: `Your ${belowMinimum} account does not meet the minimum follower requirement.` }, { status: 403 });
  }
  try {
    const application = await prisma.campaignApplication.create({
      data: { campaignId: id, creatorProfileId: profile.id, ...parsed.data },
    });
    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "You have already applied to this campaign." }, { status: 409 });
    }
    throw error;
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "BRAND") return NextResponse.json({ error: "Brand account required." }, { status: 403 });

  const { id } = await context.params;
  const schema = z.object({
    applicationId: z.string().min(1),
    decision: z.enum(["SHORTLISTED", "REJECTED", "ACCEPTED", "APPROVED_TO_START"]),
    agreedAmount: z.number().int().min(0).max(100000000).optional(),
  });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid decision." }, { status: 400 });

  const app = await prisma.campaignApplication.findFirst({
    where: {
      id: parsed.data.applicationId,
      campaignId: id,
      campaign: { brand: { members: { some: { userId: user.id, title: "Owner" } } } },
    },
    include: { campaign: { select: { id: true, slots: true, status: true } } },
  });
  if (!app) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (app.status === "ACCEPTED") {
    return NextResponse.json({ error: "Accepted application cannot be changed here." }, { status: 409 });
  }
  if (app.status === "NEGOTIATING" && parsed.data.decision !== "REJECTED") {
    return NextResponse.json({ error: "This application is in negotiation. Use the negotiation panel to respond to the current offer." }, { status: 409 });
  }
  if (app.status === "REJECTED" || app.status === "WITHDRAWN") {
    return NextResponse.json({ error: "Rejected applications cannot be reopened." }, { status: 409 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.campaignApplication.findUnique({
        where: { id: app.id },
        select: { status: true, campaignId: true, creatorProfileId: true },
      });
      if (!current || current.status === "ACCEPTED" || current.status === "REJECTED") {
        throw new Error("APPLICATION_NO_LONGER_ACTIONABLE");
      }

      const approvedAmount = parsed.data.agreedAmount ?? app.proposedRate;
      if (parsed.data.decision === "APPROVED_TO_START" && (current.status === "NEGOTIATING" || approvedAmount == null)) throw new Error("DIRECT_APPROVAL_UNAVAILABLE");
      if (parsed.data.decision === "APPROVED_TO_START" && (approvedAmount == null || approvedAmount <= 0)) throw new Error("PRICE_MUST_BE_POSITIVE");

      if (parsed.data.decision === "ACCEPTED" || parsed.data.decision === "APPROVED_TO_START") {
        const campaign = await tx.campaign.findUnique({
          where: { id },
          select: { slots: true, status: true, brandId: true },
        });
        if (!campaign || campaign.status !== "PUBLISHED") {
          throw new Error("CAMPAIGN_NOT_ACCEPTING");
        }

        const acceptedCount = await tx.campaignApplication.count({
          where: { campaignId: id, status: "ACCEPTED" },
        });
        if (acceptedCount >= campaign.slots) {
          throw new Error("CAMPAIGN_FULL");
        }
      }

      const updated = await tx.campaignApplication.update({
        where: { id: app.id },
        data: { status: parsed.data.decision === "APPROVED_TO_START" ? "ACCEPTED" : parsed.data.decision },
      });

      if (parsed.data.decision === "REJECTED") {
        await tx.applicationOffer.updateMany({ where: { applicationId: app.id, status: "PENDING" }, data: { status: "DECLINED", respondedById: user.id, respondedAt: new Date() } });
      }

      if (parsed.data.decision === "ACCEPTED" || parsed.data.decision === "APPROVED_TO_START") {
        const approved = parsed.data.decision === "APPROVED_TO_START";
        const collaboration = await tx.collaboration.upsert({
          where: { applicationId: app.id },
          create: { applicationId: app.id, campaignId: id, creatorProfileId: current.creatorProfileId, agreedAmount: approved ? approvedAmount : app.proposedRate, ...(approved ? { status: "READY_TO_START" } : {}) },
          update: { agreedAmount: approved ? approvedAmount : app.proposedRate, ...(approved ? { status: "READY_TO_START" } : {}) },
        });
        if (approved) {
          const campaignForWallet = await tx.campaign.findUnique({ where: { id }, select: { brandId: true } });
          if (!campaignForWallet) throw new Error("CAMPAIGN_NOT_FOUND");
          const brandWallet = await tx.wallet.upsert({ where: { brandId: campaignForWallet.brandId }, create: { brandId: campaignForWallet.brandId }, update: {} });
          const existingHold = await tx.walletTransaction.findFirst({ where: { walletId: brandWallet.id, collaborationId: collaboration.id, type: "ESCROW_HOLD", direction: "DEBIT" } });
          if (!existingHold) {
            const reserveAmount = collaboration.agreedAmount ?? approvedAmount!;
            const reserved = await tx.wallet.updateMany({ where: { id: brandWallet.id, balance: { gte: reserveAmount } }, data: { balance: { decrement: reserveAmount }, heldBalance: { increment: reserveAmount } } });
            if (reserved.count !== 1) throw new Error("INSUFFICIENT_WALLET_BALANCE");
            await tx.walletTransaction.create({ data: { walletId: brandWallet.id, amount: reserveAmount, direction: "DEBIT", type: "ESCROW_HOLD", status: "HELD", collaborationId: collaboration.id, actorId: user.id, note: "Campaign funds held for " + app.campaign.id } });
          }
          const creator = await tx.creatorProfile.findUnique({ where: { id: current.creatorProfileId }, select: { userId: true } });
          if (creator) await tx.notification.create({ data: { userId: creator.userId, type: "COLLABORATION_READY_TO_START", title: "Brand approved your application", body: "The brand approved the campaign amount of " + String.fromCharCode(0x20B9) + approvedAmount!.toLocaleString("en-IN") + ". You can now start the campaign.", href: "/dashboard/creator/collaborations/" + collaboration.id } });
          await tx.collaborationEvent.create({ data: { collaborationId: collaboration.id, actorId: user.id, action: "APPROVE_START", message: "Brand approved the creator rate, secured the campaign funds, and authorized campaign start.", metadata: { agreedAmount: approvedAmount, fundsHeld: true, from: "PENDING_START", to: "READY_TO_START" } } });
        }
        return { application: updated, collaboration };
      }
      return { application: updated };
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10_000,
      timeout: 30_000,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "PRICE_MUST_BE_POSITIVE") return NextResponse.json({ error: "The agreed campaign amount must be greater than zero to reserve funds." }, { status: 409 });
      if (error.message === "INSUFFICIENT_WALLET_BALANCE") return NextResponse.json({ error: "Your wallet does not have enough available funds. Contact Buildin to add funds before approving this creator." }, { status: 409 });
      if (error.message === "DIRECT_APPROVAL_UNAVAILABLE") return NextResponse.json({ error: "Direct approval requires an amount and must happen before negotiation. Use the amount field on the application card or agree on terms in the negotiation panel." }, { status: 409 });
      if (error.message === "CAMPAIGN_FULL") {
        return NextResponse.json({ error: "All creator slots for this campaign have been filled." }, { status: 409 });
      }
      if (error.message === "CAMPAIGN_NOT_ACCEPTING") {
        return NextResponse.json({ error: "This campaign is not accepting creator selections." }, { status: 409 });
      }
      if (error.message === "APPLICATION_NO_LONGER_ACTIONABLE") {
        return NextResponse.json({ error: "This application has already been decided." }, { status: 409 });
      }
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Another application decision was processed at the same time. Please retry." }, { status: 409 });
    }
    throw error;
  }
}
