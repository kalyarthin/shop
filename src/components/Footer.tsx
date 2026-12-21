import Link from "next/link";

export function Footer() {
  return (
    <footer
      style={{
        borderTop: "1px solid var(--border-default)",
        backgroundColor: "var(--bg-surface)",
        paddingBlock: "40px",
        marginTop: "24px",
      }}
    >
      <div className="container footer-grid">
        <div>
          <p style={{ fontWeight: 800, letterSpacing: "0.14em", fontSize: "15px", marginBottom: "8px" }}>
            RAWFORM
          </p>
          <p style={{ fontSize: "13px", color: "var(--text-secondary)", maxWidth: "300px" }}>
            Minimalist unisex streetwear designed in Yangon. Heavyweight essentials built for everyday wear.
          </p>
        </div>

        <div>
          <p className="mono" style={{ fontSize: "11px", letterSpacing: "0.08em", color: "var(--text-secondary)", marginBottom: "10px" }}>
            NAVIGATION
          </p>
          <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px" }}>
            <li>
              <Link href="/shop">Shop All</Link>
            </li>
            <li>
              <Link href="/shop?category=TEES">Tees</Link>
            </li>
            <li>
              <Link href="/shop?category=HOODIES">Hoodies</Link>
            </li>
            <li>
              <Link href="/orders/track">Track Order</Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="mono" style={{ fontSize: "11px", letterSpacing: "0.08em", color: "var(--text-secondary)", marginBottom: "10px" }}>
            CONTACT
          </p>
          <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px", color: "var(--text-secondary)" }}>
            <li>Yangon, Myanmar</li>
            <li>hello@rawform.mm</li>
            <li className="mono">09-790-000-111</li>
          </ul>
        </div>
      </div>

      <div
        className="container"
        style={{
          marginTop: "32px",
          paddingTop: "16px",
          borderTop: "1px solid var(--border-default)",
          fontSize: "12px",
          color: "var(--text-secondary)",
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "8px",
        }}
      >
        <span>© {new Date().getFullYear()} RAWFORM. All rights reserved.</span>
        <span>KBZPay · WavePay · Cash on Delivery</span>
      </div>
    </footer>
  );
}
