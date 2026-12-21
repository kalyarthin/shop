import Link from "next/link";
import { getStoreProducts } from "@/lib/catalog-data";
import { getActiveCategories } from "@/lib/categories";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; sort?: string }>;
}) {
  const { category = "ALL", sort = "newest" } = await searchParams;
  const activeCat = category.toUpperCase();
  const [products, dynamicCategories] = await Promise.all([
    getStoreProducts(activeCat, sort),
    getActiveCategories(),
  ]);
  const categories = [
    { key: "ALL", label: "All" },
    ...dynamicCategories.map((c) => ({ key: c.key, label: c.label })),
  ];

  return (
    <main className="container" style={{ paddingTop: "28px", paddingBottom: "72px" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
          marginBottom: "22px",
        }}
      >
        <h1 style={{ fontSize: "24px", fontWeight: 800 }}>Catalog</h1>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", fontSize: "13px" }}>
          <span style={{ color: "var(--text-secondary)" }}>Sort:</span>
          {[
            { key: "newest", label: "Newest" },
            { key: "price_asc", label: "Price: Low" },
            { key: "price_desc", label: "Price: High" },
          ].map((s) => (
            <Link
              key={s.key}
              href={`/shop?category=${activeCat}&sort=${s.key}`}
              style={{
                padding: "6px 10px",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-default)",
                backgroundColor: sort === s.key ? "var(--accent-primary)" : "var(--bg-surface)",
                color: sort === s.key ? "var(--text-inverse)" : "var(--text-primary)",
                fontWeight: 500,
              }}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Product Categories"
        style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "24px" }}
      >
        {categories.map((cat) => {
          const isActive = activeCat === cat.key;
          return (
            <Link
              key={cat.key}
              href={`/shop?category=${cat.key}&sort=${sort}`}
              role="tab"
              aria-selected={isActive}
              style={{
                minHeight: "40px",
                padding: "8px 16px",
                borderRadius: "999px",
                border: "1px solid var(--border-default)",
                backgroundColor: isActive ? "var(--accent-primary)" : "var(--bg-surface)",
                color: isActive ? "var(--text-inverse)" : "var(--text-primary)",
                fontSize: "13px",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {cat.label}
            </Link>
          );
        })}
      </div>

      {products.length === 0 ? (
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-md)",
            padding: "48px 20px",
            textAlign: "center",
          }}
        >
          <p style={{ color: "var(--text-secondary)", marginBottom: "16px", fontSize: "14px" }}>
            No items available in this category yet.
          </p>
          <Link href="/shop" className="btn btn-primary">
            View All Products
          </Link>
        </div>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
}
