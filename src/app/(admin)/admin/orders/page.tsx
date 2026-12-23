"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { formatMmk, formatOrderStatusLabel } from "@/lib/format";
import {
  buildPaymentReceivedMessage,
  DEFAULT_CONFIRMATION_BLOCKS,
  MessageTemplateBlock,
  PaymentReceivedOrderItem,
  renderConfirmationMessage,
} from "@/lib/message-template";

interface AdminOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  region: string;
  township: string;
  streetAddress?: string;
  paymentMethod: string;
  paymentRef: string | null;
  slipObjectKey: string | null;
  paymentSlipUrl: string | null;
  transactionId: string | null;
  senderPhone: string | null;
  paymentSubmittedAt: string | null;
  status: string;
  totalMmk: number;
  createdAt: string;
  items?: PaymentReceivedOrderItem[];
}

interface PaymentMethodItem {
  id: string;
  provider: string;
  accountName: string;
  phoneNumber: string;
  isActive: boolean;
}

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [templateBlocks, setTemplateBlocks] = useState<MessageTemplateBlock[]>(
    DEFAULT_CONFIRMATION_BLOCKS
  );
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodItem[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [editNotiModal, setEditNotiModal] = useState<{
    order: AdminOrder;
    targetStatus: "CONFIRMED" | "PAID";
    message: string;
  } | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = statusFilter ? `?status=${statusFilter}` : "";
      const [ordersRes, tplRes, pmRes] = await Promise.all([
        fetch(`/api/v1/admin/orders${qs}`),
        fetch("/api/v1/admin/message-template"),
        fetch("/api/v1/admin/payment-methods"),
      ]);
      if (ordersRes.status === 401) {
        router.push("/admin/login");
        return;
      }
      const ordersData = await ordersRes.json();
      if (!ordersRes.ok) throw new Error(ordersData?.error?.message ?? "Failed to load orders.");
      setOrders(ordersData.items ?? []);

      if (tplRes.ok) {
        const tplData = await tplRes.json();
        if (Array.isArray(tplData.blocks) && tplData.blocks.length > 0) {
          setTemplateBlocks(tplData.blocks);
        }
      }
      if (pmRes.ok) {
        const pmData = await pmRes.json();
        setPaymentMethods(pmData.items ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading orders.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, router]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const qs = statusFilter ? `?status=${statusFilter}` : "";
        const res = await fetch(`/api/v1/admin/orders${qs}`);
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.items)) {
          setOrders(data.items);
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 8000);

    return () => clearInterval(timer);
  }, [statusFilter]);

  useEffect(() => {
    if (!selectedOrder && !editNotiModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditNotiModal(null);
        setSelectedOrder(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedOrder, editNotiModal]);

  const updateStatus = async (
    orderId: string,
    status: "CONFIRMED" | "PAID" | "REJECTED" | "SHIPPED" | "DELIVERED" | "CANCELLED",
    customMessage?: string
  ) => {
    try {
      const res = await fetch(`/api/v1/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          ...(customMessage ? { customMessage } : {}),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message ?? "Update failed.");
      }
      await loadOrders();
      setToast(
        status === "CONFIRMED"
          ? "Order confirmed! Confirmation message & payment options are now visible to the customer."
          : status === "PAID"
            ? "Payment received confirmation sent to customer!"
            : `Order updated to ${formatOrderStatusLabel(status)}.`
      );
      setSelectedOrder((prev) => (prev?.id === orderId ? { ...prev, status } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update order.");
    }
  };

  const buildOrderConfirmationText = (order: AdminOrder): string => {
    const activeAccounts = paymentMethods.filter((m) => m.isActive);
    const matchedAccount =
      activeAccounts.find((m) => m.provider.toUpperCase() === order.paymentMethod.toUpperCase()) ??
      activeAccounts.find((m) => m.provider.toUpperCase().includes("KBZ")) ??
      activeAccounts[0];

    return renderConfirmationMessage(templateBlocks, {
      orderId: order.orderCode,
      customerName: order.customerName,
      totalAmount: formatMmk(order.totalMmk),
      kpayName: matchedAccount?.accountName ?? "Kalyar Studio",
      kpayNumber: matchedAccount?.phoneNumber ?? "—",
      paymentMethod: order.paymentMethod,
      deliveryAddress: `${order.township}, ${order.region}`,
    });
  };

  const handleCopyConfirmation = async (order: AdminOrder) => {
    try {
      const msg = buildOrderConfirmationText(order);
      await navigator.clipboard.writeText(msg);
      setToast(`Copied confirmation message for ${order.orderCode}.`);
    } catch {
      setError("Failed to copy confirmation message to clipboard.");
    }
  };

  const verifyingCount = orders.filter(
    (o) =>
      o.status === "PAYMENT_VERIFYING" ||
      o.status === "PENDING_VERIFICATION" ||
      o.status === "PENDING"
  ).length;
  const confirmedCount = orders.filter((o) => o.status === "CONFIRMED" || o.status === "PAID").length;
  const shippedCount = orders.filter((o) => o.status === "SHIPPED").length;
  const paymentNotifications = orders.filter(
    (o) => o.status === "PAYMENT_VERIFYING" && Boolean(o.paymentSubmittedAt || o.paymentSlipUrl || o.transactionId)
  );

  return (
    <AdminShell
      title="Orders Queue"
      subtitle="Verify KPay/WavePay slips, confirm orders, and copy customer confirmation messages."
    >
      <div aria-live="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
        {toast}
      </div>

      {toast && (
        <div
          role="status"
          style={{
            marginBottom: "14px",
            padding: "10px 14px",
            borderRadius: "6px",
            backgroundColor: "var(--admin-surface)",
            border: "1px solid var(--admin-accent)",
            color: "var(--admin-text)",
            fontSize: "13px",
            fontWeight: 600,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <span>{toast}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
            style={{
              minWidth: "28px",
              minHeight: "28px",
              borderRadius: "4px",
              border: "1px solid var(--admin-border)",
              backgroundColor: "transparent",
              color: "var(--admin-muted)",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>
      )}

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
          { label: "AWAITING VERIFICATION", value: verifyingCount },
          { label: "PAID / CONFIRMED", value: confirmedCount },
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
          <option value="PENDING">Pending Payment</option>
          <option value="PAYMENT_VERIFYING">Payment Verifying</option>
          <option value="PENDING_VERIFICATION">Pending Verification</option>
          <option value="PAID">Paid</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="REJECTED">Rejected</option>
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

      {paymentNotifications.length > 0 && (
        <section
          aria-label="Payment screenshot notifications"
          style={{
            marginBottom: "18px",
            backgroundColor: "var(--admin-surface)",
            border: "1px solid var(--admin-accent)",
            borderRadius: "8px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <p className="mono" style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-accent)" }}>
            PAYMENT NOTIFICATIONS ({paymentNotifications.length})
          </p>
          {paymentNotifications.map((notif) => (
            <div
              key={notif.id}
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                padding: "10px 12px",
                borderRadius: "6px",
                backgroundColor: "var(--admin-bg)",
                border: "1px solid var(--admin-border)",
              }}
            >
              <div style={{ fontSize: "13px" }}>
                <span className="mono" style={{ fontWeight: 700 }}>{notif.orderCode}</span>
                {" — "}
                <strong>ငွေလွှဲရောက်ပါပြီ</strong> ({notif.customerName} · {formatMmk(notif.totalMmk)})
                {notif.senderPhone && (
                  <p style={{ fontSize: "12px", color: "var(--admin-muted)", marginTop: "3px" }}>
                    Note: {notif.senderPhone}
                  </p>
                )}
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn"
                  style={{
                    border: "1px solid var(--admin-border)",
                    backgroundColor: "transparent",
                    color: "var(--admin-text)",
                  }}
                  onClick={() => setSelectedOrder(notif)}
                >
                  View Screenshot &amp; Note
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label={`Edit payment received message for ${notif.orderCode}`}
                  style={{
                    border: "1px solid var(--admin-border)",
                    backgroundColor: "transparent",
                    color: "var(--admin-text)",
                  }}
                  onClick={() =>
                    setEditNotiModal({
                      order: notif,
                      targetStatus: "PAID",
                      message: buildPaymentReceivedMessage(notif),
                    })
                  }
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ backgroundColor: "#16a34a", color: "#ffffff" }}
                  onClick={() => updateStatus(notif.id, "PAID")}
                >
                  Confirm Payment Received
                </button>
              </div>
            </div>
          ))}
        </section>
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
          {orders.map((order) => {
            const canConfirm =
              order.status === "PENDING" ||
              order.status === "PENDING_VERIFICATION";

            return (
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
                    {order.transactionId || order.paymentRef
                      ? ` · Tx: ${order.transactionId ?? order.paymentRef}`
                      : ""}
                    {order.senderPhone ? ` · Sender: ${order.senderPhone}` : ""}
                  </p>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span className="mono" style={{ fontWeight: 700, marginRight: "8px" }}>
                    {formatMmk(order.totalMmk)}
                  </span>

                  <button
                    type="button"
                    className="btn"
                    style={{
                      border: "1px solid var(--admin-border)",
                      backgroundColor: "transparent",
                      color: "var(--admin-text)",
                    }}
                    onClick={() => setSelectedOrder(order)}
                  >
                    Order Detail
                  </button>

                  <button
                    type="button"
                    className="btn"
                    style={{
                      border: "1px solid var(--admin-accent)",
                      backgroundColor: "transparent",
                      color: "var(--admin-text)",
                    }}
                    onClick={() => handleCopyConfirmation(order)}
                  >
                    Copy Confirmation Message
                  </button>

                  <a
                    href={`sms:${order.customerPhone}?body=${encodeURIComponent(buildOrderConfirmationText(order))}`}
                    className="btn"
                    style={{
                      border: "1px solid var(--admin-border)",
                      backgroundColor: "transparent",
                      color: "var(--admin-text)",
                      textDecoration: "none",
                    }}
                  >
                    Send SMS
                  </a>

                  {canConfirm && (
                    <>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`Edit confirmation message for ${order.orderCode}`}
                        style={{
                          border: "1px solid var(--admin-border)",
                          backgroundColor: "transparent",
                          color: "var(--admin-text)",
                        }}
                        onClick={() =>
                          setEditNotiModal({
                            order,
                            targetStatus: "CONFIRMED",
                            message: buildOrderConfirmationText(order),
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn"
                        style={{ backgroundColor: "var(--admin-accent)", color: "#ffffff" }}
                        onClick={() => updateStatus(order.id, "CONFIRMED")}
                      >
                        Confirm Order
                      </button>
                    </>
                  )}

                  {order.status === "PAYMENT_VERIFYING" && (
                    <>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`Edit payment received message for ${order.orderCode}`}
                        style={{
                          border: "1px solid var(--admin-border)",
                          backgroundColor: "transparent",
                          color: "var(--admin-text)",
                        }}
                        onClick={() =>
                          setEditNotiModal({
                            order,
                            targetStatus: "PAID",
                            message: buildPaymentReceivedMessage(order),
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn"
                        style={{ backgroundColor: "#16a34a", color: "#ffffff" }}
                        onClick={() => updateStatus(order.id, "PAID")}
                      >
                        Confirm Payment Received
                      </button>
                    </>
                  )}

                  {(order.status === "CONFIRMED" ||
                    order.status === "PAYMENT_VERIFYING" ||
                    order.status === "PAID") && (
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

                  {(canConfirm || order.status === "REJECTED") && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => updateStatus(order.id, "CANCELLED")}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Accessible Order Detail Modal */}
      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0, 0, 0, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 60,
          }}
          onClick={() => setSelectedOrder(null)}
        >
          <div
            style={{
              backgroundColor: "var(--admin-surface)",
              border: "1px solid var(--admin-border)",
              borderRadius: "10px",
              maxWidth: "560px",
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 id="order-detail-title" className="mono" style={{ fontSize: "18px", fontWeight: 700 }}>
                {selectedOrder.orderCode} · {formatOrderStatusLabel(selectedOrder.status)}
              </h2>
              <button
                type="button"
                aria-label="Close order detail"
                onClick={() => setSelectedOrder(null)}
                style={{
                  minHeight: "36px",
                  minWidth: "36px",
                  borderRadius: "6px",
                  border: "1px solid var(--admin-border)",
                  backgroundColor: "transparent",
                  color: "var(--admin-text)",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ fontSize: "13px", lineHeight: 1.6, color: "var(--admin-muted)" }}>
              <p>
                <strong style={{ color: "var(--admin-text)" }}>Customer:</strong>{" "}
                {selectedOrder.customerName} ({selectedOrder.customerPhone})
              </p>
              <p>
                <strong style={{ color: "var(--admin-text)" }}>Address:</strong>{" "}
                {selectedOrder.streetAddress ? `${selectedOrder.streetAddress}, ` : ""}
                {selectedOrder.township}, {selectedOrder.region}
              </p>
              <p>
                <strong style={{ color: "var(--admin-text)" }}>Payment:</strong>{" "}
                {selectedOrder.paymentMethod} ·{" "}
                <span className="mono">{formatMmk(selectedOrder.totalMmk)}</span>
              </p>
              <p>
                <strong style={{ color: "var(--admin-text)" }}>Transaction ID:</strong>{" "}
                <span className="mono">
                  {selectedOrder.transactionId ?? selectedOrder.paymentRef ?? "—"}
                </span>
              </p>
              <p>
                <strong style={{ color: "var(--admin-text)" }}>Sender Phone:</strong>{" "}
                <span className="mono">{selectedOrder.senderPhone ?? "—"}</span>
              </p>
            </div>

            {selectedOrder.paymentSlipUrl ? (
              <div>
                <p style={{ fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>
                  KPay Screenshot Proof
                </p>
                <img
                  src={selectedOrder.paymentSlipUrl}
                  alt={`Payment slip for ${selectedOrder.orderCode}`}
                  style={{
                    width: "100%",
                    maxHeight: "280px",
                    objectFit: "contain",
                    borderRadius: "8px",
                    border: "1px solid var(--admin-border)",
                    backgroundColor: "var(--admin-bg)",
                  }}
                />
              </div>
            ) : (
              selectedOrder.paymentMethod !== "COD" && (
                <p style={{ fontSize: "12px", color: "var(--admin-muted)" }}>
                  No payment slip screenshot uploaded yet.
                </p>
              )
            )}

            <div
              style={{
                backgroundColor: "var(--admin-bg)",
                border: "1px solid var(--admin-border)",
                borderRadius: "8px",
                padding: "12px",
                whiteSpace: "pre-wrap",
                fontSize: "12px",
                lineHeight: 1.55,
              }}
            >
              {buildOrderConfirmationText(selectedOrder)}
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn"
                style={{
                  border: "1px solid var(--admin-accent)",
                  backgroundColor: "transparent",
                  color: "var(--admin-text)",
                }}
                onClick={() => handleCopyConfirmation(selectedOrder)}
              >
                Copy Confirmation Message
              </button>
              {(selectedOrder.status === "PAYMENT_VERIFYING" ||
                selectedOrder.status === "PENDING_VERIFICATION") && (
                <>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => updateStatus(selectedOrder.id, "REJECTED")}
                  >
                    Reject / Ask to Resend
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ backgroundColor: "#16a34a", color: "#ffffff" }}
                    onClick={() => updateStatus(selectedOrder.id, "PAID")}
                  >
                    Approve / Mark as Paid
                  </button>
                </>
              )}
              {(selectedOrder.status === "PENDING" || selectedOrder.status === "PAID") && (
                <button
                  type="button"
                  className="btn"
                  style={{ backgroundColor: "var(--admin-accent)", color: "#ffffff" }}
                  onClick={() => updateStatus(selectedOrder.id, "CONFIRMED")}
                >
                  Confirm Order
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Notification Message Modal */}
      {editNotiModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-noti-title"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0, 0, 0, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 70,
          }}
          onClick={() => setEditNotiModal(null)}
        >
          <div
            style={{
              backgroundColor: "var(--admin-surface)",
              border: "1px solid var(--admin-border)",
              borderRadius: "10px",
              maxWidth: "560px",
              width: "100%",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 id="edit-noti-title" style={{ fontSize: "16px", fontWeight: 700 }}>
                Edit Notification ({editNotiModal.order.orderCode})
              </h2>
              <button
                type="button"
                aria-label="Close edit notification dialog"
                onClick={() => setEditNotiModal(null)}
                style={{
                  minHeight: "34px",
                  minWidth: "34px",
                  borderRadius: "6px",
                  border: "1px solid var(--admin-border)",
                  backgroundColor: "transparent",
                  color: "var(--admin-text)",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            <textarea
              autoFocus
              rows={9}
              aria-label="Notification message"
              value={editNotiModal.message}
              onChange={(e) =>
                setEditNotiModal((prev) => (prev ? { ...prev, message: e.target.value } : null))
              }
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "6px",
                border: "1px solid var(--admin-border)",
                backgroundColor: "var(--admin-bg)",
                color: "var(--admin-text)",
                fontSize: "13px",
                lineHeight: 1.55,
                resize: "vertical",
              }}
            />

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn"
                style={{
                  border: "1px solid var(--admin-border)",
                  backgroundColor: "transparent",
                  color: "var(--admin-text)",
                }}
                onClick={() => setEditNotiModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                style={{ backgroundColor: "var(--admin-accent)", color: "#ffffff" }}
                onClick={async () => {
                  const current = editNotiModal;
                  setEditNotiModal(null);
                  await updateStatus(current.order.id, current.targetStatus, current.message);
                }}
              >
                Send Notification
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
