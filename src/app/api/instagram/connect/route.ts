import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/current-user";

const CONFIG_ID = process.env.INSTAGRAM_CONFIG_ID;

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator account required" }, { status: 403 });
  }

  const appId = process.env.INSTAGRAM_APP_ID;
  const redirectUri = process.env.INSTAGRAM_REDIRECT_URI;

  if (!appId || !redirectUri || !CONFIG_ID) {
    return NextResponse.json(
      { error: "Instagram OAuth is not configured. Set INSTAGRAM_APP_ID, INSTAGRAM_REDIRECT_URI, and INSTAGRAM_CONFIG_ID." },
      { status: 503 }
    );
  }

  const state = randomBytes(24).toString("hex");
  const cookieStore = await cookies();

  cookieStore.set("instagram_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });

  const oauthUrl = new URL("https://www.facebook.com/dialog/oauth");
  oauthUrl.search = new URLSearchParams({
    client_id: appId,
    config_id: CONFIG_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    override_default_response_type: "true",
    state,
  }).toString();

  return NextResponse.redirect(oauthUrl);
}