import { describe, it, expect } from "vitest";
import {
  buildPaymentReceivedMessage,
  DEFAULT_CONFIRMATION_BLOCKS,
  findStaticOrderReferences,
  renderConfirmationMessage,
} from "@/lib/message-template";
import { formatOrderStatusLabel } from "@/lib/format";

describe("Confirmation Message Template Renderer", () => {
  it("renders enabled blocks and replaces all dynamic tags", () => {
    const output = renderConfirmationMessage(DEFAULT_CONFIRMATION_BLOCKS, {
      orderId: "SHP-2026-112233",
      customerName: "Aye Aye",
      totalAmount: "45,000 Ks",
      kpayName: "Kalyar Official",
      kpayNumber: "09791234567",
      paymentMethod: "KBZPAY",
      deliveryAddress: "Sanchaung, Yangon",
    });

    expect(output).toContain("SHP-2026-112233");
    expect(output).toContain("Aye Aye");
    expect(output).toContain("45,000 Ks");
    expect(output).toContain("Kalyar Official");
    expect(output).toContain("09791234567");
    expect(output).toContain("KBZPAY");
    expect(output).toContain("Sanchaung, Yangon");
    expect(output).not.toContain("{{");
  });

  it("omits disabled blocks from the compiled output", () => {
    const blocks = DEFAULT_CONFIRMATION_BLOCKS.map((b) =>
      b.id === "blk-heading" ? { ...b, enabled: false } : b
    );
    const output = renderConfirmationMessage(blocks, {
      orderId: "SHP-2026-112233",
      customerName: "Aye Aye",
      totalAmount: "45,000 Ks",
      kpayName: "Kalyar Official",
      kpayNumber: "09791234567",
      paymentMethod: "KBZPAY",
      deliveryAddress: "Sanchaung, Yangon",
    });

    expect(output).not.toContain("KALYAR STUDIO — Order Confirmed");
    expect(output).toContain("Aye Aye");
  });

  it("formats all order status labels cleanly", () => {
    expect(formatOrderStatusLabel("PENDING")).toBe("Pending Payment");
    expect(formatOrderStatusLabel("PAYMENT_VERIFYING")).toBe("Payment Verifying");
    expect(formatOrderStatusLabel("PAID")).toBe("Paid");
    expect(formatOrderStatusLabel("REJECTED")).toBe("Payment Rejected");
  });

  it("detects hardcoded order codes in template blocks and allows dynamic placeholders", () => {
    expect(findStaticOrderReferences(DEFAULT_CONFIRMATION_BLOCKS)).toEqual([]);

    const pollutedBlocks = [
      ...DEFAULT_CONFIRMATION_BLOCKS,
      {
        id: "blk-bad",
        type: "paragraph" as const,
        label: "Bad Block",
        content: "Order SHP-2026-956462 for Naw Gyi",
        enabled: true,
      },
    ];
    expect(findStaticOrderReferences(pollutedBlocks)).toEqual(["SHP-2026-956462"]);
  });

  it("renders distinct messages per order without leaking previous customer values", () => {
    const first = renderConfirmationMessage(DEFAULT_CONFIRMATION_BLOCKS, {
      orderId: "SHP-2026-956462",
      customerName: "Naw Gyi",
      totalAmount: "87,500 Ks",
      kpayName: "Kalyar Official",
      kpayNumber: "09791234567",
      paymentMethod: "KBZPAY",
      deliveryAddress: "Sanchaung, Yangon",
    });

    const second = renderConfirmationMessage(DEFAULT_CONFIRMATION_BLOCKS, {
      orderId: "SHP-2026-170608",
      customerName: "Khine Kalyar Thin",
      totalAmount: "45,000 Ks",
      kpayName: "Kalyar Official",
      kpayNumber: "09791234567",
      paymentMethod: "KBZPAY",
      deliveryAddress: "Hlaing, Yangon",
    });

    expect(first).toContain("Naw Gyi");
    expect(first).toContain("SHP-2026-956462");
    expect(second).toContain("Khine Kalyar Thin");
    expect(second).toContain("SHP-2026-170608");
    expect(second).toContain("45,000 Ks");
    expect(second).not.toContain("Naw Gyi");
    expect(second).not.toContain("SHP-2026-956462");
    expect(second).not.toContain("87,500 Ks");
  });

  it("includes actual order items, variant, quantity, and price in payment-received message", () => {
    const msg = buildPaymentReceivedMessage({
      orderCode: "SHP-2026-586274",
      customerName: "Naw Khine",
      totalMmk: 86500,
      items: [
        {
          productNameSnapshot: "Heavyweight Boxy Tee",
          variantLabelSnapshot: "Black / L",
          unitPriceMmk: 42000,
          quantity: 2,
        },
      ],
    });

    expect(msg).toContain("SHP-2026-586274");
    expect(msg).toContain("Naw Khine");
    expect(msg).toContain("86,500 Ks");
    expect(msg).toContain("Heavyweight Boxy Tee (Black / L) × 2 — 84,000 Ks");
  });
});
