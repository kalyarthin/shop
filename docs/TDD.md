# Technical Design Document: `Shop` — Minimalist Unisex Streetwear MVP

- **Status**: Draft (Ready for Review)
- **Author**: Engineering / Architecture
- **Related PRD**: [PRD.md](./PRD.md)
- **Related Stories**: [user-stories.md](./user-stories.md)

---

## 1. Context & Technical Drivers

- **Goal**: Build a production-ready, single-brand Next.js + TypeScript e-commerce storefront and lightweight admin dashboard for selling minimalist unisex streetwear in Myanmar (COD + KBZPay/WavePay slip verification).
- **Scale & SLOs (12–24 Month MVP Horizon)**:
  - **Traffic**: 500–5,000 daily visits; drop spikes up to ~20–50 concurrent requests/sec.
  - **Data Volume**: ~20–100 products (80–400 variants), ~500–5,000 orders/year, ~1–5 GB of product & receipt images.
  - **Latency**: Storefront SSR/API p95 ≤ 300ms; Mobile LCP ≤ 2.5s on 4G.
  - **Availability & Recovery**: 99.5% uptime; RPO ≤ 24h (daily automated PITR/snapshots), RTO ≤ 2h.
- **Constraints & Non-Goals**:
  - Single-brand, MMK (`Ks`) currency only, guest checkout (no customer auth in v1).
  - No live KBZPay/WavePay merchant API integration in v1 (manual QR + receipt upload + admin verification).
  - Modular monolith architecture—no separate microservices or message queues for v1.

---

## 2. Tech Stack Selection

| Layer | Choice | Rationale & Key Trade-Offs |
| :--- | :--- | :--- |
| **Language & Runtime** | TypeScript 5 (Strict) / Node.js 20+ | End-to-end type safety between DB schema, API validation (`zod`), and React UI. |
| **Framework** | Next.js (App Router, RSC + Route Handlers) | Server Components minimize mobile JS bundle (crucial for Myanmar 4G); Route Handlers keep backend APIs in one deployable unit. |
| **Styling & UI** | Tailwind CSS + accessible primitives (e.g., Radix Dialog for Size Guide) | Fast UI iteration with clean monochrome/minimalist tokens and built-in WCAG AA focus trapping. |
| **Primary Database** | PostgreSQL 16 (via Supabase or Neon) | ACID transactions guarantee atomic stock deduction (`stock >= qty`) to prevent overselling during drops. |
| **ORM & Migrations** | Prisma ORM | Type-safe queries, declarative schema, and versioned SQL migrations (`prisma migrate`). |
| **Object Storage** | Private S3-compatible bucket (Supabase Storage / Cloudflare R2) | Stores payment receipt images outside SQL; signed/authenticated URLs prevent public PII/slip leaks. |
| **Admin Auth** | `HttpOnly` signed session cookie (Auth.js / `jose` + `argon2` or `bcrypt`) | Simple single-admin / staff role protection without complex OAuth setup. |
| **Testing Stack** | Vitest (unit/integration) + Playwright (E2E) | Fast TypeScript unit tests for checkout/stock logic + real browser E2E for mobile cart/checkout flows. |
| **Hosting / Infra** | Vercel (Next.js) + Managed Postgres | Zero-ops scaling, automatic preview deployments, and built-in image optimization (`next/image`). |

---

## 3. High-Level Architecture

```mermaid
flowchart LR
  Buyer["Buyer Browser (Mobile / Desktop)"] --> NextApp["Next.js App Router (RSC + Route Handlers)"]
  Admin["Admin Browser"] --> NextApp
  NextApp --> AuthGuard["Admin Auth Middleware"]
  NextApp --> Domain["Domain Services (Catalog, Cart, Checkout, Orders)"]
  Domain --> DB[("PostgreSQL (Products, Variants, Orders)")]
  Domain --> Storage[("Private Object Storage (Payment Slips)")]
```

- **Component Responsibilities**:
  - **Next.js App Router (RSC)**: Renders storefront, category pages, and PDPs on the server for fast FCP/LCP; client components handle interactive variant selection, cart state (`localStorage`), and checkout form.
  - **Route Handlers (`/api/v1/*`)**: Validate inputs with `zod`, enforce rate limits/idempotency, and delegate to `src/lib/` domain services.
  - **Domain Services (`src/lib/`)**: Pure TypeScript modules (`catalog.ts`, `orders.ts`, `inventory.ts`, `storage.ts`) encapsulating business rules and Prisma transactions.
  - **Private Object Storage**: Stores uploaded KBZPay/WavePay slips; only accessible via short-lived signed URLs in the admin dashboard.
