# Eirvan Foods — Direct Live IONOS Deployment Manifest, Rollback & Verification Guide

**Prepared:** 2026-12-10  
**Target Domain:** `https://www.eirvanfoods.com`  
**Firebase Project:** `gen-lang-client-0351129330`  
**Named Firestore Database:** `ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`  
**Package Source:** `ionos-deployment-package/` (`105` verified files: `70` in `public_html/`, `25` in `backend/`, `9` in `private/`, `1` guide; `0` diffs against `public_html/` and `backend/`)

---

## 1. Pre-Upload Backup Check (Complete Before Touching IONOS)

Confirm your downloaded FileZilla/SFTP backup contains timestamped local copies of:
- `/public_html/` (including `.htaccess`, `api/`, `uploads/products/`, existing frontend files)
- `/backend/` (if already present on IONOS)
- `/private/` (specifically preserving `private/config/secrets.php` and `private/credentials/service-account.json`)
- Firebase Console -> Firestore (`ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`) -> **Rules -> Version History** noted.

---

## 2. Precise FileZilla SFTP Upload Manifest

### Source Directory
`<local-project-root>/ionos-deployment-package/`

### Remote IONOS Destination Mapping & Transfer Rules

| Local Source Path (inside `ionos-deployment-package/`) | Exact Remote IONOS Path | File Count | FileZilla Overwrite Action | Critical Notes |
|---|---|---|---|---|
| `ionos-deployment-package/public_html/` | `/public_html/` | `70` files | **Overwrite files in destination** *(EXCEPT protected paths below)* | Updates `index.html` (SHA-256 prefix `a4ae89bb`), `.htaccess`, `sw.js`, `workbox-b80311bd.js`, `manifest.webmanifest`, `robots.txt`, `sitemap.xml`, `llms*.txt`, `.well-known/ard.json`, `api/index.php`, `api/.htaccess`, `assets/*`. |
| `ionos-deployment-package/backend/` | `/backend/` *(sibling to `/public_html/`)* | `25` files | **Overwrite files in destination** | Must live **outside** `/public_html/`. `public_html/api/index.php` loads `../backend/bootstrap.php`. Contains all 25 PHP 8.5 modules (`bootstrap.php`, `config/app.php`, `controllers/*`, `middleware/*`, `routes/api.php`, `services/*`, `validators/*`, `cron/cleanup.php`, `.htaccess`). |
| `ionos-deployment-package/private/` *(skeleton & guards ONLY)* | `/private/` *(sibling to `/public_html/`)* | `9` files | **Overwrite `.htaccess`, `.example.php`, `README.txt`, `.gitkeep` ONLY — DO NOT DELETE existing files** | Must live **outside** `/public_html/`. Upload `.htaccess`, `config/secrets.example.php`, `config/secrets.staging.example.php`, `credentials/.gitkeep`, `credentials/README.txt`, `cache/.htaccess`, `cache/.gitkeep`, `logs/.htaccess`, `logs/.gitkeep`. |

### Explicit Non-Overwrite & Protected Paths (DO NOT TOUCH / DO NOT OVERWRITE / DO NOT DELETE)

| Remote IONOS Path | Protection Rule | Reason |
|---|---|---|
| `/private/config/secrets.php` | **PRESERVE UNTOUCHED (`0600`)** | Contains live production secrets (`firebase_project_id`, `firestore_database_id`, `service_account_path`, optional `gemini_api_key`, `allowed_origins`). `ionos-deployment-package/private/config/` does **not** include `secrets.php` — never delete or replace it with `secrets.example.php`. *(Verify `allowed_origins` includes `'https://www.eirvanfoods.com'`.)* |
| `/private/credentials/service-account.json` | **PRESERVE UNTOUCHED (`0600`)** | Live GCP IAM Service Account key (`roles/datastore.user`). `ionos-deployment-package/private/credentials/` does **not** include `service-account.json` — never overwrite or delete it. |
| `/eirvan/` | **DO NOT TOUCH / DO NOT OPEN IN UPLOAD QUEUE** | Unrelated hosted directory on IONOS SFTP root (`/`). Must remain untouched. |
| `/clickandbuilds/` | **DO NOT TOUCH / DO NOT OPEN IN UPLOAD QUEUE** | Unrelated IONOS/Click&Builds directory on IONOS SFTP root (`/`). Must remain untouched. |
| `/public_html/uploads/products/` *(existing uploaded media files)* | **MERGE ONLY — DO NOT DELETE OR WIPE** | Contains existing live product/category images uploaded via Admin Dashboard. Only ensure `uploads/.htaccess`, `uploads/products/.htaccess`, and `uploads/products/.gitkeep` exist; skip overwriting existing image files unless intentionally replacing. |
| `/private/cache/` & `/private/logs/` *(existing runtime files)* | **KEEP RUNTIME FILES / PERMISSIONS `0750` or `0755`** | Only upload `.htaccess` and `.gitkeep` safely; keep directory writable by PHP 8.5. |

