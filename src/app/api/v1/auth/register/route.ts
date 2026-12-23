import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, errorResponse } from "@/lib/errors";
import { customerRegisterSchema } from "@/lib/validation";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { logActivity } from "@/lib/activity-log";

export async function POST(req: NextRequest) {
  try {
    enforceRateLimit(req, "customer-register", 5, 60_000);
    const body = await req.json();
    const parsed = customerRegisterSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Please check your registration details",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const email = parsed.data.email.toLowerCase();
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);

    const customer = await prisma.customerUser.create({
      data: {
        name: parsed.data.name,
        email,
        phone: parsed.data.phone || null,
        avatarUrl: parsed.data.avatarUrl ?? null,
        passwordHash,
      },
      select: { id: true, name: true, email: true, phone: true, avatarUrl: true },
    });

    await logActivity({
      userId: customer.id,
      action: "USER_REGISTERED",
      details: `${customer.name} (${customer.email}) created an account`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return errorResponse(
        new AppError("DUPLICATE_REQUEST", "An account with this email already exists.", 409)
      );
    }
    return errorResponse(err);
  }
}
