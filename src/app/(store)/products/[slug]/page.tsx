import Link from "next/link";
import { notFound } from "next/navigation";
import { getStoreProductBySlug } from "@/lib/catalog-data";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getStoreProductBySlug(slug);

  if (!product) {
    notFound();
  }

  return (
    <main className="container" style={{ paddingTop: "24px", paddingBottom: "72px" }}>
      <Link
        href="/shop"
        style={{
          display: "inline-block",
          fontSize: "13px",
          color: "var(--text-secondary)",
          marginBottom: "18px",
        }}
      >
        ← Back to Shop
      </Link>

      <ProductDetailClient product={product} />
    </main>
  );
}
