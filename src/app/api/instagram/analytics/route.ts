import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { decryptInstagramToken } from "@/lib/instagram-token";

const version = process.env.INSTAGRAM_GRAPH_API_VERSION || "v22.0";
const METRICS = ["reach", "profile_views", "total_interactions"] as const;

type Insight = {
  name: string;
  values?: { value: number; end_time?: string }[];
  title?: string;
  description?: string;
};

async function fetchMetric(
  instagramUserId: string,
  token: string,
  metric: (typeof METRICS)[number]
): Promise<{ insight?: Insight; unavailable?: string }> {
  const endpoint = new URL(
    `https://graph.facebook.com/${version}/${instagramUserId}/insights`
  );
  endpoint.searchParams.set("metric", metric);
  endpoint.searchParams.set("period", "day");
  endpoint.searchParams.set("access_token", token);

  try {
    const response = await fetch(endpoint, { cache: "no-store" });
    const payload = await response.json();
    if (!response.ok || payload?.error) {
      return {
        unavailable:
          typeof payload?.error?.message === "string"
            ? payload.error.message
            : `Meta did not provide ${metric} (HTTP ${response.status}).`,
      };
    }
    const insight = (payload?.data ?? []).find(
      (item: Insight) => item.name === metric
    ) as Insight | undefined;
    return insight
      ? { insight }
      : { unavailable: `Meta returned no data for ${metric}.` };
  } catch {
    return { unavailable: `Unable to retrieve ${metric} from Meta.` };
  }
}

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
    account.instagramTokenExpiresAt.getTime() <= Date.now()
  ) {
    return NextResponse.json({
      connected: true,
      expired: true,
      handle: account.handle,
      followers: account.followers,
    });
  }

  let token: string;
  try {
    token = decryptInstagramToken(account.instagramAccessToken);
  } catch {
    return NextResponse.json({
      connected: true,
      handle: account.handle,
      followers: account.followers,
      insightsUnavailable: true,
      message: "The saved Instagram credential cannot be decrypted. Reconnect Instagram.",
    });
  }

  const results = await Promise.all(
    METRICS.map((metric) => fetchMetric(account.instagramUserId!, token, metric))
  );
  const insights = results.flatMap((result) => result.insight ? [result.insight] : []);
  const unavailableMetrics = results.flatMap((result, index) =>
    result.unavailable ? [{ metric: METRICS[index], reason: result.unavailable }] : []
  );

  return NextResponse.json({
    connected: true,
    handle: account.handle,
    followers: account.followers,
    insights,
    ...(unavailableMetrics.length ? { unavailableMetrics } : {}),
    insightsUnavailable: insights.length === 0,
  });
}
