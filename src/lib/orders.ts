import { OrderStatus, PaymentMethod, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { AppError } from "./errors";
import { canTransitionOrderStatus, generateOrderCode } from "./order-rules";
import { DeliveryRegion, getDeliveryFeeMmk } from "./validation";

export interface CreateOrderInput {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  region: DeliveryRegion;
  township: string;
  streetAddress: string;
  paymentMethod: PaymentMethod;
  paymentRef?: string;
  slipObjectKey?: string;
  items: Array<{ variantId: string; quantity: number }>;
  idempotencyKey: string;
}

export async function createOrderWithStockReservation(input: CreateOrderInput) {
  // 1. Idempotency fast-path check
  const existingOrder = await prisma.order.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { items: true },
  });
  if (existingOrder) {
    return { order: existingOrder, idempotentReplay: true };
  }

  // Merge duplicate variantIds in cart payload and sort to enforce consistent lock order
  const qtyByVariant = new Map<string, number>();
  for (const item of input.items) {
    qtyByVariant.set(item.variantId, (qtyByVariant.get(item.variantId) ?? 0) + item.quantity);
  }
  const normalizedItems = Array.from(qtyByVariant.entries())
    .map(([variantId, quantity]) => ({ variantId, quantity }))
    .sort((a, b) => a.variantId.localeCompare(b.variantId));

  const variantIds = normalizedItems.map((i) => i.variantId);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const variants = await tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        include: { product: true },
      });

      const variantMap = new Map(variants.map((v) => [v.id, v]));
      let subtotalMmk = 0;

      const orderItemsData: Prisma.OrderItemCreateWithoutOrderInput[] = [];

      for (const reqItem of normalizedItems) {
        const variant = variantMap.get(reqItem.variantId);
        if (!variant || !variant.product.isActive) {
          throw new AppError("NOT_FOUND", "One or more selected items are unavailable.", 404, {
            variantId: reqItem.variantId,
          });
        }

        // Atomic conditional stock decrement prevents overselling under concurrency
        const updatedCount = await tx.$executeRaw`
          UPDATE product_variants
          SET stock = stock - ${reqItem.quantity}, updated_at = NOW()
          WHERE id = ${reqItem.variantId}::uuid AND stock >= ${reqItem.quantity}
        `;

        if (updatedCount === 0) {
          throw new AppError(
            "OUT_OF_STOCK",
            `Sorry, ${variant.product.name} (${variant.color} / ${variant.size}) does not have enough stock.`,
            409,
            { variantId: variant.id, available: variant.stock }
          );
        }

        const unitPriceMmk = variant.priceOverrideMmk ?? variant.product.basePriceMmk;
        subtotalMmk += unitPriceMmk * reqItem.quantity;

        orderItemsData.push({
          variant: { connect: { id: variant.id } },
          productNameSnapshot: variant.product.name,
          variantLabelSnapshot: `${variant.color} / ${variant.size}`,
          unitPriceMmk,
          quantity: reqItem.quantity,
        });
      }

      const deliveryFeeMmk = getDeliveryFeeMmk(input.region);
      const totalMmk = subtotalMmk + deliveryFeeMmk;
      const initialStatus: OrderStatus =
        input.paymentMethod === "COD" ? "CONFIRMED" : "PENDING_VERIFICATION";

      const order = await tx.order.create({
        data: {
          orderCode: generateOrderCode(),
          customerId: input.customerId ?? null,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          region: input.region,
          township: input.township,
          streetAddress: input.streetAddress,
          paymentMethod: input.paymentMethod,
          paymentRef: input.paymentRef,
          slipObjectKey: input.slipObjectKey,
          status: initialStatus,
          subtotalMmk,
          deliveryFeeMmk,
          totalMmk,
          idempotencyKey: input.idempotencyKey,
          items: { create: orderItemsData },
          statusLogs: {
            create: {
              fromStatus: null,
              toStatus: initialStatus,
              note: input.paymentMethod === "COD" ? "COD order placed" : "Awaiting payment slip verification",
            },
          },
        },
        include: { items: true },
      });

      return order;
    });

    return { order: created, idempotentReplay: false };
  } catch (err) {
    // Handle concurrent duplicate idempotencyKey race
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const existing = await prisma.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { items: true },
      });
      if (existing) {
        return { order: existing, idempotentReplay: true };
      }
    }
    throw err;
  }
}

export async function transitionOrderStatus(params: {
  orderId: string;
  toStatus: OrderStatus;
  adminId: string;
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });

    if (!order) {
      throw new AppError("NOT_FOUND", "Order not found", 404);
    }

    if (!canTransitionOrderStatus(order.status, params.toStatus)) {
      throw new AppError(
        "INVALID_TRANSITION",
        `Cannot transition order from ${order.status} to ${params.toStatus}`,
        409
      );
    }

    // Restore variant stock atomically when cancelling an active order
    if (params.toStatus === "CANCELLED") {
      const sortedItems = [...order.items].sort((a, b) => a.variantId.localeCompare(b.variantId));
      for (const item of sortedItems) {
        await tx.$executeRaw`
          UPDATE product_variants
          SET stock = stock + ${item.quantity}, updated_at = NOW()
          WHERE id = ${item.variantId}::uuid
        `;
      }
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: params.toStatus,
        statusLogs: {
          create: {
            adminId: params.adminId,
            fromStatus: order.status,
            toStatus: params.toStatus,
            note: params.note,
          },
        },
      },
      include: { items: true, statusLogs: true },
    });

    return updated;
  });
}
