"use client";

import { useState } from "react";

export interface ClientPaymentAccount {
  id: string;
  provider: string;
  accountName: string;
  phoneNumber: string;
  qrImageUrl: string | null;
  note: string | null;
}

interface Props {
  accounts: ClientPaymentAccount[];
  compact?: boolean;
}

export function PaymentAccountCards({ accounts, compact = false }: Props) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (accounts.length === 0) return null;

  const handleCopy = async (id: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2500);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: compact ? "1fr" : "repeat(auto-fit, minmax(230px, 1fr))",
        gap: compact ? "8px" : "12px",
      }}
    >
      {accounts.map((pm) => (
        <div
          key={pm.id}
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-sm)",
            padding: compact ? "10px" : "14px",
            display: "flex",
            flexDirection: "column",
            gap: compact ? "6px" : "10px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
            <span className="badge badge-success" style={compact ? { fontSize: "10px" } : undefined}>
              {pm.provider}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleCopy(pm.id, pm.phoneNumber)}
              style={{
                minHeight: compact ? "28px" : "34px",
                padding: compact ? "2px 8px" : "4px 10px",
                fontSize: compact ? "11px" : "12px",
              }}
            >
              {copiedId === pm.id ? "Copied!" : "Copy Number"}
            </button>
          </div>

          <div>
            <p style={{ fontSize: compact ? "12px" : "14px", fontWeight: 700 }}>{pm.accountName}</p>
            <p className="mono" style={{ fontSize: compact ? "13px" : "15px", fontWeight: 700, marginTop: "2px" }}>
              {pm.phoneNumber}
            </p>
          </div>

          {pm.qrImageUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={pm.qrImageUrl}
              alt={`${pm.provider} QR Code`}
              style={{
                width: compact ? "84px" : "124px",
                height: compact ? "84px" : "124px",
                objectFit: "cover",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-default)",
                backgroundColor: "var(--bg-subtle)",
              }}
            />
          )}

          {pm.note && (
            <p style={{ fontSize: compact ? "11px" : "12px", color: "var(--text-secondary)", lineHeight: 1.45 }}>
              Note: {pm.note}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
