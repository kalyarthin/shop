import { NextRequest, NextResponse } from "next/server";
import { CUSTOMER_COOKIE_NAME, getOptionalCustomer } from "@/lib/customer-auth";
import { logActivity } from "@/lib/activity-log";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const customer = await getOptionalCustomer().catch(() => null);
  if (customer) {
    await logActivity({
      userId: customer.customerId,
      action: "USER_LOGOUT",
      details: `${customer.name} (${customer.email}) signed out`,
      ipAddress: getClientIp(req),
    });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(CUSTOMER_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
