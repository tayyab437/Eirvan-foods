# Eirvan Foods — Security-First Payment Gateway Integration Plan

**Target Architecture:** Static React/Vite SPA + PHP 8.5 REST API (IONOS Web Hosting Plus) + Cloud Firestore  
**Recommended Phase-2 Gateway:** **Safepay Pakistan** (Hosted Checkout + REST Tracker API + HMAC-SHA256 Webhooks)  
**Current Phase Boundary (Controlled IONOS Staging Preparation):** Architectural Blueprint Only — **Separate Future Task.** Do **NOT** add gateway code to the current staging/production build (`src/` or `backend/`) until: (1) controlled IONOS staging passes all 11 verification checks, (2) merchant KYC is approved with Meezan Bank (`Eirvan Foods`), (3) current Safepay API documentation is reviewed, and (4) Safepay sandbox credentials are issued. Existing `COD`, `BankTransfer`, and `Raast` (IBAN transfer) flows remain untouched.

---

## 1. Security & Architecture Principles

1. **Preservation of Existing Flows:**
   - Existing **Cash on Delivery (`COD`)**, **Direct Bank Transfer (`BankTransfer`)**, and **Instant Mobile Banking / IBAN Transfer (`Raast` method without exposing any Raast ID)** remain 100% intact.
   - Existing `ZDS-YYYY-XXXXXX` order identifiers, **PFA ID / Raast ID omission rules**, and **Meezan Bank (`Eirvan Foods`)** details remain unchanged.
2. **Zero Secrets in Frontend or `public_html/`:**
   - Gateway secrets (`SAFEPAY_API_KEY`, `SAFEPAY_V1_SECRET`, `SAFEPAY_WEBHOOK_SECRET`) must **never** live in `VITE_*` variables, React components, Firestore public documents, or downloadable bundles.
   - All gateway secrets reside strictly outside the webroot inside `/private/config/secrets.php` on IONOS.
3. **PCI Scope Minimization (Hosted Checkout Only):**
   - Customers always enter card numbers, CVVs, wallet OTPs/MPINs, or Raast approvals on Safepay's hosted/modal checkout page—never inside React forms or IONOS PHP endpoints.
4. **Server-Authoritative Pricing & Zero Trust on Client Redirects:**
   - Frontend never submits a trusted payment amount. `OrderController` / `PaymentController` recalculates item prices, Shahi mix weights, shipping (`3500` free threshold / `250` standard), and coupon discounts server-side from Firestore.
   - Browser return URLs (`/checkout?payment=return&...`) are **display-only triggers**. An order is **never** marked `Paid` from browser query parameters—only via verified server-to-server webhook + server-side gateway Tracker Status Inquiry.

---

## 2. Secrets Configuration (`/private/config/secrets.php`)

When ready to implement, extend `/private/config/secrets.php` (never committed to repo or `ionos-deployment-package/private/`):

```php
'PAYMENT_GATEWAY' => [
    'provider' => 'safepay',
    'environment' => 'sandbox', // 'sandbox' | 'production'
    'apiKey' => '',             // Public API Key (pk_...)
    'v1Secret' => '',           // Secret key for REST calls & token verification
    'webhookSecret' => '',      // Dedicated secret for X-SFPY-SIGNATURE HMAC-SHA256
    'baseUrl' => 'https://sandbox.api.getsafepay.com', // prod: https://api.getsafepay.com
],
```

Add corresponding empty keys only to `/private/config/secrets.example.php` and `/private/config/secrets.staging.example.php`.

---

## 3. Data Model Extensions (Firestore)

### A. `orders/{orderId}`
Add clean, backward-compatible payment fields:
- `paymentMethod`: `'COD' | 'BankTransfer' | 'Raast' | 'OnlineGateway'`
- `paymentStatus`: `'Pending' | 'Authorized' | 'Paid' | 'Failed' | 'Expired' | 'Refunded' | 'Disputed'`
- `gatewayProvider`: `'safepay' | null`
- `gatewayTrackerToken`: `string | null` (e.g., `track_...`)
- `gatewayTransactionRef`: `string | null` (verified gateway transaction/reference ID)
- `paymentProcessed`: `boolean` (idempotent guard preventing double fulfillment/stock deduction)
- `paidAt`: ISO-8601 UTC timestamp | `null`

