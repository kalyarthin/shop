"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { formatMmk, formatOrderStatusLabel } from "@/lib/format";

interface ActivityLogItem {
  id: string;
  userId: string | null;
  orderCode: string | null;
  action: string;
  details: string;
  ipAddress: string | null;
  createdAt: string;
}

interface UserSummary {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  authProvider: string;
  orderCount: number;
  totalSpentMmk: number;
  lastActivityAt: string;
  latestOrderCode: string | null;
}

interface UserOrderDetail {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  status: string;
  paymentMethod: string;
  totalMmk: number;
  township: string;
  region: string;
  createdAt: string;
  items: Array<{
    productNameSnapshot: string;
    variantLabelSnapshot: string;
    unitPriceMmk: number;
    quantity: number;
  }>;
}

interface UserHistoryDetail {
  user: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    authProvider: string;
    createdAt: string | null;
  };
  orders: UserOrderDetail[];
  logs: ActivityLogItem[];
}

const ACTION_BADGE_STYLES: Record<string, { bg: string; color: string }> = {
  DUPLICATE_SLIP_BLOCKED: { bg: "#dc2626", color: "#ffffff" },
  PAYMENT_SLIP_UPLOADED: { bg: "#16a34a", color: "#ffffff" },
  ORDER_PLACED: { bg: "var(--admin-accent)", color: "#ffffff" },
  NOTE_SENT: { bg: "#2563eb", color: "#ffffff" },
  USER_REGISTERED: { bg: "#0d9488", color: "#ffffff" },
  USER_LOGIN: { bg: "#4f46e5", color: "#ffffff" },
  USER_LOGOUT: { bg: "var(--admin-border)", color: "var(--admin-text)" },
  ORDER_CONFIRMATION_VIEWED: { bg: "var(--admin-border)", color: "var(--admin-text)" },
};

