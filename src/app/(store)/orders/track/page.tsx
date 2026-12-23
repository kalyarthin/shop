"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { formatMmk, formatOrderStatusLabel } from "@/lib/format";
import { ClientPaymentAccount, PaymentAccountCards } from "@/components/PaymentAccountCards";

interface TrackedOrder {
  orderCode: string;
  customerName?: string;
  status: string;
  paymentMethod: string;
  paymentSlipUrl?: string | null;
  transactionId?: string | null;
  senderPhone?: string | null;
  paymentSubmittedAt?: string | null;
  confirmationMessage?: string | null;
  paymentReceivedMessage?: string | null;
  paymentAccounts?: ClientPaymentAccount[];
  deliveryDate?: string | null;
  deliveryTime?: string | null;
  deliveryLine?: string | null;
  carNumber?: string | null;
  deliveryNote?: string | null;
  deliverySentAt?: string | null;
  region: string;
  township: string;
  subtotalMmk?: number;
  deliveryFeeMmk?: number;
  totalMmk: number;
  items: Array<{
    productNameSnapshot: string;
    variantLabelSnapshot: string;
    unitPriceMmk: number;
    quantity: number;
  }>;
}

interface PublicPaymentMethod {
  id: string;
  provider: string;
  accountName: string;
  phoneNumber: string;
  qrImageUrl: string | null;
  isActive: boolean;
  note: string | null;
}

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const [orderCode, setOrderCode] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  // Active KPay / Payment Methods from public API
  const [paymentMethods, setPaymentMethods] = useState<PublicPaymentMethod[]>([]);

  // Payment Submission Form state
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [slipPreviewUrl, setSlipPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [transactionId, setTransactionId] = useState("");
  const [senderInfo, setSenderInfo] = useState("");
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentSuccess, setPaymentSuccess] = useState("");
  const [liveUpdateToast, setLiveUpdateToast] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const performLookup = useCallback(async (codeToCheck: string, phoneToCheck: string) => {
    setError("");
    setPaymentError("");
    setPaymentSuccess("");
    setLoading(true);
    try {
      const res = await fetch("/api/v1/orders/track", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderCode: codeToCheck.trim(),
          customerPhone: phoneToCheck.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Order not found.");
      }
      setOrder(data.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : "Unable to check order.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const qCode = searchParams.get("code") ?? "";
    const qPhone = searchParams.get("phone") ?? "";
    if (qCode) setOrderCode(qCode);
    if (qPhone) setCustomerPhone(qPhone);
    if (qCode && qPhone) {
      performLookup(qCode, qPhone);
    }
  }, [searchParams, performLookup]);

  useEffect(() => {
    if (!order) return;
    if (
      order.status !== "PENDING" &&
      order.status !== "PENDING_VERIFICATION" &&
      order.status !== "CONFIRMED" &&
      order.status !== "PAYMENT_VERIFYING" &&
      order.status !== "SHIPPED"
    ) {
      return;
    }
    const phoneToPoll = customerPhone.trim();
    if (!phoneToPoll) return;

    const intervalMs =
      order.status === "CONFIRMED" || order.status === "SHIPPED" ? 10_000 : 5_000;
    const pollOrder = async () => {
      try {
        const res = await fetch("/api/v1/orders/track", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderCode: order.orderCode,
            customerPhone: phoneToPoll,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.order) {
          setOrder((prev) => {
            if (prev) {
              const prevSent = (prev.paymentAccounts?.[0] as { sentAt?: string } | undefined)?.sentAt;
              const nextSent = (data.order.paymentAccounts?.[0] as { sentAt?: string } | undefined)?.sentAt;
              if (
                (nextSent && nextSent !== prevSent) ||
                (data.order.confirmationMessage && data.order.confirmationMessage !== prev.confirmationMessage) ||
                data.order.status !== prev.status
              ) {
                setLiveUpdateToast(
                  `New payment/order update received for ${data.order.orderCode}!`
                );
              }
            }
            return data.order;
          });
        }
      } catch {
        // Ignore transient polling errors
      }
    };
    const timer = setInterval(pollOrder, intervalMs);
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        pollOrder();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [order, customerPhone]);

  useEffect(() => {
    if (!order || order.paymentMethod === "COD") return;
    if (order.status !== "CONFIRMED" && order.status !== "REJECTED") return;

    fetch("/api/v1/payment-methods")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.items)) {
          setPaymentMethods(data.items);
        }
      })
      .catch(() => {
        // Non-fatal
      });
  }, [order]);

  useEffect(() => {
    return () => {
      if (slipPreviewUrl) URL.revokeObjectURL(slipPreviewUrl);
    };
  }, [slipPreviewUrl]);

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLookup(orderCode, customerPhone);
  };

  const handleSlipSelection = (file: File | null) => {
    setPaymentError("");
    if (!file) {
      setSlipFile(null);
      setSlipPreviewUrl(null);
      return;
    }
    const allowedMime = new Set(["image/jpeg", "image/png", "image/webp"]);
    const allowedExt = /\.(jpg|jpeg|png|webp)$/i;
    if (
      !allowedMime.has(file.type) ||
      !allowedExt.test(file.name) ||
      file.size === 0 ||
      file.size > 5 * 1024 * 1024
    ) {
      setSlipFile(null);
      setSlipPreviewUrl(null);
      setPaymentError("Upload a valid .jpg, .jpeg, .png, or .webp screenshot under 5 MB.");
      return;
    }
    if (slipPreviewUrl) URL.revokeObjectURL(slipPreviewUrl);
    setSlipFile(file);
    setSlipPreviewUrl(URL.createObjectURL(file));
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setPaymentError("");
    setPaymentSuccess("");

    if (!slipFile && transactionId.trim().length < 4) {
      setPaymentError("Please upload your payment slip screenshot or enter a valid Transaction ID.");
      return;
    }

    setSubmittingPayment(true);
    try {
      let slipObjectKey: string | undefined;
      let paymentSlipUrl: string | undefined;

      if (slipFile) {
        const fd = new FormData();
        fd.append("file", slipFile);
        const uploadRes = await fetch("/api/v1/uploads/slip", {
          method: "POST",
          body: fd,
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(uploadData?.error?.message ?? "Failed to upload payment slip.");
        }
        slipObjectKey = uploadData.objectKey;
        paymentSlipUrl = uploadData.paymentSlipUrl;
      }

      const submitRes = await fetch(
        `/api/v1/orders/${encodeURIComponent(order.orderCode)}/payment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerPhone: customerPhone.trim(),
            slipObjectKey,
            paymentSlipUrl,
            transactionId: transactionId.trim() || undefined,
            senderPhone: senderInfo.trim() || undefined,
          }),
        }
      );

      const submitData = await submitRes.json();
      if (!submitRes.ok) {
        throw new Error(submitData?.error?.message ?? "Failed to submit payment.");
      }

      setOrder((prev) =>
        prev
          ? {
              ...prev,
              status: submitData.order.status,
              paymentSlipUrl: submitData.order.paymentSlipUrl,
              transactionId: submitData.order.transactionId,
              senderPhone: submitData.order.senderPhone,
              paymentSubmittedAt: submitData.order.paymentSubmittedAt,
            }
          : prev
      );
      setPaymentSuccess("Payment slip submitted! Your order is now being verified.");
      setSlipFile(null);
      setSlipPreviewUrl(null);
      setTransactionId("");
      setSenderInfo("");
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Payment submission failed.");
    } finally {
      setSubmittingPayment(false);
    }
  };

  const activeKpay =
    paymentMethods.find((m) => m.provider.toUpperCase() === order?.paymentMethod.toUpperCase()) ??
    paymentMethods.find((m) => m.provider.toUpperCase().includes("KBZ")) ??
    paymentMethods[0];

  return (
    <main className="container" style={{ paddingTop: "28px", paddingBottom: "72px", maxWidth: "680px" }}>
      <h1 style={{ fontSize: "clamp(22px, 4vw, 28px)", fontWeight: 800, marginBottom: "8px" }}>
        Track Your Order
      </h1>
      <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginBottom: "20px" }}>
        Enter your order code and Myanmar phone number to check status or submit KPay payment.
      </p>

      <form
        onSubmit={handleLookupSubmit}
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
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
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
              type="tel"
              inputMode="tel"
              className="field-input"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="09791234567"
              required
            />
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading} style={{ minHeight: "46px" }}>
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
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          {/* Order Summary Card */}
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
              borderRadius: "var(--radius-md)",
              padding: "20px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
              <span className="mono" style={{ fontWeight: 700, fontSize: "16px" }}>
                {order.orderCode}
              </span>
              <span className="badge badge-success">{formatOrderStatusLabel(order.status)}</span>
            </div>

            <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "14px" }}>
              Destination: {order.township}, {order.region} · Payment: {order.paymentMethod}
            </p>

            <ul
              style={{
                listStyle: "none",
                fontSize: "13px",
                borderTop: "1px solid var(--border-default)",
                paddingTop: "12px",
                paddingLeft: 0,
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              {order.items.map((item, idx) => (
                <li
                  key={idx}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "16px",
                  }}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>
                    {item.productNameSnapshot} ({item.variantLabelSnapshot}) &nbsp;·&nbsp; Qty {item.quantity}
                  </span>
                  <span className="mono" style={{ flexShrink: 0, whiteSpace: "nowrap", fontWeight: 600 }}>
                    {formatMmk(item.unitPriceMmk * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontWeight: 700,
                fontSize: "16px",
                marginTop: "12px",
                paddingTop: "12px",
                borderTop: "1px solid var(--border-default)",
              }}
            >
              <span>Total</span>
              <span className="mono">{formatMmk(order.totalMmk)}</span>
            </div>
          </div>

          {/* Delivery Information Card */}
          {(order.deliveryDate || order.deliveryLine || order.deliverySentAt) && (
            <div
              role="region"
              aria-label="Delivery Information"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1.5px solid var(--text-primary)",
                borderRadius: "var(--radius-md)",
                padding: "18px 20px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <p
                className="mono"
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "var(--text-secondary)",
                  letterSpacing: "0.06em",
                }}
              >
                DELIVERY INFORMATION
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: "10px",
                  fontSize: "13px",
                }}
              >
                {order.deliveryDate && (
                  <div>
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)", display: "block" }}>
                      Delivery Date
                    </span>
                    <strong className="mono">{order.deliveryDate}</strong>
                  </div>
                )}
                {order.deliveryTime && (
                  <div>
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)", display: "block" }}>
                      Delivery Time
                    </span>
                    <strong>{order.deliveryTime}</strong>
                  </div>
                )}
                {order.deliveryLine && (
                  <div>
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)", display: "block" }}>
                      Delivery Line / Gate
                    </span>
                    <strong>{order.deliveryLine}</strong>
                  </div>
                )}
                {order.carNumber && (
                  <div>
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)", display: "block" }}>
                      Car / Vehicle No.
                    </span>
                    <strong className="mono">{order.carNumber}</strong>
                  </div>
                )}
              </div>
              {order.deliveryNote && (
                <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.55, borderTop: "1px solid var(--border-default)", paddingTop: "8px" }}>
                  Note: {order.deliveryNote}
                </p>
              )}
            </div>
          )}

          {/* Confirmation Message from Store */}
          {order.status !== "PENDING" &&
            order.status !== "PENDING_VERIFICATION" &&
            order.status !== "CANCELLED" &&
            order.confirmationMessage && (
            <div
              role="note"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                borderRadius: "var(--radius-md)",
                padding: "18px 20px",
              }}
            >
              <p
                className="mono"
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "var(--text-secondary)",
                  marginBottom: "8px",
                  letterSpacing: "0.06em",
                }}
              >
                STORE CONFIRMATION MESSAGE
              </p>
              <div
                style={{
                  whiteSpace: "pre-wrap",
                  fontSize: "14px",
                  lineHeight: 1.65,
                  color: "var(--text-primary)",
                }}
              >
                {order.confirmationMessage}
              </div>
            </div>
          )}

          {/* PENDING notice */}
          {(order.status === "PENDING" || order.status === "PENDING_VERIFICATION") && (
              <div
                role="note"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  border: "1px solid var(--border-default)",
                  borderRadius: "var(--radius-md)",
                  padding: "18px",
                  fontSize: "14px",
                  lineHeight: 1.65,
                  color: "var(--text-primary)",
                }}
              >
                Your order has been received. We will notify you once the store has reviewed and confirmed it.
              </div>
            )}

          {/* CONFIRMED (or REJECTED) KPay Payment Box & Slip Upload Form */}
          {(order.paymentMethod !== "COD" || (order.paymentAccounts?.length ?? 0) > 0) &&
            (order.status === "CONFIRMED" || order.status === "REJECTED") && (
              <div
                id="payment-form"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1.5px solid var(--text-primary)",
                  borderRadius: "var(--radius-md)",
                  padding: "20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "18px",
                }}
              >
                <div>
                  <span className="badge badge-success" style={{ marginBottom: "8px" }}>
                    {order.status === "REJECTED" ? "Re-submit Payment" : "Order Confirmed"}
                  </span>
                  <h2 style={{ fontSize: "18px", fontWeight: 800 }}>
                    {order.status === "REJECTED"
                      ? "Previous slip could not be verified — please re-submit"
                      : "ဆိုင်ဘက်မှ အော်ဒါကို အတည်ပြုပြီးပါပြီ"}
                  </h2>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "4px" }}>
                    အောက်ပါ ကျသင့်ငွေ စုစုပေါင်းကို KPay အကောင့်သို့ လွှဲပြီး ပြေစာပုံ (သို့) Transaction ID တင်ပေးပါ။
                  </p>
                </div>

                {/* Total Amount Due + Active Payment Account Cards */}
                <div
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    border: "1px solid var(--border-default)",
                    borderRadius: "var(--radius-sm)",
                    padding: "16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                  }}
                >
                  <div>
                    <p style={{ fontSize: "11px", color: "var(--text-secondary)" }}>TOTAL AMOUNT DUE</p>
                    <p className="mono" style={{ fontSize: "20px", fontWeight: 800 }}>
                      {formatMmk(order.totalMmk)}
                    </p>
                  </div>

                  {(order.paymentAccounts?.length ?? 0) > 0 || paymentMethods.length > 0 ? (
                    <PaymentAccountCards
                      accounts={order.paymentAccounts?.length ? order.paymentAccounts : paymentMethods}
                    />
                  ) : (
                    <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                      {activeKpay
                        ? `${activeKpay.provider}: ${activeKpay.accountName} (${activeKpay.phoneNumber})`
                        : "No active payment accounts configured by store yet."}
                    </p>
                  )}
                </div>

                {/* Payment Proof Submission Form */}
                <form onSubmit={handlePaymentSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div>
                    <span className="field-label" style={{ display: "block", marginBottom: "6px" }}>
                      Upload Payment Screenshot
                    </span>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragActive(false);
                        const dropped = e.dataTransfer.files?.[0] ?? null;
                        handleSlipSelection(dropped);
                      }}
                      style={{
                        border: `2px dashed ${dragActive ? "var(--text-primary)" : "var(--border-default)"}`,
                        borderRadius: "var(--radius-sm)",
                        backgroundColor: dragActive ? "var(--bg-subtle)" : "transparent",
                        padding: "18px",
                        textAlign: "center",
                      }}
                    >
                      <input
                        ref={fileInputRef}
                        id="slip-upload-input"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleSlipSelection(e.target.files?.[0] ?? null)}
                        style={{ display: "none" }}
                      />
                      {slipPreviewUrl ? (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
                          <img
                            src={slipPreviewUrl}
                            alt="Selected payment slip preview"
                            style={{
                              maxHeight: "180px",
                              borderRadius: "var(--radius-sm)",
                              border: "1px solid var(--border-default)",
                            }}
                          />
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => fileInputRef.current?.click()}
                            style={{ minHeight: "38px", fontSize: "12px" }}
                          >
                            Change Screenshot
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                          <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                            Drag &amp; drop your KPay screenshot here, or
                          </p>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => fileInputRef.current?.click()}
                            style={{ minHeight: "40px", fontSize: "13px" }}
                          >
                            Choose Screenshot (JPG / PNG / WebP)
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="p-sender" className="field-label">
                      Note / Message to Admin
                    </label>
                    <textarea
                      id="p-sender"
                      rows={2}
                      className="field-input"
                      value={senderInfo}
                      onChange={(e) => setSenderInfo(e.target.value)}
                      placeholder="ငွေလွှဲပြီးကြောင်း မှတ်ချက် (ဥပမာ - KPay မှ လွှဲပြီးပါပြီ)"
                      style={{ resize: "vertical", minHeight: "68px" }}
                    />
                  </div>

                  <div>
                    <label htmlFor="p-txid" className="field-label">
                      Transaction ID (Optional)
                    </label>
                    <input
                      id="p-txid"
                      className="field-input mono"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="e.g., 010023482910"
                    />
                  </div>

                  {paymentError && (
                    <p role="alert" className="field-error">
                      {paymentError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submittingPayment}
                    style={{ minHeight: "48px", fontSize: "15px", fontWeight: 700 }}
                  >
                    {submittingPayment ? "Sending Payment Info..." : "Send Payment Info"}
                  </button>
                </form>
              </div>
            )}

          {/* Dispatched Payment Details for SHIPPED / PAID / PAYMENT_VERIFYING / DELIVERED orders */}
          {order.status !== "CONFIRMED" &&
            order.status !== "REJECTED" &&
            (order.paymentAccounts?.length ?? 0) > 0 && (
              <div
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: "var(--radius-md)",
                  padding: "18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <h3 style={{ fontSize: "15px", fontWeight: 700 }}>Sent Payment Options</h3>
                  <span className="badge badge-success" style={{ fontSize: "11px" }}>
                    PAYMENT_SENT
                  </span>
                </div>
                <PaymentAccountCards accounts={order.paymentAccounts ?? []} />
              </div>
            )}

          {/* PAYMENT_VERIFYING or PAID/SHIPPED/DELIVERED locked state */}
          {(order.status === "PAYMENT_VERIFYING" ||
            order.status === "PAID" ||
            order.status === "SHIPPED" ||
            order.status === "DELIVERED") &&
            order.paymentMethod !== "COD" && (
              <div
                role="status"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  border:
                    order.status === "PAID" || order.status === "SHIPPED" || order.status === "DELIVERED"
                      ? "1.5px solid #16a34a"
                      : "1px solid var(--border-default)",
                  borderRadius: "var(--radius-md)",
                  padding: "18px",
                  fontSize: "14px",
                  lineHeight: 1.65,
                  whiteSpace: "pre-wrap",
                }}
              >
                {order.paymentReceivedMessage ? (
                  <div>{order.paymentReceivedMessage}</div>
                ) : (
                  <>
                    <strong>
                      {paymentSuccess || "ငွေလွှဲပြေစာနှင့် မှတ်ချက်ကို Admin ထံသို့ ပေးပို့ပြီးပါပြီ။"}
                    </strong>
                    <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "4px" }}>
                      {order.transactionId ? `Transaction ID: ${order.transactionId} · ` : ""}
                      {order.senderPhone ? `Note: ${order.senderPhone} · ` : ""}
                      Admin ဘက်မှ ငွေလွှဲရောက်ကြောင်း အတည်ပြုစာ ပြန်လည်ပေးပို့ပေးပါမည်။
                    </p>
                  </>
                )}
              </div>
            )}
        </section>
      )}

      {liveUpdateToast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: "20px",
            right: "20px",
            zIndex: 80,
            maxWidth: "360px",
            backgroundColor: "var(--bg-surface)",
            border: "1.5px solid var(--text-primary)",
            borderRadius: "var(--radius-md)",
            boxShadow: "0 14px 32px rgba(0, 0, 0, 0.16)",
            padding: "12px 14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          <span>{liveUpdateToast}</span>
          <button
            type="button"
            aria-label="Dismiss update notification"
            onClick={() => setLiveUpdateToast("")}
            style={{
              minWidth: "28px",
              minHeight: "28px",
              border: "none",
              background: "transparent",
              color: "var(--text-secondary)",
              fontSize: "16px",
              cursor: "pointer",
              lineHeight: 1,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            ×
          </button>
        </div>
      )}
    </main>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <main className="container" style={{ paddingTop: "32px", paddingBottom: "72px", maxWidth: "680px" }}>
          <p style={{ color: "var(--text-secondary)" }}>Loading order tracker...</p>
        </main>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}
