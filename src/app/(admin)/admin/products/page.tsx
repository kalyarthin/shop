"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { formatCategoryLabel, formatMmk } from "@/lib/format";

interface AdminVariant {
  id: string;
  sku: string;
  size: string;
  color: string;
  stock: number;
}

interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  category: string;
  basePriceMmk: number;
  isActive: boolean;
  isFeatured: boolean;
  variants: AdminVariant[];
}

export default function AdminProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stockEdits, setStockEdits] = useState<Record<string, number>>({});

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/products");
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to load products.");
      const items: AdminProduct[] = data.items ?? [];
      setProducts(items);
      const initialStocks: Record<string, number> = {};
      for (const p of items) {
        for (const v of p.variants) {
          initialStocks[v.id] = v.stock;
        }
      }
      setStockEdits(initialStocks);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading products.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const toggleField = async (id: string, field: "isFeatured" | "isActive", nextValue: boolean) => {
    try {
      const res = await fetch(`/api/v1/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: nextValue }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message ?? "Update failed.");
      }
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update product.");
    }
  };

  const saveVariantStock = async (variantId: string) => {
    const stock = stockEdits[variantId];
    if (stock === undefined || stock < 0) return;
    try {
      const res = await fetch(`/api/v1/admin/variants/${variantId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message ?? "Failed to save stock.");
      }
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error saving stock.");
    }
  };

  const deleteProduct = async (product: AdminProduct) => {
    const confirmed = window.confirm(
      `Delete "${product.name}"? This removes it permanently from the database and home page.`
    );
    if (!confirmed) return;

    setError("");
    try {
      const res = await fetch(`/api/v1/admin/products/${product.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message ?? "Failed to delete product.");
      }
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error deleting product.");
    }
  };

  return (
    <AdminShell
      title="Products & Inventory"
      subtitle="Control Featured Drop items on the storefront and update variant stock levels."
    >
      {error && (
        <p role="alert" style={{ color: "#f87171", fontSize: "13px", marginBottom: "12px" }}>
          {error}
        </p>
      )}

      {loading ? (
        <p style={{ color: "var(--admin-muted)", fontSize: "14px" }}>Loading products...</p>
      ) : products.length === 0 ? (
        <div
          style={{
            backgroundColor: "var(--admin-surface)",
            border: "1px solid var(--admin-border)",
            borderRadius: "8px",
            padding: "32px",
            textAlign: "center",
            color: "var(--admin-muted)",
            fontSize: "14px",
          }}
        >
          No products found in database.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {products.map((product) => (
            <article
              key={product.id}
              style={{
                backgroundColor: "var(--admin-surface)",
                border: "1px solid var(--admin-border)",
                borderRadius: "8px",
                padding: "18px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  marginBottom: "14px",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                    <span style={{ fontWeight: 700, fontSize: "16px" }}>{product.name}</span>
                    {product.isFeatured && (
                      <span
                        style={{
                          fontSize: "11px",
                          padding: "2px 8px",
                          borderRadius: "4px",
                          backgroundColor: "#14532d",
                          color: "#bbf7d0",
                          fontWeight: 600,
                        }}
                      >
                        Featured on Home
                      </span>
                    )}
                    {!product.isActive && (
                      <span
                        style={{
                          fontSize: "11px",
                          padding: "2px 8px",
                          borderRadius: "4px",
                          backgroundColor: "#7f1d1d",
                          color: "#fecaca",
                          fontWeight: 600,
                        }}
                      >
                        Hidden
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: "13px", color: "var(--admin-muted)" }}>
                    {formatCategoryLabel(product.category)} ·{" "}
                    <span className="mono">{formatMmk(product.basePriceMmk)}</span>
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <Link
                    href={`/admin/products/${product.id}/edit`}
                    className="btn"
                    style={{
                      backgroundColor: "var(--admin-surface-alt)",
                      color: "var(--admin-text)",
                      border: "1px solid var(--admin-border)",
                    }}
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    className="btn"
                    style={{
                      backgroundColor: product.isFeatured ? "var(--admin-accent)" : "var(--admin-surface-alt)",
                      color: product.isFeatured ? "#ffffff" : "var(--admin-text)",
                      border: "1px solid var(--admin-border)",
                    }}
                    onClick={() => toggleField(product.id, "isFeatured", !product.isFeatured)}
                  >
                    {product.isFeatured ? "Featured: ON" : "Feature on Home"}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{
                      backgroundColor: "var(--admin-surface-alt)",
                      color: "var(--admin-text)",
                      border: "1px solid var(--admin-border)",
                    }}
                    onClick={() => toggleField(product.id, "isActive", !product.isActive)}
                  >
                    {product.isActive ? "Hide from Store" : "Publish"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => deleteProduct(product)}
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                  gap: "10px",
                  borderTop: "1px solid var(--admin-border)",
                  paddingTop: "14px",
                }}
              >
                {product.variants.map((v) => (
                  <div
                    key={v.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      padding: "8px 10px",
                      borderRadius: "4px",
                      backgroundColor: "var(--admin-surface-alt)",
                      border: "1px solid var(--admin-border)",
                    }}
                  >
                    <div style={{ fontSize: "12px" }}>
                      <span style={{ fontWeight: 600 }}>
                        {v.color} / {v.size}
                      </span>
                      <div className="mono" style={{ color: "#71717a", fontSize: "11px" }}>
                        {v.sku}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <input
                        type="number"
                        min={0}
                        aria-label={`Stock for ${product.name} ${v.color} ${v.size}`}
                        value={stockEdits[v.id] ?? v.stock}
                        onChange={(e) =>
                          setStockEdits((prev) => ({
                            ...prev,
                            [v.id]: Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="mono"
                        style={{
                          width: "60px",
                          minHeight: "34px",
                          padding: "4px 6px",
                          borderRadius: "4px",
                          border: "1px solid var(--admin-border)",
                          backgroundColor: "var(--admin-surface)",
                          color: "var(--admin-text)",
                          fontSize: "13px",
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => saveVariantStock(v.id)}
                        style={{
                          minHeight: "34px",
                          padding: "4px 10px",
                          borderRadius: "4px",
                          backgroundColor: "var(--admin-border)",
                          color: "var(--admin-text)",
                          fontSize: "12px",
                          fontWeight: 600,
                        }}
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
