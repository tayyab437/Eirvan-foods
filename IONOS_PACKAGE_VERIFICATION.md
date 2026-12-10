# Eirvan Foods — IONOS Deployment Package Verification

**Audit Date:** 2026-12-10  
**Inspected Targets:** `ionos-deployment-package/`, `public_html/`, `dist/`, `backend/`, `private/`, `scripts/build-production.mjs`, `scripts/package-ionos.mjs`, `DEPLOYMENT_SETUP_GUIDE.md`.

---

## Overall Package Verdict: **PACKAGE ARTIFACTS VERIFIED CLEAN (READY FOR DOWNLOAD / IONOS UPLOAD)**

Rebuilt cleanly via `npm run build:ionos` (`scripts/build-production.mjs` -> `scripts/package-ionos.mjs`) enforcing `NODE_ENV=production`. All generated frontend files, business/contact defaults (`Eirvan Foods`, `Meezan Bank`, `Mughalpura, Lahore, Pakistan`, `+92 317 6369458`, `eirvanfoods@gmail.com`, `https://www.eirvanfoods.com`), backend PHP modules, and sanitized `private/` templates match cleanly.

---

## 1. SHA-256 Artifact Parity & Bundle Comparison (`dist/` vs `public_html/` vs `ionos-deployment-package/public_html/`)

| Check / Artifact | `dist/` | `public_html/` | `ionos-deployment-package/public_html/` | Status |
|---|---|---|---|---|
| Total generated frontend files | `64` | `64` (+server `api/`, `uploads/`, `.htaccess`) | `64` (+clean `api/`, `uploads/`, `.htaccess`) | **PASS** |
| SHA-256 mismatches vs `dist/` | Baseline | **`0`** | **`0`** | **PASS** |
| `index.html` (`15,430` bytes) SHA-256 prefix | `a4ae89bb751aff04` | `a4ae89bb751aff04` | `a4ae89bb751aff04` | **PASS** |
| `assets/index-Dj8hbZab.js` (`437,445` bytes / `437.44 kB`) SHA-256 prefix | `ed6856b233a5b79c` | `ed6856b233a5b79c` | `ed6856b233a5b79c` | **PASS** |
| `assets/index.esm-Cu_1yeBm.js` (`451,220` bytes / `451.22 kB`) SHA-256 prefix | `94407cbf30ac9dbf` | `94407cbf30ac9dbf` | `94407cbf30ac9dbf` | **PASS** |
| `assets/AdminDashboard-QFh0k6_t.js` (`154,960` bytes / `154.96 kB`) SHA-256 prefix | `9ebd2804288b1fcca` | `9ebd2804288b1fcca` | `9ebd2804288b1fcca` | **PASS** |
| `assets/index-B84Gu5_Q.css` (`68,095` bytes / `68.09 kB`) SHA-256 prefix | `a83eb832061555e7` | `a83eb832061555e7` | `a83eb832061555e7` | **PASS** |
| `sw.js` (`5,382` bytes; `52` precache entries) SHA-256 prefix | `993178493b189e26` | `993178493b189e26` | `993178493b189e26` | **PASS** |
| `workbox-b80311bd.js` (single active Workbox runtime) | Present | Present | Present | **PASS** |
| `manifest.webmanifest` (`576` bytes) | Present | Present | Present | **PASS** |
| `_jsxDEV` / `jsx-dev-runtime` / `/app/applet` leakage | `0` | `0` | `0` | **PASS** |
| `.map` source maps or `secrets.php` / `service-account.json` / private keys | `0` | `0` | `0` | **PASS** |
| Public `PFA ID` / `Raast ID` / legacy phone/email leakage | `0` | `0` | `0` | **PASS** |

---

## 2. Backend, PHP 8.5, Security Rules & Sibling Package Verification

| Path / Artifact | Verification Details | Status |
|---|---|---|
| `backend/` (`25` PHP files) | `25/25` SHA-256 match between `/backend/` and `/ionos-deployment-package/backend/`. Unmodified from baseline. PHP 8.5 static audit passes (`tests/payment-and-orders.test.mjs` #5: `declare(strict_types=1)`, zero deprecated `curl_close`, `finfo_close`, `xml_parser_free`, active `imagedestroy`, `utf8_encode/decode`, or `strftime`). | **PASS** |
| `private/` (`9` template/guard files) | Contains `.htaccess`, `config/secrets.example.php`, `config/secrets.staging.example.php`, `credentials/.gitkeep` & `README.txt`, `cache/.htaccess` & `.gitkeep`, `logs/.htaccess` & `.gitkeep`. Zero real secrets included. | **PASS** |
| `public_html/.htaccess` & `public_html/api/` | Preserves `Options -Indexes`, `HTTP_AUTHORIZATION` header forwarding, HTTPS + `eirvanfoods.com` -> `www.eirvanfoods.com` 301 canonical redirect, `/api/*` rewrite -> `api/index.php` (`../backend/bootstrap.php`), `no-store` headers on API/HTML/SW/manifest, and immutable caching on hashed assets. | **PASS** |
| `public_html/uploads/` & `uploads/products/` | Hardened `.htaccess` (`php_flag engine off`, denies script execution) + `.gitkeep` skeleton cleanly preserved. | **PASS** |
| `public_html/robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt`, `.well-known/ard.json` | Verified present across `dist/`, `public_html/`, `ionos-deployment-package/public_html/` with canonical `https://www.eirvanfoods.com` + `+92 317 6369458` + `eirvanfoods@gmail.com`. | **PASS** |
| `firestore.rules` & `DRAFT_firestore.rules` | Completely untouched (`0` edits); Firebase Project ID (`gen-lang-client-0351129330`) & DB ID (`ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`) preserved. | **PASS** |
| `DEPLOYMENT_SETUP_GUIDE.md` | Included inside `ionos-deployment-package/DEPLOYMENT_SETUP_GUIDE.md`. | **PASS** |
| `npm audit --omit=dev` | `0` critical, `4` high, `4` moderate—all traced solely to `@firebase/firestore -> @grpc/grpc-js` in local Node `node_modules` (not included in browser `dist/`/`public_html/` bundles or IONOS PHP runtime). | **PASS (Info)** |

---

## 3. Service Worker Verification Summary (`public_html/sw.js`)

- `node scripts/staging-runtime-test.mjs --checklist` passed **`12_api_response_caching_and_sw`**:
  - Confirmed `NavigationRoute` excludes `/\/api\//`.
  - Confirmed explicit `NetworkOnly` routes for `GET`, `POST`, `PUT`, `PATCH`, and `DELETE /api/`.
  - Preserves Google Fonts stylesheets/webfonts (`CacheFirst`) and Firebase Auth iframe (`StaleWhileRevalidate`) cleanly.
- *Note:* Live IONOS `Cache-Control: no-store` HTTP response header verification requires execution against the uploaded IONOS host.
