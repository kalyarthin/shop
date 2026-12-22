import { OrderConfirmationLive } from "@/components/OrderConfirmationLive";

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ status?: string; paymentMethod?: string; phone?: string }>;
}) {
  const { code } = await params;
  const { status = "PENDING", paymentMethod = "COD", phone = "" } = await searchParams;
  const decodedCode = decodeURIComponent(code);

  const trackParams = new URLSearchParams({ code: decodedCode });
  if (phone) trackParams.set("phone", phone);

  return (
    <main className="container" style={{ paddingTop: "40px", paddingBottom: "72px", maxWidth: "600px" }}>
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-md)",
          padding: "28px 22px",
          textAlign: "center",
        }}
      >
        <span className="badge badge-success" style={{ marginBottom: "14px" }}>
          Order Received
        </span>
        <h1 style={{ fontSize: "24px", fontWeight: 800, marginBottom: "8px" }}>
          Thank you for your order
        </h1>
        <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginBottom: "20px" }}>
          Save your order code below to check your order status and complete payment anytime.
        </p>

        <OrderConfirmationLive
          orderCode={decodedCode}
          initialStatus={status}
          paymentMethod={paymentMethod}
          phone={phone}
          trackHref={`/orders/track?${trackParams.toString()}`}
        />
      </div>
    </main>
  );
}
