# Eirvan Foods — Controlled IONOS Staging Preparation & Production Deployment Checklist

**Document Status:** Controlled IONOS Staging Preparation Ready (`2026-12-10`)  
**Verdict Dependency:** Local acceptance checks **PASS (`CONDITIONAL GO`)**. Live IONOS staging verification remains **PENDING** manual upload by the owner.

---

## Strict Safeguards & Non-Modification Rules (Do Not Violate During Staging)

- [ ] **DO NOT** change domain DNS records or switch live production traffic (`www.eirvanfoods.com` / `eirvanfoods.com`).
- [ ] **DO NOT** publish `DRAFT_firestore.rules` to production Firestore database `ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`.
- [ ] **DO NOT** overwrite, migrate, or modify live Firestore `settings/main`, `products`, `orders`, or any existing production documents.
- [ ] **DO NOT** modify or delete existing IONOS production `/public_html/`, `/backend/`, `/private/`, `/eirvan/`, `/clickandbuilds/`, or remote `/public_html/uploads/products/` images during staging.
- [ ] **DO NOT** write or activate live/sandbox Safepay payment gateway code in this build (`PAYMENT_GATEWAY_INTEGRATION_PLAN.md` is deferred to a separate future task after merchant KYC approval).

---

## Status Split: Completed Local Checks vs. Pending Live IONOS Checks

| Layer / Verification | Status | Evidence / Owner Action |
|---|---|---|
| TypeScript check (`npx tsc --noEmit`) | **COMPLETED LOCAL (PASS)** | Exit `0`, zero compiler or import errors. |
| Automated unit/contract/preview suites | **COMPLETED LOCAL (PASS)** | `26/26` PASS (`auth-security.test.mjs`, `business-settings.test.mjs`, `payment-and-orders.test.mjs`). |
| Local SW offline caching rule verification | **COMPLETED LOCAL (PASS)** | `node scripts/staging-runtime-test.mjs --checklist` -> `12_api_response_caching_and_sw` PASS. |
| Production build & SHA-256 package sync | **COMPLETED LOCAL (PASS)** | `npm run build:ionos` -> `105` package files (`70` `public_html/`, `25` `backend/`, `9` `private/`, `1` guide); `64/64` compiled Vite/PWA files match `dist/` & `public_html/` with `0` mismatches. |
| Static PHP 8.5 compatibility audit (`25` files) | **COMPLETED LOCAL (PASS)** | Zero active deprecated PHP 8.5 runtime calls (`curl_close`, `finfo_close`, `xml_parser_free`, `imagedestroy`, `utf8_encode/decode`, `strftime`). |
| Live IONOS PHP 8.5 extensions & endpoints | **PENDING LIVE IONOS** | Requires owner manual staging upload + SSH/browser verification. |
| Live staging auth, settings save & COD/Bank orders | **PENDING LIVE IONOS** | Requires isolated staging subdomain + isolated staging Firebase project (`staging-runtime-test.mjs`). |
| Live browser viewports (`375`–`1920` px) | **PENDING LIVE IONOS** | Container lacks headless browser binaries; inspect rendered views after upload. |

---

## Before Upload — Step 1: Backup & Rollback Plan (Do First)

- [ ] **Timestamped SFTP Backup (FileZilla / SSH):**
  - Download remote `/public_html/` -> `./ionos-backup-YYYY-MM-DD/public_html/` (especially `/public_html/uploads/products/` and any existing `.htaccess`).
  - If `/backend/` or `/private/` already exist on IONOS, download them -> `./ionos-backup-YYYY-MM-DD/{backend,private}/` (preserving remote `secrets.php` and `service-account.json`).
  - Leave `/eirvan/` and `/clickandbuilds/` completely untouched (verify visually they are outside backup overwrite scope).
- [ ] **Firebase Rules Snapshot:**
  - Open Firebase Console -> Firestore (`ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`) -> **Rules** -> note the active rule version timestamp before any future staging/production rule work.
- [ ] **Rollback Trigger & Procedure:**
  1. Staging subdomain isolation (recommended below) keeps production untouched, so aborting staging only requires disabling the staging subdomain/directory.
  2. During any later production cutover, restore `./ionos-backup-YYYY-MM-DD/public_html/` (preserving `/eirvan/`, `/clickandbuilds/`, `/uploads/products/`), keep `/private/config/secrets.php` and `/private/credentials/service-account.json` intact, and revert Firestore Rules via **Version History**.

---

## Before Upload — Step 2: Explicit Protected Paths & Controlled Staging Isolation Topology

