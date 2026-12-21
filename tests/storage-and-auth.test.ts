import { describe, it, expect } from "vitest";
import { detectImageMimeFromMagicBytes } from "@/lib/storage";
import { signAdminToken, verifyAdminToken } from "@/lib/auth";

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
