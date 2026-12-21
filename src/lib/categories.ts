import { prisma } from "./prisma";

export interface CategoryRecord {
  id: string;
  key: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
}

export const DEFAULT_CATEGORIES: Array<{ key: string; label: string; sortOrder: number }> = [
  { key: "TEES", label: "Tees", sortOrder: 1 },
  { key: "HOODIES", label: "Hoodies", sortOrder: 2 },
  { key: "SWEATSHIRTS", label: "Sweatshirts", sortOrder: 3 },
  { key: "JACKETS", label: "Jackets & Outerwear", sortOrder: 4 },
  { key: "SHIRTS", label: "Shirts", sortOrder: 5 },
  { key: "BOTTOMS", label: "Trousers & Bottoms", sortOrder: 6 },
  { key: "SHORTS", label: "Shorts", sortOrder: 7 },
  { key: "SETS", label: "Co-ord Sets", sortOrder: 8 },
  { key: "ACCESSORIES", label: "Accessories", sortOrder: 9 },
];

export async function ensureDefaultCategories(): Promise<void> {
  const count = await prisma.categoryItem.count();
  if (count === 0) {
    await prisma.categoryItem.createMany({
      data: DEFAULT_CATEGORIES,
      skipDuplicates: true,
    });
  }
}

export async function getActiveCategories(): Promise<CategoryRecord[]> {
  try {
    await ensureDefaultCategories();
    return await prisma.categoryItem.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, key: true, label: true, sortOrder: true, isActive: true },
    });
  } catch {
    return DEFAULT_CATEGORIES.map((c, idx) => ({
      id: `default-${idx}`,
      key: c.key,
      label: c.label,
      sortOrder: c.sortOrder,
      isActive: true,
    }));
  }
}
