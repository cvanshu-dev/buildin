import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

const actionSchema = z.object({
  action: z.enum(["APPROVE_START", "START", "PAUSE", "RESUME", "REQUEST_COMPLETION", "COMPLETE", "CANCEL"]),
  message: z.string().trim().max(1000).optional(),
  agreedAmount: z.number().int().min(0).max(100000000).optional(),
});

async function participant(id: string, userId: string) {
  return prisma.collaboration.findFirst({
    where: { id, OR: [
      { creatorProfile: { userId } },
      { campaign: { brand: { members: { some: { userId } } } } },
    ] },
    select: {
      id: true, status: true, agreedAmount: true, pricing: { select: { creatorCompensation: true, brandPlatformFee: true, creatorPlatformFee: true, managementFee: true } }, creatorProfile: { select: { id: true, userId: true } },
      campaign: { select: { title: true, brand: { select: { id: true, members: { select: { userId: true } } } } } },
    },
  });
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const collab = await participant(id, user.id);
  if (!collab) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });
  const [events, deliverableCount, approvedDeliverables] = await Promise.all([
    prisma.collaborationEvent.findMany({ where: { collaborationId: id }, orderBy: { createdAt: "desc" }, take: 40 }),
    prisma.deliverable.count({ where: { collaborationId: id } }),
    prisma.deliverable.count({ where: { collaborationId: id, status: "APPROVED" } }),
  ]);
  const amountToReserve = collab.agreedAmount == null ? null : collab.pricing ? collab.pricing.creatorCompensation + collab.pricing.brandPlatformFee + collab.pricing.managementFee : collab.agreedAmount + Math.round(collab.agreedAmount * 0.05);
  return NextResponse.json({ status: collab.status, agreedAmount: collab.agreedAmount, amountToReserve, events, deliverableCount, approvedDeliverables, allDeliverablesApproved: deliverableCount > 0 && deliverableCount === approvedDeliverables });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid action." }, { status: 400 });
  const collab = await participant(id, user.id);
  if (!collab) return NextResponse.json({ error: "Collaboration not found." }, { status: 404 });

  const isCreator = collab.creatorProfile.userId === user.id;
  const { action, message } = parsed.data;
  if (action === "START") return NextResponse.json({ error: "Buildin operations controls the start after the brand has funded the collaboration." }, { status: 403 });
  if (action === "COMPLETE") return NextResponse.json({ error: "Buildin operations verifies completion and processes creator payout." }, { status: 403 });
  if (["PAUSE", "RESUME", "CANCEL"].includes(action) && ["READY_TO_START", "ACTIVE", "ON_HOLD"].includes(collab.status)) return NextResponse.json({ error: "Buildin operations controls changes and cancellation after the brand has funded the collaboration. Contact your assigned manager." }, { status: 403 });
  const brandRecipients = [...new Set(collab.campaign.brand.members.map(m => m.userId))].filter(x => x !== user.id);

  try {
    const result = await prisma.$transaction(async tx => {
      if (action === "REQUEST_COMPLETION") {
        if (!isCreator) throw new Error("CREATOR_ONLY");
        if (collab.status !== "ACTIVE") throw new Error("INVALID_TRANSITION");
        await tx.collaborationEvent.create({ data: { collaborationId: id, actorId: user.id, action, message: message ?? null } });
        if (brandRecipients.length) await tx.notification.createMany({ data: brandRecipients.map(userId => ({
          userId, type: "COMPLETION_REQUESTED", title: "Completion requested",
          body: `${user.name} requested completion of ${collab.campaign.title}.`,
          href: `/dashboard/brand/collaborations/${id}`,
        })) });
        return { requested: true };
      }

      if (action === "APPROVE_START") {
        if (isCreator) throw new Error("BRAND_ONLY");
        if (!["PENDING_START", "AGREEMENT_PENDING"].includes(collab.status)) throw new Error("INVALID_TRANSITION");
        const amountToSave = parsed.data.agreedAmount ?? collab.agreedAmount;
        if (amountToSave == null) throw new Error("PRICE_NOT_AGREED");
        if (amountToSave <= 0) throw new Error("PRICE_MUST_BE_POSITIVE");
        const existingPricing = await tx.collaborationPricing.findUnique({ where: { collaborationId: id } });
        if (existingPricing && existingPricing.creatorCompensation !== amountToSave) throw new Error("PRICE_MISMATCH");
        const brandPlatformFee = existingPricing?.brandPlatformFee ?? Math.round(amountToSave * 0.05);
        const creatorPlatformFee = Math.round(amountToSave * 0.05);
        const managementFee = existingPricing?.managementFee ?? 0;
        const brandTotal = amountToSave + brandPlatformFee + managementFee;
        await tx.collaborationPricing.upsert({
          where: { collaborationId: id },
          create: { collaborationId: id, creatorCompensation: amountToSave, brandPlatformFee, creatorPlatformFee, managementFee, currency: "INR", feeRateBasisPoints: 500 },
          update: { creatorCompensation: amountToSave, brandPlatformFee, creatorPlatformFee, managementFee },
        });
        const brandWallet = await tx.wallet.upsert({ where: { brandId: collab.campaign.brand.id }, create: { brandId: collab.campaign.brand.id }, update: {} });
        const existingHold = await tx.walletTransaction.findFirst({ where: { walletId: brandWallet.id, collaborationId: id, type: "ESCROW_HOLD", direction: "DEBIT", status: "HELD" } });
        if (existingHold) {
          if (existingHold.amount !== brandTotal) throw new Error("ESCROW_MISMATCH");
        } else {
          const reserved = await tx.wallet.updateMany({ where: { id: brandWallet.id, balance: { gte: brandTotal } }, data: { balance: { decrement: brandTotal }, heldBalance: { increment: brandTotal } } });
          if (reserved.count !== 1) throw new Error("INSUFFICIENT_WALLET_BALANCE");
          await tx.walletTransaction.create({ data: { walletId: brandWallet.id, amount: brandTotal, direction: "DEBIT", type: "ESCROW_HOLD", status: "HELD", collaborationId: id, actorId: user.id, note: "Campaign compensation and platform fees held for " + collab.campaign.title } });
        }
        const updated = await tx.collaboration.updateMany({
          where: { id, status: collab.status },
          data: { status: "READY_TO_START", ...(collab.agreedAmount == null ? { agreedAmount: amountToSave } : {}) },
        });
        if (updated.count !== 1) throw new Error("PRICE_NOT_AGREED");
        await tx.collaborationEvent.create({ data: { collaborationId: id, actorId: user.id, action, message: message ?? "Brand approved the agreed terms and funds were secured. Buildin operations will coordinate the start.", metadata: { from: collab.status, to: "READY_TO_START", heldAmount: brandTotal, creatorCompensation: amountToSave, brandPlatformFee, creatorPlatformFee, managementFee } } });
        await tx.notification.create({ data: {
          userId: collab.creatorProfile.userId, type: "COLLABORATION_READY_TO_START",
          title: "Brand approved the campaign",
          body: `The brand approved the agreed terms for ${collab.campaign.title}. Buildin operations will contact you before work begins.`,
          href: `/dashboard/creator/collaborations/${id}`,
        } });
        return { status: "READY_TO_START" };
      }

      if (action === "START") {
        if (!isCreator) throw new Error("CREATOR_ONLY");
        if (collab.status !== "READY_TO_START") throw new Error("INVALID_TRANSITION");
        const updated = await tx.collaboration.updateMany({ where: { id, status: "READY_TO_START" }, data: { status: "ACTIVE" } });
        if (updated.count !== 1) throw new Error("STATUS_CONFLICT");
        await tx.collaborationEvent.create({ data: { collaborationId: id, actorId: user.id, action, message: message ?? "Creator started the campaign.", metadata: { from: "READY_TO_START", to: "ACTIVE" } } });
        await tx.notification.createMany({ data: brandRecipients.map(userId => ({
          userId, type: "COLLABORATION_STARTED", title: "Creator started the campaign",
          body: `${user.name} started work on ${collab.campaign.title}.`,
          href: `/dashboard/brand/collaborations/${id}`,
        })) });
        return { status: "ACTIVE" };
      }

      if (isCreator && action !== "CANCEL") throw new Error("BRAND_ONLY");
      const allowed: Record<string, string[]> = {
        PAUSE: ["ACTIVE"], RESUME: ["ON_HOLD"], COMPLETE: ["ACTIVE"],
        CANCEL: ["PENDING_START", "AGREEMENT_PENDING", "READY_TO_START", "NEGOTIATING", "AWAITING_PAYMENT", "ACTIVE", "ON_HOLD"],
      };
      if (!allowed[action].includes(collab.status)) throw new Error("INVALID_TRANSITION");

      if (action === "COMPLETE") {
        const [deliverableCount, unfinishedDeliverables] = await Promise.all([
          tx.deliverable.count({ where: { collaborationId: id } }),
          tx.deliverable.count({ where: { collaborationId: id, status: { not: "APPROVED" } } }),
        ]);
        if (deliverableCount === 0 || unfinishedDeliverables > 0) throw new Error("WORK_REMAINS");
        const brandWallet = await tx.wallet.findUnique({ where: { brandId: collab.campaign.brand.id } });
        const hold = brandWallet ? await tx.walletTransaction.findFirst({ where: { walletId: brandWallet.id, collaborationId: id, type: "ESCROW_HOLD", direction: "DEBIT" } }) : null;
        if (brandWallet && hold) {
          const alreadyReleased = await tx.walletTransaction.findFirst({ where: { walletId: brandWallet.id, collaborationId: id, type: "ESCROW_RELEASE", direction: "CREDIT" } });
          if (!alreadyReleased) {
            const released = await tx.wallet.updateMany({ where: { id: brandWallet.id, heldBalance: { gte: hold.amount } }, data: { heldBalance: { decrement: hold.amount } } });
            if (released.count !== 1) throw new Error("ESCROW_BALANCE_MISMATCH");
            const creatorWallet = await tx.wallet.upsert({ where: { creatorProfileId: collab.creatorProfile.id }, create: { creatorProfileId: collab.creatorProfile.id }, update: {} });
            await tx.wallet.update({ where: { id: creatorWallet.id }, data: { balance: { increment: hold.amount } } });
            await tx.walletTransaction.create({ data: { walletId: brandWallet.id, amount: hold.amount, direction: "DEBIT", type: "ESCROW_RELEASE", status: "COMPLETED", collaborationId: id, actorId: user.id, note: "Held campaign funds released after completion approval" } });
            await tx.walletTransaction.create({ data: { walletId: creatorWallet.id, amount: hold.amount, direction: "CREDIT", type: "COLLABORATION_EARNED", status: "COMPLETED", collaborationId: id, actorId: user.id, note: "Campaign payment released for " + collab.campaign.title } });
            await tx.notification.create({ data: { userId: collab.creatorProfile.userId, type: "WALLET_CREDITED", title: "Campaign payment released", body: "₹" + hold.amount.toLocaleString("en-IN") + " is now available in your Buildin wallet for " + collab.campaign.title + ". Buildin will transfer it to your bank account manually.", href: "/dashboard/creator" } });
          }
        }
      }

      if (action === "CANCEL") {
        const brandWallet = await tx.wallet.findUnique({ where: { brandId: collab.campaign.brand.id } });
        const hold = brandWallet ? await tx.walletTransaction.findFirst({ where: { walletId: brandWallet.id, collaborationId: id, type: "ESCROW_HOLD", direction: "DEBIT" } }) : null;
        if (brandWallet && hold) {
          const alreadyReleased = await tx.walletTransaction.findFirst({ where: { walletId: brandWallet.id, collaborationId: id, type: "ESCROW_REFUND", direction: "CREDIT" } });
          if (!alreadyReleased) {
            const refunded = await tx.wallet.updateMany({ where: { id: brandWallet.id, heldBalance: { gte: hold.amount } }, data: { heldBalance: { decrement: hold.amount }, balance: { increment: hold.amount } } });
            if (refunded.count !== 1) throw new Error("ESCROW_BALANCE_MISMATCH");
            await tx.walletTransaction.create({ data: { walletId: brandWallet.id, amount: hold.amount, direction: "CREDIT", type: "ESCROW_REFUND", status: "COMPLETED", collaborationId: id, actorId: user.id, note: "Held campaign funds returned after collaboration cancellation" } });
          }
        }
      }

      const nextStatus = action === "PAUSE" ? "ON_HOLD" : action === "RESUME" ? "ACTIVE" : action === "CANCEL" ? "CANCELLED" : "COMPLETED";
      const changed = await tx.collaboration.updateMany({ where: { id, status: collab.status }, data: { status: nextStatus } });
      if (changed.count !== 1) throw new Error("STATUS_CONFLICT");
      await tx.collaborationEvent.create({ data: { collaborationId: id, actorId: user.id, action, message: message ?? null, metadata: { from: collab.status, to: nextStatus } } });
      const recipients = isCreator ? brandRecipients : [collab.creatorProfile.userId];
      if (recipients.length) await tx.notification.createMany({ data: recipients.map(userId => ({
        userId, type: `COLLABORATION_${nextStatus}`,
        title: `Collaboration ${nextStatus.toLowerCase().replace("_", " ")}`,
        body: `${collab.campaign.title} is now ${nextStatus.toLowerCase().replace("_", " ")}.`,
        href: isCreator ? `/dashboard/brand/collaborations/${id}` : `/dashboard/creator/collaborations/${id}`,
      })) });
      return { status: nextStatus };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return NextResponse.json({ error: "This collaboration changed concurrently. Refresh and retry." }, { status: 409 });
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        CREATOR_ONLY: "Only the creator can perform this action.",
        PRICE_NOT_AGREED: "The agreed price must be recorded before the brand can approve the campaign start.",
        PRICE_MUST_BE_POSITIVE: "The agreed campaign amount must be greater than zero to reserve funds.",
        INSUFFICIENT_WALLET_BALANCE: "Your wallet does not have enough available funds for creator compensation and Buildin fees. Add funds before approving the collaboration.",
        PRICE_MISMATCH: "The saved pricing does not match the final negotiated creator amount. Contact Buildin operations before approving.",
        ESCROW_MISMATCH: "An existing escrow hold does not match the final brand amount. Contact Buildin operations before retrying.",
        ESCROW_BALANCE_MISMATCH: "The held campaign funds could not be reconciled. Contact Buildin support before completing this collaboration.",
        BRAND_ONLY: "Only the brand can perform this action.",
        INVALID_TRANSITION: "This collaboration status transition is not allowed.",
        STATUS_CONFLICT: "The collaboration status changed. Refresh and retry.",
        WORK_REMAINS: "Add at least one deliverable and approve every deliverable before completing the collaboration.",
      };
      if (messages[error.message]) return NextResponse.json({ error: messages[error.message] }, { status: 409 });
    }
    throw error;
  }
}
