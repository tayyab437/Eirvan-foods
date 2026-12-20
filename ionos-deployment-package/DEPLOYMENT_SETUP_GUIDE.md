# Eirvan Foods — IONOS Manual Production Deployment & Setup Guide

This guide explains how to deploy `ionos-deployment-package/` onto your existing **IONOS Web Hosting Plus** account using FileZilla (SFTP) without disturbing `/eirvan/` or `/clickandbuilds/`.

---

## 1. Exact IONOS Remote Directory Mapping (Case-Sensitive)

Your IONOS SFTP root (`/`) has sibling directories. Upload the three folders from `ionos-deployment-package/` into the matching folders at `/` on IONOS:

```text
/                                   (Remote SFTP root)
├── public_html/                    <- Upload contents of ionos-deployment-package/public_html/
│   ├── index.html
│   ├── .htaccess                   (301 apex -> www.eirvanfoods.com, HTTPS, SPA fallback, CDN cache rules)
│   ├── manifest.webmanifest
│   ├── sw.js / workbox-*.js
│   ├── robots.txt
│   ├── sitemap.xml
│   ├── llms.txt / llms-full.txt
│   ├── .well-known/ard.json
│   ├── assets/                     (Compiled JS, CSS, static images)
│   ├── uploads/
│   │   ├── .htaccess               (Blocks PHP/HTML/SVG execution inside uploads/)
│   │   └── products/
│   │       └── .htaccess
│   └── api/
│       ├── .htaccess               (Forces no-store CDN/browser headers & Bearer forwarding)
│       └── index.php               (Loads ../backend/bootstrap.php from sibling /backend/)
│
├── backend/                        <- Upload ionos-deployment-package/backend/ (outside public_html!)
│   ├── .htaccess
│   ├── bootstrap.php
│   ├── config/app.php
│   ├── controllers/
│   ├── cron/cleanup.php
│   ├── middleware/
│   ├── routes/api.php
│   ├── services/
│   └── validators/
│
├── private/                        <- Upload ionos-deployment-package/private/ (outside public_html!)
│   ├── .htaccess
│   ├── config/
│   │   ├── secrets.php             <- YOU CREATE THIS ON IONOS from secrets.example.php
│   │   └── secrets.example.php
│   ├── credentials/
│   │   └── service-account.json    <- YOU UPLOAD THIS MANUALLY (chmod 600)
│   ├── cache/                      <- Ensure PHP writable (0750 / 0755)
│   └── logs/                       <- Ensure PHP writable (0750 / 0755)
│
├── eirvan/                         <- DO NOT TOUCH
└── clickandbuilds/                 <- DO NOT TOUCH
```

---

## 2. Step-by-Step Secrets & Credentials Setup (Manual)

### A. Create `/private/config/secrets.php`
1. Download or copy `private/config/secrets.example.php` locally as `secrets.php`.
2. Edit `secrets.php` with your real server values:
   - `firebase_project_id`: `'gen-lang-client-0351129330'`
   - `firestore_database_id`: `'ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc'`
   - `service_account_path`: `__DIR__ . '/../credentials/service-account.json'`
   - `gemini_api_key`: Your Google AI / Gemini API key (leave `''` if AI Sommelier/Image Studio is unused)
   - `allowed_origins`: `['https://www.eirvanfoods.com']`
3. Upload `secrets.php` to `/private/config/secrets.php` via FileZilla.
4. Right-click `secrets.php` in FileZilla -> **File permissions...** -> set numeric value **`600`**.

### B. Upload `/private/credentials/service-account.json`
1. In **Google Cloud Console** (project `gen-lang-client-0351129330`) -> **IAM & Admin -> Service Accounts**:
   - Create or select a dedicated service account for IONOS PHP with role **`Cloud Datastore User` (`roles/datastore.user`)** (least privilege).
   - Generate a JSON key file (`service-account.json`).
2. Upload the downloaded file to `/private/credentials/service-account.json` on IONOS.
3. Right-click `service-account.json` in FileZilla -> **File permissions...** -> set numeric value **`600`**.

