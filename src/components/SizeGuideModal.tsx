"use client";

import { useEffect, useRef } from "react";
import type { SizeGuideData } from "@/lib/catalog-data";

export function SizeGuideModal({
  isOpen,
  onClose,
  sizeGuide,
}: {
  isOpen: boolean;
  onClose: () => void;
  sizeGuide: SizeGuideData;
}) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Unisex Oversized Size Guide"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-md)",
          maxWidth: "500px",
          width: "100%",
          padding: "24px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          <h2 style={{ fontSize: "18px", fontWeight: 700 }}>Unisex Oversized Size Guide</h2>
          <button ref={closeBtnRef} type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>

        <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "8px" }}>
          {sizeGuide.modelNote} (Measurements in {sizeGuide.unit})
        </p>

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginTop: "16px",
            fontSize: "13px",
          }}
        >
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border-default)", textAlign: "left" }}>
              <th style={{ padding: "8px" }}>Size</th>
              <th style={{ padding: "8px" }}>Chest</th>
              <th style={{ padding: "8px" }}>Length</th>
              <th style={{ padding: "8px" }}>Shoulder</th>
            </tr>
          </thead>
          <tbody>
            {sizeGuide.rows.map((row) => (
              <tr key={row.size} style={{ borderBottom: "1px solid var(--border-default)" }}>
                <td style={{ padding: "8px", fontWeight: 600 }}>{row.size}</td>
                <td className="mono" style={{ padding: "8px" }}>{row.chest}&quot;</td>
                <td className="mono" style={{ padding: "8px" }}>{row.length}&quot;</td>
                <td className="mono" style={{ padding: "8px" }}>{row.shoulder}&quot;</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
