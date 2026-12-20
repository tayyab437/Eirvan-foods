import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const { registerPreviewApiRoutes } = await import('../previewApi.ts');
const {
  INITIAL_CATEGORIES,
  INITIAL_SHAHI_MIX_BOXES,
  INITIAL_SHAHI_MIX_INGREDIENTS,
  INITIAL_PRODUCTS,
} = await import('../src/data/mockData.ts');
const {
  parseCatalogBackfillResponse,
  classifyBackfillPresentation,
} = await import('../src/utils/catalogBackfill.ts');
const { AdminDiagnosticsTab } = await import('../src/components/admin/AdminDiagnosticsTab.tsx');

const TARGET_COLLECTIONS = new Set([
  'categories',
  'shahi_boxes',
  'shahi_ingredients',
  'products',
]);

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

function createBackfillFirestoreHarness({
  initialCollections = {},
  onCreateOverride = null,
} = {}) {
  const db = new Map();
  for (const [coll, docs] of Object.entries(initialCollections)) {
    const collMap = new Map();
    for (const [docId, docVal] of Object.entries(docs)) {
      collMap.set(docId, structuredClone(docVal));
    }
    db.set(coll, collMap);
  }

  const operations = [];

  const mockFetch = async (url, init = {}) => {
    const method = (init.method || 'GET').toUpperCase();
    const parsed = new URL(url);
    const marker = '/documents/';
    const idx = parsed.pathname.indexOf(marker);
    assert.ok(idx !== -1, `Unexpected Firestore URL: ${url}`);
    const rel = parsed.pathname.slice(idx + marker.length);
    const parts = rel.split('/').map(decodeURIComponent);
    const coll = parts[0];
    const docIdParam = parsed.searchParams.get('documentId');
    const docId = parts[1] || docIdParam;

    if (!db.has(coll)) db.set(coll, new Map());
    const collMap = db.get(coll);

    if (method === 'POST' && docIdParam) {
      operations.push({ method, coll, docId: docIdParam });
      if (onCreateOverride) {
        const overrideResult = await onCreateOverride({ coll, docId: docIdParam, url, init });
        if (overrideResult) {
          return overrideResult;
        }
      }

      if (collMap.has(docIdParam)) {
        return new Response(
          JSON.stringify({ error: { code: 409, status: 'ALREADY_EXISTS', message: 'Document already exists' } }),
          { status: 409, headers: { 'content-type': 'application/json' } }
        );
      }

      const body = JSON.parse(init.body || '{}');
      const decoded = decodeFields(body.fields || {});
      collMap.set(docIdParam, structuredClone(decoded));
      return new Response(JSON.stringify({ fields: encodeFields(decoded) }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (method === 'GET' && docId) {
      operations.push({ method, coll, docId });
      if (!collMap.has(docId)) {
        return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
      }
      return new Response(JSON.stringify({ fields: encodeFields(collMap.get(docId)) }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (method === 'PATCH' || method === 'DELETE' || method === 'PUT') {
      operations.push({ method, coll, docId });
      throw new Error(`Forbidden overwrite/delete method during backfill: ${method} ${coll}/${docId}`);
    }

    throw new Error(`Unexpected Firestore request in backfill harness: ${method} ${url}`);
  };

  return { db, operations, mockFetch };
}

async function withServer(harness, verifyAdminFn, fn) {
  const app = express();
  app.use(express.json({ limit: '512kb' }));
  registerPreviewApiRoutes(app, {
    projectId: 'gen-lang-client-0351129330',
    databaseId: 'ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc',
    verifyAdminBearerToken:
      verifyAdminFn ??
      (async (authHeader) => {
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          const err = new Error('Authentication required.');
          err.statusCode = 401;
          throw err;
        }
        const token = authHeader.slice(7);
        if (token === 'non-admin-token') {
          const err = new Error('Administrator authorization required.');
          err.statusCode = 403;
          throw err;
        }
        return { uid: 'admin-uid-1', email: 'admin@eirvanfoods.com' };
      }),
    fetchImpl: harness.mockFetch,
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function buildLiveLikeInitialCollections() {
  const existingIngredients = {};
  for (const ingId of ['ing-mamra', 'ing-chilgoza', 'ing-walnut']) {
    const found = INITIAL_SHAHI_MIX_INGREDIENTS.find((item) => item.id === ingId);
    assert.ok(found, `Expected seed ingredient ${ingId}`);
    existingIngredients[ingId] = { ...structuredClone(found), liveMarker: `preserved-${ingId}` };
  }

  const existingProducts = {};
  for (const prod of INITIAL_PRODUCTS) {
    existingProducts[prod.id] = {
      ...structuredClone(prod),
      imageUrl: `https://www.eirvanfoods.com/custom-live/${prod.id}.jpg`,
      origin:
        prod.id === 'prod-8'
          ? 'Sterilized and Lab Tested in Punjab Food Authority standards'
          : prod.origin,
      liveMarker: `preserved-${prod.id}`,
    };
  }

  return {
    categories: {},
    shahi_boxes: {},
    shahi_ingredients: existingIngredients,
    products: existingProducts,
    public_settings: { main: { storeName: 'Eirvan Foods', codEnabled: true } },
    private_settings: { main: { maintenanceMode: false } },
    settings: { main: { storeName: 'Legacy Protected' } },
  };
}

function fullCatalogPayload() {
  return {
    categories: INITIAL_CATEGORIES,
    shahiBoxes: INITIAL_SHAHI_MIX_BOXES,
    shahiIngredients: INITIAL_SHAHI_MIX_INGREDIENTS,
    products: INITIAL_PRODUCTS,
  };
}

function assertBackfillReportInvariants(body, httpStatus) {
  assert.equal(Array.isArray(body.created), true, 'created must be an array');
  assert.equal(Array.isArray(body.skipped), true, 'skipped must be an array');
  assert.equal(Array.isArray(body.failed), true, 'failed must be an array');
  assert.equal(Array.isArray(body.createdIds), true, 'createdIds must be an array');
  assert.equal(Array.isArray(body.skippedIds), true, 'skippedIds must be an array');
  assert.equal(Array.isArray(body.failedIds), true, 'failedIds must be an array');

  assert.equal(body.totalCreated, body.created.length, 'totalCreated must equal created.length');
  assert.equal(body.totalCreated, body.createdIds.length, 'totalCreated must equal createdIds.length');
  assert.equal(body.totalSkipped, body.skipped.length, 'totalSkipped must equal skipped.length');
  assert.equal(body.totalSkipped, body.skippedIds.length, 'totalSkipped must equal skippedIds.length');
  assert.equal(body.totalFailed, body.failed.length, 'totalFailed must equal failed.length');
  assert.equal(body.totalFailed, body.failedIds.length, 'totalFailed must equal failedIds.length');
  assert.equal(
    body.totalAttempted,
    body.totalCreated + body.totalSkipped + body.totalFailed,
    'totalAttempted must equal totalCreated + totalSkipped + totalFailed'
  );
  assert.equal(
    body.createdMissingDocs,
    body.totalCreated,
    'createdMissingDocs must equal totalCreated'
  );

  body.created.forEach((entry, idx) => {
    assert.equal(TARGET_COLLECTIONS.has(entry.collection), true, `Invalid created collection: ${entry.collection}`);
    assert.equal(entry.id, body.createdIds[idx], `created[${idx}].id mismatch with createdIds[${idx}]`);
  });

  body.skipped.forEach((entry, idx) => {
    assert.equal(TARGET_COLLECTIONS.has(entry.collection), true, `Invalid skipped collection: ${entry.collection}`);
    assert.equal(entry.reason, 'ALREADY_EXISTS', `skipped[${idx}] reason must be ALREADY_EXISTS`);
    assert.equal(entry.id, body.skippedIds[idx], `skipped[${idx}].id mismatch with skippedIds[${idx}]`);
  });

  body.failed.forEach((entry, idx) => {
    assert.equal(TARGET_COLLECTIONS.has(entry.collection), true, `Invalid failed collection: ${entry.collection}`);
    assert.equal(typeof entry.error, 'string', `failed[${idx}].error must be string`);
    assert.equal(entry.id, body.failedIds[idx], `failed[${idx}].id mismatch with failedIds[${idx}]`);
  });

  const parsed = parseCatalogBackfillResponse(body, httpStatus);
  assert.equal(parsed.totalAttempted, body.totalAttempted);
  assert.equal(parsed.totalCreated, body.totalCreated);
  assert.equal(parsed.totalSkipped, body.totalSkipped);
  assert.equal(parsed.totalFailed, body.totalFailed);
}

test('1. Backfill all 11 missing catalog docs creates every missing doc and returns HTTP 200', async () => {
  const harness = createBackfillFirestoreHarness({
    initialCollections: { categories: {}, shahi_boxes: {}, shahi_ingredients: {} },
  });

  const missingPayload = {
    categories: INITIAL_CATEGORIES,
    shahiBoxes: INITIAL_SHAHI_MIX_BOXES,
    shahiIngredients: INITIAL_SHAHI_MIX_INGREDIENTS.filter((i) =>
      ['ing-cashew', 'ing-ajwa', 'ing-pistachio'].includes(i.id)
    ),
    products: [],
  };

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify(missingPayload),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assertBackfillReportInvariants(body, res.status);
    assert.equal(body.success, true);
    assert.equal(body.totalAttempted, 11);
    assert.equal(body.totalCreated, 11);
    assert.equal(body.totalSkipped, 0);
    assert.equal(body.totalFailed, 0);
    assert.equal(body.errorSummary, null);
    assert.deepEqual(body.createdIds, [
      'mixed',
      'nuts',
      'powders',
      'dates-raisins',
      'gift-boxes',
      'box-olive-luxe',
      'box-pine',
      'box-velvet',
      'ing-cashew',
      'ing-ajwa',
      'ing-pistachio',
    ]);
    assert.deepEqual(body.skippedIds, []);
    assert.deepEqual(body.failedIds, []);
  });
});

test('2. Backfill when all 15 existing documents already exist returns HTTP 200 with 0 created and all skipped as ALREADY_EXISTS', async () => {
  const existingOnly = buildLiveLikeInitialCollections();
  const harness = createBackfillFirestoreHarness({ initialCollections: existingOnly });

  const existingSubsetPayload = {
    categories: [],
    shahiBoxes: [],
    shahiIngredients: INITIAL_SHAHI_MIX_INGREDIENTS.filter((i) =>
      ['ing-mamra', 'ing-chilgoza', 'ing-walnut'].includes(i.id)
    ),
    products: INITIAL_PRODUCTS,
  };

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify(existingSubsetPayload),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assertBackfillReportInvariants(body, res.status);
    assert.equal(body.success, true);
    assert.equal(body.totalAttempted, 15);
    assert.equal(body.totalCreated, 0);
    assert.equal(body.totalSkipped, 15);
    assert.equal(body.totalFailed, 0);
    assert.equal(body.skipped.every((item) => item.reason === 'ALREADY_EXISTS'), true);
    assert.equal(body.createdMissingDocs, 0);
  });
});

test('3. Mixed live state: creates 11 missing docs and skips 15 existing docs cleanly with HTTP 200 and full per-document arrays', async () => {
  const harness = createBackfillFirestoreHarness({
    initialCollections: buildLiveLikeInitialCollections(),
  });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify(fullCatalogPayload()),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assertBackfillReportInvariants(body, res.status);
    assert.equal(body.success, true);
    assert.equal(body.totalAttempted, 26);
    assert.equal(body.totalCreated, 11);
    assert.equal(body.totalSkipped, 15);
    assert.equal(body.totalFailed, 0);
    assert.equal(body.errorSummary, null);

    assert.deepEqual(body.created, [
      { collection: 'categories', id: 'mixed' },
      { collection: 'categories', id: 'nuts' },
      { collection: 'categories', id: 'powders' },
      { collection: 'categories', id: 'dates-raisins' },
      { collection: 'categories', id: 'gift-boxes' },
      { collection: 'shahi_boxes', id: 'box-olive-luxe' },
      { collection: 'shahi_boxes', id: 'box-pine' },
      { collection: 'shahi_boxes', id: 'box-velvet' },
      { collection: 'shahi_ingredients', id: 'ing-cashew' },
      { collection: 'shahi_ingredients', id: 'ing-ajwa' },
      { collection: 'shahi_ingredients', id: 'ing-pistachio' },
    ]);

    assert.deepEqual(body.skipped, [
      { collection: 'shahi_ingredients', id: 'ing-mamra', reason: 'ALREADY_EXISTS' },
      { collection: 'shahi_ingredients', id: 'ing-chilgoza', reason: 'ALREADY_EXISTS' },
      { collection: 'shahi_ingredients', id: 'ing-walnut', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-1', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-2', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-3', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-4', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-5', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-6', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-7', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-8', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-9', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-10', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-11', reason: 'ALREADY_EXISTS' },
      { collection: 'products', id: 'prod-12', reason: 'ALREADY_EXISTS' },
    ]);

    assert.deepEqual(body.failed, []);
    assert.equal(harness.db.get('categories').size, 5);
    assert.equal(harness.db.get('shahi_boxes').size, 3);
    assert.equal(harness.db.get('shahi_ingredients').size, 6);
    assert.equal(harness.db.get('products').size, 12);
  });
});

test('4. Network failure during Firestore create marks documents failed (HTTP 500), never ALREADY_EXISTS', async () => {
  const harness = createBackfillFirestoreHarness({
    onCreateOverride: async () => {
      throw new TypeError('fetch failed: network timeout connecting to firestore');
    },
  });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        categories: [INITIAL_CATEGORIES[0]],
        shahiBoxes: [INITIAL_SHAHI_MIX_BOXES[0]],
        shahiIngredients: [],
        products: [],
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 500);
    assertBackfillReportInvariants(body, res.status);
    assert.equal(body.success, false);
    assert.equal(body.totalCreated, 0);
    assert.equal(body.totalSkipped, 0);
    assert.equal(body.totalFailed, 2);
    assert.deepEqual(body.failedIds, ['mixed', 'box-olive-luxe']);
    assert.ok(body.failed.every((f) => /network/i.test(f.error)));
    assert.ok(typeof body.errorSummary === 'string' && body.errorSummary.length > 0);
  });
});

