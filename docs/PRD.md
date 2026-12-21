# PRD: Minimalist Unisex Streetwear Store (`Shop`)

- **Status**: Draft (MVP Scoping)
- **Owner**: Product / Founder
- **Target Release**: v1.0 Real Launch MVP (Myanmar Market)
- **Tech Stack**: Next.js (App Router) + TypeScript

---

## 1. Problem Statement

Young urban buyers in Myanmar (ages 18–30) who want clean, minimalist unisex streetwear (oversized tees, heavyweight hoodies) currently buy mostly through Facebook Pages, Instagram, and TikTok DMs. That workflow causes friction on both sides:

- **For buyers**: Slow DM replies to check if a size/color is still in stock, unclear oversized fit measurements, and repetitive back-and-forth to send delivery details and KBZPay/WavePay screenshots.
- **For the brand owner**: Hours spent manually answering "size available?", losing track of payment slips in chat threads, accidental overselling of limited-run sizes, and no single source of truth for order status.

**Why now**: Launching a dedicated single-brand Next.js storefront replaces DM-based ordering with a self-serve catalog, real-time variant stock, localized Myanmar checkout (COD + KBZPay/WavePay slip upload), and a lightweight admin verification queue—enabling real sales from day one.

---

## 2. Target Users & Jobs-to-be-Done

| Persona / Segment | Core Job-to-be-Done | Current Workaround & Pain |
| :--- | :--- | :--- |
| **Urban Streetwear Buyer** (18–30, mobile-first, Yangon/Mandalay/major towns) | Quickly find a minimalist piece in the right oversized fit, verify it is in stock, and order in under 3 minutes using COD or KBZPay/WavePay. | Messaging Facebook/IG pages, waiting hours for stock confirmation, guessing sizing, and sending screenshots in chat. |
| **Brand Owner / Store Admin** | Publish product drops with exact size/color stock, verify incoming KBZPay/WavePay transfers safely, and dispatch orders without overselling. | Tracking orders in spreadsheets + Messenger threads; manual stock deduction errors. |

---

## 3. Goals & Success Metrics

- **Primary Metric**: **Checkout Completion Rate** (Cart → Confirmed Order) ≥ **35%** within the first 30 days of launch.
- **Supporting Metrics**:
  - **Median Time-to-Checkout** ≤ **3 minutes** on mobile 4G.
  - **Self-Serve Order Rate** ≥ **85%** of orders placed without needing Messenger support.
- **Guardrail Metrics**:
  - **Mobile LCP** ≤ **2.5s** on 4G connections.
  - **Checkout Submission Error Rate** < **1%**.
  - **Oversell Incidents** = **0** (variant stock must never go below 0 on concurrent orders).

---

## 4. Scope & Non-Goals (MVP)

### In Scope (MVP — P0)
- **Branded Storefront & Catalog**: Hero drop banner, category filtering (`All`, `Tees`, `Hoodies`, `Bottoms`, `Accessories`), and mobile-first product grid.
- **Product Detail Page (PDP)**: Color & size (`S`, `M`, `L`, `XL`) variant selector, real-time stock indicator (`In Stock`, `Low Stock (≤3)`, `Sold Out`), and **Unisex Oversized Size Guide** modal (cm/inches + height/weight reference).
- **Persistent Cart**: Add/update/remove items, enforce available variant stock cap, calculate MMK subtotal.
- **Myanmar Localized Guest Checkout**:
  - Customer name, Myanmar phone (`09xxxxxxxxx` validation), Region/Township selector with flat-rate delivery fee, and street address.
  - Payment options: **Cash on Delivery (COD)** or **KBZPay / WavePay** (display QR/account + require transaction last-6-digits or receipt screenshot upload).
- **Order Confirmation & Status Lookup**: Unique order code (e.g., `SHP-2026-0042`) + public lookup using `Order Code + Phone Number`.
- **Admin Dashboard (Protected)**: View order queue, inspect uploaded payment slip, approve (`Confirmed`) or reject (`Cancelled` + restore stock), update fulfillment status (`Packed`, `Shipped`, `Delivered`), and manage product/variant stock.

### Fast Follow (P1)
- Customer accounts & saved addresses / order history.
- Promo codes & bundle discounts.
- Automated Telegram/Viber/SMS notifications on order status changes.
- Low-stock email/Telegram alerts for admin.

### Out of Scope / Non-Goals (v1)
- **Live KBZPay / WavePay Merchant API integration**: Excluded from v1 due to business-registration lead time; manual QR + receipt verification lets us launch immediately.
- **Multi-vendor marketplace features**: Single-brand store only.
- **International shipping & multi-currency (USD)**: Myanmar MMK (`Ks`) only for v1.
- **Native iOS/Android apps**: Mobile-responsive web app only.

---

