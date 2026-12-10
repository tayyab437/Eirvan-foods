# Eirvan Foods — Final Firestore Rules Production Validation Report

**Audit & Verification Date:** 2026-12-10  
**Scope:** Pre-publication security, database-targeting, deployment configuration, live endpoint, and application compatibility validation of `DRAFT_firestore.rules` vs. active `firestore.rules` for owner-approved direct production launch  
**Live Mutations Executed:** None (zero rules deployed, zero Firestore documents created/modified/migrated, zero IONOS/DNS changes, zero credential changes)

---

## Executive Verdict: **CONDITIONAL PASS**

- **Validation Verdict:** **CONDITIONAL PASS** (do **not** mark `PASS` while the remaining authenticated live production prerequisites below are unverified).
- **Emulator Status:** **NOT RUN — Java unavailable; owner accepts the risk and waives this test.**
- **Remaining Mandatory Gate Before Running Rules Publish:** Complete the **three authenticated owner verification checks** (Section 4) right after uploading `ionos-deployment-package/` and **before** running the Firebase CLI rules deployment command (Section 5).

---

## 1. Completed Checks, Waived Tests & Remaining Authenticated Checks

| Category | Status | Verified / Observed Fact |
|---|---|---|
| **A. Firebase CLI Configuration (`firebase.json` & `.firebaserc`)** | **COMPLETED (PASS)** | `.firebaserc` pins `gen-lang-client-0351129330` (no invented aliases). `firebase.json` explicitly configures `firestore[0].database = "ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc"`, `rules = "DRAFT_firestore.rules"`, `indexes = "firestore.indexes.json"`. Verified via `firebase-tools` `15.38.1`: `(default)` throws `FirebaseError`. |
| **B. Draft Rules Security & Compatibility Audit** | **COMPLETED (PASS)** | Side-by-side audit confirms `DRAFT_firestore.rules` closes anonymous deletes/writes, isolates customer PII (`orders`, `wholesale_inquiries`, `private_settings`, legacy `settings`, pending `reviews`), removes hardcoded Gmail privilege bypass, and aligns with zero-write frontend client reads + PHP 8.5 IAM Service Account backend. |
| **C. Offline Security, Settings & Order Unit Suites** | **COMPLETED (26 / 26 PASS)** | `npx tsx --test tests/auth-security.test.mjs tests/business-settings.test.mjs tests/payment-and-orders.test.mjs` passed 26/26 (`0` fail). Vite production build (`compile_applet`) and `tsc --noEmit` (`lint_applet`) passed. |
| **D. Unauthenticated Live IONOS Probes** | **COMPLETED (PARTIAL PASS)** | Live `GET https://www.eirvanfoods.com/api/health` (unauthenticated) returned `HTTP/1.1 200 OK` (`{"success":true,"status":"ok","timestamp":"2026-12-10T09:44:21+00:00"}`, zero secrets). `GET /api/auth/session` returned `HTTP/1.1 200 OK` safe unauthenticated JSON. Direct anonymous Firestore REST `GET /admins` & `GET /public_settings/main` returned `HTTP/2 403 PERMISSION_DENIED`. |
| **E. Live IONOS `/api/settings` Probe** | **COMPLETED (ACTION REQUIRED AT CUTOVER)** | Live `GET https://www.eirvanfoods.com/api/settings` returned `HTTP/1.1 200 OK` with **legacy** values (`+92 42 35789120`, `salam@zauqesehat.pk`, `raastId: "03008472911"`), matching legacy `settings/main`. Confirms IONOS package upload + `public_settings/main` readiness **must** be verified before cutting over rules. |
| **F. Firestore Rules Emulator Security Tests** | **NOT RUN — Java unavailable; owner accepts the risk and waives this test.** | `java`, `javac`, and `/usr/lib/jvm` do not exist in this container (`NO_JAVA`), and `@firebase/rules-unit-testing` is not installed. Offline unit tests (`26/26`) do **not** replace emulator execution; risk explicitly waived by owner for direct launch. |
| **G. Admin `/admins/{uid}` Verification** | **PENDING OWNER CHECK (UNVERIFIED)** | Not verified from container (zero Firebase ID tokens or GCP Service Account credentials mounted locally). Owner must verify read-only before rules publication (Section 4). |
| **H. Authenticated IONOS `/api/health` (Firestore Connectivity) Verification** | **PENDING OWNER CHECK (UNVERIFIED)** | Not verified from container (`HealthController.php` requires an authenticated Admin Bearer token to emit `firestoreConnected: true` and `credentialsConfigured: true`). Owner must verify after uploading IONOS package (Section 4). |
| **I. `/public_settings/main` Existence & Structure Readiness** | **PENDING OWNER CHECK (UNVERIFIED)** | Not verified from container (`403 PERMISSION_DENIED` on anonymous REST under legacy rules, while live `/api/settings` currently reflects legacy `settings/main`). Owner must verify/initialize before locking down legacy `settings/main` via `DRAFT_firestore.rules` (Section 4). |

---

## 2. Final Deployment Configuration Verification (`firebase.json` & `.firebaserc`)

Verified directly against `firebase-tools` `15.38.1` (`Config.load`, `RC.loadFile`, `fsConfig.getFirestoreConfig`, `prepare.js`):

