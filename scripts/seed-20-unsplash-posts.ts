import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { ensureDefaultCategories } from "../src/lib/categories";

const prisma = new PrismaClient();

interface SeedProductInput {
  slug: string;
  name: string;
  category: string;
  description: string;
  basePriceMmk: number;
  color: string;
  imageUrl: string;
}

const PRODUCTS: SeedProductInput[] = [
  {
    slug: "essential-heavyweight-tee-white",
    name: "Essential Heavyweight Tee — Optic White",
    category: "TEES",
    description:
      "280 GSM combed heavyweight cotton with a relaxed boxy drape and ribbed collar.",
    basePriceMmk: 32000,
    color: "Optic White",
    imageUrl:
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "washed-charcoal-oversized-tee",
    name: "Washed Oversized Tee — Charcoal",
    category: "TEES",
    description:
      "Garment-dyed boxy silhouette crafted for breathable everyday layering.",
    basePriceMmk: 35000,
    color: "Charcoal",
    imageUrl:
      "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "ribbed-knit-crewneck-tee-sand",
    name: "Textured Knit Tee — Warm Sand",
    category: "TEES",
    description:
      "Midweight textured cotton knit tee with dropped shoulders and clean hem.",
    basePriceMmk: 38000,
    color: "Warm Sand",
    imageUrl:
      "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "studio-fleece-hoodie-ash",
    name: "Studio Fleece Hoodie — Heather Ash",
    category: "HOODIES",
    description:
      "420 GSM brushed French terry hoodie with double-lined hood and kangaroo pocket.",
    basePriceMmk: 68000,
    color: "Heather Ash",
    imageUrl:
      "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "boxy-pullover-hoodie-bone",
    name: "Boxy Pullover Hoodie — Bone",
    category: "HOODIES",
    description:
      "Relaxed unisex hoodie finished with heavyweight rib cuffs and minimal branding.",
    basePriceMmk: 72000,
    color: "Bone",
    imageUrl:
      "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "atelier-crewneck-sweatshirt-slate",
    name: "Atelier Crewneck Sweatshirt — Slate",
    category: "SWEATSHIRTS",
    description:
      "Soft brushed interior sweatshirt cut with a structured boxy torso.",
    basePriceMmk: 58000,
    color: "Slate",
    imageUrl:
      "https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "heavy-loopback-sweatshirt-obsidian",
    name: "Heavy Loopback Sweatshirt — Obsidian",
    category: "SWEATSHIRTS",
    description:
      "All-season loopback cotton pullover designed for clean monochrome outfits.",
    basePriceMmk: 59000,
    color: "Obsidian",
    imageUrl:
      "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "moto-leather-cropped-jacket-black",
    name: "Cropped Moto Jacket — Matte Black",
    category: "JACKETS",
    description:
      "Structured outerwear piece with silver hardware and satin-lined interior.",
    basePriceMmk: 135000,
    color: "Matte Black",
    imageUrl:
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "tailored-wool-overcoat-camel",
    name: "Tailored Wool Overcoat — Camel",
    category: "JACKETS",
    description:
      "Relaxed-fit longline coat with notched lapels and deep welt pockets.",
    basePriceMmk: 145000,
    color: "Camel",
    imageUrl:
      "https://images.unsplash.com/photo-1548883354-7622d03aca27?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "minimalist-utility-jacket-stone",
    name: "Minimalist Utility Jacket — Stone",
    category: "JACKETS",
    description:
      "Water-repellent cotton-nylon shell jacket built for transitional weather.",
    basePriceMmk: 112000,
    color: "Stone",
    imageUrl:
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "crisp-poplin-button-shirt-white",
    name: "Crisp Poplin Button Shirt — White",
    category: "SHIRTS",
    description:
      "Relaxed tailored poplin shirt with mother-of-pearl style buttons and curved hem.",
    basePriceMmk: 54000,
    color: "White",
    imageUrl:
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "oxford-overshirt-sky-stripe",
    name: "Relaxed Oxford Shirt — Pale Blue",
    category: "SHIRTS",
    description:
      "Breathable woven Oxford cotton shirt ideal solo or layered over a tee.",
    basePriceMmk: 56000,
    color: "Pale Blue",
    imageUrl:
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "wide-leg-selvedge-denim-indigo",
    name: "Wide-Leg Denim — Vintage Indigo",
    category: "BOTTOMS",
    description:
      "13 oz cotton denim cut in a relaxed straight-wide leg with subtle wash.",
    basePriceMmk: 78000,
    color: "Vintage Indigo",
    imageUrl:
      "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "pleated-twill-trouser-khaki",
    name: "Pleated Twill Trouser — Warm Khaki",
    category: "BOTTOMS",
    description:
      "Single-pleat tailored cotton twill trousers with tapered ankle drape.",
    basePriceMmk: 69000,
    color: "Warm Khaki",
    imageUrl:
      "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "washed-denim-street-shorts-blue",
    name: "Relaxed Utility Shorts — Washed Blue",
    category: "SHORTS",
    description:
      "Above-the-knee relaxed shorts crafted from soft enzyme-washed cotton.",
    basePriceMmk: 42000,
    color: "Washed Blue",
    imageUrl:
      "https://images.unsplash.com/photo-1591195853828-11db59a44f6b?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "studio-lounge-co-ord-set-ochre",
    name: "Studio Lounge Co-ord Set — Ochre",
    category: "SETS",
    description:
      "Matching relaxed top and wide-leg bottoms in breathable soft-touch jersey.",
    basePriceMmk: 88000,
    color: "Ochre",
    imageUrl:
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "minimal-tailored-two-piece-cream",
    name: "Tailored Two-Piece Set — Cream",
    category: "SETS",
    description:
      "Coordinated capsule set designed for effortless smart-casual styling.",
    basePriceMmk: 96000,
    color: "Cream",
    imageUrl:
      "https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "washed-twill-dad-cap-black",
    name: "Washed Twill Cap — Onyx",
    category: "ACCESSORIES",
    description:
      "Six-panel unstructured cotton twill cap with tonal metal buckle strap.",
    basePriceMmk: 24000,
    color: "Onyx",
    imageUrl:
      "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "structured-everyday-tote-espresso",
    name: "Structured Carryall Tote — Espresso",
    category: "ACCESSORIES",
    description:
      "Minimalist everyday shoulder bag with reinforced handles and interior pocket.",
    basePriceMmk: 65000,
    color: "Espresso",
    imageUrl:
      "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "capsule-wardrobe-tee-pack-neutral",
    name: "Capsule Wardrobe Tee — Neutral Pack",
    category: "TEES",
    description:
      "Signature heavyweight cotton crew tee in timeless neutral earth tones.",
    basePriceMmk: 36000,
    color: "Neutral",
    imageUrl:
      "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?auto=format&fit=crop&w=800&q=80",
  },
];