test('5. Firestore HTTP 401 and 403 responses are reported as failed authorization errors, never skipped', async () => {
  const harness = createBackfillFirestoreHarness({
    onCreateOverride: async ({ docId }) => {
      const status = docId === 'mixed' ? 401 : 403;
      return new Response(
        JSON.stringify({ error: { code: status, message: 'PERMISSION_DENIED' } }),
        { status, headers: { 'content-type': 'application/json' } }
      );
    },
  });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        categories: [INITIAL_CATEGORIES[0], INITIAL_CATEGORIES[1]],
        shahiBoxes: [],
        shahiIngredients: [],
        products: [],
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 500);
    assertBackfillReportInvariants(body, res.status);
    assert.equal(body.success, false);
    assert.equal(body.totalSkipped, 0);
    assert.equal(body.totalFailed, 2);
    assert.equal(body.failed[0].status, 401);
    assert.match(body.failed[0].error, /authorization failure \(HTTP 401\)/i);
    assert.equal(body.failed[1].status, 403);
    assert.match(body.failed[1].error, /authorization failure \(HTTP 403\)/i);
  });
});

test('6. Firestore HTTP 422 and 500 errors during write classify records as failed with status, never ALREADY_EXISTS', async () => {
  const harness = createBackfillFirestoreHarness({
    onCreateOverride: async ({ docId }) => {
      const status = docId === 'mixed' ? 422 : 500;
      return new Response(JSON.stringify({ error: { code: status, message: 'Backend error' } }), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        categories: [INITIAL_CATEGORIES[0], INITIAL_CATEGORIES[1]],
        shahiBoxes: [],
        shahiIngredients: [],
        products: [],
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 500);
    assertBackfillReportInvariants(body, res.status);
    assert.equal(body.success, false);
    assert.equal(body.totalFailed, 2);
    assert.equal(body.totalSkipped, 0);
    assert.equal(body.failed[0].status, 422);
    assert.match(body.failed[0].error, /Firestore write failure \(HTTP 422\)/i);
    assert.equal(body.failed[1].status, 500);
    assert.match(body.failed[1].error, /Firestore write failure \(HTTP 500\)/i);
  });
});

test('7. Partial failure returns HTTP 207, success=false, and accurate created/skipped/failed breakdown', async () => {
  const harness = createBackfillFirestoreHarness({
    initialCollections: {
      products: { 'prod-1': INITIAL_PRODUCTS[0] },
    },
    onCreateOverride: async ({ docId }) => {
      if (docId === 'box-pine') {
        return new Response(JSON.stringify({ error: { message: 'Service unavailable' } }), {
          status: 503,
          headers: { 'content-type': 'application/json' },
        });
      }
      return null;
    },
  });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        categories: [INITIAL_CATEGORIES[0]], // created
        shahiBoxes: [INITIAL_SHAHI_MIX_BOXES[1]], // box-pine -> 503 failed
        shahiIngredients: [],
        products: [INITIAL_PRODUCTS[0]], // prod-1 -> 409 skipped
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 207);
    assertBackfillReportInvariants(body, res.status);
    assert.equal(body.success, false);
    assert.equal(body.totalAttempted, 3);
    assert.equal(body.totalCreated, 1);
    assert.equal(body.totalSkipped, 1);
    assert.equal(body.totalFailed, 1);
    assert.deepEqual(body.createdIds, ['mixed']);
    assert.deepEqual(body.skippedIds, ['prod-1']);
    assert.deepEqual(body.failedIds, ['box-pine']);
    assert.equal(body.failed[0].status, 503);
    assert.ok(typeof body.errorSummary === 'string' && body.errorSummary.includes('1 of 3'));
  });
});

