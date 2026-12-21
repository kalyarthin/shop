export type OAuthProvider = "google" | "facebook";

export const OAUTH_STATE_COOKIE = "kalyar_oauth_state";

export interface OAuthProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

export function isSupportedProvider(value: string): value is OAuthProvider {
  return value === "google" || value === "facebook";
}

export function getAppBaseUrl(reqUrl: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const parsed = new URL(reqUrl);
  return `${parsed.protocol}//${parsed.host}`;
}

export function getOAuthCredentials(provider: OAuthProvider): {
  clientId: string;
  clientSecret: string;
} | null {
  if (provider === "google") {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) return null;
    return { clientId, clientSecret };
  }

  const clientId = process.env.FACEBOOK_CLIENT_ID?.trim();
  const clientSecret = process.env.FACEBOOK_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function buildOAuthAuthorizeUrl(params: {
  provider: OAuthProvider;
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const { provider, clientId, redirectUri, state } = params;
  if (provider === "google") {
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("state", state);
    url.searchParams.set("prompt", "select_account");
    return url.toString();
  }

  const url = new URL("https://www.facebook.com/v20.0/dialog/oauth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "email,public_profile");
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeCodeAndFetchProfile(params: {
  provider: OAuthProvider;
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<OAuthProfile> {
  const { provider, code, clientId, clientSecret, redirectUri } = params;

  if (provider === "google") {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      throw new Error("Failed to exchange Google authorization code.");
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new Error("Google did not return an access token.");
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!userRes.ok) {
      throw new Error("Failed to fetch Google user profile.");
    }
    const user = (await userRes.json()) as { id?: string; email?: string; name?: string; picture?: string };
    if (!user.id || !user.email) {
      throw new Error("Google account did not provide an email address.");
    }

    return {
      provider: "google",
      providerAccountId: user.id,
      email: user.email.toLowerCase(),
      name: user.name?.trim() || user.email.split("@")[0] || "Customer",
      avatarUrl: user.picture,
    };
  }

  // Facebook OAuth 2.0
  const tokenUrl = new URL("https://graph.facebook.com/v20.0/oauth/access_token");
  tokenUrl.searchParams.set("client_id", clientId);
  tokenUrl.searchParams.set("client_secret", clientSecret);
  tokenUrl.searchParams.set("redirect_uri", redirectUri);
  tokenUrl.searchParams.set("code", code);

  const tokenRes = await fetch(tokenUrl.toString());
  if (!tokenRes.ok) {
    throw new Error("Failed to exchange Facebook authorization code.");
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new Error("Facebook did not return an access token.");
  }

  const profileUrl = new URL("https://graph.facebook.com/me");
  profileUrl.searchParams.set("fields", "id,name,email,picture.type(normal)");
  profileUrl.searchParams.set("access_token", tokenJson.access_token);

  const userRes = await fetch(profileUrl.toString());
  if (!userRes.ok) {
    throw new Error("Failed to fetch Facebook user profile.");
  }
  const user = (await userRes.json()) as {
    id?: string;
    email?: string;
    name?: string;
    picture?: { data?: { url?: string } };
  };
  if (!user.id) {
    throw new Error("Facebook did not return a valid user ID.");
  }

  const resolvedEmail = user.email?.trim().toLowerCase() || `fb_${user.id}@facebook.local`;

  return {
    provider: "facebook",
    providerAccountId: user.id,
    email: resolvedEmail,
    name: user.name?.trim() || "Facebook User",
    avatarUrl: user.picture?.data?.url,
  };
}
