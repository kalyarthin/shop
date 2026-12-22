import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { updateProductSchema } from "@/lib/validation";

const DEFAULT_SIZE_GUIDE_ROWS = [
  { size: "XS", chest: "40", length: "26", shoulder: "19.5" },
  { size: "S", chest: "42", length: "27", shoulder: "20.5" },
  { size: "M", chest: "44", length: "28", shoulder: "21.5" },
  { size: "L", chest: "46", length: "29", shoulder: "22.5" },
  { size: "XL", chest: "48", length: "30", shoulder: "23.5" },
  { size: "XXL", chest: "50", length: "31", shoulder: "24.5" },
];

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        variants: {
          orderBy: [{ color: "asc" }, { size: "asc" }],
        },
      },
    });

    if (!product) {
      throw new AppError("NOT_FOUND", "Product not found", 404);
    }

    return NextResponse.json({ product });
  } catch (err) {
    return errorResponse(err);
  }
}

function revalidateCatalogPaths() {
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/admin/products");
}

async function deleteProductById(id: string) {
  const existing = await prisma.product.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Product not found", 404);
  }
  await prisma.product.delete({ where: { id } });
  revalidateCatalogPaths();
  return NextResponse.json({ ok: true });
}

async function updateProductFromBody(id: string, body: unknown) {
  const parsed = updateProductSchema.safeParse(body);

  if (!parsed.success) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Invalid product update payload",
      400,
      parsed.error.flatten().fieldErrors
    );
  }

  const d = parsed.data;
  const product = await prisma.$transaction(async (tx) => {
    if (d.sizes !== undefined) {
      const existingVariants = await tx.productVariant.findMany({
        where: { productId: id },
      });
      const checkedSizes = d.sizes.map((s) => s.size.toUpperCase());
      const checkedSet = new Set(checkedSizes);

      await tx.productVariant.deleteMany({
        where: {
          productId: id,
          size: { notIn: checkedSizes },
        },
      });

      const colors = Array.from(new Set(existingVariants.map((v) => v.color)));
      const targetColors = colors.length > 0 ? colors : ["Default"];
      const currentProduct = await tx.product.findUnique({
        where: { id },
        select: { slug: true },
      });
      const prefix =
        (d.slug ?? currentProduct?.slug ?? "ITEM")
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "")
          .slice(0, 8) || "ITEM";

      for (const entry of d.sizes) {
        const sizeUpper = entry.size.toUpperCase();
        for (const color of targetColors) {
          const match = existingVariants.find(
            (v) => v.color === color && v.size.toUpperCase() === sizeUpper
          );
          if (match) {
            if (entry.stock !== undefined && entry.stock !== match.stock) {
              await tx.productVariant.update({
                where: { id: match.id },
                data: { stock: entry.stock },
              });
            }
          } else {
            await tx.productVariant.create({
              data: {
                productId: id,
                color,
                size: sizeUpper,
                stock: entry.stock ?? 10,
                sku: `RF-${prefix}-${color.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4)}-${sizeUpper}-${Date.now().toString(36).slice(-4)}`,
              },
            });
          }
        }
      }

      const sizeGuideRows = DEFAULT_SIZE_GUIDE_ROWS.filter((row) =>
        checkedSet.has(row.size)
      );
      return tx.product.update({
        where: { id },
        data: {
          ...(d.name !== undefined ? { name: d.name } : {}),
          ...(d.slug !== undefined ? { slug: d.slug } : {}),
          ...(d.category !== undefined ? { category: d.category } : {}),
          ...(d.description !== undefined ? { description: d.description } : {}),
          ...(d.basePriceMmk !== undefined ? { basePriceMmk: d.basePriceMmk } : {}),
          ...(d.imageUrls !== undefined ? { imageUrls: d.imageUrls } : {}),
          ...(d.isFeatured !== undefined ? { isFeatured: d.isFeatured } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          sizeGuide: {
            unit: "inches",
            modelNote: "Relaxed unisex boxy fit.",
            rows: sizeGuideRows,
          },
        },
        include: { variants: true },
      });
    }

    return tx.product.update({
      where: { id },
      data: {
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.slug !== undefined ? { slug: d.slug } : {}),
        ...(d.category !== undefined ? { category: d.category } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.basePriceMmk !== undefined ? { basePriceMmk: d.basePriceMmk } : {}),
        ...(d.imageUrls !== undefined ? { imageUrls: d.imageUrls } : {}),
        ...(d.isFeatured !== undefined ? { isFeatured: d.isFeatured } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
      },
      include: { variants: true },
    });
  });

  revalidateCatalogPaths();
  return NextResponse.json({ product });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();
    return await updateProductFromBody(id, body);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return errorResponse(
        new AppError("DUPLICATE_REQUEST", "A product with this slug already exists.", 409)
      );
    }
    return errorResponse(err);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = (await req.json()) as Record<string, unknown>;
    if (body?.action === "delete" || body?.delete === true) {
      return await deleteProductById(id);
    }
    return await updateProductFromBody(id, body);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return errorResponse(
        new AppError("DUPLICATE_REQUEST", "A product with this slug already exists.", 409)
      );
    }
    return errorResponse(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    if (body?.action === "delete" || body?._method === "DELETE") {
      return await deleteProductById(id);
    }
    throw new AppError("VALIDATION_ERROR", "Unsupported POST action on product", 400);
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
    return await deleteProductById(id);
  } catch (err) {
    return errorResponse(err);
  }
}
