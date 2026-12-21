import { SignJWT } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { AppError } from "./errors";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_JWT_AUDIENCE,
  AdminSession,
  JWT_ISSUER,
  getAuthSecretKey,
  verifyAdminToken,
} from "./auth-edge";

export { ADMIN_COOKIE_NAME, verifyAdminToken };
export type { AdminSession };

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function signAdminToken(session: AdminSession): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(JWT_ISSUER)
    .setAudience(ADMIN_JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getAuthSecretKey());
}

export async function requireAdmin(): Promise<AdminSession> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) {
    throw new AppError("UNAUTHORIZED", "Admin authentication required", 401);
  }
  const session = await verifyAdminToken(token);
  if (!session) {
    throw new AppError("UNAUTHORIZED", "Invalid or expired admin session", 401);
  }
  return session;
}
