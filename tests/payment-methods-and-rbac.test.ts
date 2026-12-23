import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { assertAdminRole } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { canTransitionOrderStatus } from "@/lib/order-rules";
import {
  createOrderSchema,
  createPaymentMethodSchema,
  sendPaymentOptionsSchema,
  submitManualPaymentSchema,
  updateOrderStatusSchema,
  updatePaymentMethodSchema,
} from "@/lib/validation";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    paymentMethodConfig: {
      findMany: mocks.findMany,
    },
  },
}));

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    requireAdmin: mocks.requireAdmin,
  };
});

describe("Payment Methods & KPay Manual Confirmation Validation", () => {
  it("validates createPaymentMethodSchema and rejects unsafe QR URLs", () => {
    const valid = createPaymentMethodSchema.safeParse({
      provider: "kbzpay",
      accountName: "Kalyar Store",
      phoneNumber: "+959791234567",
      qrImageUrl: "/uploads/payment-qr/kpay.png",
      isActive: true,
      note: "Include order code in transfer note",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.provider).toBe("KBZPAY");
      expect(valid.data.phoneNumber).toBe("09791234567");
    }

    const unsafe = createPaymentMethodSchema.safeParse({
      provider: "KBZPAY",
      accountName: "Kalyar Store",
      phoneNumber: "09791234567",
      qrImageUrl: "javascript:alert(1)",
    });
    expect(unsafe.success).toBe(false);
  });

  it("validates updatePaymentMethodSchema for toggling isActive", () => {
    const toggle = updatePaymentMethodSchema.safeParse({ isActive: false });
    expect(toggle.success).toBe(true);

    const empty = updatePaymentMethodSchema.safeParse({});
    expect(empty.success).toBe(false);
  });

  it("validates KPay manual payment submission fields on checkout and payment endpoint", () => {
    const checkout = createOrderSchema.safeParse({
      customerName: "Mya Mya",
      customerPhone: "09791234567",
      region: "YANGON",
      township: "Bahan",
      streetAddress: "No. 88, Kabar Aye Pagoda Rd",
      paymentMethod: "KBZPAY",
      paymentSlipUrl: "/api/v1/admin/uploads/slips/11111111-1111-1111-1111-111111111111.jpg",
      transactionId: "KPAY-99887766",
      senderPhone: "09450011223",
      items: [{ variantId: "550e8400-e29b-41d4-a716-446655440000", quantity: 1 }],
    });
    expect(checkout.success).toBe(true);

    const manualSubmit = submitManualPaymentSchema.safeParse({
      customerPhone: "09791234567",
      transactionId: "KPAY-99887766",
      senderPhone: "09450011223",
    });
    expect(manualSubmit.success).toBe(true);

    const missingProof = submitManualPaymentSchema.safeParse({
      senderPhone: "09450011223",
    });
    expect(missingProof.success).toBe(false);
  });
});

describe("Order Status Transitions & Schema", () => {
  it("supports PENDING -> CONFIRMED -> PAYMENT_VERIFYING -> PAID/REJECTED lifecycle", () => {
    expect(canTransitionOrderStatus("PENDING", "CONFIRMED")).toBe(true);
    expect(canTransitionOrderStatus("CONFIRMED", "PAYMENT_VERIFYING")).toBe(true);
    expect(canTransitionOrderStatus("PENDING", "PAYMENT_VERIFYING")).toBe(true);
    expect(canTransitionOrderStatus("PAYMENT_VERIFYING", "PAID")).toBe(true);
    expect(canTransitionOrderStatus("PAYMENT_VERIFYING", "REJECTED")).toBe(true);
    expect(canTransitionOrderStatus("REJECTED", "PAYMENT_VERIFYING")).toBe(true);
    expect(canTransitionOrderStatus("PAID", "SHIPPED")).toBe(true);
    expect(canTransitionOrderStatus("PAID", "PENDING")).toBe(false);
  });

  it("accepts all new statuses in updateOrderStatusSchema", () => {
    for (const status of ["PENDING", "CONFIRMED", "PAYMENT_VERIFYING", "PAID", "REJECTED"] as const) {
      expect(updateOrderStatusSchema.safeParse({ status }).success).toBe(true);
    }
  });
});

