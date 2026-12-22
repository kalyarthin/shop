import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { savePaymentQrImage } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    await requireAdmin(["OWNER"]);
    enforceRateLimit(req, "admin-qr-upload", 20, 60_000);

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Missing QR image file", 400);
    }

    const result = await savePaymentQrImage(file);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
