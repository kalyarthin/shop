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
  // TEES (5)
  {
    slug: "studio-drop-shoulder-tee-chalk",
    name: "Studio Drop-Shoulder Tee — Chalk",
    category: "TEES",
    description:
      "Relaxed drop-shoulder jersey tee crafted from breathable 260 GSM combed cotton.",
    basePriceMmk: 31000,
    color: "Chalk",
    imageUrl:
      "https://images.unsplash.com/photo-1521498542256-5aeb47ba2b36?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "garment-washed-boxy-tee-stone",
    name: "Garment-Washed Boxy Tee — Stone",
    category: "TEES",
    description:
      "Enzyme-washed boxy tee with a soft vintage hand-feel and reinforced collar.",
    basePriceMmk: 34000,
    color: "Stone",
    imageUrl:
      "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "athletic-compression-knit-tee-onyx",
    name: "Performance Knit Tee — Onyx",
    category: "TEES",
    description:
      "Moisture-wicking stretch cotton blend tee cut for clean active layering.",
    basePriceMmk: 33000,
    color: "Onyx",
    imageUrl:
      "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "monochrome-everyday-tee-graphite",
    name: "Monochrome Everyday Tee — Graphite",
    category: "TEES",
    description:
      "Minimalist straight-hem tee in deep graphite for effortless daily wear.",
    basePriceMmk: 29000,
    color: "Graphite",
    imageUrl:
      "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "pique-knit-polo-tee-ivory",
    name: "Piqué Knit Polo Tee — Ivory",
    category: "TEES",
    description:
      "Textured cotton piqué polo tee with open collar and relaxed sleeves.",
    basePriceMmk: 39000,
    color: "Ivory",
    imageUrl:
      "https://images.unsplash.com/photo-1560298803-1d998f6b5249?auto=format&fit=crop&w=800&q=80",
  },

  // HOODIES (4)
  {
    slug: "heavyweight-pullover-hoodie-mocha",
    name: "Heavyweight Pullover Hoodie — Mocha",
    category: "HOODIES",
    description:
      "440 GSM brushed fleece hoodie with structured hood and tonal topstitching.",
    basePriceMmk: 74000,
    color: "Mocha",
    imageUrl:
      "https://images.unsplash.com/photo-1609873814058-a8928924184a?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "relaxed-street-hoodie-fog",
    name: "Relaxed Street Hoodie — Fog Grey",
    category: "HOODIES",
    description:
      "Unisex boxy fleece hoodie built with wide rib cuffs and dropped shoulders.",
    basePriceMmk: 69000,
    color: "Fog Grey",
    imageUrl:
      "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "urban-fleece-hoodie-terracotta",
    name: "Urban Fleece Hoodie — Terracotta",
    category: "HOODIES",
    description:
      "Warm fleece-lined pullover hoodie designed for crisp evening layering.",
    basePriceMmk: 71000,
    color: "Terracotta",
    imageUrl:
      "https://images.unsplash.com/photo-1580050557455-85b5f8591f11?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "atelier-zip-hoodie-cinder",
    name: "Atelier Zip Hoodie — Cinder",
    category: "HOODIES",
    description:
      "Two-way metal zip hoodie in washed heavyweight loopback French terry.",
    basePriceMmk: 76000,
    color: "Cinder",
    imageUrl:
      "https://images.unsplash.com/photo-1789687088144-079e2250cee1?auto=format&fit=crop&w=800&q=80",
  },

  // SWEATSHIRTS (4)
  {
    slug: "woolen-oversized-cardigan-oat",
    name: "Oversized Knit Cardigan — Oat",
    category: "SWEATSHIRTS",
    description:
      "Chunky ribbed wool-blend cardigan with relaxed sleeves and horn buttons.",
    basePriceMmk: 68000,
    color: "Oat",
    imageUrl:
      "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "preppy-cable-knit-vest-cream",
    name: "Cable-Knit Sweater Vest — Cream",
    category: "SWEATSHIRTS",
    description:
      "Structured V-neck knit vest crafted for crisp layering over poplin shirts.",
    basePriceMmk: 52000,
    color: "Cream",
    imageUrl:
      "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "heavy-knit-crewneck-sweater-olive",
    name: "Heavy Knit Crewneck — Moss Olive",
    category: "SWEATSHIRTS",
    description:
      "Soft mid-gauge cotton knit pullover with rolled collar and relaxed fit.",
    basePriceMmk: 62000,
    color: "Moss Olive",
    imageUrl:
      "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "studio-ribbed-pullover-espresso",
    name: "Studio Ribbed Pullover — Espresso",
    category: "SWEATSHIRTS",
    description:
      "Fine-ribbed mock-neck knit top with clean tailored shoulder seams.",
    basePriceMmk: 57000,
    color: "Espresso",
    imageUrl:
      "https://images.unsplash.com/photo-1488161628813-04466f872be2?auto=format&fit=crop&w=800&q=80",
  },

  // JACKETS (6)
  {
    slug: "vintage-wash-denim-trucker-jacket",
    name: "Vintage Wash Denim Jacket — Indigo",
    category: "JACKETS",
    description:
      "13.5 oz rigid cotton denim trucker jacket with copper rivets and chest pockets.",
    basePriceMmk: 118000,
    color: "Indigo",
    imageUrl:
      "https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "heritage-denim-chore-jacket-fade",
    name: "Heritage Denim Chore Jacket — Faded Blue",
    category: "JACKETS",
    description:
      "Boxy-cut utility denim jacket finished with contrast tobacco stitching.",
    basePriceMmk: 122000,
    color: "Faded Blue",
    imageUrl:
      "https://images.unsplash.com/photo-1516762689617-e1cffcef479d?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "oversized-linen-blazer-sand",
    name: "Oversized Linen Blazer — Warm Sand",
    category: "JACKETS",
    description:
      "Single-breasted breathable linen blazer with relaxed structured lapels.",
    basePriceMmk: 138000,
    color: "Warm Sand",
    imageUrl:
      "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "belted-trench-overcoat-taupe",
    name: "Belted Trench Coat — Taupe",
    category: "JACKETS",
    description:
      "Water-resistant gabardine trench coat with storm flap and waist tie.",
    basePriceMmk: 158000,
    color: "Taupe",
    imageUrl:
      "https://images.unsplash.com/photo-1533836683024-78f6568c4ce1?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "alpine-weatherproof-windbreaker-slate",
    name: "Weatherproof Windbreaker — Slate",
    category: "JACKETS",
    description:
      "Lightweight seam-sealed technical shell jacket for rain and wind protection.",
    basePriceMmk: 108000,
    color: "Slate",
    imageUrl:
      "https://images.unsplash.com/photo-1501503069356-3c6b82a17d89?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "tailored-atelier-jacket-charcoal",
    name: "Tailored Atelier Jacket — Charcoal",
    category: "JACKETS",
    description:
      "Clean boxy outerwear jacket with concealed placket and matte lining.",
    basePriceMmk: 129000,
    color: "Charcoal",
    imageUrl:
      "https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=800&q=80",
  },

  // SHIRTS (4)
  {
    slug: "brushed-flannel-overshirt-rust",
    name: "Brushed Flannel Overshirt — Rust Check",
    category: "SHIRTS",
    description:
      "Heavyweight brushed cotton flannel shirt designed for open or buttoned wear.",
    basePriceMmk: 59000,
    color: "Rust Check",
    imageUrl:
      "https://images.unsplash.com/photo-1616254828355-ca07bf256a59?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "breezy-linen-camp-shirt-ecru",
    name: "Relaxed Linen Camp Shirt — Ecru",
    category: "SHIRTS",
    description:
      "Breathable 100% European flax linen shirt with camp collar and chest pocket.",
    basePriceMmk: 55000,
    color: "Ecru",
    imageUrl:
      "https://images.unsplash.com/photo-1598137203904-a960b1ef5540?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "atelier-silk-blouse-ivory",
    name: "Draped Satin Shirt — Ivory",
    category: "SHIRTS",
    description:
      "Fluid matte-satin button shirt with French cuffs and relaxed drape.",
    basePriceMmk: 64000,
    color: "Ivory",
    imageUrl:
      "https://images.unsplash.com/photo-1495385794356-15371f348c31?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "cropped-resort-shirt-chalk",
    name: "Cropped Resort Shirt — Chalk",
    category: "SHIRTS",
    description:
      "Crisp cotton poplin resort shirt cut with boxy shoulders and clean hem.",
    basePriceMmk: 51000,
    color: "Chalk",
    imageUrl:
      "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=800&q=80",
  },

  // BOTTOMS (5)
  {
    slug: "slim-tapered-chino-trouser-stone",
    name: "Tapered Chino Trouser — Stone",
    category: "BOTTOMS",
    description:
      "Stretch cotton-twill chinos tailored for smart-casual everyday movement.",
    basePriceMmk: 66000,
    color: "Stone",
    imageUrl:
      "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "tactical-utility-cargo-pant-olive",
    name: "Utility Cargo Pant — Olive",
    category: "BOTTOMS",
    description:
      "Ripstop cotton cargo trousers with bellows pockets and adjustable ankle toggles.",
    basePriceMmk: 74000,
    color: "Olive",
    imageUrl:
      "https://images.unsplash.com/photo-1517445312882-bc9910d016b7?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "heavy-fleece-cuffed-jogger-ash",
    name: "Heavy Fleece Jogger — Ash",
    category: "BOTTOMS",
    description:
      "Relaxed French terry sweatpants with elasticated drawcord waist.",
    basePriceMmk: 58000,
    color: "Ash",
    imageUrl:
      "https://images.unsplash.com/photo-1550519163-78b4fa85c7c2?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "wide-leg-tailored-trouser-noir",
    name: "Wide-Leg Tailored Trouser — Noir",
    category: "BOTTOMS",
    description:
      "High-waisted wide-leg drape trousers with crisp front pleats.",
    basePriceMmk: 79000,
    color: "Noir",
    imageUrl:
      "https://images.unsplash.com/photo-1506629082955-511b1aa562c8?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "straight-fit-raw-denim-obsidian",
    name: "Straight-Fit Denim — Obsidian",
    category: "BOTTOMS",
    description:
      "Clean dark-wash straight denim engineered for structured everyday silhouettes.",
    basePriceMmk: 76000,
    color: "Obsidian",
    imageUrl:
      "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=800&q=80",
  },

  // SHORTS (3)
  {
    slug: "minimal-jersey-lounge-shorts-sage",
    name: "Jersey Lounge Shorts — Sage",
    category: "SHORTS",
    description:
      "Mid-thigh heavyweight cotton jersey shorts with deep side-seam pockets.",
    basePriceMmk: 38000,
    color: "Sage",
    imageUrl:
      "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "tailored-pleated-linen-shorts-sand",
    name: "Pleated Linen Shorts — Sand",
    category: "SHORTS",
    description:
      "Breathable linen-blend tailored shorts ideal for warm tropical days.",
    basePriceMmk: 44000,
    color: "Sand",
    imageUrl:
      "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "studio-cotton-drawstring-shorts-cream",
    name: "Studio Drawstring Shorts — Cream",
    category: "SHORTS",
    description:
      "Relaxed summer cotton shorts finished with raw-edge hem detailing.",
    basePriceMmk: 39000,
    color: "Cream",
    imageUrl:
      "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80",
  },

  // SETS (3)
  {
    slug: "botanical-summer-capsule-set",
    name: "Summer Capsule Two-Piece — Botanical",
    category: "SETS",
    description:
      "Lightweight breathable cotton co-ord ensemble crafted for warm-weather ease.",
    basePriceMmk: 89000,
    color: "Botanical",
    imageUrl:
      "https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "atelier-knit-co-ord-set-oatmeal",
    name: "Atelier Knit Co-ord Set — Oatmeal",
    category: "SETS",
    description:
      "Matched ribbed knit top and relaxed lounge pants in soft combed cotton.",
    basePriceMmk: 94000,
    color: "Oatmeal",
    imageUrl:
      "https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "monochrome-tailored-suit-set-slate",
    name: "Monochrome Suiting Set — Slate",
    category: "SETS",
    description:
      "Relaxed single-breasted jacket and matching straight-leg trouser set.",
    basePriceMmk: 165000,
    color: "Slate",
    imageUrl:
      "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&w=800&q=80",
  },

  // ACCESSORIES (6)
  {
    slug: "everyday-canvas-tote-natural",
    name: "Heavyweight Canvas Tote — Natural",
    category: "ACCESSORIES",
    description:
      "16 oz organic cotton canvas carryall with reinforced webbing straps.",
    basePriceMmk: 28000,
    color: "Natural",
    imageUrl:
      "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "structured-leather-crossbody-tan",
    name: "Structured Leather Bag — Warm Tan",
    category: "ACCESSORIES",
    description:
      "Minimalist pebble-grain leather crossbody bag with brushed brass clasp.",
    basePriceMmk: 92000,
    color: "Warm Tan",
    imageUrl:
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "minimalist-commuter-backpack-black",
    name: "Commuter Utility Backpack — Black",
    category: "ACCESSORIES",
    description:
      "Water-resistant matte nylon daypack with padded 16-inch laptop sleeve.",
    basePriceMmk: 85000,
    color: "Black",
    imageUrl:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "atelier-acetate-sunglasses-tortoise",
    name: "Acetate Frame Sunglasses — Tortoise",
    category: "ACCESSORIES",
    description:
      "Hand-finished cellulose acetate sunglasses with UV400 tinted lenses.",
    basePriceMmk: 46000,
    color: "Tortoise",
    imageUrl:
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "ribbed-merino-beanie-charcoal",
    name: "Ribbed Knit Beanie — Charcoal",
    category: "ACCESSORIES",
    description:
      "Soft double-cuff fisherman beanie in breathable combed wool blend.",
    basePriceMmk: 22000,
    color: "Charcoal",
    imageUrl:
      "https://images.unsplash.com/photo-1772927253232-91fb2e5c30b0?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "pebbled-leather-satchel-espresso",
    name: "Pebbled Leather Satchel — Espresso",
    category: "ACCESSORIES",
    description:
      "Compact everyday shoulder satchel with detachable strap and zip pocket.",
    basePriceMmk: 88000,
    color: "Espresso",
    imageUrl:
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80",
  },
];

const DEFAULT_SIZE_GUIDE = {
  S: { chest: "110 cm", length: "69 cm", shoulder: "52 cm" },
  M: { chest: "116 cm", length: "72 cm", shoulder: "55 cm" },
  L: { chest: "122 cm", length: "75 cm", shoulder: "58 cm" },
  XL: { chest: "128 cm", length: "78 cm", shoulder: "61 cm" },
};

async function main() {
  if (PRODUCTS.length !== 40) {
    throw new Error(`Expected 40 products, got ${PRODUCTS.length}`);
  }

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
      const sku = `FC2-${String(idx + 1).padStart(2, "0")}-${item.category.slice(0, 3)}-${size}`;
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
    console.error("Failed to seed next 40 Unsplash posts:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
