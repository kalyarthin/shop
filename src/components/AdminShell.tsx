"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";
import { AdminNotificationBell } from "./AdminNotificationBell";

const NAV_ITEMS = [
  { href: "/admin/overview", label: "Overview" },
  { href: "/admin/orders", label: "Orders Queue" },
  { href: "/admin/delivery", label: "Delivery" },
  { href: "/admin/products", label: "Products & Stock" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/payment-settings", label: "Payment & Messages" },
  { href: "/admin/activity-logs", label: "User History & Logs" },
];

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopHidden, setDesktopHidden] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/v1/admin/logout", { method: "POST" });
      router.push("/admin/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="admin-layout">
      {/* Mobile Top Bar */}
      <div className="admin-mobile-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span className="mono" style={{ fontWeight: 700, fontSize: "14px", letterSpacing: "0.1em" }}>
            KALYAR
          </span>
          <span
            className="mono"
            style={{
              fontSize: "10px",
              padding: "2px 6px",
              borderRadius: "4px",
              backgroundColor: "var(--admin-surface)",
              border: "1px solid var(--admin-border)",
              color: "var(--admin-muted)",
            }}
          >
            ADMIN
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <AdminNotificationBell />
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-expanded={sidebarOpen}
            aria-controls="admin-sidebar-nav"
            aria-label="Toggle admin navigation"
            style={{
              minHeight: "40px",
              minWidth: "44px",
              padding: "6px 12px",
              borderRadius: "4px",
              border: "1px solid var(--admin-border)",
              backgroundColor: "var(--admin-surface)",
              color: "var(--admin-text)",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            {sidebarOpen ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="admin-backdrop"
          role="presentation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        id="admin-sidebar-nav"
        className={`admin-sidebar ${sidebarOpen ? "open" : ""} ${desktopHidden ? "collapsed" : ""}`}
      >
        <div>
          <div style={{ padding: "0 8px 20px", borderBottom: "1px solid var(--admin-border)", marginBottom: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <span className="mono" style={{ fontWeight: 800, fontSize: "15px", letterSpacing: "0.12em" }}>
                KALYAR
              </span>
              <span
                className="mono"
                style={{
                  fontSize: "10px",
                  padding: "2px 6px",
                  borderRadius: "4px",
                  backgroundColor: "var(--admin-surface)",
                  border: "1px solid var(--admin-border)",
                  color: "var(--admin-muted)",
                }}
              >
                PRIVATE
              </span>
            </div>
            <p style={{ fontSize: "12px", color: "var(--admin-muted)", marginTop: "6px" }}>
              Operations &amp; Inventory
            </p>
          </div>

          <Link
            href="/admin/products/new"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: "42px",
              padding: "8px 12px",
              borderRadius: "6px",
              backgroundColor: "var(--admin-accent)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 700,
              marginBottom: "16px",
            }}
          >
            + Create Post
          </Link>

          <p
            className="mono"
            style={{
              fontSize: "10px",
              letterSpacing: "0.1em",
              color: "var(--admin-muted)",
              padding: "0 10px",
              marginBottom: "8px",
            }}
          >
            DASHBOARD
          </p>

          <nav aria-label="Admin sidebar" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    minHeight: "42px",
                    padding: "8px 12px",
                    borderRadius: "6px",
                    fontSize: "14px",
                    fontWeight: active ? 700 : 500,
                    backgroundColor: active ? "var(--admin-accent)" : "transparent",
                    color: active ? "#ffffff" : "var(--admin-muted)",
                    transition: "background-color 150ms ease-out, color 150ms ease-out",
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div style={{ borderTop: "1px solid var(--admin-border)", paddingTop: "16px" }}>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            style={{
              width: "100%",
              minHeight: "42px",
              padding: "8px 12px",
              borderRadius: "6px",
              border: "1px solid var(--admin-border)",
              backgroundColor: "var(--admin-surface)",
              color: "var(--admin-text)",
              fontSize: "13px",
              fontWeight: 600,
              textAlign: "center",
            }}
          >
            {signingOut ? "Signing out..." : "Sign Out"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main">
        <div style={{ maxWidth: "1040px" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "14px", marginBottom: "24px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
              <button
                type="button"
                onClick={() => setDesktopHidden((prev) => !prev)}
                aria-label={desktopHidden ? "Show sidebar" : "Hide sidebar"}
                title={desktopHidden ? "Show sidebar" : "Hide sidebar"}
                className="admin-desktop-toggle"
                style={{
                  minHeight: "40px",
                  minWidth: "40px",
                  padding: "8px 10px",
                  borderRadius: "6px",
                  border: "1px solid var(--admin-border)",
                  backgroundColor: "var(--admin-surface)",
                  color: "var(--admin-text)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <line x1="9" y1="3" x2="9" y2="21" />
                </svg>
              </button>

              <div>
                <h1 style={{ fontSize: "24px", fontWeight: 800, color: "var(--admin-text)" }}>{title}</h1>
                {subtitle && (
                  <p style={{ fontSize: "13px", color: "var(--admin-muted)", marginTop: "4px" }}>{subtitle}</p>
                )}
              </div>
            </div>

            <div className="admin-desktop-toggle" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <AdminNotificationBell />
              <ThemeToggle />
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
