import { promises as fs } from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";

const SAFE_SLIP_KEY_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  try {
    await requireAdmin(["OWNER", "STAFF"]);
    const { key } = await context.params;
    const safeKey = path.basename(key);
    if (!SAFE_SLIP_KEY_REGEX.test(safeKey)) {
      throw new AppError("VALIDATION_ERROR", "Invalid payment slip key", 400);
    }

    const uploadDir = path.resolve(process.cwd(), process.env.SLIP_UPLOAD_DIR ?? ".uploads/slips");
    const filePath = path.join(uploadDir, safeKey);
    const data = await fs.readFile(filePath).catch(() => null);
    if (!data) {
      throw new AppError("NOT_FOUND", "Payment slip not found", 404);
    }

    const ext = path.extname(safeKey).toLowerCase();
    const contentType = MIME_BY_EXT[ext] ?? "application/octet-stream";

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