describe("RBAC & Public Payment Methods Isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces OWNER vs STAFF RBAC permissions", () => {
    expect(() => assertAdminRole("OWNER", ["OWNER"])).not.toThrow();
    expect(() => assertAdminRole("STAFF", ["OWNER", "STAFF"])).not.toThrow();
    expect(() => assertAdminRole("STAFF", ["OWNER"])).toThrowError(AppError);
  });

  it("public GET /api/v1/payment-methods queries only isActive: true", async () => {
    mocks.findMany.mockResolvedValue([
      {
        id: "11111111-1111-1111-1111-111111111111",
        provider: "KBZPAY",
        accountName: "Kalyar Official",
        phoneNumber: "09791234567",
        qrImageUrl: "/uploads/payment-qr/kpay.png",
        isActive: true,
        note: null,
      },
    ]);

    const { GET } = await import("@/app/api/v1/payment-methods/route");
    const req = new NextRequest("http://localhost:3000/api/v1/payment-methods");
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true },
      })
    );
    expect(json.items).toHaveLength(1);
    expect(json.items[0].isActive).toBe(true);
  });

  it("admin POST /api/v1/admin/payment-methods returns 401/403 when unauthorized", async () => {
    mocks.requireAdmin.mockRejectedValue(
      new AppError("FORBIDDEN", "Insufficient admin permissions", 403)
    );

    const { POST } = await import("@/app/api/v1/admin/payment-methods/route");
    const req = new NextRequest("http://localhost:3001/api/v1/admin/payment-methods", {
      method: "POST",
      body: JSON.stringify({
        provider: "KBZPAY",
        accountName: "Test",
        phoneNumber: "09791234567",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mocks.requireAdmin).toHaveBeenCalledWith(["OWNER"]);
  });

  it("admin PATCH /api/v1/admin/orders/[id] checks OWNER or STAFF RBAC", async () => {
    mocks.requireAdmin.mockRejectedValue(
      new AppError("UNAUTHORIZED", "Admin authentication required", 401)
    );

    const { PATCH } = await import("@/app/api/v1/admin/orders/[id]/route");
    const req = new NextRequest(
      "http://localhost:3001/api/v1/admin/orders/11111111-1111-1111-1111-111111111111",
      {
        method: "PATCH",
        body: JSON.stringify({ status: "PAID" }),
      }
    );
    const res = await PATCH(req, {
      params: Promise.resolve({ id: "11111111-1111-1111-1111-111111111111" }),
    });
    expect(res.status).toBe(401);
    expect(mocks.requireAdmin).toHaveBeenCalledWith(["OWNER", "STAFF"]);
  });
});

describe("Anti-Duplicate Slip Hash & File Upload Security", () => {
  it("computes deterministic SHA-256 hash and rejects disallowed extensions or duplicate hashes", async () => {
    const { computeSha256Hex, savePaymentSlip, DUPLICATE_PAYMENT_ERROR_MESSAGE } = await import(
      "@/lib/storage"
    );
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const h1 = computeSha256Hex(pngBytes);
    const h2 = computeSha256Hex(pngBytes);
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);

    // Reject disallowed extension even with PNG bytes
    const badExtFile = new File([pngBytes], "malware.svg", { type: "image/svg+xml" });
    await expect(savePaymentSlip(badExtFile)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      status: 400,
    });

    // Reject duplicate SHA-256 hash with exact Burmese error message
    const validFile = new File([pngBytes], "kpay-slip.png", { type: "image/png" });
    await expect(savePaymentSlip(validFile, async () => true)).rejects.toMatchObject({
      code: "DUPLICATE_REQUEST",
      status: 409,
      message: DUPLICATE_PAYMENT_ERROR_MESSAGE,
    });
  });
});

describe("Send Payment Options to Client Validation & Endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates sendPaymentOptionsSchema for CB_PAY + DEMO QR payload", () => {
    const valid = sendPaymentOptionsSchema.safeParse({
      orderId: "11111111-1111-1111-1111-111111111111",
      method: "CB_PAY",
      accountName: "Kalyar Studio Official",
      accountNumber: "09234567886",
      note: "Please fill code number",
      qrType: "DEMO",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.accountNumber).toBe("09234567886");
      expect(valid.data.qrType).toBe("DEMO");
    }

    const invalid = sendPaymentOptionsSchema.safeParse({
      method: "",
      accountName: "A",
      accountNumber: "123",
      qrType: "INVALID",
    });
    expect(invalid.success).toBe(false);
  });

  it("returns 400 JSON error on invalid order ID or mismatched orderId in body", async () => {
    mocks.requireAdmin.mockResolvedValue({ adminId: "admin-1", role: "OWNER" });
    const { POST } = await import(
      "@/app/api/v1/admin/orders/[id]/payment-options/send/route"
    );

    const badIdReq = new NextRequest(
      "http://localhost:3001/api/v1/admin/orders/not-a-uuid/payment-options/send",
      {
        method: "POST",
        body: JSON.stringify({
          method: "CB_PAY",
          accountName: "Kalyar Studio Official",
          accountNumber: "09234567886",
          qrType: "DEMO",
        }),
      }
    );
    const badIdRes = await POST(badIdReq, { params: Promise.resolve({ id: "not-a-uuid" }) });
    expect(badIdRes.status).toBe(400);
    const badIdJson = await badIdRes.json();
    expect(badIdJson.error.code).toBe("VALIDATION_ERROR");

    const mismatchReq = new NextRequest(
      "http://localhost:3001/api/v1/admin/orders/11111111-1111-1111-1111-111111111111/payment-options/send",
      {
        method: "POST",
        body: JSON.stringify({
          orderId: "22222222-2222-2222-2222-222222222222",
          method: "CB_PAY",
          accountName: "Kalyar Studio Official",
          accountNumber: "09234567886",
          qrType: "DEMO",
        }),
      }
    );
    const mismatchRes = await POST(mismatchReq, {
      params: Promise.resolve({ id: "11111111-1111-1111-1111-111111111111" }),
    });
    expect(mismatchRes.status).toBe(400);
    const mismatchJson = await mismatchRes.json();
    expect(mismatchJson.error.message).toContain("does not match");
  });
});
