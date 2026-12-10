# Eirvan Foods — Pakistani Online Payment Gateway Comparison

**Evaluation Date:** 2026-12-10  
**Storefront Domain:** `https://www.eirvanfoods.com`  
**Settlement Bank:** Meezan Bank (Account Title: `Eirvan Foods`)  
**Current Scope Status (Controlled IONOS Staging):** Research & Recommendation Complete Only — **No gateway code is included in the current staging/deployment package.** Existing `COD`, `BankTransfer`, and `Raast` (Instant Mobile Banking / IBAN transfer without exposing a Raast ID) remain active. Safepay sandbox integration is deferred to a separate future task after staging stabilization, merchant approval, official doc review, and sandbox key issuance.

---

## Executive Summary

Eirvan Foods requires an online payment gateway that satisfies eight operational criteria:
1. **PKR 0 setup / onboarding fee**
2. **PKR 0 fixed monthly subscription / maintenance fee**
3. **Transparent, competitive per-transaction pricing** (cards, mobile wallets, Raast)
4. **Clean settlement into the existing Meezan Bank account (`Eirvan Foods`)**
5. **Hosted checkout UX** (PCI-friendly—no card PAN/CVV ever touches IONOS PHP)
6. **Server-side verification + HMAC webhook security**
7. **PHP 8.5 cURL / REST API compatibility on IONOS shared web hosting**
8. **Pakistani shopper familiarity** (Visa/Mastercard/PayPak cards + JazzCash/Easypaisa wallets + Raast)

After researching **Safepay**, **Sikkpay**, **Easypaisa Online Payment Gateway**, **JazzCash Online Payment Gateway**, and **Bank Alfalah Alfa Payment Gateway (APG)** using verified public documentation, pricing schedules, and developer references, **Safepay** is the strongest all-around fit for Phase 1 online card, wallet, and Raast checkout on Eirvan Foods.

> **Tax & Regulatory Note:** Published MDR percentages in Pakistan generally exclude Federal Excise Duty (**FED**, typically ~16% on financial service fees depending on provincial revenue jurisdiction) and applicable banking withholding/tax deductions unless explicitly stated otherwise. Items not flat-published by a provider are explicitly marked **`[Unpublished / Merchant Quote Required]`**.

---

## Side-by-Side Comparison Matrix

