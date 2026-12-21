import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { AppError, errorResponse } from "@/lib/errors";
import { customerLoginSchema } from "@/lib/validation";
import { CUSTOMER_COOKIE_NAME, signCustomerToken } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    enforceRateLimit(req, "customer-login", 10, 60_000);
    const body = await req.json();
    const parsed = customerLoginSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Valid email and password required", 400);
    }

    const customer = await prisma.customerUser.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });

    if (!customer || !customer.passwordHash || !(await bcrypt.compare(parsed.data.password, customer.passwordHash))) {
      throw new AppError("UNAUTHORIZED", "Invalid email or password", 401);
    }

    const token = await signCustomerToken({
      customerId: customer.id,
      email: customer.email,
      name: customer.name,
    });

    const res = NextResponse.json({
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        avatarUrl: customer.avatarUrl,
      },
    });

    res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
