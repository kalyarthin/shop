# API Security Audit Report: `Shop` (`FASHION CLOTH`)

- **Scope**: `/api/v1/*` (24 Route Handlers across Public Storefront, Customer Auth, OAuth 2.0, and Private Admin)
- **Standard**: OWASP API Security Top 10 (2023)
- **Date**: 2026-12-22

---

## 1. Endpoint & Trust Boundary Summary

| Surface | Endpoints | AuthN / AuthZ | Rate Limit |
| :--- | :--- | :--- | :--- |
| **Public Catalog** | `GET /api/v1/products`, `GET /api/v1/products/[slug]`, `GET /api/v1/health` | Public (read-only active items) | Edge/CDN |
| **Customer Auth & OAuth** | `POST /api/v1/auth/register`, `login`, `logout`, `avatar`, `GET /me`, `oauth/[provider]` | `HttpOnly` `kalyar_customer_session` JWT (`aud: kalyar-customer`) + CSRF `state` | `5–10 req/min` per IP |
| **Orders & Uploads** | `POST /api/v1/orders`, `POST /api/v1/orders/track`, `POST /api/v1/uploads/slip` | `Idempotency-Key` + `orderCode + phone` match + magic-bytes upload validation | `10–15 req/min` per IP |
| **Private Admin (`:3001`)** | `/api/v1/admin/*` | Blocked (`404`) on `:3000`; `HttpOnly` `shop_admin_session` JWT (`aud: kalyar-admin`) | `5 req/min` on login |

---

## 2. OWASP API Top 10 Verification

- **API1 (BOLA / IDOR)**: Public order tracking requires both `orderCode` and `customerPhone` (`POST` body) and projects only non-PII summary fields. Admin endpoints are isolated to port `3001` via `src/middleware.ts` and guarded by `requireAdmin()`.
- **API2 (Broken Authentication)**: `jose` `jwtVerify` enforces `algorithms: ["HS256"]`, `issuer: "kalyar-shop"`, and separate `audience` claims (`kalyar-admin` vs. `kalyar-customer`) so tokens cannot be replayed across surfaces. Passwords hashed with `bcryptjs` (cost 12).
- **API3 (BOPLA / Mass Assignment)**: All mutations validate payloads via `zod` schemas (`src/lib/validation.ts`) and explicitly pick allowed fields.
- **API4 (Unrestricted Resource Consumption)**: Sliding-window rate limiting (`src/lib/rate-limit.ts`) applied to login, registration, order creation, tracking, and file uploads. Uploads enforce magic-byte verification and `5 MB` cap (`src/lib/storage.ts`).
- **API5 (BFLA)**: Admin routes verify session cookie in both `middleware.ts` and `requireAdmin()`.
- **API6 (Unrestricted Access to Sensitive Flows)**: `POST /api/v1/orders` requires `Idempotency-Key` and executes atomic `stock >= quantity` reservation inside a PostgreSQL transaction.
- **API8 (Security Misconfiguration)**: Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`) and `Cache-Control: no-store` on `/api/v1/*` configured in `next.config.ts`. Error responses (`src/lib/errors.ts`) never expose stack traces or raw SQL errors.
