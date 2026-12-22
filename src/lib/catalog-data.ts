import { prisma } from "./prisma";

export interface StoreVariant {
  id: string;
  sku: string;
  color: string;
  size: string;
  priceOverrideMmk: number | null;
  stock: number;
}

export interface SizeGuideData {
  unit: string;
  modelNote: string;
  rows: Array<{ size: string; chest: string; length: string; shoulder: string }>;
}

export interface StoreProduct {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  basePriceMmk: number;
  imageUrls: string[];
  sizeGuide: SizeGuideData;
  variants: StoreVariant[];
}

const DEFAULT_SIZE_GUIDE: SizeGuideData = {
  unit: "inches",
  modelNote: "Model is 5'9\" (175 cm), 65 kg wearing Size L.",
  rows: [
    { size: "XS", chest: "40", length: "26", shoulder: "19.5" },
    { size: "S", chest: "42", length: "27", shoulder: "20.5" },
    { size: "M", chest: "44", length: "28", shoulder: "21.5" },
    { size: "L", chest: "46", length: "29", shoulder: "22.5" },
    { size: "XL", chest: "48", length: "30", shoulder: "23.5" },
    { size: "XXL", chest: "50", length: "31", shoulder: "24.5" },
  ],
};

function normalizeSizeGuide(raw: unknown): SizeGuideData {
  if (raw && typeof raw === "object") {
    const candidate = raw as Partial<SizeGuideData>;
    if (Array.isArray(candidate.rows)) {
      return {
        unit: typeof candidate.unit === "string" ? candidate.unit : DEFAULT_SIZE_GUIDE.unit,
        modelNote:
          typeof candidate.modelNote === "string"
            ? candidate.modelNote
            : DEFAULT_SIZE_GUIDE.modelNote,
        rows: candidate.rows,
      };
    }
  }
  return DEFAULT_SIZE_GUIDE;
}

export async function getFeaturedProducts(
  limit = 9
): Promise<{ items: StoreProduct[]; hasMore: boolean }> {
  try {
    const rows = await prisma.product.findMany({
      where: { isActive: true, isFeatured: true },
      orderBy: [{ createdAt: "desc" }],
      take: limit + 1,
      include: {
        variants: {
          orderBy: [{ color: "asc" }, { size: "asc" }],
        },
      },
    });

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;

    return {
      hasMore,
      items: sliced.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        category: p.category,
        description: p.description,
        basePriceMmk: p.basePriceMmk,
        imageUrls: p.imageUrls,
        sizeGuide: normalizeSizeGuide(p.sizeGuide),
        variants: p.variants,
      })),
    };
  } catch {
    return { items: [], hasMore: false };
  }
}

export async function getStoreProducts(category?: string, sort?: string): Promise<StoreProduct[]> {
  try {
    const upperCat = category?.toUpperCase();
    const where =
      upperCat && upperCat !== "ALL"
        ? { isActive: true, category: upperCat }
        : { isActive: true };

    const orderBy =
      sort === "price_asc"
        ? [{ basePriceMmk: "asc" as const }]
        : sort === "price_desc"
          ? [{ basePriceMmk: "desc" as const }]
          : [{ createdAt: "desc" as const }];

    const rows = await prisma.product.findMany({
      where,
      orderBy,
      include: {
        variants: {
          orderBy: [{ color: "asc" }, { size: "asc" }],
        },
      },
    });

    return rows.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      description: p.description,
      basePriceMmk: p.basePriceMmk,
      imageUrls: p.imageUrls,
      sizeGuide: normalizeSizeGuide(p.sizeGuide),
      variants: p.variants,
    }));
  } catch {
    // Graceful fallback when DATABASE_URL is not yet provisioned during initial build/preview
    return [];
  }
}

export async function getStoreProductBySlug(slug: string): Promise<StoreProduct | null> {
  try {
    const p = await prisma.product.findFirst({
      where: { slug, isActive: true },
      include: {
        variants: {
          orderBy: [{ color: "asc" }, { size: "asc" }],
        },
      },
    });
    if (!p) return null;
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      description: p.description,
      basePriceMmk: p.basePriceMmk,
      imageUrls: p.imageUrls,
      sizeGuide: normalizeSizeGuide(p.sizeGuide),
      variants: p.variants,
    };
  } catch {
    return null;
  }
}
