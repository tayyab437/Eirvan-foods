# Eirvan Foods — Redesign Design Specification

**Visual Direction**: **Hybrid — Modern Minimalism + Editorial Luxury + Mediterranean Natural Character**  
**Core Mandate**: Eliminate the split personality between Navy/Leaf-Green and Forest-Olive/Terracotta/Brass by establishing **one calm, cohesive token architecture** rooted in the official Eirvan Foods brand crest (`EIRVAN FOODS® — Natural Goodness • Better Tomorrow`), warm Mediterranean stone/parchment surfaces, deep botanical olive-navy authority, and refined harvest gold accents.

---

## 1. Unified Design Token System

### 1.1 Color Palette (`60-30-10` Discipline)
To honor both the official logo (`Navy` & `Botanical Leaf`) and the Mediterranean natural harvest character without colliding palettes:

| Token Role | CSS Custom Property | Hex Value | Usage |
|---|---|---|---|
| **Primary Canvas (60%)** | `--surface-canvas` | `#FAF7F1` | Global page background (warm Mediterranean limestone ivory) |
| **Elevated Card / Panel** | `--surface-card` | `#FFFFFF` | Product cards, checkout steps, admin KPI panels |
| **Subtle Inset / Stone** | `--surface-stone` | `#F1ECE2` | Editorial inset cards, specs tables, filter chips |
| **Hairline Border** | `--border-subtle` | `#E3DBCD` | Crisp `1px` structural dividers across storefront & admin |
| **Deep Brand Anchor (30%)** | `--brand-primary` | `#0F354D` | Primary headers, footer surface, primary dark CTAs (rich Aegean-heritage navy harmonizing with official logo) |
| **Primary Hover** | `--brand-primary-hover` | `#0A2638` | Hover state for primary buttons |
| **Ink Body Text** | `--ink-primary` | `#18222B` | High-contrast body copy (`> 12:1` on `#FAF7F1`) |
| **Ink Muted** | `--ink-secondary` | `#525E69` | Helper text, captions (`>= 4.6:1` WCAG AA on `#FAF7F1` & `#FFFFFF`) |
| **Botanical Leaf Accent (10%)** | `--accent-botanical` | `#478A33` | Trust icons, in-stock indicators, freshness guarantees, active nav underline |
| **Harvest Gold Accent** | `--accent-gold` | `#B5843A` | Star ratings, artisanal collection highlights, understated gold hairlines (no loud neon yellow) |
| **Semantic Success / Danger / Warning** | `--state-success` / `--state-danger` / `--state-warning` | `#2F7A47` / `#B63E38` / `#B4691E` | Stock status, order transitions, form errors (zero saturated candy hues) |

*Note*: Legacy Tailwind color variables in `src/index.css` will map directly to this single unified token set so no component leaks contradictory hex codes.

### 1.2 Typography Stack
Eliminate unloaded fonts (`DM Serif Display`, `Montserrat`) and inline `fontFamily` style hacks:
- **Display & Brand Wordmark**: `Cormorant Garamond` (600, 700, italic 600) paired with `Cinzel` strictly for the `EIRVAN` logo mark (`>= 32px` tracking-tight editorial titles, `-0.02em` letter-spacing, `line-height: 1.08`).
- **UI & Long-Form Body**: `Manrope` (400, 500, 600, 700) for scannable descriptions, form inputs, navigation, and admin tables (`16px` base body, `1.6` line-height).
- **Numeric Precision**: Enforce `font-variant-numeric: tabular-nums` (`tabular-nums`) on all PKR prices, weights, discounts, order IDs, timestamps, and Admin KPIs.

### 1.3 Shape, Spacing & Elevation Rules
- **Consistent Corner Radius**: Replace arbitrary `0px` vs `rounded-[2.5rem]` collisions with 3 disciplined tiers:
  - Interactive inputs & buttons: `10px` (`rounded-[10px]`)
  - Cards & media frames: `16px` (`rounded-2xl`)
  - Modals & feature banners: `20px` (`rounded-[20px]`)
- **Zero-Pill Metadata**: No rounded-full capsule pill badges (`px-3 py-1 rounded-full`) above headlines, inside hero cards, or stacked over product photography. Use clean uppercase tracked typography (`text-[11px] tracking-[0.14em] uppercase font-semibold`) or small subtle corner tags only when functional (`Out of Stock`, `Best Seller`).
- **Border-First Elevation**: Prefer clean `1px solid var(--border-subtle)` borders with subtle `shadow-2xs` over heavy blur shadows or `backdrop-blur` clutter.