### Protected Directories & Credentials (NEVER Overwrite During Staging or Upgrade)
- `/eirvan/` — Unrelated existing directory (**DO NOT TOUCH**).
- `/clickandbuilds/` — Unrelated existing directory (**DO NOT TOUCH**).
- Production `/private/config/secrets.php` & `/private/credentials/service-account.json` — Existing production credentials (**DO NOT COPY OVER WITH STAGING OR EXAMPLE FILES**).
- Production `/public_html/uploads/products/*` — Existing uploaded product media (**PRESERVE**).
- Production `/backend/`, `/private/`, `/public_html/` — **Keep untouched during staging** by deploying staging to a sibling isolated folder pair mapped to a staging subdomain (e.g., `staging.eirvanfoods.com`).

### Recommended Isolated Staging Directory Layout on IONOS SFTP
`backend/config/app.php` already supports `EIRVAN_ENV=staging` and enforces a strict safety lock refusing to boot if `app_env === 'staging'` points at production Firebase project `gen-lang-client-0351129330` / database `ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc`.

Map staging subdomain (e.g., `staging.eirvanfoods.com`) to `/staging_site/public_html/` alongside sibling `/staging_site/backend/` and `/staging_site/private/`:

```text
/                                        (IONOS SFTP Root)
├── eirvan/                              <- PROTECTED — DO NOT TOUCH
├── clickandbuilds/                      <- PROTECTED — DO NOT TOUCH
├── public_html/                         <- PRODUCTION — DO NOT TOUCH DURING STAGING
├── backend/                             <- PRODUCTION — DO NOT TOUCH DURING STAGING
├── private/                             <- PRODUCTION — DO NOT TOUCH DURING STAGING
└── staging_site/                        <- CONTROLLED STAGING SUBDOMAIN ISOLATION
    ├── public_html/                     <- Upload ALL 70 files from ionos-deployment-package/public_html/
    ├── backend/                         <- Upload ALL 25 files from ionos-deployment-package/backend/
    └── private/                         <- Upload 9 skeleton files from ionos-deployment-package/private/
        ├── config/secrets.staging.php   <- Owner creates from secrets.staging.example.php (chmod 600)
        └── credentials/staging-service-account.json <- Staging Firebase project key only (chmod 600)
```

- **Important Staging `.htaccess` Adjustments inside `/staging_site/public_html/.htaccess`:**
  1. Remove or comment out lines 12–13 (`RewriteCond %{HTTP_HOST} ^eirvanfoods\.com$`) if desired (already only triggers on exact apex `eirvanfoods.com`, not `staging.eirvanfoods.com`).
  2. Add `SetEnv EIRVAN_ENV staging` at the top of `/staging_site/public_html/.htaccess` (or inside `/staging_site/public_html/api/.htaccess`) so `backend/config/app.php` loads `secrets.staging.php` strictly.
  3. Update **Staging Firebase Console** (a separate staging Firebase project, NOT `gen-lang-client-0351129330`) Authorized Domains to include `staging.eirvanfoods.com`, and ensure staging `/admins/{uid}` exists with `{ active: true, role: "super_admin" }` + test ordinary customer account if testing 403 RBAC rejections.
  4. Note on Vite Client Config (`src/firebase/config.ts`): Staging frontend build uses `gen-lang-client-0351129330` unless built with separate staging Firebase Web SDK keys, **OR** if testing strictly PHP API + static storefront against an isolated staging Firebase database/project for backend writes while keeping client login scoped safely—best practice before payment/auth mutations is building a staging `.env` or dedicated Firebase staging app config so client Auth & server API share the exact same staging project! **If the owner reuses the bundled production `firebase/config.ts` on staging only to inspect read-only catalog + PHP health/static layout, DO NOT run staging order writes or settings mutations against production Firestore.**

---

## Before Upload — Step 3: Exact Upload Inventory & Reconfirmed 105-File SHA-256 Manifest

All **105** files in `ionos-deployment-package/` (`70` `public_html/`, `25` `backend/`, `9` `private/`, `1` `DEPLOYMENT_SETUP_GUIDE.md`) verified on `2026-12-10` with `0` SHA-256 mismatches vs `dist/`, `public_html/`, and `/backend/`:

<details>
<summary>Complete 105-File SHA-256 Manifest (Click to Expand & Verify SFTP Checksums)</summary>

