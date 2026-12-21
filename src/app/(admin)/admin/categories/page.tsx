"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";

interface CategoryRow {
  id: string;
  key: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
}

export default function AdminCategoriesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [newLabel, setNewLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/categories");
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to load categories.");
      setCategories(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading categories.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: newLabel.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to create category.");
      setNewLabel("");
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creating category.");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (cat: CategoryRow) => {
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message ?? "Failed to update category.");
      }
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error updating category.");
    }
  };

  const deleteCategory = async (cat: CategoryRow) => {
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/categories/${cat.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message ?? "Failed to delete category.");
      }
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error deleting category.");
    }
  };

  return (
    <AdminShell
      title="Clothing Categories"
      subtitle="Add, hide, or manage clothing categories shown in Create Post and Storefront filters."
    >
      <form
        onSubmit={handleCreate}
        style={{
          backgroundColor: "var(--admin-surface)",
          border: "1px solid var(--admin-border)",
          borderRadius: "8px",
          padding: "18px",
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        <input
          type="text"
          aria-label="New category name"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="e.g., Denim Jackets, Cargo Pants, Caps"
          required
          style={{
            flex: 1,
            minWidth: "220px",
            minHeight: "42px",
            padding: "8px 12px",
            borderRadius: "4px",
            border: "1px solid var(--admin-border)",
            backgroundColor: "var(--admin-surface-alt)",
            color: "var(--admin-text)",
            fontSize: "14px",
          }}
        />
        <button
          type="submit"
          disabled={submitting}
          className="btn"
          style={{ backgroundColor: "var(--admin-accent)", color: "#ffffff" }}
        >
          {submitting ? "Adding..." : "+ Add Category"}
        </button>
      </form>

      {error && (
        <p role="alert" style={{ color: "#f87171", fontSize: "13px", marginBottom: "14px" }}>
          {error}
        </p>
      )}

      {loading ? (
        <p style={{ color: "var(--admin-muted)", fontSize: "14px" }}>Loading categories...</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {categories.map((cat) => (
            <div
              key={cat.id}
              style={{
                backgroundColor: "var(--admin-surface)",
                border: "1px solid var(--admin-border)",
                borderRadius: "8px",
                padding: "14px 16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontWeight: 700, fontSize: "15px" }}>{cat.label}</span>
                  <span className="mono" style={{ fontSize: "11px", color: "#71717a" }}>
                    {cat.key}
                  </span>
                  {!cat.isActive && (
                    <span
                      style={{
                        fontSize: "11px",
                        padding: "2px 6px",
                        borderRadius: "4px",
                        backgroundColor: "var(--admin-border)",
                        color: "var(--admin-muted)",
                      }}
                    >
                      Hidden
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => toggleActive(cat)}
                  className="btn"
                  style={{
                    minHeight: "36px",
                    padding: "6px 12px",
                    backgroundColor: "var(--admin-border)",
                    color: "var(--admin-text)",
                  }}
                >
                  {cat.isActive ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteCategory(cat)}
                  className="btn btn-danger"
                  style={{ minHeight: "36px", padding: "6px 12px" }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
