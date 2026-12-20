# Eirvan Foods — Final Live Production Storefront Acceptance Report

- **Target Storefront:** `https://www.eirvanfoods.com`
- **Firebase Project:** `gen-lang-client-0351129330`
- **Firestore Database:** `ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`
- **Deployed Client Assets Verified:** `/assets/index-CaWiIXz9.js` (`437,614` bytes), `/assets/config-B1tMFZ5Q.js` (`5,397` bytes), `/assets/index-DHq0I7cc.css`, plus 31 dynamic route/feature chunks (`200 OK`)
- **Audit Mode:** Strictly read-only production verification (zero writes, zero orders submitted, zero production files/rules/DNS modified)
- **Audit Date:** 2026-12-10

---

## Executive Summary & Final Verdict

### **Final Verdict: `CONDITIONALLY ACCEPTED`**

The live `https://www.eirvanfoods.com` deployment passes **all security, privacy, rules-hardening, settings-split, HTTPS redirect, SEO/sitemap, tracking lookup guard, and public `WELCOME10` coupon verification checks**. Public settings (`public_settings/main` and `GET /api/settings`) are standardized on Eirvan Foods / Meezan Bank without any `raastId` or `pfaId` exposure, all 13 tested admin API endpoints reject anonymous access with `401`, private Firestore collections enforce `permission-denied`, and all 30 automated backend/frontend guard tests pass.

However, unconditional `PRODUCTION ACCEPTED` cannot be issued because:
1. **Two live Firestore catalog gaps (`P1`)** affect live storefront functionality: `shahi_boxes` contains `0` documents (disabling `/gift-builder` with a "Currently Unavailable" message) and `categories` contains `0` documents (reducing `/shop` filter tabs to `All Products (12)` only).
2. **Three dead Unsplash image URLs (`P2`, HTTP `404`)** remain stored on 4 live Firestore product documents (`prod-1`, `prod-5`, `prod-8`, `prod-10`), causing browser 404 image requests prior to frontend fallback recovery.
3. **Production write & headless browser constraints:** Live checkout submission (`POST /api/orders`), stock deduction, real order tracking response inspection (`masked` / `full`), review/wholesale submission, expired/usage-capped live coupons, headless viewport rendering (`375px–1920px`), and Core Web Vitals could not be executed in a strictly read-only environment without Playwright/Chromium.

---

## Detailed Acceptance Audit Matrix

### Section A — Storefront & Navigation (`https://www.eirvanfoods.com`)

