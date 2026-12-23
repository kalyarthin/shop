import { headers } from "next/headers";
import { OrderConfirmationLive } from "@/components/OrderConfirmationLive";
import { getOptionalCustomer } from "@/lib/customer-auth";
import { logActivity } from "@/lib/activity-log";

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

  const [customer, reqHeaders] = await Promise.all([getOptionalCustomer(), headers()]);
  const forwarded = reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ipAddress = forwarded || reqHeaders.get("x-real-ip")?.trim() || null;

  await logActivity({
    userId: customer?.customerId ?? (phone ? `guest:${phone}` : "guest"),
    orderCode: decodedCode,
    action: "ORDER_CONFIRMATION_VIEWED",
    details: `Viewed order confirmation page (initial status: ${status}, method: ${paymentMethod})`,
    ipAddress,
  });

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