### B. `payment_events/{eventId}` (Server-Only Replay / Audit Collection)
- Stores processed webhook event IDs / tracker + signature timestamps with `webhookEventHash` to ensure duplicate webhook retries are cleanly ignored (`200 OK` idempotent no-op).
- **Firestore Rules (`DRAFT_firestore.rules`):** Add explicit `match /payment_events/{eventId} { allow read, write: if false; }` so browsers never access payment webhook audit logs directly.

---

## 4. Backend PHP Endpoints (`/backend/routes/api.php`)

### Step 1: `POST /api/payments/initiate`
**Caller:** Public Checkout (`CheckoutView.tsx`) when customer selects **Online Card / Mobile Wallet / Raast**.

1. **Validate & Sanitize Input** (`RequestValidator`):
   - Same strict validation as `POST /api/orders` (name, normalized Pakistani mobile `03XXXXXXXXX`, city, address, `items[]`, optional `couponCode`, required `idempotencyKey`).
2. **Authoritative Server Calculation & Pre-Reservation:**
   - Inside a Firestore transaction keyed by `order_idempotency/{idempotencyKey}`:
     - Check existing order; if `idempotencyKey` already exists with matching payload hash and `gatewayTrackerToken`, return the existing checkout URL safely without duplicate charges! If payload differs, return `409 Conflict`.
     - Recompute subtotal from live Firestore `products`, `shahi_mix_boxes`, `shahi_mix_ingredients`, coupon rules, and shipping settings (`public_settings/main`).
     - Validate item/variant/ingredient availability (see Section 6 on stock handling).
     - Mint `orderNumber` (`ZDS-YYYY-XXXXXX`), `trackingToken`, and SHA-256 `trackingTokenHash`.
     - Create `orders/{orderId}` with `paymentMethod = 'OnlineGateway'`, `paymentStatus = 'Pending'`, `orderStatus = 'Pending'`, `paymentProcessed = false`.
3. **Call Safepay Tracker / Checkout Session API (Server-to-Server cURL):**
   - `POST {baseUrl}/order/v1/init` (or current Safepay Checkout v1/v3 tracker endpoint per Safepay API kit) with `amount` in exact PKR/paisa unit expected by endpoint, `currency: 'PKR'`, `order_id: orderNumber`, `redirect_url: 'https://www.eirvanfoods.com/track?order=' . urlencode($orderNumber) . '&token=' . urlencode($trackingToken) . '&gatewayReturn=1'`, `cancel_url: 'https://www.eirvanfoods.com/checkout?cancelledOrder=' . urlencode($orderNumber)`.
   - Persist `gatewayTrackerToken` on `orders/{orderId}` via Firestore patch.
4. **Return Safe Payload (`201 Created`):**
   - `{ success: true, orderId, orderNumber, trackingToken, checkoutUrl }` (plus masked order summary — zero secret keys).

### Step 2: `POST /api/payments/webhook/safepay`
**Caller:** Safepay server-to-server webhook delivery.

1. **Read Raw Request Body:** `$rawBody = file_get_contents('php://input');`
2. **Verify Signature Header (`X-SFPY-SIGNATURE`):**
   - Extract `$_SERVER['HTTP_X_SFPY_SIGNATURE'] ?? ''`.
   - Extract timestamp / signature parts per Safepay official `X-SFPY-SIGNATURE` algorithm (`hash_hmac('sha256', $timestamp . '.' . $rawBody, $webhookSecret)` or SDK verifier).
   - Compare with constant-time **`hash_equals()`**. Reject mismatches with `401 Unauthorized` and sanitized warning log (never log full body/PII).
   - Validate timestamp freshness (e.g., reject replays older than 5 minutes unless verified against live inquiry).
3. **Authoritative Server-Side Status Double-Check (Defense in Depth):**
   - Even after HMAC verification, call Safepay **Tracker / Payment Status Inquiry API** with `$gatewayTrackerToken` + `v1Secret` from PHP `ext-curl` to confirm authoritative `state`, `amount`, `currency === 'PKR'`, and `transaction_ref`.
