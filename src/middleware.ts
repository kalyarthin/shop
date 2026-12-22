import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, verifyAdminToken } from "@/lib/auth-edge";
import { isAdminApiPath, isAdminPagePath, isAdminRequestHost } from "@/lib/surface";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const adminPort = process.env.ADMIN_PORT ?? "3001";
  const isAdminSurface = isAdminRequestHost(
    req.headers.get("host"),
    adminPort,
    process.env.APP_SURFACE
  );

  // Public Storefront Port (:3000) — completely hide/block all admin routes
  if (!isAdminSurface) {
    if (isAdminApiPath(pathname)) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Not found" } },
        { status: 404 }
      );
    }
    if (isAdminPagePath(pathname)) {
      return NextResponse.rewrite(new URL("/not-found", req.url), { status: 404 });
    }
    return NextResponse.next();
  }

  // Private Admin Port (:3001)
  if (pathname === "/") {
    return NextResponse.redirect(new URL("/admin/overview", req.url));
  }

  if (
    pathname === "/admin/login" ||
    pathname === "/api/v1/admin/login" ||
    pathname === "/api/v1/health" ||
    pathname.startsWith("/uploads/")
  ) {
    return NextResponse.next();
  }

  if (isAdminApiPath(pathname)) {
    const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const session = token ? await verifyAdminToken(token) : null;
    if (!session) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Admin authentication required" } },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  if (isAdminPagePath(pathname)) {
    const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const session = token ? await verifyAdminToken(token) : null;
    if (!session) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
    return NextResponse.next();
  }

  // Keep admin port strictly isolated from storefront routes
  return NextResponse.redirect(new URL("/admin/orders", req.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|favicon\\.jpg|icon\\.jpg).*)"],
};
