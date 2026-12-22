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
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "KBZPAY">("COD");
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

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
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
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData?.error?.message ?? "Unable to place order.");
      }

      clearCart();
      const params = new URLSearchParams({
        status: orderData.order.status,
        paymentMethod: orderData.order.paymentMethod,
        phone: customerPhone.trim(),
      });
      router.push(`/orders/confirmation/${encodeURIComponent(orderData.order.orderCode)}?${params.toString()}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container" style={{ paddingTop: "24px", paddingBottom: "72px" }}>
      <Link
        href="/shop"
        style={{
          fontSize: "13px",
          color: "var(--text-secondary)",
          display: "inline-flex",
          alignItems: "center",
          minHeight: "40px",
          marginBottom: "8px",
        }}
      >
        ← Continue Shopping
      </Link>
      <h1 style={{ fontSize: "clamp(22px, 4vw, 28px)", fontWeight: 800, marginBottom: "20px" }}>
        Myanmar Guest Checkout
      </h1>

      <div className="checkout-layout">
        <form
          onSubmit={handleSubmit}
          noValidate
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-md)",
            padding: "20px",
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
                backgroundColor: "var(--bg-subtle)",
                border: "1px solid var(--status-danger)",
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
              aria-describedby={errors.customerName ? "c-name-err" : undefined}
              placeholder="e.g., Kyaw Zin"
            />
            {errors.customerName && (
              <p id="c-name-err" className="field-error">
                {errors.customerName}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="c-phone" className="field-label">
              Phone Number (Myanmar)
            </label>
            <input
              id="c-phone"
              type="tel"
              inputMode="tel"
              className="field-input"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              aria-invalid={Boolean(errors.customerPhone)}
              aria-describedby={errors.customerPhone ? "c-phone-err" : undefined}
              placeholder="09791234567"
            />
            {errors.customerPhone && (
              <p id="c-phone-err" className="field-error">
                {errors.customerPhone}
              </p>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px" }}>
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
                aria-describedby={errors.township ? "c-township-err" : undefined}
                placeholder="Sanchaung"
              />
              {errors.township && (
                <p id="c-township-err" className="field-error">
                  {errors.township}
                </p>
              )}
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
              aria-describedby={errors.streetAddress ? "c-address-err" : undefined}
              placeholder="No. 12, Baho Road"
            />
            {errors.streetAddress && (
              <p id="c-address-err" className="field-error">
                {errors.streetAddress}
              </p>
            )}
          </div>

          {/* Accessible Radio Card Group for Payment Method */}
          <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
            <legend className="field-label" style={{ marginBottom: "8px" }}>
              Payment Method
            </legend>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px" }}>
              {[
                {
                  value: "COD" as const,
                  title: "Cash on Delivery (COD)",
                  desc: "Pay cash upon delivery",
                },
                {
                  value: "KBZPAY" as const,
                  title: "KBZPay (KPay)",
                  desc: "Pay after stock & delivery confirmation",
                },
              ].map((option) => {
                const selected = paymentMethod === option.value;
                return (
                  <label
                    key={option.value}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "10px",
                      minHeight: "56px",
                      padding: "12px 14px",
                      borderRadius: "var(--radius-sm)",
                      border: `1.5px solid ${selected ? "var(--text-primary)" : "var(--border-default)"}`,
                      backgroundColor: selected ? "var(--bg-subtle)" : "var(--bg-surface)",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.value}
                      checked={selected}
                      onChange={() => setPaymentMethod(option.value)}
                      style={{ marginTop: "3px", accentColor: "var(--text-primary)" }}
                    />
                    <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
                        {option.title}
                      </span>
                      <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                        {option.desc}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {paymentMethod === "KBZPAY" && (
            <div
              role="note"
              style={{
                backgroundColor: "var(--bg-subtle)",
                border: "1px solid var(--border-default)",
                padding: "14px",
                borderRadius: "var(--radius-sm)",
                fontSize: "13px",
                lineHeight: 1.6,
                color: "var(--text-primary)",
              }}
            >
              ဆိုင်ဘက်မှ Stock နှင့် ပို့ဆောင်ခကို စစ်ဆေးအတည်ပြုပြီးပါက ငွေလွှဲရမည့် KPay နံပါတ်ကို ဤနေရာတွင် ပြသပေးပါမည်။
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ width: "100%", minHeight: "48px", fontSize: "15px", fontWeight: 700 }}
          >
            {submitting ? "Placing Order..." : `PLACE ORDER — ${formatMmk(totalMmk)}`}
          </button>
        </form>

        <aside
          aria-label="Order summary"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-md)",
            padding: "20px",
          }}
        >
          <h2 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "14px" }}>Order Summary</h2>
          <ul
            style={{
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              marginBottom: "16px",
              padding: 0,
            }}
          >
            {items.map((item) => (
              <li
                key={item.variantId}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "16px",
                  fontSize: "13px",
                  paddingBottom: "12px",
                  borderBottom: "1px solid var(--border-default)",
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 600, color: "var(--text-primary)", lineHeight: 1.4 }}>
                    {item.productName}
                  </p>
                  <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "3px" }}>
                    {item.color} / {item.size} &nbsp;·&nbsp; Qty {item.quantity}
                  </p>
                </div>
                <span
                  className="mono"
                  style={{
                    flexShrink: 0,
                    whiteSpace: "nowrap",
                    fontWeight: 700,
                    color: "var(--text-primary)",
                  }}
                >
                  {formatMmk(item.unitPriceMmk * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
              <span style={{ color: "var(--text-secondary)" }}>Subtotal</span>
              <span className="mono">{formatMmk(subtotalMmk)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
              <span style={{ color: "var(--text-secondary)" }}>Delivery ({region})</span>
              <span className="mono">{formatMmk(deliveryFee)}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "12px",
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
