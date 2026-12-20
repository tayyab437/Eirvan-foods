# Eirvan Foods — Production Catalog Remediation Plan

- **Prepared From:** Read-only inspection of live Firestore, live `https://www.eirvanfoods.com` assets, and repository source files
- **Target Domain:** `https://www.eirvanfoods.com`
- **Firebase Project:** `gen-lang-client-0351129330`
- **Named Firestore Database:** `ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`
- **Status:** Read-Only Preparation Complete — **Awaiting Owner Approval Before Any Production Change**

---

## 1. Exact Cause of Each Issue

### P1 — Empty `categories` (`0` docs) and `shahi_boxes` (`0` docs), plus Partial `shahi_ingredients` (`3` docs)

1. **Unintentional missing initialization (not intentional empty state):**
   - `src/context/StoreContext.tsx` (lines 426–450) previously removed unauthenticated client-side auto-seeding during Firestore security hardening because `firestore.rules` restricts writes on `categories`, `shahi_boxes`, `shahi_ingredients`, and `products` strictly to verified admins (`isAdmin()`).
   - Live Firestore already has **`12` `products`** and **`3` `shahi_ingredients`** (`ing-chilgoza`, `ing-mamra`, `ing-walnut`) populated from an earlier seed revision (using legacy Unsplash image URLs), while **`categories` (`0` docs)** and **`shahi_boxes` (`0` docs)** were never initialized in the named database.
2. **Why the storefront shows empty state despite bundled `INITIAL_*` constants:**
   - Although `src/data/mockData.ts` defines `INITIAL_CATEGORIES` (5 documents) and `INITIAL_SHAHI_MIX_BOXES` (3 documents), `StoreContext.tsx` subscribes via `onSnapshot` (`db_initPublicSync` in `src/services/firestoreService.ts`) and immediately overwrites the initial React state with the live Firestore array (`[]` when collections have `0` documents):
     - `categoriesList = []` causes `/shop` category filter tabs to display **`All Products (12)` only** (`src/context/StoreContext.tsx:739–755`, `src/App.tsx:449–468`), and causes Admin Product Editor's Category `<select>` dropdown (`AdminProductModal.tsx:234`) to render empty options unless categories exist.
     - `shahiMixBoxes = []` triggers the unavailability guard in `src/components/GiftBoxBuilder.tsx:219–233`, rendering **`"Shahi Mix Gift Box Builder Currently Unavailable"`** on `/gift-builder`.
   - Meanwhile, `/select-ingredients` (`CustomMixBuilder.tsx`) currently works with only **3** of 6 ingredients (`ing-chilgoza`, `ing-mamra`, `ing-walnut`), because `ing-cashew`, `ing-ajwa`, and `ing-pistachio` were not initialized into `shahi_ingredients`.

### P2 — Broken External Product Images on `prod-1`, `prod-5`, `prod-8`, and `prod-10`

1. **Dead Unsplash URLs stored in live Firestore `products`:**
   - Three `images.unsplash.com` URLs present on live product records now return **HTTP `404 Not Found`** directly from Unsplash's CDN:
     - `https://images.unsplash.com/photo-1536591375315-1b83681403bf?auto=format&fit=crop&w=800&q=80` → `404` (`prod-5` `imageUrl` & `galleryImages[0]`; `prod-1` `galleryImages[1]`)
     - `https://images.unsplash.com/photo-1505253758473-96b46deae2cd?auto=format&fit=crop&w=800&q=80` → `404` (`prod-8` `imageUrl` & `galleryImages[0]`)
     - `https://images.unsplash.com/photo-1590483736622-39da86788790?auto=format&fit=crop&w=800&q=80` → `404` (`prod-10` `imageUrl` & `galleryImages[0]`)
2. **Runtime & SEO impact:**
   - Shoppers hit client-side `404` network requests before `onError` (`src/utils/imageFallback.ts`) swaps in local fallback assets, while `<meta property="og:image">` / Product JSON-LD (`RouteSeoManager.tsx`) reference dead `404` URLs.
   - Note: `public_html/uploads/products/` currently contains only `.gitkeep` and `.htaccess` (no admin-uploaded product photos exist yet), whereas **`public/assets/images/` contains 15 verified local static assets**, all of which return **`200 OK`** live on `https://www.eirvanfoods.com/assets/images/...`.

---

## 2. Verified Existing Data & Schemas

### A. Live Firestore Inventory Snapshot (`gen-lang-client-0351129330` / `ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`)

