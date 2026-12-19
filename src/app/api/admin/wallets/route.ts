import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const allowed = ["ADMIN", "SUPER_ADMIN", "FINANCE_MANAGER"];

export async function GET() {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!allowed.includes(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [brands, creators] = await Promise.all([
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, wallet: { select: { id: true, balance: true, heldBalance: true, currency: true } } },
    }),
    prisma.creatorProfile.findMany({
      orderBy: { displayName: "asc" },
      select: { id: true, displayName: true, user: { select: { name: true, email: true } }, wallet: { select: { id: true, balance: true, currency: true } } },
    }),
  ]);

  return NextResponse.json({
    brands: brands.map(brand => ({ ...brand, wallet: brand.wallet ?? { balance: 0, heldBalance: 0, currency: "INR" } })),
    creators: creators.map(creator => ({ ...creator, wallet: creator.wallet ?? { balance: 0, currency: "INR" } })),
  });
}

const schema = z.object({
  action: z.enum(["CREDIT_BRAND", "CREDIT_CREATOR", "PAY_CREATOR"]),
  ownerId: z.string().min(1).max(100),
  amount: z.number().int().min(1).max(100000000),
  note: z.string().trim().min(3).max(500),
  reference: z.string().trim().max(180).optional(),
});

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!allowed.includes(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid wallet action." }, { status: 400 });
  }

  const { action, ownerId, amount, note, reference } = parsed.data;

  try {
    await prisma.$transaction(async tx => {
      if (action === "CREDIT_BRAND") {
        const brand = await tx.brand.findUnique({ where: { id: ownerId }, select: { id: true } });
        if (!brand) throw new Error("OWNER_NOT_FOUND");

        const wallet = await tx.wallet.upsert({
          where: { brandId: ownerId },
          create: { brandId: ownerId },
          update: {},
        });
        await tx.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: amount } } });
        await tx.walletTransaction.create({
          data: { walletId: wallet.id, amount, direction: "CREDIT", type: "MANUAL_TOP_UP", note, reference: reference || null, actorId: actor.id },
        });
        await tx.auditLog.create({
          data: { actorId: actor.id, action: "WALLET_MANUAL_TOP_UP", entityType: "Wallet", entityId: wallet.id, metadata: { ownerId, amount, note, reference: reference || null } },
        });
        return;
      }

      const profile = await tx.creatorProfile.findUnique({
        where: { id: ownerId },
        select: { id: true, userId: true },
      });
      if (!profile) throw new Error("OWNER_NOT_FOUND");

      const wallet = await tx.wallet.upsert({
        where: { creatorProfileId: ownerId },
        create: { creatorProfileId: ownerId },
        update: {},
      });

      if (action === "CREDIT_CREATOR") {
        await tx.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: amount } } });
        await tx.walletTransaction.create({
          data: { walletId: wallet.id, amount, direction: "CREDIT", type: "MANUAL_CREDIT", note, reference: reference || null, actorId: actor.id },
        });
        await tx.notification.create({
          data: {
            userId: profile.userId,
            type: "WALLET_CREDIT",
            title: "Wallet credited",
            body: "Buildin added ₹" + amount.toLocaleString("en-IN") + " to your wallet. " + note,
            href: "/dashboard/creator",
          },
        });
        await tx.auditLog.create({
          data: { actorId: actor.id, action: "WALLET_MANUAL_CREDIT", entityType: "Wallet", entityId: wallet.id, metadata: { ownerId, amount, note, reference: reference || null } },
        });
        return;
      }

      const debit = await tx.wallet.updateMany({
        where: { id: wallet.id, balance: { gte: amount } },
        data: { balance: { decrement: amount } },
      });
      if (debit.count !== 1) throw new Error("INSUFFICIENT_BALANCE");

      await tx.walletTransaction.create({
        data: { walletId: wallet.id, amount, direction: "DEBIT", type: "MANUAL_PAYOUT", status: "COMPLETED", note, reference: reference || null, actorId: actor.id },
      });
      await tx.notification.create({
        data: {
          userId: profile.userId,
          type: "WALLET_PAYOUT",
          title: "Wallet payout processed",
          body: "Buildin has marked ₹" + amount.toLocaleString("en-IN") + " as transferred to your bank account. " + note,
          href: "/dashboard/creator",
        },
      });
      await tx.auditLog.create({
        data: { actorId: actor.id, action: "WALLET_MANUAL_PAYOUT", entityType: "Wallet", entityId: wallet.id, metadata: { ownerId, amount, note, reference: reference || null } },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return NextResponse.json({
      error: message === "OWNER_NOT_FOUND"
        ? "Wallet owner not found."
        : message === "INSUFFICIENT_BALANCE"
          ? "Payout exceeds the creator's wallet balance."
          : "Unable to update wallet.",
    }, { status: 400 });
  }
}
