"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

export default function AdminCreateProductPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [category, setCategory] = useState<string>("TEES");
  const [categoryOptions, setCategoryOptions] = useState<Array<{ key: string; label: string }>>(
    CLOTHING_CATEGORIES.map((c) => ({ key: c, label: formatCategoryLabel(c) }))
  );

  useEffect(() => {
    fetch("/api/v1/admin/categories")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.items?.length) {
          const active = data.items
            .filter((c: { isActive: boolean }) => c.isActive)
            .map((c: { key: string; label: string }) => ({ key: c.key, label: c.label }));
          if (active.length > 0) {
            setCategoryOptions(active);
            setCategory(active[0].key);
          }
        }
      })
      .catch(() => {});
  }, []);
  const [basePriceMmk, setBasePriceMmk] = useState("38000");
  const [fabric, setFabric] = useState("280 GSM Heavyweight Combed Cotton");
  const [fitStyle, setFitStyle] = useState("Relaxed Unisex Boxy Fit");
  const [designNotes, setDesignNotes] = useState("");
  const [colorInput, setColorInput] = useState("Washed Black");
  const [colors, setColors] = useState<string[]>(["Washed Black"]);
  const [sizeStocks, setSizeStocks] = useState<Record<string, { enabled: boolean; stock: number }>>({
    XS: { enabled: false, stock: 0 },
    S: { enabled: false, stock: 0 },
    M: { enabled: false, stock: 0 },
    L: { enabled: false, stock: 0 },
    XL: { enabled: false, stock: 0 },
    XXL: { enabled: false, stock: 0 },
  });
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isFeatured, setIsFeatured] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited) {
      setSlug(toSlug(val));
    }
  };

  const handleAddColor = () => {
    const trimmed = colorInput.trim();
    if (!trimmed) return;
    if (!colors.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setColors((prev) => [...prev, trimmed]);
    }
    setColorInput("");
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
        if (res.status === 401) {
          router.push("/admin/login");
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error?.message ?? "Image upload failed.");
        }
        setImageUrls((prev) => [...prev, data.imageUrl]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const enabledSizes = STANDARD_SIZES.filter((sz) => sizeStocks[sz]?.enabled);
    if (colors.length === 0 || enabledSizes.length === 0) {
      setError("Please include at least one color and one size.");
      return;
    }

    const variants = colors.flatMap((color) =>
      enabledSizes.map((size) => ({
        color,
        size,
        stock: Math.max(0, sizeStocks[size]?.stock ?? 0),
      }))
    );

    const descriptionParts = [
      fabric.trim() ? `Fabric: ${fabric.trim()}.` : "",
      fitStyle.trim() ? `Fit: ${fitStyle.trim()}.` : "",
      designNotes.trim(),
    ].filter(Boolean);

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          category,
          basePriceMmk: Number(basePriceMmk),
          description: descriptionParts.join(" "),
          imageUrls,
          isFeatured,
          isActive: true,
          variants,
        }),
      });

      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Failed to create product post.");
      }

      router.push("/admin/products");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create post.");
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
    <AdminShell
      title="Create Clothing Post"
      subtitle="Publish a new garment with category, fabric, fit, design notes, images, colors, and size stock."
    >
      <form
        onSubmit={handleSubmit}
        style={{
          backgroundColor: "var(--admin-surface)",
          border: "1px solid var(--admin-border)",
          borderRadius: "8px",
          padding: "24px",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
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

        {/* Basic Info & Category Dropdown */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
          <div>
            <label htmlFor="p-name" className="field-label" style={{ color: "var(--admin-text)" }}>
              Product Name
            </label>
            <input
              id="p-name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Heavyweight Boxy Tee — Washed Black"
              required
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="p-category" className="field-label" style={{ color: "var(--admin-text)" }}>
              Clothing Category
            </label>
            <select
              id="p-category"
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
            <label htmlFor="p-price" className="field-label" style={{ color: "var(--admin-text)" }}>
              Price (MMK)
            </label>
            <input
              id="p-price"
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
            <label htmlFor="p-slug" className="field-label" style={{ color: "var(--admin-text)" }}>
              URL Slug
            </label>
            <input
              id="p-slug"
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(toSlug(e.target.value));
              }}
              placeholder="heavyweight-boxy-tee-black"
              required
              className="mono"
              style={inputStyle}
            />
          </div>
        </div>

        {/* Fabric, Fit & Design Details */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
          <div>
            <label htmlFor="p-fabric" className="field-label" style={{ color: "var(--admin-text)" }}>
              Fabric &amp; Material
            </label>
            <input
              id="p-fabric"
              value={fabric}
              onChange={(e) => setFabric(e.target.value)}
              placeholder="e.g., 280 GSM Combed Cotton / French Terry"
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="p-fit" className="field-label" style={{ color: "var(--admin-text)" }}>
              Fit &amp; Silhouette
            </label>
            <input
              id="p-fit"
              value={fitStyle}
              onChange={(e) => setFitStyle(e.target.value)}
              placeholder="e.g., Relaxed Unisex Boxy Fit, Drop Shoulder"
              style={inputStyle}
            />
          </div>
        </div>

        <div>
          <label htmlFor="p-design" className="field-label" style={{ color: "var(--admin-text)" }}>
            Design &amp; Garment Details
          </label>
          <textarea
            id="p-design"
            rows={3}
            value={designNotes}
            onChange={(e) => setDesignNotes(e.target.value)}
            placeholder="Describe print/embroidery, collar ribbing, stitching, care instructions..."
            required
            style={{ ...inputStyle, minHeight: "88px", resize: "vertical" }}
          />
        </div>

        {/* Product Images */}
        <div>
          <label htmlFor="p-images" className="field-label" style={{ color: "var(--admin-text)" }}>
            Product Photos (Upload File or Paste External Image URL)
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "10px" }}>
            <input
              id="p-images"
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
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddImageUrl();
                  }
                }}
                placeholder="https://example.com/streetwear-tee.jpg"
                style={inputStyle}
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="btn"
                style={{ backgroundColor: "var(--admin-border)", color: "var(--admin-text)", whiteSpace: "nowrap" }}
              >
                Add Image URL
              </button>
            </div>
          </div>
          {uploadingImage && (
            <p style={{ fontSize: "12px", color: "var(--admin-muted)", marginTop: "6px" }}>Uploading image...</p>
          )}
          {imageUrls.length > 0 && (
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "10px" }}>
              {imageUrls.map((url, idx) => (
                <div
                  key={url}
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
                  <img src={url} alt={`Preview ${idx + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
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

        {/* Colors */}
        <div>
          <label htmlFor="p-color" className="field-label" style={{ color: "var(--admin-text)" }}>
            Colors
          </label>
          <div style={{ display: "flex", gap: "8px", marginBottom: "10px", maxWidth: "380px" }}>
            <input
              id="p-color"
              value={colorInput}
              onChange={(e) => setColorInput(e.target.value)}
              placeholder="e.g., Bone, Charcoal, Olive"
              style={inputStyle}
            />
            <button
              type="button"
              onClick={handleAddColor}
              className="btn"
              style={{ backgroundColor: "var(--admin-border)", color: "var(--admin-text)", whiteSpace: "nowrap" }}
            >
              Add Color
            </button>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {colors.map((c) => (
              <span
                key={c}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "4px 10px",
                  borderRadius: "999px",
                  backgroundColor: "var(--admin-border)",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                {c}
                <button
                  type="button"
                  onClick={() => setColors((prev) => prev.filter((item) => item !== c))}
                  aria-label={`Remove color ${c}`}
                  style={{ color: "var(--admin-muted)", fontSize: "14px" }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Sizes & Stock */}
        <div>
          <span className="field-label" style={{ color: "var(--admin-text)" }}>
            Sizes &amp; Initial Stock (per color)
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

        {/* Featured on Homepage Toggle */}
        <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px", fontWeight: 600 }}>
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
          />
          Show on Home Page (Featured Drop)
        </label>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
          <button
            type="submit"
            disabled={submitting || uploadingImage}
            className="btn"
            style={{ backgroundColor: "var(--admin-accent)", color: "#ffffff", minWidth: "180px" }}
          >
            {submitting ? "Publishing..." : "Publish Clothing Post"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/admin/products")}
            className="btn"
            style={{ backgroundColor: "var(--admin-surface-alt)", color: "var(--admin-text)", border: "1px solid var(--admin-border)" }}
          >
            Cancel
          </button>
        </div>
      </form>
    </AdminShell>
  );
}
