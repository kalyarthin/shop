import { describe, it, expect } from "vitest";
import { isAdminApiPath, isAdminPagePath, isAdminRequestHost } from "@/lib/surface";

describe("Private Admin Port & Surface Isolation", () => {
  it("identifies admin port hosts vs public storefront hosts", () => {
    expect(isAdminRequestHost("localhost:3001", "3001")).toBe(true);
    expect(isAdminRequestHost("127.0.0.1:3001", "3001")).toBe(true);
    expect(isAdminRequestHost("admin.rawform.mm", "3001")).toBe(true);
    expect(isAdminRequestHost("localhost:3000", "3001")).toBe(false);
    expect(isAdminRequestHost("rawform.mm", "3001")).toBe(false);
    expect(isAdminRequestHost("localhost:3000", "3001", "admin")).toBe(true);
    expect(isAdminRequestHost("localhost:3001", "3001", "store")).toBe(false);
  });

  it("matches admin page and API paths accurately", () => {
    expect(isAdminPagePath("/admin")).toBe(true);
    expect(isAdminPagePath("/admin/orders")).toBe(true);
    expect(isAdminPagePath("/shop")).toBe(false);
    expect(isAdminApiPath("/api/v1/admin/orders")).toBe(true);
    expect(isAdminApiPath("/api/v1/orders")).toBe(false);
  });
});
