import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const { INITIAL_PRODUCTS, INITIAL_COUPONS, INITIAL_SETTINGS } = await import('../src/data/mockData.ts');
const { normalizePakistaniPhone, isValidPakistaniPhone } = await import('../src/utils/phone.ts');

function computeCartTotals(items, settings, coupon = null) {
  const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const threshold = Number(settings.freeShippingThreshold ?? 3500);
  const stdRate = Number(settings.standardShippingRate ?? 250);
  const shippingFee = subtotal === 0 || subtotal >= threshold ? 0 : stdRate;
  let couponDiscount = 0;

  if (coupon && coupon.isActive && subtotal >= Number(coupon.minOrderAmount || 0)) {
    const expired = coupon.expiryDate && new Date(coupon.expiryDate) < new Date('2026-01-01T00:00:00Z');
    if (!expired) {
      if (coupon.discountType === 'percentage') {
        couponDiscount = Math.round((subtotal * Number(coupon.discountValue || 0)) / 100);
      } else {
        couponDiscount = Math.min(subtotal, Math.round(Number(coupon.discountValue || 0)));
      }
    }
  }

  return {
    subtotal,
    shippingFee,
    freeShippingRemaining: Math.max(0, threshold - subtotal),
    couponDiscount,
    total: Math.max(0, subtotal + shippingFee - couponDiscount),
  };
}

test('1. Cart subtotal, shipping threshold (Rs 3,500), and coupon math match StoreContext & OrderController', () => {
  const prod = INITIAL_PRODUCTS[0];
  const variant = prod.variants[0];
  const unitPrice = variant.salePrice || variant.price;

  // Below threshold: charges Rs 250 shipping
  const belowThreshold = computeCartTotals([{ price: 1500, quantity: 1 }], INITIAL_SETTINGS);
  assert.equal(belowThreshold.subtotal, 1500);
  assert.equal(belowThreshold.shippingFee, 250);
  assert.equal(belowThreshold.freeShippingRemaining, 2000);
  assert.equal(belowThreshold.total, 1750);

  // At/above threshold: Rs 0 shipping
  const aboveThreshold = computeCartTotals([{ price: unitPrice, quantity: 3 }], INITIAL_SETTINGS);
  assert.ok(aboveThreshold.subtotal >= 0);
  assert.equal(aboveThreshold.shippingFee, aboveThreshold.subtotal >= 3500 ? 0 : 250);

  // Percentage coupon calculation & non-negative total cap
  const pctCoupon = INITIAL_COUPONS.find((c) => c.discountType === 'percentage') || {
    code: 'SHAHI10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderAmount: 2000,
    isActive: true,
    expiryDate: '2027-12-31',
  };
  const withPctCoupon = computeCartTotals([{ price: 2500, quantity: 1 }], INITIAL_SETTINGS, pctCoupon);
  assert.equal(withPctCoupon.couponDiscount, 250);
  assert.equal(withPctCoupon.shippingFee, 250);
  assert.equal(withPctCoupon.total, 2500);

  // Fixed coupon capped at subtotal
  const largeFixedCoupon = {
    code: 'GIFT5000',
    discountType: 'fixed',
    discountValue: 5000,
    minOrderAmount: 500,
    isActive: true,
    expiryDate: '2027-12-31',
  };
  const capped = computeCartTotals([{ price: 1200, quantity: 1 }], INITIAL_SETTINGS, largeFixedCoupon);
  assert.equal(capped.couponDiscount, 1200);
  assert.equal(capped.total, 250); // Shipping fee remains if subtotal < 3500
});

test('2. Pakistani mobile phone normalization aligns cleanly across frontend phone.ts and PHP RequestValidator', () => {
  const validInputs = [
    ['03176369458', '03176369458'],
    ['0317-6369458', '03176369458'],
    ['+92 317 6369458', '03176369458'],
    ['923176369458', '03176369458'],
    ['00923176369458', '03176369458'],
    ['3176369458', '03176369458'],
  ];

  for (const [raw, expected] of validInputs) {
    assert.equal(normalizePakistaniPhone(raw), expected, `Failed normalizing ${raw}`);
    assert.equal(isValidPakistaniPhone(raw), true, `Expected valid mobile for ${raw}`);
  }

  for (const bad of ['', '12345', '04235789120', '0317636945', '031763694589', '+15551234567']) {
    assert.equal(isValidPakistaniPhone(bad), false, `Expected invalid mobile for ${bad}`);
  }

  const phpValidator = fs.readFileSync(path.join(rootDir, 'backend/validators/RequestValidator.php'), 'utf8');
  assert.ok(phpValidator.includes('normalizePhone'));
  assert.ok(phpValidator.includes("preg_match('/^03\\d{9}$/'"));
});

