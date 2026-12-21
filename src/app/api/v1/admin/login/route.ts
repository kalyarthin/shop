import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AppError, errorResponse } from "@/lib/errors";
import { adminLoginSchema } from "@/lib/validation";
import { ADMIN_COOKIE_NAME, signAdminToken, verifyPassword } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    enforceRateLimit(req, "admin-login", 5, 60_000);
    const body = await req.json();
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Valid email and password required", 400);
    }

    const admin = await prisma.adminUser.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });

    if (!admin || !(await verifyPassword(parsed.data.password, admin.passwordHash))) {
      throw new AppError("UNAUTHORIZED", "Invalid email or password", 401);
    }

    const token = await signAdminToken({
      adminId: admin.id,
      email: admin.email,
      role: admin.role,
    });

    const res = NextResponse.json({
      admin: { id: admin.id, email: admin.email, role: admin.role },
    });

    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
