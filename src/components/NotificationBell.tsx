"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useCustomerAuth } from "./CustomerAuthProvider";
import { formatMmk, formatOrderStatusLabel } from "@/lib/format";
import { ClientPaymentAccount, PaymentAccountCards } from "./PaymentAccountCards";

interface CustomerNotificationItem {
  id: string;
  orderId?: string;
  orderCode: string;
  customerPhone: string;
  status: string;
  paymentMethod: string;
  totalMmk: number;
  isRead: boolean;
  title?: string;
  createdAt?: string;
  updatedAt: string;
  confirmationMessage: string;
  paymentReceivedMessage?: string | null;
  paymentAccounts?: ClientPaymentAccount[];
}

const MAX_COLLAPSED_NOTIFICATIONS = 5;

function getNotiKey(item: CustomerNotificationItem): string {
  return `${item.id}:${item.updatedAt}`;
}

export function NotificationBell() {
  const { customer } = useCustomerAuth();
  const [items, setItems] = useState<CustomerNotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);
  const [toastNotif, setToastNotif] = useState<CustomerNotificationItem | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const seenNotiKeysRef = useRef<Set<string> | null>(null);

  const dismissedStorageKey = customer ? `kalyar_noti_dismissed_${customer.id}` : "";

  useEffect(() => {
    if (!dismissedStorageKey) {
      setDismissedKeys([]);
      return;
    }
    try {
      const rawDismissed = window.localStorage.getItem(dismissedStorageKey);
      const parsed = rawDismissed ? JSON.parse(rawDismissed) : [];
      setDismissedKeys(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : []);
    } catch {
      // Ignore storage errors
    }
  }, [dismissedStorageKey]);

  const fetchNotifications = useCallback(async () => {
    if (!customer) {
      setItems([]);
      seenNotiKeysRef.current = null;
      return;
    }
    try {
      const res = await fetch("/api/v1/orders/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.items)) {
        const nextItems = data.items as CustomerNotificationItem[];
        const nextKeys = new Set(nextItems.map(getNotiKey));
        if (seenNotiKeysRef.current !== null) {
          const newlyArrived = nextItems.find(
            (item) => !item.isRead && !seenNotiKeysRef.current?.has(getNotiKey(item))
          );
          if (newlyArrived) {
            setToastNotif(newlyArrived);
          }
        }
        seenNotiKeysRef.current = nextKeys;
        setItems(nextItems);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [customer]);

  useEffect(() => {
    if (!toastNotif) return;
    const t = setTimeout(() => setToastNotif(null), 8_000);
    return () => clearTimeout(t);
  }, [toastNotif]);

  useEffect(() => {
    fetchNotifications();
    if (!customer) return;
    const timer = setInterval(fetchNotifications, 5_000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        fetchNotifications();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [customer, fetchNotifications]);

  useEffect(() => {
    if (!open) {
      setShowAll(false);
      return;
    }
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const visibleItems = useMemo(
    () => items.filter((item) => !dismissedKeys.includes(getNotiKey(item))),
    [items, dismissedKeys]
  );

  const displayedItems = useMemo(
    () => (showAll ? visibleItems : visibleItems.slice(0, MAX_COLLAPSED_NOTIFICATIONS)),
    [showAll, visibleItems]
  );

  const unreadCount = useMemo(() => {
    if (!customer) return 0;
    return visibleItems.filter((item) => !item.isRead).length;
  }, [customer, visibleItems]);

  const markAllRead = useCallback(async () => {
    if (!customer) return;
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    try {
      await fetch("/api/v1/orders/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
    } catch {
      // Ignore transient errors
    }
  }, [customer]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && customer && unreadCount > 0) {
      markAllRead();
    }
  };

  const handleDismiss = (item: CustomerNotificationItem) => {
    const key = getNotiKey(item);
    setDismissedKeys((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      if (dismissedStorageKey) {
        try {
          window.localStorage.setItem(dismissedStorageKey, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  };

  const hasMoreThanFive = visibleItems.length > MAX_COLLAPSED_NOTIFICATIONS;

  return (
    <div ref={containerRef} style={{ position: "relative", display: "inline-flex" }}>
      <button
        type="button"
        onClick={handleToggle}
        className="btn btn-secondary"
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="true"
        title="Notifications"
        style={{
          position: "relative",
          minHeight: "40px",
          minWidth: "40px",
          padding: "8px 10px",
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: "-4px",
              right: "-4px",
              minWidth: "18px",
              height: "18px",
              padding: "0 5px",
              borderRadius: "999px",
              backgroundColor: "var(--status-danger)",
              color: "#ffffff",
              fontSize: "11px",
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              lineHeight: 1,
            }}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Order notifications"
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: 0,
            width: "min(360px, 92vw)",
            maxHeight: "440px",
            overflowY: "auto",
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-md)",
            boxShadow: "0 12px 32px rgba(0, 0, 0, 0.25)",
            padding: "14px",
            zIndex: 50,
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "13px", fontWeight: 700 }}>
              Notifications {visibleItems.length > 0 ? `(${visibleItems.length})` : ""}
            </span>
            <Link
              href="/orders/track"
              onClick={() => setOpen(false)}
              style={{ fontSize: "12px", color: "var(--text-secondary)", textDecoration: "underline" }}
            >
              Track Order
            </Link>
          </div>

          {!customer ? (
            <div style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Sign in to see live order confirmation notifications, or check any order via{" "}
              <Link
                href="/orders/track"
                onClick={() => setOpen(false)}
                style={{ color: "var(--text-primary)", textDecoration: "underline" }}
              >
                Track Order
              </Link>
              .
            </div>
          ) : visibleItems.length === 0 ? (
            <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              No order confirmation notifications yet.
            </p>
          ) : (
            <>
              <ul
                style={{
                  listStyle: "none",
                  padding: 0,
                  margin: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                {displayedItems.map((item) => (
                  <li
                    key={getNotiKey(item)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      padding: "10px 10px 10px 12px",
                      borderRadius: "var(--radius-sm)",
                      backgroundColor: "var(--bg-subtle)",
                      border: "1px solid var(--border-default)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
                      <Link
                        href={`/orders/track?code=${encodeURIComponent(item.orderCode)}&phone=${encodeURIComponent(item.customerPhone)}`}
                        onClick={() => setOpen(false)}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          textDecoration: "none",
                          color: "var(--text-primary)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "8px",
                            marginBottom: "4px",
                          }}
                        >
                          <span className="mono" style={{ fontSize: "12px", fontWeight: 700 }}>
                            {item.orderCode}
                          </span>
                          <span className="badge badge-success" style={{ fontSize: "10px" }}>
                            {formatOrderStatusLabel(item.status)}
                          </span>
                        </div>
                        <p
                          style={{
                            fontSize: "12px",
                            color: "var(--text-secondary)",
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                            lineHeight: 1.45,
                          }}
                        >
                          {item.paymentReceivedMessage || item.confirmationMessage}
                        </p>
                        <p className="mono" style={{ fontSize: "11px", color: "var(--text-secondary)", marginTop: "4px" }}>
                          {formatMmk(item.totalMmk)} · {item.paymentMethod}
                        </p>
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleDismiss(item)}
                        aria-label={`Dismiss notification for ${item.orderCode}`}
                        title="Remove notification"
                        style={{
                          flexShrink: 0,
                          width: "28px",
                          height: "28px",
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--border-default)",
                          backgroundColor: "transparent",
                          color: "var(--text-secondary)",
                          fontSize: "14px",
                          fontWeight: 700,
                          lineHeight: 1,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        ×
                      </button>
                    </div>

                    {item.paymentAccounts && item.paymentAccounts.length > 0 && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <PaymentAccountCards accounts={item.paymentAccounts} compact />
                          {(item.status === "CONFIRMED" || item.status === "REJECTED") && (
                            <Link
                              href={`/orders/track?code=${encodeURIComponent(item.orderCode)}&phone=${encodeURIComponent(item.customerPhone)}#payment-form`}
                              onClick={() => setOpen(false)}
                              className="btn btn-primary"
                              style={{ minHeight: "34px", fontSize: "12px", width: "100%" }}
                            >
                              Pay &amp; Upload Screenshot
                            </Link>
                          )}
                        </div>
                      )}
                  </li>
                ))}
              </ul>

              {hasMoreThanFive && (
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  className="btn btn-secondary"
                  style={{
                    width: "100%",
                    minHeight: "38px",
                    fontSize: "12px",
                    fontWeight: 700,
                  }}
                >
                  {showAll
                    ? "Show Less"
                    : `View All Notifications (${visibleItems.length})`}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {toastNotif && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: "20px",
            right: "20px",
            zIndex: 80,
            width: "min(360px, calc(100vw - 32px))",
            backgroundColor: "var(--bg-surface)",
            border: "1.5px solid var(--text-primary)",
            borderRadius: "var(--radius-md)",
            boxShadow: "0 14px 32px rgba(0, 0, 0, 0.16)",
            padding: "14px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
            <span className="badge badge-success" style={{ fontSize: "10px" }}>
              {toastNotif.title || `Order Update (${toastNotif.orderCode})`}
            </span>
            <button
              type="button"
              aria-label="Close notification toast"
              onClick={() => setToastNotif(null)}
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
          <p style={{ fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.45 }}>
            {toastNotif.paymentReceivedMessage || toastNotif.confirmationMessage}
          </p>
          <Link
            href={`/orders/track?code=${encodeURIComponent(toastNotif.orderCode)}&phone=${encodeURIComponent(toastNotif.customerPhone)}#payment-form`}
            onClick={() => setToastNotif(null)}
            className="btn btn-primary"
            style={{ minHeight: "34px", fontSize: "12px", width: "100%" }}
          >
            View Payment Details
          </Link>
        </div>
      )}
    </div>
  );
}
