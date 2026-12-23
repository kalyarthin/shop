import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: () => undefined,
  })),
}));
import { signAdminToken, verifyAdminToken } from "@/lib/auth";
import { signCustomerToken, verifyCustomerToken } from "@/lib/customer-auth";
import { checkRateLimit, clearRateLimitBucketsForTests } from "@/lib/rate-limit";
import { createProductSchema, sendPaymentOptionsSchema } from "@/lib/validation";
import { POST as sendConfirmationPost } from "@/app/api/v1/admin/orders/[id]/send-confirmation/route";
import { POST as sendDeliveryPost } from "@/app/api/v1/admin/orders/[id]/send-delivery/route";
import { POST as sendPaymentOptionsPost } from "@/app/api/v1/admin/orders/[id]/payment-options/send/route";
import { GET as adminNotificationsGet } from "@/app/api/v1/admin/notifications/route";
import { GET as adminActivityLogsGet } from "@/app/api/v1/admin/activity-logs/route";
import { GET as adminUserHistoryGet } from "@/app/api/v1/admin/user-history/route";
import { PATCH as customerNotificationsPatch } from "@/app/api/v1/orders/notifications/route";

describe("OWASP API2: Cross-Audience JWT Isolation", () => {
  it("rejects admin tokens in customer verification and customer tokens in admin verification", async () => {
    const adminToken = await signAdminToken({
      adminId: "11111111-1111-1111-1111-111111111111",
      email: "admin@rawform.mm",
      role: "OWNER",
    });

    const customerToken = await signCustomerToken({
      customerId: "22222222-2222-2222-2222-222222222222",
      email: "buyer@example.com",
      name: "Buyer",
    });

    expect(await verifyAdminToken(adminToken)).not.toBeNull();
    expect(await verifyCustomerToken(adminToken)).toBeNull();

    expect(await verifyCustomerToken(customerToken)).not.toBeNull();
    expect(await verifyAdminToken(customerToken)).toBeNull();
  });
});

describe("OWASP API4: Sliding-Window Rate Limiting", () => {
  beforeEach(() => {
    clearRateLimitBucketsForTests();
  });

  it("enforces request limits and resets after window expires", () => {
    const t0 = 1_000_000;
    expect(checkRateLimit("admin-login:1.2.3.4", 2, 60_000, t0).allowed).toBe(true);
    expect(checkRateLimit("admin-login:1.2.3.4", 2, 60_000, t0 + 100).allowed).toBe(true);

    const blocked = checkRateLimit("admin-login:1.2.3.4", 2, 60_000, t0 + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    const afterReset = checkRateLimit("admin-login:1.2.3.4", 2, 60_000, t0 + 60_001);
    expect(afterReset.allowed).toBe(true);
  });
});

describe("OWASP API3/API7: Input & URL Allowlist Hygiene", () => {
  it("rejects javascript: or data: URLs in product imageUrls", () => {
    const res = createProductSchema.safeParse({
      name: "Boxy Tee",
      slug: "boxy-tee",
      category: "TEES",
      description: "Heavyweight cotton tee.",
      basePriceMmk: 38000,
      imageUrls: ["javascript:alert(1)"],
      variants: [{ color: "Black", size: "L", stock: 5 }],
    });
    expect(res.success).toBe(false);
  });

  it("rejects javascript: or data: URLs in sendPaymentOptionsSchema qrImageUrl", () => {
    const res = sendPaymentOptionsSchema.safeParse({
      method: "KBZPAY",
      accountName: "Kalyar Studio Official",
      accountNumber: "09772267435",
      qrType: "CUSTOM",
      qrImageUrl: "javascript:alert(1)",
    });
    expect(res.success).toBe(false);
  });
});

describe("OWASP API1/API5: Notification & Dispatch Endpoint Authorization", () => {
  const validOrderId = "550e8400-e29b-41d4-a716-446655440000";

  it("rejects unauthenticated requests to admin notifications, send-confirmation, and send-delivery", async () => {
    const notiReq = new NextRequest("http://localhost:3001/api/v1/admin/notifications");
    expect((await adminNotificationsGet(notiReq)).status).toBe(401);

    const activityReq = new NextRequest("http://localhost:3001/api/v1/admin/activity-logs");
    expect((await adminActivityLogsGet(activityReq)).status).toBe(401);

    const userHistoryReq = new NextRequest("http://localhost:3001/api/v1/admin/user-history");
    expect((await adminUserHistoryGet(userHistoryReq)).status).toBe(401);

    const confirmReq = new NextRequest(
      `http://localhost:3001/api/v1/admin/orders/${validOrderId}/send-confirmation`,
      { method: "POST", body: JSON.stringify({}) }
    );
    expect(
      (await sendConfirmationPost(confirmReq, { params: Promise.resolve({ id: validOrderId }) })).status
    ).toBe(401);

    const deliveryReq = new NextRequest(
      `http://localhost:3001/api/v1/admin/orders/${validOrderId}/send-delivery`,
      {
        method: "POST",
        body: JSON.stringify({
          deliveryDate: "2026-12-23",
          deliveryTime: "2:00 PM",
          deliveryLine: "Royal Express",
        }),
      }
    );
    expect(
      (await sendDeliveryPost(deliveryReq, { params: Promise.resolve({ id: validOrderId }) })).status
    ).toBe(401);

    const paymentOptionsReq = new NextRequest(
      `http://localhost:3001/api/v1/admin/orders/${validOrderId}/payment-options/send`,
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
    expect(
      (await sendPaymentOptionsPost(paymentOptionsReq, { params: Promise.resolve({ id: validOrderId }) }))
        .status
    ).toBe(401);
  });

  it("rejects unauthenticated PATCH /api/v1/orders/notifications", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/orders/notifications", {
      method: "PATCH",
      body: JSON.stringify({ markAll: true }),
    });
    expect((await customerNotificationsPatch(req)).status).toBe(401);
  });
});