| Evaluation Criterion | 1. Safepay | 2. Sikkpay | 3. Easypaisa Online Gateway (Direct) | 4. JazzCash Online Gateway (Direct) | 5. Bank Alfalah Alfa Payment Gateway (APG) |
|---|---|---|---|---|---|
| **Regulatory Status** | SBP-authorized **PSP/PSO** (Payment Service Provider) | Payment partner / aggregator (**not directly SBP-licensed**; routes via licensed partner banks) | SBP-regulated Digital Bank / Telenor Microfinance Bank wallet ecosystem | SBP-regulated Mobilink Microfinance Bank (MMBL) payment ecosystem | SBP-regulated commercial bank acquiring gateway |
| **Setup Fee** | **Rs. 0** | **Rs. 0** | **Rs. 0** typical direct merchant onboarding (third-party aggregators may charge Rs. 0 – Rs. 20,000+) | **Rs. 0** typical direct / aggregator standard onboarding | **Rs. 0** on digital instant / SME onboarding |
| **Monthly / Annual Fee** | **Rs. 0** (Optional custom routing orchestrator add-on costs Rs. 15,000/mo, not needed here) | **Rs. 0** | **Rs. 0** typical on standard per-transaction wallet tier | **Rs. 0** typical on standard per-transaction merchant tier | **Rs. 0** annual maintenance / setup fee |
| **Domestic Cards MDR** (Visa / MC / PayPak) | **2.9% + Rs. 30** *(excl. taxes)* | **`[Unpublished / Confirmed on Approval]`** | **`[Unpublished on Direct Wallet Plan]`** *(cards usually require bank acquirer or aggregator)* | **~2.5%** *(varies by merchant agreement/acquirer tier)* | **`[Volume-Dependent Quote]`** *(general IPG schedules ~2.5%–3.5% excl. FED)* |
| **International Cards** | **~3.2% + Rs. 30** (+0.3% over domestic) | **`[Unpublished / Confirmed on Approval]`** | Not primary (wallet-focused direct) | Subject to acquiring card agreement | Custom volume quote (Visa/MC/UnionPay; excl. FED) |
| **Mobile Wallets MDR** | **1.5%** (JazzCash, Easypaisa, etc.) | **3.5%** | **~1.5% – 2.5%** *(merchant/tier dependent)* | **~0.75% – 2%** *(volume/agreement dependent)* | Supported via Alfa Wallet & partnered wallets (`[Quote Required]`) |
| **Raast Charges** | **1.0% – 1.5%** *(configuration dependent)* | **`[Unpublished / Confirmed on Approval]`** | Raast QR / P2M terms subject to merchant contract | **~0.25%** for Raast QR / Till *(P2M online API rate confirmed per contract)* | Promotional **0% MDR** schemes noted on Raast P2M QR (varies by agreement) |
| **Settlement Timing** | Standard **T+1** working day (Instant payout option at **1.5%**) | **~48 business hours** (Early payout option up to Rs. 500k/day at **2%**) | **T+1 to T+2** working days (OTC tokens up to ~7 working days) | **T+1 to T+2** working days | **T+1** working day |
| **Meezan Bank Settlement Support** | **Yes — Native Support.** Settles directly to any local commercial bank account (including Meezan Bank IBAN). | **Yes** — Payouts settle to merchant's linked Pakistani bank account. | **Yes / Partial** — Settles via IBFT to linked local bank account or Easypaisa Business wallet. | **Yes / Partial** — Settles via IBFT to linked local bank account or JazzCash Business wallet. | **Restricted / Bank Alfalah Preferred.** Optimized for (and typically expects) a **Bank Alfalah** settlement account or Alfa Wallet; external IBAN settlement requires custom corporate exception. |
| **Refund Charges** | No extra refund fee; **original MDR + taxes retained** (non-refundable to merchant). | `[Unpublished / Merchant Agreement]` | Original MDR typically **non-refundable**; exact refund fee per contract. | Full/partial refunds via Merchant App/API; exact MDR reversal rules per contract. | Portal refund management; original acquiring MDR typically non-refundable. |
| **Dispute / Chargeback Fee** | **Rs. 3,000 per card dispute** (plus reversed principal & scheme penalties if lost). | `[Unpublished / Merchant Agreement]` | Dispute team review; `[Exact fee in Merchant Schedule of Charges]`. | 5-working-day fulfillment-proof submission window; penalty per lost dispute per contract. | Administrative presentment/dispute charge per bank Schedule of Charges + merchant liability. |
| **PHP Integration & API Docs** | Official REST API + **`getsafepay/safepay-php`** Composer SDK + clean pure-PHP cURL compatibility (`apidocs.getsafepay.com` / Mintlify). | REST API & hosted checkout docs issued after KYC approval (`sikkpay.org`). | Hosted POST redirect or REST Direct Mobile API; custom PHP `hash_hmac('sha256')` / AES v4 integration (`easypaisa.com.pk` / community kits). | Gateway V2 Hosted Redirect / REST `MPAY`/`MIGS`; custom PHP `hash_hmac('sha256')` (`payments.jazzcash.com.pk` / community kits). | Two-step REST AuthToken + Hosted Checkout POST (`bankalfalah.com` API kit / community PHP wrappers). |
| **Webhook Signature Verification** | **Yes (Best-in-Class):** `X-SFPY-SIGNATURE` HMAC-SHA256 over `Timestamp + "." + RawBody` + Tracker Status API. | Webhooks supported post-KYC (`[Exact header scheme inside merchant docs]`). | IPN/Webhook + browser POST; `secureHash` recalculation (HMAC-SHA256/AES depending on API spec). | IPN/Webhook + Return URL (`pp_ResponseCode`); `pp_SecureHash` HMAC-SHA256 alphabetical sorted key validation. | Webhook/IPN + Status Inquiry API verification using `Key1` / `Key2` hash keys. |
| **Sandbox Availability** | **Yes — Public Self-Serve Sandbox** (`dev.api.getsafepay.com`) with test keys & simulated cards/wallets. | **Post-KYC** staging keys issued after approval. | **Yes** — Issued upon Easypaisa corporate/merchant portal approval. | **Yes** — Self-serve / portal (`sandbox.jazzcash.com.pk`) with `MerchantID`, `Password`, `HashKey`. | **Yes** — Via APG Merchant Integration Portal (`MerchantID`, `StoreID`, `ChannelID`, `Key1`, `Key2`). |

---

## Detailed Provider Profiles

### 1. Safepay (`getsafepay.pk`)
- **Fees & Pricing Model:** Transparent pay-as-you-go pricing: Rs. 0 setup, Rs. 0 monthly fee on standard accounts. Domestic cards at **2.9% + Rs. 30**; international cards **+0.3%** (~3.2% + Rs. 30); mobile wallets (JazzCash/Easypaisa) **1.5%**; Raast **1%–1.5%** (excluding applicable FED/taxes). Advanced multi-gateway orchestration routing is an optional Rs. 15,000/month add-on not required for Eirvan Foods.
- **Settlement & Meezan Bank Compatibility:** SBP-licensed Payment Service Provider supporting direct standard (`T+1`) settlement into any Pakistani commercial bank account, including **Meezan Bank** (`Eirvan Foods`). Optional instant payouts cost 1.5%.
- **Refunds & Disputes:** Customers receive full refunds; Safepay retains the original MDR/taxes on refunded transactions rather than charging a separate refund surcharge. Card chargeback disputes carry a published **Rs. 3,000 per dispute** fee.
- **Merchant Eligibility & KYC Documents:**
  - *Sole Proprietor / Individual Business:* Owner CNIC copy, bank maintenance certificate / IBAN letter in matching title (**Meezan Bank — Eirvan Foods**), NTN / business registration proof, active compliant storefront URL (`https://www.eirvanfoods.com`) with Privacy, Refund, Shipping, and Terms policies.
  - *Registered Company (SMC-Pvt / Pvt Ltd):* SECP Certificate of Incorporation, Form A / Form 29, Company NTN/STRN, Board Resolution, Director CNICs, Corporate Bank Maintenance Certificate.
