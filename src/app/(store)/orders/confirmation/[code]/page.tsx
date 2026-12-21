import Link from "next/link";
import { formatOrderStatusLabel } from "@/lib/format";

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { code } = await params;
  const { status = "PENDING_VERIFICATION" } = await searchParams;

  return (
    <main className="container" style={{ paddingTop: "48px", paddingBottom: "72px", maxWidth: "600px" }}>
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-md)",
          padding: "32px 24px",
          textAlign: "center",
        }}
      >
        <span className="badge badge-success" style={{ marginBottom: "14px" }}>
          Order Received
        </span>
        <h1 style={{ fontSize: "24px", fontWeight: 800, marginBottom: "8px" }}>Thank you for your order</h1>
        <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginBottom: "20px" }}>
          Save your order code below to check your verification and shipping status anytime.
        </p>

        <div
          style={{
            backgroundColor: "var(--bg-subtle)",
            padding: "16px",
            borderRadius: "var(--radius-sm)",
            marginBottom: "24px",
          }}
        >
          <p style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Order Code</p>
          <p className="mono" style={{ fontSize: "22px", fontWeight: 700, margin: "4px 0" }}>
            {decodeURIComponent(code)}
          </p>
          <p style={{ fontSize: "13px" }}>
            Status: <strong>{formatOrderStatusLabel(status)}</strong>
          </p>
        </div>

        <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
          <Link href="/orders/track" className="btn btn-primary">
            Track Order
          </Link>
          <Link href="/shop" className="btn btn-secondary">
            Continue Shopping
          </Link>
        </div>
      </div>
    </main>
  );
}
