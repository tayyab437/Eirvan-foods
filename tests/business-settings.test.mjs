import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const { INITIAL_SETTINGS, INITIAL_PRIVATE_SETTINGS } = await import('../src/data/mockData.ts');
const { sanitizePublicStoreSettings } = await import('../src/utils/storeSettings.ts');

test('1. INITIAL_SETTINGS reflects confirmed Eirvan Foods business & Meezan Bank defaults without Raast ID', () => {
  assert.equal(INITIAL_SETTINGS.storeName, 'Eirvan Foods');
  assert.equal(INITIAL_SETTINGS.bankDetails.bankName, 'Meezan Bank');
  assert.equal(INITIAL_SETTINGS.bankDetails.accountTitle, 'Eirvan Foods');
  assert.equal('raastId' in INITIAL_SETTINGS.bankDetails, false);

  // Approved details preserved verbatim
  assert.equal(INITIAL_SETTINGS.bankDetails.accountNumber, '02310104829101');
  assert.equal(INITIAL_SETTINGS.bankDetails.iban, 'PK45MEZN0002310104829101');
  assert.equal(INITIAL_SETTINGS.contactPhone, '+92 317 6369458');
  assert.equal(INITIAL_SETTINGS.whatsappNumber, '+92 317 6369458');
  assert.equal(INITIAL_SETTINGS.contactEmail, 'eirvanfoods@gmail.com');
  assert.equal(INITIAL_SETTINGS.codEnabled, true);
});

test('2. sanitizePublicStoreSettings removes Raast ID, scrubs retired brand/bank titles, and drops private/unknown fields', () => {
  const dirtyPayload = {
    ...INITIAL_SETTINGS,
    storeName: 'Zauq-e-Sehat Organics',
    bankDetails: {
      bankName: 'Meezan Bank Limited (Islamic Banking)',
      accountTitle: 'Zauq-e-Sehat Organics Pvt Ltd',
      accountNumber: '02310104829101',
      iban: 'PK45MEZN0002310104829101',
      raastId: '03008472911',
    },
    ...INITIAL_PRIVATE_SETTINGS,
    pfaId: 'PFA-LHR-9988',
    internalNotificationEmail: 'secret@example.com',
    taxRegistrationNumber: 'NTN-SECRET-999',
    serviceAccountKey: 'SHOULD_NOT_PASS',
  };

  const clean = sanitizePublicStoreSettings(dirtyPayload, INITIAL_SETTINGS);
  assert.equal(clean.storeName, 'Eirvan Foods');
  assert.equal('raastId' in clean.bankDetails, false);
  assert.equal(clean.bankDetails.bankName, 'Meezan Bank');
  assert.equal(clean.bankDetails.accountTitle, 'Eirvan Foods');
  assert.equal(clean.bankDetails.accountNumber, '02310104829101');
  assert.equal(clean.bankDetails.iban, 'PK45MEZN0002310104829101');
  assert.equal('pfaId' in clean, false);
  assert.equal('internalNotificationEmail' in clean, false);
  assert.equal('taxRegistrationNumber' in clean, false);
  assert.equal('serviceAccountKey' in clean, false);
});

