import { AUTHORITATIVE_CONTACT, toWhatsAppHref } from './storeSettings';

export interface ProductWhatsAppOrderParams {
  productName: string;
  productSlug: string;
  price?: number | null;
  quantity?: number;
  variantWeight?: string | null;
  variantSku?: string | null;
  inStock?: boolean;
  pageUrl?: string;
}

export interface ShahiBoxWhatsAppOrderParams {
  boxName: string;
  ribbonColor: string;
  occasion: string;
  recipient?: string;
  giftCardMessage?: string;
  fillings: Array<{
    name: string;
    weight: string;
    weightGrams: number;
    price: number;
  }>;
  totalWeightGrams: number;
  totalPrice: number;
  pageUrl?: string;
}

export interface CustomMixWhatsAppOrderParams {
  mixTitle: string;
  items: Array<{
    name: string;
    weightLabel: string;
    weightGrams: number;
    price: number;
  }>;
  totalWeightGrams: number;
  totalPrice: number;
  instructions?: string;
  pageUrl?: string;
}

export function resolveStorefrontPageUrl(relativePath: string, explicitHref?: string): string {
  if (explicitHref && explicitHref.trim()) {
    return explicitHref.trim();
  }
  if (typeof window !== 'undefined' && window.location && window.location.href) {
    return window.location.href;
  }
  const normalizedPath = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  return `${AUTHORITATIVE_CONTACT.canonicalWebsite}${normalizedPath}`;
}

export function buildProductWhatsAppOrderMessage(params: ProductWhatsAppOrderParams): string {
  const safeQty = Number.isFinite(params.quantity) && (params.quantity ?? 0) > 0 ? Math.floor(params.quantity!) : 1;
  const pageUrl = resolveStorefrontPageUrl(`/product/${params.productSlug}`, params.pageUrl);
  const priceLabel =
    typeof params.price === 'number' && Number.isFinite(params.price) && params.price > 0
      ? `Rs. ${params.price.toLocaleString()}`
      : 'Price on inquiry';
  const subtotalLabel =
    typeof params.price === 'number' && Number.isFinite(params.price) && params.price > 0
      ? `Rs. ${(params.price * safeQty).toLocaleString()}`
      : 'To be confirmed';

  const lines = [
    'Assalam-o-Alaikum Eirvan Foods! I would like to place an order on WhatsApp:',
    `Product: ${params.productName}`,
  ];

  if (params.variantWeight) {
    lines.push(`Weight / Variant: ${params.variantWeight}`);
  }
  if (params.variantSku) {
    lines.push(`SKU: ${params.variantSku}`);
  }

  lines.push(`Price (each): ${priceLabel}`);
  lines.push(`Quantity: ${safeQty}`);
  lines.push(`Estimated Subtotal: ${subtotalLabel}`);

  if (params.inStock === false) {
    lines.push('Availability Note: Currently showing restocking online — please confirm next batch availability.');
  }

  lines.push(`Product Page: ${pageUrl}`);
  return lines.join('\n');
}

export function buildProductWhatsAppOrderHref(
  whatsappNumber: unknown,
  params: ProductWhatsAppOrderParams
): string {
  return toWhatsAppHref(whatsappNumber, buildProductWhatsAppOrderMessage(params));
}

export function buildShahiBoxWhatsAppOrderMessage(params: ShahiBoxWhatsAppOrderParams): string {
  const pageUrl = resolveStorefrontPageUrl('/gift-builder', params.pageUrl);
  const fillingSummary =
    params.fillings.length > 0
      ? params.fillings.map((f) => `${f.name} (${f.weight})`).join(', ')
      : 'Custom selection in progress';

  const lines = [
    'Assalam-o-Alaikum Eirvan Foods! I would like to order a Custom Shahi Gift Box on WhatsApp:',
    `Outer Box: ${params.boxName}`,
    `Fillings: ${fillingSummary}`,
    `Total Net Weight: ${params.totalWeightGrams}g`,
    `Estimated Total Price: Rs. ${Math.max(0, params.totalPrice).toLocaleString()}`,
    `Ribbon: ${params.ribbonColor} | Occasion: ${params.occasion}`,
  ];

  if (params.recipient && params.recipient.trim()) {
    lines.push(`Recipient: ${params.recipient.trim()}`);
  }
  if (params.giftCardMessage && params.giftCardMessage.trim()) {
    lines.push(`Card Message: ${params.giftCardMessage.trim()}`);
  }

  lines.push(`Builder Page: ${pageUrl}`);
  return lines.join('\n');
}

export function buildShahiBoxWhatsAppOrderHref(
  whatsappNumber: unknown,
  params: ShahiBoxWhatsAppOrderParams
): string {
  return toWhatsAppHref(whatsappNumber, buildShahiBoxWhatsAppOrderMessage(params));
}

export function buildCustomMixWhatsAppOrderMessage(params: CustomMixWhatsAppOrderParams): string {
  const pageUrl = resolveStorefrontPageUrl('/custom-mix', params.pageUrl);
  const itemSummary =
    params.items.length > 0
      ? params.items.map((item) => `${item.name} (${item.weightLabel})`).join(', ')
      : 'Bespoke pantry selection in progress';

  const lines = [
    'Assalam-o-Alaikum Eirvan Foods! I would like to order a Custom Pantry Mix on WhatsApp:',
    `Custom Mix Name: ${params.mixTitle.trim() || 'My Custom Pantry Super Mix'}`,
    `Selected Ingredients: ${itemSummary}`,
    `Total Net Weight: ${params.totalWeightGrams}g`,
    `Estimated Subtotal: Rs. ${Math.max(0, params.totalPrice).toLocaleString()}`,
  ];

  if (params.instructions && params.instructions.trim()) {
    lines.push(`Packaging Instructions: ${params.instructions.trim()}`);
  }

  lines.push(`Builder Page: ${pageUrl}`);
  return lines.join('\n');
}

export function buildCustomMixWhatsAppOrderHref(
  whatsappNumber: unknown,
  params: CustomMixWhatsAppOrderParams
): string {
  return toWhatsAppHref(whatsappNumber, buildCustomMixWhatsAppOrderMessage(params));
}