| Collection | Live Doc Count | Verified Contents / Notes |
|---|---:|---|
| `categories` | **0** | Empty. Should align 1:1 with the 5 distinct `category` values present across live `products`. |
| `shahi_boxes` | **0** | Empty. Required by `/gift-builder` (`GiftBoxBuilder.tsx`) and checkout verification (`OrderController::verifyCustomBuildItem`). |
| `shahi_ingredients` | **3** | `ing-chilgoza` (`stockGrams: 12000`, 6 portions), `ing-mamra` (`stockGrams: 11000`, 6 portions), `ing-walnut` (`stockGrams: 11000`, 6 portions); all 3 use working Unsplash `200` URLs. Missing `ing-cashew`, `ing-ajwa`, `ing-pistachio`. |
| `products` | **12** | `prod-1` through `prod-12`, spanning exactly 5 category IDs (details below). |

### B. Live Product-to-Category Mapping (`12` Live Products)

| Live `category` Slug | Live `categoryLabel` on Products | Product Count | Live Product IDs & Titles |
|---|---|---:|---|
| `mixed` | `Mixed Dry Fruits` | **2** | `prod-1` (Royal Shahi Trail Mix), `prod-2` (Diabetic Care Vitality Seed & Nut Blend) |
| `nuts` | `Premium Nuts` | **4** | `prod-3` (Kashmiri Mamra Almonds Grade AAA), `prod-4` (Gilgit-Baltistan Snow White Walnuts), `prod-5` (Jumbo Roasted Cashews W180 King Grade), `prod-6` (Balochistan Roasted Chilgoza Pine Nuts in Shell) |
| `powders` | `Dry Fruit Powders` | **2** | `prod-7` (Shahi Royal Panjiri & Dry Fruit Nutrition Powder), `prod-8` (Toddler & Baby Brain-Growth Nutri Powder Sugar-Free) |
| `dates-raisins` | `Dates & Raisins` | **2** | `prod-9` (Ajwa Al-Madinah Al-Munawwarah Royal VIP), `prod-10` (Kandahari Sundarkhani Raisins Grade A) |
| `gift-boxes` | `Gift Boxes` | **2** | `prod-11` (Gulberg Royal Handcrafted Pine Wood 4-Jar Hamper), `prod-12` (Zamarrud Emerald Velvet 6-Section Luxury Tray) |

### C. Seed Data Presence in Project Source

Verified starter seed arrays already exist in **`src/data/mockData.ts`**:
- `INITIAL_CATEGORIES` (`src/data/mockData.ts:196–232`) — 5 categories (`mixed`, `nuts`, `powders`, `dates-raisins`, `gift-boxes`).
- `INITIAL_SHAHI_MIX_BOXES` (`src/data/mockData.ts:55–89`) — 3 box packaging options (`box-olive-luxe`, `box-pine`, `box-velvet`).
- `INITIAL_SHAHI_MIX_INGREDIENTS` (`src/data/mockData.ts:91–194`) — 6 ingredients (`ing-mamra`, `ing-chilgoza`, `ing-walnut`, `ing-cashew`, `ing-ajwa`, `ing-pistachio`).
- Built-in non-destructive backend endpoint `POST /api/settings/backfill` (`backend/controllers/SettingsController.php:442–476`, triggered in Admin UI at **IONOS PHP Diagnostics → `Backfill Missing Docs`**) calls `createDocument()` per ID and ignores already-existing documents, so **it never overwrites existing live `products` or the 3 existing `shahi_ingredients`**.

### D. Schemas, Validation & Security Rules

1. **Firestore Rules (`firestore.rules:44–59`):**
   - `categories/{categoryId}`, `shahi_boxes/{boxId}`, `shahi_ingredients/{ingredientId}`, and `products/{productId}` all allow public read (`allow get, list: if true;`) and admin-only writes (`isValidId(id) && isAdmin()`), where `isValidId` requires `^[a-zA-Z0-9_\-]+$` (1–128 chars).
   - Admin UI actions write through the PHP backend (`AuthMiddleware::requireAdmin()` + Google Service Account).

2. **`CategoryItem` Schema (`firebase-blueprint.json:481–493`, `ProductController::upsertCategoryAdmin:171–194`):**
   - **Mandatory:**
     - `id`: string, valid doc ID (`^[a-zA-Z0-9_\-]+$`, max 128). **Must match `products[].category` exactly** (`mixed`, `nuts`, `powders`, `dates-raisins`, `gift-boxes`) because `StoreContext.tsx:750` and `App.tsx:405` filter via `p.category === cat.id`.
     - `name`: non-empty string, max 100 chars.
   - **Optional:** `image` (string <= 500 chars), `description` (string <= 300 chars), `isSystem` (boolean).