test('3. Customer-facing UI and SEO files contain zero PFA ID, zero Raast ID, and confirmed address/URL', () => {
  const customerFiles = [
    'src/components/Footer.tsx',
    'src/components/CheckoutView.tsx',
    'src/components/OrderTrackingView.tsx',
    'src/components/ui/PolicyModal.tsx',
    'src/components/admin/AdminSettingsTab.tsx',
    'src/App.tsx',
    'src/components/RouteSeoManager.tsx',
    'index.html',
    'public/llms.txt',
    'public/llms-full.txt',
  ];

  for (const rel of customerFiles) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.equal(/\bPFA\b|Punjab Food Authority|PFA-LHR/i.test(content), false, `Found PFA mention in ${rel}`);
    assert.equal(/Raast ID|Raast Instant ID|raastId/i.test(content), false, `Found Raast ID mention in ${rel}`);
    assert.equal(/Eirvan Foods \(Pvt\) Ltd/i.test(content), false, `Found legacy Pvt Ltd title in ${rel}`);
    assert.equal(/Gulberg III|Boutique Experience Center/i.test(content), false, `Found old address in ${rel}`);
  }

  for (const rel of ['src/components/Footer.tsx', 'src/components/OrderTrackingView.tsx']) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(src.includes('contact.address'), `Expected ${rel} to render centralized contact.address`);
  }

  for (const rel of ['src/utils/storeSettings.ts', 'index.html', 'public/llms.txt', 'public/llms-full.txt']) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(content.includes('Sahowari, Mughalpura'), `Expected Sahowari, Mughalpura address in ${rel}`);
    assert.ok(content.includes('Lahore'), `Expected Lahore address in ${rel}`);
  }

  for (const rel of ['index.html', 'src/components/RouteSeoManager.tsx', 'public/robots.txt', 'public/sitemap.xml', 'public/llms.txt', 'public/llms-full.txt']) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(content.includes('https://www.eirvanfoods.com'), `Expected canonical URL in ${rel}`);
  }
});

test('4. Checkout preserves COD, BankTransfer, and Instant Mobile IBAN payment methods without Raast ID', () => {
  const checkoutSrc = fs.readFileSync(path.join(rootDir, 'src/components/CheckoutView.tsx'), 'utf8');
  assert.ok(checkoutSrc.includes("paymentMethod === 'COD'"));
  assert.ok(checkoutSrc.includes("paymentMethod === 'BankTransfer'"));
  assert.ok(checkoutSrc.includes("paymentMethod === 'Raast'"));
  assert.ok(checkoutSrc.includes('settings.bankDetails.bankName'));
  assert.ok(checkoutSrc.includes('settings.bankDetails.accountTitle'));
  assert.ok(checkoutSrc.includes('settings.bankDetails.accountNumber'));
  assert.ok(checkoutSrc.includes('settings.bankDetails.iban'));
});

test('5. Firebase project and database identifiers remain preserved', () => {
  const appletConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase-applet-config.json'), 'utf8'));
  assert.equal(appletConfig.projectId, 'gen-lang-client-0351129330');
  assert.equal(appletConfig.firestoreDatabaseId, 'ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc');

  const phpAppConfig = fs.readFileSync(path.join(rootDir, 'backend/config/app.php'), 'utf8');
  assert.ok(phpAppConfig.includes('gen-lang-client-0351129330'));
  assert.ok(phpAppConfig.includes('ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc'));
});

