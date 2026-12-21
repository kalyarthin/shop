import { z } from "zod";

export const MYANMAR_PHONE_REGEX = /^09\d{7,9}$/;

export function normalizeMyanmarPhone(raw: string): string {
  const digits = raw.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+9509")) return "09" + digits.slice(5);
  if (digits.startsWith("+959")) return "09" + digits.slice(4);
  if (digits.startsWith("9509")) return "09" + digits.slice(4);
  if (digits.startsWith("959")) return "09" + digits.slice(3);
  if (digits.startsWith("9") && digits.length >= 8 && digits.length <= 10) return "0" + digits;
  return digits;
}

export const REGIONS = ["YANGON", "MANDALAY", "OTHER"] as const;
export type DeliveryRegion = (typeof REGIONS)[number];

export const DELIVERY_FEES_MMK: Record<DeliveryRegion, number> = {
  YANGON: 2500,
  MANDALAY: 3500,
  OTHER: 4500,
};

export function getDeliveryFeeMmk(region: DeliveryRegion): number {
  return DELIVERY_FEES_MMK[region];
}

export const createOrderSchema = z
  .object({
    customerName: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    customerPhone: z
      .string()
      .trim()
      .regex(MYANMAR_PHONE_REGEX, "Enter a valid Myanmar phone (e.g., 09791234567)"),
    region: z.enum(REGIONS),
    township: z.string().trim().min(2, "Township is required").max(80),
    streetAddress: z.string().trim().min(5, "Street address is required").max(250),
    paymentMethod: z.enum(["COD", "KBZPAY", "WAVEPAY"]),
    paymentRef: z.string().trim().max(60).optional(),
    slipObjectKey: z.string().trim().max(255).optional(),
    items: z
      .array(
        z.object({
          variantId: z.string().uuid("Invalid variant ID"),
          quantity: z.number().int().min(1).max(20),
        })
      )
      .min(1, "Cart must contain at least one item")
      .max(20),
  })
  .superRefine((data, ctx) => {
    if (data.paymentMethod !== "COD" && !data.slipObjectKey && !data.paymentRef) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["slipObjectKey"],
        message: "Upload a payment slip or provide the transaction ID for KBZPay/WavePay",
      });
    }
  });

export const trackOrderSchema = z.object({
  orderCode: z.string().trim().min(4).max(32),
  customerPhone: z.string().trim().regex(MYANMAR_PHONE_REGEX, "Invalid Myanmar phone format"),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6).max(128),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(["CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"]),
  note: z.string().trim().max(300).optional(),
});

export const updateVariantSchema = z
  .object({
    stock: z.number().int().min(0, "Stock cannot be negative").max(10000).optional(),
    priceOverrideMmk: z.number().int().min(1000).max(10000000).nullable().optional(),
  })
  .refine((data) => data.stock !== undefined || data.priceOverrideMmk !== undefined, {
    message: "Provide at least stock or priceOverrideMmk",
  });

export const updateProductSchema = z
  .object({
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => data.isFeatured !== undefined || data.isActive !== undefined, {
    message: "Provide at least isFeatured or isActive",
  });

export const CLOTHING_CATEGORIES = [
  "TEES",
  "HOODIES",
  "SWEATSHIRTS",
  "JACKETS",
  "SHIRTS",
  "BOTTOMS",
  "SHORTS",
  "SETS",
  "ACCESSORIES",
] as const;

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must use lowercase letters, numbers, and hyphens"),
  category: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_]/g, "_")),
  description: z.string().trim().min(5, "Description is required").max(2000),
  basePriceMmk: z.number().int().min(1000, "Price must be at least 1,000 Ks").max(10000000),
  imageUrls: z
    .array(
      z
        .string()
        .trim()
        .refine(
          (val) => val.startsWith("/") || /^https?:\/\/.+/i.test(val),
          "Must be a valid relative path or http(s) image URL"
        )
    )
    .max(6)
    .default([]),
  isFeatured: z.boolean().default(true),
  isActive: z.boolean().default(true),
  sizeGuide: z
    .object({
      unit: z.string().default("inches"),
      modelNote: z.string().default("Relaxed unisex boxy fit."),
      rows: z
        .array(
          z.object({
            size: z.string(),
            chest: z.string(),
            length: z.string(),
            shoulder: z.string(),
          })
        )
        .default([]),
    })
    .optional(),
  variants: z
    .array(
      z.object({
        color: z.string().trim().min(1, "Color is required").max(50),
        size: z.string().trim().min(1, "Size is required").max(16),
        stock: z.number().int().min(0).max(10000),
        sku: z.string().trim().min(2).max(64).optional(),
      })
    )
    .min(1, "Add at least one color and size variant"),
});

export const createCategorySchema = z.object({
  label: z.string().trim().min(2, "Category name must be at least 2 characters").max(50),
  key: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_]+$/, "Key must be uppercase letters, numbers, or underscores")
    .optional(),
});

export const updateCategorySchema = z
  .object({
    label: z.string().trim().min(2).max(50).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => d.label !== undefined || d.isActive !== undefined, {
    message: "Provide label or isActive",
  });

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid email address (e.g., name@gmail.com)").max(150),
  phone: z
    .string()
    .trim()
    .transform((v) => normalizeMyanmarPhone(v))
    .pipe(
      z
        .string()
        .regex(MYANMAR_PHONE_REGEX, "Enter a valid Myanmar phone (e.g., 09 791 234 567)")
    ),
  avatarUrl: z
    .string()
    .trim()
    .refine(
      (val) => val.startsWith("/uploads/avatars/") || /^https?:\/\/.+/i.test(val),
      "Invalid profile photo URL"
    )
    .optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include at least 1 uppercase letter")
    .regex(/[a-z]/, "Password must include at least 1 lowercase letter")
    .regex(/\d/, "Password must include at least 1 number"),
});

export const customerLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required").max(128),
});