```text
SHA256                                                             BYTES  PATH (relative to ionos-deployment-package/)
e9e86ce66bd4f46a85d8187f15fa2a4a3852598fe5324534e682eefe5c2b87af     7617  DEPLOYMENT_SETUP_GUIDE.md

# --- backend/ (25 files) ---
12c112b2370336ed721b210c0d9b6599a8c093a90c54ab63cc2bd9219c13ab30      190  backend/.htaccess
57dddfa13c043c798e90c3c2fb68b83ed68980fcea828b5ea3e8016c915a63d4     3934  backend/bootstrap.php
bc5ddfca701005a70660c02cedf884a94825382ab59604fad9326059d92b58e8     4525  backend/config/app.php
7ac246f1513d7c9eb01091754c2e1f7eedee1cf0c9f24e2417410e65288ec82c     3754  backend/controllers/AiController.php
19dfd9671a1d0fc517f6e920edfbea5e4353e7661c317d6383d1ff824097f1a9     3087  backend/controllers/AuthController.php
4c091624497632550cc18c1c615f7e6869cf9b1fa554b7693e8bb1f464e45788     6925  backend/controllers/CouponController.php
41e2c40a3591798476569af7941887701b2ea873209b71224f82558edef79b6c     3429  backend/controllers/HealthController.php
d905676d6642a48c59e06237e47d88eaf06ffef8d6af9f8160ea4b794f0b0e03    16676  backend/controllers/MediaController.php
28728c63ff9ff083229cdc149584c4918cfaf95c6b223c0789a90cf7197921a0    50403  backend/controllers/OrderController.php
0aba9439515936380411c79a5c3459d1b351bc37f5a91ad1ae50f8f8f78c177f    16859  backend/controllers/ProductController.php
ec2eb78936c9c406c89f7f3342f924eaf83921553c551dd630ecdda66ebc6238     8043  backend/controllers/ReviewController.php
6fa76bb7c72eb135b48d11b9e08f325516b3341bdd9a0caa5371875210100546    25497  backend/controllers/SettingsController.php
a6c84893af6c448d08f8781a39f24c50de6dc80fc83f072ab7a5daed80422ce2     5886  backend/controllers/TrackingController.php
ac0dfb4f816f686ef5dfc87a9424d248fbb9ac8c77dd29a4c2bd3c4b6aec81d5     4095  backend/controllers/WholesaleController.php
b08e2ec755308973964995013a124e8c149d941fa052c0fca67c648aefd90c7b     6438  backend/cron/cleanup.php
abc405939babc34045cabcca6aaaa18d5e0162ec95b53d462d5b73966c5fe3d5     4810  backend/middleware/AuthMiddleware.php
c019d5829c05c267df729f5ea54821f32d8387a59b8436751661700008abbb6a     5826  backend/middleware/RateLimitMiddleware.php
8f18ae840e87998a6a2120da125adf05ec0acf854c3e711160a09b48cbb3d79c     2017  backend/middleware/SecurityHeadersMiddleware.php
8e86b9f6f3a10862d41ed48bb87e9a678c39db3d44b54ea52202ad4b3e2226fe     9174  backend/routes/api.php
5913c85be775316c38f251754225a2d6b30a330724c56002a88a148eb8f02ee2     6738  backend/services/FirebaseAuthVerifier.php
d3e9210f9bd25b4b0fce769dfea551ac2f6e5545c509cddad2e0629af56ea01c    22231  backend/services/FirestoreService.php
bd770eccd3f50951fbeed8a400448e924039f107063dd81fd224366dc37249b2     8978  backend/services/GeminiService.php
2d73c6193647c0057db222990022563eb5bb08d6189b69be5c946ca781648795     5523  backend/services/GoogleJwtService.php
817ce8c772b7825c2c56d57dacbbc8d9d620c054895dfee6d83ac95fdd79d3b0     2767  backend/services/LoggerService.php
54d72114b4c1cb087bd67cf5f540f5ce0ab260893bb768a0d8e7f30d7c98738e     7661  backend/validators/RequestValidator.php

# --- private/ (9 files, zero real secrets) ---
9d60bdd648530af2ebd061563f425082dccaba944e71f5aa3a0c4336ac2e60f8      221  private/.htaccess
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855        0  private/cache/.gitkeep
a31ea2eeafaff4cc33d93ac91053f956498b5882dcea2760eb1f7ea5710a40a4      166  private/cache/.htaccess
145f43a6ed5da3ce52fbf9ebe5e9912ba4ba311590977602c81b2bb2d0eb6bab     1070  private/config/secrets.example.php
92a4c079a5eb579c8b0d2588c08b3ab2ba6e0e2d9c2d97651b04161caecc2769     1781  private/config/secrets.staging.example.php
2dea05d1cef9814c89d949bd4ccf2306cc9affbdfa32e77d91f1de59f767c914      231  private/credentials/.gitkeep
e4b4417e2e20326df06df9037fabdbee708f110c8d6bd034ee152089e305753c      602  private/credentials/README.txt
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855        0  private/logs/.gitkeep
a31ea2eeafaff4cc33d93ac91053f956498b5882dcea2760eb1f7ea5710a40a4      166  private/logs/.htaccess

# --- public_html/ (70 files) ---
aaa0800b62ee8c2c5e5f7ebb385038aa51ba73b5a520923c833bb9c4c62ffa39     3245  public_html/.htaccess
f0be52e9e5926f9ad59766bd8a412bcda67d69b8ed83a7009a380bcfd1d4847c      424  public_html/.well-known/ard.json
ad1ef2813b50c4a580c9c22fbf54c65bf111e00d51fbee6ec0da397e885fc8bf      574  public_html/api/.htaccess
1dc07852310b220da53dd104f3495dec2b612c74615e4224cf47f9d1c4108eb4      762  public_html/api/index.php
df2bafddab01b10bd46befd309de333ab1fd4fdc7bd5592dfd5352e3576d1ef2     7509  public_html/apple-touch-icon.png
9ebd2804288b1fcca4652b47fd2aad6ab78db30f448ec6d74a847a563456b74d   154960  public_html/assets/AdminDashboard-QFh0k6_t.js
be19753ca069fbef06561b38d1bf82574215631c53e075e5e54566ba53044d4b    12950  public_html/assets/AiImageStudio-CL1AY_KF.js
15477defb277dadb5d9105efc7705665f93c4d9e4901ed94a0f59ea810ed6c73    10548  public_html/assets/AiSommelierChat-CpnJfFft.js
8b8cba5dfa3b5509c5b2a38f36ec28df153ce35c8978c6dc0e615ce8fbc1d35b     6717  public_html/assets/BlogView-tUORdYB4.js
ebaf1aa163d9240f170b5062fde7e9e6af8d68c6fd0b52f8dcdb30cda06d965f     8985  public_html/assets/CartDrawer-Ca5a2YaD.js
d16785fab2d73a69cb9905f5a686f204714ee97fa39dd843ea8d3efad549899b    30972  public_html/assets/CheckoutView-D8A4lmP2.js
08e7485dea73043db28a32dc45f98247aa1caa6d855bcf8cdce5924d902dcd3c    18098  public_html/assets/CustomMixBuilder-DnPNTjoq.js
0c3748a4bf8246cb5f5a8a2585fa2ace9adc9215efa44b65b8d5d1919afff726    22489  public_html/assets/GiftBoxBuilder-Co905qwb.js
009ebe34355711be0db6785e5b241abba78de335c639995eca15168abcc2bf55     6924  public_html/assets/GiftWizard-DodrD9sX.js
6671dc7409a3b15cec7cbd375d91ff22108392f7215d37eafa7aa20f9cb9aef6    17230  public_html/assets/OrderTrackingView-BE-EhZAS.js
c8a7d3ac4ad406520e85ed420f25892d2ca1acc50253ea869dfe8b288c76e6e8     4191  public_html/assets/WhatsAppButton-B88_cQqf.js
8603892939b45fc02d531ccd01c616d45134f38d83c3be8f845c370d8726cc82    11034  public_html/assets/WholesaleForm-BE01lLEp.js
74b7b7c10eeb1e55ee4424151193a21a56b97955945c649cd7d7623d1c41b156     4856  public_html/assets/WishlistDrawer-B0MEHbKk.js
5a6c032e72e8be308e51a49c1fa558da04edc79b69a1e8043e99f314c8a255ad    17765  public_html/assets/aistudio/Eirvan_Foods_Natural_Goodness_Logo_8d5cce5b.png
4a79848fd461cf4b646e18aa95af70246a6cbe083330854a8f2cc877e26ff1e4      246  public_html/assets/calendar-aM1QrciN.js
172a80aae381f4484776fadbf8d8808e197934ec3b05317510686b048d1212de      239  public_html/assets/circle-alert-MYY7Jts8.js
c98b17d0690a1c8f674a6ba0e5d88e0414fc99f5867a23b35caa81a09656e839      167  public_html/assets/circle-check-CYoIda8j.js
4ffc56936db0c7141107858c7c71a134fe4a5c30594f966a376b224a15cd4559     5397  public_html/assets/config-B1tMFZ5Q.js
1654f6455747f66783df3efd989831810513770194d3505d96b7af1773162bdb     1990  public_html/assets/firestoreService-CPN9aaif.js
74bbda68ac355139fdd740d7866e131af00d9381cd8f27a03236b8067ac2c865   822252  public_html/assets/images/balochistan_chilgoza_pines_1796730537283.jpg
0e522c39c6751a63434fa49f389cb8a02868ac881cac051fd80a8a1f375b5b13   808359  public_html/assets/images/cashews_pistachios_roast_1796730538608.jpg
95bb53024848b23b4357a480575711e46281d07928f6b10be6109aa4219fb41b    98514  public_html/assets/images/dry_fruit_powders_culinary_1794054053020.jpg
678b2b6dd7b0dd48617341b1ad7cecef680e0c8169f8cd022219ea2d8e35c081    40708  public_html/assets/images/dry_fruit_powders_culinary_1794054053020.webp
dd0ff38cd387b844d4861ec67341388cfb7d27ef2f8f34c4723444db9af86af7    92764  public_html/assets/images/editorial_brand_story_1794054052483.jpg
cc16483f281217d06c5fbbab20125208905c2366886b79db5a2d15741de3e7df    35830  public_html/assets/images/editorial_brand_story_1794054052483.webp
966701053cd28438e2583fe900b148b14491e2ce5ac0a50fc7602769c25b573f   832992  public_html/assets/images/gilgit_walnut_kernels_1796730537329.jpg
71d713cfaea23643652820371f9df96a41e316e987edd08a558c72783f2b1d11   100656  public_html/assets/images/hero_mediterranean_pantry_1794054052086.jpg
3bae09cc5219594e39c62ceb24b6a79de4aca7af2529da01fec5b6cbbe6b853e    50952  public_html/assets/images/hero_mediterranean_pantry_1794054052086.webp
45c4e4b144d0b82a83a8c1d88a29960099346873644daa84f7af4a36ae3d674f    27242  public_html/assets/images/hero_mediterranean_pantry_mobile.webp
daaa380ed4ab6378c920bb4b7de44fd5e672d42d90685ec5642b56f700a6cdbc   714762  public_html/assets/images/kashmiri_mamra_almonds_1796730536864.jpg
941a0d80af02f798f220b1495f894f3fcea08e83cf501481323a9d79b6133670    88519  public_html/assets/images/luxury_olive_gift_box_1794054054136.jpg
b0098a96e226673a3bfdddfeebb5094124c2e68e898d022b3115ad6ada618672    33268  public_html/assets/images/luxury_olive_gift_box_1794054054136.webp
fda369b0670936ed51e46b4e64afd857fb40c60bc6f57fdad43a4b8bde7d50fe   844326  public_html/assets/images/madinah_ajwa_dates_1796730537259.jpg
32fcf216a510f58839c620258119cb2e8ffcd0db47051819dc8afa444ae5333f   869267  public_html/assets/images/pinewood_gift_chest_1796730537579.jpg
a83eb832061555e7795880c906237dd18eb8da14c5b97d72abf1b31d47c5569b    68095  public_html/assets/index-B84Gu5_Q.css
ed6856b233a5b79c6aa6fb30b62d55559572e05d2feba0bb103a505ae0d7db50   437445  public_html/assets/index-Dj8hbZab.js
652397e68f8bc1657f95d66d2e5d435f0250bb3c4419041d5cf312198bfc4fe3    28329  public_html/assets/index.esm--wXXv3LJ.js
48938a11e68715daba4c381893d8363eecc5bab6aa493e1aefd719a589dc64c4      107  public_html/assets/index.esm-Blzxv1xe.js
94407cbf30ac9dbf2668cabe62740b5781f1b3787756992dbcdfb1221d50464d   451220  public_html/assets/index.esm-Cu_1yeBm.js
0bc08cb429c3d90a48f99f0f260db1b267940af13b17c5f88ec158d84b0c7290    71552  public_html/assets/index.esm-DW93FdU0.js
42332ececfac27cdf6bfb8d86bc3a17dd3b00b8ab4adece492f6504aa2c9746e      410  public_html/assets/layers-D7MOeg0L.js
db26b64f029e76a6b815e45f29fe057211cd566403617a312908f3a4ebd0828a      222  public_html/assets/message-square-C-lRqJ_t.js
55704e8b36ef9ea143cb1a1dcca20216ed53469a63c77b1fc5dee3dff4c8cf67      488  public_html/assets/phone-N6WAV_uM.js
f2f6e53f79439c21ba670e16e3ce7784314ac36e64ad54addbf24abe2712d46f      308  public_html/assets/printer-CnpGahGW.js
b2988630912a1dd12bdb504031eb0da04d855901c6d030aa39e66a514f0f3c81      357  public_html/assets/scale-WhiTZPtv.js
872876f80b763b2a37c54cad2724eb9fafe5dc7c8595765ed957d2e84756ffdb      279  public_html/assets/send-DxBNXt8m.js
12649e1ab6f4e1cc1e4641d7cddae539b77c7fc21ff1a3f17acca6de1832a150      315  public_html/assets/tag-ClgcEjbW.js
b6c15a05eb6a4034445e22c60a7b648d8c4807d14844438e4abd5b1e260bc267      317  public_html/assets/trash-2-BcvVgH14.js
07f32eab0ff4f0c35e41757c74a87c216fb276b31a85d81feb96de1457d631d8      185  public_html/assets/user-6G_cnpA-.js
17bcc17d60dc78f927834b880c39649b03af46fd1f5cdbb8c42c5ae2b515dce9     5653  public_html/assets/workbox-window.prod.es5-Bd17z0YL.js
18cac9a0965865c241ef092d14b2d14510621b47b121e747969d8ae134fe9353      491  public_html/icon.svg
a4ae89bb751aff045360502ff0ef8037a4a3f5c9886ca379bb5a185952bd706b    15430  public_html/index.html
937bd3e47b6bfec9f1c587b18f590afadcc7f3d10b185185e270d40daf45a4dc     3823  public_html/llms-full.txt
baa6d40e26f5a1044a8c7961d5356f256d256f08b9952a3f47a7c2339ccd8cd4     2941  public_html/llms.txt
ee0f947cfa03ea2f168068dff18544a8aecc48356c6095553182e32e67a512b3      576  public_html/manifest.webmanifest
b3cea11c35538850fa9e696dc8ce800c05d6f35e0f2c223326d31b8511cbf20f     8507  public_html/pwa-192x192.png
633676a23e5fadbbfb25e4ccd95d5e781468e0d0548d7136dde92b6619ea2cf0    17947  public_html/pwa-512x512.png
7f5881566b3a19adc570df1f881568947e0f06f91ed1aada84ce520d7c2ca67b    20407  public_html/pwa-maskable-512x512.png
42d067530a056955527d5656a5a20d9451ca46fd04eecddc4f25779518c8088f      340  public_html/robots.txt
e817f5d06f440bccd584b282758f0f4a6b111fb094f7c199ebbd9dbbc2753f4a     3699  public_html/sitemap.xml
993178493b189e26e64b8bce43d9542406a723281ce596af0a4a8c8f16e4ad58     5382  public_html/sw.js
fbf0f35c9f088134275bf4f2fbe5b5feb1d2ef202ad30d1b8fc7a3de537ec8ca      665  public_html/uploads/.htaccess
aa17f3e7e4e8fb7aae0f1e51dd642214c90877abf136a1ed1965999e3d569bcc       76  public_html/uploads/products/.gitkeep
85d11cca396e4cb855f738f05a5a0ec57fac484ebebfd9b353e007d29753c5d7      340  public_html/uploads/products/.htaccess
72c40534e11d72af9da6c27c9e3908da341f4786f2c2d6bbbc81d4cc5e01165c    22716  public_html/workbox-b80311bd.js
```

