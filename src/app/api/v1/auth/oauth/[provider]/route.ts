import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import {
  OAUTH_STATE_COOKIE,
  buildOAuthAuthorizeUrl,
  getAppBaseUrl,
  getOAuthCredentials,
  isSupportedProvider,
} from "@/lib/oauth";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const baseUrl = getAppBaseUrl(req.url);

  if (!isSupportedProvider(provider)) {
    return NextResponse.redirect(`${baseUrl}/login?oauth_error=Unsupported+OAuth+provider`);
  }

  const creds = getOAuthCredentials(provider);
  if (!creds) {
    const label = provider === "google" ? "Google" : "Facebook";
    return NextResponse.redirect(
      `${baseUrl}/login?oauth_error=${encodeURIComponent(
        `${label} OAuth is not configured yet. Add ${provider.toUpperCase()}_CLIENT_ID and ${provider.toUpperCase()}_CLIENT_SECRET in .env.`
      )}`
    );
  }

  const state = randomBytes(24).toString("hex");
  const redirectUri = `${baseUrl}/api/v1/auth/oauth/${provider}/callback`;
  const authorizeUrl = buildOAuthAuthorizeUrl({
    provider,
    clientId: creds.clientId,
    redirectUri,
    state,
  });

  const res = NextResponse.redirect(authorizeUrl);
  res.cookies.set(OAUTH_STATE_COOKIE, `${provider}:${state}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 300,
  });

  return res;
}