| File | Verified SHA-256 | Inspected Target Binding |
|---|---|---|
| `.firebaserc` | `b48c7089f16258e81d4e5025587b22a0500ee1044238c0244c2380a49e2438da` | `{"projects":{"default":"gen-lang-client-0351129330"}}` |
| `firebase.json` | `ed0439f50fc32a1696704bbec77b528eb1b2e317f426f03d243050185032652e` | `{"firestore":[{"database":"ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc","rules":"DRAFT_firestore.rules","indexes":"firestore.indexes.json"}]}` |
| `DRAFT_firestore.rules` | `839fec1b16d798bc3f2d069ad89ff0c1372de80246ec2613805a4063911102b8` | 149 lines (`6,555` bytes) — **exact rules file targeted by `firebase.json`** |
| `firestore.indexes.json` | `777f63498f5cd383ecf1fa453ebcec14e9021b8cf4453631866c6c251ebae42e` | Composite indexes for `orders` and `reviews` |
| `firebase-applet-config.json` | `a1af9533caab1bebdd383c5deca169dad71dc5c3492e41784feee7560ad28d39` | `projectId: "gen-lang-client-0351129330"`, `firestoreDatabaseId: "ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc"` |

**Target-Lock Guarantees:**
- **Database ID is explicit:** `ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`.
- **No `(default)` fallback possible:** `--only firestore:(default):rules` fails immediately with `FirebaseError: Could not find configurations in firebase.json for the following database targets: (default)`.
- **Exact rules file used:** `DRAFT_firestore.rules` (legacy `firestore.rules` cannot be accidentally deployed).
- **Exact command targets only the named database's rules:** `--only "firestore:ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc:rules" --project gen-lang-client-0351129330`.

---

## 3. Firestore Rules Emulator Testing Record

- **Status:** **NOT RUN — Java unavailable; owner accepts the risk and waives this test.**
- **Observed Container Blocker:** `java` and `javac` are not installed (`NO_JAVA`) and `@firebase/rules-unit-testing` is not installed in `node_modules`.
- **Optional Future Run (Java 17+ Workstation):** `winget install --id EclipseAdoptium.Temurin.21.JDK -e`, `npm install --no-save @firebase/rules-unit-testing`, and `firebase emulators:exec --project gen-lang-client-0351129330 --only firestore "<test-script>"`.

---

## 4. Remaining Authenticated Owner Checks (Mandatory Before Publishing Rules)

Run these **read-only** checks without logging, copying, or printing UIDs, Firebase ID tokens, cookies, passwords, or Service Account JSON:

1. **Confirm `/admins/{uid}` in Firebase Console (Read-Only):**
   - Open Firebase Console -> Project **`gen-lang-client-0351129330`** -> **Firestore Database** -> select named database **`ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`**.
   - Open collection **`admins`** -> inspect your admin document without modifying it:
     - Document exists.
     - `active` is type **`boolean`** and value **`true`** (not string `"true"`).
     - `role` is type **`string`** and equals **`"admin"`**, **`"super_admin"`**, or **`"superadmin"`**.
     - Your admin Google account email is verified (`email_verified === true`).

2. **Confirm Authenticated IONOS Backend Auth & Firestore Connectivity (After Uploading `ionos-deployment-package/`):**
   - Visit **`https://www.eirvanfoods.com/admin`** and sign in via Google.
   - Open **Browser DevTools (`F12`) -> Network -> Fetch/XHR** and verify:
     - `GET /api/auth/session` -> `HTTP 200`, `"authenticated": true`, `"isAdmin": true`, `"authStatus": "authorized"`.
     - `GET /api/health` -> `HTTP 200`, `"firestoreConnected": true`, `"credentialsConfigured": true`, `"phpCompatible": true`, `"uploadsWritable": true`.

3. **Confirm `/public_settings/main` Existence & Structure:**
   - In Browser DevTools Network tab on `/admin` (or Firebase Console -> `public_settings/main`):
     - `GET /api/settings/private` -> `HTTP 200`, `"migrationStatus": { "hasPublicSettings": true, ... }`.
     - If `hasPublicSettings` is `false`, run **Admin Dashboard -> Settings -> Verify Split Plan (Dry Run) -> Execute Non-Destructive Split Migration** (or **Save Public Settings**) and re-verify `public_settings/main` contains only allowlisted public fields (`Eirvan Foods`, `+92 317 6369458`, `eirvanfoods@gmail.com`, `Meezan Bank`, `Mughalpura, Lahore, Pakistan`, zero `PFA ID`, zero `Raast ID` displayed publicly) **before** publishing rules.

4. **Snapshot Prior Active Rules Version (Rollback Insurance):**
   - In Firebase Console -> Firestore Database (`ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`) -> **Rules -> Version History**, note the currently published timestamp/version before deploying `DRAFT_firestore.rules`.

---

## 5. Exact Final Firebase CLI Deployment Command

Execute **only after** Checks 1–4 above succeed on live IONOS:

```bash
# 1. Authenticate Firebase CLI on owner workstation
firebase login

# 2. Dry-run verification (confirm named DB ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc and DRAFT_firestore.rules)
firebase deploy --only "firestore:ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc:rules" --project gen-lang-client-0351129330 --dry-run

# 3. Publish hardened rules strictly to the named production database
firebase deploy --only "firestore:ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc:rules" --project gen-lang-client-0351129330
```