</details>

---

## Before Upload — Step 4: IONOS PHP 8.5 & Apache Hosting Requirements Check

Confirm these exact settings in **IONOS Hosting Control Panel** (for the staging subdomain first, and later production):
- [ ] **PHP Version:** Set strictly to **PHP 8.5** (`HealthController.php` requires `>= 8.1.0`; static scan confirms 0 PHP 8.5 deprecations across all 25 files).
- [ ] **Mandatory Extensions:** `curl`, `openssl`, `json`, `mbstring`, `fileinfo` (`\finfo` class), and `gd` compiled with **`imagewebp()`** support.
- [ ] **Recommended `php.ini` / Resource Limits:**
  - `upload_max_filesize >= 8M` and `post_max_size >= 10M` (`MediaController.php` enforces `5 MB` raw image limit / `api.php` enforces `6 MB` multipart limit).
  - `memory_limit >= 128M` (`256M` recommended for GD WebP re-encoding up to `4096x4096` / `16 MP`).
  - `max_execution_time >= 30` (allows 15s Firestore REST timeout + retries cleanly).
- [ ] **Apache Modules & Headers:** `mod_rewrite`, `mod_headers`, `mod_deflate`, plus `HTTP_AUTHORIZATION` env pass-through (configured in both `.htaccess` and `api/.htaccess`).
- [ ] **Directory Permissions (SFTP):**
  - `secrets.staging.php` / `secrets.php` -> **`0600`**
  - `staging-service-account.json` / `service-account.json` -> **`0600`**
  - `private/cache/`, `private/logs/`, `public_html/uploads/products/` -> **`0750`** or **`0755`** (PHP writable)

