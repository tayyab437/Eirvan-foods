import type { Express, Request, Response } from 'express';
import crypto from 'node:crypto';
import {
  INITIAL_PRODUCTS,
  INITIAL_CATEGORIES,
  INITIAL_SHAHI_MIX_BOXES,
  INITIAL_SHAHI_MIX_INGREDIENTS,
  INITIAL_SETTINGS,
  INITIAL_PRIVATE_SETTINGS,
} from './src/data/mockData';
import { sanitizePublicStoreSettings } from './src/utils/storeSettings';

export interface PreviewGatewayConfig {
  environment?: 'sandbox' | 'production';
  apiKey?: string;
  v1Secret?: string;
  webhookSecret?: string;
  baseUrl?: string;
  checkoutUrl?: string;
  redirectBaseUrl?: string;
}

export interface PreviewApiDeps {
  projectId: string;
  databaseId: string;
  verifyAdminBearerToken: (authHeader?: string) => Promise<{ uid: string; email?: string }>;
  fetchImpl?: typeof fetch;
  safepayConfig?: PreviewGatewayConfig;
}

const VALID_DOC_ID = /^[a-zA-Z0-9_\-]+$/;
const ALLOWED_ORDER_STATUSES = new Set([
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
]);
const PUBLIC_SETTINGS_FIELDS = [
  'storeName',
  'tagline',
  'contactPhone',
  'whatsappNumber',
  'contactEmail',
  'freeShippingThreshold',
  'standardShippingRate',
  'codEnabled',
  'onlinePaymentEnabled',
  'bankDetails',
  'announcementBarMessage',
  'announcementActive',
] as const;

const BANK_DETAIL_FIELDS = ['bankName', 'accountTitle', 'accountNumber', 'iban'] as const;

const PRIVATE_SETTINGS_FIELDS = [
  'internalNotificationEmail',
  'internalOpsPhone',
  'financeSettlementNotes',
  'lowStockAlertThreshold',
  'taxRegistrationNumber',
  'maintenanceMode',
] as const;

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string' && typeof val !== 'number') return '';
  return String(val).trim().slice(0, maxLen);
}

function normalizePakistaniPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('923') && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith('00923') && digits.length === 14) return `0${digits.slice(4)}`;
  if (digits.startsWith('3') && digits.length === 10) return `0${digits}`;
  return digits;
}

function isValidPakistaniMobile(normalized: string): boolean {
  return /^03\d{9}$/.test(normalized);
}

function encodeFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.filter((v) => v !== undefined).map((v) => encodeFirestoreValue(v)),
      },
    };
  }
  if (typeof val === 'object') {
    return {
      mapValue: {
        fields: encodeFirestoreFields(val as Record<string, unknown>),
      },
    };
  }
  return { stringValue: String(val) };
}

function encodeFirestoreFields(obj: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    fields[key] = encodeFirestoreValue(val);
  }
  return fields;
}

function decodeFirestoreValue(typed: Record<string, any>): unknown {
  if ('nullValue' in typed) return null;
  if ('booleanValue' in typed) return Boolean(typed.booleanValue);
  if ('integerValue' in typed) return Number(typed.integerValue);
  if ('doubleValue' in typed) return Number(typed.doubleValue);
  if ('stringValue' in typed) return String(typed.stringValue);
  if ('timestampValue' in typed) return String(typed.timestampValue);
  if ('arrayValue' in typed) {
    const values = Array.isArray(typed.arrayValue?.values) ? typed.arrayValue.values : [];
    return values.map((v: Record<string, any>) => decodeFirestoreValue(v));
  }
  if ('mapValue' in typed) {
    const out: Record<string, unknown> = {};
    const fields = typed.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v as Record<string, any>);
    }
    return out;
  }
  return null;
}

