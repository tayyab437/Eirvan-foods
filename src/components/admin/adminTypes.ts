export type AdminTabId =
  | 'analytics'
  | 'products'
  | 'categories'
  | 'orders'
  | 'completed-orders'
  | 'returns'
  | 'customers'
  | 'wholesale'
  | 'inventory'
  | 'coupons'
  | 'shahi-mix'
  | 'reviews'
  | 'settings'
  | 'ionos';

export interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
  action: () => Promise<void> | void;
}

export interface MediaUploadFeedback {
  type: 'success' | 'error';
  text: string;
}

export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isSafeCatalogImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/');
}

export function triggerDownloadFile(content: string, filename: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
