"use client";

import { useState } from "react";
import { formatMmk, formatOrderStatusLabel } from "@/lib/format";

interface TrackedOrder {
  orderCode: string;
  status: string;
  paymentMethod: string;
  region: string;
  township: string;
  totalMmk: number;
  items: Array<{
    productNameSnapshot: string;
    variantLabelSnapshot: string;
    unitPriceMmk: number;
    quantity: number;
  }>;
}

export default function TrackOrderPage() {
  const [orderCode, setOrderCode] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setOrder(null);
    setLoading(true);

    try {
      const res = await fetch("/api/v1/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode: orderCode.trim(), customerPhone: customerPhone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Order not found.");
      }
      setOrder(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to check order.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container" style={{ paddingTop: "32px", paddingBottom: "72px", maxWidth: "560px" }}>
      <h1 style={{ fontSize: "24px", fontWeight: 800, marginBottom: "8px" }}>Track Your Order</h1>
      <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginBottom: "20px" }}>
        Enter your order code and the Myanmar phone number used at checkout.
      </p>

      <form
        onSubmit={handleLookup}
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-md)",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div>
          <label htmlFor="t-code" className="field-label">
            Order Code
          </label>
          <input
            id="t-code"
            className="field-input mono"
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value)}
            placeholder="SHP-2026-123456"
            required
          />
        </div>

        <div>
          <label htmlFor="t-phone" className="field-label">
            Phone Number
          </label>
          <input
            id="t-phone"
            className="field-input"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="09791234567"
            required
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "Checking..." : "Check Status"}
        </button>

        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
      </form>

      {order && (
        <section
          aria-live="polite"
          style={{
            marginTop: "20px",
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-md)",
            padding: "20px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <span className="mono" style={{ fontWeight: 700 }}>
              {order.orderCode}
            </span>
            <span className="badge badge-success">{formatOrderStatusLabel(order.status)}</span>
          </div>
          <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "12px" }}>
            Destination: {order.township}, {order.region} · Payment: {order.paymentMethod}
          </p>
          <ul style={{ listStyle: "none", fontSize: "13px", borderTop: "1px solid var(--border-default)", paddingTop: "10px" }}>
            {order.items.map((item, idx) => (
              <li key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}>
                <span>
                  {item.productNameSnapshot} ({item.variantLabelSnapshot}) × {item.quantity}
                </span>
                <span className="mono">{formatMmk(item.unitPriceMmk * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontWeight: 700,
              marginTop: "10px",
              paddingTop: "10px",
              borderTop: "1px solid var(--border-default)",
            }}
          >
            <span>Total</span>
            <span className="mono">{formatMmk(order.totalMmk)}</span>
          </div>
        </section>
      )}
    </main>
  );
}
