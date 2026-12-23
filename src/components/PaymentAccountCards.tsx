"use client";

import { useState } from "react";

export interface ClientPaymentAccount {
  id: string;
  provider: string;
  accountName: string;
  phoneNumber: string;
  qrImageUrl: string | null;
  qrType?: "DEMO" | "CUSTOM" | string;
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

          {pm.qrImageUrl ? (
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
          ) : (
            <div
              className="qr-mock"
              style={{
                width: compact ? "116px" : "164px",
                padding: compact ? "8px" : "10px",
                border: "1px solid #ddd",
                borderRadius: "10px",
                textAlign: "center",
                background: "#fff",
              }}
            >
              <svg
                viewBox="0 0 21 21"
                width={compact ? "96" : "140"}
                height={compact ? "96" : "140"}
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
              <p style={{ margin: "6px 0 0", fontSize: compact ? "10px" : "11px", color: "#666" }}>
                DEMO QR (NO PAYMENT)
              </p>
            </div>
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
