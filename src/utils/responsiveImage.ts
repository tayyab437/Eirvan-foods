export const STAGE1_OPTIMIZED_IMAGE_BASES = [
  'balochistan_chilgoza_pines_1796730537283',
  'cashews_pistachios_roast_1796730538608',
  'gilgit_walnut_kernels_1796730537329',
  'kashmiri_mamra_almonds_1796730536864',
  'madinah_ajwa_dates_1796730537259',
  'pinewood_gift_chest_1796730537579',
] as const;

const STAGE1_BASE_SET = new Set<string>(STAGE1_OPTIMIZED_IMAGE_BASES);

const SITE_ASSETS_ORIGIN_RE = /^https?:\/\/(?:www\.)?eirvanfoods\.com(\/assets\/images\/.+)$/i;
const STAGE1_ASSET_RE = /^\/assets\/images\/([a-z0-9_]+?)(?:_(?:480w|800w|opt))?\.(jpg|jpeg|webp)$/i;
const HERO_MOBILE_PATH = '/assets/images/hero_mediterranean_pantry_mobile.webp';
const HERO_DESKTOP_PATH = '/assets/images/hero_mediterranean_pantry_1794054052086.webp';
const HERO_FALLBACK_JPG_PATH = '/assets/images/hero_mediterranean_pantry_1794054052086.jpg';

export interface ResponsiveImageSpec {
  imgSrc: string;
  webpSrcSet: string | null;
  isStage1Optimized: boolean;
  canonicalBase: string | null;
}

/**
 * Normalizes known canonical eirvanfoods.com/assets/images URLs to local root-relative paths
 * without touching uploaded /uploads/products Media or third-party URLs.
 */
export function normalizeLocalAssetPath(rawSrc?: string | null): string {
  const trimmed = (rawSrc || '').trim();
  if (!trimmed) return '';
  const originMatch = trimmed.match(SITE_ASSETS_ORIGIN_RE);
  if (originMatch) {
    return originMatch[1];
  }
  return trimmed;
}

/**
 * Resolves Stage 1 optimized <picture> WebP srcset (_480w.webp, _800w.webp, .webp)
 * and optimized JPEG fallback (_opt.jpg) for allowlisted assets while preserving
 * all non-Stage-1 URLs (uploads, powders, lifestyle scenes) verbatim.
 */
export function resolveResponsiveImage(
  rawSrc: string | undefined | null,
  fallbackSrc: string
): ResponsiveImageSpec {
  const normalized = normalizeLocalAssetPath(rawSrc) || normalizeLocalAssetPath(fallbackSrc);
  const stage1Match = normalized.match(STAGE1_ASSET_RE);

  if (stage1Match) {
    const base = stage1Match[1];
    if (STAGE1_BASE_SET.has(base)) {
      return {
        imgSrc: `/assets/images/${base}_opt.jpg`,
        webpSrcSet: `/assets/images/${base}_480w.webp 480w, /assets/images/${base}_800w.webp 800w, /assets/images/${base}.webp 1200w`,
        isStage1Optimized: true,
        canonicalBase: base,
      };
    }
  }

  if (
    normalized === HERO_DESKTOP_PATH ||
    normalized === HERO_MOBILE_PATH ||
    normalized === HERO_FALLBACK_JPG_PATH
  ) {
    return {
      imgSrc: HERO_FALLBACK_JPG_PATH,
      webpSrcSet: `${HERO_MOBILE_PATH} 480w, ${HERO_DESKTOP_PATH} 720w`,
      isStage1Optimized: false,
      canonicalBase: 'hero_mediterranean_pantry_1794054052086',
    };
  }

  return {
    imgSrc: normalized || fallbackSrc,
    webpSrcSet: null,
    isStage1Optimized: false,
    canonicalBase: null,
  };
}