3. **`ShahiMixBox` Schema (`firebase-blueprint.json:494–512`, `ProductController::upsertShahiBoxAdmin:211–255`, `GiftBoxBuilder.tsx`, `OrderController.php:699–735`):**
   - **Mandatory:**
     - `id`: string, valid doc ID (`^[a-zA-Z0-9_\-]+$`, max 128).
     - `name`: non-empty string, max 120 chars.
     - `capacity`: integer `2–12` (Admin UI modal `<select>` offers `4` or `6`).
     - `basePrice`: number `>= 0`.
     - `inventoryPolicy`: `'tracked' | 'unlimited'` (Admin UI defaults to `'tracked'`).
     - `stock`: required non-negative integer when `inventoryPolicy === 'tracked'` (`stock > 0` for `inStock: true`).
   - **Optional:** `urduName` (max 120, defaults to `name` on save), `image` (max 500), `description` (max 500), `inStock` (boolean).
   - **Foreign-Key / Cross-Collection Requirements:**
     - Boxes do **not** reference `products` documents.
     - At checkout, `OrderController::verifyCustomBuildItem` verifies `shahi_boxes/{boxId}` (`inStock`, `stock`, `capacity`) and requires **between `2` and `box.capacity`** distinct ingredient items from **`shahi_ingredients/{ingredientId}`** matching `portions[].id`.
     - **Important Constraint:** Live `shahi_ingredients` currently has only **3** documents (`ing-chilgoza`, `ing-mamra`, `ing-walnut`), whereas `box-velvet` has **`capacity: 6`**. While orders with 2–3 fillings still validate (`2 <= count <= 6`), shoppers cannot fill all 6 compartments uniquely unless the remaining 3 `INITIAL_SHAHI_MIX_INGREDIENTS` (`ing-cashew`, `ing-ajwa`, `ing-pistachio`) are also present (and `GiftBoxBuilder.tsx:98–124` allows only 1 selection per `ingredientId`).

4. **Frontend Category Slug Auto-Generation Warning (`StoreContext.tsx:1140–1143`, `AdminCatalogTaxonomyTab.tsx:390–394`):**
   - Using `+ Add New Category` in the Admin **Categories** tab derives the Firestore document `id` automatically from `name`:
     - `"Mixed Dry Fruits"` would create ID **`mixed-dry-fruits`** (does **not** match `prod-1`/`prod-2` `category: "mixed"`!)
     - `"Premium Nuts"` would create ID **`premium-nuts`** (does **not** match `prod-3`..`prod-6` `category: "nuts"`!)
     - `"Dry Fruit Powders"` would create ID **`dry-fruit-powders`** (does **not** match `prod-7`/`prod-8` `category: "powders"`!)
     - `"Luxury Gift Boxes"` would create ID **`luxury-gift-boxes`** (does **not** match `prod-11`/`prod-12` `category: "gift-boxes"`!)
     - Only `"Dates & Raisins"` generates `dates-raisins` directly.
   - Therefore, **`IONOS PHP Diagnostics -> Backfill Missing Docs`** (`POST /api/settings/backfill`)—or the manual two-step slug trick documented in Section 6—is essential so exact matching IDs (`mixed`, `nuts`, `powders`, `dates-raisins`, `gift-boxes`) are preserved.

---

## 3. Proposed Category Documents (`5` Documents)

All 5 documents match `INITIAL_CATEGORIES` (`src/data/mockData.ts:196–232`), align 1:1 with existing `products[].category` slugs on Firestore, and use verified `200 OK` live `/assets/images/*` URLs. *(Note: `prod-11` & `prod-12` carry `categoryLabel: "Gift Boxes"`, while `INITIAL_CATEGORIES` names `gift-boxes` as `"Luxury Gift Boxes"`. Routing/filtering uses `id: "gift-boxes"`.)*

