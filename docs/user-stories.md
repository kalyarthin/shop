# User Stories: Minimalist Unisex Streetwear Store (`Shop` MVP)

## Story Map / Summary

| ID | Title | Priority | Dependencies |
| :--- | :--- | :--- | :--- |
| US-01 | Browse & Filter Minimalist Streetwear Catalog | P0 | None |
| US-02 | Select Variant, Check Stock & View Size Guide | P0 | US-01 |
| US-03 | Manage Shopping Cart with Stock Limits | P0 | US-02 |
| US-04 | Complete Myanmar Guest Checkout (COD / KBZPay / WavePay) | P0 | US-03 |
| US-05 | Track Order Status by Order Code & Phone | P0 | US-04 |
| US-06 | Verify Payments, Fulfill Orders & Manage Stock (Admin) | P0 | US-04 |

---

### US-01: Browse & Filter Minimalist Streetwear Catalog

- **Priority**: P0 (MVP)
- **Persona**: Urban Streetwear Buyer

**Story**:
As a streetwear buyer, I want to browse products and filter by category and sort order, so that I can quickly find pieces that match my style and budget.

**Acceptance Criteria**:
- **Given** I am on the storefront or `/shop` page, **When** I select a category tab (`All`, `Tees`, `Hoodies`, `Bottoms`, `Accessories`), **Then** only matching active products are displayed within 300ms along with their primary image, title, and MMK price (e.g., `35,000 Ks`).
- **Given** a category filter returns 0 products, **When** the grid renders, **Then** an empty state message ("No items available in this category yet") and a "View All Products" button are displayed.

**Edge Cases & Constraints**:
- **Sold-out items**: Out-of-stock products remain visible with a `Sold Out` badge (rather than disappearing silently) so buyers know the item exists.
- **Analytics**: Fire `view_item_list` with selected category.

---

### US-02: Select Variant, Check Stock & View Size Guide

- **Priority**: P0 (MVP)
- **Persona**: Urban Streetwear Buyer

**Story**:
As a streetwear buyer, I want to select a color and size, see real-time stock, and check an oversized fit guide, so that I order the right size with confidence.

**Acceptance Criteria**:
- **Given** I am on a product detail page, **When** I select a color and size (`S`, `M`, `L`, `XL`), **Then** the UI updates the stock status (`In Stock`, `Only X left` when ≤ 3, or `Sold Out`) and enables/disables the `Add to Cart` button accordingly.
- **Given** a variant has `0` stock, **When** I view the size selector, **Then** that size is visually crossed out/disabled and cannot be added to the cart.
- **Given** I click `Size Guide`, **When** the modal opens, **Then** it displays chest, length, and shoulder measurements (in inches and cm) plus a model fit note, and closes via `Esc`, close button, or backdrop click.

**Edge Cases & Constraints**:
- **Partial selection**: Clicking `Add to Cart` before picking a size highlights the size selector with `"Please select a size"`.
- **Analytics**: Fire `view_item` on PDP load and `add_to_cart` on successful add.

---

### US-03: Manage Shopping Cart with Stock Limits

- **Priority**: P0 (MVP)
- **Persona**: Urban Streetwear Buyer

**Story**:
As a streetwear buyer, I want to review and adjust items in my cart, so that I can verify my order total before checking out.

**Acceptance Criteria**:
- **Given** I have items in my cart, **When** I increase or decrease item quantity, **Then** the line total and cart subtotal in MMK update immediately and persist across page reloads.
- **Given** a variant has `3` units in stock, **When** I try to increase the cart quantity to `4`, **Then** the quantity caps at `3` and displays `"Maximum available stock reached"`.
- **Given** I remove all items, **When** the cart becomes empty, **Then** an empty-cart state appears with a `"Continue Shopping"` link to `/shop`.

**Edge Cases & Constraints**:
- **Empty cart checkout**: Navigating directly to `/checkout` with an empty cart redirects to `/shop` with a notice.

---

### US-04: Complete Myanmar Guest Checkout (COD / KBZPay / WavePay)

