import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { updateOrderStatusSchema } from "@/lib/validation";
import { transitionOrderStatus } from "@/lib/orders";

const uuidSchema = z.string().uuid("Invalid order ID");

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin(["OWNER", "STAFF"]);
    const { id } = await context.params;
    const idParsed = uuidSchema.safeParse(id);
    if (!idParsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid order ID", 400);
    }

    const body = await req.json();
    const parsed = updateOrderStatusSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid status update payload",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const order = await transitionOrderStatus({
      orderId: idParsed.data,
      toStatus: parsed.data.status,
      adminId: admin.adminId,
      note: parsed.data.note,
      customMessage: parsed.data.customMessage,
    });

    return NextResponse.json({ order });
  } catch (err) {
    return errorResponse(err);
  }
}
