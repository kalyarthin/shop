import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOptionalCustomer } from "@/lib/customer-auth";
import { AppError, errorResponse } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  ActivePaymentAccountDto,
  getActivePaymentAccounts,
  renderConfirmationMessageForOrder,
} from "@/lib/message-template-server";

const markReadSchema = z.object({
  notificationId: z.string().uuid().optional(),
  markAll: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    enforceRateLimit(req, "customer-notifications", 60, 60_000);
    const customer = await getOptionalCustomer();
    if (!customer) {
      return NextResponse.json(
        { items: [], unreadCount: 0 },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const notifications = await prisma.notification.findMany({
      where: {
        customerId: customer.customerId,
      },
      orderBy: [{ createdAt: "desc" }],
      take: 50,
      include: {
        order: {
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
            confirmationMessage: true,
            paymentAccountSnapshot: true,
            updatedAt: true,
            items: {
              select: {
                productNameSnapshot: true,
                variantLabelSnapshot: true,
                unitPriceMmk: true,
                quantity: true,
              },
            },
          },
        },
      },
    });

    const activeAccounts = await getActivePaymentAccounts();

    // Deduplicate by orderId + title (keeping latest) so repeated admin sends never duplicate in UI
    const seen = new Set<string>();
    const uniqueNotifications = notifications.filter((n) => {
      if (!n.order || n.order.status === "CANCELLED") {
        return false;
      }
      const isPendingOrder =
        n.order.status === "PENDING" || n.order.status === "PENDING_VERIFICATION";
      if (isPendingOrder && !n.title.startsWith("Delivery Dispatched")) {
        return false;
      }
      const key = `${n.order.id}:${n.title}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const items = await Promise.all(
      uniqueNotifications.map(async (n) => {
          const order = n.order;
          const isDeliveryNotif = n.title.startsWith("Delivery Dispatched");
          const isPaymentNotif = n.title.startsWith("Payment Received");
          const confirmationMessage = isDeliveryNotif
            ? n.message
            : n.message ||
              order.confirmationMessage ||
              (await renderConfirmationMessageForOrder(order, activeAccounts));
          return {
            id: n.id,
            orderId: order.id,
            orderCode: order.orderCode,
            customerPhone: order.customerPhone,
            status: order.status,
            paymentMethod: order.paymentMethod,
            totalMmk: order.totalMmk,
            isRead: n.isRead,
            title: n.title,
            createdAt: n.createdAt.toISOString(),
            updatedAt: n.createdAt.toISOString(),
            confirmationMessage,
            paymentReceivedMessage: isPaymentNotif ? n.message : null,
            paymentAccounts:
              !isDeliveryNotif &&
              !isPaymentNotif &&
              (order.status === "CONFIRMED" || order.status === "REJECTED") &&
              (order.paymentAccountSnapshot || order.paymentMethod !== "COD")
                ? order.paymentAccountSnapshot
                  ? [order.paymentAccountSnapshot as unknown as ActivePaymentAccountDto]
                  : activeAccounts
                : [],
          };
        })
    );

    const unreadCount = items.filter((item) => !item.isRead).length;

    return NextResponse.json(
      { items, unreadCount },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    enforceRateLimit(req, "customer-notifications-read", 60, 60_000);
    const customer = await getOptionalCustomer();
    if (!customer) {
      throw new AppError("UNAUTHORIZED", "Authentication required", 401);
    }

    const body = await req.json().catch(() => ({}));
    const parsed = markReadSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid notification payload", 400);
    }

    const now = new Date();
    if (parsed.data.notificationId) {
      await prisma.notification.updateMany({
        where: {
          id: parsed.data.notificationId,
          customerId: customer.customerId,
          isRead: false,
        },
        data: { isRead: true, readAt: now },
      });
    } else if (parsed.data.markAll) {
      await prisma.notification.updateMany({
        where: {
          customerId: customer.customerId,
          isRead: false,
        },
        data: { isRead: true, readAt: now },
      });
    }

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return errorResponse(err);
  }
}