```json
[
  {
    "id": "mixed",
    "name": "Mixed Dry Fruits",
    "image": "/assets/images/hero_mediterranean_pantry_1794054052086.webp",
    "description": "Artisanal roasted & raw mixed nut blends",
    "isSystem": true
  },
  {
    "id": "nuts",
    "name": "Premium Nuts",
    "image": "/assets/images/kashmiri_mamra_almonds_1796730536864.jpg",
    "description": "Single-origin pine nuts, almonds & walnuts",
    "isSystem": true
  },
  {
    "id": "powders",
    "name": "Dry Fruit Powders",
    "image": "/assets/images/dry_fruit_powders_culinary_1794054053020.webp",
    "description": "Cold stone-ground nutrient boosters",
    "isSystem": true
  },
  {
    "id": "dates-raisins",
    "name": "Dates & Raisins",
    "image": "/assets/images/madinah_ajwa_dates_1796730537259.jpg",
    "description": "Ajwa, Amber dates and green raisins",
    "isSystem": true
  },
  {
    "id": "gift-boxes",
    "name": "Luxury Gift Boxes",
    "image": "/assets/images/luxury_olive_gift_box_1794054054136.webp",
    "description": "Velvet tins & wooden gift collections",
    "isSystem": true
  }
]
```

---

## 4. Proposed Shahi Box Documents (`3` Documents)

Derived directly from verified `INITIAL_SHAHI_MIX_BOXES` (`src/data/mockData.ts:55–89`) using live `200 OK` `/assets/images/*` URLs. No prices, capacities, or descriptions were invented. **Owner must confirm `basePrice` (`1950`, `1850`, `2400`) and initial `stock` (`50` vs actual physical box inventory or `'unlimited'`) prior to execution.**

```json
[
  {
    "id": "box-olive-luxe",
    "name": "Artisan Olive Keepsake Gift Box",
    "urduName": "Artisan Olive Keepsake Gift Box",
    "capacity": 4,
    "basePrice": 1950,
    "image": "/assets/images/luxury_olive_gift_box_1794054054136.webp",
    "description": "Deep olive green rigid matte chest with warm cream typographic label and satin grosgrain ribbon.",
    "inStock": true,
    "inventoryPolicy": "tracked",
    "stock": 50
  },
  {
    "id": "box-pine",
    "name": "Chiniot Handcrafted Pinewood Chest",
    "urduName": "Chiniot Handcrafted Pinewood Chest",
    "capacity": 4,
    "basePrice": 1850,
    "image": "/assets/images/pinewood_gift_chest_1796730537579.jpg",
    "description": "Natural seasoned pinewood with antique brass latch & fitted cradles.",
    "inStock": true,
    "inventoryPolicy": "tracked",
    "stock": 50
  },
  {
    "id": "box-velvet",
    "name": "Zamarrud Emerald Velvet 6-Partition Tray",
    "urduName": "Zamarrud Emerald Velvet 6-Partition Tray",
    "capacity": 6,
    "basePrice": 2400,
    "image": "/assets/images/luxury_olive_gift_box_1794054054136.webp",
    "description": "Deep forest green velvet with gold zari border and clear acrylic protective lid.",
    "inStock": true,
    "inventoryPolicy": "tracked",
    "stock": 50
  }
]
```

### Related Note on `shahi_ingredients` (Recommended Check)

Running **Backfill Missing Docs** also creates only the 3 absent ingredient records from `INITIAL_SHAHI_MIX_INGREDIENTS` (`ing-cashew`, `ing-ajwa`, `ing-pistachio`) while preserving live `ing-chilgoza`, `ing-mamra`, and `ing-walnut`. That gives `box-velvet` (`capacity: 6`) a full 6-ingredient pool. Owner confirmation of `stockGrams` (`10000` default) and portion prices on those 3 items is requested in Section 8.

---

## 5. Image Replacement Mapping (`prod-1`, `prod-5`, `prod-8`, `prod-10`) & IONOS Conventions

### A. IONOS Image Path & URL Conventions

1. **Bundled static storefront media (`/assets/images/<filename>`):**
   - Stored in repo `public/assets/images/` -> compiled into `public_html/assets/images/` during deployment.
   - Referenced as root-relative URL `/assets/images/<filename>`.
   - Apache (`public_html/.htaccess:63–66`) serves `.webp`/`.jpg`/`.png` with `Cache-Control: public, max-age=604800, stale-while-revalidate=86400`, and `vite-plugin-pwa` caches static asset extensions cleanly.
   - All 15 files currently in `/assets/images/` were verified live via `HTTP HEAD` as **`200 OK`**.
2. **Admin-managed dynamic uploads (`/uploads/products/<filename>`):**
   - Uploaded through Admin UI (`Upload to IONOS` -> `POST /api/media/products`, `MediaController.php`).
   - Saved directly on IONOS webspace in `public_html/uploads/products/` (persistent outside frontend rebuilds; auto-optimized to WebP max edge `1600px`, max `5 MB`, `120–4096px`, with `.htaccess` preventing script execution).
   - Referenced as `/uploads/products/<safe-label>-<YYYYMMDDHHmmss>-<10hex>.webp`.
   - `ProductController::upsertAdmin()` and `MediaController` automatically delete abandoned `/uploads/products/*` files when replaced or removed.