### C. Verify Writable Server Directories
Ensure these directories on IONOS allow the PHP process to write files (`0750` or `0755`):
- `/private/cache/` (used for Google OAuth token cache & rate-limit windows)
- `/private/logs/` (used for redacted daily JSON logs `app-YYYY-MM-DD.log`)
- `/public_html/uploads/products/` (used when Admin Dashboard uploads product/category images)

---

## 3. IONOS Control Panel Verification (Manual Checks Before Go-Live)

1. **Domains & Subdomains**:
   - Ensure `www.eirvanfoods.com` points to `/public_html/`.
   - Ensure `eirvanfoods.com` points to `/public_html/` so `.htaccess` redirects `https://eirvanfoods.com/*` -> `https://www.eirvanfoods.com/*` (`301`), OR configure IONOS domain redirect directly cleanly without double redirect.
   - Ensure Wildcard/Domain SSL certificate covers both `eirvanfoods.com` and `www.eirvanfoods.com`.
2. **PHP 8.5**:
   - In IONOS -> **Hosting -> PHP Settings**, assign **PHP 8.5** to `www.eirvanfoods.com` and `eirvanfoods.com`.
   - Required PHP extensions: `curl`, `openssl`, `json`, `mbstring`, `fileinfo`, `gd` (with WebP support for automatic product image conversion).
3. **Firebase Authentication Authorized Domains**:
   - In Firebase Console -> **Authentication -> Settings -> Authorized domains**, confirm `www.eirvanfoods.com` is listed.
4. **CDN Cache Notes (When Activating IONOS CDN)**:
   - `public_html/.htaccess` sets `no-cache, no-store, must-revalidate` + `CDN-Cache-Control: no-store` on `index.html`, `sw.js`, `registerSW.js`, `workbox-*.js`, and `manifest.webmanifest`.
   - `public_html/api/.htaccess` and `SecurityHeadersMiddleware.php` force `private, no-store` + `CDN-Cache-Control: no-store` + `Surrogate-Control: no-store` on all `/api/*` endpoints.
   - Hashed Vite `/assets/*.js` & `/assets/*.css` bundles receive `public, max-age=31536000, immutable`.
   - Avoid enabling CDN "cache everything / ignore Origin Cache-Control" overrides so `/api/*` and `index.html` are never edge-cached.
5. **Optional IONOS Cron Maintenance**:
   - `backend/cron/cleanup.php` resolves all paths relative to `dirname(__DIR__)` (it does not depend on the cron runner's working directory). Schedule daily execution via IONOS Cron / SSH:
     `php ~/backend/cron/cleanup.php`
   - Or include unused `/uploads/products/` pruning (only deletes unreferenced uploads >24h old, and aborts automatically if any catalog query or scan is incomplete):
     `php ~/backend/cron/cleanup.php --prune-uploads`

---

## 4. Recommended Go-Live Sequence & Rollback

1. **Backup Current IONOS Root**: Download existing `/public_html/` (excluding `/eirvan` and `/clickandbuilds` which remain untouched) to a timestamped local backup folder before uploading.
2. **Upload Files**: Upload `backend/`, `private/`, and `public_html/` from `ionos-deployment-package/`, then place `secrets.php` and `service-account.json` (`0600`).
3. **Verify Health Endpoint**: Open `https://www.eirvanfoods.com/api/health` -> expect `{"status":"ok"}`. Sign into `/admin` and run the IONOS Health Check to confirm `firestoreConnected: true`, `gd: true`, `fileinfo: true`, `uploadsWritable: true`.
4. **Migrate Split Settings (Admin Dashboard -> Settings Tab)**: Run Legacy Settings verification/migration in dry-run then execute while legacy `settings/main` remains preserved.
5. **Deploy Security Rules Last (Separate Explicit Authorization Required)**: Only after verifying admin login and `/api/settings` migration, publish `firestore.rules` (the active deployment target referenced by `firebase.json`; `DRAFT_firestore.rules` is not the active deployment target) in Firebase Console or via an explicitly authorized rules deployment (never leave `public` write access open). Firestore rule publication is a separate, explicitly authorized operation, and this documentation correction does not authorize publishing rules.
6. **Rollback**: Restore the timestamped `/public_html/` backup and revert Firestore rules in Firebase Console Version History if any issue occurs.
