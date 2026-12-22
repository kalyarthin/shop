"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { formatMmk, formatOrderStatusLabel } from "@/lib/format";

interface AdminNotificationItem {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  status: string;
  paymentMethod: string;
  totalMmk: number;
  hasSlip: boolean;
  kind: "PAYMENT_PROOF" | "NEW_ORDER";
  createdAt: string;
  updatedAt: string;
}

const ADMIN_NOTI_SEEN_KEY = "kalyar_admin_noti_seen";

export function AdminNotificationBell() {
  const [items, setItems] = useState<AdminNotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    try {
      setSeenAt(window.localStorage.getItem(ADMIN_NOTI_SEEN_KEY) ?? "");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.items)) {
        setItems(data.items);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 8_000);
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
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const unreadCount = useMemo(() => {
    if (!seenAt) return items.length;
    const seenMs = Date.parse(seenAt);
    if (Number.isNaN(seenMs)) return items.length;
    return items.filter((item) => Date.parse(item.updatedAt) > seenMs).length;
  }, [items, seenAt]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      const nowIso = new Date().toISOString();
      setSeenAt(nowIso);
      try {
        window.localStorage.setItem(ADMIN_NOTI_SEEN_KEY, nowIso);
      } catch {
        // Ignore storage errors
      }
    }
  };

  return (
    <div ref={containerRef} style={{ position: "relative", display: "inline-flex" }}>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-label={unreadCount > 0 ? `Admin notifications (${unreadCount} unread)` : "Admin notifications"}
        aria-expanded={open}
        aria-haspopup="true"
        title="Notifications"
        style={{
          position: "relative",
          minHeight: "40px",
          minWidth: "40px",
          padding: "8px 10px",
          borderRadius: "6px",
          border: "1px solid var(--admin-border)",
          backgroundColor: "var(--admin-surface)",
          color: "var(--admin-text)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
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
              top: "-5px",
              right: "-5px",
              minWidth: "18px",
              height: "18px",
              padding: "0 5px",
              borderRadius: "999px",
              backgroundColor: "#ef4444",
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
          aria-label="Admin notifications"
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: 0,
            width: "min(360px, 92vw)",
            maxHeight: "420px",
            overflowY: "auto",
            backgroundColor: "var(--admin-surface)",
            border: "1px solid var(--admin-border)",
            borderRadius: "8px",
            boxShadow: "0 12px 32px rgba(0, 0, 0, 0.3)",
            padding: "14px",
            zIndex: 60,
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--admin-text)" }}>
              Action Required {items.length > 0 ? `(${items.length})` : ""}
            </span>
            <Link
              href="/admin/orders"
              onClick={() => setOpen(false)}
              style={{ fontSize: "12px", color: "var(--admin-accent)", textDecoration: "underline" }}
            >
              Orders Queue
            </Link>
          </div>

          {items.length === 0 ? (
            <p style={{ fontSize: "13px", color: "var(--admin-muted)" }}>
              No pending orders or payment slips awaiting review.
            </p>
          ) : (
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
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    href="/admin/orders"
                    onClick={() => setOpen(false)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "4px",
                      padding: "10px 12px",
                      borderRadius: "6px",
                      backgroundColor: "var(--admin-bg)",
                      border: "1px solid var(--admin-border)",
                      textDecoration: "none",
                      color: "var(--admin-text)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                      <span className="mono" style={{ fontSize: "12px", fontWeight: 700 }}>
                        {item.orderCode}
                      </span>
                      <span
                        style={{
                          fontSize: "10px",
                          fontWeight: 700,
                          padding: "2px 6px",
                          borderRadius: "4px",
                          backgroundColor:
                            item.kind === "PAYMENT_PROOF" ? "var(--admin-accent)" : "var(--admin-border)",
                          color: item.kind === "PAYMENT_PROOF" ? "#ffffff" : "var(--admin-text)",
                        }}
                      >
                        {item.kind === "PAYMENT_PROOF" ? "SLIP UPLOADED" : formatOrderStatusLabel(item.status)}
                      </span>
                    </div>
                    <p style={{ fontSize: "12px", color: "var(--admin-muted)" }}>
                      {item.customerName} ({item.customerPhone}) · {formatMmk(item.totalMmk)} · {item.paymentMethod}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
