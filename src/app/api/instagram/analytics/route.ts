import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { decryptInstagramToken } from "@/lib/instagram-token";

const version = process.env.INSTAGRAM_GRAPH_API_VERSION || "v22.0";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator account required" }, { status: 403 });
  }

  const profile = await prisma.creatorProfile.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });

  if (!profile) {
    return NextResponse.json({ error: "Creator profile not found" }, { status: 404 });
  }

  const account = await prisma.socialAccount.findUnique({
    where: {
      creatorProfileId_platform: {
        creatorProfileId: profile.id,
        platform: "INSTAGRAM",
      },
    },
    select: {
      handle: true,
      followers: true,
      source: true,
      instagramUserId: true,
      instagramAccessToken: true,
      instagramTokenExpiresAt: true,
    },
  });

  if (
    !account ||
    account.source !== "INSTAGRAM_OAUTH" ||
    !account.instagramAccessToken ||
    !account.instagramUserId
  ) {
    return NextResponse.json({ connected: false });
  }

  if (
    account.instagramTokenExpiresAt &&
    account.instagramTokenExpiresAt.getTime() < Date.now()
  ) {
    return NextResponse.json({
      connected: true,
      expired: true,
      handle: account.handle,
    });
  }

  try {
    const token = decryptInstagramToken(account.instagramAccessToken);
    const endpoint = new URL(
      `https://graph.facebook.com/${version}/${account.instagramUserId}/insights`
    );

    endpoint.searchParams.set(
      "metric",
      "reach,profile_views,total_interactions"
    );
    endpoint.searchParams.set("period", "day");
    endpoint.searchParams.set("access_token", token);

    const response = await fetch(endpoint, { cache: "no-store" });
    const payload = await response.json();

    if (!response.ok) {
      return NextResponse.json({
        connected: true,
        handle: account.handle,
        followers: account.followers,
        insightsUnavailable: true,
        message:
          payload?.error?.message ||
          "Instagram Insights are currently unavailable for this account.",
      });
    }

    return NextResponse.json({
      connected: true,
      handle: account.handle,
      followers: account.followers,
      insights: payload.data ?? [],
    });
  } catch {
    return NextResponse.json({
      connected: true,
      handle: account.handle,
      insightsUnavailable: true,
      message: "Unable to retrieve Instagram Insights.",
    });
  }
}