test('8. Total failure across mixed collections returns HTTP 500, success=false, 0 created/skipped', async () => {
  const harness = createBackfillFirestoreHarness({
    onCreateOverride: async () => {
      throw new Error('Unhandled unexpected backend exception');
    },
  });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        categories: [INITIAL_CATEGORIES[0]],
        shahiBoxes: [INITIAL_SHAHI_MIX_BOXES[0]],
        shahiIngredients: [],
        products: [],
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 500);
    assertBackfillReportInvariants(body, res.status);
    assert.equal(body.success, false);
    assert.equal(body.totalCreated, 0);
    assert.equal(body.totalSkipped, 0);
    assert.equal(body.totalFailed, 2);
    assert.equal(body.createdMissingDocs, 0);
    assert.ok(body.errorSummary);
  });
});

test('9. Arbitrary credential/JWT/token exceptions never masquerade as ALREADY_EXISTS and never leak secrets', async () => {
  const SECRET_SENTINEL = 'SUPER_SECRET_PRIVATE_KEY_DO_NOT_LEAK_XYZ123';
  const harness = createBackfillFirestoreHarness({
    onCreateOverride: async () => {
      throw new Error(`JWT signing failed with private key ${SECRET_SENTINEL}`);
    },
  });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        categories: [INITIAL_CATEGORIES[0]],
        shahiBoxes: [],
        shahiIngredients: [],
        products: [],
      }),
    });
    const rawText = await res.text();
    const body = JSON.parse(rawText);

    assert.equal(res.status, 500);
    assertBackfillReportInvariants(body, res.status);
    assert.equal(body.success, false);
    assert.equal(body.totalSkipped, 0);
    assert.equal(body.totalFailed, 1);
    assert.equal(rawText.includes(SECRET_SENTINEL), false);
    assert.match(body.failed[0].error, /Backend Google authentication failure/i);
  });
});

