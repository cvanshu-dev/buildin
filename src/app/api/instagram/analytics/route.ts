import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { decryptInstagramToken, encryptInstagramToken } from "@/lib/instagram-token";
import { InstagramApiError, instagramRequest, isInstagramTokenError } from "@/lib/instagram-api";

type InstagramInsights = {
  data?: {
    name: string;
    values?: { value: number; end_time?: string }[];
  }[];
};
type InstagramProfile = {
  username?: string;
  followers_count?: number;
};
type InstagramMediaList = {
  data?: {
    id: string;
    caption?: string;
    media_type?: string;
    permalink?: string;
    timestamp?: string;
    like_count?: number;
    comments_count?: number;
  }[];
};
type InstagramTokenResponse = {
  access_token?: string;
  expires_in?: number;
  error?: { message?: string; code?: number };
};

async function refreshLongLivedToken(token: string) {
  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.search = new URLSearchParams({
    grant_type: "ig_refresh_token",
    access_token: token,
  }).toString();
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const payload = (await response.json()) as InstagramTokenResponse;
  if (!response.ok || !payload.access_token) {
    throw new InstagramApiError(
      payload.error?.message || "Instagram could not refresh the access token.",
      response.status,
      payload.error?.code,
    );
  }
  return {
    accessToken: payload.access_token,
    expiresIn: payload.expires_in ?? 5_184_000,
  };
}

function latestValue(insight: { values?: { value: number; end_time?: string }[] } | undefined) {
  return insight?.values?.at(-1)?.value ?? null;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "CREATOR") return NextResponse.json({ error: "Creator account required" }, { status: 403 });

  const profile = await prisma.creatorProfile.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!profile) return NextResponse.json({ error: "Creator profile not found" }, { status: 404 });

  const account = await prisma.socialAccount.findUnique({
    where: { creatorProfileId_platform: { creatorProfileId: profile.id, platform: "INSTAGRAM" } },
    select: {
      id: true,
      handle: true,
      followers: true,
      source: true,
      instagramUserId: true,
      instagramAccessToken: true,
      instagramTokenExpiresAt: true,
    },
  });
  if (!account || account.source !== "INSTAGRAM_OAUTH" || !account.instagramAccessToken || !account.instagramUserId) {
    return NextResponse.json({ connected: false });
  }

  if (account.instagramTokenExpiresAt && account.instagramTokenExpiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ connected: true, expired: true, handle: account.handle, accountId: account.id });
  }

  try {
    let token = decryptInstagramToken(account.instagramAccessToken);
    let expiresAt = account.instagramTokenExpiresAt;
    if (expiresAt && expiresAt.getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000) {
      const refreshed = await refreshLongLivedToken(token);
      token = refreshed.accessToken;
      expiresAt = new Date(Date.now() + refreshed.expiresIn * 1000);
      await prisma.socialAccount.update({
        where: { id: account.id },
        data: {
          instagramAccessToken: encryptInstagramToken(token),
          instagramTokenExpiresAt: expiresAt,
        },
      });
    }

    const now = new Date();
    const start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
    const since = Math.floor(start.getTime() / 1000).toString();
    const until = Math.floor(now.getTime() / 1000).toString();
    const [instagramProfile, accountInsights, mediaResult] = await Promise.allSettled([
      instagramRequest<InstagramProfile>(
        "me",
        { fields: "username,followers_count" },
        token,
      ),
      instagramRequest<InstagramInsights>(
        `${account.instagramUserId}/insights`,
        {
          metric: "reach,views,accounts_engaged,total_interactions",
          period: "day",
          since,
          until,
        },
        token,
      ),
      instagramRequest<InstagramMediaList>(
        `${account.instagramUserId}/media`,
        {
          fields: "id,caption,media_type,permalink,timestamp,like_count,comments_count",
          limit: "10",
        },
        token,
      ),
    ]);

    for (const result of [instagramProfile, accountInsights, mediaResult]) {
      if (result.status === "rejected" && isInstagramTokenError(result.reason)) {
        return NextResponse.json({
          connected: true,
          expired: true,
          handle: account.handle,
          accountId: account.id,
        });
      }
    }

    const latestProfile = instagramProfile.status === "fulfilled" ? instagramProfile.value : null;
    const followers = latestProfile?.followers_count ?? account.followers;
    const handle = latestProfile?.username ?? account.handle;
    if (latestProfile && (followers !== account.followers || handle !== account.handle)) {
      await prisma.socialAccount.update({
        where: { id: account.id },
        data: { followers, handle, profileUrl: `https://www.instagram.com/${handle}/` },
      });
    }

    const insights = accountInsights.status === "fulfilled" ? accountInsights.value.data ?? [] : [];
    const media = mediaResult.status === "fulfilled" ? mediaResult.value.data ?? [] : [];
    const posts = await Promise.all(media.map(async (item) => {
      const [postInsights] = await Promise.allSettled([
        instagramRequest<InstagramInsights>(
          `${item.id}/insights`,
          { metric: "views,reach,likes,comments,saved,shares,total_interactions" },
          token,
        ),
      ]);
      const metrics = postInsights.status === "fulfilled"
        ? Object.fromEntries((postInsights.value.data ?? []).map((insight) => [insight.name, latestValue(insight)]))
        : {};
      return {
        id: item.id,
        caption: item.caption ?? "",
        mediaType: item.media_type ?? "MEDIA",
        permalink: item.permalink ?? null,
        timestamp: item.timestamp ?? null,
        likeCount: metrics.likes ?? item.like_count ?? null,
        commentsCount: metrics.comments ?? item.comments_count ?? null,
        views: metrics.views ?? null,
        reach: metrics.reach ?? null,
        shares: metrics.shares ?? null,
        saves: metrics.saved ?? null,
        interactions: metrics.total_interactions ?? null,
        insightsUnavailable: postInsights.status === "rejected",
      };
    }));

    return NextResponse.json({
      connected: true,
      handle,
      followers,
      accountId: account.id,
      period: { since: start.toISOString(), until: now.toISOString() },
      insights,
      insightsUnavailable: accountInsights.status === "rejected",
      insightsMessage: accountInsights.status === "rejected" && accountInsights.reason instanceof Error
        ? accountInsights.reason.message
        : undefined,
      media: posts,
      mediaUnavailable: mediaResult.status === "rejected",
      mediaMessage: mediaResult.status === "rejected" && mediaResult.reason instanceof Error
        ? mediaResult.reason.message
        : undefined,
    });
  } catch (error) {
    if (isInstagramTokenError(error)) {
      return NextResponse.json({
        connected: true,
        expired: true,
        handle: account.handle,
        accountId: account.id,
      });
    }
    console.error("Instagram analytics request failed.");
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to retrieve Instagram analytics." },
      { status: error instanceof InstagramApiError ? 502 : 500 },
    );
  }
}
