import { OrderStatus, PaymentMethod, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { AppError } from "./errors";
import { canTransitionOrderStatus, generateOrderCode } from "./order-rules";
import { computeSavedSlipHash, DUPLICATE_PAYMENT_ERROR_MESSAGE } from "./storage";
import { DeliveryRegion, getDeliveryFeeMmk } from "./validation";
import {
  buildPaymentReceivedMessage,
  renderConfirmationMessageForOrder,
} from "./message-template-server";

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
  paymentSlipUrl?: string;
  transactionId?: string;
  senderPhone?: string;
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
      const resolvedSlipUrl =
        input.paymentSlipUrl ??
        (input.slipObjectKey ? `/api/v1/admin/uploads/slips/${input.slipObjectKey}` : null);
      const resolvedTransactionId = input.transactionId ?? input.paymentRef ?? null;
      const hasPaymentProof = Boolean(resolvedSlipUrl || resolvedTransactionId);
      const initialStatus: OrderStatus = "PENDING";

      const order = await tx.order.create({
        data: {
          orderCode: generateOrderCode(),
          ...(input.customerId ? { customer: { connect: { id: input.customerId } } } : {}),
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          region: input.region,
          township: input.township,
          streetAddress: input.streetAddress,
          paymentMethod: input.paymentMethod,
          paymentRef: input.paymentRef ?? resolvedTransactionId,
          slipObjectKey: input.slipObjectKey,
          paymentSlipUrl: resolvedSlipUrl,
          transactionId: resolvedTransactionId,
          senderPhone: input.senderPhone ?? null,
          paymentSubmittedAt: hasPaymentProof ? new Date() : null,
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
              note:
                input.paymentMethod === "COD"
                  ? "COD order placed (pending store confirmation)"
                  : hasPaymentProof
                    ? "Manual payment slip submitted (pending store confirmation)"
                    : "Order placed (pending store confirmation)",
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
  customMessage?: string;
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
      const restorableItems = order.items
        .filter((i): i is typeof i & { variantId: string } => Boolean(i.variantId))
        .sort((a, b) => a.variantId.localeCompare(b.variantId));
      for (const item of restorableItems) {
        await tx.$executeRaw`
          UPDATE product_variants
          SET stock = stock + ${item.quantity}, updated_at = NOW()
          WHERE id = ${item.variantId}::uuid
        `;
      }
    }

    // Render and persist per-order confirmation message only when admin confirms the order
    let confirmationMessageUpdate: string | undefined;
    if (params.toStatus === "CONFIRMED") {
      confirmationMessageUpdate =
        params.customMessage?.trim() ||
        (await renderConfirmationMessageForOrder({
          orderCode: order.orderCode,
          customerName: order.customerName,
          totalMmk: order.totalMmk,
          paymentMethod: order.paymentMethod,
          township: order.township,
          region: order.region,
        }));
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: params.toStatus,
        ...(confirmationMessageUpdate !== undefined
          ? { confirmationMessage: confirmationMessageUpdate }
          : {}),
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

    if (params.toStatus === "CONFIRMED" && confirmationMessageUpdate) {
      const title = `Order Confirmed (${order.orderCode})`;
      const existing = await tx.notification.findFirst({
        where: { orderId: order.id, title },
        select: { id: true },
      });
      if (existing) {
        await tx.notification.update({
          where: { id: existing.id },
          data: { message: confirmationMessageUpdate, isRead: false, readAt: null },
        });
      } else {
        await tx.notification.create({
          data: {
            customerId: order.customerId,
            orderId: order.id,
            orderCode: order.orderCode,
            title,
            message: confirmationMessageUpdate,
            isRead: false,
          },
        });
      }
    } else if (params.toStatus === "PAID") {
      const title = `Payment Received (${order.orderCode})`;
      const paymentMsg = params.customMessage?.trim() || buildPaymentReceivedMessage(order);
      const existing = await tx.notification.findFirst({
        where: { orderId: order.id, title },
        select: { id: true },
      });
      if (existing) {
        await tx.notification.update({
          where: { id: existing.id },
          data: { message: paymentMsg, isRead: false, readAt: null },
        });
      } else {
        await tx.notification.create({
          data: {
            customerId: order.customerId,
            orderId: order.id,
            orderCode: order.orderCode,
            title,
            message: paymentMsg,
            isRead: false,
          },
        });
      }
    }

    return updated;
  });
}

/** Confirms an order (if pending) or refreshes its stored confirmation message and creates a client notification. */
export async function sendOrderConfirmationToClient(params: {
  orderId: string;
  adminId: string;
  paymentMethodId?: string;
  customMessage?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });

    if (!order) {
      throw new AppError("NOT_FOUND", "Order not found", 404);
    }

    if (order.status === "CANCELLED" || order.status === "REJECTED") {
      throw new AppError(
        "INVALID_TRANSITION",
        `Cannot send confirmation for ${order.status} order`,
        409
      );
    }

    let paymentAccountSnapshot:
      | {
          id: string;
          provider: string;
          accountName: string;
          phoneNumber: string;
          qrImageUrl: string | null;
          note: string | null;
        }
      | undefined;

    if (params.paymentMethodId) {
      const pm = await tx.paymentMethodConfig.findUnique({
        where: { id: params.paymentMethodId },
        select: {
          id: true,
          provider: true,
          accountName: true,
          phoneNumber: true,
          qrImageUrl: true,
          note: true,
        },
      });
      if (!pm) {
        throw new AppError("NOT_FOUND", "Selected payment account not found", 404);
      }
      paymentAccountSnapshot = pm;
    }

    const confirmationMessage =
      params.customMessage?.trim() ||
      (await renderConfirmationMessageForOrder(
        {
          orderCode: order.orderCode,
          customerName: order.customerName,
          totalMmk: order.totalMmk,
          paymentMethod: paymentAccountSnapshot?.provider ?? order.paymentMethod,
          township: order.township,
          region: order.region,
        },
        paymentAccountSnapshot ? [paymentAccountSnapshot] : undefined
      ));

    const isPending = order.status === "PENDING" || order.status === "PENDING_VERIFICATION";
    const nextStatus: OrderStatus = isPending ? "CONFIRMED" : order.status;
    const resolvedPaymentMethod: PaymentMethod =
      paymentAccountSnapshot?.provider === "KBZPAY" || paymentAccountSnapshot?.provider === "WAVEPAY"
        ? paymentAccountSnapshot.provider
        : order.paymentMethod;

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        paymentMethod: resolvedPaymentMethod,
        confirmationMessage,
        ...(paymentAccountSnapshot
          ? { paymentAccountSnapshot: paymentAccountSnapshot as Prisma.InputJsonValue }
          : {}),
        ...(isPending
          ? {
              statusLogs: {
                create: {
                  adminId: params.adminId,
                  fromStatus: order.status,
                  toStatus: "CONFIRMED",
                  note: paymentAccountSnapshot
                    ? `Confirmed & sent ${paymentAccountSnapshot.provider} (${paymentAccountSnapshot.phoneNumber}) to client`
                    : "Confirmed & sent confirmation message to client",
                },
              },
            }
          : {}),
      },
      include: { items: true, statusLogs: true },
    });

    const title = `Order Confirmed (${order.orderCode})`;
    const existingNotif = await tx.notification.findFirst({
      where: { orderId: order.id, title },
      select: { id: true },
    });

    const notification = existingNotif
      ? await tx.notification.update({
          where: { id: existingNotif.id },
          data: {
            customerId: order.customerId,
            message: confirmationMessage,
            isRead: false,
            readAt: null,
          },
        })
      : await tx.notification.create({
          data: {
            customerId: order.customerId,
            orderId: order.id,
            orderCode: order.orderCode,
            title,
            message: confirmationMessage,
            isRead: false,
          },
        });

    return { order: updated, notification };
  });
}

