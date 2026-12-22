import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { createPaymentMethodSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAdmin(["OWNER", "STAFF"]);

    const items = await prisma.paymentMethodConfig.findMany({
      orderBy: [{ createdAt: "asc" }],
    });

    return NextResponse.json({ items });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin(["OWNER"]);

    const body = await req.json();
    const parsed = createPaymentMethodSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid payment method payload",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const paymentMethod = await prisma.paymentMethodConfig.create({
      data: {
        provider: parsed.data.provider,
        accountName: parsed.data.accountName,
        phoneNumber: parsed.data.phoneNumber,
        qrImageUrl: parsed.data.qrImageUrl ?? null,
        isActive: parsed.data.isActive,
        note: parsed.data.note ?? null,
      },
    });

    return NextResponse.json({ paymentMethod }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
