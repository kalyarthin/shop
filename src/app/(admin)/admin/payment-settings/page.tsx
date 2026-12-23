"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { formatMmk } from "@/lib/format";
import {
  DEFAULT_CONFIRMATION_BLOCKS,
  DYNAMIC_TEMPLATE_TAGS,
  findStaticOrderReferences,
  MessageTemplateBlock,
  TemplateBlockType,
  renderConfirmationMessage,
} from "@/lib/message-template";

interface PaymentMethodItem {
  id: string;
  provider: string;
  accountName: string;
  phoneNumber: string;
  qrImageUrl: string | null;
  isActive: boolean;
  note: string | null;
}

interface OrderPreviewTarget {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  region: string;
  township: string;
  paymentMethod: string;
  status: string;
  totalMmk: number;
}

interface PaymentFormState {
  id: string | null;
  provider: string;
  accountName: string;
  phoneNumber: string;
  qrImageUrl: string;
  isActive: boolean;
  note: string;
}

const EMPTY_FORM: PaymentFormState = {
  id: null,
  provider: "KBZPAY",
  accountName: "",
  phoneNumber: "",
  qrImageUrl: "",
  isActive: true,
  note: "",
};

function DemoQrMock() {
  return (
    <div
      className="qr-mock"
      style={{
        width: "200px",
        padding: "12px",
        border: "1px solid #ddd",
        borderRadius: "12px",
        textAlign: "center",
        background: "#fff",
      }}
    >
      <svg
        viewBox="0 0 21 21"
        width="176"
        height="176"
        shapeRendering="crispEdges"
        role="img"
        aria-label="Demo QR placeholder"
      >
        <rect width="21" height="21" fill="#ffffff" />
        <path fill="#111111" d="M0 0h7v7H0zm1 1v5h5V1zm1 1h3v3H2z" />
        <path fill="#111111" d="M14 0h7v7h-7zm1 1v5h5V1zm1 1h3v3h-3z" />
        <path fill="#111111" d="M0 14h7v7H0zm1 1v5h5v-5zm1 1h3v3H2z" />
        <path
          fill="#111111"
          d="M9 1h1v2H9zm2 2h2v1h-2zM8 5h3v1H8zm4 3h2v2h-2zM1 9h2v1H1zm4 0h3v2H5zm5 0h1v3h-1zm4 0h2v1h-2zm4 0h3v2h-3zM9 13h4v1H9zm6 0h2v2h-2zm3 1h3v1h-3zM8 16h2v3H8zm3-1h2v2h-2zm4 3h3v3h-3zm-5 2h3v1h-3z"
        />
      </svg>
      <p style={{ margin: "8px 0 0", fontSize: "12px", color: "#666" }}>
        DEMO QR (NO PAYMENT)
      </p>
    </div>
  );
}

const BLOCK_TYPE_LABELS: Record<TemplateBlockType, string> = {
  heading: "Heading",
  paragraph: "Paragraph",
  payment_box: "Payment Box",
  divider: "Divider",
  footer_note: "Footer Note",
};