function decodeFirestoreDocument(rawDoc: { name?: string; fields?: Record<string, any> }): Record<string, any> {
  const out: Record<string, any> = {};
  const fields = rawDoc?.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

function extractBearerToken(authHeader?: string): string | null {
  const match = authHeader?.match(/^\s*Bearer\s+([A-Za-z0-9\-_\.]+)\s*$/);
  return match ? match[1] : null;
}

export function registerPreviewApiRoutes(app: Express, deps: PreviewApiDeps): void {
  const fetchFn = deps.fetchImpl ?? fetch;
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    deps.projectId
  )}/databases/${encodeURIComponent(deps.databaseId)}/documents`;

  const fsHeaders = (token?: string | null, withJson = false): Record<string, string> => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (withJson) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  };

  async function fsGet(collection: string, docId: string, token?: string | null) {
    const resp = await fetchFn(`${baseUrl}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`, {
      headers: fsHeaders(token),
    });
    if (resp.status === 404) return null;
    if (!resp.ok) {
      const err = new Error(`Firestore read failed (${resp.status}).`) as Error & { statusCode?: number };
      err.statusCode = resp.status;
      throw err;
    }
    const raw = (await resp.json()) as { fields?: Record<string, any> };
    return decodeFirestoreDocument(raw);
  }

  async function fsList(collection: string, pageSize = 100, pageToken?: string | null, token?: string | null) {
    const params = new URLSearchParams({ pageSize: String(Math.max(1, Math.min(300, pageSize))) });
    if (pageToken) params.set('pageToken', pageToken);
    const resp = await fetchFn(`${baseUrl}/${encodeURIComponent(collection)}?${params.toString()}`, {
      headers: fsHeaders(token),
    });
    if (!resp.ok) {
      const err = new Error(`Firestore list failed (${resp.status}).`) as Error & { statusCode?: number };
      err.statusCode = resp.status;
      throw err;
    }
    const raw = (await resp.json()) as { documents?: Array<{ fields?: Record<string, any> }>; nextPageToken?: string };
    return {
      documents: (raw.documents || []).map((d) => decodeFirestoreDocument(d)),
      nextPageToken: raw.nextPageToken || null,
    };
  }

  async function fsSet(collection: string, docId: string, data: Record<string, unknown>, token?: string | null) {
    const resp = await fetchFn(`${baseUrl}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`, {
      method: 'PATCH',
      headers: fsHeaders(token, true),
      body: JSON.stringify({ fields: encodeFirestoreFields(data) }),
    });
    if (!resp.ok) {
      const text = await resp.text();
      const err = new Error(`Firestore write failed (${resp.status}): ${text}`) as Error & { statusCode?: number };
      err.statusCode = resp.status;
      throw err;
    }
    const raw = (await resp.json()) as { fields?: Record<string, any> };
    return decodeFirestoreDocument(raw);
  }

  async function fsCreate(collection: string, docId: string, data: Record<string, unknown>, token?: string | null) {
    const resp = await fetchFn(
      `${baseUrl}/${encodeURIComponent(collection)}?documentId=${encodeURIComponent(docId)}`,
      {
        method: 'POST',
        headers: fsHeaders(token, true),
        body: JSON.stringify({ fields: encodeFirestoreFields(data) }),
      }
    );
    if (!resp.ok) {
      const text = await resp.text();
      const err = new Error(`Firestore create failed (${resp.status}): ${text}`) as Error & { statusCode?: number };
      err.statusCode = resp.status;
      throw err;
    }
    const raw = (await resp.json()) as { fields?: Record<string, any> };
    return decodeFirestoreDocument(raw);
  }

  async function fsPatch(collection: string, docId: string, data: Record<string, unknown>, token?: string | null) {
    const mask = Object.keys(data)
      .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
      .join('&');
    const resp = await fetchFn(
      `${baseUrl}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}?${mask}`,
      {
        method: 'PATCH',
        headers: fsHeaders(token, true),
        body: JSON.stringify({ fields: encodeFirestoreFields(data) }),
      }
    );
    if (!resp.ok) {
      const text = await resp.text();
      const err = new Error(`Firestore patch failed (${resp.status}): ${text}`) as Error & { statusCode?: number };
      err.statusCode = resp.status;
      throw err;
    }
    const raw = (await resp.json()) as { fields?: Record<string, any> };
    return decodeFirestoreDocument(raw);
  }

  async function fsDelete(collection: string, docId: string, token?: string | null) {
    const resp = await fetchFn(`${baseUrl}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
      headers: fsHeaders(token),
    });
    if (resp.status === 404) return;
    if (!resp.ok) {
      const err = new Error(`Firestore delete failed (${resp.status}).`) as Error & { statusCode?: number };
      err.statusCode = resp.status;
      throw err;
    }
  }

  async function requireAdmin(req: Request, res: Response): Promise<{ uid: string; email?: string; token: string } | null> {
    try {
      const verified = await deps.verifyAdminBearerToken(req.headers.authorization);
      const token = extractBearerToken(req.headers.authorization) || '';
      return { ...verified, token };
    } catch (authErr: any) {
      const status = typeof authErr?.statusCode === 'number' ? authErr.statusCode : 401;
      res.status(status).json({
        success: false,
        error: authErr?.message || 'Administrator authorization required.',
      });
      return null;
    }
  }

  function filterPublicSettings(raw: Record<string, any> | null, withCanonicalFallback = false) {
    if (!raw && !withCanonicalFallback) return null;
    const source = withCanonicalFallback
      ? sanitizePublicStoreSettings(raw || undefined, INITIAL_SETTINGS)
      : raw || {};
    const out: Record<string, any> = {};
    for (const key of PUBLIC_SETTINGS_FIELDS) {
      if (key in source && (source as Record<string, any>)[key] !== undefined) {
        if (key === 'bankDetails' && (source as Record<string, any>).bankDetails && typeof (source as Record<string, any>).bankDetails === 'object') {
          const srcBank = (source as Record<string, any>).bankDetails as Record<string, unknown>;
          const publicBank: Record<string, string> = {};
          for (const subKey of BANK_DETAIL_FIELDS) {
            if (subKey in srcBank && srcBank[subKey] !== undefined) {
              publicBank[subKey] = cleanStr(srcBank[subKey], 100);
            }
          }
          out.bankDetails = publicBank;
        } else {
          out[key] = (source as Record<string, any>)[key];
        }
      }
    }
    return out;
  }

  function standardizeMigratedPublicSettings(candidate: Record<string, any>): Record<string, any> {
    const bank = candidate.bankDetails && typeof candidate.bankDetails === 'object' ? candidate.bankDetails : {};
    const cleanBank: Record<string, string> = {
      bankName: INITIAL_SETTINGS.bankDetails.bankName,
      accountTitle: INITIAL_SETTINGS.bankDetails.accountTitle,
    };
    if ('accountNumber' in bank && bank.accountNumber !== undefined) {
      cleanBank.accountNumber = cleanStr(bank.accountNumber, 60);
    }
    if ('iban' in bank && bank.iban !== undefined) {
      cleanBank.iban = cleanStr(bank.iban, 60);
    }
    return filterPublicSettings({
      ...candidate,
      storeName: INITIAL_SETTINGS.storeName,
      contactPhone: INITIAL_SETTINGS.contactPhone,
      whatsappNumber: INITIAL_SETTINGS.whatsappNumber,
      contactEmail: INITIAL_SETTINGS.contactEmail,
      bankDetails: cleanBank,
    }) || {};
  }

  // Health Check
  app.get('/api/health', async (req: Request, res: Response) => {
    const token = extractBearerToken(req.headers.authorization);
    let isAdmin = false;
    if (token) {
      try {
        await deps.verifyAdminBearerToken(req.headers.authorization);
        isAdmin = true;
      } catch {
        isAdmin = false;
      }
    }

    if (!isAdmin) {
      return res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() });
    }

    let firestoreConnected = false;
    let firestoreNote = 'Checking Firestore...';
    try {
      const doc = await fsGet('settings', 'main', token);
      firestoreConnected = true;
      firestoreNote = doc
        ? 'Connected via AI Studio preview server (settings/main readable).'
        : 'Connected via AI Studio preview server.';
    } catch (err: any) {
      firestoreNote = err?.message || 'Firestore connectivity check failed.';
    }

    return res.json({
      success: true,
      status: 'ok',
      env: 'ai-studio-preview',
      phpCompatible: true,
      phpSeries: 'preview-node-parity',
      extensions: { curl: true, openssl: true, json: true, mbstring: true },
      credentialsConfigured: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      paymentGatewayConfigured: Boolean(
        (deps.safepayConfig?.apiKey || process.env.SAFEPAY_API_KEY) &&
          (deps.safepayConfig?.v1Secret || process.env.SAFEPAY_V1_SECRET) &&
          (deps.safepayConfig?.webhookSecret || process.env.SAFEPAY_WEBHOOK_SECRET)
      ),
      paymentGatewayEnvironment:
        (deps.safepayConfig?.environment || process.env.SAFEPAY_ENVIRONMENT) === 'production'
          ? 'production'
          : 'sandbox',
      firestoreConnected,
      firestoreNote,
      timestamp: new Date().toISOString(),
    });
  });

  // Public & Admin Settings
  app.get('/api/settings', async (_req: Request, res: Response) => {
    try {
      let doc: Record<string, any> | null = null;
      try {
        doc = await fsGet('public_settings', 'main');
      } catch {
        // Fallback cleanly to settings/main if public_settings isn't readable under current rules
      }
      if (!doc) {
        doc = await fsGet('settings', 'main');
      }
      return res.json({ success: true, settings: filterPublicSettings(doc, true) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Unable to load settings.' });
    }
  });

  app.put('/api/settings', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const input = (req.body || {}) as Record<string, any>;
    const unknownTopLevel = Object.keys(input).filter(
      (k) => !(PUBLIC_SETTINGS_FIELDS as readonly string[]).includes(k)
    );
    if (unknownTopLevel.length > 0) {
      return res.status(422).json({
        success: false,
        error: `Unexpected public settings field(s): ${unknownTopLevel.join(', ')}`,
      });
    }
    if (input.bankDetails && typeof input.bankDetails === 'object' && !Array.isArray(input.bankDetails)) {
      const unknownBank = Object.keys(input.bankDetails).filter(
        (k) => !(BANK_DETAIL_FIELDS as readonly string[]).includes(k)
      );
      if (unknownBank.length > 0) {
        return res.status(422).json({
          success: false,
          error: `Unexpected bankDetails field(s): ${unknownBank.join(', ')}`,
        });
      }
    }

    const patch = filterPublicSettings(input) || {};
    if (Object.keys(patch).length === 0) {
      return res.status(422).json({ success: false, error: 'No valid public settings fields supplied.' });
    }

    try {
      let existingPublic = await fsGet('public_settings', 'main', admin.token);
      if (!existingPublic) {
        const legacy = await fsGet('settings', 'main', admin.token);
        existingPublic = legacy ? filterPublicSettings(legacy) : {};
      } else {
        existingPublic = filterPublicSettings(existingPublic);
      }
      const merged = filterPublicSettings({ ...(existingPublic || {}), ...patch }) || {};
      await fsSet('public_settings', 'main', merged, admin.token);
      return res.json({ success: true, settings: filterPublicSettings(merged, true) });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({
        success: false,
        error: err?.message || 'Failed to update settings.',
      });
    }
  });

  app.get('/api/settings/private', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    let hasPublic = false;
    let hasPrivate = false;
    let hasLegacy = false;
    let privData: Record<string, any> = { ...INITIAL_PRIVATE_SETTINGS };

    try {
      const pub = await fsGet('public_settings', 'main', admin.token);
      hasPublic = Boolean(pub);
    } catch {
      hasPublic = false;
    }
    try {
      const priv = await fsGet('private_settings', 'main', admin.token);
      if (priv) {
        hasPrivate = true;
        privData = { ...INITIAL_PRIVATE_SETTINGS, ...priv };
      }
    } catch {
      hasPrivate = false;
    }
    try {
      const leg = await fsGet('settings', 'main', admin.token);
      hasLegacy = Boolean(leg);
    } catch {
      hasLegacy = false;
    }

    return res.json({
      success: true,
      privateSettings: privData,
      migrationStatus: {
        hasPublicSettings: hasPublic,
        hasPrivateSettings: hasPrivate,
        hasLegacySettings: hasLegacy,
      },
    });
  });

  app.put('/api/settings/private', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    try {
      const existing = (await fsGet('private_settings', 'main', admin.token)) || { ...INITIAL_PRIVATE_SETTINGS };
      const merged = { ...existing, ...(req.body || {}), updatedAt: new Date().toISOString(), updatedByUid: admin.uid };
      await fsSet('private_settings', 'main', merged, admin.token);
      return res.json({ success: true, privateSettings: merged });
    } catch (err: any) {
      return res.status(err?.statusCode === 403 ? 403 : 500).json({
        success: false,
        error: 'Private settings collection requires IONOS PHP backend or staged rules deployment.',
      });
    }
  });

  app.post('/api/settings/migrate', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const dryRun = Boolean(req.body?.dryRun ?? false);
    const confirm = Boolean(req.body?.confirm ?? false);
    if (!dryRun && !confirm) {
      return res.status(400).json({
        success: false,
        error: 'Explicit confirmation (confirm: true) is required to execute settings migration, or pass dryRun: true to verify first.',
      });
    }

    try {
      const legacyDoc = await fsGet('settings', 'main', admin.token);
      const existingPublicDoc = await fsGet('public_settings', 'main', admin.token);
      const existingPrivateDoc = await fsGet('private_settings', 'main', admin.token);

      if (!legacyDoc) {
        return res.json({
          success: true,
          dryRun,
          legacyFound: false,
          message: 'No legacy settings/main document exists; nothing to migrate.',
          publicKeysCopied: [],
          publicKeysSkippedExisting: [],
          privateKeysCopied: [],
          privateKeysSkippedExisting: [],
          legacyPreservedKeysCopied: [],
        });
      }

      const legacyPublicCandidate = standardizeMigratedPublicSettings(filterPublicSettings(legacyDoc) || {});
      const existingPublicHadStaleBankExtra = Boolean(
        existingPublicDoc &&
        existingPublicDoc.bankDetails &&
        typeof existingPublicDoc.bankDetails === 'object' &&
        Object.keys(existingPublicDoc.bankDetails).some(
          (k) => !(BANK_DETAIL_FIELDS as readonly string[]).includes(k)
        )
      );
      const currentPublic = existingPublicDoc ? filterPublicSettings(existingPublicDoc) || {} : {};

      const publicKeysCopied: string[] = [];
      const publicKeysSkipped: string[] = [];
      const targetPublic: Record<string, any> = { ...currentPublic };

      for (const [key, value] of Object.entries(legacyPublicCandidate)) {
        if (!(key in targetPublic)) {
          targetPublic[key] = value;
          publicKeysCopied.push(key);
        } else {
          publicKeysSkipped.push(key);
        }
      }

      const currentPrivate: Record<string, any> = existingPrivateDoc
        ? { ...INITIAL_PRIVATE_SETTINGS, ...existingPrivateDoc }
        : { ...INITIAL_PRIVATE_SETTINGS };
      const existingPreserved =
        currentPrivate.legacyPreservedFields && typeof currentPrivate.legacyPreservedFields === 'object'
          ? { ...(currentPrivate.legacyPreservedFields as Record<string, any>) }
          : {};

      const privateKeysCopied: string[] = [];
      const privateKeysSkipped: string[] = [];
      const legacyPreservedKeysCopied: string[] = [];
      const targetPrivate: Record<string, any> = { ...currentPrivate };
      const targetPreserved: Record<string, any> = { ...existingPreserved };

      if (existingPublicHadStaleBankExtra && existingPublicDoc?.bankDetails) {
        const existingBankExtra =
          targetPreserved.bankDetailsExtra && typeof targetPreserved.bankDetailsExtra === 'object'
            ? { ...targetPreserved.bankDetailsExtra }
            : {};
        for (const [subKey, subVal] of Object.entries(existingPublicDoc.bankDetails)) {
          if (!(BANK_DETAIL_FIELDS as readonly string[]).includes(subKey) && !(subKey in existingBankExtra)) {
            existingBankExtra[subKey] = subVal;
            legacyPreservedKeysCopied.push(`bankDetailsExtra.${subKey}`);
          }
        }
        if (Object.keys(existingBankExtra).length > 0) {
          targetPreserved.bankDetailsExtra = existingBankExtra;
        }
      }

      for (const [key, value] of Object.entries(legacyDoc)) {
        if (key === '_docId' || key === '_updateTime') continue;
        if (key === 'bankDetails' && value && typeof value === 'object') {
          const extraBankKeys: Record<string, unknown> = {};
          for (const [subKey, subVal] of Object.entries(value as Record<string, unknown>)) {
            if (!(BANK_DETAIL_FIELDS as readonly string[]).includes(subKey)) {
              extraBankKeys[subKey] = subVal;
            }
          }
          if (Object.keys(extraBankKeys).length > 0) {
            const existingBankExtra =
              targetPreserved.bankDetailsExtra && typeof targetPreserved.bankDetailsExtra === 'object'
                ? { ...targetPreserved.bankDetailsExtra }
                : {};
            for (const [subKey, subVal] of Object.entries(extraBankKeys)) {
              if (!(subKey in existingBankExtra)) {
                existingBankExtra[subKey] = subVal;
                legacyPreservedKeysCopied.push(`bankDetailsExtra.${subKey}`);
              } else {
                privateKeysSkipped.push(`bankDetailsExtra.${subKey}`);
              }
            }
            targetPreserved.bankDetailsExtra = existingBankExtra;
          }
          continue;
        }
        if ((PUBLIC_SETTINGS_FIELDS as readonly string[]).includes(key)) continue;
        if ((PRIVATE_SETTINGS_FIELDS as readonly string[]).includes(key)) {
          if (!existingPrivateDoc || !(key in existingPrivateDoc)) {
            targetPrivate[key] = value;
            privateKeysCopied.push(key);
          } else {
            privateKeysSkipped.push(key);
          }
        } else {
          if (!(key in targetPreserved)) {
            targetPreserved[key] = value;
            legacyPreservedKeysCopied.push(key);
          } else {
            privateKeysSkipped.push(key);
          }
        }
      }

      targetPrivate.legacyPreservedFields = targetPreserved;

      if (!dryRun) {
        const now = new Date().toISOString();
        if (!existingPublicDoc || publicKeysCopied.length > 0 || existingPublicHadStaleBankExtra) {
          await fsSet('public_settings', 'main', filterPublicSettings(targetPublic) || {}, admin.token);
        }
        if (!existingPrivateDoc || privateKeysCopied.length > 0 || legacyPreservedKeysCopied.length > 0) {
          if (!targetPrivate.migratedFromLegacyAt) {
            targetPrivate.migratedFromLegacyAt = now;
          }
          targetPrivate.updatedAt = now;
          targetPrivate.updatedByUid = admin.uid;
          await fsSet('private_settings', 'main', targetPrivate, admin.token);
        }
      }

      return res.json({
        success: true,
        dryRun,
        legacyFound: true,
        legacyDocumentPreserved: true,
        publicTargetExisted: Boolean(existingPublicDoc),
        privateTargetExisted: Boolean(existingPrivateDoc),
        publicKeysCopied,
        publicKeysSkippedExisting: publicKeysSkipped,
        privateKeysCopied,
        privateKeysSkippedExisting: privateKeysSkipped,
        legacyPreservedKeysCopied,
      });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({
        success: false,
        error: err?.message || 'Settings migration failed.',
      });
    }
  });

  app.post('/api/settings/backfill', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const input = (req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? req.body
      : {}) as Record<string, unknown>;

    const hasExplicitCollections =
      'categories' in input ||
      'shahiBoxes' in input ||
      'shahi_boxes' in input ||
      'shahiIngredients' in input ||
      'shahi_ingredients' in input ||
      'products' in input;

    const rawCollections: Record<string, unknown> = hasExplicitCollections
      ? {
          categories: 'categories' in input ? input.categories : [],
          shahi_boxes:
            'shahiBoxes' in input
              ? input.shahiBoxes
              : 'shahi_boxes' in input
                ? input.shahi_boxes
                : [],
          shahi_ingredients:
            'shahiIngredients' in input
              ? input.shahiIngredients
              : 'shahi_ingredients' in input
                ? input.shahi_ingredients
                : [],
          products: 'products' in input ? input.products : [],
        }
      : {
          categories: INITIAL_CATEGORIES,
          shahi_boxes: INITIAL_SHAHI_MIX_BOXES,
          shahi_ingredients: INITIAL_SHAHI_MIX_INGREDIENTS,
          products: INITIAL_PRODUCTS,
        };

    const created: Array<{ collection: string; id: string }> = [];
    const skipped: Array<{ collection: string; id: string; reason: string }> = [];
    const failed: Array<{ collection: string; id: string; status: number | null; error: string }> = [];
    const createdIds: string[] = [];
    const skippedIds: string[] = [];
    const failedIds: string[] = [];

    const classifyBackfillErr = (
      err: unknown
    ): { kind: 'already_exists' | 'failed'; status: number | null; error: string } => {
      const e = err as { statusCode?: number; status?: number; message?: string };
      const msg = String(e?.message || '').trim();
      const statusCode = typeof e?.statusCode === 'number' ? e.statusCode : typeof e?.status === 'number' ? e.status : null;

      if (statusCode === 409 || msg === 'ALREADY_EXISTS') {
        return { kind: 'already_exists', status: 409, error: 'ALREADY_EXISTS' };
      }

      if (statusCode === 401 || statusCode === 403) {
        return {
          kind: 'failed',
          status: statusCode,
          error: `Firestore authorization failure (HTTP ${statusCode}).`,
        };
      }

      if (statusCode !== null && statusCode >= 400) {
        return {
          kind: 'failed',
          status: statusCode,
          error: `Firestore write failure (HTTP ${statusCode}).`,
        };
      }

      if (/network|fetch|timeout|timed out|econn|enotfound|socket/i.test(msg)) {
        return {
          kind: 'failed',
          status: null,
          error: 'Firestore network request failed.',
        };
      }

      if (/service account|jwt|oauth|token|key/i.test(msg)) {
        return {
          kind: 'failed',
          status: null,
          error: 'Backend Google authentication failure.',
        };
      }

      return {
        kind: 'failed',
        status: null,
        error: 'Firestore document write failed.',
      };
    };

    for (const [col, docs] of Object.entries(rawCollections)) {
      if (!Array.isArray(docs)) {
        const invalidId = `${col}#invalid`;
        failed.push({
          collection: col,
          id: invalidId,
          status: 422,
          error: 'Collection payload must be a list of documents.',
        });
        failedIds.push(invalidId);
        continue;
      }

      for (let idx = 0; idx < docs.length; idx++) {
        const doc = docs[idx];
        if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
          const invalidId = `${col}#${idx}`;
          failed.push({
            collection: col,
            id: invalidId,
            status: 422,
            error: 'Invalid catalog document payload.',
          });
          failedIds.push(invalidId);
          continue;
        }

        const record = doc as Record<string, unknown>;
        const rawId = record.id;
        const docId =
          typeof rawId === 'string' || typeof rawId === 'number'
            ? cleanStr(String(rawId), 128)
            : '';

        if (col === 'categories' && docId === 'all') {
          continue;
        }

        if (!docId || !VALID_DOC_ID.test(docId)) {
          const invalidId = docId || `${col}#${idx}`;
          failed.push({
            collection: col,
            id: invalidId,
            status: 422,
            error: 'Invalid or missing document ID.',
          });
          failedIds.push(invalidId);
          continue;
        }

        try {
          await fsCreate(col, docId, record, admin.token);
          created.push({ collection: col, id: docId });
          createdIds.push(docId);
        } catch (err) {
          const classified = classifyBackfillErr(err);
          if (classified.kind === 'already_exists') {
            skipped.push({ collection: col, id: docId, reason: 'ALREADY_EXISTS' });
            skippedIds.push(docId);
          } else {
            failed.push({
              collection: col,
              id: docId,
              status: classified.status,
              error: classified.error,
            });
            failedIds.push(docId);
          }
        }
      }
    }

    const totalCreated = created.length;
    const totalSkipped = skipped.length;
    const totalFailed = failed.length;
    const totalAttempted = totalCreated + totalSkipped + totalFailed;
    const success = totalFailed === 0;

    let httpStatus = 200;
    if (totalFailed > 0) {
      httpStatus = totalCreated > 0 || totalSkipped > 0 ? 207 : 500;
    }

    let errorSummary: string | null = null;
    if (totalFailed > 0) {
      const uniqueReasons = Array.from(new Set(failed.map((f) => f.error))).slice(0, 3);
      errorSummary = `${totalFailed} of ${totalAttempted} catalog document write(s) failed: ${uniqueReasons.join('; ')}`;
    }

    const body: Record<string, unknown> = {
      success,
      created,
      skipped,
      failed,
      createdIds,
      skippedIds,
      failedIds,
      totalAttempted,
      totalCreated,
      totalSkipped,
      totalFailed,
      errorSummary,
      createdMissingDocs: totalCreated,
    };

    if (errorSummary !== null) {
      body.error = errorSummary;
    }

    return res.status(httpStatus).json(body);
  });

  // Products CRUD
  const upsertProductHandler = async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const input = (req.body || {}) as Record<string, any>;
    const productId = cleanStr(req.params.id || input.id || '', 128);
    const name = cleanStr(input.name || '', 200);
    const slug = cleanStr(input.slug || '', 150);
    const category = cleanStr(input.category || '', 100);
    const variants = Array.isArray(input.variants) ? input.variants : [];

    if (!VALID_DOC_ID.test(productId) || !name || !slug || !category || variants.length === 0) {
      return res.status(422).json({
        success: false,
        error: 'Valid product id, name, slug, category, and at least one variant are required.',
      });
    }

    try {
      const existing = await fsGet('products', productId, admin.token);
      const normalizedVariants = variants.map((v: any) => {
        const stock = Math.max(0, Math.round(Number(v?.stock ?? 0)));
        const out: Record<string, unknown> = {
          id: cleanStr(v?.id || `var-${Date.now()}`, 64),
          weight: cleanStr(v?.weight || '250g', 40),
          sku: cleanStr(v?.sku || '', 64),
          price: Math.max(0, Number(v?.price ?? 0)),
          stock,
        };
        if (v?.salePrice !== undefined && v?.salePrice !== '' && Number(v.salePrice) > 0) {
          out.salePrice = Number(v.salePrice);
        }
        return out;
      });
      const anyInStock = normalizedVariants.some((v) => Number(v.stock) > 0);
      const doc: Record<string, unknown> = {
        ...input,
        id: productId,
        name,
        slug,
        category,
        variants: normalizedVariants,
        inStock: anyInStock && Boolean(input.inStock ?? true),
        rating: existing && typeof existing.rating === 'number' ? existing.rating : Number(input.rating ?? 5.0),
        reviewCount:
          existing && typeof existing.reviewCount === 'number'
            ? existing.reviewCount
            : Number(input.reviewCount ?? 0),
        viewCount:
          existing && typeof existing.viewCount === 'number'
            ? existing.viewCount
            : Number(input.viewCount ?? 0),
      };

      await fsSet('products', productId, doc, admin.token);
      return res.json({ success: true, product: doc });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({
        success: false,
        error: err?.message || 'Failed to save product.',
      });
    }
  };

  app.post('/api/products', upsertProductHandler);
  app.put('/api/products/:id', upsertProductHandler);

  app.delete('/api/products/:id', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const productId = cleanStr(req.params.id, 128);
    if (!VALID_DOC_ID.test(productId)) {
      return res.status(400).json({ success: false, error: 'Invalid product ID.' });
    }
    try {
      await fsDelete('products', productId, admin.token);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Delete failed.' });
    }
  });

  app.post('/api/products/:id/view', async (_req: Request, res: Response) => {
    return res.json({ success: true });
  });

  // Categories CRUD
  app.post('/api/categories', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const input = (req.body || {}) as Record<string, any>;
    const id = cleanStr(input.id || '', 128);
    const name = cleanStr(input.name || '', 100);
    if (!VALID_DOC_ID.test(id) || !name) {
      return res.status(422).json({ success: false, error: 'Valid category id and name are required.' });
    }
    const doc: Record<string, unknown> = {
      id,
      name,
      image: cleanStr(input.image || '', 500),
      description: cleanStr(input.description || '', 300),
      isSystem: Boolean(input.isSystem ?? false),
    };
    try {
      await fsSet('categories', id, doc, admin.token);
      return res.json({ success: true, category: doc });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Category save failed.' });
    }
  });

  app.delete('/api/categories/:id', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const id = cleanStr(req.params.id, 128);
    if (!VALID_DOC_ID.test(id)) {
      return res.status(400).json({ success: false, error: 'Invalid category ID.' });
    }
    try {
      await fsDelete('categories', id, admin.token);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Category delete failed.' });
    }
  });

  // Orders & Tracking
  app.get('/api/orders', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const limit = Math.max(1, Math.min(300, Number(req.query.limit || 100)));
    const pageToken = typeof req.query.pageToken === 'string' && req.query.pageToken ? req.query.pageToken : null;
    try {
      const page = await fsList('orders', limit, pageToken, admin.token);
      return res.json({
        success: true,
        orders: page.documents,
        nextPageToken: page.nextPageToken,
        hasMore: Boolean(page.nextPageToken),
      });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Failed to load orders.' });
    }
  });

  app.patch('/api/orders/:id/status', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const orderId = cleanStr(req.params.id, 128);
    const nextStatus = cleanStr(req.body?.orderStatus || '', 40);
    if (!VALID_DOC_ID.test(orderId) || !ALLOWED_ORDER_STATUSES.has(nextStatus)) {
      return res.status(422).json({ success: false, error: 'Valid order ID and status required.' });
    }
    try {
      const patch: Record<string, unknown> = {
        orderStatus: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      if (typeof req.body?.adminNote === 'string') {
        patch.internalNotes = cleanStr(req.body.adminNote, 1000);
      }
      const updated = await fsPatch('orders', orderId, patch, admin.token);
      return res.json({ success: true, order: updated });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Failed to update order.' });
    }
  });

  app.post('/api/orders', async (req: Request, res: Response) => {
    const input = (req.body || {}) as Record<string, any>;
    const customerName = cleanStr(input.customerName, 100);
    const customerPhone = cleanStr(input.customerPhone, 30);
    const city = cleanStr(input.city, 50);
    const address = cleanStr(input.address, 300);
    const paymentMethod = cleanStr(input.paymentMethod, 30);
    const rawItems = Array.isArray(input.items) ? input.items : [];

    if (!customerName || !customerPhone || !city || !address || rawItems.length === 0) {
      return res.status(422).json({ success: false, error: 'Complete shipping details and at least one item are required.' });
    }
    if (!['COD', 'BankTransfer', 'Raast'].includes(paymentMethod)) {
      return res.status(422).json({ success: false, error: 'Unsupported payment method.' });
    }

    try {
      const settingsDoc = (await fsGet('settings', 'main')) || INITIAL_SETTINGS;
      let subtotal = 0;
      const verifiedItems: Array<Record<string, unknown>> = [];
      for (const item of rawItems) {
        const qty = Math.max(1, Math.min(100, Math.round(Number(item?.quantity ?? 1))));
        const prod = item?.productId ? await fsGet('products', String(item.productId)) : null;
        const variant = Array.isArray(prod?.variants)
          ? prod.variants.find((v: any) => v.id === item.variantId) || prod.variants[0]
          : null;
        const unitPrice = variant ? Number(variant.salePrice || variant.price || 0) : Number(item?.price || 0);
        subtotal += unitPrice * qty;
        verifiedItems.push({
          ...item,
          price: unitPrice,
          quantity: qty,
        });
      }

      const threshold = Number(settingsDoc.freeShippingThreshold ?? 3500);
      const stdShipping = Number(settingsDoc.standardShippingRate ?? 250);
      const shippingFee = subtotal >= threshold ? 0 : stdShipping;
      const totalAmount = Math.max(0, subtotal + shippingFee);
      const orderId = `ord-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const orderNumber = `ZDS-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      const trackingToken = crypto.randomBytes(16).toString('hex');
      const trackingTokenHash = crypto.createHash('sha256').update(trackingToken).digest('hex');

      const orderDoc: Record<string, unknown> = {
        id: orderId,
        orderNumber,
        customerName,
        customerPhone,
        normalizedPhone: normalizePakistaniPhone(customerPhone),
        city,
        address,
        items: verifiedItems,
        subtotal,
        shippingFee,
        couponDiscount: 0,
        totalAmount,
        paymentMethod,
        paymentStatus: 'Pending',
        orderStatus: 'Pending',
        createdAt: new Date().toISOString(),
        trackingTokenHash,
      };

      await fsCreate('orders', orderId, orderDoc);
      const { trackingTokenHash: _hidden, ...publicOrder } = orderDoc;
      return res.status(201).json({ success: true, order: publicOrder, trackingToken });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Order creation failed.' });
    }
  });

  app.post('/api/tracking', async (req: Request, res: Response) => {
    const orderNumber = cleanStr(req.body?.orderNumber, 32).toUpperCase();
    const rawPhone = cleanStr(req.body?.phone, 30);
    const phone = rawPhone ? normalizePakistaniPhone(rawPhone) : '';
    const token = cleanStr(req.body?.trackingToken, 128);

    if (!orderNumber || (!phone && !token)) {
      return res.status(422).json({ success: false, error: 'Order reference and phone or tracking token required.' });
    }
    if (!token && !isValidPakistaniMobile(phone)) {
      return res.status(422).json({ success: false, error: 'Valid Pakistani mobile number required.' });
    }

    try {
      const page = await fsList('orders', 250);
      const match = page.documents.find((o) => String(o.orderNumber || '').toUpperCase() === orderNumber);
      if (!match) {
        return res.status(404).json({ success: false, error: 'No matching order found.' });
      }
      const tokenHash = token ? crypto.createHash('sha256').update(token).digest('hex') : '';
      const validToken = Boolean(tokenHash && match.trackingTokenHash && tokenHash === match.trackingTokenHash);
      const storedPhone = normalizePakistaniPhone(String(match.normalizedPhone || match.customerPhone || ''));
      const validPhone = Boolean(phone && storedPhone && phone === storedPhone);

      if (!validToken && !validPhone) {
        return res.status(404).json({ success: false, error: 'No matching order found.' });
      }

      const { trackingTokenHash: _h, normalizedPhone: _p, ...cleanOrder } = match;
      if (validToken) {
        return res.json({ success: true, privacyLevel: 'full', order: cleanOrder });
      }
      return res.json({
        success: true,
        privacyLevel: 'masked',
        order: {
          ...cleanOrder,
          customerPhone: storedPhone.slice(0, 4) + '*****' + storedPhone.slice(-2),
          address: `Verified delivery in ${cleanOrder.city || 'Pakistan'}`,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Tracking lookup failed.' });
    }
  });

  // Safepay Online Payment Preview Routes (Server-side secret + Reporter verification parity)
  const extractGatewayScalar = (value: unknown): string => {
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value).trim();
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const obj = value as Record<string, unknown>;
      for (const k of ['value', 'token', 'id', 'reference']) {
        const v = obj[k];
        if (typeof v === 'string' && v.trim()) return v.trim();
        if (typeof v === 'number' && Number.isFinite(v)) return String(v).trim();
      }
    }
    return '';
  };

  const firstNonEmptyGatewayString = (...candidates: unknown[]): string => {
    for (const c of candidates) {
      const s = extractGatewayScalar(c);
      if (s) return s;
    }
    return '';
  };

  const parseRfc3339UtcSeconds = (tsRaw: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]00:00)$/.exec(tsRaw.trim());
    if (!m) return null;
    const ms = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`);
    if (!Number.isFinite(ms) || ms <= 0) return null;
    const check = new Date(ms);
    if (
      check.getUTCFullYear() !== Number(m[1]) ||
      check.getUTCMonth() + 1 !== Number(m[2]) ||
      check.getUTCDate() !== Number(m[3])
    ) {
      return null;
    }
    return Math.floor(ms / 1000);
  };

  const getGatewayConfig = () => {
    const envRaw = String(deps.safepayConfig?.environment || process.env.SAFEPAY_ENVIRONMENT || 'sandbox')
      .trim()
      .toLowerCase();
    const environment: 'sandbox' | 'production' = envRaw === 'production' ? 'production' : 'sandbox';
    const baseUrlGateway = String(
      deps.safepayConfig?.baseUrl ||
        process.env.SAFEPAY_BASE_URL ||
        (environment === 'production' ? 'https://api.getsafepay.com' : 'https://sandbox.api.getsafepay.com')
    ).replace(/\/+$/, '');
    const defaultCheckout =
      environment === 'production'
        ? 'https://www.getsafepay.com/components'
        : 'https://sandbox.api.getsafepay.com/components';
    const checkoutUrlGateway = String(
      deps.safepayConfig?.checkoutUrl || process.env.SAFEPAY_CHECKOUT_URL || defaultCheckout
    ).replace(/\/+$/, '');
    const redirectBaseUrl = String(
      deps.safepayConfig?.redirectBaseUrl ||
        process.env.SAFEPAY_REDIRECT_BASE_URL ||
        'https://www.eirvanfoods.com'
    ).replace(/\/+$/, '');
    return {
      environment,
      apiKey: String(deps.safepayConfig?.apiKey || process.env.SAFEPAY_API_KEY || '').trim(),
      v1Secret: String(deps.safepayConfig?.v1Secret || process.env.SAFEPAY_V1_SECRET || '').trim(),
      webhookSecret: String(deps.safepayConfig?.webhookSecret || process.env.SAFEPAY_WEBHOOK_SECRET || '').trim(),
      baseUrl: baseUrlGateway,
      checkoutUrl: checkoutUrlGateway,
      redirectBaseUrl,
    };
  };

  const isGatewayConfigured = () => {
    const cfg = getGatewayConfig();
    return Boolean(cfg.apiKey && cfg.v1Secret && cfg.webhookSecret);
  };

  const verifySafepayHmac = (rawBody: string, signatureHeader: string, timestampHeader: string) => {
    const cfg = getGatewayConfig();
    if (!cfg.webhookSecret) {
      return { valid: false, reason: 'Webhook secret not configured.' };
    }
    const sig = signatureHeader.trim();
    const tsRaw = timestampHeader.trim();
    if (!sig || !tsRaw) {
      return { valid: false, reason: 'Missing Safepay signature or timestamp headers.' };
    }
    const sigMatch = /^sha256=([a-f0-9]{64})$/.exec(sig);
    if (!sigMatch) {
      return { valid: false, reason: 'Malformed Safepay v2 signature format; expected sha256=<64-hex>.' };
    }
    const receivedHex = sigMatch[1];
    const parsedTs = parseRfc3339UtcSeconds(tsRaw);
    if (parsedTs === null) {
      return { valid: false, reason: 'Malformed webhook timestamp header; expected UTC RFC 3339.' };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - parsedTs) > 300) {
      return { valid: false, reason: 'Webhook timestamp outside allowed tolerance window.' };
    }
    const decodedSecret = Buffer.from(cfg.webhookSecret, 'base64');
    if (decodedSecret.length === 0) {
      return { valid: false, reason: 'Invalid configured base64 webhook secret.' };
    }
    const computedHex = crypto.createHmac('sha256', decodedSecret).update(`${tsRaw}.${rawBody}`).digest('hex');
    if (computedHex.length !== receivedHex.length) {
      return { valid: false, reason: 'Webhook HMAC signature mismatch.' };
    }
    const valid = crypto.timingSafeEqual(Buffer.from(computedHex, 'utf8'), Buffer.from(receivedHex, 'utf8'));
    return valid ? { valid: true, reason: 'ok' } : { valid: false, reason: 'Webhook HMAC signature mismatch.' };
  };

  const evaluateGatewayPayload = (
    trackerData: Record<string, any>,
    order: Record<string, any>,
    webhookEventType = ''
  ) => {
    const expectedTracker = String(order.gatewayTrackerToken || '').trim();
    const reportedTracker = firstNonEmptyGatewayString(
      trackerData.tracker?.token,
      trackerData.tracker,
      trackerData.token
    );
    if (expectedTracker && reportedTracker && expectedTracker !== reportedTracker) {
      return {
        status: 'Failed' as const,
        gatewayRef: '',
        mismatchReason: 'Gateway tracker mismatch during verification.',
      };
    }

    const rawState = firstNonEmptyGatewayString(
      trackerData.state,
      trackerData.status,
      trackerData.tracker?.state,
      trackerData.charge?.state
    ).toUpperCase();
    const gatewayRef = firstNonEmptyGatewayString(
      trackerData.reference,
      trackerData.charge?.token,
      trackerData.charge?.id,
      trackerData.payment_method?.reference,
      reportedTracker
    );

    const eventType = webhookEventType.trim().toLowerCase();
    const informationalEvents = new Set([
      'payment.created',
      'payment.pending_authorization',
      'payment.authorized',
      'refund.created',
      'refund.failed',
      'refund.canceled',
      'refund.cancelled',
    ]);
    if (eventType && informationalEvents.has(eventType)) {
      return { status: 'Pending' as const, gatewayRef, mismatchReason: null as string | null };
    }

    let mappedStatus: 'Paid' | 'Failed' | 'Cancelled' | 'Expired' | 'Refunded' | 'Disputed' | 'Pending' = 'Pending';
    if (['TRACKER_ENDED', 'PAID', 'COMPLETED', 'SETTLED'].includes(rawState)) mappedStatus = 'Paid';
    else if (['TRACKER_CANCELLED', 'CANCELLED', 'CANCELED'].includes(rawState)) mappedStatus = 'Cancelled';
    else if (['TRACKER_EXPIRED', 'EXPIRED'].includes(rawState)) mappedStatus = 'Expired';
    else if (['TRACKER_FAILED', 'FAILED', 'DECLINED'].includes(rawState)) mappedStatus = 'Failed';
    else if (['REFUNDED', 'PARTIALLY_REFUNDED', 'TRACKER_REFUNDED'].includes(rawState)) mappedStatus = 'Refunded';
    else if (['DISPUTED', 'CHARGEBACK'].includes(rawState)) mappedStatus = 'Disputed';

    if (
      ['refund.completed', 'refund.succeeded', 'refund.settled', 'payment.refunded', 'payment.refund_partial'].includes(
        eventType
      )
    ) {
      mappedStatus = 'Refunded';
    } else if (['dispute.created', 'charge.disputed', 'payment.disputed'].includes(eventType)) {
      mappedStatus = 'Disputed';
    } else if (mappedStatus === 'Pending') {
      if (['payment.failed', 'payment.rejected'].includes(eventType)) mappedStatus = 'Failed';
      else if (['payment.cancelled', 'payment.canceled'].includes(eventType)) mappedStatus = 'Cancelled';
      else if (eventType === 'payment.expired') mappedStatus = 'Expired';
    }

    const currency = firstNonEmptyGatewayString(
      trackerData.currency,
      trackerData.purchase_totals?.quote_amount?.currency,
      trackerData.purchase_totals?.base_amount?.currency,
      trackerData.tracker?.currency,
      trackerData.charge?.currency
    ).toUpperCase();
    if (currency && currency !== 'PKR') {
      return {
        status: 'Failed' as const,
        gatewayRef,
        mismatchReason: `Currency mismatch: expected PKR, received ${currency}.`,
      };
    }

    const expectedPaisas = Math.max(0, Math.round(Number(order.totalAmount || 0) * 100));
    const rawAmt =
      trackerData.purchase_totals?.quote_amount?.amount ??
      trackerData.purchase_totals?.base_amount?.amount ??
      trackerData.tracker?.amount ??
      trackerData.charge?.amount ??
      trackerData.amount ??
      null;
    if (rawAmt !== null && rawAmt !== undefined && rawAmt !== '' && Number.isFinite(Number(rawAmt))) {
      const reportedPaisas = Math.round(Number(rawAmt));
      if (reportedPaisas !== expectedPaisas) {
        return {
          status: 'Failed' as const,
          gatewayRef,
          mismatchReason: `Amount mismatch: expected ${expectedPaisas} paisas, received ${reportedPaisas} paisas.`,
        };
      }
    } else if (mappedStatus === 'Paid') {
      return {
        status: 'Failed' as const,
        gatewayRef,
        mismatchReason: 'Missing verified gateway amount during Paid check.',
      };
    }

    const metaOrderId = firstNonEmptyGatewayString(
      trackerData.metadata?.order_id,
      trackerData.charge?.metadata?.order_id,
      trackerData.order_id
    );
    if (metaOrderId && order.orderNumber && metaOrderId !== String(order.orderNumber).trim()) {
      return {
        status: 'Failed' as const,
        gatewayRef,
        mismatchReason: `Order reference mismatch: expected ${order.orderNumber}, got ${metaOrderId}.`,
      };
    }

    return { status: mappedStatus, gatewayRef, mismatchReason: null as string | null };
  };

  const fetchGatewayTracker = async (trackerToken: string) => {
    const cfg = getGatewayConfig();
    const resp = await fetchFn(`${cfg.baseUrl}/reporter/api/v1/payments/${encodeURIComponent(trackerToken)}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-SFPY-MERCHANT-SECRET': cfg.v1Secret,
      },
    });
    if (!resp.ok) {
      throw new Error(`Safepay reporter verification failed (${resp.status}).`);
    }
    const json = (await resp.json()) as Record<string, any>;
    return (json?.data && typeof json.data === 'object' ? json.data : json) as Record<string, any>;
  };

  const applyGatewayOutcomePreview = async (
    order: Record<string, any>,
    evaluation: { status: string; gatewayRef: string; mismatchReason: string | null },
    eventId: string | null,
    trackerToken: string,
    eventType = ''
  ) => {
    const orderId = String(order.id);
    if (eventId) {
      const replay = await fsGet('payment_events', eventId);
      if (replay) {
        return order;
      }
    }

    const nowIso = new Date().toISOString();
    const notes = Array.isArray(order.internalNotes) ? [...order.internalNotes] : [];
    if (evaluation.mismatchReason) {
      notes.push(`[${nowIso.slice(0, 10)}] Gateway verification flagged: ${evaluation.mismatchReason}`);
    }

    const patch: Record<string, unknown> = {};
    const alreadyProcessed = Boolean(order.paymentProcessed);

    if (evaluation.status === 'Paid') {
      if (!alreadyProcessed) {
        patch.paymentStatus = 'Paid';
        patch.orderStatus = 'Confirmed';
        patch.paymentProcessed = true;
        patch.stockDeducted = true;
        patch.fulfillmentReviewRequired = false;
        patch.paidAt = nowIso;
        patch.gatewayTransactionRef = evaluation.gatewayRef;
        patch.paymentReference = evaluation.gatewayRef;
        patch.internalNotes = notes;
      }
    } else if (['Failed', 'Cancelled', 'Expired'].includes(evaluation.status)) {
      if (!alreadyProcessed && (order.paymentStatus || 'Pending') === 'Pending') {
        notes.push(`[${nowIso.slice(0, 10)}] Online payment closed with state: ${evaluation.status}`);
        patch.paymentStatus = evaluation.status;
        patch.orderStatus = 'Cancelled';
        patch.paymentProcessed = false;
        patch.stockDeducted = false;
        patch.gatewayTransactionRef = evaluation.gatewayRef;
        patch.internalNotes = notes;
      }
    } else if (['Refunded', 'Disputed'].includes(evaluation.status)) {
      notes.push(`[${nowIso.slice(0, 10)}] Gateway event reported status: ${evaluation.status}`);
      patch.paymentStatus = evaluation.status;
      if (
        evaluation.status === 'Refunded' &&
        ['Pending', 'Confirmed', 'Processing', 'Packed'].includes(String(order.orderStatus || 'Pending'))
      ) {
        patch.orderStatus = 'Cancelled';
        patch.stockRestored = true;
      }
      patch.gatewayTransactionRef = evaluation.gatewayRef || order.gatewayTransactionRef || '';
      patch.internalNotes = notes;
    }

    let updated = order;
    if (Object.keys(patch).length > 0) {
      updated = await fsPatch('orders', orderId, patch);
    }
    if (eventId) {
      try {
        await fsCreate('payment_events', eventId, {
          eventId,
          eventType,
          provider: 'safepay',
          orderId,
          orderNumber: String(order.orderNumber || ''),
          trackerToken,
          status: evaluation.status,
          processedAt: nowIso,
        });
      } catch {
        // Already recorded under race
      }
    }
    return updated;
  };

  app.post('/api/payments/initiate', async (req: Request, res: Response) => {
    const input = (req.body || {}) as Record<string, any>;
    const customerName = cleanStr(input.customerName, 100);
    const rawPhone = cleanStr(input.customerPhone, 30);
    const customerPhone = normalizePakistaniPhone(rawPhone);
    const city = cleanStr(input.city, 50);
    const address = cleanStr(input.address, 300);
    const rawItems = Array.isArray(input.items) ? input.items : [];

    if (!customerName || !isValidPakistaniMobile(customerPhone) || !city || !address || rawItems.length === 0) {
      return res.status(422).json({
        success: false,
        error: 'Complete shipping details, valid Pakistani mobile, and at least one item are required.',
      });
    }

    if (!isGatewayConfigured()) {
      return res.status(503).json({
        success: false,
        error: 'Online card and wallet checkout is not configured yet. Please select Cash on Delivery or Direct Bank Transfer.',
      });
    }

    const cfg = getGatewayConfig();
    try {
      const settingsDoc =
        (await fsGet('public_settings', 'main')) || (await fsGet('settings', 'main')) || INITIAL_SETTINGS;

      let subtotal = 0;
      const verifiedItems: Array<Record<string, unknown>> = [];
      for (const item of rawItems) {
        const qty = Math.max(1, Math.min(100, Math.round(Number(item?.quantity ?? 1))));
        const prod = item?.productId ? await fsGet('products', String(item.productId)) : null;
        const variant = Array.isArray(prod?.variants)
          ? prod.variants.find((v: any) => v.id === item.variantId) || prod.variants[0]
          : null;
        const unitPrice = variant ? Number(variant.salePrice || variant.price || 0) : Number(item?.price || 0);
        if (unitPrice <= 0) {
          return res.status(422).json({ success: false, error: 'Invalid cart item pricing.' });
        }
        const lineSubtotal = unitPrice * qty;
        subtotal += lineSubtotal;
        verifiedItems.push({
          productId: cleanStr(item?.productId, 128),
          productName: cleanStr(prod?.name || item?.productName || 'Eirvan Harvest', 200),
          variantId: cleanStr(item?.variantId, 128),
          variantWeight: cleanStr(variant?.weight || item?.weight || '', 80),
          sku: cleanStr(variant?.sku || item?.sku || '', 64),
          price: unitPrice,
          quantity: qty,
          subtotal: lineSubtotal,
          imageUrl: cleanStr(prod?.imageUrl || item?.imageUrl || '', 500),
        });
      }

      let discountAmount = 0;
      const couponCode = cleanStr(input.couponCode || '', 30)
        .toUpperCase()
        .replace(/[^A-Z0-9_\-]/g, '');
      if (couponCode) {
        const coupon = await fsGet('coupons', couponCode);
        if (coupon && coupon.isActive && subtotal >= Number(coupon.minOrderAmount || 0)) {
          const val = Number(coupon.discountValue || 0);
          discountAmount =
            coupon.discountType === 'percentage' ? Math.round((subtotal * val) / 100) : Math.min(subtotal, Math.round(val));
        }
      }

      const threshold = Number(settingsDoc.freeShippingThreshold ?? 3500);
      const stdShipping = Number(settingsDoc.standardShippingRate ?? 250);
      const shippingFee = subtotal >= threshold ? 0 : stdShipping;
      const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);

      const orderId = `ord-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const orderNumber = `ZDS-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      const trackingToken = crypto.randomBytes(16).toString('hex');
      const trackingTokenHash = crypto.createHash('sha256').update(trackingToken).digest('hex');

      const orderDoc: Record<string, unknown> = {
        id: orderId,
        orderNumber,
        customerName,
        customerPhone: rawPhone,
        normalizedPhone: customerPhone,
        city,
        province: cleanStr(input.province || 'Punjab', 50),
        address,
        items: verifiedItems,
        subtotal,
        shippingFee,
        discountAmount,
        couponCode: couponCode || '',
        totalAmount,
        paymentMethod: 'Safepay',
        paymentStatus: 'Pending',
        orderStatus: 'Pending',
        paymentProcessed: false,
        stockDeducted: false,
        stockRestored: false,
        gatewayProvider: 'safepay',
        gatewayEnvironment: cfg.environment,
        createdAt: new Date().toISOString(),
        trackingTokenHash,
      };

      await fsCreate('orders', orderId, orderDoc);

      const trackerResp = await fetchFn(`${cfg.baseUrl}/order/payments/v3/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-SFPY-MERCHANT-SECRET': cfg.v1Secret,
        },
        body: JSON.stringify({
          merchant_api_key: cfg.apiKey,
          intent: 'CYBERSOURCE',
          mode: 'payment',
          currency: 'PKR',
          amount: Math.round(totalAmount * 100),
          metadata: { order_id: orderNumber, order_doc_id: orderId },
        }),
      });
      if (!trackerResp.ok) {
        return res.status(502).json({ success: false, error: 'Unable to initialize Safepay payment session.' });
      }
      const trackerJson = (await trackerResp.json()) as Record<string, any>;
      const trackerToken = String(trackerJson?.data?.token ?? trackerJson?.data?.tracker?.token ?? '').trim();
      if (!trackerToken) {
        return res.status(502).json({ success: false, error: 'Safepay did not return a valid session tracker.' });
      }

      const tbtResp = await fetchFn(`${cfg.baseUrl}/client/passport/v1/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-SFPY-MERCHANT-SECRET': cfg.v1Secret,
        },
        body: '{}',
      });
      if (!tbtResp.ok) {
        return res.status(502).json({ success: false, error: 'Unable to authenticate hosted checkout token.' });
      }
      const tbtJson = (await tbtResp.json()) as Record<string, any>;
      const tbt = String(typeof tbtJson?.data === 'string' ? tbtJson.data : tbtJson?.data?.token ?? '').trim();
      if (!tbt) {
        return res.status(502).json({ success: false, error: 'Safepay did not return a checkout session token.' });
      }

      const redirectUrl = `${cfg.redirectBaseUrl}/track?gatewayReturn=1&ref=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(trackingToken)}`;
      const cancelUrl = `${cfg.redirectBaseUrl}/checkout?gatewayCancelled=1&ref=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(trackingToken)}`;
      const checkoutUrl = `${cfg.checkoutUrl}?${new URLSearchParams({
        env: cfg.environment,
        beacon: trackerToken,
        tbt,
        source: 'hosted',
        order_id: orderNumber,
        redirect_url: redirectUrl,
        cancel_url: cancelUrl,
      }).toString()}`;

      await fsPatch('orders', orderId, {
        gatewayTrackerToken: trackerToken,
        gatewayCheckoutUrl: checkoutUrl,
        gatewayEnvironment: cfg.environment,
      });

      const publicOrder: Record<string, unknown> = {
        ...orderDoc,
        gatewayTrackerToken: trackerToken,
      };
      delete publicOrder.trackingTokenHash;
      delete publicOrder.normalizedPhone;
      return res.status(201).json({
        success: true,
        order: publicOrder,
        checkoutUrl,
        trackerToken,
        trackingToken,
        environment: cfg.environment,
      });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({
        success: false,
        error: err?.message || 'Unable to initiate online payment.',
      });
    }
  });

  app.post('/api/payments/webhook/safepay', async (req: Request, res: Response) => {
    const rawBody =
      typeof (req as Request & { rawBody?: string }).rawBody === 'string'
        ? (req as Request & { rawBody?: string }).rawBody!
        : JSON.stringify(req.body ?? {});
    const sigHeader = String(req.headers['x-sfpy-signature'] || '');
    const tsHeader = String(req.headers['x-sfpy-timestamp'] || '');
    const eventHeader = cleanStr(req.headers['x-sfpy-event-id'] || '', 128);
    const eventTypeHeader = cleanStr(req.headers['x-sfpy-event-type'] || '', 64);

    const check = verifySafepayHmac(rawBody, sigHeader, tsHeader);
    if (!check.valid) {
      return res.status(401).json({ success: false, error: check.reason });
    }

    let payload: Record<string, any>;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return res.status(400).json({ success: false, error: 'Malformed webhook JSON payload.' });
    }

    const eventType = firstNonEmptyGatewayString(
      eventTypeHeader,
      payload?.webhook_event_type,
      payload?.event_type,
      payload?.type
    );
    const subject = payload?.subject && typeof payload.subject === 'object' ? payload.subject : {};
    const subjectPayment = subject?.payment && typeof subject.payment === 'object' ? subject.payment : {};
    const eventData = payload?.data && typeof payload.data === 'object' ? payload.data : {};
    const notification =
      eventData?.notification && typeof eventData.notification === 'object' ? eventData.notification : {};

    const trackerToken = cleanStr(
      firstNonEmptyGatewayString(
        subjectPayment.tracker,
        subjectPayment.token,
        subject.tracker,
        subject.token,
        eventData.tracker,
        notification.tracker,
        eventData.token,
        payload?.tracker,
        payload?.token
      ),
      128
    );
    const orderNumber = cleanStr(
      firstNonEmptyGatewayString(
        subjectPayment.metadata?.order_id,
        subject.metadata?.order_id,
        eventData.metadata?.order_id,
        notification.metadata?.order_id,
        eventData.order_id,
        subjectPayment.order_id,
        subject.order_id,
        payload?.order_id
      ),
      40
    ).toUpperCase();
    const eventIdRaw =
      firstNonEmptyGatewayString(eventHeader, payload?.identifier, payload?.event_id, payload?.id) ||
      crypto.createHash('sha256').update(rawBody).digest('hex');
    const eventId = VALID_DOC_ID.test(eventIdRaw)
      ? eventIdRaw
      : crypto.createHash('sha256').update(eventIdRaw).digest('hex');

    try {
      const existingEvent = await fsGet('payment_events', eventId);
      if (existingEvent) {
        return res.json({
          success: true,
          received: true,
          idempotentReplay: true,
          paymentStatus: String(existingEvent.status || 'Processed'),
        });
      }

      const page = await fsList('orders', 250);
      const order = page.documents.find(
        (o) =>
          (trackerToken && String(o.gatewayTrackerToken || '') === trackerToken) ||
          (orderNumber && String(o.orderNumber || '').toUpperCase() === orderNumber)
      );
      if (!order) {
        return res.status(404).json({ success: false, error: 'Referenced order not found.' });
      }

      const lookupTracker = trackerToken || String(order.gatewayTrackerToken || '');
      const reporterData = await fetchGatewayTracker(lookupTracker);
      const evaluation = evaluateGatewayPayload(reporterData, order, eventType);
      const updated = await applyGatewayOutcomePreview(order, evaluation, eventId, lookupTracker, eventType);

      return res.json({
        success: true,
        received: true,
        orderNumber: String(updated.orderNumber || order.orderNumber || ''),
        paymentStatus: String(updated.paymentStatus || 'Pending'),
        orderStatus: String(updated.orderStatus || 'Pending'),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Webhook processing error.' });
    }
  });

  app.get('/api/payments/status', async (req: Request, res: Response) => {
    const orderNumber = cleanStr(req.query.orderNumber ?? req.query.ref, 32).toUpperCase();
    const token = cleanStr(req.query.trackingToken ?? req.query.token, 128);
    if (!orderNumber || !token) {
      return res.status(422).json({ success: false, error: 'orderNumber and trackingToken are required.' });
    }

    try {
      const page = await fsList('orders', 250);
      let order = page.documents.find((o) => String(o.orderNumber || '').toUpperCase() === orderNumber);
      if (!order || !order.trackingTokenHash) {
        return res.status(404).json({ success: false, error: 'Order not found.' });
      }
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      if (tokenHash !== String(order.trackingTokenHash)) {
        return res.status(404).json({ success: false, error: 'Order not found.' });
      }

      if (
        order.paymentMethod === 'Safepay' &&
        (order.paymentStatus || 'Pending') === 'Pending' &&
        order.gatewayTrackerToken &&
        isGatewayConfigured()
      ) {
        try {
          const reporterData = await fetchGatewayTracker(String(order.gatewayTrackerToken));
          const evaluation = evaluateGatewayPayload(reporterData, order);
          if (evaluation.status !== 'Pending') {
            order = await applyGatewayOutcomePreview(
              order,
              evaluation,
              null,
              String(order.gatewayTrackerToken)
            );
          }
        } catch {
          // Return stored pending order safely if reporter call temporarily fails
        }
      }

      const { trackingTokenHash: _h, normalizedPhone: _p, ...cleanOrder } = order;
      return res.json({ success: true, order: cleanOrder });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Unable to verify payment status.' });
    }
  });

  // Coupons
  app.post('/api/coupons/validate', async (req: Request, res: Response) => {
    const code = cleanStr(req.body?.code || '', 30)
      .toUpperCase()
      .replace(/[^A-Z0-9_\-]/g, '');
    const subtotal = Number(req.body?.subtotal || 0);
    if (!code || !VALID_DOC_ID.test(code)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid promo code.' });
    }
    try {
      const coupon = await fsGet('coupons', code);
      if (!coupon || !coupon.isActive) {
        return res.json({ success: false, message: 'Invalid or inactive coupon code.' });
      }
      if (subtotal < Number(coupon.minOrderAmount || 0)) {
        return res.json({
          success: false,
          message: `This coupon requires a minimum cart order of Rs. ${Number(coupon.minOrderAmount).toLocaleString()}.`,
        });
      }
      const val = Number(coupon.discountValue || 0);
      const discountAmount =
        coupon.discountType === 'percentage' ? Math.round((subtotal * val) / 100) : Math.min(subtotal, Math.round(val));
      return res.json({
        success: true,
        message: `Coupon "${coupon.code}" applied successfully! You saved Rs. ${discountAmount.toLocaleString()}.`,
        coupon,
        discountAmount,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Unable to validate coupon.' });
    }
  });

  app.get('/api/coupons', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const limit = Math.max(1, Math.min(300, Number(req.query.limit || 100)));
    const pageToken = typeof req.query.pageToken === 'string' && req.query.pageToken ? req.query.pageToken : null;
    try {
      const page = await fsList('coupons', limit, pageToken, admin.token);
      return res.json({
        success: true,
        coupons: page.documents,
        nextPageToken: page.nextPageToken,
        hasMore: Boolean(page.nextPageToken),
      });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Failed to load coupons.' });
    }
  });

  app.post('/api/coupons', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const input = (req.body || {}) as Record<string, any>;
    const code = cleanStr(input.code || '', 30)
      .toUpperCase()
      .replace(/[^A-Z0-9_\-]/g, '');
    if (!code || !VALID_DOC_ID.test(code)) {
      return res.status(422).json({ success: false, error: 'Valid coupon code required.' });
    }
    const doc: Record<string, unknown> = {
      code,
      discountType: input.discountType === 'fixed' ? 'fixed' : 'percentage',
      discountValue: Math.max(1, Number(input.discountValue || 0)),
      minOrderAmount: Math.max(0, Number(input.minOrderAmount || 0)),
      isActive: Boolean(input.isActive ?? true),
      expiryDate: cleanStr(input.expiryDate || '2026-12-31', 32),
      usageCount: Math.max(0, Number(input.usageCount || 0)),
    };
    if (input.usageLimit) doc.usageLimit = Math.max(1, Number(input.usageLimit));
    try {
      await fsSet('coupons', code, doc, admin.token);
      return res.json({ success: true, coupon: doc });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Coupon save failed.' });
    }
  });

  app.patch('/api/coupons/:code/toggle', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const code = cleanStr(req.params.code, 30).toUpperCase();
    try {
      const coupon = await fsGet('coupons', code, admin.token);
      if (!coupon) return res.status(404).json({ success: false, error: 'Coupon not found.' });
      const isActive = !Boolean(coupon.isActive);
      await fsPatch('coupons', code, { isActive }, admin.token);
      return res.json({ success: true, isActive });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Coupon toggle failed.' });
    }
  });

  app.delete('/api/coupons/:code', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const code = cleanStr(req.params.code, 30).toUpperCase();
    if (!VALID_DOC_ID.test(code)) return res.status(400).json({ success: false, error: 'Invalid coupon code.' });
    try {
      await fsDelete('coupons', code, admin.token);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Coupon delete failed.' });
    }
  });

  // Reviews
  app.post('/api/reviews', async (req: Request, res: Response) => {
    const input = (req.body || {}) as Record<string, any>;
    const productId = cleanStr(input.productId, 64);
    const customerName = cleanStr(input.customerName, 100);
    const comment = cleanStr(input.comment, 1000);
    const rating = Math.round(Number(input.rating || 0));
    if (!VALID_DOC_ID.test(productId) || !customerName || !comment || rating < 1 || rating > 5) {
      return res.status(422).json({ success: false, error: 'Valid productId, name, rating, and comment required.' });
    }
    const id = `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const doc = {
      id,
      productId,
      customerName,
      city: cleanStr(input.city || 'Pakistan', 50) || 'Pakistan',
      rating,
      date: new Date().toISOString().slice(0, 10),
      comment,
      verifiedPurchase: false,
      status: 'pending',
    };
    try {
      await fsCreate('reviews', id, doc);
      return res.status(201).json({ success: true, message: 'Thank you! Your review has been submitted for moderation.', review: doc });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Review submit failed.' });
    }
  });

  app.get('/api/reviews', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const limit = Math.max(1, Math.min(300, Number(req.query.limit || 100)));
    const pageToken = typeof req.query.pageToken === 'string' && req.query.pageToken ? req.query.pageToken : null;
    try {
      const page = await fsList('reviews', limit, pageToken, admin.token);
      return res.json({
        success: true,
        reviews: page.documents,
        nextPageToken: page.nextPageToken,
        hasMore: Boolean(page.nextPageToken),
      });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Failed to load reviews.' });
    }
  });

  app.patch('/api/reviews/:id', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const id = cleanStr(req.params.id, 128);
    const status = cleanStr(req.body?.status, 20);
    if (!VALID_DOC_ID.test(id) || !['approved', 'pending', 'rejected'].includes(status)) {
      return res.status(422).json({ success: false, error: 'Valid review ID and moderation status required.' });
    }
    try {
      await fsPatch('reviews', id, { status }, admin.token);
      return res.json({ success: true, status });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Review update failed.' });
    }
  });

  app.delete('/api/reviews/:id', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const id = cleanStr(req.params.id, 128);
    if (!VALID_DOC_ID.test(id)) return res.status(400).json({ success: false, error: 'Invalid review ID.' });
    try {
      await fsDelete('reviews', id, admin.token);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Review delete failed.' });
    }
  });

  // Wholesale
  app.post('/api/wholesale', async (req: Request, res: Response) => {
    const input = (req.body || {}) as Record<string, any>;
    const id = `whl-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const doc: Record<string, unknown> = {
      id,
      createdAt: new Date().toISOString(),
      companyName: cleanStr(input.companyName, 100),
      contactName: cleanStr(input.contactName, 100),
      phone: cleanStr(input.phone, 30),
      email: cleanStr(input.email, 100),
      inquiryType: cleanStr(input.inquiryType || 'Wholesale Purchase', 40),
      estimatedQuantity: cleanStr(input.estimatedQuantity, 100),
      message: cleanStr(input.message || '', 2000),
      status: 'New',
    };
    if (input.eventDate) doc.eventDate = cleanStr(input.eventDate, 32);
    try {
      await fsCreate('wholesale_inquiries', id, doc);
      return res.status(201).json({ success: true, id });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Wholesale submit failed.' });
    }
  });

  app.get('/api/wholesale', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const limit = Math.max(1, Math.min(300, Number(req.query.limit || 100)));
    const pageToken = typeof req.query.pageToken === 'string' && req.query.pageToken ? req.query.pageToken : null;
    try {
      const page = await fsList('wholesale_inquiries', limit, pageToken, admin.token);
      return res.json({
        success: true,
        inquiries: page.documents,
        nextPageToken: page.nextPageToken,
        hasMore: Boolean(page.nextPageToken),
      });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Failed to load inquiries.' });
    }
  });

  app.patch('/api/wholesale/:id', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const id = cleanStr(req.params.id, 128);
    const status = cleanStr(req.body?.status, 30);
    if (!VALID_DOC_ID.test(id) || !['New', 'Contacted', 'Quoted', 'Converted', 'Closed'].includes(status)) {
      return res.status(422).json({ success: false, error: 'Valid inquiry ID and status required.' });
    }
    try {
      await fsPatch('wholesale_inquiries', id, { status }, admin.token);
      return res.json({ success: true, status });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Wholesale update failed.' });
    }
  });

  app.delete('/api/wholesale/:id', async (req: Request, res: Response) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const id = cleanStr(req.params.id, 128);
    if (!VALID_DOC_ID.test(id)) return res.status(400).json({ success: false, error: 'Invalid inquiry ID.' });
    try {
      await fsDelete('wholesale_inquiries', id, admin.token);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({ success: false, error: err?.message || 'Wholesale delete failed.' });
    }
  });
}
