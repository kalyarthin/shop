import { NextRequest, NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { createOrderSchema } from "@/lib/validation";
import { createOrderWithStockReservation } from "@/lib/orders";

export async function POST(req: NextRequest) {
  try {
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

    const { order, idempotentReplay } = await createOrderWithStockReservation({
      ...parsed.data,
      idempotencyKey,
    });

    return NextResponse.json(
      {
        order: {
          id: order.id,
          orderCode: order.orderCode,
          status: order.status,
          paymentMethod: order.paymentMethod,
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
