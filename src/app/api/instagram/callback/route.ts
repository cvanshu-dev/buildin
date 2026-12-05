import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { encryptInstagramToken } from "@/lib/instagram-token";

type TokenResponse = { access_token?: string; user_id?: number; expires_in?: number; error_message?: string };
type ProfileResponse = { id?: string; username?: string; account_type?: string; media_count?: number; followers_count?: number };
const apiVersion = process.env.INSTAGRAM_GRAPH_API_VERSION || "v22.0";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const user = await getCurrentUser();
  const stateCookie = (await cookies()).get("instagram_oauth_state")?.value;
  (await cookies()).delete("instagram_oauth_state");
  if (!user || user.role !== "CREATOR") return NextResponse.redirect(new URL("/login", url.origin));
  if (!stateCookie || url.searchParams.get("state") !== stateCookie) return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_error=state", url.origin));
  const code = url.searchParams.get("code");
  if (!code || url.searchParams.has("error")) return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_error=cancelled", url.origin));
  const appId = process.env.INSTAGRAM_APP_ID, appSecret = process.env.INSTAGRAM_APP_SECRET, redirectUri = process.env.INSTAGRAM_REDIRECT_URI;
  if (!appId || !appSecret || !redirectUri) return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_error=config", url.origin));
  try {
    const body = new URLSearchParams({ client_id: appId, client_secret: appSecret, grant_type: "authorization_code", redirect_uri: redirectUri, code });
    const tokenResponse = await fetch("https://api.instagram.com/oauth/access_token", { method: "POST", body });
    const token = await tokenResponse.json() as TokenResponse;
    if (!tokenResponse.ok || !token.access_token || !token.user_id) throw new Error(token.error_message || "Token exchange failed");
    const longResponse = await fetch("https://graph.instagram.com/access_token?grant_type=ig_exchange&client_secret=" + encodeURIComponent(appSecret) + "&access_token=" + encodeURIComponent(token.access_token));
    const longToken = await longResponse.json() as TokenResponse;
    const accessToken = longResponse.ok && longToken.access_token ? longToken.access_token : token.access_token;
    const expiresIn = longToken.expires_in ?? token.expires_in ?? 3600;
    const profileResponse = await fetch(`https://graph.instagram.com/${apiVersion}/me?fields=id,username,account_type,media_count,followers_count&access_token=${encodeURIComponent(accessToken)}`);
    const profile = await profileResponse.json() as ProfileResponse;
    if (!profileResponse.ok || !profile.id || !profile.username) throw new Error("Could not read Instagram profile");
    const creator = await prisma.creatorProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!creator) throw new Error("Creator profile not found");
    await prisma.socialAccount.upsert({
      where: { creatorProfileId_platform: { creatorProfileId: creator.id, platform: "INSTAGRAM" } },
      create: { creatorProfileId: creator.id, platform: "INSTAGRAM", handle: profile.username, profileUrl: `https://www.instagram.com/${profile.username}/`, followers: profile.followers_count ?? null, source: "INSTAGRAM_OAUTH", instagramUserId: profile.id, instagramAccessToken: encryptInstagramToken(accessToken), instagramTokenExpiresAt: new Date(Date.now() + expiresIn * 1000) },
      update: { handle: profile.username, profileUrl: `https://www.instagram.com/${profile.username}/`, followers: profile.followers_count ?? null, source: "INSTAGRAM_OAUTH", instagramUserId: profile.id, instagramAccessToken: encryptInstagramToken(accessToken), instagramTokenExpiresAt: new Date(Date.now() + expiresIn * 1000) },
    });
    return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_connected=1", url.origin));
  } catch {
    return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_error=connect", url.origin));
  }
}
