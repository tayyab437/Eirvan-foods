# Eirvan Foods — Redesign Implementation Plan

**Gating Rule**: Execution begins **only after owner approval** of this audit and confirmation of Section 6 business/brand decisions. All existing IONOS PHP 8.5 backend architecture, Firebase Auth, and Cloud Firestore database integrations remain intact.

---

## Phase 0 — Owner Approvals & Pre-Flight Cleanup
- **Goals**: Lock business/domain decisions before writing redesign code.
- **Confirmations Needed**:
  1. Canonical domain (`https://www.eirvanfoods.com` vs `https://eirvanfoods.com`).
  2. Retention vs rebranding of `ZDS-` order/SKU prefixes and `zds_*` `localStorage` keys.
  3. Accuracy of business details (Meezan Bank / Raast `03176369458`, `eirvanfoods@gmail.com`, Gulberg III & DHA Phase 5 locations, PFA reference).
  4. Approval to delete `/public/assets/aistudio/Paste_November_07__2026_-_3_58PM_68f0bdd3` and replace external `images.unsplash.com` fallbacks with local `.webp` assets.
  5. Confirmation whether footer newsletter should connect to a future backend endpoint or be replaced with a clean dispatch/concierge block.
- **Files Changed**: None until approved; then delete stray `/public/assets/aistudio/Paste_*` artifact.

---

## Phase 1 — Design Tokens, Fonts & Global Base Styles
- **Goals**: Establish one cohesive brand system (`Aegean Heritage Navy #0F354D`, `Limestone Ivory #FAF7F1`, `Botanical Leaf #478A33`, `Harvest Gold #B5843A`), remove unloaded font references, enable `tabular-nums`, and define accessible modal/focus primitives.
- **Files Expected to Change**:
  - `src/index.css`
  - `index.html` (Google Fonts link cleanup + theme-color + matching static pre-render header/hero tokens + `.webp` `og:image` fix)

---

## Phase 2 — Navigation Shell, Header Cart/Wishlist Access & Footer
- **Goals**: Restore missing Cart & Wishlist header triggers with live counts, streamline desktop/mobile navigation to 5 clear primary destinations, unify announcement bar, and replace dead Footer policy links with real accessible Policy modals/sections.
- **Files Expected to Change**:
  - `src/components/Navbar.tsx`
  - `src/components/Footer.tsx`
  - New UI primitives under `src/components/ui/` (e.g., `WishlistDrawer.tsx`, `PolicyModal.tsx`, `ConfirmDialog.tsx`)
  - `src/context/StoreContext.tsx` (minor state exposure for wishlist drawer if needed; remove unused `selectedProduct` if `ProductDetailModal` is retired)

---

## Phase 3 — Homepage, Shop Discovery & Unified Product Page
- **Goals**:
  - Redesign `HeroSection`, `CategoryGrid`, `ProductCard`, and `HomeView` into a unified editorial rhythm with consistent `16px`/`10px` radii, zero pill spam, clean typography, loading skeletons, interactive FAQ accordions, and zero CLS against `index.html`.
  - Upgrade `ShopView` with mobile price filter drawer/sheet, search query integration (`?q=`), in-stock filter toggle, and safe `variants` guards.
  - Polish `ProductPageView.tsx` + `ImageMagnifier.tsx` (accessible labels, clean specs tabs/accordions, sticky mobile Add-to-Cart bar) and retire orphaned `ProductDetailModal.tsx`.
- **Files Expected to Change**:
  - `src/App.tsx`
  - `src/components/HeroSection.tsx`
  - `src/components/CategoryGrid.tsx`
  - `src/components/ProductCard.tsx`
  - `src/components/ProductPageView.tsx`
  - `src/components/ImageMagnifier.tsx`
  - `src/components/UnboxingGallery.tsx`
  - Delete orphaned `src/components/ProductDetailModal.tsx`

---

## Phase 4 — Interactive Builders, Cart, Checkout, Tracking & Concierge Polish
- **Goals**:
  - Restyle `CartDrawer.tsx`, `GiftBoxBuilder.tsx` (remove literal `*...*` markdown), `CustomMixBuilder.tsx` (synchronize weight options), and `GiftWizard.tsx` (safe empty-variant checks, zero pulsing blobs) to unified tokens.
  - Upgrade `CheckoutView.tsx` (clear step/summary hierarchy, accessible form error summaries, intact idempotency & Shahi Box payload).
  - Fix `OrderTrackingView.tsx` 375px mobile stepper overflow and restyle printable invoice.
  - Align `BlogView.tsx`, `WholesaleForm.tsx`, `AiSommelierChat.tsx`, `AiImageStudio.tsx`, `WhatsAppButton.tsx`, and `PWAInstallButton.tsx` with unified palette and modal `Escape`/focus accessibility.
