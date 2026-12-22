import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { createProductSchema } from "@/lib/validation";

const DEFAULT_SIZE_GUIDE_ROWS = [
  { size: "XS", chest: "40", length: "26", shoulder: "19.5" },
  { size: "S", chest: "42", length: "27", shoulder: "20.5" },
  { size: "M", chest: "44", length: "28", shoulder: "21.5" },
  { size: "L", chest: "46", length: "29", shoulder: "22.5" },
  { size: "XL", chest: "48", length: "30", shoulder: "23.5" },
  { size: "XXL", chest: "50", length: "31", shoulder: "24.5" },
];

function buildSizeGuideForSizes(sizes: Iterable<string>) {
  const allowed = new Set(Array.from(sizes, (s) => s.toUpperCase()));
  return {
    unit: "inches",
    modelNote: "Relaxed unisex boxy fit.",
    rows: DEFAULT_SIZE_GUIDE_ROWS.filter((row) => allowed.has(row.size)),
  };
}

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
    const body = (await req.json()) as Record<string, unknown>;

    if (body?.action === "delete" && typeof body?.id === "string") {
      const existing = await prisma.product.findUnique({
        where: { id: body.id },
        select: { id: true },
      });
      if (!existing) {
        throw new AppError("NOT_FOUND", "Product not found", 404);
      }
      await prisma.product.delete({ where: { id: body.id } });
      revalidatePath("/");
      revalidatePath("/shop");
      revalidatePath("/admin/products");
      return NextResponse.json({ ok: true });
    }

    const parsed = createProductSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid product post details",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { variants, sizeGuide, slug: requestedSlug, ...productData } = parsed.data;

    let uniqueSlug = requestedSlug;
    const existingSlug = await prisma.product.findUnique({
      where: { slug: uniqueSlug },
      select: { id: true },
    });
    if (existingSlug) {
      const similar = await prisma.product.findMany({
        where: { slug: { startsWith: `${requestedSlug}-` } },
        select: { slug: true },
      });
      const taken = new Set(similar.map((item) => item.slug));
      let counter = 2;
      while (taken.has(`${requestedSlug}-${counter}`)) {
        counter += 1;
      }
      uniqueSlug = `${requestedSlug}-${counter}`;
    }

    const prefix = uniqueSlug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "ITEM";
    const uniqueToken = Date.now().toString(36).slice(-4).toUpperCase();

    const product = await prisma.product.create({
      data: {
        ...productData,
        slug: uniqueSlug,
        sizeGuide: sizeGuide ?? buildSizeGuideForSizes(variants.map((v) => v.size)),
        variants: {
          create: variants.map((v, idx) => ({
            color: v.color,
            size: v.size,
            stock: v.stock,
            sku:
              v.sku ??
              `RF-${prefix}-${v.color.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4)}-${v.size.toUpperCase()}-${idx + 1}-${uniqueToken}`,
          })),
        },
      },
      include: { variants: true },
    });

    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath("/admin/products");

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
