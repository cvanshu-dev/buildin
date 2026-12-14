import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "BRAND") return NextResponse.json({ error: "Brand account required." }, { status: 403 });

  const owner = await prisma.brandMember.findFirst({
    where: { userId: user.id, title: "Owner" },
    select: { brandId: true },
  });
  if (!owner) return NextResponse.json({ error: "Brand owner access required." }, { status: 403 });

  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const campaignId = params.get("campaignId");
  const category = params.get("category");
  const search = params.get("search")?.trim();
  const where = {
    campaign: { brandId: owner.brandId, ...(campaignId ? { id: campaignId } : {}) },
    ...(status && status !== "ALL" ? { status } : {}),
    ...(category ? { creatorProfile: { OR: [{ categories: { has: category } }, { specialties: { has: category } }] } } : {}),
    ...(search ? { creatorProfile: { ...(category ? { OR: [{ categories: { has: category } }, { specialties: { has: category } }] } : {}), displayName: { contains: search, mode: "insensitive" as const } } } : {}),
  };

  const [applications, grouped, campaigns] = await Promise.all([
    prisma.campaignApplication.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 250,
      select: {
        id: true, pitch: true, proposedRate: true, status: true, createdAt: true,
        collaboration: { select: { id: true, status: true, agreedAmount: true } },
        campaign: { select: { id: true, title: true, categories: true, platforms: true, deliverables: true, contentFormats: true, coverImageUrl: true, currency: true } },
        creatorProfile: {
          select: {
            id: true, displayName: true, city: true, state: true, categories: true, specialties: true,
            user: { select: { image: true } },
            socialAccounts: { select: { platform: true, handle: true, followers: true, profileUrl: true } },
            portfolioItems: { orderBy: { sortOrder: "asc" }, take: 5, select: { id: true, title: true, mediaUrl: true, mediaType: true } },
          },
        },
      },
    }),
    prisma.campaignApplication.groupBy({
      by: ["status"],
      where: { campaign: { brandId: owner.brandId } },
      _count: { _all: true },
    }),
    prisma.campaign.findMany({
      where: { brandId: owner.brandId },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, categories: true, status: true },
    }),
  ]);

  const counts = Object.fromEntries(grouped.map((item) => [item.status, item._count._all]));
  const total = grouped.reduce((sum, item) => sum + item._count._all, 0);
  return NextResponse.json({ applications, counts, total, campaigns });
}
