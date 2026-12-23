import { prisma } from "../src/lib/prisma";
import { formatMmk } from "../src/lib/format";

async function main() {
  const [orders, existingLogs] = await Promise.all([
    prisma.order.findMany({
      orderBy: [{ createdAt: "asc" }],
      select: {
        orderCode: true,
        customerId: true,
        customerName: true,
        customerPhone: true,
        paymentMethod: true,
        totalMmk: true,
        paymentSlipUrl: true,
        transactionId: true,
        senderPhone: true,
        paymentSubmittedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.activityLog.findMany({
      select: { orderCode: true, action: true },
    }),
  ]);

  const seen = new Set<string>(
    existingLogs
      .filter((l) => l.orderCode)
      .map((l) => `${l.orderCode}:${l.action}`)
  );

  const toCreate: Array<{
    userId: string;
    orderCode: string;
    action: string;
    details: string;
    createdAt: Date;
  }> = [];

  for (const order of orders) {
    const actorId = order.customerId ?? `guest:${order.customerPhone}`;

    if (!seen.has(`${order.orderCode}:ORDER_PLACED`)) {
      toCreate.push({
        userId: actorId,
        orderCode: order.orderCode,
        action: "ORDER_PLACED",
        details: `${order.customerName} placed ${order.paymentMethod} order (${formatMmk(order.totalMmk)})`,
        createdAt: order.createdAt,
      });
      seen.add(`${order.orderCode}:ORDER_PLACED`);
    }

    if (
      (order.paymentSlipUrl || order.transactionId || order.paymentSubmittedAt) &&
      !seen.has(`${order.orderCode}:PAYMENT_SLIP_UPLOADED`)
    ) {
      toCreate.push({
        userId: actorId,
        orderCode: order.orderCode,
        action: "PAYMENT_SLIP_UPLOADED",
        details: `Submitted payment proof${order.transactionId ? ` (Tx: ${order.transactionId})` : ""}`,
        createdAt: order.paymentSubmittedAt ?? order.updatedAt,
      });
      seen.add(`${order.orderCode}:PAYMENT_SLIP_UPLOADED`);
    }

    if (order.senderPhone?.trim() && !seen.has(`${order.orderCode}:NOTE_SENT`)) {
      toCreate.push({
        userId: actorId,
        orderCode: order.orderCode,
        action: "NOTE_SENT",
        details: `Customer note: ${order.senderPhone.trim()}`,
        createdAt: order.paymentSubmittedAt ?? order.updatedAt,
      });
      seen.add(`${order.orderCode}:NOTE_SENT`);
    }
  }

  if (toCreate.length > 0) {
    await prisma.activityLog.createMany({ data: toCreate });
  }

  console.log(`Backfilled ${toCreate.length} historical activity log(s) across ${orders.length} order(s).`);
}

main()
  .catch((err) => {
    console.error("Activity log backfill failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
