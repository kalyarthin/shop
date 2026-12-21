import { describe, it, expect } from "vitest";
import { detectImageMimeFromMagicBytes } from "@/lib/storage";
import { signAdminToken, verifyAdminToken } from "@/lib/auth";
import { signCustomerToken, verifyCustomerToken } from "@/lib/customer-auth";
import { customerLoginSchema, customerRegisterSchema } from "@/lib/validation";
import { buildOAuthAuthorizeUrl, isSupportedProvider } from "@/lib/oauth";

describe("Payment Slip Magic Byte Detection", () => {
  it("detects JPEG, PNG, and WebP signatures and rejects non-images", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0, 0, 0, 0, 0, 0, 0, 0]);

    expect(detectImageMimeFromMagicBytes(jpeg)).toBe("image/jpeg");
    expect(detectImageMimeFromMagicBytes(png)).toBe("image/png");
    expect(detectImageMimeFromMagicBytes(webp)).toBe("image/webp");
    expect(detectImageMimeFromMagicBytes(exe)).toBeNull();
  });
});

describe("Admin JWT Session Signing & Verification", () => {
  it("signs and verifies a valid admin session token", async () => {
    const token = await signAdminToken({
      adminId: "11111111-1111-1111-1111-111111111111",
      email: "admin@rawform.mm",
      role: "OWNER",
    });

    const verified = await verifyAdminToken(token);
    expect(verified).toEqual({
      adminId: "11111111-1111-1111-1111-111111111111",
      email: "admin@rawform.mm",
      role: "OWNER",
    });
  });

  it("returns null for tampered tokens", async () => {
    const verified = await verifyAdminToken("invalid.jwt.token");
    expect(verified).toBeNull();
  });
});

describe("Customer Auth & Registration Validation", () => {
  it("signs and verifies customer session tokens", async () => {
    const token = await signCustomerToken({
      customerId: "22222222-2222-2222-2222-222222222222",
      email: "buyer@example.com",
      name: "Su Su",
    });

    const verified = await verifyCustomerToken(token);
    expect(verified).toEqual({
      customerId: "22222222-2222-2222-2222-222222222222",
      email: "buyer@example.com",
      name: "Su Su",
    });
  });

  it("validates customer registration and login payloads", () => {
    expect(
      customerRegisterSchema.safeParse({
        name: "Su Su",
        email: "susu@example.com",
        phone: "09791234567",
        password: "Password123!",
      }).success
    ).toBe(true);

    expect(
      customerRegisterSchema.safeParse({
        name: "Su Su",
        email: "susu@example.com",
        phone: "0123456",
        password: "Password123!",
      }).success
    ).toBe(false);

    expect(
      customerRegisterSchema.safeParse({
        name: "Su Su",
        email: "susu@example.com",
        phone: "09791234567",
        password: "lowercaseonly",
      }).success
    ).toBe(false);

    expect(
      customerLoginSchema.safeParse({
        email: "susu@example.com",
        password: "Password123!",
      }).success
    ).toBe(true);
  });

  it("builds valid Google and Facebook OAuth authorize URLs", () => {
    expect(isSupportedProvider("google")).toBe(true);
    expect(isSupportedProvider("facebook")).toBe(true);
    expect(isSupportedProvider("github")).toBe(false);

    const googleUrl = new URL(
      buildOAuthAuthorizeUrl({
        provider: "google",
        clientId: "gid",
        redirectUri: "http://localhost:3000/api/v1/auth/oauth/google/callback",
        state: "abc123",
      })
    );
    expect(googleUrl.hostname).toBe("accounts.google.com");
    expect(googleUrl.searchParams.get("state")).toBe("abc123");

    const fbUrl = new URL(
      buildOAuthAuthorizeUrl({
        provider: "facebook",
        clientId: "fbid",
        redirectUri: "http://localhost:3000/api/v1/auth/oauth/facebook/callback",
        state: "xyz789",
      })
    );
    expect(fbUrl.hostname).toBe("www.facebook.com");
    expect(fbUrl.searchParams.get("state")).toBe("xyz789");
  });
});