---

## Before Upload — Step 5: Prepared Verification Commands (Target Isolated Staging Only)

Set shell variables against your **isolated staging URL and isolated staging Firebase tokens** (never `www.eirvanfoods.com` or production DB):

```bash
export STAGING_BASE_URL="https://staging.YOUR-DOMAIN.com"
export STAGING_FIREBASE_PROJECT_ID="your-staging-project-id"
export STAGING_FIRESTORE_DB_ID="(default)"
export STAGING_ADMIN_ID_TOKEN="<verified-staging-admin-id-token>"
export STAGING_CUSTOMER_ID_TOKEN="<verified-ordinary-user-id-token>"
```

### A. Automated Full-Stack Staging Suite (Recommended)
```bash
# Executes Suites 01-13 safely (hard-blocks production host & production DB IDs)
node scripts/staging-runtime-test.mjs
```

### B. Individual HTTP / `curl` Verification Commands
```bash
# 1. Health (Anonymous vs Admin Diagnostics) + Cache Headers
curl -i "$STAGING_BASE_URL/api/health"
curl -sS -H "Authorization: Bearer $STAGING_ADMIN_ID_TOKEN" "$STAGING_BASE_URL/api/health"

# 2. Public Settings (Must omit raastId & all private fields) + Private Guard (401/403)
curl -i "$STAGING_BASE_URL/api/settings"
curl -i "$STAGING_BASE_URL/api/settings/private"
curl -i -H "Authorization: Bearer $STAGING_CUSTOMER_ID_TOKEN" "$STAGING_BASE_URL/api/settings/private"

# 3. Auth Session Check (Anonymous vs Verified Admin)
curl -sS "$STAGING_BASE_URL/api/auth/session"
curl -sS -H "Authorization: Bearer $STAGING_ADMIN_ID_TOKEN" "$STAGING_BASE_URL/api/auth/session"

# 4. Settings Save / Read-Back (Staging DB only! Verify strict 422 on unknown fields)
curl -i -X PUT "$STAGING_BASE_URL/api/settings" \
  -H "Authorization: Bearer $STAGING_ADMIN_ID_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"storeName":"Eirvan Foods","freeShippingThreshold":3500,"standardShippingRate":250}'
curl -sS "$STAGING_BASE_URL/api/settings"

# 5. Synthetic COD Checkout (Requires valid seeded staging product ID/variant ID)
curl -i -X POST "$STAGING_BASE_URL/api/orders" \
  -H "Content-Type: application/json" \
  -d '{"idempotencyKey":"STG-COD-0001","customerName":"Staging Test Buyer","customerPhone":"03001234567","city":"Lahore","province":"Punjab","address":"House 1 Test Street, Staging","paymentMethod":"COD","items":[{"productId":"p1","variantId":"v1","quantity":1}]}'

# 6. Synthetic BankTransfer Checkout (Tests required bankReference rule -> 422 without, 201 with)
curl -i -X POST "$STAGING_BASE_URL/api/orders" \
  -H "Content-Type: application/json" \
  -d '{"idempotencyKey":"STG-BNK-0001","customerName":"Staging Bank Buyer","customerPhone":"03001234567","city":"Lahore","province":"Punjab","address":"House 2 Test Street, Staging","paymentMethod":"BankTransfer","bankReference":"MEZN-STG-8821","items":[{"productId":"p1","variantId":"v1","quantity":1}]}'

# 7. Order Tracking (Masked Phone vs Full Token)
curl -i -X POST "$STAGING_BASE_URL/api/tracking" \
  -H "Content-Type: application/json" \
  -d '{"orderNumber":"ZDS-2026-XXXXXX","phone":"03001234567"}'
curl -i -X POST "$STAGING_BASE_URL/api/tracking" \
  -H "Content-Type: application/json" \
  -d '{"orderNumber":"ZDS-2026-XXXXXX","trackingToken":"<RETURNED_TRACKING_TOKEN>"}'

# 8. IONOS SSH Check of Private Directory Block & Redacted Logs
curl -i "$STAGING_BASE_URL/private/config/secrets.staging.php"   # Must return 403 or 404
tail -n 50 ~/staging_site/private/logs/app-$(date +%Y-%m-%d).log # Verify 0 PII/tokens
```

