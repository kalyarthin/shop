import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import {
  readSavedConfirmationBlocks,
  saveConfirmationBlocks,
  saveTemplateSchema,
} from "@/lib/message-template-server";

export async function GET() {
  try {
    await requireAdmin(["OWNER", "STAFF"]);
    const blocks = await readSavedConfirmationBlocks();
    return NextResponse.json({ blocks });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireAdmin(["OWNER"]);
    const body = await req.json();
    const parsed = saveTemplateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Invalid message template blocks",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const blocks = await saveConfirmationBlocks(parsed.data.blocks);
    return NextResponse.json({ blocks });
  } catch (err) {
    return errorResponse(err);
  }
}