### B. Exact Live Broken URLs & Replacement Plan

> **Important Live Data Preservation Note:** Live Firestore `products` records differ slightly from `src/data/mockData.ts` on specific live fields (e.g., `prod-1` live `v1-3.stock = 28` vs `18` in mockData; `prod-10` live `v10-1.stock = 60` vs `50` in mockData; `prod-1`/`prod-8`/`prod-10` include live `urduName` values; `prod-8.origin` reads `"Sterilized and Lab Tested in Punjab Food Authority standards"` live vs `"Sterilized and Lab Tested under Hygienic Food-Grade Standards"` in mockData). **Always edit existing live products inside `/admin -> Products -> Edit` and change ONLY `imageUrl` / `galleryImages`—never blindly re-seed or overwrite variant stock/prices.**

| Product ID & Live Title | Exact Broken Live URL(s) (`HTTP 404`) | Existing Verified Local Asset (`200 OK` Live) | Recommendation / Authenticity Assessment |
|---|---|---|---|
| **`prod-1`**<br>Royal Shahi Trail Mix<br>(`mixed`) | **Primary `imageUrl`:** `https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80` (`200 OK`)<br>**`galleryImages[0]`:** same (`200 OK`)<br>**`galleryImages[1]` BROKEN (`404`):** `https://images.unsplash.com/photo-1536591375315-1b83681403bf?auto=format&fit=crop&w=800&q=80`<br>**`galleryImages[2]`:** `https://images.unsplash.com/photo-1508746829417-e6f548d8d6ed?auto=format&fit=crop&w=800&q=80` (`200 OK`) | **Option 1 (All local `/assets/images/` matching `mockData.ts`):**<br>- `imageUrl`: `/assets/images/hero_mediterranean_pantry_1794054052086.webp` (`200`, `50,952` B)<br>- `galleryImages[0]`: `/assets/images/hero_mediterranean_pantry_1794054052086.webp`<br>- `galleryImages[1]`: `/assets/images/cashews_pistachios_roast_1796730538608.jpg` (`200`, `808,359` B)<br>- `galleryImages[2]`: `/assets/images/kashmiri_mamra_almonds_1796730536864.jpg` (`200`, `714,762` B)<br><br>**Option 2 (Minimal fix):** Replace only broken `galleryImages[1]` with `/assets/images/cashews_pistachios_roast_1796730538608.jpg` (`200`). | **Strong local match (Option 1 recommended).** Existing IONOS hero/pantry medley + roasted cashews/pistachios + Kashmiri Mamra almonds accurately depict Trail Mix contents and remove external Unsplash dependency. |
| **`prod-5`**<br>Jumbo Roasted Cashews (W180 King Grade)<br>(`nuts`) | **`imageUrl` BROKEN (`404`):** `https://images.unsplash.com/photo-1536591375315-1b83681403bf?auto=format&fit=crop&w=800&q=80`<br>**`galleryImages[0]` BROKEN (`404`):** `https://images.unsplash.com/photo-1536591375315-1b83681403bf?auto=format&fit=crop&w=800&q=80` | - `imageUrl`: `/assets/images/cashews_pistachios_roast_1796730538608.jpg` (`200 OK`, `808,359` B)<br>- `galleryImages`: `["/assets/images/cashews_pistachios_roast_1796730538608.jpg"]` | **Direct local replacement ready (`cashews_pistachios_roast_1796730538608.jpg`).** Matches `INITIAL_PRODUCTS` `prod-5` and `LOCAL_FALLBACK_IMAGES.cashews`. |
| **`prod-8`**<br>Toddler & Baby Brain-Growth Nutri Powder (Sugar-Free)<br>(`powders`) | **`imageUrl` BROKEN (`404`):** `https://images.unsplash.com/photo-1505253758473-96b46deae2cd?auto=format&fit=crop&w=800&q=80`<br>**`galleryImages[0]` BROKEN (`404`):** `https://images.unsplash.com/photo-1505253758473-96b46deae2cd?auto=format&fit=crop&w=800&q=80` | - `imageUrl`: `/assets/images/dry_fruit_powders_culinary_1794054053020.webp` (`200 OK`, `40,708` B)<br>- `galleryImages`:<br>  `["/assets/images/dry_fruit_powders_culinary_1794054053020.webp", "/assets/images/kashmiri_mamra_almonds_1796730536864.jpg"]` | **Usable verified replacement (`dry_fruit_powders_culinary_1794054053020.webp`), with caveat:** `prod-7` (Shahi Panjiri) also uses `dry_fruit_powders_culinary_1794054053020.webp` in `mockData.ts`. To differentiate Toddler Nutri Powder visually from Panjiri, capture a dedicated photo of the fine blanched almond-walnut powder & BPA-free jar and upload via **Admin UI (`Upload to IONOS`)** → `/uploads/products/...webp`. |
| **`prod-10`**<br>Kandahari Sundarkhani Raisins (Grade A)<br>(`dates-raisins`) | **`imageUrl` BROKEN (`404`):** `https://images.unsplash.com/photo-1590483736622-39da86788790?auto=format&fit=crop&w=800&q=80`<br>**`galleryImages[0]` BROKEN (`404`):** `https://images.unsplash.com/photo-1590483736622-39da86788790?auto=format&fit=crop&w=800&q=80` | **No dedicated Kandahari Raisins product photo exists** in `/public/assets/images/` or `/public_html/uploads/products/`.<br><br>`mockData.ts` sets `/assets/images/editorial_brand_story_1794054052483.webp` (`200 OK`, `35,830` B), which is a generic artisanal hands/nuts pantry photo (and `LOCAL_FALLBACK_IMAGES['dates-raisins']` falls back to `madinah_ajwa_dates_1796730537259.jpg`, showing dark Ajwa dates—inaccurate for golden Kandahari raisins). | **Photography recommended:** Capture a real clear studio photograph of elongated golden-amber Kandahari Sundarkhani raisins in an airtight transparent food-grade jar (`>= 800x800px`, <= 5 MB JPEG/PNG/WebP) and upload via **Admin UI (`Upload to IONOS`)** → `/uploads/products/kandahari-sundarkhani-raisins-...webp`.<br><br>If temporary immediate `404` elimination is desired pending studio shoot, `/assets/images/editorial_brand_story_1794054052483.webp` is the safest interim `200 OK` placeholder (avoid using Ajwa dates photo for raisins). |