- **Priority**: P0 (MVP)
- **Persona**: Urban Streetwear Buyer

**Story**:
As a buyer in Myanmar, I want to check out as a guest using COD or KBZPay/WavePay with receipt upload, so that I can place an order without creating an account or messaging on Facebook.

**Acceptance Criteria**:
- **Given** I am on `/checkout`, **When** I enter a valid Name, Myanmar phone (`09` + 7–9 digits), Region/Township, and Street Address, **Then** the delivery fee and grand total (Subtotal + Delivery) update automatically.
- **Given** I select `KBZPay` or `WavePay`, **When** I try to submit without uploading a payment slip or entering a transaction reference, **Then** submission is blocked with an inline validation error `"Please upload your payment receipt or enter the transaction ID"`.
- **Given** I upload a file larger than 5 MB or not in `.jpg/.png/.webp` format, **When** selected, **Then** the UI rejects it immediately with `"Upload a JPG, PNG, or WebP image under 5 MB"`.
- **Given** all fields are valid and stock is available, **When** I click `Place Order`, **Then** stock is atomically decremented, the order is saved (`Pending Verification` for digital pay, `Confirmed` or `Pending` for COD), the cart clears, and I am redirected to `/orders/confirmation/[orderCode]`.
- **Given** another customer purchased the last unit while I was filling out checkout, **When** I submit, **Then** no order is created, stock does not go negative, and I see `"Sorry, [Item - Size] just sold out. Please update your cart."`

**Edge Cases & Constraints**:
- **Double-submit prevention**: Disable the `Place Order` button and show a loading state while the request is in flight.
- **Analytics**: Fire `begin_checkout` and `purchase_submitted`.

---

### US-05: Track Order Status by Order Code & Phone

- **Priority**: P0 (MVP)
- **Persona**: Urban Streetwear Buyer

**Story**:
As a buyer, I want to check my order status using my order code and phone number, so that I know whether my payment is verified and when my package has shipped.

**Acceptance Criteria**:
- **Given** I visit `/orders/track`, **When** I enter a valid `Order Code` and matching `Phone Number`, **Then** the page displays the current status (`Pending Verification`, `Confirmed`, `Shipped`, `Delivered`, or `Cancelled`), item summary, and delivery address city.
- **Given** the `Order Code` does not exist or the `Phone Number` does not match, **When** I submit, **Then** a generic error `"No matching order found. Please check your order code and phone number."` is shown without revealing whether the code exists.

**Edge Cases & Constraints**:
- **Rate limiting / privacy**: Never expose full street address or payment slip URL on public lookup without matching phone number.

---

### US-06: Verify Payments, Fulfill Orders & Manage Stock (Admin)

- **Priority**: P0 (MVP)
- **Persona**: Brand Owner / Store Admin

**Story**:
As the store admin, I want to review incoming orders, inspect KBZPay/WavePay slips, update order statuses, and adjust inventory, so that I only ship verified orders and keep stock accurate.

**Acceptance Criteria**:
- **Given** I am an unauthenticated user, **When** I navigate to `/admin` or call `/api/admin/*`, **Then** I am redirected to `/admin/login` (or receive `401 Unauthorized` on API routes).
- **Given** I am logged in on `/admin/orders`, **When** I open an order paid via KBZPay/WavePay, **Then** I can view the uploaded receipt image, transaction ID, customer details, and ordered variants.
- **Given** an order is `Pending Verification`, **When** I click `Confirm Payment`, **Then** the order status updates to `Confirmed` with a timestamp.
- **Given** an order is `Pending Verification` or `Confirmed`, **When** I click `Cancel Order` (with an optional reason), **Then** the order status updates to `Cancelled` and the deducted variant stock is atomically restored.
- **Given** I am on `/admin/products`, **When** I update a variant's stock count or price and save, **Then** the storefront reflects the updated value immediately.

**Edge Cases & Constraints**:
- **Invalid stock**: Reject negative stock values (`< 0`) with a validation error.
- **Auditability**: Record status change timestamps (`confirmedAt`, `shippedAt`, `cancelledAt`) on the order record.
