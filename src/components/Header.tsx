"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";
import { ThemeToggle } from "./ThemeToggle";

const NAV_LINKS = [
  { href: "/shop", label: "Shop" },
  { href: "/shop?category=TEES", label: "Tees" },
  { href: "/shop?category=HOODIES", label: "Hoodies" },
  { href: "/orders/track", label: "Track Order" },
];

export function Header() {
  const pathname = usePathname();
  const { totalCount, openCart } = useCart();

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
          className="font-display"
          style={{
            fontWeight: 700,
            letterSpacing: "0.18em",
            fontSize: "16px",
            padding: "8px 0",
          }}
        >
          RAWFORM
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