export default function AdminActivityLogsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"logs" | "users">("logs");

  // Activity Logs state
  const [items, setItems] = useState<ActivityLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  // User History state
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetail, setUserDetail] = useState<UserHistoryDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/activity-logs", {
        cache: "no-store",
      });
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to load activity logs.");
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activity logs.");
    } finally {
      setLoadingLogs(false);
    }
  }, [router]);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (userSearch.trim()) params.set("q", userSearch.trim());
      const qs = params.toString();
      const res = await fetch(`/api/v1/admin/user-history${qs ? `?${qs}` : ""}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to load user history.");
      const list: UserSummary[] = Array.isArray(data.users) ? data.users : [];
      setUsers(list);
      if (list.length > 0 && !selectedUserId) {
        setSelectedUserId(list[0]!.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load user history.");
    } finally {
      setLoadingUsers(false);
    }
  }, [userSearch, router, selectedUserId]);

  const loadUserDetail = useCallback(
    async (userId: string) => {
      setLoadingDetail(true);
      setError("");
      try {
        const res = await fetch(
          `/api/v1/admin/user-history?userId=${encodeURIComponent(userId)}`,
          { cache: "no-store" }
        );
        if (res.status === 401) {
          router.push("/admin/login");
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message ?? "Failed to load user detail.");
        setUserDetail(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load user detail.");
      } finally {
        setLoadingDetail(false);
      }
    },
    [router]
  );

  useEffect(() => {
    if (activeTab === "logs") {
      loadLogs();
      const timer = setInterval(loadLogs, 8_000);
      const onFocusOrVisible = () => {
        if (document.visibilityState === "visible") loadLogs();
      };
      window.addEventListener("focus", onFocusOrVisible);
      document.addEventListener("visibilitychange", onFocusOrVisible);
      return () => {
        clearInterval(timer);
        window.removeEventListener("focus", onFocusOrVisible);
        document.removeEventListener("visibilitychange", onFocusOrVisible);
      };
    } else {
      loadUsers();
    }
  }, [activeTab, loadLogs, loadUsers]);

  useEffect(() => {
    if (activeTab === "users" && selectedUserId) {
      loadUserDetail(selectedUserId);
    }
  }, [activeTab, selectedUserId, loadUserDetail]);

  return (
    <AdminShell
      title="User History & Activity Logs"
      subtitle="Monitor client-side activity events and inspect per-customer order & audit timelines."
    >
      {/* Accessible Tab Bar */}
      <div
        role="tablist"
        aria-label="User History and Activity Logs"
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid var(--admin-border)",
          paddingBottom: "12px",
          marginBottom: "20px",
          flexWrap: "wrap",
        }}
      >
        <button
          id="tab-logs"
          role="tab"
          type="button"
          aria-selected={activeTab === "logs"}
          aria-controls="panel-logs"
          onClick={() => setActiveTab("logs")}
          style={{
            minHeight: "42px",
            padding: "8px 18px",
            borderRadius: "6px",
            border: "1px solid var(--admin-border)",
            backgroundColor: activeTab === "logs" ? "var(--admin-accent)" : "var(--admin-surface)",
            color: activeTab === "logs" ? "#ffffff" : "var(--admin-text)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          1. Activity Logs ({items.length})
        </button>
        <button
          id="tab-users"
          role="tab"
          type="button"
          aria-selected={activeTab === "users"}
          aria-controls="panel-users"
          onClick={() => setActiveTab("users")}
          style={{
            minHeight: "42px",
            padding: "8px 18px",
            borderRadius: "6px",
            border: "1px solid var(--admin-border)",
            backgroundColor: activeTab === "users" ? "var(--admin-accent)" : "var(--admin-surface)",
            color: activeTab === "users" ? "#ffffff" : "var(--admin-text)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          2. User History ({users.length})
        </button>
      </div>

      {error && (
        <p role="alert" style={{ color: "#f87171", fontSize: "13px", marginBottom: "12px", fontWeight: 600 }}>
          {error}
        </p>
      )}

      {/* TAB 1: ACTIVITY LOGS */}
      {activeTab === "logs" && (
        <section id="panel-logs" role="tabpanel" aria-labelledby="tab-logs">
          {loadingLogs ? (
            <p style={{ color: "var(--admin-muted)", fontSize: "14px" }}>Loading activity logs...</p>
          ) : items.length === 0 ? (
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
              No activity logs match the current filters.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {items.map((log) => {
                const badgeStyle = ACTION_BADGE_STYLES[log.action] ?? {
                  bg: "var(--admin-border)",
                  color: "var(--admin-text)",
                };
                return (
                  <article
                    key={log.id}
                    style={{
                      backgroundColor: "var(--admin-surface)",
                      border: "1px solid var(--admin-border)",
                      borderRadius: "8px",
                      padding: "14px 16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span
                          className="mono"
                          style={{
                            fontSize: "11px",
                            fontWeight: 700,
                            padding: "3px 8px",
                            borderRadius: "4px",
                            backgroundColor: badgeStyle.bg,
                            color: badgeStyle.color,
                          }}
                        >
                          {log.action}
                        </span>
                        {log.orderCode && (
                          <span className="mono" style={{ fontSize: "13px", fontWeight: 700 }}>
                            {log.orderCode}
                          </span>
                        )}
                      </div>
                      <span className="mono" style={{ fontSize: "11px", color: "var(--admin-muted)" }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <p style={{ fontSize: "13px", color: "var(--admin-text)", lineHeight: 1.5 }}>
                      {log.details}
                    </p>

                    <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", fontSize: "11px", color: "var(--admin-muted)" }}>
                      <span className="mono">Actor: {log.userId || "guest"}</span>
                      {log.ipAddress && <span className="mono">IP: {log.ipAddress}</span>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: USER HISTORY */}
      {activeTab === "users" && (
        <section
          id="panel-users"
          role="tabpanel"
          aria-labelledby="tab-users"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "20px",
            alignItems: "start",
          }}
        >
          {/* Left: User List */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <input
                type="text"
                aria-label="Search customers by name, email, phone, or order code"
                placeholder="Search name, email, phone, or order..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                style={{
                  flex: 1,
                  minHeight: "40px",
                  padding: "6px 10px",
                  borderRadius: "6px",
                  border: "1px solid var(--admin-border)",
                  backgroundColor: "var(--admin-surface)",
                  color: "var(--admin-text)",
                  fontSize: "13px",
                }}
              />
              <button
                type="button"
                onClick={loadUsers}
                style={{
                  minHeight: "40px",
                  padding: "6px 14px",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: "var(--admin-accent)",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Search
              </button>
            </div>

            {loadingUsers ? (
              <p style={{ color: "var(--admin-muted)", fontSize: "14px" }}>Loading users...</p>
            ) : users.length === 0 ? (
              <div
                style={{
                  backgroundColor: "var(--admin-surface)",
                  border: "1px solid var(--admin-border)",
                  borderRadius: "8px",
                  padding: "24px",
                  textAlign: "center",
                  color: "var(--admin-muted)",
                  fontSize: "13px",
                }}
              >
                No matching customers found.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {users.map((u) => {
                  const isSelected = selectedUserId === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setSelectedUserId(u.id)}
                      style={{
                        textAlign: "left",
                        backgroundColor: "var(--admin-surface)",
                        border: `1px solid ${isSelected ? "var(--admin-accent)" : "var(--admin-border)"}`,
                        borderRadius: "8px",
                        padding: "12px 14px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "4px",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--admin-text)" }}>
                          {u.name}
                        </span>
                        <span
                          className="mono"
                          style={{
                            fontSize: "10px",
                            padding: "2px 6px",
                            borderRadius: "4px",
                            backgroundColor: "var(--admin-bg)",
                            border: "1px solid var(--admin-border)",
                            color: "var(--admin-muted)",
                          }}
                        >
                          {u.authProvider}
                        </span>
                      </div>
                      <p style={{ fontSize: "12px", color: "var(--admin-muted)" }}>
                        {u.email || u.phone || u.id}
                      </p>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--admin-muted)", marginTop: "2px" }}>
                        <span className="mono">{u.orderCount} order(s) · {formatMmk(u.totalSpentMmk)}</span>
                        <span>{new Date(u.lastActivityAt).toLocaleDateString()}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Selected User Full History */}
          <aside
            aria-label="Selected user history"
            style={{
              backgroundColor: "var(--admin-surface)",
              border: "1px solid var(--admin-border)",
              borderRadius: "10px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
            }}
          >
            {loadingDetail ? (
              <p style={{ color: "var(--admin-muted)", fontSize: "14px" }}>Loading user history...</p>
            ) : !userDetail ? (
              <p style={{ color: "var(--admin-muted)", fontSize: "13px" }}>
                Select a customer from the left to inspect their order and activity history.
              </p>
            ) : (
              <>
                <div style={{ borderBottom: "1px solid var(--admin-border)", paddingBottom: "12px" }}>
                  <p className="mono" style={{ fontSize: "10px", letterSpacing: "0.1em", color: "var(--admin-accent)" }}>
                    CUSTOMER PROFILE
                  </p>
                  <h2 style={{ fontSize: "18px", fontWeight: 700, marginTop: "2px" }}>
                    {userDetail.user.name}
                  </h2>
                  <p style={{ fontSize: "12px", color: "var(--admin-muted)", marginTop: "4px" }}>
                    {userDetail.user.email ? `${userDetail.user.email} · ` : ""}
                    {userDetail.user.phone || "No phone"} · {userDetail.user.authProvider}
                  </p>
                </div>

                <div>
                  <h3 className="mono" style={{ fontSize: "11px", color: "var(--admin-muted)", marginBottom: "8px" }}>
                    ORDER HISTORY ({userDetail.orders.length})
                  </h3>
                  {userDetail.orders.length === 0 ? (
                    <p style={{ fontSize: "12px", color: "var(--admin-muted)" }}>No orders placed yet.</p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {userDetail.orders.map((ord) => (
                        <div
                          key={ord.id}
                          style={{
                            padding: "10px 12px",
                            borderRadius: "6px",
                            backgroundColor: "var(--admin-bg)",
                            border: "1px solid var(--admin-border)",
                            fontSize: "12px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                            <span className="mono" style={{ fontWeight: 700 }}>{ord.orderCode}</span>
                            <span className="mono" style={{ fontSize: "11px", color: "var(--admin-accent)" }}>
                              {formatOrderStatusLabel(ord.status)}
                            </span>
                          </div>
                          <p style={{ color: "var(--admin-muted)" }}>
                            {formatMmk(ord.totalMmk)} · {ord.paymentMethod} · {ord.township}, {ord.region}
                          </p>
                          <p style={{ color: "var(--admin-muted)", fontSize: "11px" }}>
                            {ord.items.map((it) => `${it.productNameSnapshot} (${it.variantLabelSnapshot}) × ${it.quantity}`).join(", ")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </aside>
        </section>
      )}
    </AdminShell>
  );
}
