import { describe, it, expect } from "vitest";
import {
  createOrderSchema,
  getDeliveryFeeMmk,
  trackOrderSchema,
  updateVariantSchema,
} from "@/lib/validation";
import { canTransitionOrderStatus, generateOrderCode } from "@/lib/order-rules";

describe("Myanmar Checkout & Validation", () => {
  const validItem = { variantId: "550e8400-e29b-41d4-a716-446655440000", quantity: 2 };

  it("accepts valid COD order with Myanmar 09 phone", () => {
    const res = createOrderSchema.safeParse({
      customerName: "Kyaw Zin",
      customerPhone: "09791234567",
      region: "YANGON",
      township: "Sanchaung",
      streetAddress: "No. 12, Baho Road",
      paymentMethod: "COD",
      items: [validItem],
    });
    expect(res.success).toBe(true);
  });

  it("rejects invalid Myanmar phone numbers", () => {
    const res = createOrderSchema.safeParse({
      customerName: "Kyaw Zin",
      customerPhone: "01234567",
      region: "YANGON",
      township: "Sanchaung",
      streetAddress: "No. 12, Baho Road",
      paymentMethod: "COD",
      items: [validItem],
    });
    expect(res.success).toBe(false);
  });

  it("requires slipObjectKey or paymentRef for KBZPay/WavePay", () => {
    const res = createOrderSchema.safeParse({
      customerName: "Su Su",
      customerPhone: "09450011223",
      region: "MANDALAY",
      township: "Chanayethazan",
      streetAddress: "78th Street",
      paymentMethod: "KBZPAY",
      items: [validItem],
    });
    expect(res.success).toBe(false);

    const withSlip = createOrderSchema.safeParse({
      customerName: "Su Su",
      customerPhone: "09450011223",
      region: "MANDALAY",
      township: "Chanayethazan",
      streetAddress: "78th Street",
      paymentMethod: "KBZPAY",
      slipObjectKey: "slip-123.jpg",
      items: [validItem],
    });
    expect(withSlip.success).toBe(true);
  });

  it("computes delivery fees accurately by region", () => {
    expect(getDeliveryFeeMmk("YANGON")).toBe(2500);
    expect(getDeliveryFeeMmk("MANDALAY")).toBe(3500);
    expect(getDeliveryFeeMmk("OTHER")).toBe(4500);
  });

  it("validates order tracking and variant stock bounds", () => {
    expect(
      trackOrderSchema.safeParse({ orderCode: "SHP-2026-123456", customerPhone: "09791234567" })
        .success
    ).toBe(true);
    expect(updateVariantSchema.safeParse({ stock: -1 }).success).toBe(false);
    expect(updateVariantSchema.safeParse({ stock: 10 }).success).toBe(true);
  });
});

describe("Order State Machine & Code Generation", () => {
  it("enforces valid order status transitions", () => {
    expect(canTransitionOrderStatus("PENDING_VERIFICATION", "CONFIRMED")).toBe(true);
    expect(canTransitionOrderStatus("PENDING_VERIFICATION", "CANCELLED")).toBe(true);
    expect(canTransitionOrderStatus("PENDING_VERIFICATION", "DELIVERED")).toBe(false);
    expect(canTransitionOrderStatus("CONFIRMED", "SHIPPED")).toBe(true);
    expect(canTransitionOrderStatus("SHIPPED", "DELIVERED")).toBe(true);
    expect(canTransitionOrderStatus("CANCELLED", "CONFIRMED")).toBe(false);
  });

  it("generates SHP-YYYY-XXXXXX order codes", () => {
    const code = generateOrderCode(new Date("2026-12-20T00:00:00Z"));
    expect(code).toMatch(/^SHP-2026-\d{6}$/);
  });
});
