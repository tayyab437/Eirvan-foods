# Eirvan Foods — Responsive Verification Report

**Audit Date:** 2026-12-10  
**Target Viewports:** `375px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`  
**Audit Scope:** Customer Storefront (`/`, `/shop`, `/product/:slug`, `/gift-builder`, `/custom-mix`, `/select-ingredients`, `/checkout`, `/track`, `/blog`, `/wholesale`, Cart/Wishlist drawers) & Staff Operations Portal (`/admin`).

---

## 1. Execution Status & Tooling Disclosure

| Verification Method | Status | Reason / Evidence |
|---|---|---|
| Live Browser Visual Rendering & Screenshot Capture (`375px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`) | **NOT TESTED** | Container probe confirmed zero headless Chromium, Chrome, Firefox, or Playwright binaries installed. Rendered pixel geometry, computed horizontal overflow checks (`document.documentElement.scrollWidth <= window.innerWidth`), font wrapping, and mobile tap-target spacing in a live browser were **not executed**. |
| Static Responsive Layout & Tailwind CSS Audit | **PASS (Code Inspection)** | Inspected Tailwind v4 layout classes, container max-widths, overflow wrappers, media aspect ratios, navigation/filter drawers, and sticky mobile bars across all components in `src/` and `index.html`. |

*Note: Static layout code inspection does not substitute for live browser viewport verification. All live visual checks remain **NOT TESTED** until executed in Chrome/Playwright.*

---

## 2. Viewport-by-Viewport Layout Audit Matrix

| Viewport Tier | Primary Structural Breakpoints | Key Responsive Mechanisms Inspected in Source | Live Visual Status |
|---|---|---|---|
| **Mobile Narrow (`375px`)** | Base (`< 640px`), `max-w-full overflow-x-hidden` root guards (`index.html`, `App.tsx`) | Stacked 1-col hero (`HeroSection.tsx`), slide-out mobile nav drawer with concierge call/WhatsApp/email cards (`Navbar.tsx`), mobile filter drawer (`App.tsx`), 1-col product/category grids (`grid-cols-1`), `CartDrawer`/`WishlistDrawer` full-width `max-w-md`, PDP sticky mobile bottom Add-to-Bag bar (`sm:hidden` in `ProductPageView.tsx`), vertical tracking timeline (`OrderTrackingView.tsx`), Admin mobile drawer replacing sidebar (`AdminLayout.tsx`). | **NOT TESTED** |
| **Mobile Standard (`390px`)** | Base (`< 640px`), touch spacing `p-3.5` / `py-3` | Identical responsive mobile hierarchy; `Navbar.tsx` search popover bounded at `w-[calc(100vw-1.5rem)] max-w-sm`; horizontal category chip strip with `overflow-x-auto`. | **NOT TESTED** |
| **Tablet (`768px`)** | `md:` (`768px`) & `sm:` (`640px`) | Announcement bar displays standardized concierge links (`+92 317 6369458` + WhatsApp); Shop switches to 2-col product grid (`sm:grid-cols-2`); Category & Blog grids switch to 2–3 cols; PDP gallery/details split cleanly; Admin KPI cards use `sm:grid-cols-2`; wide Admin tables enclosed inside `overflow-x-auto`. | **NOT TESTED** |
| **Compact Desktop (`1024px`)** | `lg:` (`1024px`) | Desktop primary navigation + announcement email link (`hidden lg:flex`); Hero enters 12-col split (`lg:grid-cols-12`); Shop activates persistent desktop filter sidebar; PDP locks 2-col image + purchase column (`lg:grid-cols-12`); Checkout enters sticky 2-col order summary (`lg:grid-cols-12`); Admin renders persistent `w-60` left sidebar (`AdminLayout.tsx`). | **NOT TESTED** |
| **Standard Desktop (`1440px`)** | `xl:` (`1280px`) & `max-w-7xl` (`1280px` container) | Centered `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8` gutters hold comfortable measure (`max-w-xl` hero copy, 4-col home featured grid `lg:grid-cols-4`, 3-col filtered shop grid, PWA install action visible `hidden xl:block` in `Navbar.tsx`). Admin main panel displays 4-col KPI row (`xl:grid-cols-4`) and orders table inside `flex-1 min-w-0` without horizontal page bleed. | **NOT TESTED** |
| **Wide Desktop (`1920px`)** | `max-w-7xl` storefront / `max-w-[1600px]` admin canvas | Outer `#FAF7F1` canvas prevents ultra-wide line stretch; full-bleed header/footer borders span 1920px while foreground grids stay crisp and centered within `max-w-7xl`. | **NOT TESTED** |

---

## 3. Specific Responsive Watchpoints for Post-Upload Browser QA

1. **`AdminOrdersTab.tsx` (`min-w-[1250px]`) & `AdminWholesaleTab.tsx` (`min-w-[900px]`):** Wrapped in `<div className="overflow-x-auto w-full">` inside `flex-1 min-w-0` so narrow `375px–1024px` screens scroll inside the table wrapper rather than breaking body width. Verify smooth touch scrolling on real mobile hardware.
2. **`ProductPageView.tsx` Sticky Mobile CTA (`sm:hidden fixed bottom-0`) vs `WhatsAppButton.tsx` (`bottom-5 right-5`):** Verify at `375x812` and `390x844` that the floating WhatsApp widget does not overlap the bottom `Add to Bag` bar on mobile PDPs.
3. **`ImageMagnifier.tsx`:** Verify touch-move panning on `375px`–`768px` never blocks natural vertical scroll on product pages.
4. **`Navbar.tsx` Mobile Menu:** Verify tap target spacing (`>= 44px`) for all 3 standardized contact action cards (`tel:+923176369458`, `wa.me/923176369458`, `mailto:eirvanfoods@gmail.com`) inside the mobile drawer at `375px`.

---

## 4. Browser QA Command Template (For Developer Workstation)

```bash
# Run on a local machine with Playwright + Chromium installed against preview or staging:
npx playwright test --project=chromium
```

Assert on `/`, `/shop`, `/product/kashmiri-mamra-almonds-aaa`, `/gift-builder`, `/custom-mix`, `/checkout`, `/track`, `/blog`, `/wholesale`, and `/admin` at `375`, `390`, `768`, `1024`, `1440`, `1920` px:
- `document.documentElement.scrollWidth <= window.innerWidth` (`0` horizontal page overflow).
- All primary CTAs, nav links, and footer contact anchors are unobstructed and clickable.
- All WebP/PNG images report `img.complete && img.naturalWidth > 0`.