export interface SendPaymentOptionsParams {
  orderId: string;
  adminId: string;
  paymentMethodId?: string;
  method: string;
  accountName: string;
  accountNumber: string;
  note?: string | null;
  qrType: "DEMO" | "CUSTOM";
  qrImageUrl?: string | null;
  customMessage?: string;
}

/**
 * Persists the dispatched payment option snapshot (with sentAt & PAYMENT_SENT status)
 * on the order, logs the action, and creates/refreshes the client notification.
 */
export async function sendPaymentOptionsToClient(params: SendPaymentOptionsParams) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });

    if (!order) {
      throw new AppError("NOT_FOUND", "Order not found", 404);
    }

    if (order.status === "CANCELLED" || order.status === "REJECTED") {
      throw new AppError(
        "INVALID_TRANSITION",
        `Cannot send payment options for ${order.status} order`,
        409
      );
    }

    const sentAt = new Date();
    const resolvedQrImageUrl =
      params.qrType === "CUSTOM" && params.qrImageUrl?.trim()
        ? params.qrImageUrl.trim()
        : null;

    const paymentAccountSnapshot = {
      id: params.paymentMethodId ?? `manual-${sentAt.getTime()}`,
      provider: params.method.trim(),
      method: params.method.trim(),
      accountName: params.accountName.trim(),
      phoneNumber: params.accountNumber.trim(),
      accountNumber: params.accountNumber.trim(),
      qrImageUrl: resolvedQrImageUrl,
      qrType: resolvedQrImageUrl ? "CUSTOM" : "DEMO",
      note: params.note?.trim() || null,
      sentAt: sentAt.toISOString(),
      status: "PAYMENT_SENT",
    };

    const confirmationMessage =
      params.customMessage?.trim() ||
      (await renderConfirmationMessageForOrder(
        {
          orderCode: order.orderCode,
          customerName: order.customerName,
          totalMmk: order.totalMmk,
          paymentMethod: paymentAccountSnapshot.provider,
          township: order.township,
          region: order.region,
        },
        [paymentAccountSnapshot]
      ));

    const isPending = order.status === "PENDING" || order.status === "PENDING_VERIFICATION";
    const nextStatus: OrderStatus = isPending ? "CONFIRMED" : order.status;
    const resolvedPaymentMethod: PaymentMethod =
      paymentAccountSnapshot.provider === "KBZPAY" ||
      paymentAccountSnapshot.provider === "WAVEPAY"
        ? paymentAccountSnapshot.provider
        : order.paymentMethod;

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        paymentMethod: resolvedPaymentMethod,
        confirmationMessage,
        paymentAccountSnapshot: paymentAccountSnapshot as Prisma.InputJsonValue,
        statusLogs: {
          create: {
            adminId: params.adminId,
            fromStatus: order.status,
            toStatus: nextStatus,
            note: `Sent ${paymentAccountSnapshot.provider} (${paymentAccountSnapshot.accountNumber}) payment options to client [PAYMENT_SENT]`,
          },
        },
      },
      include: { items: true, statusLogs: true },
    });

    const title = `Payment Details (${order.orderCode})`;
    const existingNotif = await tx.notification.findFirst({
      where: { orderId: order.id, title },
      select: { id: true },
    });

    const notification = existingNotif
      ? await tx.notification.update({
          where: { id: existingNotif.id },
          data: {
            customerId: order.customerId,
            message: confirmationMessage,
            isRead: false,
            readAt: null,
            createdAt: sentAt,
          },
        })
      : await tx.notification.create({
          data: {
            customerId: order.customerId,
            orderId: order.id,
            orderCode: order.orderCode,
            title,
            message: confirmationMessage,
            isRead: false,
            createdAt: sentAt,
          },
        });

    await tx.activityLog.create({
      data: {
        userId: params.adminId,
        orderCode: order.orderCode,
        action: "PAYMENT_OPTIONS_SENT",
        details: `Dispatched ${paymentAccountSnapshot.provider} (${paymentAccountSnapshot.accountName} / ${paymentAccountSnapshot.accountNumber}, qrType=${paymentAccountSnapshot.qrType}) to client`,
      },
    });

    return {
      order: updated,
      paymentOption: paymentAccountSnapshot,
      notification,
    };
  });
}

