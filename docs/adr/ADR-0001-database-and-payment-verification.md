# ADR-0001: PostgreSQL Atomic Inventory & Manual Slip Verification for Myanmar MVP

- **Status**: Accepted
- **Date**: 2026-12-20

## Context

`Shop` is a real-launch MVP for a single-brand minimalist unisex streetwear store in Myanmar. Streetwear drops have limited stock per size/color (`S`, `M`, `L`, `XL`), and local buyers primarily pay via **Cash on Delivery (COD)**, **KBZPay**, or **WavePay**. We need to launch quickly with zero overselling and minimal operational or regulatory friction.

## Decision

1. Use **PostgreSQL (with Prisma ORM)** and execute conditional atomic stock updates (`stock >= quantity`) inside a database transaction during checkout.
2. Support **manual KBZPay/WavePay QR + receipt slip upload** verified by the admin in `/admin/orders`, alongside **COD**, rather than integrating live payment gateway APIs in v1.

## Alternatives Considered

| Option | Pros | Cons |
| :--- | :--- | :--- |
| **Chosen**: PostgreSQL + Manual Slip Verification | Zero overselling via ACID transactions; launch immediately without merchant API approval delays; full control over MMK pricing and order states. | Requires admin to manually verify digital payment slips before marking `Confirmed`. |
| **Option B**: NoSQL / Serverless KV + Client-side stock check | Fast initial prototyping. | Vulnerable to race conditions / overselling during drop spikes; harder relational reporting for orders and logs. |
| **Option C**: Direct KBZPay / WavePay Merchant API | Automated instant payment confirmation. | Requires formal business licensing, merchant onboarding, and multi-week approval—blocks MVP launch. |

## Consequences

- **Positive**: Safe concurrent checkouts from day one; fast time-to-market for real Myanmar sales.
- **Negative / Trade-Offs**: Admin must spend a few minutes per batch verifying uploaded slips; private object storage is required to keep slips secure.
- **Reversibility**: **Moderate** — Live payment gateway webhooks can be added later as a new `payment_method` flow without changing the core `ORDER`, `ORDER_ITEM`, or `PRODUCT_VARIANT` schema.
