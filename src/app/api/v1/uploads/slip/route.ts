import { NextRequest, NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { savePaymentSlip } from "@/lib/storage";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { getOptionalCustomer } from "@/lib/customer-auth";
import { logActivity } from "@/lib/activity-log";

export async function POST(req: NextRequest) {
  const ipAddress = getClientIp(req);
  const customer = await getOptionalCustomer().catch(() => null);
  let orderCode: string | null = null;

  try {
    enforceRateLimit(req, "slip-upload", 10, 60_000);
    const formData = await req.formData();
    const rawOrderCode = formData.get("orderCode");
    if (typeof rawOrderCode === "string" && rawOrderCode.trim()) {
      orderCode = rawOrderCode.trim().toUpperCase();
    }
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Missing receipt image file", 400);
    }

    const result = await savePaymentSlip(file, async (hash) => {
      const existing = await prisma.order.findFirst({
        where: { paymentSlipHash: hash },
        select: { id: true },
      });
      return Boolean(existing);
    });

    return NextResponse.json(
      {
        ...result,
        paymentSlipUrl: `/api/v1/admin/uploads/slips/${result.objectKey}`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AppError && err.code === "DUPLICATE_REQUEST") {
      await logActivity({
        userId: customer?.customerId ?? "guest",
        orderCode,
        action: "DUPLICATE_SLIP_BLOCKED",
        details: err.message,
        ipAddress,
      });
    }
    return errorResponse(err);
  }
}
