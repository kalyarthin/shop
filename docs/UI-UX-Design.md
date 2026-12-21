# UI/UX Design & Design System: `Shop` (Minimalist Unisex Streetwear)

- **Status**: Draft (Ready for Implementation)
- **Related Docs**: [PRD.md](./PRD.md) | [user-stories.md](./user-stories.md) | [TDD.md](./TDD.md)
- **Target Viewports**: Mobile-first (`375px`), Tablet (`768px`), Desktop (`1280px+`)
- **Accessibility Baseline**: WCAG 2.2 Level AA (`4.5:1` text contrast, `44×44px` touch targets, keyboard-navigable controls)

---

## 1. Information Architecture (IA) & Screen Inventory

### Top-Level Navigation
- **Storefront Header** (5 concise items): `BRAND` (Home) | `Shop` | `Tees` | `Hoodies` | `Track Order` | `Cart (N)` (Drawer trigger)
- **Admin Header** (2 sections): `Orders` (`/admin/orders`) | `Products & Stock` (`/admin/products`) | `Sign Out`

### Screen Inventory

| Route | Purpose | Primary CTA | Key Content Blocks |
| :--- | :--- | :--- | :--- |
| `/` | Branded Drop Landing | `Shop the Drop` | Full-bleed monochrome hero, 4-item Featured Drop grid, Brand Fit Promise strip |
| `/shop` | Full Catalog & Filtering | `View Product` | Category tabs (`All`, `Tees`, `Hoodies`, `Bottoms`, `Accessories`), Sort (`Newest`, `Price`), 2-col (mobile) / 4-col (desktop) grid |
| `/products/[slug]` | Product Detail & Variant Select | `Add to Cart` | Image gallery, Color swatches, Size chips (`S`, `M`, `L`, `XL`), Stock badge, `Size Guide` modal trigger |
| `/checkout` | Myanmar Guest Checkout | `Place Order` | Contact & `09...` phone, Region/Township selector, Payment selector (`COD`, `KBZPay`, `WavePay` + Slip Upload), Order summary |
| `/orders/confirmation/[code]` | Order Receipt | `Track Order` | Order Code (`SHP-...`), Status badge (`Pending Verification` / `Confirmed`), Itemized MMK receipt |
| `/orders/track` | Public Order Lookup | `Check Status` | `Order Code` + `Phone` form, Status timeline (`Pending` → `Confirmed` → `Shipped` → `Delivered`) |
| `/admin/orders` | Payment Verification Queue | `Confirm Payment` | Status filter tabs, Order table, Receipt Slip preview modal, `Confirm` / `Ship` / `Cancel` actions |

---

## 2. End-to-End User Flow (Buyer Checkout & Recovery)

```mermaid
flowchart LR
  A["Entry: Storefront / Shop"] --> B["Select Product"]
  B --> C["Pick Color & Size"]
  C --> D{"In Stock?"}
  D -- "No" --> E["Disabled Chip + Sold Out Badge"]
  D -- "Yes" --> F["Add to Cart Drawer"]
  F --> G["Go to Checkout"]
  G --> H{"Payment Method"}
  H -- "COD" --> I["Validate 09 Phone & Address"]
  H -- "KBZPay / WavePay" --> J["Show QR + Upload Slip (<=5MB)"]
  I --> K{"Valid & Stock Available?"}
  J --> K
  K -- "Validation Error" --> L["Inline Field Error"]
  L --> G
  K -- "409 Sold Out" --> M["Stock Alert + Update Cart"]
  M --> F
  K -- "201 Created" --> N["Order Confirmation + Order Code"]
```

---

## 3. Low-Fidelity Wireframes

### 3.1 Product Detail Page (Mobile `375px` vs. Desktop `1280px`)

```text
MOBILE (375px)                         DESKTOP (1280px)
+-------------------------------+      +-----------------------------------------------+
| [=]   MINIMALIST SHOP    (2)  |      | MINIMALIST SHOP   Shop  Tees  Hoodies  Track  [Cart(2)] |
+-------------------------------+      +-----------------------------------------------+
|                               |      | +-------------------+  Heavyweight Boxy Tee    |
|      [ Product Photo ]        |      | |                   |  38,000 Ks               |
|         (4:5 Ratio)           |      | |   Product Photo   |  Color: (*) Washed Black |
|   o  *  o                     |      | |    (4:5 Ratio)    |  Size: [S] [M] [L] [xXL] |
+-------------------------------+      | |                   |  * Only 2 left in L      |
| Heavyweight Boxy Tee          |      | +-------------------+  [Size Guide]            |
| 38,000 Ks  |  Only 2 left     |      | [Thumb] [Thumb]        [    ADD TO CART    ]   |
| Color: (*) Black  ( ) Bone    |      +-----------------------------------------------+
| Size: [S] [M] [L] [xXL]       |
| [Size Guide ->]               |
+-------------------------------+
| [   ADD TO CART - 38,000 Ks ] | <- Sticky bottom bar on mobile
+-------------------------------+
```

