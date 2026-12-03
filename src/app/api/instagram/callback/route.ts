import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { encryptInstagramToken } from "@/lib/instagram-token";

const apiVersion = process.env.INSTAGRAM_GRAPH_API_VERSION || "v22.0";

type GraphError = {
  error?: { message?: string; type?: string; code?: number };
};

type TokenResponse = GraphError & {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
};

type GraphUserResponse = GraphError & {
  id?: string;
};

type InstagramAccountsResponse = GraphError & {
  data?: Array<{
    id?: string;
    username?: string;
    account_type?: string;
    followers_count?: number;
    media_count?: number;
  }>;
};

async function graphGet<T>(path: string, accessToken: string): Promise<T> {
  const endpoint = new URL(`https://graph.facebook.com/${apiVersion}/${path}`);
  endpoint.searchParams.set("access_token", accessToken);

  const response = await fetch(endpoint, { cache: "no-store" });
  const payload = (await response.json()) as T & GraphError;

  if (!response.ok || payload.error) {
    throw new Error(payload.error?.message || `Meta Graph request failed (${response.status})`);
  }

  return payload;
}

function redirectToAnalytics(origin: string, error?: string) {
  const target = new URL("/dashboard/creator/analytics", origin);
  if (error) target.searchParams.set("instagram_error", error);
  return NextResponse.redirect(target);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("instagram_oauth_state")?.value;
  cookieStore.delete("instagram_oauth_state");

  const user = await getCurrentUser();

  if (!user || user.role !== "CREATOR") {
    return NextResponse.redirect(new URL("/sign-in", url.origin));
  }

  if (!expectedState || url.searchParams.get("state") !== expectedState) {
    return redirectToAnalytics(url.origin, "state");
  }

  if (url.searchParams.has("error")) {
    return redirectToAnalytics(url.origin, "cancelled");
  }

  const code = url.searchParams.get("code");
  const appId = process.env.INSTAGRAM_APP_ID;
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  const redirectUri = process.env.INSTAGRAM_REDIRECT_URI;

  if (!code || !appId || !appSecret || !redirectUri || !process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY) {
    return redirectToAnalytics(url.origin, "config");
  }

  try {
    // Facebook Login for Business authorization-code exchange.
    const tokenUrl = new URL(`https://graph.facebook.com/${apiVersion}/oauth/access_token`);
    tokenUrl.search = new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirectUri,
      code,
    }).toString();

    const tokenResponse = await fetch(tokenUrl, { cache: "no-store" });
    const token = (await tokenResponse.json()) as TokenResponse;

    if (!tokenResponse.ok || !token.access_token || token.error) {
      throw new Error(token.error?.message || "Meta token exchange failed");
    }

    const accessToken = token.access_token;

    // Identify the Meta user/system user associated with this token.
    const metaUser = await graphGet<GraphUserResponse>("me?fields=id", accessToken);
    if (!metaUser.id) {
      throw new Error("Meta did not return a user ID");
    }

    // Find Instagram accounts the configuration granted to this token.
    const accounts = await graphGet<InstagramAccountsResponse>(
      `${metaUser.id}/assigned_instagram_accounts?fields=id,username,account_type,followers_count,media_count`,
      accessToken
    );

    const eligibleAccounts = (accounts.data ?? []).filter(
      (account) => account.id && account.username
    );

    if (eligibleAccounts.length !== 1) {
      throw new Error(
        eligibleAccounts.length === 0
          ? "No eligible Instagram professional account was granted. Check Meta configuration, assets, and permissions."
          : "More than one Instagram account was granted. Configure the Meta login flow to grant exactly one account before connecting."
      );
    }
    const instagramAccount = eligibleAccounts[0];

    const creator = await prisma.creatorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });

    if (!creator) {
      throw new Error("Creator profile not found");
    }

    const encryptedAccessToken = encryptInstagramToken(accessToken);

    await prisma.socialAccount.upsert({
      where: {
        creatorProfileId_platform: {
          creatorProfileId: creator.id,
          platform: "INSTAGRAM",
        },
      },
      create: {
        creatorProfileId: creator.id,
        platform: "INSTAGRAM",
        handle: instagramAccount.username,
        profileUrl: `https://www.instagram.com/${instagramAccount.username}/`,
        followers: instagramAccount.followers_count ?? null,
        source: "INSTAGRAM_OAUTH",
        instagramUserId: instagramAccount.id,
        instagramAccessToken: encryptedAccessToken,
        // SUAT may not return expires_in; null means no expiry was provided.
        instagramTokenExpiresAt: token.expires_in
          ? new Date(Date.now() + token.expires_in * 1000)
          : null,
      },
      update: {
        handle: instagramAccount.username,
        profileUrl: `https://www.instagram.com/${instagramAccount.username}/`,
        followers: instagramAccount.followers_count ?? null,
        source: "INSTAGRAM_OAUTH",
        instagramUserId: instagramAccount.id,
        instagramAccessToken: encryptInstagramToken(accessToken),
        instagramTokenExpiresAt: token.expires_in
          ? new Date(Date.now() + token.expires_in * 1000)
          : null,
      },
    });

    return redirectToAnalytics(url.origin, "connected");
  } catch (error) {
    // Do not log the authorization code, access token, or full request URL.
    console.error(
      "Instagram callback failed:",
      error instanceof Error ? error.message : "Unknown error"
    );
    return redirectToAnalytics(url.origin, "connect");
  }
}