### Recommended FileZilla Transfer Order & Permissions Check
1. Confirm **PHP 8.5** is selected for `www.eirvanfoods.com` and `eirvanfoods.com` in IONOS Control Panel (`curl`, `openssl`, `json`, `mbstring`, `fileinfo`, `gd` with WebP enabled).
2. Upload `ionos-deployment-package/backend/` -> `/backend/` first.
3. Upload `ionos-deployment-package/private/` -> `/private/` (selecting **Overwrite** ONLY for `.htaccess`, `*.example.php`, `.gitkeep`, `README.txt`; verify `secrets.php` and `service-account.json` remain intact with numeric permissions **`600`**).
4. Upload `ionos-deployment-package/public_html/` -> `/public_html/` (when FileZilla prompts on `/public_html/uploads/products/`, do **not** delete existing uploaded product images).
5. Verify directory permissions on IONOS: `/private/cache/`, `/private/logs/`, and `/public_html/uploads/products/` are **`0750`** or **`0755`**; `/private/config/secrets.php` and `/private/credentials/service-account.json` are **`0600`**.

---

## 3. Go-Live Sequence (Upload -> Verify -> Publish Rules)

1. **Step 1:** Upload `ionos-deployment-package/` per Section 2 manifest.
2. **Step 2:** Complete the Post-Upload IONOS & Data Checks (Section 5 items 1–3) **while legacy rules are still active**, ensuring `public_settings/main` is initialized and `/api/health` confirms `firestoreConnected: true`.
3. **Step 3:** Confirm `/admins/{uid}` (`active === true` boolean, `role` in `['admin', 'super_admin', 'superadmin']`, verified email) in Firebase Console on database `ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`.
4. **Step 4 (Last):** Run the target-locked Firebase CLI rules deployment command from the repo root:
   ```bash
   firebase login
   firebase deploy --only "firestore:ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc:rules" --project gen-lang-client-0351129330 --dry-run
   firebase deploy --only "firestore:ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc:rules" --project gen-lang-client-0351129330
   ```
5. **Step 5:** Complete Section 5 items 4–8 (post-rules verification).

---

## 4. Rollback Procedure (Using Downloaded Backups)

If any critical regression occurs during or after cutover:

1. **Revert Firestore Rules First (If `DRAFT_firestore.rules` Was Already Published):**
   - Open Firebase Console -> Project **`gen-lang-client-0351129330`** -> **Firestore Database** -> select **`ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`** -> **Rules -> Version History**.
   - Select the prior saved timestamped version and click **Publish** (zero data loss, immediate restoration).
2. **Restore IONOS Backend & Frontend via FileZilla:**
   - Open your timestamped local backup folder (`./ionos-backup-YYYY-MM-DD/`).
   - **Never touch `/eirvan/`, `/clickandbuilds/`, `/private/config/secrets.php`, `/private/credentials/service-account.json`, or newer `/public_html/uploads/products/` images.**
   - Re-upload backup `/backend/` -> remote `/backend/` (overwrite).
   - Re-upload backup `/public_html/` -> remote `/public_html/` (overwrite `index.html`, `.htaccess`, `assets/`, `api/`, `sw.js`, `workbox-*.js`; keep newer uploaded product images).