## 5. Functional Requirements

| ID | Priority | Requirement | Notes / Edge Cases |
| :--- | :--- | :--- | :--- |
| FR-1 | P0 | **Catalog & Filtering**: Users can browse products and filter by category (`Tees`, `Hoodies`, `Bottoms`, `Accessories`) and sort by `Newest` or `Price`. | Empty filter state shows "No items found" + "Reset filters" CTA. |
| FR-2 | P0 | **Variant Selection & Stock**: PDP displays available colors and sizes. Selecting a combination updates price, image (if color-specific), and stock status. | `Sold Out` variants are disabled and cannot be added to cart. |
| FR-3 | P0 | **Size Guide Modal**: PDP provides an accessible Size Guide modal with chest, length, shoulder measurements and model height/weight reference. | Closes on `Esc`, backdrop click, or close button. |
| FR-4 | P0 | **Shopping Cart**: Users can add variants, adjust quantities, and remove items. Cart persists across page reloads (`localStorage`). | Quantity cannot exceed live variant stock; show inline warning if stock changed before checkout. |
| FR-5 | P0 | **Localized Checkout**: Guest checkout collects Name, Phone (`09` + 7–9 digits), Region/Township, Address, and Payment Method (`COD`, `KBZPay`, `WavePay`). | If `KBZPay`/`WavePay` is selected, user must upload a receipt image (`.jpg/.png/.webp`, ≤ 5 MB) or enter transaction ID before submitting. |
| FR-6 | P0 | **Atomic Stock Reservation**: Submitting an order atomically decrements variant stock in a database transaction. | If another buyer bought the last item first, fail safely with a clear message and prompt to update cart. |
| FR-7 | P0 | **Order Lookup**: Buyers can check order status on `/orders/track` by entering `Order Code` + `Phone Number`. | Mismatched code/phone returns a generic "Order not found" message (no PII leak). |
| FR-8 | P0 | **Admin Order & Stock Management**: Authenticated admin can filter orders by status, view payment slips, transition status (`Pending Verification` → `Confirmed` → `Shipped` → `Delivered`, or `Cancelled`), and edit variant stock. | Cancelling an order automatically restores deducted variant stock. |

---

## 6. Non-Functional Requirements

- **Performance**: Mobile-first image optimization (`next/image` with WebP/AVIF); LCP ≤ 2.5s on simulated 4G; catalog API/SSR response ≤ 300ms p95.
- **Security & Privacy**:
  - Admin routes (`/admin/**` and `/api/admin/**`) protected by authenticated session; reject unauthenticated requests with `401`.
  - Validate all checkout and admin payloads server-side with strict schemas (e.g., `zod`).
  - Uploaded payment slips stored in private/signed object storage (not publicly listable) and restricted to `image/jpeg`, `image/png`, `image/webp` ≤ 5 MB.
- **Accessibility**: WCAG 2.2 Level AA baseline—keyboard-navigable variant selectors, modal focus trapping, visible focus rings, and ≥ 4.5:1 text contrast.
- **Analytics / Observability**: Track `view_item`, `add_to_cart`, `begin_checkout`, `purchase_submitted`, and `order_confirmed` events.

---

## 7. Assumptions, Risks & Dependencies

- **Key Assumptions to Validate**:
  - *Assumption*: Myanmar streetwear buyers are comfortable uploading KBZPay/WavePay screenshots on a web form instead of Messenger. *Validation*: Monitor checkout drop-off at the payment step during week 1; keep a fallback "Need help? Message us" link.
  - *Assumption*: Clear oversized measurements reduce size-related returns/exchanges. *Validation*: Track size-exchange requests per 100 orders.
- **Risks & Mitigations**:
  - **Fake payment slips** → Orders default to `Pending Verification`; admin verifies transfer in KBZPay/WavePay app before marking `Confirmed` and shipping.
  - **Overselling limited drops** → Enforce atomic DB transaction with `stock >= quantity` check at order creation.
- **Dependencies**:
  - Database + file storage provider (e.g., PostgreSQL/Supabase or equivalent) for orders, inventory, and receipt images.
  - Delivery partner rate table (Yangon / Mandalay / Regional townships).

---

## 8. Open Questions

- [ ] **Brand Name & Visual Identity**: What is the official brand name, logo, and palette (e.g., Monochrome `#0F0F0F` / `#F5F5F0` vs. Earth-tone)? — Owner: `Founder`
- [ ] **Delivery Fee Structure**: Exact flat-rate MMK fees for Yangon townships vs. Mandalay vs. other states/regions, and free-shipping threshold (if any)? — Owner: `Founder`
- [ ] **Database & Hosting Choice**: Confirm deployment target (e.g., Vercel + Supabase/Neon) before scaffolding backend models. — Owner: `Engineering / Founder`