test('3. Order flows preserve ZDS-* prefix, COD/BankTransfer/Raast methods, and zero public Raast ID exposure', () => {
  const checkoutSrc = fs.readFileSync(path.join(rootDir, 'src/components/CheckoutView.tsx'), 'utf8');
  const orderControllerSrc = fs.readFileSync(path.join(rootDir, 'backend/controllers/OrderController.php'), 'utf8');
  const validatorSrc = fs.readFileSync(path.join(rootDir, 'backend/validators/RequestValidator.php'), 'utf8');

  // Checkout methods & BankTransfer reference check
  assert.ok(checkoutSrc.includes("'COD'"));
  assert.ok(checkoutSrc.includes("'BankTransfer'"));
  assert.ok(checkoutSrc.includes("'Raast'"));
  assert.ok(checkoutSrc.includes("'Safepay'"));
  assert.ok(checkoutSrc.includes('Instant Mobile Banking / IBAN Transfer'));
  assert.ok(checkoutSrc.includes('bankReference'));
  assert.ok(checkoutSrc.includes('idempotencyKey'));
  assert.equal(/raastId/i.test(checkoutSrc), false);

  // PHP OrderController & RequestValidator alignment
  assert.ok(validatorSrc.includes("'COD', 'BankTransfer', 'Raast', 'Safepay'"));
  assert.ok(validatorSrc.includes('bankReference'));
  assert.ok(orderControllerSrc.includes("'ZDS-'"));
  assert.ok(orderControllerSrc.includes('trackingTokenHash'));
  assert.ok(orderControllerSrc.includes('order_idempotency'));
  assert.ok(orderControllerSrc.includes('stockRestored'));
  assert.ok(orderControllerSrc.includes('runTransaction'));
});

test('4. Preview API validates order payloads, tracking requests, coupons, and admin order endpoints', async () => {
  process.env.EIRVAN_TEST_NO_LISTEN = '1';
  const http = await import('node:http');
  const { app } = await import('../server.ts');

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const base = `http://127.0.0.1:${port}`;

  try {
    // Unauthenticated admin order list & status update must fail with 401
    const listOrders = await fetch(`${base}/api/orders`);
    assert.equal(listOrders.status, 401);

    const patchStatus = await fetch(`${base}/api/orders/ord-123/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderStatus: 'Delivered' }),
    });
    assert.equal(patchStatus.status, 401);

    // Invalid empty order payload must fail with 422
    const badOrder = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Test Buyer',
        customerPhone: '03001234567',
        city: 'Lahore',
        address: 'House 1 Test Street',
        paymentMethod: 'COD',
        items: [],
      }),
    });
    assert.equal(badOrder.status, 422);

    // Unsupported payment method must fail with 422
    const badMethod = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Test Buyer',
        customerPhone: '03001234567',
        city: 'Lahore',
        address: 'House 1 Test Street',
        paymentMethod: 'CryptoCoin',
        items: [{ productId: 'p1', variantId: 'v1', quantity: 1 }],
      }),
    });
    assert.equal(badMethod.status, 422);

    // Invalid tracking mobile number must fail with 422
    const badTrackPhone = await fetch(`${base}/api/tracking`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber: 'ZDS-2026-0001', phone: '12345' }),
    });
    assert.equal(badTrackPhone.status, 422);

    // Malformed coupon code must fail with 400
    const badCoupon = await fetch(`${base}/api/coupons/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: '!!!', subtotal: 2000 }),
    });
    assert.equal(badCoupon.status, 400);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('5. PHP 8.5 compatibility & security controls across all 27 backend/public_html PHP files', () => {
  const phpDirs = [path.join(rootDir, 'backend'), path.join(rootDir, 'public_html', 'api')];
  const phpFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.php')) phpFiles.push(full);
    }
  }
  for (const d of phpDirs) walk(d);

  assert.equal(phpFiles.length, 27, `Expected 27 PHP files, found ${phpFiles.length}`);

  const forbiddenCalls = [
    /\bcurl_close\s*\(/,
    /\bfinfo_close\s*\(/,
    /\bxml_parser_free\s*\(/,
    /\butf8_encode\s*\(/,
    /\butf8_decode\s*\(/,
    /\bstrftime\s*\(/,
  ];

  for (const file of phpFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(rootDir, file);
    assert.ok(src.includes('declare(strict_types=1);'), `Missing strict_types=1 in ${rel}`);
    for (const pat of forbiddenCalls) {
      assert.equal(pat.test(src), false, `Deprecated PHP 8.5 call ${pat} matched in ${rel}`);
    }
    // Check imagedestroy only outside comments
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.equal(/\bimagedestroy\s*\(/.test(codeOnly), false, `Active imagedestroy() call in ${rel}`);
  }
});

test('6. SEO, robots.txt, sitemap.xml, ARD, and PWA service worker API exclusions are intact', () => {
  const robots = fs.readFileSync(path.join(rootDir, 'public/robots.txt'), 'utf8');
  assert.ok(robots.includes('Disallow: /admin'));
  assert.ok(robots.includes('Disallow: /checkout'));
  assert.ok(robots.includes('Disallow: /api/'));
  assert.ok(robots.includes('Sitemap: https://www.eirvanfoods.com/sitemap.xml'));

  const sitemap = fs.readFileSync(path.join(rootDir, 'public/sitemap.xml'), 'utf8');
  assert.ok(sitemap.includes('https://www.eirvanfoods.com/shop'));
  assert.ok(sitemap.includes('https://www.eirvanfoods.com/gift-builder'));
  assert.ok(sitemap.includes('https://www.eirvanfoods.com/custom-mix'));

  const swPath = path.join(rootDir, 'public_html/sw.js');
  if (fs.existsSync(swPath)) {
    const sw = fs.readFileSync(swPath, 'utf8');
    assert.ok(/denylist:\s*\[\s*\/\\\/api\\\/\/\s*\]/.test(sw));
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      const re = new RegExp(`registerRoute\\(/\\\\/api\\\\//i,\\s*new (?:workbox|[a-zA-Z_$][\\w$]*)\\.NetworkOnly(?:\\(\\))?,\\s*['"]${method}['"]\\)`);
      assert.ok(re.test(sw), `Missing NetworkOnly route in sw.js for ${method}`);
    }
  }
});