> **Catalog-Wide Observation:** The other 8 live products (`prod-2`, `prod-3`, `prod-4`, `prod-6`, `prod-7`, `prod-9`, `prod-11`, `prod-12`) and 3 live `shahi_ingredients` currently still reference `images.unsplash.com` URLs that currently return `200 OK`. They are not broken right now, though consolidating them to `/assets/images/*` or `/uploads/products/*` in a future pass prevents future Unsplash `404` rot.

---

## 6. Recommended Admin UI Actions (No CLI / No Code Changes Required)

Sign in at `https://www.eirvanfoods.com/admin` using the authorized Admin Google account.

### Step 1 — Initialize `categories` & `shahi_boxes` (Recommended: Safe Backfill)

1. In the Admin left sidebar, open **Infrastructure → `IONOS PHP Diagnostics`** (`AdminDiagnosticsTab.tsx`).
2. Scroll to **"Initialize Missing Firestore Catalog Collections (Safe Backfill)"**.
3. Click **`Backfill Missing Docs`**.
   - **What it actually executes:** Calls `POST /api/settings/backfill` with `INITIAL_CATEGORIES` (5 docs), `INITIAL_SHAHI_MIX_BOXES` (3 docs), `INITIAL_SHAHI_MIX_INGREDIENTS` (6 docs), and `INITIAL_PRODUCTS` (12 docs).
   - **Safety verified in `SettingsController.php:463–468`:** Uses `createDocument()` with `try/catch` per ID. Existing live `products` (`prod-1`..`prod-12`) and the 3 existing `shahi_ingredients` (`ing-chilgoza`, `ing-mamra`, `ing-walnut`) **are NOT overwritten or modified**. Only missing documents are created (`5` categories + `3` boxes + `3` missing ingredients = **`11` created docs**).
4. **Immediately verify & adjust stock/pricing in Admin tabs:**
   - Open **Management → `Shahi Mix Builder` → `Box Styles`** tab and inspect `Artisan Olive Keepsake Gift Box`, `Chiniot Handcrafted Pinewood Chest`, and `Zamarrud Emerald Velvet 6-Partition Tray`. Adjust **`basePrice`** or **`stock` / `Unlimited`** (`Edit` modal) to match real warehouse packaging counts.
   - Open **Management → `Shahi Mix Builder` → `Ingredients`** tab and verify `Jumbo Roasted Cashews W180`, `Ajwa Al-Madinah VIP Dates`, and `Peshawari Salted Roasted Pistachios` gram stocks & portion prices (or toggle `Disable` if any is not yet offered in custom boxes).

