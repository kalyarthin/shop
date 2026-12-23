import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { sendPaymentOptionsToClient } from "@/lib/orders";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sendPaymentOptionsSchema } from "@/lib/validation";

const uuidSchema = z.string().uuid("Invalid order ID");

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceRateLimit(req, "admin-send-payment-options", 40, 60_000);
    const admin = await requireAdmin(["OWNER", "STAFF"]);
    const { id } = await context.params;
    const idParsed = uuidSchema.safeParse(id);
    if (!idParsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid order ID", 400);
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      throw new AppError("VALIDATION_ERROR", "Request body must be valid JSON", 400);
    }

    const bodyParsed = sendPaymentOptionsSchema.safeParse(rawBody);
    if (!bodyParsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid payment options payload",
        400,
        bodyParsed.error.flatten().fieldErrors
      );
    }

    if (bodyParsed.data.orderId && bodyParsed.data.orderId !== idParsed.data) {
      throw new AppError(
        "VALIDATION_ERROR",
        "orderId in body does not match route order ID",
        400
      );
    }

    const result = await sendPaymentOptionsToClient({
      orderId: idParsed.data,
      adminId: admin.adminId,
      paymentMethodId: bodyParsed.data.paymentMethodId,
      method: bodyParsed.data.method,
      accountName: bodyParsed.data.accountName,
      accountNumber: bodyParsed.data.accountNumber,
      note: bodyParsed.data.note ?? null,
      qrType: bodyParsed.data.qrType,
      qrImageUrl: bodyParsed.data.qrImageUrl ?? null,
      customMessage: bodyParsed.data.customMessage,
    });

    return NextResponse.json(
      {
        ok: true,
        status: result.paymentOption.status,
        sentAt: result.paymentOption.sentAt,
        order: {
          id: result.order.id,
          orderCode: result.order.orderCode,
          status: result.order.status,
          paymentMethod: result.order.paymentMethod,
          confirmationMessage: result.order.confirmationMessage,
          paymentAccountSnapshot: result.order.paymentAccountSnapshot,
          updatedAt: result.order.updatedAt,
        },
        paymentOption: result.paymentOption,
        notification: {
          id: result.notification.id,
          orderCode: result.notification.orderCode,
          title: result.notification.title,
          isRead: result.notification.isRead,
          createdAt: result.notification.createdAt,
        },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return errorResponse(err);
  }
}