3. **Clear Stale Browser / Service Worker Cache & Verify:**
   - Hard-reload `https://www.eirvanfoods.com` (bypass Service Worker) and verify `GET https://www.eirvanfoods.com/api/health` returns `HTTP 200 OK` cleanly.

---

## 5. Post-Upload Production Verification Checklist

Record HTTP statuses and outcomes directly as you verify each step:

- [ ] **1. Admin Authentication (`/admin` & `/api/auth/session`):**
  - Open `https://www.eirvanfoods.com/admin` -> Sign in with Google.
  - Browser DevTools -> Network -> confirm `GET /api/auth/session` returns **`HTTP 200`**, `"authenticated": true`, `"isAdmin": true`, `"authStatus": "authorized"`.
- [ ] **2. Authenticated Firestore Connectivity (`/api/health`):**
  - While signed into `/admin` (or via Admin Diagnostics panel), confirm `GET /api/health` returns **`HTTP 200`**, `"phpCompatible": true`, `"phpSeries": "8.5"`, `"credentialsConfigured": true`, `"firestoreConnected": true`, `"uploadsWritable": true`, and extensions `curl`, `openssl`, `json`, `mbstring`, `fileinfo`, `gd` all `true`.
  - Confirm unauthenticated `GET https://www.eirvanfoods.com/api/health` continues returning only minimal `{"success":true,"status":"ok","timestamp":"..."}` with zero secrets.
- [ ] **3. Public Settings & Legacy Split Verification:**
  - Confirm `GET https://www.eirvanfoods.com/api/settings` returns **`HTTP 200`** with `Eirvan Foods`, `+92 317 6369458`, `eirvanfoods@gmail.com`, `Meezan Bank`, `Mughalpura, Lahore, Pakistan`, and **no** `PFA ID` or `Raast ID` displayed anywhere on customer UI.
  - In **Admin Dashboard -> Settings**, confirm `GET /api/settings/private` returns `migrationStatus.hasPublicSettings === true` (if `false`, run **Verify Split Plan (Dry Run)** -> **Execute Non-Destructive Split Migration** or **Save Public Settings** before publishing `DRAFT_firestore.rules`).
- [ ] **4. Publish Hardened Firestore Rules (See Section 3 Step 4) & Verify Lockout:**
  - Confirm anonymous `GET https://firestore.googleapis.com/v1/projects/gen-lang-client-0351129330/databases/ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc/documents/orders` returns **`HTTP 403`**.
  - Confirm anonymous `GET .../documents/settings/main` returns **`HTTP 403`**.
  - Confirm anonymous `GET .../documents/coupons` returns **`HTTP 403`**.
- [ ] **5. Products & Catalog Rendering:**
  - Browse `https://www.eirvanfoods.com` on desktop and mobile (`375px` and `1280px+`): verify product cards, categories, Shahi Mix Builder, Gift Box Builder, variant pricing, and `/assets/images/*` + `/uploads/products/*` images load with zero console `permission-denied` or `404` errors.
- [ ] **6. Checkout & Shipping Calculation:**
  - Add item(s) to cart, test subtotal `< Rs 3,500` (adds Rs 250 shipping) and `>= Rs 3,500` (free shipping), verify Meezan Bank details (zero public Raast ID) and COD toggle render cleanly.
- [ ] **7. Order Creation (Production Smoke Test Order):**
  - Submit a real COD test order (`03176369458`), confirm `POST /api/orders` returns **`HTTP 201`** with a generated **`ZDS-*`** order number, confirm stock/order appears in **Admin Dashboard -> Orders**, then cancel/mark the test order cleanly from Admin Dashboard afterward.
- [ ] **8. Order Tracking (`POST /api/tracking`):**
  - Open **Track Order**, enter the `ZDS-*` order number and customer phone number, confirm `POST /api/tracking` returns **`HTTP 200`** with sanitized order status timeline and zero internal notes or leaked fields.
- [ ] **9. PHP Error Log Check:**
  - Inspect `/private/logs/app-YYYY-MM-DD.log` via FileZilla/IONOS to verify zero fatal PHP errors, zero uncaught exceptions, and zero leaked secrets.
