import Link from "next/link";
import type { StoreProduct } from "@/lib/catalog-data";
import { formatCategoryLabel, formatMmk } from "@/lib/format";

export function ProductCard({ product }: { product: StoreProduct }) {
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);

  return (
    <Link href={`/products/${product.slug}`} className="product-card">
      <div
        style={{
          position: "relative",
          aspectRatio: "4 / 5",
          backgroundColor: "var(--bg-subtle)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px",
          textAlign: "center",
          color: "var(--text-secondary)",
          fontSize: "13px",
        }}
      >
        {totalStock === 0 ? (
          <span className="badge badge-danger" style={{ position: "absolute", top: "10px", left: "10px", zIndex: 2 }}>
            Sold Out
          </span>
        ) : totalStock <= 4 ? (
          <span className="badge badge-warning" style={{ position: "absolute", top: "10px", left: "10px", zIndex: 2 }}>
            Low Stock
          </span>
        ) : null}
        {product.imageUrls[0] ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={product.imageUrls[0]}
            alt={product.name}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        ) : (
          <span>{formatCategoryLabel(product.category)}</span>
        )}
      </div>

      <div style={{ padding: "14px", display: "flex", flexDirection: "column", gap: "6px", flex: 1 }}>
        <h3 style={{ fontSize: "14px", fontWeight: 600, lineHeight: 1.35 }}>{product.name}</h3>
        <p className="mono" style={{ fontSize: "14px", color: "var(--text-secondary)", marginTop: "auto" }}>
          {formatMmk(product.basePriceMmk)}
        </p>
      </div>
    </Link>
  );
}