/** Saves delivery dispatch details on an order and creates/updates a client delivery notification. */
export async function sendDeliveryInfoToClient(params: {
  orderId: string;
  adminId: string;
  deliveryDate: string;
  deliveryTime: string;
  deliveryLine: string;
  carNumber?: string;
  deliveryNote?: string;
  customMessage?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });

    if (!order) {
      throw new AppError("NOT_FOUND", "Order not found", 404);
    }

    if (order.status === "CANCELLED") {
      throw new AppError("INVALID_TRANSITION", "Cannot send delivery info for a cancelled order", 409);
    }

    const deliveryDate = params.deliveryDate.trim();
    const deliveryTime = params.deliveryTime.trim();
    const deliveryLine = params.deliveryLine.trim();
    const carNumber = params.carNumber?.trim() || null;
    const deliveryNote = params.deliveryNote?.trim() || null;

    const shouldMarkShipped = canTransitionOrderStatus(order.status, "SHIPPED");
    const nextStatus: OrderStatus = shouldMarkShipped ? "SHIPPED" : order.status;

    const carPart = carNumber ? ` / ကားနံပါတ် ${carNumber}` : "";
    const notePart = deliveryNote ? `\nမှတ်ချက်: ${deliveryNote}` : "";
    const deliveryMessage =
      params.customMessage?.trim() ||
      `🚚 လူကြီးမင်း၏ အော်ဒါ #${order.orderCode} ကို ${deliveryDate} (${deliveryTime}) တွင် ${deliveryLine}${carPart} ဖြင့် ပို့ဆောင်လိုက်ပါပြီ။${notePart}`;

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        deliveryDate,
        deliveryTime,
        deliveryLine,
        carNumber,
        deliveryNote,
        deliverySentAt: new Date(),
        ...(shouldMarkShipped
          ? {
              statusLogs: {
                create: {
                  adminId: params.adminId,
                  fromStatus: order.status,
                  toStatus: "SHIPPED",
                  note: `Dispatched via ${deliveryLine}${carNumber ? ` (${carNumber})` : ""} on ${deliveryDate} ${deliveryTime}`,
                },
              },
            }
          : {}),
      },
      include: { items: true, statusLogs: true },
    });

    const title = `Delivery Dispatched (${order.orderCode})`;
    const existingNotif = await tx.notification.findFirst({
      where: { orderId: order.id, title },
      select: { id: true },
    });

    const notification = existingNotif
      ? await tx.notification.update({
          where: { id: existingNotif.id },
          data: {
            customerId: order.customerId,
            message: deliveryMessage,
            isRead: false,
            readAt: null,
          },
        })
      : await tx.notification.create({
          data: {
            customerId: order.customerId,
            orderId: order.id,
            orderCode: order.orderCode,
            title,
            message: deliveryMessage,
            isRead: false,
          },
        });

    return { order: updated, notification };
  });
}

