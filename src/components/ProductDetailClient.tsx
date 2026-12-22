"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { StoreProduct } from "@/lib/catalog-data";
import { formatCategoryLabel, formatMmk } from "@/lib/format";
import { useCart } from "./CartProvider";
import { useCustomerAuth } from "./CustomerAuthProvider";
import { SizeGuideModal } from "./SizeGuideModal";

export function ProductDetailClient({ product }: { product: StoreProduct }) {
  const router = useRouter();
  const { addItem } = useCart();
  const { customer, loading: authLoading } = useCustomerAuth();

  const colors = useMemo(
    () => Array.from(new Set(product.variants.map((v) => v.color))),
    [product.variants]
  );

  const [selectedColor, setSelectedColor] = useState<string>(colors[0] ?? "");
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [feedback, setFeedback] = useState<string>("");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  const variantsForColor = useMemo(
    () => product.variants.filter((v) => v.color === selectedColor),
    [product.variants, selectedColor]
  );

  const activeVariant = useMemo(
    () => variantsForColor.find((v) => v.size === selectedSize) ?? null,
    [variantsForColor, selectedSize]
  );

  const displayPrice = activeVariant?.priceOverrideMmk ?? product.basePriceMmk;

  const handleAdd = () => {
    if (!customer) {
      router.push(`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    if (!activeVariant) {
      setFeedback("Please select a size first.");
      return;
    }
    const res = addItem({
      variantId: activeVariant.id,
      productSlug: product.slug,
      productName: product.name,
      color: activeVariant.color,
      size: activeVariant.size,
      unitPriceMmk: displayPrice,
      maxStock: activeVariant.stock,
    });
    setFeedback(res.ok ? "" : res.error ?? "Unable to add item.");
  };

  return (
    <>
      <div className="pdp-layout">
        <div
          style={{
            position: "relative",
            aspectRatio: "4 / 5",
            backgroundColor: "var(--bg-subtle)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-md)",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            textAlign: "center",
            color: "var(--text-secondary)",
          }}
        >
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
            <div>
              <p className="mono" style={{ fontSize: "12px", marginBottom: "6px" }}>
                {formatCategoryLabel(product.category)}
              </p>
              <p style={{ fontWeight: 600 }}>{product.name}</p>
            </div>
          )}
        </div>

        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-md)",
            padding: "24px",
            alignSelf: "start",
          }}
        >
          <h1 style={{ fontSize: "24px", fontWeight: 800, lineHeight: 1.25 }}>{product.name}</h1>
          <p className="mono" style={{ fontSize: "20px", fontWeight: 700, marginTop: "10px" }}>
            {formatMmk(displayPrice)}
          </p>
          <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginTop: "12px" }}>
            {product.description}
          </p>

          <div style={{ marginTop: "20px" }}>
            <span className="field-label">Color: {selectedColor}</span>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => {
                    setSelectedColor(color);
                    setSelectedSize("");
                    setFeedback("");
                  }}
                  className={`btn ${selectedColor === color ? "btn-primary" : "btn-secondary"}`}
                  style={{ minHeight: "40px", padding: "6px 14px", fontSize: "13px" }}
                >
                  {color}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginTop: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <span className="field-label" style={{ marginBottom: 0 }}>
                Size
              </span>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                style={{ fontSize: "13px", textDecoration: "underline", color: "var(--text-secondary)" }}
              >
                Size Guide
              </button>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {variantsForColor.map((variant) => {
                const soldOut = variant.stock <= 0;
                const isSelected = selectedSize === variant.size;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => {
                      setSelectedSize(variant.size);
                      setFeedback("");
                    }}
                    className={`btn ${isSelected ? "btn-primary" : "btn-secondary"}`}
                    style={{
                      minWidth: "52px",
                      textDecoration: soldOut ? "line-through" : "none",
                    }}
                  >
                    {variant.size}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ marginTop: "14px", minHeight: "24px" }}>
            {activeVariant ? (
              activeVariant.stock <= 3 ? (
                <span className="badge badge-warning">Only {activeVariant.stock} left in {activeVariant.size}</span>
              ) : (
                <span className="badge badge-success">In Stock ({activeVariant.size})</span>
              )
            ) : (
              <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                Select a size to check availability
              </span>
            )}
          </div>

          {feedback && (
            <p role="alert" className="field-error" style={{ marginTop: "10px" }}>
              {feedback}
            </p>
          )}

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: "18px" }}
            disabled={authLoading}
            onClick={handleAdd}
          >
            {customer ? `Add to Cart — ${formatMmk(displayPrice)}` : `Sign In to Add to Cart — ${formatMmk(displayPrice)}`}
          </button>

          {!authLoading && !customer && (
            <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "8px", textAlign: "center" }}>
              Please sign in or register an account to add items to your cart.
            </p>
          )}
        </div>
      </div>

      <SizeGuideModal
        isOpen={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        sizeGuide={{
          unit: product.sizeGuide?.unit ?? "inches",
          modelNote: product.sizeGuide?.modelNote ?? "Relaxed unisex boxy fit.",
          rows: (Array.isArray(product.sizeGuide?.rows) ? product.sizeGuide.rows : []).filter((row) =>
            product.variants.some((v) => v.size === row.size)
          ),
        }}
      />
    </>
  );
}
