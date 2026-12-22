"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatOrderStatusLabel } from "@/lib/format";
import { ClientPaymentAccount, PaymentAccountCards } from "./PaymentAccountCards";

interface Props {
  orderCode: string;
  initialStatus: string;
  paymentMethod: string;
  phone: string;
  trackHref: string;
}

export function OrderConfirmationLive({
  orderCode,
  initialStatus,
  paymentMethod,
  phone,
  trackHref,
}: Props) {
  const [status, setStatus] = useState(initialStatus);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);
  const [paymentAccounts, setPaymentAccounts] = useState<ClientPaymentAccount[]>([]);

  useEffect(() => {
    setStatus(initialStatus);
    setConfirmationMessage(null);
    setPaymentAccounts([]);
  }, [orderCode, initialStatus]);

  useEffect(() => {
    if (!phone) return;
    let cancelled = false;

    const checkStatus = async () => {
      try {
        const res = await fetch("/api/v1/orders/track", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderCode, customerPhone: phone }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !data?.order) return;
        setStatus(data.order.status);
        setConfirmationMessage(data.order.confirmationMessage ?? null);
        setPaymentAccounts(
          Array.isArray(data.order.paymentAccounts) ? data.order.paymentAccounts : []
        );
      } catch {
        // Ignore transient polling errors
      }
    };

    checkStatus();
    if (status !== "PENDING" && status !== "PENDING_VERIFICATION" && status !== "CONFIRMED") return;

    const intervalMs = status === "CONFIRMED" ? 10_000 : 5_000;
    const timer = setInterval(checkStatus, intervalMs);
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        checkStatus();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [orderCode, phone, status]);

  const isPending = status === "PENDING" || status === "PENDING_VERIFICATION";
  const isConfirmedOrLater = !isPending && status !== "CANCELLED";

  return (
    <>
      <div
        style={{
          backgroundColor: "var(--bg-subtle)",
          border: "1px solid var(--border-default)",
          padding: "16px",
          borderRadius: "var(--radius-sm)",
          marginBottom: "18px",
        }}
      >
        <p style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Order Code</p>
        <p className="mono" style={{ fontSize: "22px", fontWeight: 700, margin: "4px 0" }}>
          {orderCode}
        </p>
        <p style={{ fontSize: "13px" }}>
          Status: <strong>{formatOrderStatusLabel(status)}</strong>
        </p>
      </div>

      {isConfirmedOrLater && confirmationMessage && (
        <div
          role="status"
          style={{
            backgroundColor: "var(--bg-subtle)",
            border: "1.5px solid var(--text-primary)",
            borderRadius: "var(--radius-sm)",
            padding: "16px",
            marginBottom: "22px",
            fontSize: "13px",
            lineHeight: 1.65,
            color: "var(--text-primary)",
            textAlign: "left",
            whiteSpace: "pre-wrap",
          }}
        >
          <p
            className="mono"
            style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-secondary)", marginBottom: "6px" }}
          >
            STORE CONFIRMATION MESSAGE
          </p>
          {confirmationMessage}
        </div>
      )}

      {status === "CONFIRMED" && paymentAccounts.length > 0 && (
        <div style={{ textAlign: "left", marginBottom: "22px" }}>
          <p
            className="mono"
            style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-secondary)", marginBottom: "8px" }}
          >
            PAYMENT ACCOUNTS
          </p>
          <PaymentAccountCards accounts={paymentAccounts} />
        </div>
      )}

      {isPending && (
        <div
          role="note"
          style={{
            backgroundColor: "var(--bg-subtle)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-sm)",
            padding: "14px 16px",
            marginBottom: "22px",
            fontSize: "13px",
            lineHeight: 1.65,
            color: "var(--text-primary)",
            textAlign: "left",
          }}
        >
          Your order has been received. We will notify you once the store has reviewed and confirmed it.
        </div>
      )}

      <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
        <Link href={trackHref} className="btn btn-primary" style={{ minHeight: "44px" }}>
          {isConfirmedOrLater && confirmationMessage && paymentMethod !== "COD"
            ? "Pay & Upload Screenshot"
            : "Track Order"}
        </Link>
        <Link href="/shop" className="btn btn-secondary" style={{ minHeight: "44px" }}>
          Continue Shopping
        </Link>
      </div>
    </>
  );
}