export async function submitOrderPaymentProof(params: {
  orderCode: string;
  customerId?: string;
  customerPhone?: string;
  paymentSlipUrl?: string;
  slipObjectKey?: string;
  transactionId?: string;
  senderPhone?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { orderCode: params.orderCode.toUpperCase() },
      include: { items: true },
    });

    if (!order) {
      throw new AppError("NOT_FOUND", "Order not found", 404);
    }

    const ownsByCustomer = Boolean(params.customerId && order.customerId === params.customerId);
    const ownsByPhone = Boolean(params.customerPhone && order.customerPhone === params.customerPhone);
    if (!ownsByCustomer && !ownsByPhone) {
      throw new AppError("FORBIDDEN", "You are not authorized to submit payment for this order", 403);
    }

    if (order.paymentMethod === "COD" && !order.paymentAccountSnapshot) {
      throw new AppError("INVALID_TRANSITION", "COD orders do not require manual payment submission", 409);
    }

    if (order.status === "PAYMENT_VERIFYING" || order.status === "PAID") {
      throw new AppError(
        "INVALID_TRANSITION",
        "Payment slip already submitted and cannot be re-uploaded unless rejected by admin.",
        409
      );
    }

    if (!canTransitionOrderStatus(order.status, "PAYMENT_VERIFYING")) {
      throw new AppError(
        "INVALID_TRANSITION",
        `Cannot submit payment when order is ${order.status}`,
        409
      );
    }

    const resolvedKey =
      params.slipObjectKey ??
      (params.paymentSlipUrl?.startsWith("/api/v1/admin/uploads/slips/")
        ? params.paymentSlipUrl.slice("/api/v1/admin/uploads/slips/".length)
        : undefined);

    const computedSlipHash = resolvedKey ? await computeSavedSlipHash(resolvedKey) : null;
    if (computedSlipHash) {
      const duplicateSlip = await tx.order.findFirst({
        where: { paymentSlipHash: computedSlipHash },
        select: { id: true },
      });
      if (duplicateSlip) {
        throw new AppError("DUPLICATE_REQUEST", DUPLICATE_PAYMENT_ERROR_MESSAGE, 409);
      }
    }

    const normalizedTxId = params.transactionId?.trim() || undefined;
    if (normalizedTxId) {
      const duplicateTx = await tx.order.findFirst({
        where: {
          transactionId: { equals: normalizedTxId, mode: "insensitive" },
        },
        select: { id: true },
      });
      if (duplicateTx) {
        throw new AppError("DUPLICATE_REQUEST", DUPLICATE_PAYMENT_ERROR_MESSAGE, 409);
      }
    }

    const resolvedSlipUrl =
      params.paymentSlipUrl ??
      (params.slipObjectKey ? `/api/v1/admin/uploads/slips/${params.slipObjectKey}` : order.paymentSlipUrl);
    const resolvedTransactionId = normalizedTxId ?? order.transactionId;
    const submittedAt = new Date();

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "PAYMENT_VERIFYING",
        slipObjectKey: params.slipObjectKey ?? order.slipObjectKey,
        paymentSlipUrl: resolvedSlipUrl,
        paymentSlipHash: computedSlipHash ?? order.paymentSlipHash,
        transactionId: resolvedTransactionId,
        paymentRef: resolvedTransactionId ?? order.paymentRef,
        senderPhone: params.senderPhone?.trim() || order.senderPhone,
        paymentSubmittedAt: submittedAt,
        statusLogs: {
          create: {
            fromStatus: order.status,
            toStatus: "PAYMENT_VERIFYING",
            note: params.senderPhone?.trim()
              ? `Payment proof submitted (sender: ${params.senderPhone.trim()})`
              : "Payment proof submitted by customer",
          },
        },
      },
      include: { items: true },
    });

    return updated;
  });
}
