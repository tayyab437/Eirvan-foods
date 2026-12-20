import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const {
  resolveStorefrontPageUrl,
  buildProductWhatsAppOrderMessage,
  buildProductWhatsAppOrderHref,
  buildShahiBoxWhatsAppOrderHref,
  buildCustomMixWhatsAppOrderHref,
} = await import('../src/utils/whatsappOrder.ts');

const { INITIAL_PRODUCTS, INITIAL_SETTINGS } = await import('../src/data/mockData.ts');
const { sanitizePublicStoreSettings } = await import('../src/utils/storeSettings.ts');
const { registerPreviewApiRoutes } = await import('../previewApi.ts');

test('Task 1: WhatsApp ordering helper generates properly encoded pre-filled messages for standard products & custom builders', () => {
  const mamra = INITIAL_PRODUCTS[0];
  const variant = mamra.variants[0];
  const unitPrice = variant.salePrice || variant.price;
  const pageUrl = resolveStorefrontPageUrl(`/product/${mamra.slug}`, 'https://www.eirvanfoods.com');

  const msg = buildProductWhatsAppOrderMessage({
    productName: mamra.name,
    productSlug: mamra.slug,
    variantWeight: variant.weight,
    price: unitPrice,
    quantity: 2,
    variantSku: variant.sku,
    pageUrl,
    inStock: true,
  });

  assert.ok(msg.includes('Assalam-o-Alaikum Eirvan Foods'));
  assert.ok(msg.includes(mamra.name));
  assert.ok(msg.includes(variant.weight));
  assert.ok(msg.includes('Quantity: 2'));
  assert.ok(msg.includes(`Estimated Subtotal: Rs. ${(unitPrice * 2).toLocaleString()}`));
  assert.ok(msg.includes(pageUrl));

  const href = buildProductWhatsAppOrderHref(
    { whatsapp: '+92 317 6369458' },
    {
      productName: mamra.name,
      productSlug: mamra.slug,
      variantWeight: variant.weight,
      price: unitPrice,
      quantity: 2,
      variantSku: variant.sku,
      pageUrl,
      inStock: false,
    }
  );
  assert.ok(href.startsWith('https://wa.me/923176369458?text='));
  const decoded = decodeURIComponent(href.split('?text=')[1]);
  assert.ok(decoded.includes('Availability Note: Currently showing restocking online'));

  // Shahi Gift Box WhatsApp href
  const shahiHref = buildShahiBoxWhatsAppOrderHref(
    { whatsapp: '+92 317 6369458' },
    {
      boxName: 'Artisan Olive Keepsake Gift Box',
      ribbonColor: 'Royal Emerald',
      occasion: 'Eid',
      recipient: 'Ahmed Family',
      giftCardMessage: 'Eid Mubarak',
      fillings: [
        { name: 'Kashmiri Mamra Almonds', weight: '100g', weightGrams: 100, price: 1150 },
        { name: 'Balochistan Roasted Pine Nuts', weight: '100g', weightGrams: 100, price: 3500 },
      ],
      totalWeightGrams: 200,
      totalPrice: 4650,
      pageUrl: 'https://www.eirvanfoods.com/gift-builder',
    }
  );
  const decodedShahi = decodeURIComponent(shahiHref.split('?text=')[1]);
  assert.ok(decodedShahi.includes('Custom Shahi Gift Box'));
  assert.ok(decodedShahi.includes('Card Message: Eid Mubarak'));

  // Bespoke Custom Mix WhatsApp href
  const mixHref = buildCustomMixWhatsAppOrderHref(
    { whatsapp: '+92 317 6369458' },
    {
      mixTitle: 'Winter Immunity Mix',
      items: [
        { name: 'Kashmiri Mamra Almonds', weightLabel: '250g', weightGrams: 250, price: 2150 },
      ],
      totalWeightGrams: 250,
      totalPrice: 2150,
      pageUrl: 'https://www.eirvanfoods.com/custom-mix',
    }
  );
  const decodedMix = decodeURIComponent(mixHref.split('?text=')[1]);
  assert.ok(decodedMix.includes('Winter Immunity Mix'));
  assert.ok(decodedMix.includes('Estimated Subtotal: Rs. 2,150'));

  // Ensure ProductPageView, GiftBoxBuilder, and CustomMixBuilder render the WhatsApp CTAs cleanly without creating orders
  for (const relPath of [
    'src/components/ProductPageView.tsx',
    'src/components/GiftBoxBuilder.tsx',
    'src/components/CustomMixBuilder.tsx',
  ]) {
    const src = fs.readFileSync(path.join(rootDir, relPath), 'utf8');
    assert.ok(src.includes('Order on WhatsApp'), `Missing "Order on WhatsApp" label in ${relPath}`);
    assert.ok(!src.includes('placeOrder('), `WhatsApp CTA helper component ${relPath} must not submit checkout orders directly`);
  }
});

