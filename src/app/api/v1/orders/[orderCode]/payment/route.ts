import { NextRequest, NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { getOptionalCustomer } from "@/lib/customer-auth";
import { submitOrderPaymentProof } from "@/lib/orders";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { submitManualPaymentSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity-log";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  let orderCode = "";
  let actorId: string | undefined;
  const ipAddress = getClientIp(req);

  try {
    enforceRateLimit(req, "order-payment-submit", 10, 60_000);
    const resolvedParams = await context.params;
    orderCode = resolvedParams.orderCode;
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
    actorId = customer?.customerId ?? (parsed.data.customerPhone ? `guest:${parsed.data.customerPhone}` : "guest");

    const order = await submitOrderPaymentProof({
      orderCode,
      customerId: customer?.customerId,
      customerPhone: parsed.data.customerPhone,
      paymentSlipUrl: parsed.data.paymentSlipUrl,
      slipObjectKey: parsed.data.slipObjectKey,
      transactionId: parsed.data.transactionId,
      senderPhone: parsed.data.senderPhone,
    });

    await logActivity({
      userId: actorId,
      orderCode: order.orderCode,
      action: "PAYMENT_SLIP_UPLOADED",
      details: `Submitted payment proof${order.transactionId ? ` (Tx: ${order.transactionId})` : ""}`,
      ipAddress,
    });

    if (parsed.data.senderPhone?.trim()) {
      await logActivity({
        userId: actorId,
        orderCode: order.orderCode,
        action: "NOTE_SENT",
        details: `Customer note: ${parsed.data.senderPhone.trim()}`,
        ipAddress,
      });
    }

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
    if (err instanceof AppError && err.code === "DUPLICATE_REQUEST") {
      await logActivity({
        userId: actorId ?? "guest",
        orderCode: orderCode || null,
        action: "DUPLICATE_SLIP_BLOCKED",
        details: err.message,
        ipAddress,
      });
    }
    return errorResponse(err);
  }
}
