"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { formatMmk, formatOrderStatusLabel } from "@/lib/format";

interface DeliveryOrderItem {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  region: string;
  township: string;
  status: string;
  paymentMethod: string;
  totalMmk: number;
  deliveryDate: string | null;
  deliveryTime: string | null;
  deliveryLine: string | null;
  carNumber: string | null;
  deliveryNote: string | null;
  deliverySentAt: string | null;
  createdAt: string;
}

export default function AdminDeliveryPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<DeliveryOrderItem[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [deliveryTime, setDeliveryTime] = useState("");
  const [deliveryLine, setDeliveryLine] = useState("");
  const [carNumber, setCarNumber] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [editingMessage, setEditingMessage] = useState(false);
  const [customMessage, setCustomMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/orders?limit=50", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to load orders.");
      const list: DeliveryOrderItem[] = Array.isArray(data.items) ? data.items : [];
      const activeOrders = list.filter((o) => o.status !== "CANCELLED");
      setOrders(activeOrders);
      if (activeOrders.length > 0 && !selectedOrderId) {
        setSelectedOrderId(activeOrders[0]!.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, [router, selectedOrderId]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  useEffect(() => {
    if (!selectedOrder) return;
    setDeliveryDate(selectedOrder.deliveryDate || new Date().toISOString().slice(0, 10));
    setDeliveryTime(selectedOrder.deliveryTime || "");
    setDeliveryLine(selectedOrder.deliveryLine || "");
    setCarNumber(selectedOrder.carNumber || "");
    setDeliveryNote(selectedOrder.deliveryNote || "");
    setEditingMessage(false);
    setCustomMessage("");
  }, [selectedOrder]);

  const autoDeliveryMessage = useMemo(() => {
    if (!selectedOrder) return "";
    const carPart = carNumber.trim() ? ` / ကားနံပါတ် ${carNumber.trim()}` : "";
    const notePart = deliveryNote.trim() ? `\nမှတ်ချက်: ${deliveryNote.trim()}` : "";
    return `🚚 လူကြီးမင်း၏ အော်ဒါ #${selectedOrder.orderCode} ကို ${deliveryDate || "—"} (${deliveryTime || "—"}) တွင် ${deliveryLine || "—"} ${carPart} ဖြင့် ပို့ဆောင်လိုက်ပါပြီ။${notePart}`;
  }, [selectedOrder, deliveryDate, deliveryTime, deliveryLine, carNumber, deliveryNote]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) {
      setError("Please select an order first.");
      return;
    }
    setSubmitting(true);
    setError("");
    setToast("");
    try {
      const res = await fetch(`/api/v1/admin/orders/${selectedOrder.id}/send-delivery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryDate: deliveryDate.trim(),
          deliveryTime: deliveryTime.trim(),
          deliveryLine: deliveryLine.trim(),
          carNumber: carNumber.trim() || undefined,
          deliveryNote: deliveryNote.trim() || undefined,
          ...(editingMessage && customMessage.trim() ? { customMessage: customMessage.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to send delivery info.");

      setToast(`Delivery notification sent to ${selectedOrder.customerName} (${selectedOrder.orderCode}).`);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send delivery info.");
    } finally {
      setSubmitting(false);
    }
  };

  const dispatchedOrders = useMemo(
    () => orders.filter((o) => Boolean(o.deliverySentAt || o.deliveryLine)),
    [orders]
  );

  return (
    <AdminShell
      title="Delivery Management"
      subtitle="Assign delivery date, time, carrier/gate, and send dispatch notifications directly to clients."
    >
      <div aria-live="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
        {toast}
      </div>

      {toast && (
        <div
          role="status"
          style={{
            marginBottom: "16px",
            padding: "12px 16px",
            borderRadius: "8px",
            backgroundColor: "var(--admin-surface)",
            border: "1px solid var(--admin-accent)",
            color: "var(--admin-text)",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          {toast}
        </div>
      )}

      {error && (
        <p role="alert" style={{ color: "#f87171", fontSize: "13px", marginBottom: "16px", fontWeight: 600 }}>
          {error}
        </p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "20px",
          alignItems: "start",
        }}
      >
        {/* Left: Delivery Dispatch Form Card */}
        <form
          onSubmit={handleSubmit}
          style={{
            backgroundColor: "var(--admin-surface)",
            border: "1px solid var(--admin-border)",
            borderRadius: "10px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <div>
            <p className="mono" style={{ fontSize: "10px", letterSpacing: "0.1em", color: "var(--admin-accent)" }}>
              DISPATCH FORM
            </p>
            <h2 style={{ fontSize: "16px", fontWeight: 700, marginTop: "2px" }}>
              Send Delivery Info to Client
            </h2>
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: 600 }}>
            Order Code / Customer Name
            <select
              value={selectedOrderId}
              onChange={(e) => setSelectedOrderId(e.target.value)}
              disabled={loading || orders.length === 0}
              style={{
                minHeight: "42px",
                padding: "8px 10px",
                borderRadius: "6px",
                border: "1px solid var(--admin-border)",
                backgroundColor: "var(--admin-bg)",
                color: "var(--admin-text)",
                fontSize: "13px",
              }}
            >
              {orders.length === 0 ? (
                <option value="">{loading ? "Loading orders..." : "No active orders available"}</option>
              ) : (
                orders.map((ord) => (
                  <option key={ord.id} value={ord.id}>
                    {ord.orderCode} — {ord.customerName} ({ord.customerPhone}) [{formatOrderStatusLabel(ord.status)}]
                  </option>
                ))
              )}
            </select>
          </label>

          {selectedOrder && (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "6px",
                backgroundColor: "var(--admin-bg)",
                border: "1px solid var(--admin-border)",
                fontSize: "12px",
                color: "var(--admin-muted)",
              }}
            >
              Destination: <strong style={{ color: "var(--admin-text)" }}>{selectedOrder.township}, {selectedOrder.region}</strong> ·{" "}
              <span className="mono">{formatMmk(selectedOrder.totalMmk)}</span>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "12px" }}>
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: 600 }}>
              Delivery Date
              <input
                type="date"
                required
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                style={{
                  minHeight: "42px",
                  padding: "8px 10px",
                  borderRadius: "6px",
                  border: "1px solid var(--admin-border)",
                  backgroundColor: "var(--admin-bg)",
                  color: "var(--admin-text)",
                  fontSize: "13px",
                }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: 600 }}>
              Delivery Time
              <input
                type="text"
                required
                placeholder="e.g. 2:00 PM - 5:00 PM"
                value={deliveryTime}
                onChange={(e) => setDeliveryTime(e.target.value)}
                style={{
                  minHeight: "42px",
                  padding: "8px 10px",
                  borderRadius: "6px",
                  border: "1px solid var(--admin-border)",
                  backgroundColor: "var(--admin-bg)",
                  color: "var(--admin-text)",
                  fontSize: "13px",
                }}
              />
            </label>
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: 600 }}>
            Delivery Line / Gate Name
            <input
              type="text"
              required
              placeholder="e.g. Royal Express, NINJA VAN, Aung Mingalar Gate"
              value={deliveryLine}
              onChange={(e) => setDeliveryLine(e.target.value)}
              style={{
                minHeight: "42px",
                padding: "8px 10px",
                borderRadius: "6px",
                border: "1px solid var(--admin-border)",
                backgroundColor: "var(--admin-bg)",
                color: "var(--admin-text)",
                fontSize: "13px",
              }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: 600 }}>
            Car / Vehicle Number (Optional)
            <input
              type="text"
              placeholder="e.g. YGN 4K-1234"
              value={carNumber}
              onChange={(e) => setCarNumber(e.target.value)}
              style={{
                minHeight: "42px",
                padding: "8px 10px",
                borderRadius: "6px",
                border: "1px solid var(--admin-border)",
                backgroundColor: "var(--admin-bg)",
                color: "var(--admin-text)",
                fontSize: "13px",
              }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: 600 }}>
            Tracking / Receipt No. or Note (Optional)
            <textarea
              rows={3}
              placeholder="e.g. Receipt #RE-99210 — Driver will call 30 mins before arrival."
              value={deliveryNote}
              onChange={(e) => setDeliveryNote(e.target.value)}
              style={{
                padding: "10px",
                borderRadius: "6px",
                border: "1px solid var(--admin-border)",
                backgroundColor: "var(--admin-bg)",
                color: "var(--admin-text)",
                fontSize: "13px",
                resize: "vertical",
              }}
            />
          </label>

          <div
            style={{
              padding: "12px",
              borderRadius: "8px",
              backgroundColor: "var(--admin-bg)",
              border: "1px solid var(--admin-border)",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
              <span className="mono" style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-muted)" }}>
                NOTIFICATION MESSAGE PREVIEW
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!editingMessage) {
                    setCustomMessage(autoDeliveryMessage);
                    setEditingMessage(true);
                  } else {
                    setEditingMessage(false);
                    setCustomMessage("");
                  }
                }}
                style={{
                  minHeight: "36px",
                  padding: "4px 12px",
                  borderRadius: "4px",
                  border: "1px solid var(--admin-border)",
                  backgroundColor: "transparent",
                  color: "var(--admin-text)",
                  fontSize: "11px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {editingMessage ? "Reset Auto" : "Edit"}
              </button>
            </div>
            {editingMessage ? (
              <textarea
                rows={4}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                aria-label="Edit delivery notification message"
                style={{
                  width: "100%",
                  padding: "8px",
                  borderRadius: "6px",
                  border: "1px solid var(--admin-accent)",
                  backgroundColor: "var(--admin-surface)",
                  color: "var(--admin-text)",
                  fontSize: "13px",
                  lineHeight: 1.5,
                  resize: "vertical",
                }}
              />
            ) : (
              <p style={{ fontSize: "12px", lineHeight: 1.55, whiteSpace: "pre-wrap", color: "var(--admin-text)" }}>
                {autoDeliveryMessage || "Select an order to preview the delivery notification."}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedOrder}
            style={{
              minHeight: "44px",
              padding: "10px 18px",
              borderRadius: "6px",
              border: "none",
              backgroundColor: "var(--admin-accent)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 700,
              cursor: submitting || !selectedOrder ? "not-allowed" : "pointer",
              opacity: submitting || !selectedOrder ? 0.6 : 1,
            }}
          >
            {submitting ? "Sending..." : "Send to Client"}
          </button>
        </form>

        {/* Right: Dispatched Deliveries History */}
        <aside
          style={{
            backgroundColor: "var(--admin-surface)",
            border: "1px solid var(--admin-border)",
            borderRadius: "10px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <p className="mono" style={{ fontSize: "10px", letterSpacing: "0.1em", color: "var(--admin-accent)" }}>
                DISPATCHED
              </p>
              <h2 style={{ fontSize: "16px", fontWeight: 700, marginTop: "2px" }}>
                Recent Delivery Updates ({dispatchedOrders.length})
              </h2>
            </div>
          </div>

          {dispatchedOrders.length === 0 ? (
            <p style={{ fontSize: "13px", color: "var(--admin-muted)", padding: "12px 0" }}>
              No delivery dispatch details sent yet.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {dispatchedOrders.map((ord) => (
                <div
                  key={ord.id}
                  style={{
                    border: "1px solid var(--admin-border)",
                    borderRadius: "8px",
                    padding: "12px",
                    backgroundColor: "var(--admin-bg)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                    fontSize: "12px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <span className="mono" style={{ fontWeight: 700 }}>{ord.orderCode}</span>
                    <span className="mono" style={{ fontSize: "11px", color: "var(--admin-accent)" }}>
                      {formatOrderStatusLabel(ord.status)}
                    </span>
                  </div>
                  <p style={{ fontWeight: 600 }}>{ord.customerName} ({ord.customerPhone})</p>
                  <p style={{ color: "var(--admin-muted)" }}>
                    {ord.deliveryDate} · {ord.deliveryTime} · {ord.deliveryLine}
                    {ord.carNumber ? ` · Car: ${ord.carNumber}` : ""}
                  </p>
                  {ord.deliveryNote && (
                    <p style={{ color: "var(--admin-muted)" }}>Note: {ord.deliveryNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </AdminShell>
  );
}
