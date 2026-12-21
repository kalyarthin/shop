import { PrismaClient, AdminRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@rawform.mm";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash,
      role: AdminRole.OWNER,
    },
  });

  const products = [
    {
      slug: "heavyweight-boxy-tee-black",
      name: "Heavyweight Boxy Tee — Washed Black",
      category: "TEES",
      description:
        "280 GSM combed cotton jersey with a relaxed drop-shoulder boxy cut tailored for Myanmar weather.",
      basePriceMmk: 38000,
      isFeatured: true,
      imageUrls: ["/images/boxy-tee-black-1.jpg", "/images/boxy-tee-black-2.jpg"],
      sizeGuide: {
        unit: "inches",
        modelNote: "Model is 5'9\" (175 cm), 65 kg wearing Size L.",
        rows: [
          { size: "S", chest: "42", length: "27", shoulder: "20.5" },
          { size: "M", chest: "44", length: "28", shoulder: "21.5" },
          { size: "L", chest: "46", length: "29", shoulder: "22.5" },
          { size: "XL", chest: "48", length: "30", shoulder: "23.5" },
        ],
      },
      variants: [
        { sku: "RF-TEE-BLK-S", color: "Washed Black", size: "S", stock: 8 },
        { sku: "RF-TEE-BLK-M", color: "Washed Black", size: "M", stock: 10 },
        { sku: "RF-TEE-BLK-L", color: "Washed Black", size: "L", stock: 6 },
        { sku: "RF-TEE-BLK-XL", color: "Washed Black", size: "XL", stock: 0 },
      ],
    },
    {
      slug: "raw-edge-oversized-tee-bone",
      name: "Raw Edge Oversized Tee — Bone",
      category: "TEES",
      description:
        "Soft-washed 260 GSM heavyweight cotton in warm bone with subtle tonal neck ribbing.",
      basePriceMmk: 35000,
      imageUrls: ["/images/raw-tee-bone-1.jpg"],
      sizeGuide: {
        unit: "inches",
        modelNote: "Model is 5'7\" (170 cm), 56 kg wearing Size M.",
        rows: [
          { size: "S", chest: "42", length: "27", shoulder: "20.5" },
          { size: "M", chest: "44", length: "28", shoulder: "21.5" },
          { size: "L", chest: "46", length: "29", shoulder: "22.5" },
          { size: "XL", chest: "48", length: "30", shoulder: "23.5" },
        ],
      },
      variants: [
        { sku: "RF-TEE-BNE-S", color: "Bone", size: "S", stock: 5 },
        { sku: "RF-TEE-BNE-M", color: "Bone", size: "M", stock: 7 },
        { sku: "RF-TEE-BNE-L", color: "Bone", size: "L", stock: 2 },
        { sku: "RF-TEE-BNE-XL", color: "Bone", size: "XL", stock: 4 },
      ],
    },
    {
      slug: "drop-shoulder-hoodie-charcoal",
      name: "420GSM Drop-Shoulder Hoodie — Charcoal",
      category: "HOODIES",
      description:
        "Double-lined hood, no drawstrings, structured 420 GSM French terry for clean minimalist layering.",
      basePriceMmk: 68000,
      imageUrls: ["/images/hoodie-charcoal-1.jpg"],
      sizeGuide: {
        unit: "inches",
        modelNote: "Model is 5'10\" (178 cm), 70 kg wearing Size L.",
        rows: [
          { size: "S", chest: "46", length: "26.5", shoulder: "22" },
          { size: "M", chest: "48", length: "27.5", shoulder: "23" },
          { size: "L", chest: "50", length: "28.5", shoulder: "24" },
          { size: "XL", chest: "52", length: "29.5", shoulder: "25" },
        ],
      },
      variants: [
        { sku: "RF-HDY-CHR-S", color: "Charcoal", size: "S", stock: 0 },
        { sku: "RF-HDY-CHR-M", color: "Charcoal", size: "M", stock: 4 },
        { sku: "RF-HDY-CHR-L", color: "Charcoal", size: "L", stock: 5 },
        { sku: "RF-HDY-CHR-XL", color: "Charcoal", size: "XL", stock: 2 },
      ],
    },
  ];

  for (const item of products) {
    const { variants, ...productData } = item;
    await prisma.product.upsert({
      where: { slug: item.slug },
      update: {},
      create: {
        ...productData,
        variants: {
          create: variants,
        },
      },
    });
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