> **Alternative if you want `categories` + `shahi_boxes` WITHOUT adding the 3 extra ingredients (`ing-cashew`, `ing-ajwa`, `ing-pistachio`):**
> - **For Shahi Boxes:** Go to **Shahi Mix Builder → `Box Styles` → `Add Box Packaging Option`** and create each box (`capacity: 4` or `6`, price, stock, `/assets/images/...` URL). *(Note: UI assigns `id: "box-<timestamp>"` instead of `box-olive-luxe`—which works identically with `OrderController` & `GiftBoxBuilder`.)*
> - **For Categories (Slug Caution!):** Because `+ Add New Category` derives document ID from `name` at creation time (`lowercase` hyphenated), creating `"Mixed Dry Fruits"` directly would create ID `mixed-dry-fruits` (breaking product filtering on `category: "mixed"`). To match existing product slugs manually via UI: first create with exact slug as **Category Name** (`mixed`, `nuts`, `powders`, `dates-raisins`, `gift-boxes`), then immediately click **Edit** on each card to set the friendly display **Name** (`Mixed Dry Fruits`, `Premium Nuts`, `Dry Fruit Powders`, `Dates & Raisins`, `Luxury Gift Boxes`)—since **Edit** preserves `editingCategoryId` (`AdminCatalogTaxonomyTab.tsx:346–353`).

### Step 2 — Fix Broken Images on `prod-1`, `prod-5`, `prod-8`, and `prod-10`

1. In the Admin left sidebar, open **Core Operations → `Products`**.
2. For each of the 4 products below, click **`Edit`**, verify existing **Variants / Prices / Stock / Origin** are untouched, update **Primary Product Image** and **Gallery Images**, and click **Save Changes**:
   - **`prod-5` (`Jumbo Roasted Cashews (W180 King Grade)`):**
     - Set `Primary Product Image` = `/assets/images/cashews_pistachios_roast_1796730538608.jpg`
     - Remove the broken `photo-1536591375315-...` entry from Gallery and add `/assets/images/cashews_pistachios_roast_1796730538608.jpg`.
   - **`prod-1` (`Royal Shahi Trail Mix`):**
     - Update `Primary Product Image` = `/assets/images/hero_mediterranean_pantry_1794054052086.webp` (or keep existing `200` Unsplash URL if preferred).
     - Remove broken `photo-1536591375315-...` from Gallery and ensure gallery uses `/assets/images/hero_mediterranean_pantry_1794054052086.webp`, `/assets/images/cashews_pistachios_roast_1796730538608.jpg`, `/assets/images/kashmiri_mamra_almonds_1796730536864.jpg`.
   - **`prod-8` (`Toddler & Baby Brain-Growth Nutri Powder (Sugar-Free)`):**
     - Either paste `/assets/images/dry_fruit_powders_culinary_1794054053020.webp` (and optionally add `/assets/images/kashmiri_mamra_almonds_1796730536864.jpg` in Gallery) OR click **`Upload to IONOS`** to upload a dedicated baby nutri-powder photo (`/uploads/products/...webp`).
     - Remove the broken `photo-1505253758473-...` entry from Gallery.
   - **`prod-10` (`Kandahari Sundarkhani Raisins (Grade A)`):**
     - Preferred: click **`Upload to IONOS`** with a dedicated studio photo of Kandahari Sundarkhani raisins (`/uploads/products/kandahari-sundarkhani-raisins-...webp`), remove the broken `photo-1590483736622-...` from Gallery, and add the same uploaded URL to Gallery.
     - Interim alternative (if studio photo not yet available): set both Primary & Gallery to `/assets/images/editorial_brand_story_1794054052483.webp`.
   - *Important UI detail (`AdminProductModal.tsx:222–230`):* Do **not** switch the Category dropdown unless needed; leave `category` and `categoryLabel` untouched. Saving updates only Firestore `products/{id}` and triggers orphan cleanup on `/uploads/products/*` only if an old local upload was removed.

### Step 3 — Post-Remediation Verification (Read-Only)

