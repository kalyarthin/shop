import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { updatePaymentMethodSchema } from "@/lib/validation";

const uuidSchema = z.string().uuid("Invalid payment method ID");

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceRateLimit(req, "admin-payment-method-update", 60, 60_000);
    await requireAdmin(["OWNER"]);
    const { id } = await context.params;
    const idParsed = uuidSchema.safeParse(id);
    if (!idParsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid payment method ID", 400);
    }

    const body = await req.json();
    const parsed = updatePaymentMethodSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid payment method update payload",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const paymentMethod = await prisma.paymentMethodConfig.update({
      where: { id: idParsed.data },
      data: parsed.data,
    });

    return NextResponse.json(
      { paymentMethod },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return errorResponse(new AppError("NOT_FOUND", "Payment method not found", 404));
    }
    return errorResponse(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceRateLimit(req, "admin-payment-method-delete", 60, 60_000);
    await requireAdmin(["OWNER"]);
    const { id } = await context.params;
    const idParsed = uuidSchema.safeParse(id);
    if (!idParsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid payment method ID", 400);
    }

    await prisma.paymentMethodConfig.delete({
      where: { id: idParsed.data },
    });

    return NextResponse.json(
      { deleted: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return errorResponse(new AppError("NOT_FOUND", "Payment method not found", 404));
    }
    return errorResponse(err);
  }
}