export default function AdminPaymentSettingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"payments" | "builder">("payments");
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState("");

  // Payment Methods state
  const [methods, setMethods] = useState<PaymentMethodItem[]>([]);
  const [loadingMethods, setLoadingMethods] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<PaymentFormState>(EMPTY_FORM);
  const [savingMethod, setSavingMethod] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Message Builder state
  const [blocks, setBlocks] = useState<MessageTemplateBlock[]>(DEFAULT_CONFIRMATION_BLOCKS);
  const [loadingTemplate, setLoadingTemplate] = useState(true);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [orders, setOrders] = useState<OrderPreviewTarget[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>("");
  const [sendingToClient, setSendingToClient] = useState(false);
  const [sendingMethodId, setSendingMethodId] = useState<string | null>(null);
  const [dispatchToast, setDispatchToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [editingCustomMsg, setEditingCustomMsg] = useState(false);
  const [customMsgText, setCustomMsgText] = useState("");
  const [activeBlockId, setActiveBlockId] = useState<string | null>(
    DEFAULT_CONFIRMATION_BLOCKS[1]?.id ?? null
  );
  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const announce = useCallback((msg: string) => {
    setError("");
    setAnnouncement(msg);
  }, []);

  useEffect(() => {
    if (!dispatchToast) return;
    const t = setTimeout(() => setDispatchToast(null), 6_000);
    return () => clearTimeout(t);
  }, [dispatchToast]);

  const loadData = useCallback(async () => {
    setLoadingMethods(true);
    setLoadingTemplate(true);
    setError("");
    try {
      const [pmRes, tplRes, ordRes] = await Promise.all([
        fetch("/api/v1/admin/payment-methods"),
        fetch("/api/v1/admin/message-template"),
        fetch("/api/v1/admin/orders"),
      ]);
      if (pmRes.status === 401 || tplRes.status === 401 || ordRes.status === 401) {
        router.push("/admin/login");
        return;
      }
      const pmData = await pmRes.json();
      const tplData = await tplRes.json();
      const ordData = ordRes.ok ? await ordRes.json() : { items: [] };
      if (!pmRes.ok) throw new Error(pmData?.error?.message ?? "Failed to load payment methods.");
      if (!tplRes.ok) throw new Error(tplData?.error?.message ?? "Failed to load message template.");

      setMethods(pmData.items ?? []);
      const loadedOrders: OrderPreviewTarget[] = ordData.items ?? [];
      setOrders(loadedOrders);
      setSelectedOrderId((prev) => {
        if (prev && loadedOrders.some((o) => o.id === prev)) return prev;
        const pendingFirst = loadedOrders.find(
          (o) => o.status === "PENDING" || o.status === "PENDING_VERIFICATION" || o.status === "CONFIRMED"
        );
        return pendingFirst?.id ?? loadedOrders[0]?.id ?? "";
      });
      if (Array.isArray(tplData.blocks) && tplData.blocks.length > 0) {
        setBlocks(tplData.blocks);
        setActiveBlockId(tplData.blocks[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoadingMethods(false);
      setLoadingTemplate(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Payment Method Handlers
  const openCreateForm = () => {
    setForm(EMPTY_FORM);
    setFormOpen(true);
    setError("");
  };

  const openEditForm = (item: PaymentMethodItem) => {
    setForm({
      id: item.id,
      provider: item.provider,
      accountName: item.accountName,
      phoneNumber: item.phoneNumber,
      qrImageUrl: item.qrImageUrl ?? "",
      isActive: item.isActive,
      note: item.note ?? "",
    });
    setFormOpen(true);
    setError("");
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/admin/uploads/payment-qr", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "QR upload failed.");
      setForm((prev) => ({ ...prev, qrImageUrl: data.qrImageUrl }));
      announce("QR image uploaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "QR upload failed.");
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSaveMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMethod(true);
    setError("");
    try {
      const payload = {
        provider: form.provider,
        accountName: form.accountName,
        phoneNumber: form.phoneNumber,
        qrImageUrl: form.qrImageUrl.trim() ? form.qrImageUrl.trim() : null,
        isActive: form.isActive,
        note: form.note.trim() ? form.note.trim() : null,
      };
      const url = form.id
        ? `/api/v1/admin/payment-methods/${form.id}`
        : "/api/v1/admin/payment-methods";
      const method = form.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to save payment method.");

      setFormOpen(false);
      await loadData();
      announce(form.id ? "Payment method updated." : "Payment method created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSavingMethod(false);
    }
  };

  const handleToggleActive = async (item: PaymentMethodItem) => {
    const nextActive = !item.isActive;
    setTogglingId(item.id);
    setError("");
    // Optimistic update so Live Preview updates instantaneously
    setMethods((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, isActive: nextActive } : m))
    );
    try {
      const res = await fetch(`/api/v1/admin/payment-methods/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Failed to toggle payment method.");
      }
      announce(`${item.provider} (${item.accountName}) is now ${nextActive ? "active" : "inactive"}.`);
    } catch (err) {
      // Revert optimistic update on failure
      setMethods((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, isActive: item.isActive } : m))
      );
      setError(err instanceof Error ? err.message : "Toggle failed.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteMethod = async (item: PaymentMethodItem) => {
    if (deletingId === item.id) return;
    setDeletingId(item.id);
    setError("");
    setAnnouncement("");
    try {
      const res = await fetch(`/api/v1/admin/payment-methods/${item.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (res.status === 404) {
        setMethods((prev) => prev.filter((m) => m.id !== item.id));
        if (formOpen && form.id === item.id) {
          setFormOpen(false);
          setForm(EMPTY_FORM);
        }
        announce(`${item.provider} was already removed.`);
        return;
      }
      if (!res.ok) throw new Error(data?.error?.message ?? "Delete failed.");
      setMethods((prev) => prev.filter((m) => m.id !== item.id));
      if (formOpen && form.id === item.id) {
        setFormOpen(false);
        setForm(EMPTY_FORM);
      }
      announce(`${item.provider} deleted.`);
    } catch (err) {
      setAnnouncement("");
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  };

  // Message Builder Handlers
  const insertTagIntoBlock = (tag: string, targetBlockId?: string) => {
    const idToUse = targetBlockId ?? activeBlockId ?? blocks[0]?.id;
    if (!idToUse) return;
    const el = textareaRefs.current[idToUse];
    setBlocks((prev) =>
      prev.map((blk) => {
        if (blk.id !== idToUse) return blk;
        if (el && typeof el.selectionStart === "number") {
          const start = el.selectionStart;
          const end = el.selectionEnd ?? start;
          const nextContent =
            blk.content.slice(0, start) + tag + blk.content.slice(end);
          requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + tag.length, start + tag.length);
          });
          return { ...blk, content: nextContent };
        }
        return { ...blk, content: blk.content ? `${blk.content} ${tag}` : tag };
      })
    );
    announce(`Inserted ${tag}`);
  };

  const addBlock = (type: TemplateBlockType) => {
    const newId = `blk-${Date.now()}`;
    const defaultText: Record<TemplateBlockType, string> = {
      heading: "✨ Order Update ({{order_id}})",
      paragraph: "မင်္ဂလာပါ {{customer_name}} — ",
      payment_box: "💳 {{payment_method}} · {{kpay_name}} ({{kpay_number}}) · {{total_amount}}",
      divider: "────────────────────",
      footer_note: "📦 ပို့ဆောင်မည့်လိပ်စာ: {{delivery_address}}",
    };
    const nextBlock: MessageTemplateBlock = {
      id: newId,
      type,
      label: BLOCK_TYPE_LABELS[type],
      content: defaultText[type],
      enabled: true,
    };
    setBlocks((prev) => [...prev, nextBlock]);
    setActiveBlockId(newId);
    announce(`Added ${BLOCK_TYPE_LABELS[type]} block.`);
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      if (!moved) return prev;
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleBlockDrop = (targetId: string, e: React.DragEvent) => {
    e.preventDefault();
    const tag = e.dataTransfer.getData("application/x-template-tag");
    if (tag) {
      insertTagIntoBlock(tag, targetId);
      return;
    }
    if (draggedBlockId && draggedBlockId !== targetId) {
      setBlocks((prev) => {
        const fromIdx = prev.findIndex((b) => b.id === draggedBlockId);
        const toIdx = prev.findIndex((b) => b.id === targetId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIdx, 1);
        if (!moved) return prev;
        next.splice(toIdx, 0, moved);
        return next;
      });
    }
    setDraggedBlockId(null);
  };

  const handleSaveTemplate = async () => {
    const staticOrders = findStaticOrderReferences(blocks);
    if (staticOrders.length > 0) {
      setError(
        `Template cannot contain hardcoded order codes (${staticOrders.join(", ")}). Use {{order_id}}, {{customer_name}}, and {{total_amount}} instead.`
      );
      return;
    }
    setSavingTemplate(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/message-template", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blocks }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to save template.");
      setBlocks(data.blocks);
      announce("Confirmation message template saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save template.");
    } finally {
      setSavingTemplate(false);
    }
  };

  const activeMethods = useMemo(() => methods.filter((m) => m.isActive), [methods]);
  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );
  const primaryKpay = useMemo(() => {
    if (selectedOrder) {
      return (
        activeMethods.find((m) => m.provider.toUpperCase() === selectedOrder.paymentMethod.toUpperCase()) ??
        activeMethods.find((m) => m.provider.toUpperCase().includes("KBZ")) ??
        activeMethods[0]
      );
    }
    return activeMethods.find((m) => m.provider.includes("KBZ")) ?? activeMethods[0];
  }, [activeMethods, selectedOrder]);

  const livePreviewMessage = useMemo(
    () =>
      renderConfirmationMessage(blocks, {
        orderId: selectedOrder?.orderCode ?? "SHP-2026-482910",
        customerName: selectedOrder?.customerName ?? "Su Su",
        totalAmount: selectedOrder ? formatMmk(selectedOrder.totalMmk) : "48,500 Ks",
        kpayName: primaryKpay?.accountName ?? "Kalyar Studio Official",
        kpayNumber: primaryKpay?.phoneNumber ?? "09791234567",
        paymentMethod: selectedOrder?.paymentMethod ?? primaryKpay?.provider ?? "KBZPAY",
        deliveryAddress: selectedOrder
          ? `${selectedOrder.township}, ${selectedOrder.region}`
          : "Sanchaung, Yangon",
      }),
    [blocks, primaryKpay, selectedOrder]
  );

  const copyPreviewMessage = async () => {
    try {
      await navigator.clipboard.writeText(livePreviewMessage);
      announce("Sample confirmation message copied to clipboard.");
    } catch {
      setError("Could not copy to clipboard.");
    }
  };

  const sendPaymentAccountToClient = async (methodItem: PaymentMethodItem) => {
    if (!selectedOrder) {
      const msg = "Select a target client order first.";
      setError(msg);
      setDispatchToast({ type: "error", message: msg });
      return;
    }

    const endpoint = `/api/v1/admin/orders/${selectedOrder.id}/payment-options/send`;
    const payload = {
      orderId: selectedOrder.id,
      paymentMethodId: methodItem.id,
      method: methodItem.provider,
      accountName: methodItem.accountName,
      accountNumber: methodItem.phoneNumber,
      note: methodItem.note ?? null,
      qrType: methodItem.qrImageUrl ? ("CUSTOM" as const) : ("DEMO" as const),
      qrImageUrl: methodItem.qrImageUrl ?? null,
      ...(editingCustomMsg && customMsgText.trim()
        ? { customMessage: customMsgText.trim() }
        : {}),
    };

    setSendingToClient(true);
    setSendingMethodId(methodItem.id);
    setError("");
    setDispatchToast(null);
    console.info("[Send to Client] POST", endpoint, payload);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      console.info("[Send to Client] Response", { status: res.status, ok: res.ok, data });

      if (!res.ok) {
        const message =
          data?.error?.message ?? `Request failed with status ${res.status}`;
        console.error("[Send to Client] Failed", { status: res.status, data });
        throw new Error(message);
      }

      if (data?.order?.status) {
        setOrders((prev) =>
          prev.map((o) => (o.id === selectedOrder.id ? { ...o, status: data.order.status } : o))
        );
      }

      const successMsg = `${methodItem.provider} payment details sent to ${selectedOrder.customerName} (${selectedOrder.orderCode}). Status: ${data?.status ?? "PAYMENT_SENT"}.`;
      announce(successMsg);
      setDispatchToast({ type: "success", message: successMsg });
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : "Failed to send payment account to client.";
      console.error("[Send to Client] Exception", err);
      setError(errMsg);
      setDispatchToast({ type: "error", message: errMsg });
    } finally {
      setSendingToClient(false);
      setSendingMethodId(null);
    }
  };

  const sendPreviewToClient = async () => {
    if (!selectedOrder) {
      setError("Select a client order first to send the confirmation message.");
      return;
    }
    const staticOrders = findStaticOrderReferences(blocks);
    if (staticOrders.length > 0) {
      setError(
        `Template cannot contain hardcoded order codes (${staticOrders.join(", ")}). Use {{order_id}}, {{customer_name}}, and {{total_amount}} instead.`
      );
      return;
    }
    setSendingToClient(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/orders/${selectedOrder.id}/send-confirmation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blocks,
          ...(editingCustomMsg && customMsgText.trim()
            ? { customMessage: customMsgText.trim() }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to send confirmation to client.");

      if (data.order?.status) {
        setOrders((prev) =>
          prev.map((o) => (o.id === selectedOrder.id ? { ...o, status: data.order.status } : o))
        );
      }

      announce(
        `Confirmation message sent to ${selectedOrder.customerName} (${selectedOrder.orderCode}). Client can now view it & upload payment screenshot.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message to client.");
    } finally {
      setSendingToClient(false);
    }
  };

  return (
    <AdminShell
      title="Payment Settings & Message Studio"
      subtitle="Manage active KPay/WavePay accounts with live checkout preview and build confirmation message templates."
    >
      {/* Screen-reader live region */}
      <div aria-live="polite" className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
        {announcement}
      </div>

      {announcement && (
        <div
          role="status"
          style={{
            marginBottom: "16px",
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
          <span>{announcement}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setAnnouncement("")}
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

      {error && (
        <p role="alert" style={{ color: "#f87171", fontSize: "13px", marginBottom: "16px", fontWeight: 600 }}>
          {error}
        </p>
      )}

      {/* Accessible Tab Bar */}
      <div
        role="tablist"
        aria-label="Payment and Message Builder sections"
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid var(--admin-border)",
          paddingBottom: "12px",
          marginBottom: "22px",
          flexWrap: "wrap",
        }}
      >
        <button
          id="tab-payments"
          role="tab"
          type="button"
          aria-selected={activeTab === "payments"}
          aria-controls="panel-payments"
          onClick={() => setActiveTab("payments")}
          style={{
            minHeight: "44px",
            padding: "10px 18px",
            borderRadius: "6px",
            border: "1px solid var(--admin-border)",
            backgroundColor: activeTab === "payments" ? "var(--admin-accent)" : "var(--admin-surface)",
            color: activeTab === "payments" ? "#ffffff" : "var(--admin-text)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          1. Payment Settings Manager ({activeMethods.length} Active)
        </button>
        <button
          id="tab-builder"
          role="tab"
          type="button"
          aria-selected={activeTab === "builder"}
          aria-controls="panel-builder"
          onClick={() => setActiveTab("builder")}
          style={{
            minHeight: "44px",
            padding: "10px 18px",
            borderRadius: "6px",
            border: "1px solid var(--admin-border)",
            backgroundColor: activeTab === "builder" ? "var(--admin-accent)" : "var(--admin-surface)",
            color: activeTab === "builder" ? "#ffffff" : "var(--admin-text)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          2. Confirmation Message Builder
        </button>
      </div>

      {/* TAB 1: PAYMENT SETTINGS MANAGER */}
      {activeTab === "payments" && (
        <section
          id="panel-payments"
          role="tabpanel"
          aria-labelledby="tab-payments"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: "20px",
            alignItems: "start",
          }}
        >
          {/* Left: Card-Based Payment Method Blocks */}
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <h2 style={{ fontSize: "16px", fontWeight: 700 }}>Payment Account Blocks</h2>
              <button
                type="button"
                onClick={openCreateForm}
                style={{
                  minHeight: "44px",
                  padding: "8px 16px",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: "var(--admin-accent)",
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                + Add Payment Account
              </button>
            </div>

            {formOpen && (
              <form
                onSubmit={handleSaveMethod}
                style={{
                  backgroundColor: "var(--admin-surface)",
                  border: "1px solid var(--admin-accent)",
                  borderRadius: "8px",
                  padding: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <h3 style={{ fontSize: "14px", fontWeight: 700 }}>
                  {form.id ? "Edit Payment Account" : "New Payment Account"}
                </h3>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 600 }}>
                    Provider
                    <select
                      value={form.provider}
                      onChange={(e) => setForm((p) => ({ ...p, provider: e.target.value }))}
                      style={{
                        minHeight: "42px",
                        padding: "8px 10px",
                        borderRadius: "4px",
                        border: "1px solid var(--admin-border)",
                        backgroundColor: "var(--admin-bg)",
                        color: "var(--admin-text)",
                      }}
                    >
                      <option value="KBZPAY">KBZPay</option>
                      <option value="WAVEPAY">WavePay</option>
                      <option value="CB_PAY">CB Pay</option>
                      <option value="AYA_PAY">AYA Pay</option>
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 600 }}>
                    Phone Number
                    <input
                      type="text"
                      required
                      placeholder="09791234567"
                      value={form.phoneNumber}
                      onChange={(e) => setForm((p) => ({ ...p, phoneNumber: e.target.value }))}
                      style={{
                        minHeight: "42px",
                        padding: "8px 10px",
                        borderRadius: "4px",
                        border: "1px solid var(--admin-border)",
                        backgroundColor: "var(--admin-bg)",
                        color: "var(--admin-text)",
                      }}
                    />
                  </label>
                </div>

                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 600 }}>
                  Account Holder Name
                  <input
                    type="text"
                    required
                    placeholder="Kalyar Studio Official"
                    value={form.accountName}
                    onChange={(e) => setForm((p) => ({ ...p, accountName: e.target.value }))}
                    style={{
                      minHeight: "42px",
                      padding: "8px 10px",
                      borderRadius: "4px",
                      border: "1px solid var(--admin-border)",
                      backgroundColor: "var(--admin-bg)",
                      color: "var(--admin-text)",
                    }}
                  />
                </label>

                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "12px", fontWeight: 600 }}>
                    QR Code Image URL or Upload
                    <input
                      type="text"
                      placeholder="/uploads/payment-qr/..."
                      value={form.qrImageUrl}
                      onChange={(e) => setForm((p) => ({ ...p, qrImageUrl: e.target.value }))}
                      style={{
                        width: "100%",
                        marginTop: "4px",
                        minHeight: "42px",
                        padding: "8px 10px",
                        borderRadius: "4px",
                        border: "1px solid var(--admin-border)",
                        backgroundColor: "var(--admin-bg)",
                        color: "var(--admin-text)",
                      }}
                    />
                  </label>
                  <label style={{ fontSize: "12px", color: "var(--admin-muted)" }}>
                    {uploadingQr ? "Uploading QR..." : "Upload QR PNG/JPG/WebP:"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleQrUpload}
                      disabled={uploadingQr}
                      style={{ display: "block", marginTop: "4px" }}
                    />
                  </label>
                  <div style={{ marginTop: "6px" }}>
                    <p style={{ fontSize: "11px", color: "var(--admin-muted)", marginBottom: "6px" }}>
                      Scan QR Preview
                    </p>
                    {form.qrImageUrl.trim() ? (
                      <img
                        src={form.qrImageUrl}
                        alt="Uploaded QR preview"
                        style={{
                          width: "200px",
                          height: "200px",
                          objectFit: "contain",
                          borderRadius: "12px",
                          border: "1px solid #ddd",
                          background: "#fff",
                          padding: "12px",
                        }}
                      />
                    ) : (
                      <DemoQrMock />
                    )}
                  </div>
                </div>

                <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 600 }}>
                  Transfer Note (Optional)
                  <input
                    type="text"
                    placeholder="Please write Order Code in KPay note"
                    value={form.note}
                    onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
                    style={{
                      minHeight: "42px",
                      padding: "8px 10px",
                      borderRadius: "4px",
                      border: "1px solid var(--admin-border)",
                      backgroundColor: "var(--admin-bg)",
                      color: "var(--admin-text)",
                    }}
                  />
                </label>

                <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "4px" }}>
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    style={{
                      minHeight: "42px",
                      padding: "8px 14px",
                      borderRadius: "6px",
                      border: "1px solid var(--admin-border)",
                      backgroundColor: "transparent",
                      color: "var(--admin-text)",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingMethod}
                    style={{
                      minHeight: "42px",
                      padding: "8px 16px",
                      borderRadius: "6px",
                      border: "none",
                      backgroundColor: "var(--admin-accent)",
                      color: "#ffffff",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {savingMethod ? "Saving..." : "Save Account"}
                  </button>
                </div>
              </form>
            )}

            {loadingMethods ? (
              <p style={{ fontSize: "13px", color: "var(--admin-muted)" }}>Loading payment accounts...</p>
            ) : methods.length === 0 ? (
              <div
                style={{
                  backgroundColor: "var(--admin-surface)",
                  border: "1px dashed var(--admin-border)",
                  borderRadius: "8px",
                  padding: "24px",
                  textAlign: "center",
                  color: "var(--admin-muted)",
                  fontSize: "13px",
                }}
              >
                No payment accounts yet. Add KBZPay or WavePay to display them in Checkout.
              </div>
            ) : (
              methods.map((item) => (
                <article
                  key={item.id}
                  style={{
                    backgroundColor: "var(--admin-surface)",
                    border: `1px solid ${item.isActive ? "var(--admin-accent)" : "var(--admin-border)"}`,
                    borderRadius: "8px",
                    padding: "16px",
                    opacity: item.isActive ? 1 : 0.72,
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span
                        className="mono"
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          padding: "3px 8px",
                          borderRadius: "4px",
                          backgroundColor: "var(--admin-surface-alt)",
                          border: "1px solid var(--admin-border)",
                        }}
                      >
                        {item.provider}
                      </span>
                      <span style={{ fontWeight: 700, fontSize: "14px" }}>{item.accountName}</span>
                    </div>

                    {/* Accessible is_active Toggle Switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.isActive}
                      aria-label={`Toggle ${item.provider} ${item.accountName} active status`}
                      disabled={togglingId === item.id}
                      onClick={() => handleToggleActive(item)}
                      style={{
                        minHeight: "44px",
                        minWidth: "96px",
                        padding: "6px 12px",
                        borderRadius: "999px",
                        border: "1px solid var(--admin-border)",
                        backgroundColor: item.isActive ? "var(--admin-accent)" : "var(--admin-surface-alt)",
                        color: item.isActive ? "#ffffff" : "var(--admin-muted)",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      {item.isActive ? "ACTIVE" : "OFF"}
                    </button>
                  </div>

                  <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
                    {item.qrImageUrl ? (
                      <img
                        src={item.qrImageUrl}
                        alt={`${item.provider} QR code`}
                        style={{
                          width: "68px",
                          height: "68px",
                          objectFit: "cover",
                          borderRadius: "6px",
                          border: "1px solid var(--admin-border)",
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        className="mono"
                        style={{
                          width: "68px",
                          height: "68px",
                          borderRadius: "6px",
                          border: "1px dashed var(--admin-border)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "10px",
                          color: "var(--admin-muted)",
                          flexShrink: 0,
                        }}
                      >
                        NO QR
                      </div>
                    )}
                    <div style={{ fontSize: "13px", color: "var(--admin-muted)", lineHeight: 1.5 }}>
                      <p className="mono" style={{ color: "var(--admin-text)", fontWeight: 700 }}>
                        {item.phoneNumber}
                      </p>
                      {item.note && <p>{item.note}</p>}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      style={{
                        minHeight: "40px",
                        padding: "6px 12px",
                        borderRadius: "4px",
                        border: "1px solid var(--admin-border)",
                        backgroundColor: "transparent",
                        color: "var(--admin-text)",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDeleteMethod(item)}
                      style={{
                        minHeight: "40px",
                        padding: "6px 12px",
                        borderRadius: "4px",
                        border: "1px solid #ef4444",
                        backgroundColor: "transparent",
                        color: "#ef4444",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: deletingId === item.id ? "not-allowed" : "pointer",
                        opacity: deletingId === item.id ? 0.6 : 1,
                      }}
                    >
                      {deletingId === item.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Right: Live Storefront Checkout Preview */}
          <aside
            aria-label="Live storefront checkout preview"
            style={{
              backgroundColor: "var(--admin-surface)",
              border: "1px solid var(--admin-border)",
              borderRadius: "10px",
              padding: "20px",
              position: "sticky",
              top: "20px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div>
                <p className="mono" style={{ fontSize: "10px", letterSpacing: "0.1em", color: "var(--admin-accent)" }}>
                  LIVE CHECKOUT PREVIEW
                </p>
                <h3 style={{ fontSize: "16px", fontWeight: 700, marginTop: "2px" }}>
                  Customer Payment Options
                </h3>
              </div>
              <span className="mono" style={{ fontSize: "11px", color: "var(--admin-muted)" }}>
                {activeMethods.length} visible
              </span>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 600, marginBottom: "14px" }}>
              Target Client Order
              <select
                value={selectedOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                style={{
                  minHeight: "40px",
                  padding: "6px 10px",
                  borderRadius: "6px",
                  border: "1px solid var(--admin-border)",
                  backgroundColor: "var(--admin-bg)",
                  color: "var(--admin-text)",
                  fontSize: "12px",
                }}
              >
                {orders.length === 0 ? (
                  <option value="">No orders available</option>
                ) : (
                  orders.map((ord) => (
                    <option key={ord.id} value={ord.id}>
                      {ord.orderCode} — {ord.customerName} ({ord.customerPhone}) [{ord.status}]
                    </option>
                  ))
                )}
              </select>
            </label>

            {activeMethods.length === 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "12px 0" }}>
                <p style={{ fontSize: "13px", color: "var(--admin-muted)" }}>
                  No active manual payment accounts. Toggle an account ON to show it to customers.
                </p>
                <div>
                  <p style={{ fontSize: "11px", color: "var(--admin-muted)", marginBottom: "6px" }}>
                    Scan QR Preview
                  </p>
                  <DemoQrMock />
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {activeMethods.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      border: "1px solid var(--admin-border)",
                      borderRadius: "8px",
                      padding: "14px",
                      backgroundColor: "var(--admin-bg)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                      <div>
                        <p className="mono" style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-accent)" }}>
                          {m.provider}
                        </p>
                        <p style={{ fontSize: "14px", fontWeight: 700, marginTop: "2px" }}>
                          {m.accountName}
                        </p>
                        <p className="mono" style={{ fontSize: "13px", marginTop: "2px" }}>
                          {m.phoneNumber}
                        </p>
                        {m.note && (
                          <p style={{ fontSize: "12px", color: "var(--admin-muted)", marginTop: "4px" }}>
                            {m.note}
                          </p>
                        )}
                      </div>
                      {m.qrImageUrl ? (
                        <img
                          src={m.qrImageUrl}
                          alt={`${m.provider} customer preview QR`}
                          style={{
                            width: "76px",
                            height: "76px",
                            objectFit: "cover",
                            borderRadius: "6px",
                            border: "1px solid var(--admin-border)",
                          }}
                        />
                      ) : (
                        <DemoQrMock />
                      )}
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        aria-label={`Edit message for ${m.provider}`}
                        onClick={() => {
                          if (!editingCustomMsg) {
                            setCustomMsgText(
                              renderConfirmationMessage(blocks, {
                                orderId: selectedOrder?.orderCode ?? "SHP-2026-482910",
                                customerName: selectedOrder?.customerName ?? "Su Su",
                                totalAmount: selectedOrder
                                  ? formatMmk(selectedOrder.totalMmk)
                                  : "48,500 Ks",
                                kpayName: m.accountName,
                                kpayNumber: m.phoneNumber,
                                paymentMethod: m.provider,
                                deliveryAddress: selectedOrder
                                  ? `${selectedOrder.township}, ${selectedOrder.region}`
                                  : "Sanchaung, Yangon",
                              })
                            );
                            setEditingCustomMsg(true);
                          } else {
                            setEditingCustomMsg(false);
                            setCustomMsgText("");
                          }
                        }}
                        style={{
                          minHeight: "38px",
                          padding: "6px 12px",
                          borderRadius: "6px",
                          border: "1px solid var(--admin-border)",
                          backgroundColor: "transparent",
                          color: "var(--admin-text)",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {editingCustomMsg ? "Cancel Edit" : "Edit"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Send ${m.provider} payment details to client`}
                        onClick={() => sendPaymentAccountToClient(m)}
                        disabled={sendingToClient || !selectedOrder}
                        style={{
                          flex: 1,
                          minHeight: "38px",
                          padding: "6px 14px",
                          borderRadius: "6px",
                          border: "1px solid var(--admin-accent)",
                          backgroundColor: "var(--admin-accent)",
                          color: "#ffffff",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: sendingToClient || !selectedOrder ? "not-allowed" : "pointer",
                          opacity: sendingToClient || !selectedOrder ? 0.6 : 1,
                        }}
                      >
                        {sendingMethodId === m.id ? "Sending..." : "Send to Client"}
                      </button>
                    </div>
                    {editingCustomMsg && (
                      <textarea
                        rows={5}
                        aria-label="Custom notification message"
                        value={customMsgText}
                        onChange={(e) => setCustomMsgText(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "10px",
                          borderRadius: "6px",
                          border: "1px solid var(--admin-accent)",
                          backgroundColor: "var(--admin-surface)",
                          color: "var(--admin-text)",
                          fontSize: "12px",
                          lineHeight: 1.5,
                          resize: "vertical",
                        }}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </aside>
        </section>
      )}

      {/* TAB 2: ELEMENTOR / DRAFT EDITOR STYLE MESSAGE BUILDER */}
      {activeTab === "builder" && (
        <section
          id="panel-builder"
          role="tabpanel"
          aria-labelledby="tab-builder"
          style={{ display: "flex", flexDirection: "column", gap: "18px" }}
        >
          {/* Top Palette: Dynamic Tags (Drag-and-drop + Click-to-insert) */}
          <div
            style={{
              backgroundColor: "var(--admin-surface)",
              border: "1px solid var(--admin-border)",
              borderRadius: "8px",
              padding: "16px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "10px" }}>
              <div>
                <h2 style={{ fontSize: "14px", fontWeight: 700 }}>
                  Dynamic Tags (Drag onto a block or click to insert)
                </h2>
                <p style={{ fontSize: "12px", color: "var(--admin-muted)" }}>
                  Focus any block editor below, then click or drag a tag chip to insert it.
                </p>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => setBlocks(DEFAULT_CONFIRMATION_BLOCKS)}
                  style={{
                    minHeight: "40px",
                    padding: "6px 12px",
                    borderRadius: "6px",
                    border: "1px solid var(--admin-border)",
                    backgroundColor: "transparent",
                    color: "var(--admin-text)",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Reset Default
                </button>
                <button
                  type="button"
                  onClick={handleSaveTemplate}
                  disabled={savingTemplate || loadingTemplate}
                  style={{
                    minHeight: "40px",
                    padding: "6px 16px",
                    borderRadius: "6px",
                    border: "none",
                    backgroundColor: "var(--admin-accent)",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {savingTemplate ? "Saving..." : "Save Template"}
                </button>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {DYNAMIC_TEMPLATE_TAGS.map((item) => (
                <button
                  key={item.tag}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("application/x-template-tag", item.tag);
                  }}
                  onClick={() => insertTagIntoBlock(item.tag)}
                  title={`Insert ${item.label} (${item.sample})`}
                  style={{
                    minHeight: "36px",
                    padding: "6px 12px",
                    borderRadius: "999px",
                    border: "1px solid var(--admin-accent)",
                    backgroundColor: "var(--admin-surface-alt)",
                    color: "var(--admin-text)",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "grab",
                  }}
                >
                  <span className="mono">{item.tag}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Main Studio Split: Block Canvas + Live Preview */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: "20px",
              alignItems: "start",
            }}
          >
            {/* Block Editor Canvas */}
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-muted)", marginRight: "4px" }}>
                  Add Block:
                </span>
                {(["heading", "paragraph", "payment_box", "divider", "footer_note"] as TemplateBlockType[]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => addBlock(t)}
                      style={{
                        minHeight: "36px",
                        padding: "4px 10px",
                        borderRadius: "4px",
                        border: "1px solid var(--admin-border)",
                        backgroundColor: "var(--admin-surface)",
                        color: "var(--admin-text)",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      + {BLOCK_TYPE_LABELS[t]}
                    </button>
                  )
                )}
              </div>

              {blocks.map((blk, idx) => {
                const isSelected = activeBlockId === blk.id;
                return (
                  <div
                    key={blk.id}
                    draggable
                    onDragStart={() => setDraggedBlockId(blk.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleBlockDrop(blk.id, e)}
                    style={{
                      backgroundColor: "var(--admin-surface)",
                      border: `1px solid ${isSelected ? "var(--admin-accent)" : "var(--admin-border)"}`,
                      borderRadius: "8px",
                      padding: "14px",
                      opacity: blk.enabled ? 1 : 0.6,
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span
                          className="mono"
                          style={{
                            fontSize: "10px",
                            padding: "2px 6px",
                            borderRadius: "4px",
                            backgroundColor: "var(--admin-surface-alt)",
                            border: "1px solid var(--admin-border)",
                            fontWeight: 700,
                          }}
                        >
                          {BLOCK_TYPE_LABELS[blk.type]}
                        </span>
                        <span style={{ fontSize: "13px", fontWeight: 700 }}>{blk.label}</span>
                      </div>

                      <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                        <button
                          type="button"
                          aria-label={`Move ${blk.label} up`}
                          disabled={idx === 0}
                          onClick={() => moveBlock(idx, -1)}
                          style={{
                            minHeight: "34px",
                            minWidth: "34px",
                            borderRadius: "4px",
                            border: "1px solid var(--admin-border)",
                            backgroundColor: "transparent",
                            color: "var(--admin-text)",
                            cursor: idx === 0 ? "not-allowed" : "pointer",
                          }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${blk.label} down`}
                          disabled={idx === blocks.length - 1}
                          onClick={() => moveBlock(idx, 1)}
                          style={{
                            minHeight: "34px",
                            minWidth: "34px",
                            borderRadius: "4px",
                            border: "1px solid var(--admin-border)",
                            backgroundColor: "transparent",
                            color: "var(--admin-text)",
                            cursor: idx === blocks.length - 1 ? "not-allowed" : "pointer",
                          }}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={blk.enabled}
                          aria-label={`Toggle ${blk.label} visibility`}
                          onClick={() =>
                            setBlocks((prev) =>
                              prev.map((b) => (b.id === blk.id ? { ...b, enabled: !b.enabled } : b))
                            )
                          }
                          style={{
                            minHeight: "34px",
                            padding: "4px 10px",
                            borderRadius: "4px",
                            border: "1px solid var(--admin-border)",
                            backgroundColor: blk.enabled ? "var(--admin-accent)" : "transparent",
                            color: blk.enabled ? "#ffffff" : "var(--admin-muted)",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {blk.enabled ? "ON" : "OFF"}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${blk.label}`}
                          onClick={() =>
                            setBlocks((prev) => prev.filter((b) => b.id !== blk.id))
                          }
                          style={{
                            minHeight: "34px",
                            padding: "4px 8px",
                            borderRadius: "4px",
                            border: "1px solid #ef4444",
                            backgroundColor: "transparent",
                            color: "#ef4444",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    <textarea
                      ref={(el) => {
                        textareaRefs.current[blk.id] = el;
                      }}
                      aria-label={`${blk.label} content`}
                      rows={blk.type === "divider" ? 1 : 3}
                      value={blk.content}
                      onFocus={() => setActiveBlockId(blk.id)}
                      onChange={(e) =>
                        setBlocks((prev) =>
                          prev.map((b) =>
                            b.id === blk.id ? { ...b, content: e.target.value } : b
                          )
                        )
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: "6px",
                        border: "1px solid var(--admin-border)",
                        backgroundColor: "var(--admin-bg)",
                        color: "var(--admin-text)",
                        fontSize: "13px",
                        lineHeight: 1.5,
                        resize: "vertical",
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Live Message Preview */}
            <aside
              aria-label="Live confirmation message preview"
              style={{
                backgroundColor: "var(--admin-surface)",
                border: "1px solid var(--admin-border)",
                borderRadius: "10px",
                padding: "20px",
                position: "sticky",
                top: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <div>
                  <p className="mono" style={{ fontSize: "10px", letterSpacing: "0.1em", color: "var(--admin-accent)" }}>
                    LIVE MESSAGE PREVIEW
                  </p>
                  <h3 style={{ fontSize: "16px", fontWeight: 700, marginTop: "2px" }}>
                    Customer Chat Bubble
                  </h3>
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={copyPreviewMessage}
                    style={{
                      minHeight: "40px",
                      padding: "6px 14px",
                      borderRadius: "6px",
                      border: "1px solid var(--admin-border)",
                      backgroundColor: "transparent",
                      color: "var(--admin-text)",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Copy Preview
                  </button>
                  <button
                    type="button"
                    onClick={sendPreviewToClient}
                    disabled={sendingToClient || !selectedOrder}
                    style={{
                      minHeight: "40px",
                      padding: "6px 14px",
                      borderRadius: "6px",
                      border: "1px solid var(--admin-accent)",
                      backgroundColor: "var(--admin-accent)",
                      color: "#ffffff",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: sendingToClient || !selectedOrder ? "not-allowed" : "pointer",
                      opacity: sendingToClient || !selectedOrder ? 0.6 : 1,
                    }}
                  >
                    {sendingToClient ? "Sending..." : "Send to Client"}
                  </button>
                </div>
              </div>

              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 600 }}>
                Target Client Order
                <select
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  style={{
                    minHeight: "40px",
                    padding: "6px 10px",
                    borderRadius: "6px",
                    border: "1px solid var(--admin-border)",
                    backgroundColor: "var(--admin-bg)",
                    color: "var(--admin-text)",
                    fontSize: "12px",
                  }}
                >
                  {orders.length === 0 ? (
                    <option value="">Sample Preview (No orders yet)</option>
                  ) : (
                    orders.map((ord) => (
                      <option key={ord.id} value={ord.id}>
                        {ord.orderCode} — {ord.customerName} ({ord.customerPhone}) [{ord.status}]
                      </option>
                    ))
                  )}
                </select>
              </label>

              {editingCustomMsg ? (
                <textarea
                  rows={8}
                  aria-label="Edit confirmation notification message"
                  value={customMsgText}
                  onChange={(e) => setCustomMsgText(e.target.value)}
                  style={{
                    width: "100%",
                    backgroundColor: "var(--admin-bg)",
                    border: "1px solid var(--admin-accent)",
                    borderRadius: "12px",
                    padding: "14px",
                    fontSize: "13px",
                    lineHeight: 1.65,
                    color: "var(--admin-text)",
                    resize: "vertical",
                  }}
                />
              ) : (
                <div
                  style={{
                    backgroundColor: "var(--admin-bg)",
                    border: "1px solid var(--admin-border)",
                    borderRadius: "12px",
                    padding: "16px",
                    whiteSpace: "pre-wrap",
                    fontSize: "13px",
                    lineHeight: 1.65,
                    color: "var(--admin-text)",
                  }}
                >
                  {livePreviewMessage || "Enable at least one block to preview the message."}
                </div>
              )}
            </aside>
          </div>
        </section>
      )}

      {dispatchToast && (
        <div
          role={dispatchToast.type === "error" ? "alert" : "status"}
          aria-live={dispatchToast.type === "error" ? "assertive" : "polite"}
          style={{
            position: "fixed",
            bottom: "20px",
            right: "20px",
            zIndex: 80,
            maxWidth: "380px",
            padding: "12px 16px",
            borderRadius: "8px",
            border: `1px solid ${dispatchToast.type === "error" ? "#ef4444" : "var(--admin-accent)"}`,
            backgroundColor: dispatchToast.type === "error" ? "#fef2f2" : "#ecfdf5",
            color: dispatchToast.type === "error" ? "#991b1b" : "#065f46",
            boxShadow: "0 12px 28px rgba(0, 0, 0, 0.14)",
            fontSize: "13px",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <span>{dispatchToast.message}</span>
          <button
            type="button"
            aria-label="Dismiss toast"
            onClick={() => setDispatchToast(null)}
            style={{
              minWidth: "28px",
              minHeight: "28px",
              border: "none",
              background: "transparent",
              color: "inherit",
              fontSize: "16px",
              fontWeight: 700,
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
    </AdminShell>
  );
}