| Test Name | Status | Exact Observed Evidence | URL / Endpoint | Mode | Severity | Recommended Fix |
|---|---|---|---|---|---|---|
| Homepage HTTP load & HTML shell | **PASS** | Returns `200 OK`, `15,404` bytes gzip HTML, TTFB `222ms`; `<title>`, `<meta name="description">`, OG/Twitter tags, canonical URL, and JSON-LD `@graph` (`Organization`, `LocalBusiness`, `WebSite`) present. | `GET https://www.eirvanfoods.com/` | Read-Only Live | None | None |
| Canonical HTTPS + `www` 301 redirects | **PASS** | `http://www.eirvanfoods.com/`, `http://eirvanfoods.com/`, and `https://eirvanfoods.com/` all return `301` redirecting to `https://www.eirvanfoods.com/`. | `http(s)://(www.)eirvanfoods.com/` | Read-Only Live | None | None |
| Core storefront routes HTTP reachability | **PASS** | `/`, `/shop`, `/track`, `/gift-builder`, `/select-ingredients`, `/wholesale`, `/blog`, plus all 24 URLs listed in `/sitemap.xml`, returned `200 OK`. | `https://www.eirvanfoods.com/*` | Read-Only Live | None | None |
| Production JS & CSS bundle loading | **PASS** | Entry bundle `/assets/index-CaWiIXz9.js`, Firebase config `/assets/config-B1tMFZ5Q.js`, stylesheet `/assets/index-DHq0I7cc.css`, and all 31 dynamic JS chunks returned `200 OK`. | `/assets/*` | Read-Only Live | None | None |
| Local image & brand assets availability | **PASS** | All 17 local product, category, gift-box, PWA icon, and logo assets returned `200 OK`. | `/assets/images/*`, `/favicon*`, `/icon-*` | Read-Only Live | None | None |
| Live Firestore `products` catalog sync | **PASS** | Anonymous Firestore query read 12 live product documents with 0 structural field errors. | Firestore `products` | Read-Only Live | None | None |
| Live Firestore `categories` catalog sync | **FAIL** | Live Firestore `categories` returned `0` documents. `StoreContext.tsx` overwrites `INITIAL_CATEGORIES` with `[]`, so `/shop` filter tabs only render `All Products (12)`. | Firestore `categories`, `/shop` | Read-Only Live | **P1** | Run `Backfill Missing Catalog` (`POST /api/settings/backfill`) from `/admin` to seed the 5 standard categories safely. |
| Live Gift Box Builder (`/gift-builder`) data | **FAIL** | Live Firestore `shahi_boxes` returned `0` documents. `StoreContext.tsx` sets `shahiMixBoxes = []`, causing `GiftBoxBuilder.tsx` to display `"Shahi Mix Gift Box Builder Currently Unavailable"`. | Firestore `shahi_boxes`, `/gift-builder` | Read-Only Live | **P1** | Run `Backfill Missing Catalog` (`POST /api/settings/backfill`) from `/admin` to populate `shahi_boxes` (`box-olive-luxe`, `box-pine`, `box-velvet`). |
| Live Custom Mix (`shahi_ingredients`) data | **PASS (PARTIAL CATALOG)** | Live Firestore `shahi_ingredients` returned 3 active ingredients (`ing-chilgoza`, `ing-mamra`, `ing-walnut`); `/select-ingredients` works with these 3, though 3 catalog items (`ing-cashew`, `ing-ajwa`, `ing-pistachio`) are absent live. | Firestore `shahi_ingredients`, `/select-ingredients` | Read-Only Live | **P2** | Seed missing `shahi_ingredients` via `/admin` Backfill Missing Catalog if full 6-ingredient selection is desired. |
| Live product image URL health (external links) | **FAIL** | Across 15 unique image URLs on the 12 live products + 3 live ingredients, 12 returned `200 OK` and **3 Unsplash URLs returned `HTTP 404`** across 4 products: `prod-5` (`photo-1536591375315-1b83681403bf`), `prod-8` (`photo-1505253758473-96b46deae2cd`), `prod-10` (`photo-1590483736622-39da86788790`), and `prod-1` gallery image #2 (`photo-1536591375315-1b83681403bf`). Frontend `onError` swaps in local fallbacks, but 404 network failures and broken OG/schema URLs persist. | Live `products` (`prod-1`, `prod-5`, `prod-8`, `prod-10`) | Read-Only Live | **P2** | Update `prod-1`, `prod-5`, `prod-8`, and `prod-10` in `/admin` (or Firestore) to use existing `200 OK` `/assets/images/*` paths already defined in `mockData.ts`. |
| UI rendering, mobile drawer, desktop layout, JS runtime console (`375px–1920px`) | **NOT TESTED — BROWSER AUTOMATION UNAVAILABLE** | Headless Chromium/Playwright/Puppeteer is not installed in this audit environment (`no-browser-pkg`). Desktop/mobile pixel rendering, hamburger drawer clicks, and live browser console could not be executed here. Verified via source inspection (`Navbar.tsx`, `Footer.tsx`, `CartDrawer.tsx`, `ProductPageView.tsx`). | `https://www.eirvanfoods.com/*` | Browser Execution Required | None (Owner Browser Sign-Off Reported) | Owner already confirmed browser console clean across final 5 browser checks; perform manual visual spot-check on mobile `375px` and `/gift-builder` after catalog backfill. |

---

### Section B — Product, Variant, Cart & Wishlist Workflows

