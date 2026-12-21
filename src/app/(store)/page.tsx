import Link from "next/link";
import { getFeaturedProducts } from "@/lib/catalog-data";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";

const CATEGORY_CARDS = [
  { href: "/shop?category=TEES", label: "Tees", code: "01", desc: "Boxy & oversized cotton" },
  { href: "/shop?category=HOODIES", label: "Hoodies", code: "02", desc: "Heavyweight French terry" },
  { href: "/shop?category=BOTTOMS", label: "Trousers", code: "03", desc: "Relaxed wide silhouettes" },
  { href: "/shop?category=ACCESSORIES", label: "Accessories", code: "04", desc: "Everyday minimal carry" },
];

const BRAND_HIGHLIGHTS = [
  {
    code: "FABRIC",
    title: "280 GSM Heavyweight Cotton",
    desc: "Combed jersey and structured fleece milled to hold a clean boxy drape all day.",
  },
  {
    code: "SILHOUETTE",
    title: "Relaxed Unisex Boxy Fit",
    desc: "Drop-shoulder proportions tailored for effortless layering across all sizes.",
  },
  {
    code: "DELIVERY",
    title: "Yangon & Nationwide Delivery",
    desc: "Fast dispatch across Myanmar with KBZPay, WavePay, and Cash on Delivery (COD).",
  },
];

export default async function HomePage() {
  const featured = await getFeaturedProducts(4);

  return (
    <main className="container" style={{ paddingTop: "24px", paddingBottom: "56px" }}>
      {/* Hero Section */}
      <section
        style={{
          backgroundColor: "var(--hero-bg)",
          color: "var(--hero-text)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-md)",
          padding: "52px 28px",
          marginBottom: "44px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "24px",
        }}
      >
        <div style={{ maxWidth: "560px" }}>
          <p
            className="mono"
            style={{ fontSize: "12px", letterSpacing: "0.12em", color: "var(--hero-muted)", marginBottom: "10px" }}
          >
            DROP 01 / YANGON
          </p>
          <h1
            style={{
              fontSize: "clamp(28px, 4vw, 42px)",
              fontWeight: 800,
              lineHeight: 1.15,
              marginBottom: "12px",
            }}
          >
            MONOCHROME ESSENTIALS
          </h1>
          <p style={{ color: "var(--hero-muted)", fontSize: "15px" }}>
            280 GSM heavyweight combed cotton. Engineered with a relaxed unisex boxy silhouette for
            everyday Myanmar wear.
          </p>
        </div>

        <Link
          href="/shop"
          className="btn"
          style={{
            backgroundColor: "var(--hero-btn-bg)",
            color: "var(--hero-btn-text)",
            padding: "12px 22px",
          }}
        >
          Shop the Drop
        </Link>
      </section>

      {/* Featured Drop Section */}
      <section aria-labelledby="featured-heading" style={{ marginBottom: "52px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            marginBottom: "18px",
          }}
        >
          <h2 id="featured-heading" style={{ fontSize: "20px", fontWeight: 700 }}>
            Featured Drop
          </h2>
          <Link href="/shop" style={{ fontSize: "14px", color: "var(--text-secondary)", textDecoration: "underline" }}>
            View All
          </Link>
        </div>

        {featured.length === 0 ? (
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
              borderRadius: "var(--radius-md)",
              padding: "48px 20px",
              textAlign: "center",
            }}
          >
            <p style={{ color: "var(--text-secondary)", fontSize: "14px" }}>
              New pieces are coming soon. Check back shortly for Drop 01.
            </p>
          </div>
        ) : (
          <div className="product-grid">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Shop by Category */}
      <section aria-labelledby="category-heading" style={{ marginBottom: "52px" }}>
        <h2 id="category-heading" style={{ fontSize: "20px", fontWeight: 700, marginBottom: "18px" }}>
          Shop by Category
        </h2>

        <div className="category-grid">
          {CATEGORY_CARDS.map((cat) => (
            <Link key={cat.label} href={cat.href} className="category-box">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="mono" style={{ fontSize: "11px", color: "var(--text-secondary)" }}>
                  {cat.code}
                </span>
                <span style={{ fontSize: "14px", color: "var(--text-secondary)" }}>→</span>
              </div>
              <div>
                <h3 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "2px" }}>{cat.label}</h3>
                <p style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{cat.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Brand Highlights */}
      <section aria-labelledby="highlights-heading">
        <h2 id="highlights-heading" className="mono" style={{ fontSize: "12px", letterSpacing: "0.1em", color: "var(--text-secondary)", marginBottom: "14px" }}>
          WHY RAWFORM
        </h2>

        <div className="highlights-grid">
          {BRAND_HIGHLIGHTS.map((item) => (
            <div
              key={item.code}
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                borderRadius: "var(--radius-md)",
                padding: "20px",
              }}
            >
              <p className="mono" style={{ fontSize: "11px", color: "var(--text-secondary)", marginBottom: "8px" }}>
                {item.code}
              </p>
              <h3 style={{ fontSize: "15px", fontWeight: 700, marginBottom: "6px" }}>{item.title}</h3>
              <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