test('Task 2: Business address is consistently updated to Sahowari, Mughalpura, Lahore, Pakistan', () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.equal((indexHtml.match(/Sahowari, Mughalpura/g) || []).length, 2);

  for (const relPath of [
    'src/utils/storeSettings.ts',
    'public/llms.txt',
    'public/llms-full.txt',
    'public_html/llms.txt',
    'public_html/llms-full.txt',
  ]) {
    const content = fs.readFileSync(path.join(rootDir, relPath), 'utf8');
    assert.ok(
      content.includes('Sahowari, Mughalpura, Lahore, Pakistan'),
      `Missing "Sahowari, Mughalpura, Lahore, Pakistan" in ${relPath}`
    );
    const stripped = content.replace(/Sahowari,\s*Mughalpura,\s*Lahore,\s*Pakistan/g, '');
    assert.equal(
      /Mughalpura,\s*Lahore,\s*Pakistan/.test(stripped),
      false,
      `Found bare Mughalpura without Sahowari in ${relPath}`
    );
  }
});

test('Task 3: Meezan Bank details are preserved accurately and admin settings sync cleanly to checkout/policy UI', () => {
  assert.equal(INITIAL_SETTINGS.bankDetails.bankName, 'Meezan Bank');
  assert.equal(INITIAL_SETTINGS.bankDetails.accountTitle, 'Eirvan Foods');
  assert.equal(INITIAL_SETTINGS.bankDetails.accountNumber, '02310104829101');
  assert.equal(INITIAL_SETTINGS.bankDetails.iban, 'PK45MEZN0002310104829101');

  const updated = sanitizePublicStoreSettings(
    {
      bankDetails: {
        bankName: 'Meezan Bank',
        accountTitle: 'Eirvan Foods',
        accountNumber: '09998887776655',
        iban: 'PK99MEZN0009998887776655',
      },
      onlinePaymentEnabled: true,
    },
    INITIAL_SETTINGS
  );
  assert.equal(updated.bankDetails.accountNumber, '09998887776655');
  assert.equal(updated.bankDetails.iban, 'PK99MEZN0009998887776655');
  assert.equal(updated.onlinePaymentEnabled, true);
});

