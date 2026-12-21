import { jwtVerify } from "jose";

export const ADMIN_COOKIE_NAME = "shop_admin_session";
export const JWT_ISSUER = "kalyar-shop";
export const ADMIN_JWT_AUDIENCE = "kalyar-admin";
export const CUSTOMER_JWT_AUDIENCE = "kalyar-customer";

export interface AdminSession {
  adminId: string;
  email: string;
  role: "OWNER" | "STAFF";
}

export function getAuthSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be set to at least 16 characters in production");
    }
    return new TextEncoder().encode("dev-only-insecure-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

export async function verifyAdminToken(token: string): Promise<AdminSession | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecretKey(), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: ADMIN_JWT_AUDIENCE,
    });
    if (
      typeof payload.adminId === "string" &&
      typeof payload.email === "string" &&
      (payload.role === "OWNER" || payload.role === "STAFF")
    ) {
      return {
        adminId: payload.adminId,
        email: payload.email,
        role: payload.role,
      };
    }
    return null;
  } catch {
    return null;
  }
}
