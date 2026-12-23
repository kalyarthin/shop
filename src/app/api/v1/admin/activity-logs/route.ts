import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { ACTIVITY_ACTIONS } from "@/lib/activity-log";

const VALID_ACTIONS = new Set<string>(ACTIVITY_ACTIONS);

export async function GET(req: NextRequest) {
  try {
    enforceRateLimit(req, "admin-activity-logs", 60, 60_000);
    await requireAdmin(["OWNER", "STAFF"]);

    const { searchParams } = req.nextUrl;
    const orderCode = searchParams.get("orderCode")?.trim().toUpperCase();
    const action = searchParams.get("action")?.trim().toUpperCase();
    const dateParam = searchParams.get("date")?.trim();
    const cursor = searchParams.get("cursor")?.trim();
    const limitRaw = Number(searchParams.get("limit") ?? 50);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 100) : 50;

    const where: Prisma.ActivityLogWhereInput = {};
    if (orderCode) {
      where.orderCode = { contains: orderCode, mode: "insensitive" };
    }
    if (action && VALID_ACTIONS.has(action)) {
      where.action = action;
    }
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const start = new Date(`${dateParam}T00:00:00.000Z`);
      const end = new Date(`${dateParam}T23:59:59.999Z`);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        where.createdAt = { gte: start, lte: end };
      }
    }

    const logs = await prisma.activityLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        userId: true,
        orderCode: true,
        action: true,
        details: true,
        ipAddress: true,
        createdAt: true,
      },
    });

    const hasMore = logs.length > limit;
    const items = (hasMore ? logs.slice(0, limit) : logs).map((log) => ({
      ...log,
      createdAt: log.createdAt.toISOString(),
    }));
    const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;

    return NextResponse.json(
      { items, nextCursor },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return errorResponse(err);
  }
}
