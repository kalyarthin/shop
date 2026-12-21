import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import {
  CUSTOMER_JWT_AUDIENCE,
  JWT_ISSUER,
  getAuthSecretKey,
} from "./auth-edge";

export const CUSTOMER_COOKIE_NAME = "kalyar_customer_session";

export interface CustomerSession {
  customerId: string;
  email: string;
  name: string;
}

export async function signCustomerToken(session: CustomerSession): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(JWT_ISSUER)
    .setAudience(CUSTOMER_JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecretKey());
}

export async function verifyCustomerToken(token: string): Promise<CustomerSession | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecretKey(), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: CUSTOMER_JWT_AUDIENCE,
    });
    if (
      typeof payload.customerId === "string" &&
      typeof payload.email === "string" &&
      typeof payload.name === "string"
    ) {
      return {
        customerId: payload.customerId,
        email: payload.email,
        name: payload.name,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getOptionalCustomer(): Promise<CustomerSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyCustomerToken(token);
}