test('6. Preview API /api/settings omits raastId & private settings, and /api/settings/private enforces 401', async () => {
  process.env.EIRVAN_TEST_NO_LISTEN = '1';
  const http = await import('node:http');
  const { app } = await import('../server.ts');

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
    const healthJson = await healthRes.json();
    assert.equal(healthRes.status, 200);
    assert.equal(healthJson.success, true);

    const settingsRes = await fetch(`http://127.0.0.1:${port}/api/settings`);
    const settingsJson = await settingsRes.json();
    assert.equal(settingsRes.status, 200);
    assert.equal(settingsJson.success, true);
    assert.equal(settingsJson.settings?.contactPhone, '+92 317 6369458');
    assert.equal(settingsJson.settings?.whatsappNumber, '+92 317 6369458');
    assert.equal(settingsJson.settings?.contactEmail, 'eirvanfoods@gmail.com');
    if (settingsJson.settings?.bankDetails) {
      assert.equal('raastId' in settingsJson.settings.bankDetails, false);
    }
    assert.equal('internalNotificationEmail' in (settingsJson.settings || {}), false);
    assert.equal('taxRegistrationNumber' in (settingsJson.settings || {}), false);

    const unauthPrivRes = await fetch(`http://127.0.0.1:${port}/api/settings/private`);
    assert.equal(unauthPrivRes.status, 401);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('7. Authoritative contact helpers normalize variants and produce working tel/WhatsApp/mailto links', async () => {
  const {
    AUTHORITATIVE_CONTACT,
    formatContactPhone,
    normalizeContactEmail,
    toTelHref,
    toWhatsAppHref,
    toMailtoHref,
    getStoreContactInfo,
  } = await import('../src/utils/storeSettings.ts');

  assert.equal(AUTHORITATIVE_CONTACT.phone, '+92 317 6369458');
  assert.equal(AUTHORITATIVE_CONTACT.whatsapp, '+92 317 6369458');
  assert.equal(AUTHORITATIVE_CONTACT.email, 'eirvanfoods@gmail.com');
  assert.equal(AUTHORITATIVE_CONTACT.telHref, 'tel:+923176369458');
  assert.equal(AUTHORITATIVE_CONTACT.whatsappHref, 'https://wa.me/923176369458');
  assert.equal(AUTHORITATIVE_CONTACT.emailHref, 'mailto:eirvanfoods@gmail.com');

  for (const variant of [
    '+92-317-6369458',
    '0317 6369458',
    '03176369458',
    '00923176369458',
    '923176369458',
    '+92 42 35789120',
    '+92 300 8472911',
    '',
    null,
    undefined,
  ]) {
    assert.equal(formatContactPhone(variant), '+92 317 6369458');
    assert.equal(toTelHref(variant), 'tel:+923176369458');
    assert.equal(toWhatsAppHref(variant), 'https://wa.me/923176369458');
  }

  // Non-legacy custom admin numbers are formatted cleanly without being overwritten
  assert.equal(formatContactPhone('0321-5551234'), '+92 321 5551234');
  assert.equal(toTelHref('0321-5551234'), 'tel:+923215551234');
  assert.equal(toWhatsAppHref('0321-5551234'), 'https://wa.me/923215551234');

  assert.equal(
    toWhatsAppHref('0317 6369458', 'Hello Eirvan'),
    'https://wa.me/923176369458?text=Hello%20Eirvan'
  );

  for (const emailVariant of ['', '   ', 'invalid-email', 'salam@zauqesehat.pk', null, undefined]) {
    assert.equal(normalizeContactEmail(emailVariant), 'eirvanfoods@gmail.com');
    assert.equal(toMailtoHref(emailVariant), 'mailto:eirvanfoods@gmail.com');
  }

  const fallbackResolved = getStoreContactInfo({
    contactPhone: '',
    whatsappNumber: '0317-6369458',
    contactEmail: 'not-valid',
  });
  assert.equal(fallbackResolved.phone, '+92 317 6369458');
  assert.equal(fallbackResolved.whatsapp, '+92 317 6369458');
  assert.equal(fallbackResolved.email, 'eirvanfoods@gmail.com');
  assert.equal(fallbackResolved.telHref, 'tel:+923176369458');
  assert.equal(fallbackResolved.whatsappHref, 'https://wa.me/923176369458');
  assert.equal(fallbackResolved.emailHref, 'mailto:eirvanfoods@gmail.com');

  const dirtySanitized = sanitizePublicStoreSettings(
    { contactPhone: '', whatsappNumber: '0317 6369458', contactEmail: '' },
    INITIAL_SETTINGS
  );
  assert.equal(dirtySanitized.contactPhone, '+92 317 6369458');
  assert.equal(dirtySanitized.whatsappNumber, '+92 317 6369458');
  assert.equal(dirtySanitized.contactEmail, 'eirvanfoods@gmail.com');
});

test('8. Storefront components & guides use centralized contact helper with no legacy/dashed numbers or un-normalized links', () => {
  const componentFiles = [
    'src/components/Navbar.tsx',
    'src/components/Footer.tsx',
    'src/components/WholesaleForm.tsx',
    'src/components/WhatsAppButton.tsx',
    'src/components/CheckoutView.tsx',
    'src/components/OrderTrackingView.tsx',
    'src/components/ProductPageView.tsx',
    'src/components/ui/PolicyModal.tsx',
    'src/App.tsx',
  ];

  for (const rel of componentFiles) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(content.includes('getStoreContactInfo'), `Expected getStoreContactInfo in ${rel}`);
    assert.equal(/\+92-317-6369458/.test(content), false, `Found dashed phone in ${rel}`);
    assert.equal(/https:\/\/wa\.me\/\$\{/.test(content), false, `Found raw template wa.me in ${rel}`);
    assert.equal(/tel:\$\{/.test(content), false, `Found raw template tel: in ${rel}`);
    assert.equal(/mailto:\$\{/.test(content), false, `Found raw template mailto: in ${rel}`);
  }

  // Ensure desktop and mobile navigation expose all 3 functional contact links
  const navbarSrc = fs.readFileSync(path.join(rootDir, 'src/components/Navbar.tsx'), 'utf8');
  assert.ok(navbarSrc.includes('href={contact.telHref}'));
  assert.ok(navbarSrc.includes('href={contact.whatsappHref}'));
  assert.ok(navbarSrc.includes('href={contact.emailHref}'));
  assert.ok(navbarSrc.includes('Direct Concierge'));

  // Ensure WholesaleForm removed hardcoded phone link and exposes all 3 channels
  const wholesaleSrc = fs.readFileSync(path.join(rootDir, 'src/components/WholesaleForm.tsx'), 'utf8');
  assert.equal(wholesaleSrc.includes('href="tel:'), false);
  assert.ok(wholesaleSrc.includes('href={contact.telHref}'));
  assert.ok(wholesaleSrc.includes('href={contact.whatsappHref}'));
  assert.ok(wholesaleSrc.includes('href={contact.emailHref}'));

  // Ensure AdminSettingsTab aligns placeholders with authoritative defaults
  const adminSettingsSrc = fs.readFileSync(path.join(rootDir, 'src/components/admin/AdminSettingsTab.tsx'), 'utf8');
  assert.ok(adminSettingsSrc.includes('AUTHORITATIVE_CONTACT'));
});

test('9. index.html structured data and LLM guides expose standardized Phone, WhatsApp, Email, and functional links', () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.equal(/\+92-317-6369458/.test(indexHtml), false, 'Found dashed phone in index.html');
  assert.ok(indexHtml.includes('href="tel:+923176369458"'));
  assert.ok(indexHtml.includes('href="https://wa.me/923176369458"'));
  assert.ok(indexHtml.includes('href="mailto:eirvanfoods@gmail.com"'));

  const jsonLdMatches = [...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.ok(jsonLdMatches.length >= 1, 'Expected structured JSON-LD script in index.html');
  const parsedSchemas = jsonLdMatches.flatMap((m) => {
    const parsed = JSON.parse(m[1]);
    return Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed];
  });

  const orgSchema = parsedSchemas.find((s) => s['@type'] === 'Organization');
  assert.ok(orgSchema, 'Expected Organization JSON-LD');
  assert.equal(orgSchema.telephone, '+92 317 6369458');
  assert.equal(orgSchema.email, 'eirvanfoods@gmail.com');
  assert.equal(orgSchema.contactPoint?.telephone, '+92 317 6369458');
  assert.equal(orgSchema.contactPoint?.email, 'eirvanfoods@gmail.com');

  const localBusinessSchema = parsedSchemas.find((s) => s['@type'] === 'LocalBusiness');
  assert.ok(localBusinessSchema, 'Expected LocalBusiness JSON-LD');
  assert.equal(localBusinessSchema.telephone, '+92 317 6369458');
  assert.equal(localBusinessSchema.email, 'eirvanfoods@gmail.com');

  for (const rel of ['public/llms.txt', 'public/llms-full.txt']) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(content.includes('+92 317 6369458'), `Expected formatted phone in ${rel}`);
    assert.ok(content.includes('https://wa.me/923176369458'), `Expected WhatsApp link in ${rel}`);
    assert.ok(content.includes('eirvanfoods@gmail.com'), `Expected email in ${rel}`);
    assert.equal(/\+92-317-6369458/.test(content), false, `Found dashed phone in ${rel}`);
  }

  const ardJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'public/.well-known/ard.json'), 'utf8'));
  assert.equal(ardJson.contact_email, 'eirvanfoods@gmail.com');
});
