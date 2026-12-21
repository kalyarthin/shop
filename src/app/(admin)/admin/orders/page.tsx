"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { formatMmk, formatOrderStatusLabel } from "@/lib/format";

interface AdminOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  region: string;
  township: string;
  paymentMethod: string;
  paymentRef: string | null;
  slipObjectKey: string | null;
  status: string;
  totalMmk: number;
  createdAt: string;
}

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = statusFilter ? `?status=${statusFilter}` : "";
      const res = await fetch(`/api/v1/admin/orders${qs}`);
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to load orders.");
      setOrders(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading orders.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, router]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const updateStatus = async (orderId: string, status: "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED") => {
    try {
      const res = await fetch(`/api/v1/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message ?? "Update failed.");
      }
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update order.");
    }
  };

  const pendingCount = orders.filter((o) => o.status === "PENDING_VERIFICATION").length;
  const confirmedCount = orders.filter((o) => o.status === "CONFIRMED").length;
  const shippedCount = orders.filter((o) => o.status === "SHIPPED").length;

  return (
    <AdminShell
      title="Orders Queue"
      subtitle="Verify KBZPay/WavePay slips, dispatch confirmed orders, and manage cancellations."
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: "12px",
          marginBottom: "22px",
        }}
      >
        {[
          { label: "LOADED ORDERS", value: orders.length },
          { label: "PENDING VERIFICATION", value: pendingCount },
          { label: "CONFIRMED", value: confirmedCount },
          { label: "SHIPPED", value: shippedCount },
        ].map((stat) => (
          <div
            key={stat.label}
            style={{
              backgroundColor: "var(--admin-surface)",
              border: "1px solid var(--admin-border)",
              borderRadius: "8px",
              padding: "16px",
            }}
          >
            <p className="mono" style={{ fontSize: "11px", color: "var(--admin-muted)" }}>
              {stat.label}
            </p>
            <p className="mono" style={{ fontSize: "24px", fontWeight: 700, marginTop: "4px" }}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <select
          aria-label="Filter orders by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            width: "240px",
            minHeight: "42px",
            padding: "8px 12px",
            borderRadius: "4px",
            border: "1px solid var(--admin-border)",
            backgroundColor: "var(--admin-surface)",
            color: "var(--admin-text)",
            fontSize: "13px",
          }}
        >
          <option value="">All Statuses</option>
          <option value="PENDING_VERIFICATION">Pending Verification</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="SHIPPED">Shipped</option>
          <option value="DELIVERED">Delivered</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {error && (
        <p role="alert" style={{ color: "#f87171", fontSize: "13px", marginBottom: "12px" }}>
          {error}
        </p>
      )}

      {loading ? (
        <p style={{ color: "var(--admin-muted)", fontSize: "14px" }}>Loading orders...</p>
      ) : orders.length === 0 ? (
        <div
          style={{
            backgroundColor: "var(--admin-surface)",
            border: "1px solid var(--admin-border)",
            borderRadius: "8px",
            padding: "32px",
            textAlign: "center",
            color: "var(--admin-muted)",
            fontSize: "14px",
          }}
        >
          No orders match the current filter.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {orders.map((order) => (
            <article
              key={order.id}
              style={{
                backgroundColor: "var(--admin-surface)",
                border: "1px solid var(--admin-border)",
                borderRadius: "8px",
                padding: "16px",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
                  <span className="mono" style={{ fontWeight: 700, color: "var(--admin-text)" }}>
                    {order.orderCode}
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      padding: "3px 8px",
                      borderRadius: "4px",
                      backgroundColor: "var(--admin-border)",
                      color: "var(--admin-text)",
                    }}
                  >
                    {formatOrderStatusLabel(order.status)}
                  </span>
                </div>
                <p style={{ fontSize: "13px", color: "var(--admin-muted)" }}>
                  {order.customerName} ({order.customerPhone}) · {order.township}, {order.region} ·{" "}
                  {order.paymentMethod}
                  {order.paymentRef ? ` · Ref: ${order.paymentRef}` : ""}
                  {order.slipObjectKey ? ` · Slip: ${order.slipObjectKey}` : ""}
                </p>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span className="mono" style={{ fontWeight: 700, marginRight: "8px" }}>
                  {formatMmk(order.totalMmk)}
                </span>
                {order.status === "PENDING_VERIFICATION" && (
                  <button
                    type="button"
                    className="btn"
                    style={{ backgroundColor: "var(--admin-accent)", color: "#ffffff" }}
                    onClick={() => updateStatus(order.id, "CONFIRMED")}
                  >
                    Confirm Payment
                  </button>
                )}
                {order.status === "CONFIRMED" && (
                  <button
                    type="button"
                    className="btn"
                    style={{ backgroundColor: "var(--admin-accent)", color: "#ffffff" }}
                    onClick={() => updateStatus(order.id, "SHIPPED")}
                  >
                    Mark Shipped
                  </button>
                )}
                {order.status === "SHIPPED" && (
                  <button
                    type="button"
                    className="btn"
                    style={{ backgroundColor: "var(--admin-accent)", color: "#ffffff" }}
                    onClick={() => updateStatus(order.id, "DELIVERED")}
                  >
                    Mark Delivered
                  </button>
                )}
                {(order.status === "PENDING_VERIFICATION" || order.status === "CONFIRMED") && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => updateStatus(order.id, "CANCELLED")}
                  >
                    Cancel &amp; Restore Stock
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
