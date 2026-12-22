"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { CLOTHING_CATEGORIES } from "@/lib/validation";
import { formatCategoryLabel } from "@/lib/format";

const STANDARD_SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export default function AdminEditProductPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const productId = params.id;

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState("TEES");
  const [categoryOptions, setCategoryOptions] = useState<Array<{ key: string; label: string }>>(
    CLOTHING_CATEGORIES.map((c) => ({ key: c, label: formatCategoryLabel(c) }))
  );
  const [basePriceMmk, setBasePriceMmk] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isFeatured, setIsFeatured] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [sizeStocks, setSizeStocks] = useState<Record<string, { enabled: boolean; stock: number }>>({
    XS: { enabled: false, stock: 0 },
    S: { enabled: false, stock: 0 },
    M: { enabled: false, stock: 0 },
    L: { enabled: false, stock: 0 },
    XL: { enabled: false, stock: 0 },
    XXL: { enabled: false, stock: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [prodRes, catRes] = await Promise.all([
          fetch(`/api/v1/admin/products/${productId}`),
          fetch("/api/v1/admin/categories"),
        ]);

        if (prodRes.status === 401) {
          router.push("/admin/login");
          return;
        }

        const prodData = await prodRes.json();
        if (!prodRes.ok) {
          throw new Error(prodData?.error?.message ?? "Failed to load product.");
        }

        if (catRes.ok) {
          const catData = await catRes.json();
          if (catData?.items?.length && active) {
            setCategoryOptions(
              catData.items
                .filter((c: { isActive: boolean }) => c.isActive)
                .map((c: { key: string; label: string }) => ({ key: c.key, label: c.label }))
            );
          }
        }

        if (active && prodData.product) {
          const p = prodData.product;
          setName(p.name);
          setSlug(p.slug);
          setCategory(p.category);
          setBasePriceMmk(String(p.basePriceMmk));
          setDescription(p.description);
          setImageUrls(Array.isArray(p.imageUrls) ? p.imageUrls : []);
          setIsFeatured(Boolean(p.isFeatured));
          setIsActive(Boolean(p.isActive));
          const nextSizes: Record<string, { enabled: boolean; stock: number }> = {
            XS: { enabled: false, stock: 0 },
            S: { enabled: false, stock: 0 },
            M: { enabled: false, stock: 0 },
            L: { enabled: false, stock: 0 },
            XL: { enabled: false, stock: 0 },
            XXL: { enabled: false, stock: 0 },
          };
          if (Array.isArray(p.variants)) {
            for (const v of p.variants as Array<{ size: string; stock: number }>) {
              const sz = v.size.toUpperCase();
              if (sz in nextSizes) {
                nextSizes[sz] = { enabled: true, stock: v.stock };
              }
            }
          }
          setSizeStocks(nextSizes);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Error loading product.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [productId, router]);

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError("");
    setUploadingImage(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/v1/admin/uploads/product-image", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message ?? "Image upload failed.");
        setImageUrls((prev) => [...prev, data.imageUrl]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+/i.test(trimmed) && !trimmed.startsWith("/")) {
      setError("Enter a valid image URL starting with https:// or http://");
      return;
    }
    setError("");
    if (!imageUrls.includes(trimmed)) {
      setImageUrls((prev) => [...prev, trimmed]);
    }
    setImageUrlInput("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const enabledSizes = STANDARD_SIZES.filter((sz) => sizeStocks[sz]?.enabled).map((sz) => ({
      size: sz,
      stock: Math.max(0, sizeStocks[sz]?.stock ?? 0),
    }));
    if (enabledSizes.length === 0) {
      setError("Please check at least one size.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/admin/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: toSlug(slug),
          category,
          basePriceMmk: Number(basePriceMmk),
          description: description.trim(),
          imageUrls,
          isFeatured,
          isActive,
          sizes: enabledSizes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Failed to update post.");
      }
      router.push("/admin/products");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update post.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Delete "${name || "this post"}" permanently? This will remove it from the database and home page.`
    );
    if (!confirmed) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/admin/products/${productId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Failed to delete post.");
      }
      router.push("/admin/products");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete post.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    minHeight: "42px",
    padding: "9px 12px",
    borderRadius: "4px",
    border: "1px solid var(--admin-border)",
    backgroundColor: "var(--admin-surface-alt)",
    color: "var(--admin-text)",
    fontSize: "14px",
  };

  return (
    <AdminShell title="Edit Post" subtitle="Update product details, category, price, photos, or storefront visibility.">
      {loading ? (
        <p style={{ color: "var(--admin-muted)", fontSize: "14px" }}>Loading post...</p>
      ) : (
        <form
          onSubmit={handleSubmit}
          style={{
            backgroundColor: "var(--admin-surface)",
            border: "1px solid var(--admin-border)",
            borderRadius: "8px",
            padding: "24px",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          {error && (
            <div
              role="alert"
              style={{
                padding: "12px",
                borderRadius: "4px",
                backgroundColor: "#450a0a",
                border: "1px solid #991b1b",
                color: "#fecaca",
                fontSize: "13px",
              }}
            >
              {error}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
            <div>
              <label htmlFor="e-name" className="field-label" style={{ color: "var(--admin-text)" }}>
                Product Name
              </label>
              <input
                id="e-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                style={inputStyle}
              />
            </div>

            <div>
              <label htmlFor="e-category" className="field-label" style={{ color: "var(--admin-text)" }}>
                Clothing Category
              </label>
              <select
                id="e-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={inputStyle}
              >
                {categoryOptions.map((cat) => (
                  <option key={cat.key} value={cat.key}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="e-price" className="field-label" style={{ color: "var(--admin-text)" }}>
                Price (MMK)
              </label>
              <input
                id="e-price"
                type="number"
                min={1000}
                step={500}
                value={basePriceMmk}
                onChange={(e) => setBasePriceMmk(e.target.value)}
                required
                className="mono"
                style={inputStyle}
              />
            </div>

            <div>
              <label htmlFor="e-slug" className="field-label" style={{ color: "var(--admin-text)" }}>
                URL Slug
              </label>
              <input
                id="e-slug"
                value={slug}
                onChange={(e) => setSlug(toSlug(e.target.value))}
                required
                className="mono"
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label htmlFor="e-desc" className="field-label" style={{ color: "var(--admin-text)" }}>
              Description &amp; Garment Details
            </label>
            <textarea
              id="e-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              style={{ ...inputStyle, minHeight: "96px", resize: "vertical" }}
            />
          </div>

          <div>
            <label htmlFor="e-images" className="field-label" style={{ color: "var(--admin-text)" }}>
              Product Photos (Upload File or Paste External Image URL)
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "10px" }}>
              <input
                id="e-images"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => handleImageUpload(e.target.files)}
                style={inputStyle}
              />
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="url"
                  aria-label="External image URL"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://example.com/streetwear.jpg"
                  style={inputStyle}
                />
                <button
                  type="button"
                  onClick={handleAddImageUrl}
                  className="btn"
                  style={{
                    backgroundColor: "var(--admin-surface-alt)",
                    color: "var(--admin-text)",
                    border: "1px solid var(--admin-border)",
                    whiteSpace: "nowrap",
                  }}
                >
                  Add Image URL
                </button>
              </div>
            </div>

            {imageUrls.length > 0 && (
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "10px" }}>
                {imageUrls.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    style={{
                      position: "relative",
                      width: "84px",
                      height: "105px",
                      borderRadius: "4px",
                      overflow: "hidden",
                      border: "1px solid var(--admin-border)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Product ${idx + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    <button
                      type="button"
                      onClick={() => setImageUrls((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove image"
                      style={{
                        position: "absolute",
                        top: "4px",
                        right: "4px",
                        width: "22px",
                        height: "22px",
                        borderRadius: "999px",
                        backgroundColor: "rgba(0,0,0,0.75)",
                        color: "#fff",
                        fontSize: "12px",
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <span className="field-label" style={{ color: "var(--admin-text)" }}>
              Sizes &amp; Stock (Only checked sizes appear on storefront)
            </span>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                gap: "10px",
              }}
            >
              {STANDARD_SIZES.map((sz) => {
                const entry = sizeStocks[sz] ?? { enabled: false, stock: 0 };
                return (
                  <div
                    key={sz}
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
                    <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={entry.enabled}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSizeStocks((prev) => ({
                            ...prev,
                            [sz]: {
                              enabled: checked,
                              stock: checked ? (entry.stock > 0 ? entry.stock : 10) : 0,
                            },
                          }));
                        }}
                      />
                      {sz}
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={!entry.enabled}
                      aria-label={`Stock for size ${sz}`}
                      value={entry.stock}
                      onChange={(e) =>
                        setSizeStocks((prev) => ({
                          ...prev,
                          [sz]: { ...entry, stock: Math.max(0, Number(e.target.value)) },
                        }))
                      }
                      className="mono"
                      style={{
                        width: "58px",
                        minHeight: "32px",
                        padding: "4px 6px",
                        borderRadius: "4px",
                        border: "1px solid var(--admin-border)",
                        backgroundColor: "var(--admin-surface)",
                        color: "var(--admin-text)",
                        fontSize: "13px",
                        opacity: entry.enabled ? 1 : 0.4,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              Show on Home Page (Featured Drop)
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Published in Store
            </label>
          </div>

          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="btn"
              style={{ backgroundColor: "var(--admin-accent)", color: "#ffffff", minWidth: "160px" }}
            >
              {submitting ? "Saving..." : "Save Changes"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/admin/products")}
              className="btn"
              style={{
                backgroundColor: "var(--admin-surface-alt)",
                color: "var(--admin-text)",
                border: "1px solid var(--admin-border)",
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting || uploadingImage}
              onClick={handleDelete}
              className="btn"
              style={{
                marginLeft: "auto",
                backgroundColor: "transparent",
                color: "#f87171",
                border: "1px solid #991b1b",
              }}
            >
              Delete Post
            </button>
          </div>
        </form>
      )}
    </AdminShell>
  );
}
