import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { errorResponse } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    enforceRateLimit(req, "public-payment-methods", 60, 60_000);

    const providerParam = req.nextUrl.searchParams.get("provider")?.trim().toUpperCase();

    const items = await prisma.paymentMethodConfig.findMany({
      where: {
        isActive: true,
        ...(providerParam ? { provider: providerParam } : {}),
      },
      orderBy: [{ createdAt: "asc" }],
      select: {
        id: true,
        provider: true,
        accountName: true,
        phoneNumber: true,
        qrImageUrl: true,
        isActive: true,
        note: true,
      },
    });

    return NextResponse.json({ items });
  } catch (err) {
    return errorResponse(err);
  }
}