4. **Atomic Fulfillment Transaction (`FirestoreService::runTransaction`):**
   - Read `orders/{orderId}` and `payment_events/{trackerOrEventId}`.
   - If `paymentProcessed === true` and status already `Paid`: return `200 OK` (idempotent webhook replay).
   - Verify paid amount matches authoritative `order.totalAmount` (`abs($verifiedAmount - $order['totalAmount']) < 0.01`); if mismatched, mark `paymentStatus = 'Failed'` / `internalNotes = 'Amount mismatch'`, log critical alert, and abort fulfillment.
   - On verified `PAID` / `COMPLETED`:
     - Update `paymentStatus = 'Paid'`, `orderStatus = 'Confirmed'`, `paymentProcessed = true`, `gatewayTransactionRef`, `paidAt`.
     - Execute atomic stock decrement (`variants[].stock`, `shahi_mix_boxes.stock`, `shahi_mix_ingredients.stockGrams`) and coupon `usageCount` increment cleanly inside the same transaction with precondition checks (or finalize reservation if using soft holds).
     - Write `payment_events/{eventId}` lock document.
   - On `FAILED` / `CANCELLED` / `EXPIRED`:
     - Update `paymentStatus = 'Failed'` or `'Expired'` without deducting inventory (or release reservation if held).
5. **Respond `200 OK`** (`{ "received": true }`) cleanly so gateway stops retrying.

### Step 3: `GET /api/payments/status` (or `/api/tracking` integration)
**Caller:** Customer return screen (`CheckoutView.tsx` / `OrderTrackingView.tsx`).

- Accepts `orderNumber` + `trackingToken` (validated via SHA-256 `trackingTokenHash`).
- Returns live `{ paymentStatus, orderStatus, orderNumber }` read from Firestore (and optionally triggers an active server-side Tracker Status Inquiry fallback if `paymentStatus === 'Pending'` and webhook hasn't arrived yet — updating Firestore atomically via the exact same verification logic!).
- **Frontend Return Flow:** Show a calm *"Verifying your payment with bank/gateway..."* spinner while polling `/api/payments/status` every 2–3 seconds (up to ~30s), clearing the cart ONLY once `paymentStatus === 'Paid'`.

---

## 5. Inventory, Timeouts, Refunds & Admin Controls

1. **Inventory Strategy (Oversell Prevention vs Abandoned Checkouts):**
   - **Recommended Option:** Validate stock during `/api/payments/initiate` without permanently decrementing stock until verified payment webhook arrives, *combined with* re-checking `stock >= qty` atomically in the webhook transaction.
   - If rare race exhaustion occurs between checkout initiation and late bank completion, flag order `orderStatus = 'Pending'`, `internalNotes = 'Stock depleted during gateway delay — prioritize refund or restock'`, alerting staff in `AdminOrdersTab`.
   - Unpaid `OnlineGateway` orders older than e.g. 2 hours auto-transition cleanly or display `Expired` without ever holding catalog stock hostage.
2. **Refunds & Disputes:**
   - Process refunds via the **Safepay Merchant Dashboard** (or an Admin-authenticated `POST /api/orders/{id}/refund` route gated by `AuthMiddleware::requireAdmin()`).
   - Webhook handler handles `payment.refunded` / `dispute.created` by updating `paymentStatus = 'Refunded'` / `'Disputed'` and optionally restoring stock via existing `stockRestored` guard when order moves to `Returned` / `Cancelled`.
3. **Admin Settings & Diagnostics:**
   - Add a **non-secret** feature toggle in `public_settings/main` (`onlinePaymentEnabled: boolean`, default `false` until live) plus sanitized payment summary labels in `AdminOrdersTab` and gateway secret/connectivity check (`gatewayConfigured: true/false`, never returning secret values!) inside `GET /api/health` admin diagnostics.
   - **Service Worker Safety:** `vite.config.ts` already enforces `NetworkOnly` for all `/api/*` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) and excludes `/api/` from `NavigationRoute`, so payment initiation and status polling will never be cached offline.

---

## 6. Prerequisites Required Before Writing Live Code

Implementation will **not** begin until all five prerequisites are confirmed:
1. Merchant selects final payment gateway (recommended: **Safepay**).
2. Merchant KYC verification & onboarding approved with **Meezan Bank (`Eirvan Foods`)** settlement verified.
3. Sandbox credentials (`apiKey`, `v1Secret`, `webhookSecret`) issued and provisioned locally in `/private/config/secrets.php`.
4. Live IONOS deployment of current package + `public_settings/main` migration + `DRAFT_firestore.rules` verified cleanly.
5. Storefront legal policy pages reviewed against gateway compliance reviewer requirements (refund window, delivery SLA, Mughalpura Lahore address, `+92 317 6369458`, `eirvanfoods@gmail.com`).