const DEFAULT_SIZE_GUIDE = {
  S: { chest: "110 cm", length: "69 cm", shoulder: "52 cm" },
  M: { chest: "116 cm", length: "72 cm", shoulder: "55 cm" },
  L: { chest: "122 cm", length: "75 cm", shoulder: "58 cm" },
  XL: { chest: "128 cm", length: "78 cm", shoulder: "61 cm" },
};

async function main() {
  await ensureDefaultCategories();

  const sizes = ["S", "M", "L", "XL"] as const;

  for (const [idx, item] of PRODUCTS.entries()) {
    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        category: item.category,
        description: item.description,
        basePriceMmk: item.basePriceMmk,
        sizeGuide: DEFAULT_SIZE_GUIDE,
        imageUrls: [item.imageUrl],
        isActive: true,
        isFeatured: true,
      },
      create: {
        slug: item.slug,
        name: item.name,
        category: item.category,
        description: item.description,
        basePriceMmk: item.basePriceMmk,
        sizeGuide: DEFAULT_SIZE_GUIDE,
        imageUrls: [item.imageUrl],
        isActive: true,
        isFeatured: true,
      },
    });

    for (const size of sizes) {
      const sku = `FC-${String(idx + 1).padStart(2, "0")}-${item.category.slice(0, 3)}-${size}`;
      await prisma.productVariant.upsert({
        where: { sku },
        update: {
          productId: product.id,
          color: item.color,
          size,
          stock: 15,
        },
        create: {
          productId: product.id,
          sku,
          color: item.color,
          size,
          stock: 15,
        },
      });
    }
  }

  const totalProducts = await prisma.product.count({ where: { isActive: true } });
  const featuredProducts = await prisma.product.count({
    where: { isActive: true, isFeatured: true },
  });

  console.log(
    JSON.stringify({
      seededCount: PRODUCTS.length,
      totalActiveProducts: totalProducts,
      totalFeaturedProducts: featuredProducts,
    }),
  );
}

main()
  .catch((err) => {
    console.error("Failed to seed 20 Unsplash posts:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