test('Task 4: Safepay gateway preview API enforces unconfigured 503, server pricing, HMAC-SHA256 webhook verification, replay protection, and status polling', async () => {
  // Verify template files never hardcode real secrets
  for (const rel of ['private/config/secrets.example.php', 'private/config/secrets.staging.example.php']) {
    const template = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(template.includes("'payment_gateway'"));
    assert.ok(template.includes("'api_key' => ''"));
    assert.ok(template.includes("'v1_secret' => ''"));
    assert.ok(template.includes("'webhook_secret' => ''"));
  }

  // Case A: Unconfigured Safepay returns 503 without creating paid order
  {
    const appA = express();
    appA.use(express.json());
    registerPreviewApiRoutes(appA, {
      projectId: 'mock-proj',
      databaseId: 'mock-db',
      verifyAdminBearerToken: async () => ({ uid: 'admin-1', email: 'admin@test.local' }),
      fetchImpl: async () => new Response('{}', { status: 200 }),
    });
    const srvA = http.createServer(appA);
    await new Promise((r) => srvA.listen(0, '127.0.0.1', r));
    const portA = srvA.address().port;
    try {
      const resp = await fetch(`http://127.0.0.1:${portA}/api/payments/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: 'Amina Tariq',
          customerPhone: '03001234567',
          city: 'Lahore',
          address: 'House 12 Sahowari Road, Mughalpura',
          items: [{ productId: 'prod-1', variantId: 'var-1-250', quantity: 1 }],
        }),
      });
      assert.equal(resp.status, 503);
    } finally {
      await new Promise((r) => srvA.close(r));
    }
  }

  // Case B: Full sandbox/mock flow with in-memory Firestore store & mock Safepay Reporter API
  const rawWebhookSecretBytes = crypto.randomBytes(32);
  const webhookSecretBase64 = rawWebhookSecretBytes.toString('base64');
  const firstProd = INITIAL_PRODUCTS[0];
  const firstVariant = firstProd.variants[0];
  const expectedUnitPrice = firstVariant.salePrice || firstVariant.price;
  const expectedSubtotal = expectedUnitPrice * 2;
  const expectedShipping = expectedSubtotal >= 3500 ? 0 : 250;
  const expectedTotalPkr = expectedSubtotal + expectedShipping;
  const expectedPaisas = expectedTotalPkr * 100;

  const docs = new Map();
  docs.set(`products/${firstProd.id}`, firstProd);
  docs.set('public_settings/main', INITIAL_SETTINGS);

  let mockTrackerState = 'TRACKER_STARTED';
  const mockReportedPaisas = expectedPaisas;
  let mockReportedOrderNumber = '';

  const encodeTyped = (v) => {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'string') return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeTyped) } };
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = encodeTyped(val);
    }
    return { mapValue: { fields } };
  };
  const decodeTyped = (t) => {
    if ('nullValue' in t) return null;
    if ('booleanValue' in t) return t.booleanValue;
    if ('integerValue' in t) return Number(t.integerValue);
    if ('doubleValue' in t) return Number(t.doubleValue);
    if ('stringValue' in t) return t.stringValue;
    if ('arrayValue' in t) return (t.arrayValue?.values || []).map(decodeTyped);
    if ('mapValue' in t) {
      const o = {};
      for (const [k, v] of Object.entries(t.mapValue?.fields || {})) o[k] = decodeTyped(v);
      return o;
    }
    return null;
  };

  const mockFetch = async (inputUrl, init) => {
    const url = String(inputUrl);
    if (url.startsWith('https://sandbox.mock.safepay/order/payments/v3/')) {
      return new Response(JSON.stringify({ data: { token: 'track_test_001' } }), { status: 200 });
    }
    if (url.startsWith('https://sandbox.mock.safepay/client/passport/v1/token')) {
      return new Response(JSON.stringify({ data: 'tbt_test_001' }), { status: 200 });
    }
    if (url.startsWith('https://sandbox.mock.safepay/reporter/api/v1/payments/')) {
      return new Response(
        JSON.stringify({
          data: {
            tracker: 'track_test_001',
            state: mockTrackerState,
            reference: 'SFPY-REF-884422',
            charge: { token: 'ch_test_884422', currency: 'PKR', amount: mockReportedPaisas },
            currency: 'PKR',
            purchase_totals: { quote_amount: { amount: mockReportedPaisas, currency: 'PKR' } },
            metadata: { order_id: { key: 'order_id', value: mockReportedOrderNumber } },
          },
        }),
        { status: 200 }
      );
    }

    // Intercept Firestore REST calls in memory
    const docPrefix = 'https://firestore.googleapis.com/v1/projects/mock-proj/databases/mock-db/documents/';
    assert.ok(url.startsWith(docPrefix), `Unexpected URL: ${url}`);
    const rel = url.slice(docPrefix.length);
    const parsedUrl = new URL(`https://local/${rel}`);
    const parts = parsedUrl.pathname.split('/').filter(Boolean);
    const method = (init?.method || 'GET').toUpperCase();

    if (parts.length === 2) {
      const key = `${parts[0]}/${parts[1]}`;
      if (method === 'GET') {
        const d = docs.get(key);
        if (!d) return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
        return new Response(JSON.stringify({ name: key, fields: encodeTyped(d).mapValue.fields }), { status: 200 });
      }
      if (method === 'PATCH') {
        const body = JSON.parse(String(init?.body || '{}'));
        const decoded = {};
        for (const [k, v] of Object.entries(body.fields || {})) decoded[k] = decodeTyped(v);
        const existing = docs.get(key) || {};
        const merged = { ...existing, ...decoded };
        docs.set(key, merged);
        return new Response(JSON.stringify({ name: key, fields: encodeTyped(merged).mapValue.fields }), { status: 200 });
      }
    }

    if (parts.length === 1 && method === 'POST') {
      const docId = parsedUrl.searchParams.get('documentId');
      const key = `${parts[0]}/${docId}`;
      if (docs.has(key)) return new Response(JSON.stringify({ error: { status: 'ALREADY_EXISTS' } }), { status: 409 });
      const body = JSON.parse(String(init?.body || '{}'));
      const decoded = {};
      for (const [k, v] of Object.entries(body.fields || {})) decoded[k] = decodeTyped(v);
      docs.set(key, decoded);
      return new Response(JSON.stringify({ name: key, fields: body.fields }), { status: 200 });
    }

    if (parts.length === 1 && method === 'GET') {
      const colPrefix = `${parts[0]}/`;
      const documents = [];
      for (const [k, v] of docs.entries()) {
        if (k.startsWith(colPrefix)) {
          documents.push({ name: k, fields: encodeTyped(v).mapValue.fields });
        }
      }
      return new Response(JSON.stringify({ documents }), { status: 200 });
    }

    return new Response('{}', { status: 404 });
  };

  const app = express();
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );
  registerPreviewApiRoutes(app, {
    projectId: 'mock-proj',
    databaseId: 'mock-db',
    verifyAdminBearerToken: async () => ({ uid: 'admin-1', email: 'admin@test.local' }),
    fetchImpl: mockFetch,
    safepayConfig: {
      environment: 'sandbox',
      apiKey: 'sec_mock_api_key',
      v1Secret: 'mock_v1_secret',
      webhookSecret: webhookSecretBase64,
      baseUrl: 'https://sandbox.mock.safepay',
      checkoutUrl: 'https://sandbox.mock.safepay/components',
      redirectBaseUrl: 'https://www.eirvanfoods.com',
    },
  });

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1) Initiate payment (ignores tampered price=1 from client)
    const initRes = await fetch(`${base}/api/payments/initiate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Bilal Ahmad',
        customerPhone: '03176369458',
        city: 'Lahore',
        province: 'Punjab',
        address: 'Street 4 Sahowari, Mughalpura',
        items: [{ productId: firstProd.id, variantId: firstVariant.id, quantity: 2, price: 1 }],
      }),
    });
    assert.equal(initRes.status, 201);
    const initJson = await initRes.json();
    assert.equal(initJson.order.paymentMethod, 'Safepay');
    assert.equal(initJson.order.paymentStatus, 'Pending');
    assert.equal(initJson.order.totalAmount, expectedTotalPkr);
    assert.ok(initJson.checkoutUrl.includes('beacon=track_test_001'));
    assert.ok(!initJson.checkoutUrl.includes('tracker='));
    assert.ok(initJson.trackingToken);
    mockReportedOrderNumber = initJson.order.orderNumber;

    // 2) Reject forged webhook signature & legacy bare-hex/epoch v1 headers with 401
    const webhookBody = JSON.stringify({
      identifier: 'evt_paid_001',
      webhook_event_type: 'payment.completed',
      subject: {
        payment: {
          tracker: 'track_test_001',
          metadata: { order_id: { key: 'order_id', value: mockReportedOrderNumber } },
        },
      },
    });
    const tsNow = new Date().toISOString();
    const badSigRes = await fetch(`${base}/api/payments/webhook/safepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-SIGNATURE': 'sha256=' + '0'.repeat(64),
        'X-SFPY-TIMESTAMP': tsNow,
        'X-SFPY-EVENT-ID': 'evt_forged',
        'X-SFPY-EVENT-TYPE': 'payment.completed',
      },
      body: webhookBody,
    });
    assert.equal(badSigRes.status, 401);

    const bareHexSig = crypto.createHmac('sha256', rawWebhookSecretBytes).update(`${tsNow}.${webhookBody}`).digest('hex');
    const bareHexRes = await fetch(`${base}/api/payments/webhook/safepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-SIGNATURE': bareHexSig,
        'X-SFPY-TIMESTAMP': tsNow,
        'X-SFPY-EVENT-ID': 'evt_bare_hex',
        'X-SFPY-EVENT-TYPE': 'payment.completed',
      },
      body: webhookBody,
    });
    assert.equal(bareHexRes.status, 401);

    const epochTs = String(Math.floor(Date.now() / 1000));
    const epochSig = 'sha256=' + crypto.createHmac('sha256', rawWebhookSecretBytes).update(`${epochTs}.${webhookBody}`).digest('hex');
    const epochRes = await fetch(`${base}/api/payments/webhook/safepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-SIGNATURE': epochSig,
        'X-SFPY-TIMESTAMP': epochTs,
        'X-SFPY-EVENT-ID': 'evt_epoch',
        'X-SFPY-EVENT-TYPE': 'payment.completed',
      },
      body: webhookBody,
    });
    assert.equal(epochRes.status, 401);

    // 3) Reject stale RFC 3339 timestamp (> 300s old) with 401
    const staleTs = new Date(Date.now() - 900 * 1000).toISOString();
    const staleSig = 'sha256=' + crypto.createHmac('sha256', rawWebhookSecretBytes).update(`${staleTs}.${webhookBody}`).digest('hex');
    const staleRes = await fetch(`${base}/api/payments/webhook/safepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-SIGNATURE': staleSig,
        'X-SFPY-TIMESTAMP': staleTs,
        'X-SFPY-EVENT-ID': 'evt_stale',
        'X-SFPY-EVENT-TYPE': 'payment.completed',
      },
      body: webhookBody,
    });
    assert.equal(staleRes.status, 401);

    // 4) Accept valid signed v2 webhook -> reporter TRACKER_ENDED + object metadata.order_id -> Paid & Confirmed
    mockTrackerState = 'TRACKER_ENDED';
    const goodSig = 'sha256=' + crypto.createHmac('sha256', rawWebhookSecretBytes).update(`${tsNow}.${webhookBody}`).digest('hex');
    const goodRes = await fetch(`${base}/api/payments/webhook/safepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-SIGNATURE': goodSig,
        'X-SFPY-TIMESTAMP': tsNow,
        'X-SFPY-EVENT-ID': 'evt_paid_001',
        'X-SFPY-EVENT-TYPE': 'payment.completed',
      },
      body: webhookBody,
    });
    assert.equal(goodRes.status, 200);
    const goodJson = await goodRes.json();
    assert.equal(goodJson.paymentStatus, 'Paid');
    assert.equal(goodJson.orderStatus, 'Confirmed');

    // 5) Idempotent replay on same X-SFPY-EVENT-ID
    const replayRes = await fetch(`${base}/api/payments/webhook/safepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-SIGNATURE': goodSig,
        'X-SFPY-TIMESTAMP': tsNow,
        'X-SFPY-EVENT-ID': 'evt_paid_001',
        'X-SFPY-EVENT-TYPE': 'payment.completed',
      },
      body: webhookBody,
    });
    assert.equal(replayRes.status, 200);
    const replayJson = await replayRes.json();
    assert.equal(replayJson.idempotentReplay, true);

    // 6) Verify GET /api/payments/status requires valid trackingToken & returns Paid order
    const unauthStatus = await fetch(`${base}/api/payments/status?orderNumber=${encodeURIComponent(mockReportedOrderNumber)}&trackingToken=wrong`);
    assert.equal(unauthStatus.status, 404);

    const statusRes = await fetch(
      `${base}/api/payments/status?orderNumber=${encodeURIComponent(mockReportedOrderNumber)}&trackingToken=${encodeURIComponent(initJson.trackingToken)}`
    );
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.order.paymentStatus, 'Paid');
    assert.equal(statusJson.order.gatewayTransactionRef, 'SFPY-REF-884422');

    // 7) Verified refund.completed webhook overrides immutable TRACKER_ENDED cleanly
    const refundBody = JSON.stringify({
      identifier: 'evt_refund_001',
      webhook_event_type: 'refund.completed',
      subject: { payment: { tracker: 'track_test_001' } },
    });
    const refundSig = 'sha256=' + crypto.createHmac('sha256', rawWebhookSecretBytes).update(`${tsNow}.${refundBody}`).digest('hex');
    const refundRes = await fetch(`${base}/api/payments/webhook/safepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-SIGNATURE': refundSig,
        'X-SFPY-TIMESTAMP': tsNow,
        'X-SFPY-EVENT-ID': 'evt_refund_001',
        'X-SFPY-EVENT-TYPE': 'refund.completed',
      },
      body: refundBody,
    });
    assert.equal(refundRes.status, 200);
    const refundJson = await refundRes.json();
    assert.equal(refundJson.paymentStatus, 'Refunded');
    assert.equal(refundJson.orderStatus, 'Cancelled');
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('Task 5: Mobile and tablet drawer (< 1024px) renders strictly as a single vertical column with >=44px rows', () => {
  const navbarSrc = fs.readFileSync(path.join(rootDir, 'src/components/Navbar.tsx'), 'utf8');
  const drawerStart = navbarSrc.indexOf('data-testid="mobile-nav-drawer"');
  assert.ok(drawerStart > -1, 'Expected mobile-nav-drawer marker in Navbar.tsx');
  const drawerMarkup = navbarSrc.slice(drawerStart);

  // Zero multi-column grids inside mobile/tablet drawer
  assert.equal(/grid-cols-2|grid-cols-3|sm:grid-cols-3/.test(drawerMarkup), false);
  assert.ok(drawerMarkup.includes('flex flex-col space-y-1.5 w-full'));
  assert.ok(drawerMarkup.includes('min-h-[44px]'));
  assert.ok(drawerMarkup.includes('data-testid="mobile-categories-accordion"'));
  assert.ok(drawerMarkup.includes('Direct Concierge'));
  assert.ok(drawerMarkup.includes('href={contact.telHref}'));
  assert.ok(drawerMarkup.includes('href={contact.whatsappHref}'));
  assert.ok(drawerMarkup.includes('href={contact.emailHref}'));
});
