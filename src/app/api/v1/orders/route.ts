import { NextRequest, NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { createOrderSchema } from "@/lib/validation";
import { createOrderWithStockReservation } from "@/lib/orders";
import { getOptionalCustomer } from "@/lib/customer-auth";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { logActivity } from "@/lib/activity-log";
import { formatMmk } from "@/lib/format";

export async function POST(req: NextRequest) {
  try {
    enforceRateLimit(req, "order-create", 10, 60_000);
    const idempotencyKey = req.headers.get("idempotency-key")?.trim();
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Missing or invalid Idempotency-Key header (8-128 chars)",
        400
      );
    }

    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid checkout details",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const customer = await getOptionalCustomer();

    const { order, idempotentReplay } = await createOrderWithStockReservation({
      ...parsed.data,
      customerId: customer?.customerId,
      idempotencyKey,
    });

    if (!idempotentReplay) {
      await logActivity({
        userId: customer?.customerId ?? `guest:${parsed.data.customerPhone}`,
        orderCode: order.orderCode,
        action: "ORDER_PLACED",
        details: `${parsed.data.customerName} placed ${order.paymentMethod} order (${formatMmk(order.totalMmk)})`,
        ipAddress: getClientIp(req),
      });
    }

    return NextResponse.json(
      {
        order: {
          id: order.id,
          orderCode: order.orderCode,
          status: order.status,
          paymentMethod: order.paymentMethod,
          paymentSlipUrl: order.paymentSlipUrl,
          transactionId: order.transactionId,
          senderPhone: order.senderPhone,
          paymentSubmittedAt: order.paymentSubmittedAt,
          subtotalMmk: order.subtotalMmk,
          deliveryFeeMmk: order.deliveryFeeMmk,
          totalMmk: order.totalMmk,
          createdAt: order.createdAt,
          items: order.items,
        },
        idempotentReplay,
      },
      { status: idempotentReplay ? 200 : 201 }
    );
  } catch (err) {
    return errorResponse(err);
  }
}