---

## 2. Navigation & Information Architecture

### 2.1 Top Utility Strip + Clean 3-Zone Sticky Header (`Navbar.tsx`)
1. **Optional Slim Announcement Bar** (controlled by `settings.announcementActive`, max `36px` tall): concise single-line harvest dispatch message + `Track Order` link + `WhatsApp Concierge` link on desktop.
2. **Primary Sticky Header (`68px–76px` height)**:
   - **Zone 1 — Brand Mark**: Eirvan crest + crisp `EIRVAN FOODS®` wordmark routing to `/`.
   - **Zone 2 — Curated Primary Links (5 concise top-level items instead of 7 cramped buttons)**:
     1. `Shop` (with clean dropdown or direct `/shop` + category sublinks: All Harvests, Mixed Medleys, Single-Origin Nuts, Dry Fruit Powders, Dates & Raisins, Gift Boxes)
     2. `Gift Studio` (`/gift-builder`)
     3. `Custom Shahi Mix` (`/custom-mix`)
     4. `Wholesale` (`/wholesale`)
     5. `Journal` (`/blog`)
   - **Zone 3 — Utility Actions (Restored & Accessible)**:
     - **Search trigger** (accessible instant search popover + Enter navigates to `/shop?q=...`)
     - **Wishlist Drawer/Modal trigger** with live saved-count indicator (`wishlist.length`)
     - **Shopping Cart Drawer trigger** with live item-count badge (`cartItemCount`) opening `CartDrawer` directly from any page
     - **Mobile Menu (`lg:hidden`)** slide-over drawer with clean spacing (`44px+` touch targets), Shop categories, Builders, Track Order, Wholesale, Journal, Wishlist/Cart access, and **discreet Staff Portal link moved cleanly to Footer / direct `/admin` route** (instead of cluttering shopper utilities).

### 2.2 Footer Architecture (`Footer.tsx`)
- Remove the duplicate 4-card trust bar already presented cleanly under the Hero.
- Organize into 4 balanced columns:
  1. **Brand & Contact**: Official crest, verified Lahore/Pakistan contact details, WhatsApp & email.
  2. **Pantry Collections**: Direct links to `/shop/mixed`, `/shop/nuts`, `/shop/powders`, `/shop/dates-raisins`, `/gift-builder`, `/custom-mix`.
  3. **Client Care & Policies**: `/track` (Order Tracking), `/blog` (Journal), `/wholesale`, **Interactive Shipping & COD Protocol modal/section**, **Freshness & 7-Day Return Policy modal/section** (replacing dead `/shop` links), and discreet `Staff Portal` (`/admin`).
  4. **Harvest Alerts / Payment Assurance**: Clean payment channel summary (COD, Raast, Bank Transfer — removing full IBAN/Raast raw dumps from every footer impression unless needed at checkout) and honest newsletter behavior (disabled/clarified until backed by persistence, or clean concierge dispatch CTA).

---

## 3. Page-by-Page Storefront Specification

