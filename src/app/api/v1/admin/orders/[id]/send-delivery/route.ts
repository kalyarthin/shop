import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { sendDeliveryInfoToClient } from "@/lib/orders";
import { enforceRateLimit } from "@/lib/rate-limit";

const uuidSchema = z.string().uuid("Invalid order ID");
const sendDeliverySchema = z.object({
  deliveryDate: z.string().trim().min(1, "Delivery date is required").max(64),
  deliveryTime: z.string().trim().min(1, "Delivery time is required").max(64),
  deliveryLine: z.string().trim().min(1, "Delivery line or gate name is required").max(160),
  carNumber: z.string().trim().max(80).optional(),
  deliveryNote: z.string().trim().max(500).optional(),
  customMessage: z.string().trim().max(2000).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceRateLimit(req, "admin-send-delivery", 40, 60_000);
    const admin = await requireAdmin(["OWNER", "STAFF"]);
    const { id } = await context.params;
    const idParsed = uuidSchema.safeParse(id);
    if (!idParsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid order ID", 400);
    }

    const body = await req.json();
    const parsed = sendDeliverySchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Please fill in Delivery Date, Delivery Time, and Delivery Line / Gate Name.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await sendDeliveryInfoToClient({
      orderId: idParsed.data,
      adminId: admin.adminId,
      ...parsed.data,
    });

    return NextResponse.json(
      {
        order: {
          id: result.order.id,
          orderCode: result.order.orderCode,
          status: result.order.status,
          deliveryDate: result.order.deliveryDate,
          deliveryTime: result.order.deliveryTime,
          deliveryLine: result.order.deliveryLine,
          carNumber: result.order.carNumber,
          deliveryNote: result.order.deliveryNote,
          deliverySentAt: result.order.deliverySentAt,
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
