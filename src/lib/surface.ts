export function isAdminRequestHost(
  hostHeader: string | null,
  adminPort = "3001",
  appSurface?: string
): boolean {
  if (appSurface === "admin") return true;
  if (appSurface === "store") return false;
  if (!hostHeader) return false;

  const normalized = hostHeader.trim().toLowerCase();
  if (normalized.endsWith(`:${adminPort}`)) return true;
  if (normalized.startsWith("admin.")) return true;
  return false;
}

export function isAdminPagePath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function isAdminApiPath(pathname: string): boolean {
  return pathname === "/api/v1/admin" || pathname.startsWith("/api/v1/admin/");
}
