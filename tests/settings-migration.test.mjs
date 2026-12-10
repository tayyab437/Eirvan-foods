import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const { registerPreviewApiRoutes } = await import('../previewApi.ts');

function encodeVal(val) {
  if (val === null) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((v) => encodeVal(v)) } };
  }
  if (typeof val === 'object') {
    return { mapValue: { fields: encodeFields(val) } };
  }
  return { stringValue: String(val) };
}

function encodeFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = encodeVal(v);
  }
  return fields;
}

function decodeVal(typed) {
  if ('nullValue' in typed) return null;
  if ('booleanValue' in typed) return Boolean(typed.booleanValue);
  if ('integerValue' in typed) return Number(typed.integerValue);
  if ('doubleValue' in typed) return Number(typed.doubleValue);
  if ('stringValue' in typed) return String(typed.stringValue);
  if ('timestampValue' in typed) return String(typed.timestampValue);
  if ('arrayValue' in typed) {
    return (typed.arrayValue?.values || []).map((v) => decodeVal(v));
  }
  if ('mapValue' in typed) {
    const out = {};
    for (const [k, v] of Object.entries(typed.mapValue?.fields || {})) {
      out[k] = decodeVal(v);
    }
    return out;
  }
  return null;
}

function decodeFields(fields = {}) {
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeVal(v);
  }
  return out;
}

