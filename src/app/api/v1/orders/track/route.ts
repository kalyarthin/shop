import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AppError, errorResponse } from "@/lib/errors";
import { trackOrderSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    enforceRateLimit(req, "order-track", 15, 60_000);
    const body = await req.json();
    const parsed = trackOrderSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Provide a valid order code and phone number", 400);
    }

    const order = await prisma.order.findFirst({
      where: {
        orderCode: parsed.data.orderCode.toUpperCase(),
        customerPhone: parsed.data.customerPhone,
      },
      select: {
        orderCode: true,
        status: true,
        paymentMethod: true,
        region: true,
        township: true,
        subtotalMmk: true,
        deliveryFeeMmk: true,
        totalMmk: true,
        createdAt: true,
        updatedAt: true,
        items: {
          select: {
            productNameSnapshot: true,
            variantLabelSnapshot: true,
            unitPriceMmk: true,
            quantity: true,
          },
        },
      },
    });

    if (!order) {
      throw new AppError(
        "NOT_FOUND",
        "No matching order found. Please check your order code and phone number.",
        404
      );
    }

    return NextResponse.json({ order });
  } catch (err) {
    return errorResponse(err);
  }
}
