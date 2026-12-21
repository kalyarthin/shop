import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdmin();

    const [
      totalOrders,
      pendingVerification,
      confirmedOrders,
      revenueAgg,
      lowStockVariants,
      recentOrders,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING_VERIFICATION" } }),
      prisma.order.count({ where: { status: "CONFIRMED" } }),
      prisma.order.aggregate({
        where: { status: { in: ["CONFIRMED", "SHIPPED", "DELIVERED"] } },
        _sum: { totalMmk: true },
      }),
      prisma.productVariant.findMany({
        where: { stock: { lte: 3 } },
        orderBy: [{ stock: "asc" }],
        take: 8,
        include: { product: { select: { name: true } } },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          orderCode: true,
          customerName: true,
          status: true,
          totalMmk: true,
          paymentMethod: true,
        },
      }),
    ]);

    return NextResponse.json({
      stats: {
        totalOrders,
        pendingVerification,
        confirmedOrders,
        confirmedRevenueMmk: revenueAgg._sum.totalMmk ?? 0,
      },
      lowStockVariants,
      recentOrders,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
