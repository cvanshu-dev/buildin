import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/current-user";

export async function GET(request: Request) {
  const origin = process.env.BETTER_AUTH_URL
    ? new URL(process.env.BETTER_AUTH_URL).origin
    : new URL(request.url).origin;
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/sign-in", origin));
  if (user.role !== "CREATOR") return NextResponse.redirect(new URL("/dashboard", origin));
  const appId = process.env.INSTAGRAM_APP_ID;
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  const redirectUri = process.env.INSTAGRAM_REDIRECT_URI;
  if (!appId || !appSecret || !redirectUri || !process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY) {
    return NextResponse.redirect(new URL("/dashboard/creator/analytics?instagram_error=config", origin));
  }
  const state = randomBytes(32).toString("hex");
  (await cookies()).set("instagram_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/" });
  const url = new URL("https://www.instagram.com/oauth/authorize");
  url.search = new URLSearchParams({ client_id: appId, redirect_uri: redirectUri, response_type: "code", scope: "instagram_business_basic,instagram_business_manage_insights", state }).toString();
  return NextResponse.redirect(url);
}
