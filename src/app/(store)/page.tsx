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
  const { items: featured, hasMore } = await getFeaturedProducts(9);

  return (
    <main id="main-content" className="container" style={{ paddingTop: "24px", paddingBottom: "56px" }}>
      {/* Hero Section */}
      <section className="hero-banner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-kalyar.jpg"
          alt="KALYAR Clothing and Fashion storefront"
          className="hero-bg-img"
        />
        <div className="hero-blur-layer" aria-hidden="true" />
        <div className="hero-scrim" aria-hidden="true" />

        <div className="hero-content">
          <p
            className="mono"
            style={{ fontSize: "12px", letterSpacing: "0.14em", color: "#d6e4f7" }}
          >
            CLOTHING &amp; FASHION
          </p>
          <h1
            style={{
              fontSize: "clamp(28px, 4vw, 44px)",
              fontWeight: 800,
              lineHeight: 1.12,
            }}
          >
            GOOD CLOTHES. BETTER DAYS.
          </h1>
          <p style={{ color: "#e8eff8", fontSize: "15px", maxWidth: "460px" }}>
            280 GSM heavyweight combed cotton &amp; timeless boutique essentials tailored for everyday
            Myanmar wear.
          </p>
          <Link
            href="/shop"
            className="btn"
            style={{
              backgroundColor: "#ffffff",
              color: "#181512",
              padding: "12px 24px",
              marginTop: "6px",
            }}
          >
            Shop the Drop
          </Link>
        </div>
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
          <>
            <div className="featured-grid">
              {featured.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {hasMore && (
              <div style={{ marginTop: "28px", textAlign: "center" }}>
                <Link href="/shop" className="btn btn-secondary">
                  View All Posts
                </Link>
              </div>
            )}
          </>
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
          WHY FASHION CLOTH?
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