test('10. Existing prod-1..prod-12 records, live URLs, and prod-8 original origin remain unchanged', async () => {
  const initial = buildLiveLikeInitialCollections();
  const snapshotProducts = structuredClone(initial.products);
  const harness = createBackfillFirestoreHarness({ initialCollections: initial });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify(fullCatalogPayload()),
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assertBackfillReportInvariants(body, res.status);

    const afterProducts = Object.fromEntries(harness.db.get('products').entries());
    assert.deepEqual(afterProducts, snapshotProducts);
    assert.equal(
      afterProducts['prod-8'].origin,
      'Sterilized and Lab Tested in Punjab Food Authority standards'
    );
    assert.equal(
      afterProducts['prod-8'].imageUrl,
      'https://www.eirvanfoods.com/custom-live/prod-8.jpg'
    );
  });
});

test('11. Existing ing-chilgoza, ing-mamra, and ing-walnut remain byte-for-byte unchanged', async () => {
  const initial = buildLiveLikeInitialCollections();
  const snapshotIngredients = structuredClone(initial.shahi_ingredients);
  const harness = createBackfillFirestoreHarness({ initialCollections: initial });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify(fullCatalogPayload()),
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assertBackfillReportInvariants(body, res.status);

    const ingredientsMap = harness.db.get('shahi_ingredients');
    for (const id of ['ing-mamra', 'ing-chilgoza', 'ing-walnut']) {
      assert.deepEqual(ingredientsMap.get(id), snapshotIngredients[id]);
    }
    assert.ok(ingredientsMap.has('ing-cashew'));
    assert.ok(ingredientsMap.has('ing-ajwa'));
    assert.ok(ingredientsMap.has('ing-pistachio'));
  });
});

