"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { useCustomerAuth } from "@/components/CustomerAuthProvider";
import { formatMmk } from "@/lib/format";

const DELIVERY_FEES: Record<"YANGON" | "MANDALAY" | "OTHER", number> = {
  YANGON: 2500,
  MANDALAY: 3500,
  OTHER: 4500,
};

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotalMmk, clearCart } = useCart();
  const { customer } = useCustomerAuth();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  useEffect(() => {
    if (customer) {
      setCustomerName((prev) => prev || customer.name);
      setCustomerPhone((prev) => prev || customer.phone || "");
    }
  }, [customer]);
  const [region, setRegion] = useState<"YANGON" | "MANDALAY" | "OTHER">("YANGON");
  const [township, setTownship] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "KBZPAY" | "WAVEPAY">("COD");
  const [paymentRef, setPaymentRef] = useState("");
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);
  const deliveryFee = DELIVERY_FEES[region];
  const totalMmk = subtotalMmk + deliveryFee;

  if (items.length === 0) {
    return (
      <main className="container" style={{ paddingTop: "48px", paddingBottom: "72px", textAlign: "center" }}>
        <h1 style={{ fontSize: "24px", fontWeight: 800, marginBottom: "10px" }}>Your cart is empty</h1>
        <p style={{ color: "var(--text-secondary)", marginBottom: "20px", fontSize: "14px" }}>
          Add an item to your cart before proceeding to checkout.
        </p>
        <Link href="/shop" className="btn btn-primary">
          Browse Shop
        </Link>
      </main>
    );
  }

  const handleFileChange = (file: File | null) => {
    setErrors((prev) => ({ ...prev, slip: "" }));
    if (!file) {
      setSlipFile(null);
      return;
    }
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has(file.type) || file.size > 5 * 1024 * 1024) {
      setSlipFile(null);
      setErrors((prev) => ({
        ...prev,
        slip: "Upload a JPG, PNG, or WebP image under 5 MB.",
      }));
      return;
    }
    setSlipFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    const nextErrors: Record<string, string> = {};

    if (customerName.trim().length < 2) nextErrors.customerName = "Enter your full name.";
    if (!/^09\d{7,9}$/.test(customerPhone.trim())) {
      nextErrors.customerPhone = "Enter a valid Myanmar phone (e.g., 09791234567).";
    }
    if (township.trim().length < 2) nextErrors.township = "Enter your township.";
    if (streetAddress.trim().length < 5) nextErrors.streetAddress = "Enter your street address.";
    if (paymentMethod !== "COD" && !slipFile && !paymentRef.trim()) {
      nextErrors.slip = "Upload your payment receipt or enter the transaction ID.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      let slipObjectKey: string | undefined;
      if (paymentMethod !== "COD" && slipFile) {
        const fd = new FormData();
        fd.append("file", slipFile);
        const uploadRes = await fetch("/api/v1/uploads/slip", { method: "POST", body: fd });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(uploadData?.error?.message ?? "Failed to upload payment slip.");
        }
        slipObjectKey = uploadData.objectKey;
      }

      const orderRes = await fetch("/api/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          region,
          township: township.trim(),
          streetAddress: streetAddress.trim(),
          paymentMethod,
          paymentRef: paymentRef.trim() || undefined,
          slipObjectKey,
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData?.error?.message ?? "Unable to place order.");
      }

      clearCart();
      router.push(
        `/orders/confirmation/${encodeURIComponent(orderData.order.orderCode)}?status=${encodeURIComponent(orderData.order.status)}`
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container" style={{ paddingTop: "24px", paddingBottom: "72px" }}>
      <Link href="/shop" style={{ fontSize: "13px", color: "var(--text-secondary)", display: "inline-block", marginBottom: "14px" }}>
        ← Continue Shopping
      </Link>
      <h1 style={{ fontSize: "24px", fontWeight: 800, marginBottom: "24px" }}>Myanmar Guest Checkout</h1>

      <div className="checkout-layout">
        <form
          onSubmit={handleSubmit}
          noValidate
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-md)",
            padding: "24px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          {submitError && (
            <div
              role="alert"
              style={{
                padding: "12px",
                borderRadius: "var(--radius-sm)",
                backgroundColor: "#fef2f2",
                border: "1px solid #fca5a5",
                color: "var(--status-danger)",
                fontSize: "13px",
              }}
            >
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="c-name" className="field-label">
              Full Name
            </label>
            <input
              id="c-name"
              className="field-input"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              aria-invalid={Boolean(errors.customerName)}
              placeholder="e.g., Kyaw Zin"
            />
            {errors.customerName && <p className="field-error">{errors.customerName}</p>}
          </div>

          <div>
            <label htmlFor="c-phone" className="field-label">
              Phone Number (Myanmar)
            </label>
            <input
              id="c-phone"
              className="field-input"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              aria-invalid={Boolean(errors.customerPhone)}
              placeholder="09791234567"
            />
            {errors.customerPhone && <p className="field-error">{errors.customerPhone}</p>}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <div>
              <label htmlFor="c-region" className="field-label">
                Region
              </label>
              <select
                id="c-region"
                className="field-input"
                value={region}
                onChange={(e) => setRegion(e.target.value as "YANGON" | "MANDALAY" | "OTHER")}
              >
                <option value="YANGON">Yangon (2,500 Ks)</option>
                <option value="MANDALAY">Mandalay (3,500 Ks)</option>
                <option value="OTHER">Other Regions (4,500 Ks)</option>
              </select>
            </div>

            <div>
              <label htmlFor="c-township" className="field-label">
                Township
              </label>
              <input
                id="c-township"
                className="field-input"
                value={township}
                onChange={(e) => setTownship(e.target.value)}
                aria-invalid={Boolean(errors.township)}
                placeholder="Sanchaung"
              />
              {errors.township && <p className="field-error">{errors.township}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="c-address" className="field-label">
              Street Address
            </label>
            <input
              id="c-address"
              className="field-input"
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              aria-invalid={Boolean(errors.streetAddress)}
              placeholder="No. 12, Baho Road"
            />
            {errors.streetAddress && <p className="field-error">{errors.streetAddress}</p>}
          </div>

          <div>
            <label htmlFor="c-pay" className="field-label">
              Payment Method
            </label>
            <select
              id="c-pay"
              className="field-input"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as "COD" | "KBZPAY" | "WAVEPAY")}
            >
              <option value="COD">Cash on Delivery (COD)</option>
              <option value="KBZPAY">KBZPay (QR + Receipt Upload)</option>
              <option value="WAVEPAY">WavePay (QR + Receipt Upload)</option>
            </select>
          </div>

          {paymentMethod !== "COD" && (
            <div
              style={{
                backgroundColor: "var(--bg-subtle)",
                padding: "16px",
                borderRadius: "var(--radius-sm)",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <p style={{ fontSize: "13px" }}>
                <strong>Transfer to {paymentMethod}:</strong>{" "}
                <span className="mono">09-790-000-111</span> (RAWFORM Studio)
              </p>

              <div>
                <label htmlFor="c-slip" className="field-label">
                  Upload Payment Slip (JPG/PNG/WebP ≤ 5 MB)
                </label>
                <input
                  id="c-slip"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="field-input"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
                {errors.slip && <p className="field-error">{errors.slip}</p>}
              </div>

              <div>
                <label htmlFor="c-ref" className="field-label">
                  Transaction ID / Last 6 Digits (Optional if slip uploaded)
                </label>
                <input
                  id="c-ref"
                  className="field-input"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="e.g., 482910"
                />
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>
            {submitting ? "Placing Order..." : `Place Order — ${formatMmk(totalMmk)}`}
          </button>
        </form>

        <aside
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-md)",
            padding: "20px",
          }}
        >
          <h2 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "14px" }}>Order Summary</h2>
          <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
            {items.map((item) => (
              <li
                key={item.variantId}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "13px",
                  paddingBottom: "10px",
                  borderBottom: "1px solid var(--border-default)",
                }}
              >
                <span>
                  {item.productName} ({item.color}/{item.size}) × {item.quantity}
                </span>
                <span className="mono">{formatMmk(item.unitPriceMmk * item.quantity)}</span>
              </li>
            ))}
          </ul>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-secondary)" }}>Subtotal</span>
              <span className="mono">{formatMmk(subtotalMmk)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-secondary)" }}>Delivery ({region})</span>
              <span className="mono">{formatMmk(deliveryFee)}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontWeight: 700,
                fontSize: "16px",
                paddingTop: "10px",
                borderTop: "1px solid var(--border-default)",
              }}
            >
              <span>Total</span>
              <span className="mono">{formatMmk(totalMmk)}</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
