import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";

const uuidSchema = z.string().uuid("Invalid user ID");

export async function GET(req: NextRequest) {
  try {
    enforceRateLimit(req, "admin-user-history", 60, 60_000);
    await requireAdmin(["OWNER", "STAFF"]);

    const { searchParams } = req.nextUrl;
    const selectedUserId = searchParams.get("userId")?.trim();
    const query = searchParams.get("q")?.trim().toLowerCase() ?? "";

    // Detail mode: return full order + activity log history for one registered user or guest phone
    if (selectedUserId) {
      if (selectedUserId.startsWith("guest:")) {
        const guestPhone = selectedUserId.slice("guest:".length).trim();
        if (!guestPhone) {
          throw new AppError("VALIDATION_ERROR", "Invalid guest identifier", 400);
        }

        const orders = await prisma.order.findMany({
          where: { customerId: null, customerPhone: guestPhone },
          orderBy: [{ createdAt: "desc" }],
          take: 50,
          select: {
            id: true,
            orderCode: true,
            customerName: true,
            customerPhone: true,
            status: true,
            paymentMethod: true,
            totalMmk: true,
            township: true,
            region: true,
            createdAt: true,
            items: {
              select: {
                productNameSnapshot: true,
                variantLabelSnapshot: true,
                unitPriceMmk: true,
                quantity: true,
              },
            },
          },
        });

        const orderCodes = orders.map((o) => o.orderCode);
        const logs = await prisma.activityLog.findMany({
          where: {
            OR: [
              { userId: selectedUserId },
              ...(orderCodes.length > 0 ? [{ orderCode: { in: orderCodes } }] : []),
            ],
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 100,
        });

        return NextResponse.json(
          {
            user: {
              id: selectedUserId,
              name: orders[0]?.customerName ?? "Guest Customer",
              email: null,
              phone: guestPhone,
              authProvider: "GUEST",
              createdAt: orders[orders.length - 1]?.createdAt.toISOString() ?? null,
            },
            orders: orders.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() })),
            logs: logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
          },
          { headers: { "Cache-Control": "no-store" } }
        );
      }

      const idParsed = uuidSchema.safeParse(selectedUserId);
      if (!idParsed.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid user ID", 400);
      }

      const customer = await prisma.customerUser.findUnique({
        where: { id: idParsed.data },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          authProvider: true,
          createdAt: true,
        },
      });
      if (!customer) {
        throw new AppError("NOT_FOUND", "User not found", 404);
      }

      const orders = await prisma.order.findMany({
        where: { customerId: customer.id },
        orderBy: [{ createdAt: "desc" }],
        take: 50,
        select: {
          id: true,
          orderCode: true,
          customerName: true,
          customerPhone: true,
          status: true,
          paymentMethod: true,
          totalMmk: true,
          township: true,
          region: true,
          createdAt: true,
          items: {
            select: {
              productNameSnapshot: true,
              variantLabelSnapshot: true,
              unitPriceMmk: true,
              quantity: true,
            },
          },
        },
      });

      const orderCodes = orders.map((o) => o.orderCode);
      const logs = await prisma.activityLog.findMany({
        where: {
          OR: [
            { userId: customer.id },
            ...(orderCodes.length > 0 ? [{ orderCode: { in: orderCodes } }] : []),
          ],
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100,
      });

      return NextResponse.json(
        {
          user: { ...customer, createdAt: customer.createdAt.toISOString() },
          orders: orders.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() })),
          logs: logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // List mode: aggregate registered customers + guest orderers without N+1 queries
    const [customers, allOrders] = await Promise.all([
      prisma.customerUser.findMany({
        orderBy: [{ createdAt: "desc" }],
        take: 100,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          authProvider: true,
          createdAt: true,
        },
      }),
      prisma.order.findMany({
        orderBy: [{ createdAt: "desc" }],
        take: 500,
        select: {
          customerId: true,
          customerName: true,
          customerPhone: true,
          orderCode: true,
          totalMmk: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    const ordersByUserKey = new Map<string, typeof allOrders>();
    for (const ord of allOrders) {
      const key = ord.customerId ?? `guest:${ord.customerPhone}`;
      const list = ordersByUserKey.get(key) ?? [];
      list.push(ord);
      ordersByUserKey.set(key, list);
    }

    interface UserSummaryRow {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      authProvider: string;
      orderCount: number;
      totalSpentMmk: number;
      lastActivityAt: string;
      latestOrderCode: string | null;
      orderCodes: string[];
    }

    const registeredRows: UserSummaryRow[] = customers.map((c) => {
      const userOrders = ordersByUserKey.get(c.id) ?? [];
      const totalSpentMmk = userOrders
        .filter((o) => o.status !== "CANCELLED")
        .reduce((sum, o) => sum + o.totalMmk, 0);
      const latestOrder = userOrders[0];
      return {
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone ?? latestOrder?.customerPhone ?? null,
        authProvider: c.authProvider,
        orderCount: userOrders.length,
        totalSpentMmk,
        lastActivityAt: (latestOrder?.createdAt ?? c.createdAt).toISOString(),
        latestOrderCode: latestOrder?.orderCode ?? null,
        orderCodes: userOrders.map((o) => o.orderCode),
      };
    });

    const guestRows: UserSummaryRow[] = [];
    for (const [key, guestOrders] of ordersByUserKey.entries()) {
      if (!key.startsWith("guest:")) continue;
      const latestOrder = guestOrders[0];
      if (!latestOrder) continue;
      const totalSpentMmk = guestOrders
        .filter((o) => o.status !== "CANCELLED")
        .reduce((sum, o) => sum + o.totalMmk, 0);
      guestRows.push({
        id: key,
        name: latestOrder.customerName,
        email: null,
        phone: latestOrder.customerPhone,
        authProvider: "GUEST",
        orderCount: guestOrders.length,
        totalSpentMmk,
        lastActivityAt: latestOrder.createdAt.toISOString(),
        latestOrderCode: latestOrder.orderCode,
        orderCodes: guestOrders.map((o) => o.orderCode),
      });
    }

    const combined = [...registeredRows, ...guestRows]
      .filter((u) => {
        if (!query) return true;
        return (
          u.name.toLowerCase().includes(query) ||
          (u.email?.toLowerCase().includes(query) ?? false) ||
          (u.phone?.toLowerCase().includes(query) ?? false) ||
          u.orderCodes.some((c) => c.toLowerCase().includes(query))
        );
      })
      .sort((a, b) => Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt))
      .map(({ orderCodes: _unused, ...rest }) => rest);

    return NextResponse.json(
      { users: combined },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return errorResponse(err);
  }
}
