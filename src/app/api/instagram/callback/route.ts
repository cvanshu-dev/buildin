import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { encryptInstagramToken } from "@/lib/instagram-token";
import { instagramRequest } from "@/lib/instagram-api";

type TokenResponse = { access_token?: string; user_id?: string | number; expires_in?: number; error_message?: string };
type ProfileResponse = { user_id?: string | number; username?: string; account_type?: string; media_count?: number; followers_count?: number };

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = process.env.BETTER_AUTH_URL
    ? new URL(process.env.BETTER_AUTH_URL).origin
    : url.origin;
  const user = await getCurrentUser();
  const cookieStore = await cookies();
  const stateCookie = cookieStore.get("instagram_oauth_state")?.value;
  cookieStore.delete("instagram_oauth_state");
  if (!user || user.role !== "CREATOR") return NextResponse.redirect(new URL("/sign-in", origin));
  if (!stateCookie || url.searchParams.get("state") !== stateCookie) return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_error=state", origin));
  const code = url.searchParams.get("code");
  if (!code || url.searchParams.has("error")) return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_error=cancelled", origin));
  const appId = process.env.INSTAGRAM_APP_ID, appSecret = process.env.INSTAGRAM_APP_SECRET, redirectUri = process.env.INSTAGRAM_REDIRECT_URI;
  if (!appId || !appSecret || !redirectUri || !process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY) return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_error=config", origin));
  try {
    const body = new URLSearchParams({ client_id: appId, client_secret: appSecret, grant_type: "authorization_code", redirect_uri: redirectUri, code });
    const tokenResponse = await fetch("https://api.instagram.com/oauth/access_token", { method: "POST", body, cache: "no-store", signal: AbortSignal.timeout(15_000) });
    const token = await tokenResponse.json() as TokenResponse;
    if (!tokenResponse.ok || !token.access_token || !token.user_id) throw new Error(token.error_message || "Token exchange failed");
    const longUrl = new URL("https://graph.instagram.com/access_token");
    longUrl.search = new URLSearchParams({ grant_type: "ig_exchange", client_secret: appSecret, access_token: token.access_token }).toString();
    const longResponse = await fetch(longUrl, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    const longToken = await longResponse.json() as TokenResponse;
    if (!longResponse.ok || !longToken.access_token) throw new Error("Could not exchange for a long-lived Instagram token");
    const accessToken = longToken.access_token;
    const expiresIn = longToken.expires_in ?? 5_184_000;
    const profile = await instagramRequest<ProfileResponse>("me", { fields: "user_id,username,account_type,media_count,followers_count" }, accessToken);
    if (!profile.user_id || !profile.username) throw new Error("Could not read Instagram profile");
    const creator = await prisma.creatorProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!creator) throw new Error("Creator profile not found");
    const instagramUserId = String(profile.user_id);
    await prisma.socialAccount.upsert({
      where: { creatorProfileId_platform: { creatorProfileId: creator.id, platform: "INSTAGRAM" } },
      create: { creatorProfileId: creator.id, platform: "INSTAGRAM", handle: profile.username, profileUrl: `https://www.instagram.com/${profile.username}/`, followers: profile.followers_count ?? null, source: "INSTAGRAM_OAUTH", instagramUserId, instagramAccessToken: encryptInstagramToken(accessToken), instagramTokenExpiresAt: new Date(Date.now() + expiresIn * 1000) },
      update: { handle: profile.username, profileUrl: `https://www.instagram.com/${profile.username}/`, followers: profile.followers_count ?? null, source: "INSTAGRAM_OAUTH", instagramUserId, instagramAccessToken: encryptInstagramToken(accessToken), instagramTokenExpiresAt: new Date(Date.now() + expiresIn * 1000) },
    });
    return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_connected=1", origin));
  } catch {
    console.error("Instagram OAuth callback failed.");
    return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_error=connect", origin));
  }
}
