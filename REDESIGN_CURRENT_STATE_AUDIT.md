# Eirvan Foods — Current State Audit (Pre-Redesign)

**Audit Scope**: Full inspection of the customer storefront, protected staff/admin dashboard, state management, PHP 8.5 IONOS API layer, Firebase Auth & Cloud Firestore integration, asset pipeline, SEO metadata, performance, accessibility, and security rules.  
**Constraint Status**: Read-only audit phase complete. Zero application, backend, Firestore rules, deployment package, or configuration files were modified.

---

## 1. Preserved Architecture & Runtime Topology

| Layer | Current Implementation | Verified Source Files | Notes |
|---|---|---|---|
| **Frontend Build** | React + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`) + Vite SPA | `package.json`, `vite.config.ts`, `src/main.tsx`, `src/App.tsx`, `src/index.css` | Outputs static bundle to `dist/` and syncs to IONOS `public_html/` via build scripts (`build:ionos`). |
| **Backend API** | PHP 8.5 REST router mounted behind `/api/*` | `public_html/api/index.php`, `backend/routes/api.php`, `backend/controllers/*.php` | Dev preview proxies/handles routes via Express (`server.ts` + `previewApi.ts`), while production runs strictly on PHP 8.5 on IONOS Web Hosting Plus. |
| **Database** | Existing Cloud Firestore named instance (`ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`) in Firebase project `gen-lang-client-0351129330` | `src/firebase/config.ts`, `firebase-applet-config.json`, `backend/config/app.php` | Accessed client-side for public reads/auth and server-side by PHP via Google Service Account OAuth2 (credentials kept outside `public_html/` in `private/`). |
| **Authentication** | Firebase Authentication (Google Sign-In for Admin Portal) | `src/context/StoreContext.tsx`, `src/utils/adminAuth.ts`, `src/components/AdminDashboard.tsx` | Verifies `/admins/{uid}` role/status and validates Firebase ID tokens server-side on admin API requests. |
| **Media & Assets** | Static bundled WebP/PNG assets in `/public/assets/images/` & `/public/assets/aistudio/` + IONOS dynamic uploads in `/uploads/products/` | `public/assets/`, `backend/controllers/MediaController.php` | Several product/category defaults and fallbacks still point to external `images.unsplash.com` URLs. |

---

## 2. Pages, Routes & Component Inventory

### Storefront Routes (`src/App.tsx`)
- `/` (`HomeView`) — `HeroSection`, `CategoryGrid`, Best Sellers grid (`ProductCard`), Brand Story section, Stone-Ground Powders editorial block, static non-collapsible FAQ cards, `UnboxingGallery`, animated `GiftWizard` promotional block, Bottom CTA.
- `/shop` and `/shop/:categoryId` (`ShopView`) — Category tab strip, price slider (`hidden sm:flex` on mobile), sort dropdown, 4-column responsive product grid.
- `/product/:slug` (`ProductPage` -> `ProductPageView.tsx`) — Product detail page with variant weight/pack selector, `ImageMagnifier`, nutrition facts, health benefits, Urdu name, quantity/cart/wishlist actions, and customer review list + submission form.
- `/gift-builder` (`GiftBoxBuilder.tsx`) — 3-step custom gift hamper builder (Box tier selection, assortment fill, calligraphy card + ribbon personalization).
- `/select-ingredients` and `/custom-mix` (`CustomMixBuilder.tsx`) — Compartment box & single-origin ingredient builder with live macro/nutrition calculator.
- `/wholesale` (`WholesaleForm.tsx`) — Corporate gifting & bulk inquiry submission (`POST /api/wholesale`).
- `/blog` (`BlogView.tsx`) — Editorial Harvest Chronicles & Pantry Journal reader.
- `/track` (`OrderTrackingView.tsx`) — Order lookup by order number + phone/token, 5-stage visual progress bar, payment status, courier info, and printable invoice view.
- `/checkout` (`CheckoutView.tsx`) — Shipping address, delivery instructions, COD / Bank Transfer / Raast payment channels, coupon preview, idempotent order creation (`POST /api/orders`).
- `/admin` (`AdminDashboard.tsx`) — Google Sign-In protected multi-tab staff operations dashboard.

### Global Overlays & Utilities
- `Navbar.tsx`, `Footer.tsx`, `CartDrawer.tsx`, `ProductDetailModal.tsx` (orphaned), `GiftWizard.tsx`, `AiSommelierChat.tsx`, `AiImageStudio.tsx`, `WhatsAppButton.tsx`, `PWAInstallButton.tsx`, `RouteSeoManager.tsx`.

---

## 3. Critical Storefront UX, Visual & Structural Findings

### 3.1 Conflicting Brand & Color Systems
Two incompatible visual languages coexist across the storefront:
1. **Navy / Leaf-Green / Amber Palette** (derived from official logo; used in `index.html`, `Navbar.tsx`, `HeroSection.tsx`, `Footer.tsx`, `AiSommelierChat.tsx`, `AiImageStudio.tsx`, `PWAInstallButton.tsx`): `#0A3D62`, `#4E9B36`, `#C6842D`, `#FBF9F4`, `#EEF5FA`.
2. **Forest Olive / Brass / Terracotta / Ivory Palette** (used in `App.tsx`, `CategoryGrid.tsx`, `ProductPageView.tsx`, `CartDrawer.tsx`, `CheckoutView.tsx`, `GiftBoxBuilder.tsx`, `CustomMixBuilder.tsx`, `GiftWizard.tsx`, `WholesaleForm.tsx`, `BlogView.tsx`, `UnboxingGallery.tsx`, `AdminDashboard.tsx`): `#244C37` / `#344B36`, `#B69A62`, `#B96F50`, `#F7F4EC`, `#E7DDCA`, `#302A25`.
- `ProductCard.tsx` and `OrderTrackingView.tsx` mix **both palettes inside the same component**.
- `src/index.css` aliases `--color-olive`, `--color-brass`, `--color-terracotta`, and `--color-sand` to Navy/Green/Amber/Ice while components bypass CSS variables with hardcoded arbitrary hex classes (`bg-[#344B36]`, `border-[#E7DDCA]`, `text-[#302A25]`).

### 3.2 Missing Header Cart & Wishlist Navigation (`Navbar.tsx`)
- `Navbar.tsx` (lines 22–29) destructures `cart`, `wishlist`, and `setIsCartOpen` from `useStore()`, calculates `cartItemCount`, **and never renders a Cart button/badge or Wishlist entry point** anywhere in desktop or mobile navigation.
- Users cannot open `CartDrawer` from the header; they can only open it immediately after clicking "Add to Cart" or completing a builder flow. Wishlist items persisted in `localStorage` (`zds_wishlist`) have no dedicated view or drawer.

### 3.3 Typography & Layout Geometry Mismatches
- `index.html` loads `Cinzel`, `Cormorant Garamond`, and `Manrope`, while `src/index.css` references `DM Serif Display` and `Montserrat` (which are not loaded via Google Fonts) and applies `style={{ fontFamily: ... }}` inline overrides.
- `HomeView` stacks 7+ heavy sections mixing sharp `0px` rectangular boxes (Story, Powders, FAQ, Bottom CTA) with `rounded-3xl`, `rounded-[2.5rem]`, and `rounded-full` (`animate-pulse-slow`) containers.
- `HeroSection.tsx` omits the descriptive subtitle paragraph present in the `index.html` static shell (causing immediate layout jump / CLS on React hydration), stacks two overlapping badges over the hero photography, and duplicates the 4-item trust strip already rendered in `Footer.tsx`.

### 3.4 Broken, Orphaned & Incomplete Storefront Details
- **Orphaned `ProductDetailModal.tsx`**: Mounted globally in `src/App.tsx:420` outside `<Route>`, calls `useParams()` (always `{}`), and `setSelectedProduct` is never invoked anywhere in the codebase (`Navbar` search navigates to `/product/:slug`). If opened on `/product/:slug`, it duplicates `<h1>` and double-fires `recordProductView`.
- **Dead Policy Links in `Footer.tsx`**: "Cash on Delivery Protocol" and "Freshness & Return Guarantee" (`Footer.tsx:240-255`) route to `/shop` with no policy page, drawer, or anchor.
- **Newsletter Form Illusion (`Footer.tsx:22-28, 269-295`)**: Toggles a client-side confirmation message without saving the email or calling any backend endpoint.
- **`GiftBoxBuilder.tsx:239`**: Displays literal markdown asterisks `*100g, 250g, 500g, 1kg*` inside UI copy; step pills use dark `#344B36` styling on inactive steps.
- **`CustomMixBuilder.tsx`**: `WEIGHT_OPTIONS` only exposes `10g, 50g, 100g, 250g` while calculation/label branches reference `500g, 1kg, 2kg, 5kg`. Container uses conflicting `max-w-7xl ... w-full max-w-full`.
- **`ShopView` (`src/App.tsx:295-378`)**: Hides the Max Price slider on mobile (`hidden sm:flex`), ignores `searchQuery` in `StoreContext`, lacks an in-stock filter, and dereferences `p.variants[0]` unconditionally (same crash risk in `GiftWizard.tsx:46, 138` if a Firestore product has `variants: []`).
- **`OrderTrackingView.tsx`**: Horizontal 5-stage stepper uses `position: absolute` labels with `w-24`, overflowing/colliding on `375px` viewports and requiring a manual `h-10` spacer.
- **Admin Sign-In UX (`StoreContext.tsx:953-959`)**: Relies strictly on `signInWithPopup`; popup blockers or user dismissal (`auth/popup-closed-by-user`) display raw Firebase error strings without a user-friendly recovery message or redirect fallback option.
- **Zero Loading Skeletons**: `isFirebaseSyncing` in `StoreContext` is never surfaced in storefront grids.

---

## 4. Admin Dashboard Audit (`src/components/AdminDashboard.tsx`)

1. **Monolithic Maintainability Risk**: A single **4,781-line component** houses authentication states, mobile/desktop sidebar, 14 operational tabs (`analytics`, `products`, `categories`, `orders`, `completed-orders`, `returns`, `customers`, `wholesale`, `inventory`, `coupons`, `shahi-mix`, `reviews`, `settings`, `ionos`), 6 inline modals, and raw CSV/print helpers.
2. **Fabricated / Non-Live Analytics Copy**:
   - Line 1084 renders hardcoded `"+18.4% from last month"`.
   - Line 1113 renders hardcoded `"Target: Rs. 4,500/order"`.
   - Summary KPIs compute only over the currently fetched/paginated client state rather than a server-aggregated summary.
3. **Missing UI for Supported Backend Fields**:
   - Product modal omits `urduName`, `packaging`, `shelfLife`, `nutritionFacts`, and `healthBenefits` even though `backend/controllers/ProductController.php` already persists them.
   - Categories tab lacks an **Edit Category** modal (Add and Delete only).
   - Shahi Mix tab lacks **Edit Box** and **Edit Ingredient** modals (Add, quick increment, toggle, Delete only).
   - **SEO Management Gap**: Admin cannot customize route titles/descriptions, product SEO titles/meta descriptions, or regenerate dynamic sitemap XML without manual codebase edits. *(Note: `ProductController` and `SettingsController::PUBLIC_FIELDS` currently enforce strict field allowlists; adding dedicated `seoTitle`/`seoDescription` persistence requires coordinated backend allowlist updates if persisted in Firestore.)*
4. **Inconsistent UX & Native Browser Dialogs**:
   - Seven destructive/state-changing flows invoke native `confirm()` / `window.confirm()` (lines 1375, 1529, 1922, 2045, 2994, 3192, 3292), violating modern UX and iframe predictability.
   - Mobile layout stacks a ~700px vertical sidebar above main workspace content, pushing KPI cards and tables off-screen.
   - Orders table uses dense `min-w-[1400px] text-[11px]` gray-bordered cells that clash visually with the storefront palette.
   - Header displays raw Firebase project ID and Firestore database prefix outside the technical diagnostics tab.

---

## 5. SEO, Performance, Accessibility & Security Findings

### 5.1 SEO
- **Critical OG Image 404 Mismatch**: `index.html:85,87` and `src/components/RouteSeoManager.tsx:9` reference `/assets/images/hero_mediterranean_pantry_1794054052086.jpg`, whereas the actual bundled file is `.webp`.
- **Accidental Artifact in Public Root**: `/public/assets/aistudio/Paste_November_07__2026_-_3_58PM_68f0bdd3` (28.9 KB, 1,262 lines) resides inside `/public/` and is copied verbatim into `dist/` and `public_html/`.
- **Static `sitemap.xml` & `robots.txt` Drift**: `public/sitemap.xml` hardcodes 12 static product slugs and does not include newly created Admin catalog items; routes use `https://www.eirvanfoods.com/` consistently across `RouteSeoManager.tsx`, `index.html`, `robots.txt`, and `sitemap.xml` (canonical domain choice `www` vs apex should be confirmed with owner).
- **Schema Depth**: `RouteSeoManager.tsx` injects `Product` JSON-LD on `/product/:slug`, but lacks `BreadcrumbList`, `AggregateRating`/`Review`, and `FAQPage` (if FAQ stays).

### 5.2 Performance & Assets
- **Fragile Third-Party Image URLs**: Multiple defaults and fallbacks across `CategoryGrid.tsx` (lines 20, 29, 47), `StoreContext.tsx` (lines 752, 759, 1151), `CustomMixBuilder.tsx` (line 202), `AdminDashboard.tsx` (lines 1246, 1490, 2097, 2345, 4153), and `src/data/mockData.ts` rely on external `images.unsplash.com` URLs instead of local `/assets/images/*.webp` or IONOS `/uploads/products/`.
- **Hydration Shift (CLS)**: Pre-render HTML inside `#root` in `index.html` shows an announcement bar + eyebrow pill + hero paragraph that immediately mutate/disappear when React renders `HeroSection`.
- **Heavy Monolith Bundle**: `AdminDashboard.tsx` is lazy-loaded, but all 14 tabs load together in one chunk instead of per-tab/module code splitting.

### 5.3 Accessibility
- Form labels in `ProductPageView.tsx` review form lack explicit `htmlFor`/`id` bindings.
- Icon-only controls (wishlist toggles in `ProductCard`/`ProductPageView`, quantity steppers, `CartDrawer` delete buttons, modal close `✕` buttons in `AdminDashboard`) lack `aria-label` attributes.
- Modals lack consistent `Escape`-to-close handlers, `role="dialog"`, `aria-modal="true"`, and focus restoration.
- Visual `animate-pulse` dots and small `<11px` muted text fail strict calm-motion and WCAG AA contrast targets on light cream/sand surfaces.

### 5.4 Security & Firestore Rules Audit
- **Rules Drift (`firestore.rules` vs `DRAFT_firestore.rules`)**:
  - Active `firestore.rules` still permits overly permissive public operations (`orders` public `get, list`, `coupons` public `get, list`, `settings` public `get, list`, unauthenticated `products`/`coupons` delete paths guarded only by `isValidId()`, and a hardcoded Gmail fallback in `isAdmin()`).
  - Hardened `DRAFT_firestore.rules` correctly restricts `orders`, `coupons`, `private_settings`, `settings`, `wholesale_inquiries`, and unapproved `reviews` to Service Account / `/admins/{uid}` verified roles, routing public reads to `public_settings/main` and approved reviews.
  - **Audit Action**: Rules must NOT be deployed or altered during the audit; however, the redesign must align with `DRAFT_firestore.rules` read contracts (`public_settings/main` + PHP `/api/*` writes) so hardening can proceed cleanly without breaking storefront views.
- **Public Exposure in Footer/UI**: Footer exposes `"Operations & Hosting Center"` (`/admin`) to all shoppers and displays full bank/Raast identifiers; Admin header surfaces infrastructure IDs outside Diagnostics.
