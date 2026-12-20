import { StoreSettings } from '../types';

export const AUTHORITATIVE_CONTACT = {
  phone: '+92 317 6369458',
  whatsapp: '+92 317 6369458',
  email: 'eirvanfoods@gmail.com',
  address: 'Sahowari, Mughalpura, Lahore, Pakistan',
  canonicalWebsite: 'https://www.eirvanfoods.com',
  telHref: 'tel:+923176369458',
  whatsappHref: 'https://wa.me/923176369458',
  emailHref: 'mailto:eirvanfoods@gmail.com',
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RETIRED_LEGACY_PHONE_DIGITS = new Set([
  '924235789120',
  '04235789120',
  '4235789120',
  '923008472911',
  '03008472911',
  '3008472911',
]);

function isRetiredLegacyEmail(email: string): boolean {
  const lower = email.toLowerCase();
  return lower.endsWith('@zauqesehat.pk');
}

function extractPakistanLocalTenDigits(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00923') && digits.length === 14) {
    return digits.slice(4);
  }
  if (digits.startsWith('923') && digits.length === 12) {
    return digits.slice(2);
  }
  if (digits.startsWith('03') && digits.length === 11) {
    return digits.slice(1);
  }
  if (digits.startsWith('3') && digits.length === 10) {
    return digits;
  }
  return null;
}

export function formatContactPhone(
  raw: unknown,
  fallback: string = AUTHORITATIVE_CONTACT.phone
): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  const digits = trimmed.replace(/\D/g, '');
  if (RETIRED_LEGACY_PHONE_DIGITS.has(digits)) {
    return fallback;
  }

  const localTen = extractPakistanLocalTenDigits(trimmed);
  if (localTen) {
    return `+92 ${localTen.slice(0, 3)} ${localTen.slice(3)}`;
  }

  return trimmed;
}

export function normalizeContactEmail(
  raw: unknown,
  fallback: string = AUTHORITATIVE_CONTACT.email
): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || !EMAIL_PATTERN.test(trimmed) || isRetiredLegacyEmail(trimmed)) {
    return fallback;
  }
  return trimmed;
}

export function toTelHref(phone: unknown): string {
  const formatted = formatContactPhone(phone, AUTHORITATIVE_CONTACT.phone);
  const localTen = extractPakistanLocalTenDigits(formatted);
  if (localTen) {
    return `tel:+92${localTen}`;
  }
  const clean = formatted.replace(/[^0-9+]/g, '');
  return clean ? `tel:${clean}` : AUTHORITATIVE_CONTACT.telHref;
}

export function toWhatsAppDigits(whatsapp: unknown): string {
  const formatted = formatContactPhone(whatsapp, AUTHORITATIVE_CONTACT.whatsapp);
  const localTen = extractPakistanLocalTenDigits(formatted);
  if (localTen) {
    return `92${localTen}`;
  }
  const digits = formatted.replace(/\D/g, '');
  return digits || '923176369458';
}

export function toWhatsAppHref(whatsapp: unknown, prefillText?: string): string {
  const baseUrl = `https://wa.me/${toWhatsAppDigits(whatsapp)}`;
  if (prefillText && prefillText.trim()) {
    return `${baseUrl}?text=${encodeURIComponent(prefillText.trim())}`;
  }
  return baseUrl;
}

export function toMailtoHref(email: unknown): string {
  return `mailto:${normalizeContactEmail(email, AUTHORITATIVE_CONTACT.email)}`;
}

export interface ResolvedStoreContactInfo {
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  telHref: string;
  whatsappHref: string;
  emailHref: string;
  buildWhatsAppHref: (prefillText?: string) => string;
}

export function getStoreContactInfo(
  settings?: Partial<StoreSettings> | null
): ResolvedStoreContactInfo {
  const phone = formatContactPhone(settings?.contactPhone, AUTHORITATIVE_CONTACT.phone);
  const whatsapp = formatContactPhone(settings?.whatsappNumber, AUTHORITATIVE_CONTACT.whatsapp);
  const email = normalizeContactEmail(settings?.contactEmail, AUTHORITATIVE_CONTACT.email);

  return {
    phone,
    whatsapp,
    email,
    address: AUTHORITATIVE_CONTACT.address,
    telHref: toTelHref(phone),
    whatsappHref: toWhatsAppHref(whatsapp),
    emailHref: toMailtoHref(email),
    buildWhatsAppHref: (prefillText?: string) => toWhatsAppHref(whatsapp, prefillText),
  };
}

