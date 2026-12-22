import { NextRequest, NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { getOptionalCustomer } from "@/lib/customer-auth";
import { submitOrderPaymentProof } from "@/lib/orders";
import { enforceRateLimit } from "@/lib/rate-limit";
import { submitManualPaymentSchema } from "@/lib/validation";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    enforceRateLimit(req, "order-payment-submit", 10, 60_000);
    const { orderCode } = await context.params;
    const body = await req.json();
    const parsed = submitManualPaymentSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid payment confirmation payload",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const customer = await getOptionalCustomer();
    if (!customer?.customerId && !parsed.data.customerPhone) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Provide customerPhone or sign in to submit payment confirmation",
        400
      );
    }

    const order = await submitOrderPaymentProof({
      orderCode,
      customerId: customer?.customerId,
      customerPhone: parsed.data.customerPhone,
      paymentSlipUrl: parsed.data.paymentSlipUrl,
      slipObjectKey: parsed.data.slipObjectKey,
      transactionId: parsed.data.transactionId,
      senderPhone: parsed.data.senderPhone,
    });

    return NextResponse.json({
      order: {
        id: order.id,
        orderCode: order.orderCode,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentSlipUrl: order.paymentSlipUrl,
        transactionId: order.transactionId,
        senderPhone: order.senderPhone,
        paymentSubmittedAt: order.paymentSubmittedAt,
        totalMmk: order.totalMmk,
        updatedAt: order.updatedAt,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