---

## After Manual Staging Upload — Live Verification Sequence & Evidence Log

Execute in order on the staging URL **after** manual upload, recording the observed values directly below:

| # | Check Target | Pass Criteria | HTTP Status | Observed Response / Log / Screenshot Evidence | Result |
|---|---|---|---|---|---|
| **1** | `GET /api/health` (Anon + Admin) | Anon: `200` `{"success":true,"status":"ok"}` (`no-store`); Admin: `phpSeries: "8.5"`, `extensions.*: true`, `uploadsWritable: true`, `firestoreConnected: true`, `env: "staging"`. | Anon: `___` / Admin: `___` | `________________________________` | [ ] PASS / FAIL |
| **2** | `GET /api/settings` | `200`, contains `Eirvan Foods`, `Meezan Bank`, `+92 317 6369458`, `eirvanfoods@gmail.com`; **0** `raastId`, **0** PFA, **0** private fields; `GET /api/settings/private` anon returns `401`. | `/settings`: `___` / `/private`: `___` | `________________________________` | [ ] PASS / FAIL |
| **3** | `GET /api/auth/session` | Anon returns `200 {authenticated:false,isAdmin:false}`; verified admin Bearer returns `200 {authenticated:true,isAdmin:true}`. | Anon: `___` / Admin: `___` | `________________________________` | [ ] PASS / FAIL |
| **4** | Admin Login & Permissions (`/admin`) | Google Sign-In succeeds; ordinary account denied (`403`); tampered/basic header rejected (`401`); Diagnostics & tabs load cleanly. | API: `___` | Screenshot: `stg-04-admin.png` | [ ] PASS / FAIL |
| **5** | Settings Save & Read-Back *(Staging DB)* | Saving in Admin updates staging `public_settings/main`; reload `/api/settings` returns saved value; `422` on unexpected key; legacy settings migration dry-run succeeds. | PUT: `___` / GET: `___` | `________________________________` | [ ] PASS / FAIL |
| **6** | Product Browsing, Search & PDP | `/`, `/shop`, `/product/...`, filters, `ImageMagnifier`, `/gift-builder`, `/custom-mix`, `/blog`, `/wholesale` load with `200` & all WebP images decoded. | `___` | Screenshot: `stg-06-shop-pdp.png` | [ ] PASS / FAIL |
| **7** | COD Checkout *(Synthetic Staging)* | Order mints `ZDS-*` (`201`), server recomputes subtotal/shipping (`3500` free / `250` std), replay returns `200`, tampered idem payload returns `409`. | Create: `___` / Replay: `___` | Order #: `ZDS-________` | [ ] PASS / FAIL |
| **8** | Bank Transfer Checkout *(Synthetic)* | Displays `Meezan Bank` / `Eirvan Foods` (no PFA/Raast ID); rejects missing ref (`422` UI/API); succeeds with ref (`201`). | Bad: `___` / Good: `___` | Order #: `ZDS-________` | [ ] PASS / FAIL |
| **9** | Order Tracking & Cancellation Stock | Phone lookup returns `privacyLevel:"masked"`; Token lookup renders full printable invoice (`ZDS-*`, Mughalpura Lahore, `+92 317 6369458`); Admin Cancel restores stock once. | Track: `___` / Cancel: `___` | `________________________________` | [ ] PASS / FAIL |
| **10** | PHP Error Logs & Private Security | Zero PHP fatal/warning/deprecation notices in IONOS error log & `private/logs/app-*.log`; zero leaked phones/tokens; `/private/*` blocked HTTP `403`/`404`. | Private probe: `___` | Log file checked: `_____________` | [ ] PASS / FAIL |
| **11** | Mobile & Desktop Browser Rendering | Zero horizontal page overflow (`scrollWidth <= innerWidth`), readable typography, unobstructed sticky mobile PDP CTA, clean modals at **`375`**, **`390`**, **`768`**, **`1024`**, **`1440`**, **`1920` px**. | N/A | Screenshots: `stg-375.png`, `stg-390.png`, `stg-768.png`, `stg-1024.png`, `stg-1440.png`, `stg-1920.png` | [ ] PASS / FAIL |

---

## Subsequent Phases (Gated — Separate Future Tasks Only)

1. **Production Rollout (Only After All 11 Staging Checks Pass):**
   - Upload verified package to production `/public_html/`, `/backend/`, `/private/` (with production `secrets.php` & `service-account.json` at `0600`), run production `/admin` Diagnostics & Settings save + dry-run/execute split migration, and **only last** publish `DRAFT_firestore.rules`.
2. **Safepay Online Gateway Integration (Separate Future Task):**
   - Only after merchant KYC approval with Meezan Bank (`Eirvan Foods`), review of live Safepay API docs, and issuance of sandbox keys, execute `PAYMENT_GATEWAY_INTEGRATION_PLAN.md` in staging first.