- **Technical & Security Fit (PHP 8.5 + React):** Provides modern REST tracker/checkout endpoints, clean hosted/modal checkout so card PAN/CVV never enters IONOS PHP, full sandbox at `dev.api.getsafepay.com`, official `getsafepay/safepay-php` SDK (or zero-dependency PHP 8.5 `ext-curl` + `hash_hmac`), and signed **`X-SFPY-SIGNATURE`** webhooks verified against `Timestamp + "." + RawBody`.

### 2. Sikkpay (`sikkpay.org`)
- **Fees & Regulatory Reality:** Zero setup and zero monthly fees. However, **Sikkpay is not a bank and does not hold a direct SBP PSP/PSO license**—it operates as an aggregator/payment partner through licensed banking partners. Mobile wallet processing is published at **3.5%** (more than double Safepay's 1.5% wallet rate), while **card and Raast rates remain unpublished** until merchant approval. Early payouts up to Rs. 500k/day cost **2%**.
- **Settlement:** Settled to the merchant's linked local bank account within ~48 business hours.
- **KYC Documents:** Owner/director CNICs, proof of business registration (NTN / Incorporation certificate), recent utility bill (proof of address), and Bank Maintenance Certificate.
- **Technical & Security Fit:** Offers hosted checkout, payment links, and webhooks, but developer API specs and sandbox access are gated behind post-KYC approval and documentation transparency is significantly lower than Safepay.

### 3. Easypaisa Online Payment Gateway (`easypaisa.com.pk`)
- **Fees & Coverage:** Standard direct corporate wallet onboarding generally has **Rs. 0 setup and Rs. 0 monthly fee**, with wallet MDR typically **1.5% – 2.5%**. Direct Easypaisa accounts focus primarily on **Easypaisa mobile wallets and OTC tokens**, rather than providing unified out-of-the-box Visa/Mastercard/PayPak card acquiring + JazzCash wallet acceptance under one checkout screen.
- **Settlement:** **T+1 to T+2** business days to an Easypaisa Business wallet or linked local Pakistani bank account via IBFT (OTC takes longer).
- **Refunds & Disputes:** Original MDR typically non-refundable; exact refund/chargeback terms depend on merchant agreement.
- **KYC Documents:** Corporate/Business Merchant upgrade requiring CNIC, NTN, proof of business, and linked IBAN documentation.
- **Technical & Security Fit:** Uses legacy/modern POST Hosted Checkout or Direct REST APIs (`Store ID`, `Hash Key`, PKT timestamp alignment, `hash_hmac('sha256')` / AES depending on v4 kit version) plus IPN webhooks and sandbox staging credentials post-onboarding.

### 4. JazzCash Online Payment Gateway (`jazzcash.com.pk`)
- **Fees & Coverage:** Direct standard onboarding typically carries **Rs. 0 setup and Rs. 0 monthly fee**. Competitive wallet rates (**~0.75% – 2%**) and low Raast QR/Till rates (**~0.25%**); card rates typically around **~2.5%** (subject to acquiring approval and agreement; OTC/link up to 3%–5%).
- **Settlement:** **T+1 to T+2** business days to a linked Pakistani commercial bank account (IBFT) or JazzCash Business Wallet.
- **Refunds & Disputes:** Supports full/partial refunds via merchant app or API; chargebacks require fulfillment proof within ~5 working days with terms governed by the merchant schedule.
- **KYC Documents:** Sole Proprietor (CNIC, IBAN/bank maintenance letter, NTN where required) or Company (SECP Incorporation, Form A/29, NTN/STRN, Bank Maintenance Certificate, Director CNICs).
- **Technical & Security Fit:** Gateway V2 supports hosted redirect and REST APIs with `Merchant ID`, `Password`, and `HashKey` (`pp_SecureHash` alphabetical sort + HMAC-SHA256), `sandbox.jazzcash.com.pk`, and server-to-server IPN callbacks (`pp_ResponseCode`). Integration ergonomics are heavier/older than Safepay's REST tracker architecture.

### 5. Bank Alfalah Alfa Payment Gateway (`bankalfalah.com`)
- **Fees & Coverage:** Advertises **Rs. 0 setup and Rs. 0 annual maintenance fees** for instant/SME digital merchant signup. Supports domestic/international Visa/Mastercard, PayPak, Alfa Wallet, Bank Account login, and Raast QR. Exact card/wallet **MDR rates are not flat-published** (volume-dependent merchant quote, exclusive of FED; general schedule ranges ~2.5%–3.5% for cards, with promotional 0% schemes noted for direct Raast P2M QR).
- **Settlement Limitation (Critical for Eirvan Foods):** Optimized for and typically expects settlement to a **Bank Alfalah** merchant account or Alfa Business Wallet (`T+1`). Settling directly into an external **Meezan Bank** account is generally discouraged or requires special corporate exception, conflicting with the requirement to preserve `Meezan Bank / Eirvan Foods` cleanly without forced re-banking.
- **Technical & Security Fit:** Uses two-step AuthToken + Hosted Checkout POST (`Merchant ID`, `Store ID`, `Channel ID`, `Key 1` / `Key 2`), IPN webhooks, and a Retrieve Order Status Inquiry API + portal sandbox.

---

## Recommendation: Best Payment Gateway for Eirvan Foods

### Primary Recommendation: **Safepay (`getsafepay.pk`)**

**Ranking:**
1. **Safepay** — **Recommended (Best Overall Fit)**
2. **JazzCash Direct (or PayFast/Safepay multi-rail)** — Alternative if prioritizing sub-1% wallet/Raast volume after high scale
3. **Bank Alfalah APG** — Strong bank acquirer *only if* Eirvan Foods opens a Bank Alfalah settlement account
4. **Easypaisa Direct** — Wallet-heavy single channel (does not solve unified Visa/MC + JazzCash + Easypaisa + Raast in one API)
5. **Sikkpay** — Not recommended over Safepay (no direct SBP license, higher 3.5% wallet fee, unpublished card/Raast rates)

### Why Safepay Matches Every Eirvan Foods Priority
1. **PKR 0 Setup & PKR 0 Monthly Fee:** Zero fixed burn regardless of monthly order volume on `www.eirvanfoods.com`.
2. **Direct Meezan Bank Settlement:** Explicitly settles directly to any SBP-member Pakistani bank account—allowing Eirvan Foods to keep **Meezan Bank (`Eirvan Foods`, `PK45MEZN0002310104829101`)** unchanged.
3. **All Major Payment Methods in One Checkout:** Single integration accepts Visa, Mastercard, PayPak debit/credit cards (`2.9% + Rs. 30`), JazzCash/Easypaisa mobile wallets (`1.5%`), and Raast (`1%–1.5%`) without juggling multiple merchant contracts.
4. **SBP-Regulated PSP Credibility:** Licensed by the State Bank of Pakistan, reducing compliance risk for an emerging artisanal food brand.
5. **Clean PHP 8.5 + IONOS Hosting Compatibility:** Uses plain HTTPS JSON REST requests via PHP `ext-curl` (already required by `FirestoreService.php` on IONOS) plus `hash_hmac('sha256')` webhook validation—zero heavy framework lock-in.
6. **Hosted Checkout = Zero Cardholder Data Scope:** Customers enter card/wallet credentials on Safepay's PCI-DSS hosted checkout overlay/redirect; no PAN, CVV, or MPIN ever reaches React or IONOS PHP.
7. **Self-Serve Sandbox + `X-SFPY-SIGNATURE` Security:** Developers can test full checkout + webhook + tracker-status verification cleanly in `dev.api.getsafepay.com` before flipping to live credentials.

---

## Pre-Application Preparation Checklist for Eirvan Foods

Before applying for Safepay (or any online gateway), ensure these business items are ready:
- [ ] Confirmed entity type matching **Meezan Bank** account (`Eirvan Foods`) — Sole Proprietor vs SMC/Pvt Ltd.
- [ ] **NTN certificate** (and SECP/Firm registration documents if company/partnership) + owner **CNIC**.
- [ ] Official **Meezan Bank Account Maintenance Certificate** showing account title `Eirvan Foods` and IBAN `PK45MEZN0002310104829101`.
- [ ] Live deployment of `https://www.eirvanfoods.com` with clearly visible Privacy Policy, Refund & Return Policy, Shipping Policy, Terms & Conditions, Mughalpura Lahore address, `+92 317 6369458`, and `eirvanfoods@gmail.com` (all already present in Eirvan's React storefront modals/footer).
- [ ] **Mandatory Preservation:** Keep existing **Cash on Delivery (COD)**, **Direct Bank Transfer (Meezan Bank)**, and **Instant Mobile Banking / IBAN Transfer** active alongside Safepay so COD-preferring Pakistani buyers are never alienated.
