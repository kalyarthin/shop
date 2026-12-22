import { NextRequest, NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { savePaymentSlip } from "@/lib/storage";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    enforceRateLimit(req, "slip-upload", 10, 60_000);
    const formData = await req.formData();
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
    return errorResponse(err);
  }
}
