import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { updateVariantSchema } from "@/lib/validation";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateVariantSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid variant update payload",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const variant = await prisma.productVariant.update({
      where: { id },
      data: {
        ...(parsed.data.stock !== undefined ? { stock: parsed.data.stock } : {}),
        ...(parsed.data.priceOverrideMmk !== undefined
          ? { priceOverrideMmk: parsed.data.priceOverrideMmk }
          : {}),
      },
    });

    return NextResponse.json({ variant });
  } catch (err) {
    return errorResponse(err);
  }
}
