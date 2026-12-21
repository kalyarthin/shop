"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { formatMmk, formatOrderStatusLabel } from "@/lib/format";

interface OverviewData {
  stats: {
    totalOrders: number;
    pendingVerification: number;
    confirmedOrders: number;
    confirmedRevenueMmk: number;
  };
  lowStockVariants: Array<{
    id: string;
    sku: string;
    color: string;
    size: string;
    stock: number;
    product: { name: string };
  }>;
  recentOrders: Array<{
    id: string;
    orderCode: string;
    customerName: string;
    status: string;
    totalMmk: number;
    paymentMethod: string;
  }>;
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/v1/admin/overview");
        if (res.status === 401) {
          router.push("/admin/login");
          return;
        }
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load overview.");
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Error loading overview.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <AdminShell title="Overview" subtitle="Storefront sales, payment verification queue, and low-stock alerts.">
      {error && (
        <p role="alert" style={{ color: "#f87171", fontSize: "13px", marginBottom: "14px" }}>
          {error}
        </p>
      )}

      {loading || !data ? (
        <p style={{ color: "var(--admin-muted)", fontSize: "14px" }}>Loading dashboard...</p>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "12px",
              marginBottom: "28px",
            }}
          >
            {[
              { label: "CONFIRMED REVENUE", value: formatMmk(data.stats.confirmedRevenueMmk) },
              { label: "PENDING VERIFICATION", value: String(data.stats.pendingVerification) },
              { label: "CONFIRMED TO SHIP", value: String(data.stats.confirmedOrders) },
              { label: "TOTAL ORDERS", value: String(data.stats.totalOrders) },
            ].map((card) => (
              <div
                key={card.label}
                style={{
                  backgroundColor: "var(--admin-surface)",
                  border: "1px solid var(--admin-border)",
                  borderRadius: "8px",
                  padding: "18px",
                }}
              >
                <p className="mono" style={{ fontSize: "11px", color: "var(--admin-muted)" }}>
                  {card.label}
                </p>
                <p className="mono" style={{ fontSize: "22px", fontWeight: 700, marginTop: "6px" }}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "20px",
            }}
          >
            <section
              style={{
                backgroundColor: "var(--admin-surface)",
                border: "1px solid var(--admin-border)",
                borderRadius: "8px",
                padding: "18px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <h2 style={{ fontSize: "16px", fontWeight: 700 }}>Recent Orders</h2>
                <Link href="/admin/orders" style={{ fontSize: "12px", color: "var(--admin-muted)", textDecoration: "underline" }}>
                  View Queue
                </Link>
              </div>

              {data.recentOrders.length === 0 ? (
                <p style={{ fontSize: "13px", color: "#71717a" }}>No orders placed yet.</p>
              ) : (
                <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "10px" }}>
                  {data.recentOrders.map((o) => (
                    <li
                      key={o.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "13px",
                        paddingBottom: "8px",
                        borderBottom: "1px solid var(--admin-border)",
                      }}
                    >
                      <div>
                        <span className="mono" style={{ fontWeight: 600 }}>
                          {o.orderCode}
                        </span>
                        <div style={{ fontSize: "12px", color: "var(--admin-muted)" }}>
                          {o.customerName} · {formatOrderStatusLabel(o.status)}
                        </div>
                      </div>
                      <span className="mono" style={{ fontWeight: 600 }}>
                        {formatMmk(o.totalMmk)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              style={{
                backgroundColor: "var(--admin-surface)",
                border: "1px solid var(--admin-border)",
                borderRadius: "8px",
                padding: "18px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <h2 style={{ fontSize: "16px", fontWeight: 700 }}>Low Stock Alerts (≤ 3)</h2>
                <Link href="/admin/products" style={{ fontSize: "12px", color: "var(--admin-muted)", textDecoration: "underline" }}>
                  Manage Stock
                </Link>
              </div>

              {data.lowStockVariants.length === 0 ? (
                <p style={{ fontSize: "13px", color: "#71717a" }}>All variants are well-stocked.</p>
              ) : (
                <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "10px" }}>
                  {data.lowStockVariants.map((v) => (
                    <li
                      key={v.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "13px",
                        paddingBottom: "8px",
                        borderBottom: "1px solid var(--admin-border)",
                      }}
                    >
                      <div>
                        <span style={{ fontWeight: 600 }}>{v.product.name}</span>
                        <div style={{ fontSize: "12px", color: "var(--admin-muted)" }}>
                          {v.color} / {v.size} · <span className="mono">{v.sku}</span>
                        </div>
                      </div>
                      <span
                        className="mono"
                        style={{
                          fontWeight: 700,
                          color: v.stock === 0 ? "#f87171" : "#fbbf24",
                        }}
                      >
                        {v.stock} left
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </AdminShell>
  );
}
