import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { saveConfirmationBlocks, saveTemplateSchema } from "@/lib/message-template-server";
import { sendOrderConfirmationToClient } from "@/lib/orders";
import { enforceRateLimit } from "@/lib/rate-limit";

const uuidSchema = z.string().uuid("Invalid order ID");
const bodySchema = z.object({
  blocks: z.unknown().optional(),
  paymentMethodId: z.string().uuid("Invalid payment method ID").optional(),
  customMessage: z.string().trim().max(2000).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceRateLimit(req, "admin-send-confirmation", 40, 60_000);
    const admin = await requireAdmin(["OWNER", "STAFF"]);
    const { id } = await context.params;
    const idParsed = uuidSchema.safeParse(id);
    if (!idParsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid order ID", 400);
    }

    const rawBody = await req.json().catch(() => ({}));
    const bodyParsed = bodySchema.safeParse(rawBody);
    if (!bodyParsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid request payload",
        400,
        bodyParsed.error.flatten().fieldErrors
      );
    }

    if (bodyParsed.data.blocks !== undefined) {
      if (admin.role !== "OWNER") {
        throw new AppError("FORBIDDEN", "Only OWNER can modify global message templates", 403);
      }
      const tplParsed = saveTemplateSchema.safeParse({ blocks: bodyParsed.data.blocks });
      if (!tplParsed.success) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Invalid message template blocks",
          400,
          tplParsed.error.flatten().fieldErrors
        );
      }
      await saveConfirmationBlocks(tplParsed.data.blocks);
    }

    const result = await sendOrderConfirmationToClient({
      orderId: idParsed.data,
      adminId: admin.adminId,
      paymentMethodId: bodyParsed.data.paymentMethodId,
      customMessage: bodyParsed.data.customMessage,
    });

    return NextResponse.json(
      {
        order: {
          id: result.order.id,
          orderCode: result.order.orderCode,
          status: result.order.status,
          paymentMethod: result.order.paymentMethod,
          confirmationMessage: result.order.confirmationMessage,
          updatedAt: result.order.updatedAt,
        },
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
