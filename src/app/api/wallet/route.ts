import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.role === "BRAND") {
    const membership = await prisma.brandMember.findFirst({
      where: { userId: user.id, title: "Owner" },
      select: { brandId: true, brand: { select: { name: true } } },
    });
    if (!membership) return NextResponse.json({ error: "Brand owner access required." }, { status: 403 });
    const wallet = await prisma.wallet.upsert({
      where: { brandId: membership.brandId },
      create: { brandId: membership.brandId },
      update: {},
      include: { transactions: { orderBy: { createdAt: "desc" }, take: 30 } },
    });
    return NextResponse.json({
      role: "BRAND",
      ownerName: membership.brand.name,
      wallet: { id: wallet.id, balance: wallet.balance, heldBalance: wallet.heldBalance, currency: wallet.currency },
      transactions: wallet.transactions,
    });
  }

  if (user.role === "CREATOR") {
    const profile = await prisma.creatorProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!profile) return NextResponse.json({ error: "Creator profile not found." }, { status: 404 });
    const wallet = await prisma.wallet.upsert({
      where: { creatorProfileId: profile.id },
      create: { creatorProfileId: profile.id },
      update: {},
      include: { transactions: { orderBy: { createdAt: "desc" }, take: 30 } },
    });
    const earned = await prisma.walletTransaction.aggregate({
      where: { walletId: wallet.id, direction: "CREDIT", type: "COLLABORATION_EARNED" },
      _sum: { amount: true },
    });
    const paidOut = await prisma.walletTransaction.aggregate({
      where: { walletId: wallet.id, direction: "DEBIT", type: "MANUAL_PAYOUT" },
      _sum: { amount: true },
    });
    return NextResponse.json({
      role: "CREATOR",
      wallet: {
        id: wallet.id, balance: wallet.balance, currency: wallet.currency,
        lifetimeEarned: earned._sum.amount ?? 0, lifetimePaidOut: paidOut._sum.amount ?? 0,
      },
      transactions: wallet.transactions,
    });
  }

  return NextResponse.json({ error: "Wallet is available to brand and creator accounts." }, { status: 403 });
}
