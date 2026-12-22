import type { OrderStatus } from "@prisma/client";
import { randomInt } from "crypto";

export const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PAYMENT_VERIFYING", "CONFIRMED", "CANCELLED"],
  PENDING_VERIFICATION: ["PAYMENT_VERIFYING", "PAID", "CONFIRMED", "REJECTED", "CANCELLED"],
  PAYMENT_VERIFYING: ["PAID", "CONFIRMED", "REJECTED", "CANCELLED"],
  PAID: ["CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"],
  CONFIRMED: ["PAYMENT_VERIFYING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"],
  REJECTED: ["PAYMENT_VERIFYING", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

export function generateOrderCode(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const suffix = randomInt(100000, 999999);
  return `SHP-${year}-${suffix}`;
}
