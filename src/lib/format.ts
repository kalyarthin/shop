export function formatMmk(amount: number): string {
  return `${amount.toLocaleString("en-US")} Ks`;
}

export function formatDisplayName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatCategoryLabel(category: string): string {
  const map: Record<string, string> = {
    TEES: "Tees",
    HOODIES: "Hoodies",
    SWEATSHIRTS: "Sweatshirts",
    JACKETS: "Jackets & Outerwear",
    SHIRTS: "Shirts",
    BOTTOMS: "Trousers & Bottoms",
    SHORTS: "Shorts",
    SETS: "Co-ord Sets",
    ACCESSORIES: "Accessories",
  };
  return map[category.toUpperCase()] ?? category;
}

export function formatOrderStatusLabel(status: string): string {
  const map: Record<string, string> = {
    PENDING: "Pending Payment",
    PENDING_VERIFICATION: "Pending Verification",
    PAYMENT_VERIFYING: "Payment Verifying",
    PAID: "Paid",
    REJECTED: "Payment Rejected",
    CONFIRMED: "Confirmed",
    SHIPPED: "Shipped",
    DELIVERED: "Delivered",
    CANCELLED: "Cancelled",
  };
  return map[status] ?? status;
}
