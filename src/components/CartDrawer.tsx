"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useCart } from "./CartProvider";
import { formatMmk } from "@/lib/format";

export function CartDrawer() {
  const { items, isOpen, subtotalMmk, closeCart, updateQuantity, removeItem } = useCart();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  return (
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCart();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        backgroundColor: "rgba(0, 0, 0, 0.45)",
        display: "flex",
        justifyContent: "flex-end",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Cart"
        style={{
          width: "100%",
          maxWidth: "420px",
          height: "100%",
          backgroundColor: "var(--bg-surface)",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          overflowY: "auto",
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: "14px",
              borderBottom: "1px solid var(--border-default)",
            }}
          >
            <h2 style={{ fontSize: "18px", fontWeight: 700 }}>Your Cart</h2>
            <button ref={closeBtnRef} type="button" className="btn btn-secondary" onClick={closeCart}>
              Close
            </button>
          </div>

          {items.length === 0 ? (
            <div style={{ padding: "48px 0", textAlign: "center" }}>
              <p style={{ color: "var(--text-secondary)", marginBottom: "16px", fontSize: "14px" }}>
                Your cart is currently empty.
              </p>
              <Link href="/shop" className="btn btn-primary" onClick={closeCart}>
                Continue Shopping
              </Link>
            </div>
          ) : (
            <ul style={{ listStyle: "none", marginTop: "8px" }}>
              {items.map((item) => (
                <li
                  key={item.variantId}
                  style={{
                    padding: "14px 0",
                    borderBottom: "1px solid var(--border-default)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                    <div>
                      <Link
                        href={`/products/${item.productSlug}`}
                        onClick={closeCart}
                        style={{ fontWeight: 600, fontSize: "14px" }}
                      >
                        {item.productName}
                      </Link>
                      <div style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                        {item.color} / Size {item.size}
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: "14px", fontWeight: 600 }}>
                      {formatMmk(item.unitPriceMmk * item.quantity)}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: "36px", padding: "4px 10px" }}
                        onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                        aria-label={`Decrease quantity for ${item.productName}`}
                      >
                        −
                      </button>
                      <span className="mono" style={{ minWidth: "24px", textAlign: "center", fontSize: "14px" }}>
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: "36px", padding: "4px 10px" }}
                        disabled={item.quantity >= item.maxStock}
                        onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                        aria-label={`Increase quantity for ${item.productName}`}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.variantId)}
                      style={{
                        fontSize: "12px",
                        color: "var(--text-secondary)",
                        textDecoration: "underline",
                        padding: "6px",
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div style={{ paddingTop: "16px", borderTop: "1px solid var(--border-default)" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: "12px",
                fontWeight: 700,
              }}
            >
              <span>Subtotal</span>
              <span className="mono">{formatMmk(subtotalMmk)}</span>
            </div>
            <Link
              href="/checkout"
              className="btn btn-primary"
              style={{ width: "100%" }}
              onClick={closeCart}
            >
              Proceed to Checkout
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
