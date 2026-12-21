import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { updateCategorySchema } from "@/lib/validation";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateCategorySchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid category update", 400);
    }

    const category = await prisma.categoryItem.update({
      where: { id },
      data: {
        ...(parsed.data.label !== undefined ? { label: parsed.data.label } : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      },
    });

    return NextResponse.json({ category });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;

    const existing = await prisma.categoryItem.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("NOT_FOUND", "Category not found", 404);
    }

    const productCount = await prisma.product.count({ where: { category: existing.key } });
    if (productCount > 0) {
      throw new AppError(
        "INVALID_TRANSITION",
        `Cannot delete "${existing.label}" because ${productCount} product(s) use it. Hide it instead.`,
        409
      );
    }

    await prisma.categoryItem.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
