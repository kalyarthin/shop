import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CUSTOMER_COOKIE_NAME, signCustomerToken } from "@/lib/customer-auth";
import { logActivity } from "@/lib/activity-log";
import { getClientIp } from "@/lib/rate-limit";
import {
  OAUTH_STATE_COOKIE,
  exchangeCodeAndFetchProfile,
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

  const { searchParams } = req.nextUrl;
  const errorParam = searchParams.get("error");
  if (errorParam) {
    return NextResponse.redirect(`${baseUrl}/login?oauth_error=Sign+in+was+cancelled`);
  }

  const code = searchParams.get("code");
  const returnedState = searchParams.get("state");
  const storedState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !returnedState || storedState !== `${provider}:${returnedState}`) {
    return NextResponse.redirect(`${baseUrl}/login?oauth_error=Invalid+OAuth+state`);
  }

  const creds = getOAuthCredentials(provider);
  if (!creds) {
    return NextResponse.redirect(`${baseUrl}/login?oauth_error=OAuth+provider+not+configured`);
  }

  try {
    const redirectUri = `${baseUrl}/api/v1/auth/oauth/${provider}/callback`;
    const profile = await exchangeCodeAndFetchProfile({
      provider,
      code,
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      redirectUri,
    });

    const providerUpper = profile.provider.toUpperCase();
    const existingByProvider = await prisma.customerUser.findFirst({
      where: {
        authProvider: providerUpper,
        providerAccountId: profile.providerAccountId,
      },
      select: { id: true, email: true, name: true },
    });

    const customer =
      existingByProvider ??
      (await prisma.customerUser.upsert({
        where: { email: profile.email },
        update: {
          name: profile.name,
          ...(profile.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}),
          authProvider: providerUpper,
          providerAccountId: profile.providerAccountId,
        },
        create: {
          email: profile.email,
          name: profile.name,
          avatarUrl: profile.avatarUrl ?? null,
          authProvider: providerUpper,
          providerAccountId: profile.providerAccountId,
        },
        select: { id: true, email: true, name: true },
      }));

    const token = await signCustomerToken({
      customerId: customer.id,
      email: customer.email,
      name: customer.name,
    });

    await logActivity({
      userId: customer.id,
      action: "USER_LOGIN",
      details: `${customer.name} (${customer.email}) signed in via ${providerUpper}`,
      ipAddress: getClientIp(req),
    });

    const res = NextResponse.redirect(`${baseUrl}/`);
    res.cookies.set(OAUTH_STATE_COOKIE, "", { maxAge: 0, path: "/" });
    res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "OAuth sign in failed";
    return NextResponse.redirect(
      `${baseUrl}/login?oauth_error=${encodeURIComponent(message)}`
    );
  }
}