function createInMemoryFirestoreHarness(initialCollections = {}) {
  const db = new Map();
  for (const [coll, docs] of Object.entries(initialCollections)) {
    const m = new Map();
    for (const [docId, val] of Object.entries(docs)) {
      m.set(docId, structuredClone(val));
    }
    db.set(coll, m);
  }

  let writeCalls = [];

  const mockFetch = async (url, init = {}) => {
    const method = (init.method || 'GET').toUpperCase();
    const parsed = new URL(url);
    const marker = '/documents/';
    const idx = parsed.pathname.indexOf(marker);
    assert.ok(idx !== -1, `Unexpected URL: ${url}`);
    const rel = parsed.pathname.slice(idx + marker.length);
    const parts = rel.split('/').map(decodeURIComponent);
    const [coll, docId] = parts;

    if (!db.has(coll)) db.set(coll, new Map());
    const collMap = db.get(coll);

    if (method === 'GET' && docId) {
      if (!collMap.has(docId)) {
        return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
      }
      return new Response(JSON.stringify({ fields: encodeFields(collMap.get(docId)) }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (method === 'PATCH' && docId) {
      const body = JSON.parse(init.body || '{}');
      const decoded = decodeFields(body.fields || {});
      writeCalls.push({ method, coll, docId });
      collMap.set(docId, structuredClone(decoded));
      return new Response(JSON.stringify({ fields: encodeFields(decoded) }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (method === 'DELETE' && docId) {
      writeCalls.push({ method, coll, docId });
      collMap.delete(docId);
      return new Response('{}', { status: 200 });
    }

    throw new Error(`Unsupported mock Firestore request: ${method} ${url}`);
  };

  return { db, mockFetch, getWriteCalls: () => writeCalls, clearWriteCalls: () => { writeCalls = []; } };
}

async function withTestServer(initialCollections, fn) {
  const harness = createInMemoryFirestoreHarness(initialCollections);
  const app = express();
  app.use(express.json());
  registerPreviewApiRoutes(app, {
    projectId: 'gen-lang-client-0351129330',
    databaseId: 'ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc',
    verifyAdminBearerToken: async (hdr) => {
      if (hdr === 'Bearer valid-admin-token') {
        return { uid: 'admin-uid-123', email: 'ac.repair.in.dubai3@gmail.com' };
      }
      const err = new Error('Unauthorized');
      err.statusCode = 401;
      throw err;
    },
    fetchImpl: harness.mockFetch,
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    await fn({ baseUrl, harness });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const PRODUCTION_LIKE_LEGACY_SETTINGS = {
  storeName: 'Eirvan Foods',
  tagline: 'Pure Pakistani Superfoods & Hand-Selected Mountain Harvests',
  contactPhone: '+92 42 35789120',
  whatsappNumber: '+92 300 8472911',
  contactEmail: 'salam@zauqesehat.pk',
  freeShippingThreshold: 3500,
  standardShippingRate: 250,
  codEnabled: true,
  announcementBarMessage: '🚚 Nationwide Delivery Across Pakistan • FREE Shipping on Orders Over Rs. 3,500 • Fresh 2026 Winter Harvest',
  announcementActive: true,
  bankDetails: {
    bankName: 'Meezan Bank Limited (Islamic Banking)',
    accountTitle: 'Zauq-e-Sehat Organics Pvt Ltd',
    accountNumber: '02310104829101',
    iban: 'PK45MEZN0002310104829101',
    raastId: '03008472911',
  },
};

test('1 & 3-9. Split migration strips Raast ID, standardizes public contact & bank title, preserves account/IBAN/settings/main, archives privately, and is idempotent', async () => {
  const dirtyLegacy = {
    ...PRODUCTION_LIKE_LEGACY_SETTINGS,
    pfaId: 'PFA-LHR-88219',
    internalNotificationEmail: 'ops-alert@eirvanfoods.com',
    internalOpsPhone: '+92 300 1112233',
    financeSettlementNotes: 'Private settlement schedule note',
    lowStockAlertThreshold: 15,
    taxRegistrationNumber: 'NTN-9988776-1',
    maintenanceMode: false,
    credentials: 'MUST_NEVER_BE_PUBLIC',
  };

  await withTestServer(
    {
      settings: { main: dirtyLegacy },
    },
    async ({ baseUrl, harness }) => {
      // Dry-run first: performs zero Firestore writes
      const dryResp = await fetch(`${baseUrl}/api/settings/migrate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-admin-token',
        },
        body: JSON.stringify({ dryRun: true }),
      });
      assert.equal(dryResp.status, 200);
      const dryBody = await dryResp.json();
      assert.equal(dryBody.dryRun, true);
      assert.equal(harness.getWriteCalls().length, 0);

      // Execute migration
      const execResp = await fetch(`${baseUrl}/api/settings/migrate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-admin-token',
        },
        body: JSON.stringify({ dryRun: false, confirm: true }),
      });
      assert.equal(execResp.status, 200);
      const execBody = await execResp.json();
      assert.equal(execBody.success, true);
      assert.equal(execBody.legacyDocumentPreserved, true);
      assert.ok(execBody.legacyPreservedKeysCopied.includes('bankDetailsExtra.raastId'));
      assert.ok(execBody.legacyPreservedKeysCopied.includes('pfaId'));
      assert.ok(execBody.legacyPreservedKeysCopied.includes('credentials'));

      // Check public_settings/main contents
      const publicDoc = harness.db.get('public_settings').get('main');
      assert.ok(publicDoc, 'public_settings/main must be created');
      assert.equal(publicDoc.storeName, 'Eirvan Foods');
      assert.equal(publicDoc.contactPhone, '+92 317 6369458');
      assert.equal(publicDoc.whatsappNumber, '+92 317 6369458');
      assert.equal(publicDoc.contactEmail, 'eirvanfoods@gmail.com');
      assert.equal(publicDoc.bankDetails.bankName, 'Meezan Bank');
      assert.equal(publicDoc.bankDetails.accountTitle, 'Eirvan Foods');
      assert.equal(publicDoc.bankDetails.accountNumber, '02310104829101');
      assert.equal(publicDoc.bankDetails.iban, 'PK45MEZN0002310104829101');

      // Ensure Raast ID, PFA ID, and private/finance/credential fields NEVER enter public_settings/main
      assert.equal('raastId' in publicDoc.bankDetails, false);
      for (const secretKey of [
        'pfaId',
        'internalNotificationEmail',
        'internalOpsPhone',
        'financeSettlementNotes',
        'lowStockAlertThreshold',
        'taxRegistrationNumber',
        'maintenanceMode',
        'credentials',
      ]) {
        assert.equal(secretKey in publicDoc, false, `Private key ${secretKey} leaked into public_settings/main`);
      }

      // Check private_settings/main retained private & non-public legacy values + audit metadata
      const privateDoc = harness.db.get('private_settings').get('main');
      assert.ok(privateDoc, 'private_settings/main must be created');
      assert.equal(privateDoc.internalNotificationEmail, 'ops-alert@eirvanfoods.com');
      assert.equal(privateDoc.taxRegistrationNumber, 'NTN-9988776-1');
      assert.equal(privateDoc.financeSettlementNotes, 'Private settlement schedule note');
      assert.equal(privateDoc.legacyPreservedFields?.bankDetailsExtra?.raastId, '03008472911');
      assert.equal(privateDoc.legacyPreservedFields?.pfaId, 'PFA-LHR-88219');
      assert.ok(privateDoc.migratedFromLegacyAt);
      assert.equal(privateDoc.updatedByUid, 'admin-uid-123');

      // Legacy settings/main must remain completely unchanged
      assert.deepEqual(harness.db.get('settings').get('main'), dirtyLegacy);
      assert.equal(
        harness.getWriteCalls().some((w) => w.coll === 'settings'),
        false,
        'Migration must never write or delete settings/main'
      );

      // Re-run migration: strictly idempotent with zero writes
      harness.clearWriteCalls();
      const rerunResp = await fetch(`${baseUrl}/api/settings/migrate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-admin-token',
        },
        body: JSON.stringify({ dryRun: false, confirm: true }),
      });
      assert.equal(rerunResp.status, 200);
      const rerunBody = await rerunResp.json();
      assert.deepEqual(rerunBody.publicKeysCopied, []);
      assert.deepEqual(rerunBody.privateKeysCopied, []);
      assert.deepEqual(rerunBody.legacyPreservedKeysCopied, []);
      assert.equal(harness.getWriteCalls().length, 0);
    }
  );
});

test('2. GET /api/settings never returns raastId from legacy or previously migrated documents, and PUT rejects raastId', async () => {
  // Case A: Only legacy settings/main exists with raastId & retired contact details
  await withTestServer(
    { settings: { main: PRODUCTION_LIKE_LEGACY_SETTINGS } },
    async ({ baseUrl }) => {
      const resp = await fetch(`${baseUrl}/api/settings`);
      assert.equal(resp.status, 200);
      const body = await resp.json();
      assert.equal('raastId' in body.settings.bankDetails, false);
      assert.equal(body.settings.contactPhone, '+92 317 6369458');
      assert.equal(body.settings.whatsappNumber, '+92 317 6369458');
      assert.equal(body.settings.contactEmail, 'eirvanfoods@gmail.com');
      assert.equal(body.settings.bankDetails.bankName, 'Meezan Bank');
      assert.equal(body.settings.bankDetails.accountTitle, 'Eirvan Foods');
      assert.equal(body.settings.bankDetails.accountNumber, '02310104829101');
      assert.equal(body.settings.bankDetails.iban, 'PK45MEZN0002310104829101');

      // PUT /api/settings attempting to inject raastId is rejected cleanly with 422
      const putResp = await fetch(`${baseUrl}/api/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-admin-token',
        },
        body: JSON.stringify({
          bankDetails: {
            bankName: 'Meezan Bank',
            accountTitle: 'Eirvan Foods',
            accountNumber: '02310104829101',
            iban: 'PK45MEZN0002310104829101',
            raastId: '03008472911',
          },
        }),
      });
      assert.equal(putResp.status, 422);
    }
  );

  // Case B: Previously migrated public_settings/main accidentally had raastId
  await withTestServer(
    {
      public_settings: {
        main: {
          ...PRODUCTION_LIKE_LEGACY_SETTINGS,
          bankDetails: {
            bankName: 'Meezan Bank',
            accountTitle: 'Eirvan Foods',
            accountNumber: '02310104829101',
            iban: 'PK45MEZN0002310104829101',
            raastId: '03008472911',
          },
        },
      },
    },
    async ({ baseUrl }) => {
      const resp = await fetch(`${baseUrl}/api/settings`);
      assert.equal(resp.status, 200);
      const body = await resp.json();
      assert.equal('raastId' in body.settings.bankDetails, false);
    }
  );
});

test('8. Migration preserves existing target fields in public_settings/main and private_settings/main without overwriting', async () => {
  const existingPublic = {
    storeName: 'Eirvan Foods Custom Target',
    contactPhone: '+92 321 5550001',
    bankDetails: {
      bankName: 'Meezan Bank',
      accountTitle: 'Eirvan Foods',
      accountNumber: '02310104829101',
      iban: 'PK45MEZN0002310104829101',
    },
  };
  const existingPrivate = {
    internalNotificationEmail: 'existing-ops@eirvanfoods.com',
    lowStockAlertThreshold: 25,
    maintenanceMode: false,
    legacyPreservedFields: {},
  };

  await withTestServer(
    {
      settings: {
        main: {
          ...PRODUCTION_LIKE_LEGACY_SETTINGS,
          internalNotificationEmail: 'old-ops@zauqesehat.pk',
          financeSettlementNotes: 'Legacy settlement note',
        },
      },
      public_settings: { main: existingPublic },
      private_settings: { main: existingPrivate },
    },
    async ({ baseUrl, harness }) => {
      const resp = await fetch(`${baseUrl}/api/settings/migrate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-admin-token',
        },
        body: JSON.stringify({ dryRun: false, confirm: true }),
      });
      assert.equal(resp.status, 200);
      const body = await resp.json();

      // Existing public keys preserved; only missing keys copied
      assert.ok(body.publicKeysSkippedExisting.includes('storeName'));
      assert.ok(body.publicKeysSkippedExisting.includes('contactPhone'));
      assert.ok(body.publicKeysSkippedExisting.includes('bankDetails'));
      assert.ok(body.publicKeysCopied.includes('whatsappNumber'));
      assert.ok(body.publicKeysCopied.includes('contactEmail'));

      const finalPublic = harness.db.get('public_settings').get('main');
      assert.equal(finalPublic.storeName, 'Eirvan Foods Custom Target');
      assert.equal(finalPublic.contactPhone, '+92 321 5550001');
      assert.equal(finalPublic.whatsappNumber, '+92 317 6369458');
      assert.equal(finalPublic.contactEmail, 'eirvanfoods@gmail.com');

      const finalPrivate = harness.db.get('private_settings').get('main');
      assert.equal(finalPrivate.internalNotificationEmail, 'existing-ops@eirvanfoods.com');
      assert.equal(finalPrivate.financeSettlementNotes, 'Legacy settlement note');
      assert.equal(finalPrivate.legacyPreservedFields?.bankDetailsExtra?.raastId, '03008472911');
    }
  );
});

test('PHP SettingsController & DRAFT_firestore.rules enforce Raast ID exclusion and migration standardization parity', () => {
  const phpSettingsCtrl = fs.readFileSync(
    path.join(rootDir, 'backend/controllers/SettingsController.php'),
    'utf8'
  );
  assert.doesNotMatch(
    phpSettingsCtrl,
    /BANK_DETAIL_FIELDS\s*=\s*\[[^\]]*'raastId'/,
    'SettingsController::BANK_DETAIL_FIELDS must not include raastId'
  );
  assert.ok(phpSettingsCtrl.includes('standardizeMigratedPublicSettings'));
  assert.ok(phpSettingsCtrl.includes("AUTHORITATIVE_STORE_NAME = 'Eirvan Foods'"));
  assert.ok(phpSettingsCtrl.includes("AUTHORITATIVE_PHONE = '+92 317 6369458'"));
  assert.ok(phpSettingsCtrl.includes("AUTHORITATIVE_EMAIL = 'eirvanfoods@gmail.com'"));
  assert.ok(phpSettingsCtrl.includes("AUTHORITATIVE_BANK_NAME = 'Meezan Bank'"));
  assert.ok(phpSettingsCtrl.includes("AUTHORITATIVE_ACCOUNT_TITLE = 'Eirvan Foods'"));
  assert.ok(phpSettingsCtrl.includes('$this->filterPublicSettings($doc, true)'));
  assert.ok(phpSettingsCtrl.includes('$existingPublicHadStaleBankExtra'));

  const draftRules = fs.readFileSync(path.join(rootDir, 'DRAFT_firestore.rules'), 'utf8');
  assert.ok(
    draftRules.includes("bd.keys().hasOnly(['bankName', 'accountTitle', 'accountNumber', 'iban'])")
  );
  assert.ok(draftRules.includes("!('raastId' in bd)"));
});