1. Reload `https://www.eirvanfoods.com/shop` → confirm all 5 category tabs appear (`Mixed Dry Fruits (2)`, `Premium Nuts (4)`, `Dry Fruit Powders (2)`, `Dates & Raisins (2)`, `Luxury Gift Boxes (2)`) alongside `All Products (12)`.
2. Visit `https://www.eirvanfoods.com/gift-builder` → confirm box selection, compartment selection, and calligraphy card steps render normally without `"Currently Unavailable"`.
3. Open product pages for `prod-1`, `prod-5`, `prod-8`, `prod-10` in browser DevTools Network tab → confirm **0 `404` image requests**.

---

## 7. Rollback Instructions

1. **Categories (`categories` collection):**
   - In **Admin → Categories**, click **`Remove`** on any created category (`DELETE /api/categories/{id}`), or re-edit fields via **`Edit`**. Removing a category does not modify or delete any `products` document.
2. **Shahi Boxes & Ingredients (`shahi_boxes`, `shahi_ingredients`):**
   - In **Admin → Shahi Mix Builder → Box Styles** (or **Ingredients**), click the **Trash (`Delete`)** button on newly backfilled records (`DELETE /api/shahi-mix/boxes/{id}` or `DELETE /api/shahi-mix/ingredients/{id}`), or adjust prices/stock directly via **`Edit`**.
   - Avoid deleting boxes/ingredients once live customer orders reference those IDs if order history/return restocking needs the SKU metadata; prefer toggling `In Stock` off (`Disable`) after customer orders start flowing.
3. **Products (`prod-1`, `prod-5`, `prod-8`, `prod-10`):**
   - **Pre-change backup:** Before clicking Save on each product, export/screenshot or copy the existing `imageUrl` and `galleryImages` URLs (already recorded verbatim in Section 5B above).
   - **Rollback:** Re-open **Admin → Products → Edit** on the product and restore the previous `imageUrl` / `galleryImages` entries, then click Save. *(Caution: if you uploaded a new `/uploads/products/*.webp` file and later remove that URL on save, `ProductController::upsertAdmin` deletes the unreferenced file from `public_html/uploads/products/`, so keep original local image files saved offline before editing.)*

---

## 8. Missing Information Requiring Owner Confirmation

Before executing any remediation step, please confirm:

1. **Shahi Mix Box Stock & Pricing (`INITIAL_SHAHI_MIX_BOXES` defaults):**
   - Are `basePrice` values (**Rs. 1,950** Olive Box, **Rs. 1,850** Pinewood Chest, **Rs. 2,400** Emerald Velvet Tray) and initial tracked **`stock: 50`** accurate for current warehouse inventory, or should different prices, stock counts, or `unlimited` packaging policy be used?
2. **Backfilling the Missing 3 Shahi Ingredients (`shahi_ingredients`):**
   - Should **`Backfill Missing Docs`** be used (creating all 5 `categories` + 3 `shahi_boxes` + adding the 3 missing `shahi_ingredients`: `ing-cashew`, `ing-ajwa`, `ing-pistachio` at `10,000g` stock & seed portion prices), **OR** do you prefer keeping only the existing 3 live `shahi_ingredients` (`ing-chilgoza`, `ing-mamra`, `ing-walnut`)?
   - If using all 6 ingredients, please verify `ing-cashew`, `ing-ajwa`, `ing-pistachio` real stock grams and portion PKR pricing.
3. **Product Photography Choice for `prod-10` (Kandahari Sundarkhani Raisins):**
   - Do you have (or will you take) a real Kandahari Raisins jar photograph to upload via **Admin → Upload to IONOS**, or do you authorize temporarily setting `/assets/images/editorial_brand_story_1794054052483.webp` so live `404` errors clear immediately?
4. **Product Photography Choice & Live `origin` Text on `prod-8` (Toddler Nutri Powder):**
   - Do you authorize temporarily reusing `/assets/images/dry_fruit_powders_culinary_1794054053020.webp` (shared with `prod-7` Panjiri) or uploading a dedicated Baby Nutri Powder photo?
   - Note: Live Firestore `prod-8.origin` currently reads `"Sterilized and Lab Tested in Punjab Food Authority standards"` (whereas source `mockData.ts` says `"Sterilized and Lab Tested under Hygienic Food-Grade Standards"`). Confirm leaving live `origin` unchanged unless you explicitly want that wording adjusted.
5. **Scope of Remaining Product Image URLs:**
   - Fix **only** the 4 products with broken `404` URLs (`prod-1`, `prod-5`, `prod-8`, `prod-10`), or also localize the remaining 8 working Unsplash (`200 OK`) products (`prod-2`, `prod-3`, `prod-4`, `prod-6`, `prod-7`, `prod-9`, `prod-11`, `prod-12`) to `/assets/images/*` in a follow-up cleanup?
