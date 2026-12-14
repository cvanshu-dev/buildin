import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({ enabled: z.boolean() });
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  if (user.role !== "CREATOR") return NextResponse.json({ error: "Creator account required." }, { status: 403 });
  const profile = await prisma.creatorProfile.findUnique({ where: { userId: user.id }, select: { shareInstagramAnalyticsWithBrands: true } });
  if (!profile) return NextResponse.json({ error: "Creator profile not found." }, { status: 404 });
  return NextResponse.json({ enabled: profile.shareInstagramAnalyticsWithBrands }, { headers: { "Cache-Control": "private, no-store" } });
}
export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  if (user.role !== "CREATOR") return NextResponse.json({ error: "Creator account required." }, { status: 403 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "A valid sharing preference is required." }, { status: 400 });
  const profile = await prisma.creatorProfile.update({ where: { userId: user.id }, data: { shareInstagramAnalyticsWithBrands: parsed.data.enabled }, select: { shareInstagramAnalyticsWithBrands: true } });
  return NextResponse.json({ enabled: profile.shareInstagramAnalyticsWithBrands }, { headers: { "Cache-Control": "private, no-store" } });
}
