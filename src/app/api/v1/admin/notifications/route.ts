import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    enforceRateLimit(req, "admin-notifications", 60, 60_000);
    await requireAdmin(["OWNER", "STAFF"]);

    const orders = await prisma.order.findMany({
      where: {
        status: {
          in: ["PENDING", "PENDING_VERIFICATION", "PAYMENT_VERIFYING"],
        },
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 30,
      select: {
        id: true,
        orderCode: true,
        customerName: true,
        customerPhone: true,
        status: true,
        paymentMethod: true,
        totalMmk: true,
        paymentSlipUrl: true,
        transactionId: true,
        senderPhone: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const items = orders.map((order) => ({
      id: order.id,
      orderCode: order.orderCode,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      status: order.status,
      paymentMethod: order.paymentMethod,
      totalMmk: order.totalMmk,
      hasSlip: Boolean(order.paymentSlipUrl || order.transactionId),
      kind: order.status === "PAYMENT_VERIFYING" ? "PAYMENT_PROOF" : "NEW_ORDER",
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    }));

    return NextResponse.json(
      { items, count: items.length },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return errorResponse(err);
  }
}