- **Sync vs. Async Boundaries**:
  - All MVP flows (catalog read, slip upload, atomic checkout, admin status update) execute synchronously within HTTP requests. No background worker queue is required for v1.

---

## 4. Database Design

```mermaid
erDiagram
  PRODUCT ||--o{ PRODUCT_VARIANT : has
  ORDER ||--o{ ORDER_ITEM : contains
  PRODUCT_VARIANT ||--o{ ORDER_ITEM : referenced_by
  ORDER ||--o{ ORDER_STATUS_LOG : tracks
  ADMIN_USER ||--o{ ORDER_STATUS_LOG : records

  PRODUCT {
    uuid id PK
    text slug UK
    text name
    text category
    text description
    int base_price_mmk
    jsonb size_guide
    text[] image_urls
    boolean is_active
    timestamptz created_at
    timestamptz updated_at
  }

  PRODUCT_VARIANT {
    uuid id PK
    uuid product_id FK
    text sku UK
    text color
    text size
    int price_override_mmk
    int stock
    timestamptz updated_at
  }

  ORDER {
    uuid id PK
    text order_code UK
    text customer_name
    text customer_phone
    text region
    text township
    text street_address
    text payment_method
    text payment_ref
    text slip_object_key
    text status
    int subtotal_mmk
    int delivery_fee_mmk
    int total_mmk
    text idempotency_key UK
    timestamptz created_at
    timestamptz updated_at
  }

  ORDER_ITEM {
    uuid id PK
    uuid order_id FK
    uuid variant_id FK
    text product_name_snapshot
    text variant_label_snapshot
    int unit_price_mmk
    int quantity
  }

  ORDER_STATUS_LOG {
    uuid id PK
    uuid order_id FK
    uuid admin_id FK
    text from_status
    text to_status
    text note
    timestamptz created_at
  }

  ADMIN_USER {
    uuid id PK
    text email UK
    text password_hash
    text role
    timestamptz created_at
  }
```

- **Key Constraints**:
  - `PRODUCT_VARIANT.stock` has a DB `CHECK (stock >= 0)` constraint as a last-line defense against overselling.
  - `PRODUCT_VARIANT` has `UNIQUE (product_id, color, size)`.
  - `ORDER.idempotency_key` is `UNIQUE` to prevent duplicate orders on double-clicks or network retries.
  - `ORDER_ITEM` snapshots `product_name_snapshot`, `variant_label_snapshot`, and `unit_price_mmk` so historical orders never mutate if product prices/names change later.
- **Primary Access Patterns & Indexes**:
  1. Storefront catalog filter: `INDEX idx_products_active_cat_created ON product (is_active, category, created_at DESC)`.
  2. PDP lookup by slug: `UNIQUE INDEX idx_products_slug ON product (slug)`.
  3. Public order tracking: `INDEX idx_orders_code_phone ON "order" (order_code, customer_phone)`.
  4. Admin order queue: `INDEX idx_orders_status_created ON "order" (status, created_at DESC)`.
- **Atomic Stock Reservation (Checkout Transaction)**:
  - Inside `prisma.$transaction`: for each cart item, execute an atomic conditional update `UPDATE product_variant SET stock = stock - $qty WHERE id = $variantId AND stock >= $qty`. If `affectedRows === 0`, abort and roll back the entire transaction with `409 Conflict` (`OUT_OF_STOCK`).
- **Migrations & Backups**:
  - Schema changes managed via `prisma migrate deploy` in CI/CD.
  - Managed Postgres daily automated backups + Point-in-Time Recovery (PITR).

---

## 5. API Design

- **Protocol & Versioning**: REST JSON over HTTPS under `/api/v1/*`.
- **Core Endpoints**:

