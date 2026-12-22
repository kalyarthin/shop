import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AppError, errorResponse } from "@/lib/errors";
import { trackOrderSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  ActivePaymentAccountDto,
  buildPaymentReceivedMessage,
  getActivePaymentAccounts,
  renderConfirmationMessageForOrder,
} from "@/lib/message-template-server";

export async function POST(req: NextRequest) {
  try {
    enforceRateLimit(req, "order-track", 40, 60_000);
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
        id: true,
        orderCode: true,
        customerName: true,
        status: true,
        paymentMethod: true,
        paymentSlipUrl: true,
        transactionId: true,
        senderPhone: true,
        paymentSubmittedAt: true,
        confirmationMessage: true,
        paymentAccountSnapshot: true,
        deliveryDate: true,
        deliveryTime: true,
        deliveryLine: true,
        carNumber: true,
        deliveryNote: true,
        deliverySentAt: true,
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

    let confirmationMessage: string | null = null;
    let paymentReceivedMessage: string | null = null;
    let paymentAccounts: ActivePaymentAccountDto[] = [];
    if (
      order.status !== "PENDING" &&
      order.status !== "PENDING_VERIFICATION" &&
      order.status !== "CANCELLED"
    ) {
      const activeAccounts = await getActivePaymentAccounts();
      confirmationMessage =
        order.confirmationMessage ?? (await renderConfirmationMessageForOrder(order, activeAccounts));
      if (order.paymentAccountSnapshot) {
        paymentAccounts = [order.paymentAccountSnapshot as unknown as ActivePaymentAccountDto];
      } else if (order.paymentMethod !== "COD") {
        paymentAccounts = activeAccounts;
      }
      if (order.status === "PAID" || order.status === "SHIPPED" || order.status === "DELIVERED") {
        const paymentNotif = await prisma.notification.findFirst({
          where: { orderId: order.id, title: `Payment Received (${order.orderCode})` },
          select: { message: true },
        });
        paymentReceivedMessage = paymentNotif?.message ?? buildPaymentReceivedMessage(order);
      }
    }

    return NextResponse.json(
      {
        order: {
          ...order,
          confirmationMessage,
          paymentReceivedMessage,
          paymentAccounts,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return errorResponse(err);
  }
}
