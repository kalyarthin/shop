"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";
import { useCustomerAuth } from "./CustomerAuthProvider";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationBell } from "./NotificationBell";
import { formatDisplayName } from "@/lib/format";

const NAV_LINKS = [
  { href: "/shop", label: "Shop" },
  { href: "/orders/track", label: "Track Order" },
];

export function Header() {
  const pathname = usePathname();
  const { totalCount, openCart } = useCart();
  const { customer, loading: authLoading, logout } = useCustomerAuth();
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [customer?.avatarUrl]);

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 30,
        backgroundColor: "var(--bg-header)",
        backdropFilter: "blur(8px)",
        borderBottom: "1px solid var(--border-default)",
      }}
    >
      <div
        className="container"
        style={{
          minHeight: "64px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "10px",
            padding: "6px 0",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/favicon.jpg"
            alt="FASHION CLOTH logo"
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "6px",
              objectFit: "cover",
              border: "1px solid var(--border-default)",
            }}
          />
          <span className="brand-wordmark">Fashion Cloth</span>
        </Link>

        <nav
          aria-label="Primary"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            flexWrap: "wrap",
          }}
        >
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  minHeight: "44px",
                  padding: "8px 10px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "14px",
                  fontWeight: active ? 600 : 500,
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  backgroundColor: active ? "var(--bg-subtle)" : "transparent",
                }}
              >
                {link.label}
              </Link>
            );
          })}

          <ThemeToggle />
          <NotificationBell />

          {!authLoading &&
            (customer ? (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                {customer.avatarUrl && !avatarFailed ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={customer.avatarUrl}
                    alt={formatDisplayName(customer.name)}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "999px",
                      objectFit: "cover",
                      border: "1px solid var(--border-default)",
                    }}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "999px",
                      backgroundColor: "var(--accent-primary)",
                      color: "var(--text-inverse)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "12px",
                      fontWeight: 700,
                    }}
                  >
                    {formatDisplayName(customer.name).charAt(0)}
                  </span>
                )}
                <span style={{ fontSize: "13px", fontWeight: 600, paddingRight: "4px" }}>
                  {formatDisplayName(customer.name)}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="btn btn-secondary"
                  style={{ minHeight: "40px", padding: "8px 12px", fontSize: "12px" }}
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="btn btn-secondary"
                style={{ minHeight: "40px", padding: "8px 12px", fontSize: "12px" }}
              >
                Sign In
              </Link>
            ))}

          <button
            type="button"
            onClick={openCart}
            className="btn btn-primary"
            style={{ minHeight: "40px", padding: "8px 14px", fontSize: "13px" }}
            aria-label={`Open shopping cart with ${totalCount} items`}
          >
            Cart ({totalCount})
          </button>
        </nav>
      </div>
    </header>
  );
}