- **Files Expected to Change**:
  - `src/components/CartDrawer.tsx`
  - `src/components/GiftBoxBuilder.tsx`
  - `src/components/CustomMixBuilder.tsx`
  - `src/components/GiftWizard.tsx`
  - `src/components/CheckoutView.tsx`
  - `src/components/OrderTrackingView.tsx`
  - `src/components/BlogView.tsx`
  - `src/components/WholesaleForm.tsx`
  - `src/components/AiSommelierChat.tsx`
  - `src/components/AiImageStudio.tsx`
  - `src/components/WhatsAppButton.tsx`
  - `src/components/PWAInstallButton.tsx`

---

## Phase 5 — Modular Admin Dashboard Refactor & Missing CRUD Controls
- **Goals**:
  - Decompose `src/components/AdminDashboard.tsx` (4,781 lines) into focused tab & modal modules under `src/components/admin/` behind `AdminLayout` + `AdminAuthGate`.
  - Improve Google Sign-In resilience (`auth/popup-closed-by-user` clear copy + redirect sign-in option).
  - Remove fabricated static metrics (`+18.4%`, `Target: Rs. 4,500`), add responsive mobile navigation drawer + card-friendly tables, replace all 7 `window.confirm()` calls with `ConfirmDialog`, expose `urduName`/`packaging`/`shelfLife`/`nutritionFacts`/`healthBenefits` in Product modal, and add **Edit Category**, **Edit Shahi Box**, and **Edit Shahi Ingredient** modals.
  - Keep Firebase project IDs tucked inside Diagnostics tab only.
- **Files Expected to Change**:
  - `src/components/AdminDashboard.tsx` (slim orchestrator)
  - New modular files in `src/components/admin/*`

---

## Phase 6 — SEO, Structured Data, Accessibility & Fallback Asset Hygiene
- **Goals**:
  - Fix `RouteSeoManager.tsx` `.webp` OG image, add `BreadcrumbList` & approved-review `AggregateRating` JSON-LD when reviews exist, align canonical origin per owner approval, and keep `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`, and `public/.well-known/ard.json` synchronized.
  - Replace remaining `images.unsplash.com` fallback URLs in `StoreContext.tsx` / `src/data/mockData.ts` / components with verified local `/assets/images/*.webp` assets (leaving live Firestore URLs untouched).
  - Run full WCAG AA keyboard, focus-ring, `aria-label`, and `<label htmlFor>` pass across all interactive routes.
- **Files Expected to Change**:
  - `src/components/RouteSeoManager.tsx`
  - `src/data/mockData.ts`
  - `src/context/StoreContext.tsx`
  - `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`, `public/.well-known/ard.json`

---

## Phase 7 — Verification, Packaging & Regression Testing (Zero Auto-Deploy)
- **Test Cases & Checks**:
  1. `npx tsc --noEmit` & `npm run lint` — zero TypeScript or ESLint errors.
  2. `npm run build:ionos` — produces clean `dist/`, updates `public_html/` static assets cleanly while preserving `public_html/api/index.php` and `.htaccess`.
  3. Existing staging/verification scripts (`scripts/staging-runtime-test.mjs` / unit tests under `tests/`) pass.
  4. Manual responsive QA across `375px` (mobile), `768px` (tablet), and `1280px+` (desktop) for Home, Shop, PDP, Builders, Cart, Checkout, Tracking, and Admin tabs.
  5. Confirm zero horizontal overflow (`scrollWidth <= clientWidth`), zero console errors, accessible focus order, and accurate Cart/Order API payloads.

---

## Files Guaranteed Untouched (Unless Explicitly Authorized Later)
- `backend/` (all PHP 8.5 controllers, services, config, and `backend/routes/api.php` — *Note: `ProductController.php` & `SettingsController.php` would only change if owner explicitly requests new persisted SEO fields beyond existing `storeName`, `tagline`, `slug`, `shortDescription`*)
- `public_html/api/index.php` & `public_html/.htaccess` (PHP API routing untouched; `public_html/` frontend assets synced only in Phase 7 via `build:ionos`)
- `private/` (service account credentials & private secrets)
- `firebase-applet-config.json`, `src/firebase/config.ts`, `firestore.rules`, `DRAFT_firestore.rules`, `firestore.indexes.json`
- Server config (`server.ts`, `previewApi.ts`, `package.json` dependencies unless an accessibility/UI icon is already covered by `lucide-react`)