| Test Name | Status | Exact Observed Evidence | URL / Endpoint | Mode | Severity | Recommended Fix |
|---|---|---|---|---|---|---|
| Product detail routes & SEO URL structure | **PASS** | `/sitemap.xml` lists all product URLs (`/product/*`), and all 24/24 sitemap URLs returned `200 OK`. | `/product/:slug` | Read-Only Live | None | None |
| Product detail rendering, variant selector, pricing, image magnifier, reviews display | **PASS (CODE INSPECTION ONLY)** | Verified in `ProductPageView.tsx` and `ProductCard.tsx`: active variant selection updates PKR price/salePrice/SKU/stock guard, enforces `max = availableStock`, triggers local `LOCAL_FALLBACK_IMAGES` on error, and filters approved reviews cleanly. Live DOM interaction requires browser automation. | `ProductPageView.tsx`, `ProductCard.tsx` | Code Inspection | None | None |
| Cart drawer math, free shipping threshold (`Rs. 3,500`), persistence | **PASS (CODE INSPECTION ONLY + UNIT TESTS)** | Verified `StoreContext.tsx` & `CartDrawer.tsx` + `tests/payment-and-orders.test.mjs` (#21): `subtotal`, `freeShippingThreshold = 3500`, `standardShippingRate = 250`, `remainingForFreeShipping`, and `localStorage` persistence (`zds_cart`) match backend `OrderController` rules. | `StoreContext.tsx`, `CartDrawer.tsx` | Code Inspection + Unit Test | None | None |
| Default empty wishlist seeding behavior | **PASS (MINOR UX NOTE — CODE INSPECTION)** | `StoreContext.tsx:258` seeds first-time visitors with empty `zds_wishlist` to `['prod-3', 'prod-9']` instead of `[]`. Safe functionally, but unexpected for new shoppers. | `StoreContext.tsx:258` | Code Inspection | **P3** | Change initial default wishlist to `[]` if an empty wishlist is preferred for first-time guests. |

---

### Section C — Checkout Validation & Order Creation

| Test Name | Status | Exact Observed Evidence | URL / Endpoint | Mode | Severity | Recommended Fix |
|---|---|---|---|---|---|---|
| Live `public_settings/main` & `GET /api/settings` checkout config | **PASS** | Live `GET /api/settings` and Firestore `public_settings/main` return `storeName: "Eirvan Foods"`, `contactPhone: "+92 317 6369458"`, `whatsappNumber: "+92 317 6369458"`, `contactEmail: "eirvanfoods@gmail.com"`, `freeShippingThreshold: 3500`, `standardShippingRate: 250`, `codEnabled: true`, and `bankDetails` (`Meezan Bank`, `Eirvan Foods`, `02310104829101`, `PK45MEZN0002310104829101`). Zero `raastId` or `pfaId`. | `GET /api/settings`, `public_settings/main` | Read-Only Live | None | None |
| Checkout payment methods (`COD`, `BankTransfer`, `Raast` mobile IBAN without `raastId`) | **PASS (CODE INSPECTION + BUNDLE SCAN + UNIT TESTS)** | Inspected `CheckoutView.tsx`, `OrderController.php`, live bundle `/assets/index-CaWiIXz9.js`, and `tests/business-settings.test.mjs`: all 3 payment methods preserved (`cod`, `bank_transfer`, `raast` IBAN transfer), while `raastId` occurrence count across all 33 live JS files is `0`. | `CheckoutView.tsx`, `/assets/index-CaWiIXz9.js` | Read-Only Live + Code Inspection | None | None |
| Checkout client & server validation (`name`, PK mobile, city, province, address, stock, server recomputation) | **PASS (CODE INSPECTION + UNIT TESTS)** | Inspected `CheckoutView.tsx`, `RequestValidator.php`, `OrderController.php`, and `tests/payment-and-orders.test.mjs`: phone normalization (`03XXXXXXXXX`), city/province/address checks, idempotency key + order fingerprint, server-side catalog pricing & stock deduction transaction verified in code. | `CheckoutView.tsx`, `OrderController.php`, `RequestValidator.php` | Code Inspection + Unit Test | None | None |
| Final live order creation (`POST /api/orders`), order receipt, stock deduction, idempotency | **NOT TESTED — PRODUCTION WRITE REQUIRED** | Submitting `POST /api/orders` writes a real customer order into Firestore `orders`, creates `order_idempotency`, deducts live product stock, and increments coupon `usageCount`. Prohibited under production safety rules. | `POST https://www.eirvanfoods.com/api/orders` | Production Write Required | None | Owner may perform one controlled live COD test order with a real/testable phone number and immediately cancel/restock via `/admin`. |

---

### Section D — Coupons & Pricing

| Test Name | Status | Exact Observed Evidence | URL / Endpoint | Mode | Severity | Recommended Fix |
|---|---|---|---|---|---|---|
| Active coupon `WELCOME10` above minimum (`subtotal: 5000`) | **PASS** | `POST /api/coupons/validate` returned `200 {"success":true, ... "discountAmount":500, "coupon":{"minOrderAmount":2000,"discountType":"percentage","discountValue":10,"usageCount":142,"code":"WELCOME10","isActive":true,"expiryDate":"2026-12-31"}}`. | `POST /api/coupons/validate` | Read-Only Live | None | None |
| Large subtotal discount math (`subtotal: 1000000`) | **PASS** | Returned `200 {"success":true, ... "discountAmount":100000}`. | `POST /api/coupons/validate` | Read-Only Live | None | None |
| Minimum order threshold enforcement (`subtotal: 500`, `0`, `-500`, `"abc"`) | **PASS** | All four sub-threshold/malformed subtotal payloads returned `200 {"success":false,"message":"This coupon requires a minimum cart order of Rs. 2,000."}`. | `POST /api/coupons/validate` | Read-Only Live | None | None |
| Inactive / invalid / nonexistent coupon codes | **PASS** | `EIRVAN500`, `SHAHIGOLD`, `INVALIDCODE999`, `FAKECODE123` (`subtotal: 5000`) all returned `200 {"success":false,"message":"Invalid or inactive coupon code."}`; empty string `""` returned `400 {"success":false,"error":"Please enter a valid promo code."}`. | `POST /api/coupons/validate` | Read-Only Live | None | None |
| Live expired & usage-capped coupon runtime test | **NOT TESTED — NO PUBLIC FIXTURE / WRITE REQUIRED** | Direct Firestore `coupons` reads are blocked for anonymous users (`permission-denied`), so no known live expired or usage-capped coupon code exists to probe read-only without creating one (`POST /api/coupons`, admin write). Expiry (`Asia/Karachi` end-of-day in `OrderController.php:963`) and `usageLimit` checks verified in `CouponController.php` & `OrderController.php`. | `POST /api/coupons/validate` | Code Inspection (Live Fixture Unavailable) | None | Test an expired/usage-capped coupon via `/admin` coupon toggle if desired during controlled owner QA. |

---

### Section E — Order Tracking (`https://www.eirvanfoods.com/track`)

| Test Name | Status | Exact Observed Evidence | URL / Endpoint | Mode | Severity | Recommended Fix |
|---|---|---|---|---|---|---|
| Tracking route & bundle load | **PASS** | `GET /track` returns `200 OK`; UI chunk loads cleanly (`200 OK`). | `https://www.eirvanfoods.com/track` | Read-Only Live | None | None |
| Missing fields & malformed phone validation | **PASS** | `POST /api/tracking` with `{}` returned `422` missing reference/phone message; `{orderNumber:"ZDS-2026-000000", phone:"12345"}` returned `422` invalid Pakistani mobile format message. | `POST /api/tracking` | Read-Only Live | None | None |
| Pakistani mobile format parity (`03...`, `03XX-...`, `+92 ...`, `0092...`) & non-existent order | **PASS** | All four Pakistani mobile formats and fake `trackingToken` against non-existent `ZDS-2026-000000` normalized without 422 error and returned safe non-enumerating `404 {"success":false,"error":"No matching order found for those details."}`. | `POST /api/tracking` | Read-Only Live | None | None |
| Real order tracking masked vs full token PII inspection | **NOT TESTED — NO REAL ORDER CREDENTIAL** | Direct `orders` collection queries are `permission-denied`, and no real active customer `orderNumber` + (`phone` or `trackingToken`) is used in this read-only audit. | `POST /api/tracking` | Read-Only Constraint | None | Verified in code (`TrackingController.php`): `masked` mode hides street address, masks name (`F*****`), and masks phone (`03XX-****-XXX`). |
| Token-mode response field hygiene | **PASS (MINOR CODE NOTE)** | In `TrackingController.php:84` (`full` token mode), `trackingTokenHash`, `idempotencyKey`, `normalizedPhone`, `_docId`, `_updateTime` are stripped, though `internalNotes` is not explicitly unset. Frontend `OrderTrackingView.tsx` never renders `internalNotes`. | `TrackingController.php:84` | Code Inspection | **P3** | Explicitly `unset($order['internalNotes'])` in `TrackingController::lookup()` full-token branch as defense-in-depth. |

---

### Section F — Security, Privacy & Firestore Rules Enforcement

| Test Name | Status | Exact Observed Evidence | URL / Endpoint | Mode | Severity | Recommended Fix |
|---|---|---|---|---|---|---|
| Anonymous Firestore denial on sensitive collections | **PASS** | Anonymous Firestore SDK reads returned `permission-denied` on `private_settings/main`, `settings/main`, `orders`, `coupons`, `wholesale_inquiries`, `admins`, `order_idempotency`, and unfiltered `reviews`. | Firestore named DB | Read-Only Live | None | None |
| Anonymous Firestore public reads (`public_settings/main`, `products`, `approved reviews`) | **PASS** | `public_settings/main` (1 doc), `products` (12 docs), and filtered `reviews` where `status == 'approved'` (4 docs) read cleanly without permission warnings. Approved review docs contained 0 PII keys (`phone`/`email`/`address`). | Firestore named DB | Read-Only Live | None | None |
| Admin API authentication enforcement (`13` endpoints) | **PASS** | Anonymous requests returned `401 {"success":false,"error":"Authentication required."}` on `GET /api/settings/private`, `PUT /api/settings`, `PUT /api/settings/private`, `POST /api/settings/migrate`, `POST /api/settings/backfill`, `GET /api/orders`, `PATCH /api/orders/:id/status`, `GET /api/coupons`, `POST /api/coupons`, `GET /api/reviews`, `GET /api/wholesale`, `POST /api/products`, and `POST /api/ai/generate-image`. | `/api/*` | Read-Only Live | None | None |
| Unauthenticated `GET /api/auth/session` & `GET /api/health` | **PASS** | `GET /api/auth/session` returned `200 {"success":true,"authenticated":false,...}`; `GET /api/health` returned `200`. | `/api/auth/session`, `/api/health` | Read-Only Live | None | None |
| Sensitive server files & Apache dotfiles blocked | **PASS** | `/.env`, `/package.json`, `/composer.json`, `/secrets.php`, `/service-account.json`, and `/api/.htaccess` all returned `403 Forbidden`. | `https://www.eirvanfoods.com/*` | Read-Only Live | None | None |
| Client JS bundle secret/PII leak scan (`33` files) | **PASS** | Scan of all 33 deployed JS files found **0** `raastId`, **0** `PFA ID`, and **0** `BEGIN PRIVATE KEY` / service account secrets (`AIzaSy...` in `config-B1tMFZ5Q.js` is only the public Firebase Web SDK key; `03008472911`/`924235789120`/`@zauqesehat.pk` in `index-CaWiIXz9.js` are defensive legacy-scrubbing constants). | `/assets/*.js` | Read-Only Live | None | None |
| Security response headers (`/` vs `/api/*`) | **PASS (WITH P3 HSTS GAP ON HTML)** | Both `/` and `/api/settings` emit `x-content-type-options: nosniff`, `x-frame-options: SAMEORIGIN`, and `referrer-policy: strict-origin-when-cross-origin`. `/api/settings` emits `strict-transport-security: max-age=31536000; includeSubDomains` (`SecurityHeadersMiddleware.php:27`), whereas Apache static HTML `/` omits `Strict-Transport-Security`. | `https://www.eirvanfoods.com/` & `/api/settings` | Read-Only Live | **P3** | Add `Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains" env=HTTPS` in `public_html/.htaccess`. |

---

### Section G — Performance, Caching & Technical SEO

| Test Name | Status | Exact Observed Evidence | URL / Endpoint | Mode | Severity | Recommended Fix |
|---|---|---|---|---|---|---|
| Discovery & SEO files (`/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/.well-known/ard.json`, `/llms.txt`, `/llms-full.txt`, `/sw.js`) | **PASS** | All 7 discovery/PWA files returned `200 OK`. `sitemap.xml` contains 24 URLs, and **24/24 returned `200 OK`**. | Root discovery endpoints | Read-Only Live | None | None |
| HTTP compression & cache headers | **PASS** | `/` uses `gzip` + `cache-control: no-cache, no-store, must-revalidate`; hashed JS/CSS chunks use `public, max-age=31536000, immutable`; images use `public, max-age=604800, stale-while-revalidate=86400`. | `/`, `/assets/*` | Read-Only Live | None | None |
| SPA dynamic route meta tags for non-JS crawlers | **PASS (ARCHITECTURE NOTE)** | `RouteSeoManager.tsx` updates canonical/title/meta/Product JSON-LD post-hydration via React `useEffect`. Initial HTML `curl` to subroutes serves the base `index.html` tags (works for JS-rendering crawlers like Googlebot, static for non-JS unfurlers). | `RouteSeoManager.tsx` | Read-Only + Code Inspection | **P3** | Acceptable for React SPA; only add PHP/edge pre-rendering if social unfurlers require per-product OG previews without JS. |
| Core Web Vitals (LCP, INP, CLS) & Lighthouse | **NOT TESTED — BROWSER AUTOMATION UNAVAILABLE** | Real browser engine unavailable in container (`no-browser-pkg`). Static TTFB on `/` measured at `222ms` (`15,404` bytes compressed HTML). | `https://www.eirvanfoods.com/` | Browser Execution Required | None | Run PageSpeed Insights / Chrome DevTools Lighthouse externally on `/` and `/shop` after catalog backfill. |
| Automated unit & security regression suite | **PASS** | `node --import tsx --test tests/*.test.mjs` executed **30/30 passing tests** (`0` failed, `0` skipped) covering auth guards, business settings, Raast ID removal, cart/order calculations, phone normalization, and PHP 8.5 checks. | Local test suite | Read-Only Test Run | None | None |

---

## Required Separated Summary Sections

### 1. Verified Live Tests
- **HTTP & Redirects:** `http://www.eirvanfoods.com/`, `http://eirvanfoods.com/`, `https://eirvanfoods.com/` all `301` → `https://www.eirvanfoods.com/`; `/`, `/shop`, `/track`, `/gift-builder`, `/select-ingredients`, `/wholesale`, `/blog`, and **24/24** `/sitemap.xml` URLs all returned `200 OK` (`222ms` TTFB on `/`).
- **Bundles & Assets:** All 33 deployed JS chunks, `/assets/index-DHq0I7cc.css`, 17 local images/icons, and 7 SEO/PWA discovery files (`/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/.well-known/ard.json`, `/llms.txt`, `/llms-full.txt`, `/sw.js`) returned `200 OK`; 0 `raastId` / 0 `PFA ID` / 0 private keys in JS bundles.
- **Public & Security Endpoints:** `GET /api/health` (`200`), `GET /api/auth/session` (`200`, `authenticated:false`), `GET /api/settings` (`200`, standardized Eirvan Foods / Meezan Bank without `raastId`), **13/13** admin endpoints returned `401` anonymously, and **6/6** sensitive server files (`/.env`, `/package.json`, `/composer.json`, `/secrets.php`, `/service-account.json`, `/api/.htaccess`) returned `403`.
- **Live Firestore Rules & Content:** Anonymous read `PASS` on `public_settings/main` (clean), `products` (12 docs), `shahi_ingredients` (3 docs), and approved `reviews` (4 docs, 0 PII); `permission-denied` on `private_settings/main`, `settings/main`, `orders`, `coupons`, `wholesale_inquiries`, `admins`, `order_idempotency`, and unfiltered `reviews`.
- **Live Coupon & Tracking APIs:** `WELCOME10` validated (`10%` off at `5000`, rejected below `2000` including `500`, `0`, `-500`, `"abc"`), nonexistent codes returned `200 success:false`, empty promo returned `400`, `POST /api/tracking` returned `422` on missing/bad phone and uniform `404` across all valid PK mobile formats (`03...`, `03XX-...`, `+92 ...`, `0092...`) and fake token.
- **Live Failures Detected:** `categories` (`0` docs), `shahi_boxes` (`0` docs disabling `/gift-builder`), `shahi_ingredients` partial (`3` docs), and **3 Unsplash `404` URLs** across live Firestore `products` (`prod-1`, `prod-5`, `prod-8`, `prod-10`).

### 2. Code-Inspection-Only Checks
- `ProductPageView.tsx` & `ProductCard.tsx` variant switching, sale price display, out-of-stock clamping, `LOCAL_FALLBACK_IMAGES` error handler, and review display.
- `CartDrawer.tsx` & `StoreContext.tsx` cart item updates, free-shipping progress bar (`Rs. 3,500`), `localStorage` persistence, and wishlist initialization (`['prod-3', 'prod-9']`).
- `CheckoutView.tsx`, `RequestValidator.php`, & `OrderController.php` form field validation, COD / BankTransfer / Raast mobile IBAN option rendering without `raastId`, fingerprint/idempotency generation, and server-side price/stock transaction logic.
- `TrackingController.php` `masked` vs `full` PII filtering (`internalNotes` check) and `SecurityHeadersMiddleware.php` HSTS header logic.
- `RouteSeoManager.tsx` client-side dynamic meta/canonical/Product JSON-LD updates.

### 3. Tests Not Run
- **Live checkout order creation (`POST /api/orders`), stock deduction, idempotency replay, and order confirmation screen:** `NOT TESTED — PRODUCTION WRITE REQUIRED`.
- **Live review submission (`POST /api/reviews`) and wholesale inquiry submission (`POST /api/wholesale`):** `NOT TESTED — PRODUCTION WRITE REQUIRED`.
- **Live expired or usage-limit-exhausted coupon test (`POST /api/coupons/validate`):** Not executed because `coupons` cannot be queried anonymously to obtain a live expired/capped code and creating one requires an admin write.
- **Live `POST /api/tracking` hit on a real active order (`masked` & `full` token response):** Not executed because no live customer order reference + phone/token is exposed read-only.
- **Headless browser UI/responsive verification (`375px–1920px`), DOM click-through, live browser JS error capture, and Core Web Vitals (`LCP`, `INP`, `CLS`):** `NOT TESTED — BROWSER AUTOMATION UNAVAILABLE` (no Chromium/Playwright/Puppeteer in container).

### 4. Issues Requiring Code Changes
1. **`[P3]` Add static HTML HSTS header in `public_html/.htaccess`:** Currently PHP endpoints set `Strict-Transport-Security`, while static HTML responses (`/`) from Apache do not. Add `Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains" env=HTTPS`.
2. **`[P3]` Explicitly unset `internalNotes` in `backend/controllers/TrackingController.php:84`:** Defense-in-depth for `full` cryptographic-token tracking responses so internal admin notes are never serialized even if populated later.
3. **`[P3]` Consider changing initial guest wishlist in `src/context/StoreContext.tsx:258`:** Default `[]` instead of pre-seeding `['prod-3', 'prod-9']` for first-time visitors (low priority, cosmetic UX).
4. **`[P2/Architectural Note]` Empty Firestore collection fallback handling (`StoreContext.tsx:444-446`):** Currently when `categories` or `shahi_boxes` exists in Firestore rules as readable yet has `0` documents, `onSnapshot` replaces `INITIAL_CATEGORIES` / `INITIAL_SHAHI_MIX_BOXES` with `[]`, hiding `/shop` category tabs and disabling `/gift-builder`. (Resolving the Firestore data below fixes this immediately without needing risky client-side masking, though adding an empty-snapshot guard or backfill notice is optional.)

### 5. Risks Requiring Owner Approval
1. **`[P1 — Priority Owner Action]` Run catalog backfill in `/admin` (`POST /api/settings/backfill`):** Required to populate live Firestore `categories` (5 categories) and `shahi_boxes` (3 gift box styles) — plus remaining `shahi_ingredients` if desired — so `/gift-builder` and `/shop` category tabs become live for shoppers.
2. **`[P2 — Owner Catalog Cleanup]` Replace dead Unsplash `404` URLs on 4 live Firestore `products` docs (`prod-1`, `prod-5`, `prod-8`, `prod-10`):** In `/admin` Products, replace `images.unsplash.com/photo-1536591375315-1b83681403bf`, `photo-1505253758473-96b46deae2cd`, and `photo-1590483736622-39da86788790` with the verified `/assets/images/*` URLs already hosted on `https://www.eirvanfoods.com` (`200 OK`).
3. **`[Acceptance Sign-Off]` Optional controlled live checkout & tracking test by owner:** If full end-to-end write sign-off is desired, place one controlled test COD order at `https://www.eirvanfoods.com`, verify both `OrderTrackingView` (`masked` and `full` token) and stock decrement, then cancel/restock via `/admin`. Also run Google PageSpeed Insights externally for Core Web Vitals baselines.
