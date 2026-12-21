import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { ensureDefaultCategories } from "@/lib/categories";
import { createCategorySchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAdmin();
    await ensureDefaultCategories();
    const items = await prisma.categoryItem.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json({ items });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    await ensureDefaultCategories();

    const body = await req.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid category details",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const derivedKey =
      parsed.data.key ??
      parsed.data.label
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

    if (!derivedKey) {
      throw new AppError("VALIDATION_ERROR", "Category key could not be derived", 400);
    }

    const maxSort = await prisma.categoryItem.aggregate({ _max: { sortOrder: true } });

    const category = await prisma.categoryItem.create({
      data: {
        key: derivedKey,
        label: parsed.data.label,
        sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return errorResponse(
        new AppError("DUPLICATE_REQUEST", "A category with this key already exists.", 409)
      );
    }
    return errorResponse(err);
  }
}