| Route | Redesigned Structure & Behavior |
|---|---|
| **`/` Home** | **1. Editorial Split Hero**: Headline + concise value proposition (matching `index.html` static shell so zero CLS occurs) + Dual CTAs (`Explore Collection`, `Build Gift Box`) + clean unencumbered still-life frame (no floating double badges).<br>**2. Concise 4-Item Trust Strip** (single-origin, nitrogen-flushed freshness, 24–48h COD, verified mountain farms).<br>**3. Category Grid**: 6 balanced cards with clean `4:3` editorial framing and subtle hover elevation.<br>**4. Most Cherished Harvests**: 4-column (`1` col mobile, `2` tablet, `4` desktop) `ProductCard` grid with consistent image aspect (`4:3`), variant preview price, stock badge, quick wishlist & view actions.<br>**5. Editorial Origin Story & Cold-Milled Powders**: Unified 2-column alternating Mediterranean layouts.<br>**6. Custom Builders Showcase**: Calm asymmetric dark navy/gold showcase launching `/gift-builder`, `/custom-mix`, and `GiftWizard` modal (zero spinning/pulsing blobs).<br>**7. Interactive Accordion FAQ** (`<button aria-expanded>` accessible collapse/expand) + **Unboxing Reviews Carousel/Grid** + **Final Pantry CTA**. |
| **`/shop` & `/shop/:categoryId`** | Sticky horizontal category strip + **Mobile-accessible Filter Drawer & Desktop Sidebar/Toolbar** featuring: Search input synced with `?q=`, Max Price range slider (accessible on mobile too), `In Stock Only` toggle, Sort selector, active filter reset button, loading skeletons during sync, and safe fallback for products lacking variants. |
| **`/product/:slug`** | **Canonical Single PDP** (retires redundant `ProductDetailModal`): Breadcrumbs (`Home / Shop / Category / Product`), 2-column layout with `ImageMagnifier` + thumbnail gallery, clean Urdu/origin subtitle, tabular PKR pricing & savings indicator, accessible weight variant selector buttons, quantity stepper + sticky mobile bottom Add-to-Cart bar on `<640px`, accordion/tabbed **Nutrition Facts, Storage & Sourcing**, and accessible Customer Reviews list + Review submission form (`htmlFor`/`id` bindings). |
| **`/gift-builder` & `/custom-mix`** | Clean 3-step horizontal progress bar (distinct active/completed/upcoming contrast), literal markdown typo removed (`*...*`), synchronized weight tiers (`10g`–`1kg`), transparent live PKR breakdown + nutrition macro panel on desktop (`sticky top-24`) and collapsible summary bar on mobile. |
| **`/checkout` & `/track`** | **Checkout**: Clean 2-column split (Delivery & Payment form + sticky Order Summary card with coupon validation, transparent PKR shipping calculation, and clear double-submit protection).<br>**Tracking**: Clean responsive vertical stepper on mobile (`<640px`) -> horizontal stepper on `md+`, full order timeline, courier badge, masked customer sensitivity options, and clean print-stylesheet invoice (`@media print`). |
| **`/blog` & `/wholesale`** | **Journal (`/blog`)**: Editorial 2-column featured article + clean 3-column journal grid with readable `65ch` prose column on article open.<br>**Wholesale (`/wholesale`)**: Structured B2B benefits + clean inquiry card with accessible labels & confirmation state. |

---

## 4. Admin Dashboard Redesign Specification (`/admin`)

### 4.1 Modular Component Architecture
Split the 4,781-line `src/components/AdminDashboard.tsx` into clean, lazy-loaded sub-modules under `src/components/admin/`:
- `AdminLayout.tsx` (collapsible mobile drawer + crisp fixed `240px` desktop rail + top action bar)
- `AdminAuthGate.tsx` (refined Google Sign-In screen with clear `auth/popup-closed-by-user` guidance + `signInWithRedirect` fallback option)
- `AdminAnalyticsTab.tsx`, `AdminOrdersTab.tsx`, `AdminProductsTab.tsx`, `AdminCatalogTaxonomyTab.tsx` (Categories & Shahi Mix Boxes/Ingredients), `AdminInventoryTab.tsx`, `AdminCustomersTab.tsx`, `AdminWholesaleTab.tsx`, `AdminCouponsTab.tsx`, `AdminReviewsTab.tsx`, `AdminSettingsTab.tsx`, `AdminDiagnosticsTab.tsx`
- Reusable `ConfirmDialog.tsx` (accessible modal replacing all 7 `window.confirm()` calls) and `AdminModals.tsx` (including full Product Edit with `urduName`, `packaging`, `shelfLife`, `nutritionFacts`, `healthBenefits`, plus new **Edit Category**, **Edit Shahi Box**, and **Edit Shahi Ingredient** modals).

### 4.2 Responsive Admin & Honest Telemetry Rules
- **Desktop (`>=1024px`)**: Fixed `240px` clean rail (`#0F354D`) + fluid canvas (`#FAF7F1`), zero horizontal scroll, concise grouped navigation (`Overview`, `Fulfillment`, `Catalog & Mixes`, `Growth & Engagement`, `System`).
- **Tablet & Mobile (`<1024px`)**: Compact sticky bar with drawer toggle button (eliminates ~700px stacked sidebar above content) and responsive card/stacked table rows (`375px` clean).
- **Honest KPIs**: Replace hardcoded `"+18.4% from last month"` and `"Target: Rs. 4,500"` with accurate live calculations and period context labels (`"Loaded orders total"`, `"Delivered vs active pipeline"`).
- **Diagnostics Hygiene**: Move Firebase Project ID / Database prefix display strictly inside `AdminDiagnosticsTab.tsx`.
- **SEO Controls**: Surface editable Store Title / Tagline in `AdminSettingsTab.tsx` (mapped to existing `SettingsController` `storeName` / `tagline`), and visibly document optional future per-product `seoTitle`/`seoDescription` fields as requiring coordinated `ProductController` & `DRAFT_firestore.rules` allowlist extension before exposing inputs.
