import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { updatePaymentMethodSchema } from "@/lib/validation";

const uuidSchema = z.string().uuid("Invalid payment method ID");

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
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

    return NextResponse.json({ paymentMethod });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return errorResponse(new AppError("NOT_FOUND", "Payment method not found", 404));
    }
    return errorResponse(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin(["OWNER"]);
    const { id } = await context.params;
    const idParsed = uuidSchema.safeParse(id);
    if (!idParsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid payment method ID", 400);
    }

    await prisma.paymentMethodConfig.delete({
      where: { id: idParsed.data },
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return errorResponse(new AppError("NOT_FOUND", "Payment method not found", 404));
    }
    return errorResponse(err);
  }
}