| Method & Path | Purpose | Auth / Role | Idempotency / Rate Limit |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/products` | List active products (`?category=&sort=&cursor=`) | Public | `120 req/min` per IP |
| `GET /api/v1/products/[slug]` | Get product + variants + stock | Public | `120 req/min` per IP |
| `POST /api/v1/uploads/slip` | Upload KBZPay/WavePay slip (`multipart/form-data`, ≤ 5 MB) | Public | `10 req/min` per IP |
| `POST /api/v1/orders` | Create order + atomically reserve stock | Public | `Idempotency-Key` header, `10 req/min` per IP |
| `POST /api/v1/orders/track` | Lookup order status (`orderCode` + `phone`) | Public | `15 req/min` per IP |
| `POST /api/v1/admin/login` | Admin sign-in (sets `HttpOnly` cookie) | Public | `5 req/min` per IP |
| `GET /api/v1/admin/orders` | List/filter orders + signed slip URLs | `Admin` | `60 req/min` |
| `PATCH /api/v1/admin/orders/[id]` | Update status (`Confirmed`, `Shipped`, `Delivered`, `Cancelled` + restore stock) | `Admin` | `60 req/min` |
| `PATCH /api/v1/admin/variants/[id]` | Update variant stock or price | `Admin` | `60 req/min` |

- **Standard Error Envelope**:
  ```json
  {
    "error": {
      "code": "OUT_OF_STOCK",
      "message": "Oversized Boxy Tee (Black / L) just sold out.",
      "details": [{ "variantId": "...", "available": 0 }],
      "requestId": "req_01J..."
    }
  }
  ```
- **Pagination**: Cursor-based pagination (`?cursor=<id>&limit=24`, `max_limit=50`) for product catalog and admin order lists.

---

## 6. Security & Privacy Plan

- **Authentication & Authorization**:
  - Admin routes (`/admin/**`, `/api/v1/admin/**`) verify a signed `HttpOnly`, `Secure`, `SameSite=Lax` session cookie in Next.js middleware and route handlers; unauthenticated requests fail closed with `401`.
  - Public order tracking requires **both** `orderCode` and `customerPhone` (`POST` body, not URL query params to avoid server log leakage) and returns only status, item summary, and city/township (never full street address or slip URL).
- **Data Protection**:
  - All traffic over TLS 1.2+; database and object storage encrypted at rest.
  - Payment slips stored in a **private** bucket; admin views them via short-lived (5-minute) pre-signed URLs.
  - Secrets (`DATABASE_URL`, `AUTH_SECRET`, `STORAGE_SECRET_KEY`) stored in hosting environment variables—never committed or exposed to `NEXT_PUBLIC_*`.
- **Abuse & Input Validation**:
  - Validate every request body with `zod` (Myanmar phone regex `^09\d{7,9}$`, positive integer quantities, allowed enum transitions).
  - Validate uploaded slip magic bytes/MIME (`image/jpeg`, `image/png`, `image/webp`) and enforce ≤ 5 MB size cap.
  - Set security headers in `next.config`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and CSP.
- **Audit Logging**:
  - Every admin order status change writes an immutable `ORDER_STATUS_LOG` row (`admin_id`, `from_status`, `to_status`, `note`, `created_at`).

---

## 7. Reliability, Observability & Rollout

- **Failure Modes & Mitigations**:
  - **Concurrent last-item checkout**: Atomic `stock >= qty` SQL check returns `409 OUT_OF_STOCK` cleanly without partial orders.
  - **Network retry on checkout**: `Idempotency-Key` returns the original `201` order response instead of creating a duplicate order or deducting stock twice.
  - **Orphaned slip uploads**: If a user uploads a slip but abandons checkout, a periodic cleanup (or bucket lifecycle rule deleting unreferenced slips after 7 days) prevents storage bloat.
- **Observability**:
  - Structured JSON logs (`requestId`, `route`, `statusCode`, `durationMs`, redacted PII) + health check endpoint `GET /api/v1/health` verifying DB connectivity.
  - Track funnel events (`view_item`, `add_to_cart`, `begin_checkout`, `purchase_submitted`).
- **Testing & Rollout Plan**:
  - **Unit Tests (Vitest)**: Phone validation, delivery fee calculation, cart stock capping, order state machine transitions.
  - **Integration Tests**: Concurrent checkout race test against Postgres verifying `0` oversells and stock restoration on `Cancelled`.
  - **E2E Tests (Playwright)**: Mobile viewport catalog → variant select → cart → checkout (COD & slip upload) → order tracking → admin confirm.
  - **Rollback**: Stateless Next.js app rolls back to previous Vercel deployment; DB migrations remain backward-compatible (additive first).

---

## 8. Open Questions & Risks

- [ ] **Managed Postgres + Storage Provider**: Confirm Supabase vs. Neon + Cloudflare R2 before initializing Prisma and storage SDK. — Owner: `Founder / Engineering`
- [ ] **Delivery Fee Table**: Finalize exact MMK fee mapping per Region/Township so it can be seeded/configured cleanly. — Owner: `Founder`
- [ ] **Bot/Spam Checkout Risk**: If fake COD orders become an issue post-launch, add Cloudflare Turnstile on `/checkout` as a fast-follow. — Owner: `Engineering`
