import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";

const VALID_STATUSES = new Set<string>(Object.values(OrderStatus));

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = req.nextUrl;
    const statusParam = searchParams.get("status")?.toUpperCase();
    const cursor = searchParams.get("cursor");
    const limitRaw = Number(searchParams.get("limit") ?? 25);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 50) : 25;

    const where: Prisma.OrderWhereInput = {};
    if (statusParam && VALID_STATUSES.has(statusParam)) {
      where.status = statusParam as OrderStatus;
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        items: true,
        statusLogs: { orderBy: { createdAt: "desc" }, take: 5 },
      },
    });

    const hasMore = orders.length > limit;
    const items = hasMore ? orders.slice(0, limit) : orders;
    const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;

    return NextResponse.json({ items, nextCursor });
  } catch (err) {
    return errorResponse(err);
  }
}
