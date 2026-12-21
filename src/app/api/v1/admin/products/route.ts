import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { createProductSchema } from "@/lib/validation";

const DEFAULT_SIZE_GUIDE = {
  unit: "inches",
  modelNote: "Relaxed unisex boxy fit.",
  rows: [
    { size: "S", chest: "42", length: "27", shoulder: "20.5" },
    { size: "M", chest: "44", length: "28", shoulder: "21.5" },
    { size: "L", chest: "46", length: "29", shoulder: "22.5" },
    { size: "XL", chest: "48", length: "30", shoulder: "23.5" },
  ],
};

export async function GET() {
  try {
    await requireAdmin();
    const items = await prisma.product.findMany({
      orderBy: [{ createdAt: "desc" }],
      include: {
        variants: {
          orderBy: [{ color: "asc" }, { size: "asc" }],
        },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const parsed = createProductSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid product post details",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { variants, sizeGuide, slug, ...productData } = parsed.data;
    const prefix = slug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "ITEM";

    const product = await prisma.product.create({
      data: {
        ...productData,
        slug,
        sizeGuide: sizeGuide ?? DEFAULT_SIZE_GUIDE,
        variants: {
          create: variants.map((v, idx) => ({
            color: v.color,
            size: v.size,
            stock: v.stock,
            sku:
              v.sku ??
              `RF-${prefix}-${v.color.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4)}-${v.size.toUpperCase()}-${idx + 1}`,
          })),
        },
      },
      include: { variants: true },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return errorResponse(
        new AppError("DUPLICATE_REQUEST", "A product with this slug or SKU already exists.", 409)
      );
    }
    return errorResponse(err);
  }
}
