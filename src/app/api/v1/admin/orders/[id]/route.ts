import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { updateOrderStatusSchema } from "@/lib/validation";
import { transitionOrderStatus } from "@/lib/orders";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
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
      orderId: id,
      toStatus: parsed.data.status,
      adminId: admin.adminId,
      note: parsed.data.note,
    });

    return NextResponse.json({ order });
  } catch (err) {
    return errorResponse(err);
  }
}