test('12. No documents outside the 4 target catalog collections are touched and no PATCH/DELETE requests occur', async () => {
  const initial = buildLiveLikeInitialCollections();
  const snapshotPublicSettings = structuredClone(initial.public_settings);
  const snapshotPrivateSettings = structuredClone(initial.private_settings);
  const snapshotLegacySettings = structuredClone(initial.settings);
  const harness = createBackfillFirestoreHarness({ initialCollections: initial });

  await withServer(harness, null, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify(fullCatalogPayload()),
    });
    assert.equal(res.status, 200);

    for (const op of harness.operations) {
      assert.equal(op.method, 'POST', `Unexpected Firestore write method: ${op.method}`);
      assert.equal(
        TARGET_COLLECTIONS.has(op.coll),
        true,
        `Unexpected target collection touched: ${op.coll}`
      );
    }

    assert.deepEqual(
      Object.fromEntries(harness.db.get('public_settings').entries()),
      snapshotPublicSettings
    );
    assert.deepEqual(
      Object.fromEntries(harness.db.get('private_settings').entries()),
      snapshotPrivateSettings
    );
    assert.deepEqual(
      Object.fromEntries(harness.db.get('settings').entries()),
      snapshotLegacySettings
    );
  });
});

test('13. Admin authentication & authorization guards (401/403) and invalid doc ID validation are enforced', async () => {
  const harness = createBackfillFirestoreHarness();

  await withServer(harness, null, async (baseUrl) => {
    const unauthRes = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ categories: [] }),
    });
    assert.equal(unauthRes.status, 401);

    const nonAdminRes = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer non-admin-token' },
      body: JSON.stringify({ categories: [] }),
    });
    assert.equal(nonAdminRes.status, 403);

    const invalidDocRes = await fetch(`${baseUrl}/api/settings/backfill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        categories: [{ id: 'invalid/id/with/slashes', name: 'Bad' }],
        shahiBoxes: [],
        shahiIngredients: [],
        products: [],
      }),
    });
    const invalidBody = await invalidDocRes.json();
    assert.equal(invalidDocRes.status, 500);
    assertBackfillReportInvariants(invalidBody, invalidDocRes.status);
    assert.equal(invalidBody.success, false);
    assert.equal(invalidBody.totalFailed, 1);
    assert.equal(harness.operations.length, 0);
  });
});

test('14. Frontend response parser rejects malformed/undefined payloads and enforces failure state on HTTP 207', () => {
  // Valid HTTP 200 full success
  const okReport = parseCatalogBackfillResponse(
    {
      success: true,
      created: [{ collection: 'categories', id: 'mixed' }],
      skipped: [{ collection: 'products', id: 'prod-1', reason: 'ALREADY_EXISTS' }],
      failed: [],
      createdIds: ['mixed'],
      skippedIds: ['prod-1'],
      failedIds: [],
      totalAttempted: 2,
      totalCreated: 1,
      totalSkipped: 1,
      totalFailed: 0,
      errorSummary: null,
    },
    200
  );
  assert.equal(okReport.success, true);
  assert.equal(classifyBackfillPresentation(okReport, null).tone, 'success');

  // HTTP 207 partial failure even if backend lied with success=true must normalize to success=false + partial_failure tone
  const partialReport = parseCatalogBackfillResponse(
    {
      success: true,
      created: [{ collection: 'categories', id: 'mixed' }],
      skipped: [],
      failed: [{ collection: 'shahi_boxes', id: 'box-pine', status: 500, error: 'Firestore write failure (HTTP 500).' }],
      createdIds: ['mixed'],
      skippedIds: [],
      failedIds: ['box-pine'],
      totalAttempted: 2,
      totalCreated: 1,
      totalSkipped: 0,
      totalFailed: 1,
      errorSummary: '1 of 2 failed',
    },
    207
  );
  assert.equal(partialReport.success, false);
  const partialUi = classifyBackfillPresentation(partialReport, null);
  assert.equal(partialUi.tone, 'partial_failure');
  assert.match(partialUi.title, /Partial Backfill Failure/i);

  // Undefined, null, legacy-only, or mismatched counts MUST throw (never report success!)
  assert.throws(() => parseCatalogBackfillResponse(undefined, 200), /Malformed/);
  assert.throws(() => parseCatalogBackfillResponse(null, 200), /Malformed/);
  assert.throws(() => parseCatalogBackfillResponse({ success: true, createdMissingDocs: 11 }, 200), /Malformed/);
  assert.throws(
    () =>
      parseCatalogBackfillResponse(
        {
          success: true,
          created: [],
          skipped: [],
          failed: [],
          createdIds: [],
          skippedIds: [],
          failedIds: [],
          totalAttempted: 5,
          totalCreated: 0,
          totalSkipped: 0,
          totalFailed: 0,
        },
        200
      ),
    /totals do not match/
  );
});

test('15. AdminDiagnosticsTab renders default safe backfill panel cleanly without false positive success text', () => {
  const html = renderToStaticMarkup(
    React.createElement(AdminDiagnosticsTab, {
      onBackfillCatalog: async () =>
        parseCatalogBackfillResponse(
          {
            success: true,
            created: [],
            skipped: [],
            failed: [],
            createdIds: [],
            skippedIds: [],
            failedIds: [],
            totalAttempted: 0,
            totalCreated: 0,
            totalSkipped: 0,
            totalFailed: 0,
            errorSummary: null,
          },
          200
        ),
    })
  );

  assert.match(html, /Backfill Missing Docs/);
  assert.equal(html.includes('Safe backfill completed:'), false);
  assert.equal(html.includes('data-testid="backfill-result-banner"'), false);

  // Also verify error UI classifier prevents partial/total errors from classifying as success
  const errPresentation = classifyBackfillPresentation(null, 'Malformed catalog backfill response from backend API.');
  assert.equal(errPresentation.tone, 'error');
  assert.match(errPresentation.summary, /Malformed catalog backfill response/);
});

test('16. PHP SettingsController::backfillMissingCatalogAdmin enforces parity & safety invariants vs previewApi', () => {
  const phpSource = fs.readFileSync(
    path.join(rootDir, 'backend', 'controllers', 'SettingsController.php'),
    'utf8'
  );
  const previewSource = fs.readFileSync(path.join(rootDir, 'previewApi.ts'), 'utf8');

  const fnStart = phpSource.indexOf('public function backfillMissingCatalogAdmin');
  const fnEnd = phpSource.indexOf('private function filterPublicSettings');
  assert.ok(fnStart !== -1 && fnEnd !== -1 && fnEnd > fnStart);
  const fnSlice = phpSource.slice(fnStart, fnEnd);

  const previewStart = previewSource.indexOf("app.post('/api/settings/backfill'");
  const previewEnd = previewSource.indexOf('// Products CRUD');
  assert.ok(previewStart !== -1 && previewEnd !== -1 && previewEnd > previewStart);
  const previewSlice = previewSource.slice(previewStart, previewEnd);

  assert.match(fnSlice, /\$this->auth->requireAdmin\(\);/);
  assert.match(previewSlice, /await requireAdmin\(req, res\)/);

  // Create-only semantics on both
  assert.match(fnSlice, /\$this->firestore->createDocument\(\$col,\s*\$docId,\s*\$doc\)/);
  assert.match(previewSlice, /await fsCreate\(col, docId, record, admin\.token\)/);
  assert.equal(fnSlice.includes('setDocument('), false);
  assert.equal(fnSlice.includes('patchDocument('), false);
  assert.equal(fnSlice.includes('deleteDocument('), false);
  assert.equal(previewSlice.includes('fsSet('), false);
  assert.equal(previewSlice.includes('fsPatch('), false);
  assert.equal(previewSlice.includes('fsDelete('), false);

  // Target collections parity
  for (const col of ['categories', 'shahi_boxes', 'shahi_ingredients', 'products']) {
    assert.ok(fnSlice.includes(`'${col}'`), `PHP missing collection ${col}`);
    assert.ok(previewSlice.includes(`${col}:`), `Preview missing collection ${col}`);
  }

  // Error classification & sanitization parity
  assert.match(fnSlice, /\$message\s*===\s*'ALREADY_EXISTS'/);
  assert.match(fnSlice, /Firestore authorization failure \(HTTP %d\)\./);
  assert.match(fnSlice, /Firestore write failure \(HTTP %d\)\./);
  assert.match(fnSlice, /Firestore network request failed\./);
  assert.match(fnSlice, /Backend Google authentication failure\./);
  assert.match(fnSlice, /Firestore document write failed\./);

  assert.match(previewSlice, /statusCode === 409 \|\| msg === 'ALREADY_EXISTS'/);
  assert.match(previewSlice, /Firestore authorization failure \(HTTP \$\{statusCode\}\)\./);
  assert.match(previewSlice, /Firestore write failure \(HTTP \$\{statusCode\}\)\./);
  assert.match(previewSlice, /Firestore network request failed\./);
  assert.match(previewSlice, /Backend Google authentication failure\./);
  assert.match(previewSlice, /Firestore document write failed\./);

  // Status mapping parity
  assert.match(fnSlice, /\$httpStatus\s*=\s*200;/);
  assert.match(fnSlice, /\$httpStatus\s*=\s*207;/);
  assert.match(fnSlice, /\$httpStatus\s*=\s*500;/);
  assert.match(previewSlice, /let httpStatus = 200;/);
  assert.match(previewSlice, /totalCreated > 0 \|\| totalSkipped > 0 \? 207 : 500/);

  // Exact response field parity
  for (const key of [
    'success',
    'created',
    'skipped',
    'failed',
    'createdIds',
    'skippedIds',
    'failedIds',
    'totalAttempted',
    'totalCreated',
    'totalSkipped',
    'totalFailed',
    'errorSummary',
    'createdMissingDocs',
  ]) {
    assert.ok(fnSlice.includes(`'${key}'`), `SettingsController missing response key ${key}`);
    assert.ok(previewSlice.includes(key), `previewApi missing response key ${key}`);
  }
});

test('17. Aggregate count and array mismatch detection fails strictly in both test invariants and frontend parser', () => {
  const basePayload = {
    success: true,
    created: [{ collection: 'categories', id: 'mixed' }],
    skipped: Array.from({ length: 15 }, (_, idx) => ({
      collection: 'products',
      id: `prod-${idx + 1}`,
      reason: 'ALREADY_EXISTS',
    })),
    failed: [],
    createdIds: ['mixed'],
    skippedIds: Array.from({ length: 15 }, (_, idx) => `prod-${idx + 1}`),
    failedIds: [],
    totalAttempted: 16,
    totalCreated: 1,
    totalSkipped: 15,
    totalFailed: 0,
    errorSummary: null,
    createdMissingDocs: 1,
  };

  assertBackfillReportInvariants(basePayload, 200);

  // Corrupt skipped array length while leaving totalSkipped = 15 & skippedIds.length = 15 (the reported inconsistency)
  const inconsistentPayload = {
    ...structuredClone(basePayload),
    skipped: [basePayload.skipped[0]],
  };
  assert.throws(() => assertBackfillReportInvariants(inconsistentPayload, 200));
  assert.throws(() => parseCatalogBackfillResponse(inconsistentPayload, 200), /totals do not match/);
});