function normalizeStoreBrand(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || /zauq[\s\-]*e[\s\-]*sehat/i.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

function normalizeBankName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || /meezan\s+bank\s+limited/i.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

export function sanitizePublicStoreSettings(
  raw: Record<string, unknown> | null | undefined,
  base: StoreSettings
): StoreSettings {
  const fallbackPhone = formatContactPhone(base.contactPhone, AUTHORITATIVE_CONTACT.phone);
  const fallbackWhatsapp = formatContactPhone(base.whatsappNumber, AUTHORITATIVE_CONTACT.whatsapp);
  const fallbackEmail = normalizeContactEmail(base.contactEmail, AUTHORITATIVE_CONTACT.email);
  const baseBank = {
    bankName: normalizeBankName(base.bankDetails.bankName, 'Meezan Bank'),
    accountTitle: normalizeStoreBrand(base.bankDetails.accountTitle, 'Eirvan Foods'),
    accountNumber: base.bankDetails.accountNumber,
    iban: base.bankDetails.iban,
  };

  if (!raw || typeof raw !== 'object') {
    return {
      ...base,
      storeName: normalizeStoreBrand(base.storeName, 'Eirvan Foods'),
      contactPhone: fallbackPhone,
      whatsappNumber: fallbackWhatsapp,
      contactEmail: fallbackEmail,
      bankDetails: baseBank,
    };
  }

  const rawBank =
    raw.bankDetails && typeof raw.bankDetails === 'object'
      ? (raw.bankDetails as Record<string, unknown>)
      : undefined;

  return {
    storeName: normalizeStoreBrand(raw.storeName, normalizeStoreBrand(base.storeName, 'Eirvan Foods')),
    tagline:
      typeof raw.tagline === 'string' && raw.tagline.trim()
        ? raw.tagline
        : base.tagline,
    contactPhone: formatContactPhone(raw.contactPhone, fallbackPhone),
    whatsappNumber: formatContactPhone(raw.whatsappNumber, fallbackWhatsapp),
    contactEmail: normalizeContactEmail(raw.contactEmail, fallbackEmail),
    freeShippingThreshold:
      typeof raw.freeShippingThreshold === 'number' && Number.isFinite(raw.freeShippingThreshold)
        ? Math.max(0, raw.freeShippingThreshold)
        : base.freeShippingThreshold,
    standardShippingRate:
      typeof raw.standardShippingRate === 'number' && Number.isFinite(raw.standardShippingRate)
        ? Math.max(0, raw.standardShippingRate)
        : base.standardShippingRate,
    codEnabled:
      typeof raw.codEnabled === 'boolean' ? raw.codEnabled : base.codEnabled,
    onlinePaymentEnabled:
      typeof raw.onlinePaymentEnabled === 'boolean'
        ? raw.onlinePaymentEnabled
        : Boolean(base.onlinePaymentEnabled),
    announcementBarMessage:
      typeof raw.announcementBarMessage === 'string'
        ? raw.announcementBarMessage
        : base.announcementBarMessage,
    announcementActive:
      typeof raw.announcementActive === 'boolean'
        ? raw.announcementActive
        : base.announcementActive,
    bankDetails: {
      bankName: normalizeBankName(rawBank?.bankName, baseBank.bankName),
      accountTitle: normalizeStoreBrand(rawBank?.accountTitle, baseBank.accountTitle),
      accountNumber:
        rawBank && typeof rawBank.accountNumber === 'string' && rawBank.accountNumber.trim()
          ? rawBank.accountNumber
          : baseBank.accountNumber,
      iban:
        rawBank && typeof rawBank.iban === 'string' && rawBank.iban.trim()
          ? rawBank.iban
          : baseBank.iban,
    },
  };
}