### 3.2 Myanmar Guest Checkout (`/checkout`)

```text
+---------------------------------------------------------------+
| <- Back to Cart          CHECKOUT                             |
+---------------------------------------------------------------+
| 1. Contact & Delivery               | Order Summary           |
| Name:  [ Mg Kyaw Zin             ]  | Boxy Tee (Black/L) x1   |
| Phone: [ 09791234567             ]  |              38,000 Ks  |
| Region: [ Yangon           v ]      |-------------------------|
| Township: [ Sanchaung      v ]      | Subtotal:    38,000 Ks  |
| Address: [ No.12, Baho Rd...     ]  | Delivery:     2,500 Ks  |
|                                     | Total:       40,500 Ks  |
| 2. Payment Method                   |                         |
| ( ) Cash on Delivery (COD)          |                         |
| (*) KBZPay / WavePay Transfer       |                         |
|   +-------------------------------+ |                         |
|   | [QR] KBZPay: 09-79xxxxxxx     | |                         |
|   | Name: U Min Khant             | |                         |
|   | Upload Slip (JPG/PNG <= 5MB): | |                         |
|   | [ Choose File: slip_01.jpg ]  | |                         |
|   | Last 6 digits: [ 482910     ] | |                         |
|   +-------------------------------+ |                         |
|                                     |                         |
| [        PLACE ORDER — 40,500 Ks        ]                     |
+---------------------------------------------------------------+
```

---

## 4. Visual Direction & Three-Layer Design System

### Visual Direction
- **Aesthetic**: Clean, high-contrast Monochrome Streetwear—generous negative space, sharp `2px`–`6px` radii, and zero visual clutter so garment silhouettes and fabric textures stand out.
- **Typography**:
  - **Display & UI**: `Plus Jakarta Sans` (weights `500`, `600`, `700`)
  - **Data / Prices / Order Codes**: `JetBrains Mono` with `font-variant-numeric: tabular-nums`

### Three-Layer Design Tokens (`globals.css` Ready)

```css
:root {
  /* 1. Primitive Tokens */
  --stone-50: #F7F6F2;
  --white: #FFFFFF;
  --stone-200: #E5E5E0;
  --stone-400: #9CA3AF;
  --zinc-600: #52525B;
  --zinc-900: #111111;
  --zinc-800: #27272A;
  --green-700: #15803D;
  --amber-700: #B45309;
  --red-700: #B91C1C;

  /* 2. Semantic Tokens */
  --bg-canvas: var(--stone-50);
  --bg-surface: var(--white);
  --bg-subtle: #EFECE6;
  --text-primary: var(--zinc-900);
  --text-secondary: var(--zinc-600);
  --text-inverse: var(--white);
  --border-default: var(--stone-200);
  --border-focus: var(--zinc-900);
  --accent-primary: var(--zinc-900);
  --accent-hover: var(--zinc-800);
  --status-success: var(--green-700);
  --status-warning: var(--amber-700);
  --status-danger: var(--red-700);

  /* 3. Spacing & Radius Scale */
  --space-2: 8px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --radius-sm: 4px;
  --radius-md: 8px;
}
```

---

## 5. Interactive States & Reusable Component Inventory

### Required Interactive States

| State | Visual & Behavioral Rule |
| :--- | :--- |
| **Default** | `1px solid var(--border-default)`, clear label, ≥ `4.5:1` contrast |
| **Hover** | Subtle background shift (`--accent-hover` or `--bg-subtle`), `150ms ease-out` |
| **Focus-Visible** | `2px solid var(--border-focus)` with `2px` offset (never `outline: none`) |
| **Disabled** | `opacity: 0.45`, `cursor: not-allowed`; sold-out size chips show diagonal/strikethrough |
| **Loading** | Layout-preserving skeleton cards on catalog; inline spinner + disabled button during `Place Order` |
| **Empty** | Centered message + single primary CTA (`View All Products` / `Continue Shopping`) |
| **Error** | `--status-danger` border + `role="alert"` inline message below field |

### Core Reusable Primitives (`src/components/ui/`)
1. `Button`: Variants `primary | secondary | ghost | danger`; sizes `sm | md | lg` (min height `44px` on mobile); `loading` prop.
2. `Input` & `Select`: Paired with `FormField` (`label`, `hint`, `error` with `aria-describedby`).
3. `Badge`: Variants `neutral | success | warning | danger` (for `In Stock`, `Only 2 left`, `Sold Out`, `Pending Verification`).
4. `Modal` (Size Guide & Slip Preview): Focus trap, `Esc` to close, `aria-modal="true"`.
5. `Drawer` (Slide-over Cart): Focus-managed right drawer on desktop, full-height sheet on mobile.
6. `ProductCard`: 4:5 image container, title, MMK price, and stock badge.
