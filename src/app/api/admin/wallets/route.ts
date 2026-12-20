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

  try {
    const [brands, creators] = await Promise.all([
      prisma.brand.findMany({
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          members: {
            take: 1,
            orderBy: { createdAt: "asc" },
            select: { user: { select: { name: true, email: true } } },
          },
        },
      }),
      prisma.creatorProfile.findMany({
        orderBy: [{ displayName: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          displayName: true,
          user: { select: { name: true, email: true } },
        },
      }),
    ]);

    const wallets = await prisma.wallet.findMany({
      where: {
        OR: [
          { brandId: { in: brands.map((brand) => brand.id) } },
          { creatorProfileId: { in: creators.map((creator) => creator.id) } },
        ],
      },
      select: { id: true, brandId: true, creatorProfileId: true, balance: true, currency: true },
    });

    const brandWallets = new Map(wallets.filter((wallet) => wallet.brandId).map((wallet) => [wallet.brandId!, wallet]));
    const creatorWallets = new Map(wallets.filter((wallet) => wallet.creatorProfileId).map((wallet) => [wallet.creatorProfileId!, wallet]));

    const [transactions, totals] = await Promise.all([
      prisma.walletTransaction.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          wallet: {
            select: {
              id: true,
              brand: { select: { id: true, name: true } },
              creatorProfile: { select: { id: true, displayName: true, user: { select: { name: true, email: true } } } },
            },
          },
          actor: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.walletTransaction.groupBy({
        by: ["direction"],
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);

    return NextResponse.json({
      brands: brands.map((brand) => ({
        id: brand.id,
        name: brand.name,
        user: brand.members[0]?.user ?? null,
        wallet: brandWallets.get(brand.id) ?? { balance: 0, currency: "INR" },
      })),
      creators: creators.map((creator) => ({
        ...creator,
        wallet: creatorWallets.get(creator.id) ?? { balance: 0, currency: "INR" },
      })),
      transactions,
      totals: Object.fromEntries(totals.map((row) => [row.direction, { amount: row._sum.amount ?? 0, count: row._count._all }])),
    });
  } catch (error) {
    console.error("[admin/wallets] Failed to load wallet accounts:", error);
    return NextResponse.json({ error: "Unable to load wallet accounts. Check the server logs for the database error." }, { status: 500 });
  }
}

const schema = z.object({
  action: z.enum(["CREDIT_BRAND", "CREDIT_CREATOR"]),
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
    const result = await prisma.$transaction(async (tx) => {
      if (action === "CREDIT_BRAND") {
        const brand = await tx.brand.findUnique({ where: { id: ownerId }, select: { id: true } });
        if (!brand) throw new Error("OWNER_NOT_FOUND");

        const wallet = await tx.wallet.upsert({
          where: { brandId: ownerId },
          create: { brandId: ownerId, balance: amount },
          update: { balance: { increment: amount } },
          select: { id: true, balance: true },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id, amount, direction: "CREDIT", type: "MANUAL_TOP_UP",
            note, reference: reference || null, actorId: actor.id,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: actor.id, action: "WALLET_MANUAL_TOP_UP", entityType: "Wallet",
            entityId: wallet.id, metadata: { ownerId, amount, note, reference: reference || null },
          },
        });
        return { ownerType: "brand", walletId: wallet.id, balance: wallet.balance };
      }

      const profile = await tx.creatorProfile.findUnique({
        where: { id: ownerId },
        select: { id: true, userId: true },
      });
      if (!profile) throw new Error("OWNER_NOT_FOUND");

      // The selector uses CreatorProfile.id, so the wallet upsert must use that
      // exact unique key. Increment in the upsert itself to avoid a separate
      // read/update race and to support first-time creator wallet creation.
      const wallet = await tx.wallet.upsert({
        where: { creatorProfileId: profile.id },
        create: { creatorProfileId: profile.id, balance: amount },
        update: { balance: { increment: amount } },
        select: { id: true, balance: true },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id, amount, direction: "CREDIT", type: "MANUAL_CREDIT",
          note, reference: reference || null, actorId: actor.id,
        },
      });
      await tx.notification.create({
        data: {
          userId: profile.userId,
          type: "WALLET_CREDIT",
          title: "Wallet credited",
          body: "Buildin added ₹" + amount.toLocaleString("en-IN") + " to your wallet. " + note,
          href: "/dashboard/creator/wallet",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id, action: "WALLET_MANUAL_CREDIT", entityType: "Wallet",
          entityId: wallet.id, metadata: { ownerId, amount, note, reference: reference || null },
        },
      });
      return { ownerType: "creator", walletId: wallet.id, balance: wallet.balance };
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    console.error("[admin/wallets] Wallet credit failed:", error);
    return NextResponse.json({
      error: message === "OWNER_NOT_FOUND"
        ? "The selected brand or creator account could not be found. Refresh the account list and try again."
        : "Unable to credit this wallet. Check the server log for the exact database error.",
    }, { status: message === "OWNER_NOT_FOUND" ? 404 : 500 });
  }
}
