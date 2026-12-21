import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errorResponse } from "@/lib/errors";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const categoryParam = searchParams.get("category")?.toUpperCase();
    const sortParam = searchParams.get("sort") ?? "newest";
    const cursor = searchParams.get("cursor");
    const limitRaw = Number(searchParams.get("limit") ?? 24);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 50) : 24;

    const where: Prisma.ProductWhereInput = { isActive: true };
    if (categoryParam && categoryParam !== "ALL") {
      where.category = categoryParam;
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      sortParam === "price_asc"
        ? [{ basePriceMmk: "asc" }, { id: "asc" }]
        : sortParam === "price_desc"
          ? [{ basePriceMmk: "desc" }, { id: "asc" }]
          : [{ createdAt: "desc" }, { id: "asc" }];

    const products = await prisma.product.findMany({
      where,
      orderBy,
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        variants: {
          select: { id: true, color: true, size: true, stock: true, priceOverrideMmk: true },
        },
      },
    });

    const hasMore = products.length > limit;
    const items = hasMore ? products.slice(0, limit) : products;
    const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;

    return NextResponse.json({ items, nextCursor });
  } catch (err) {
    return errorResponse(err);
  }
}
