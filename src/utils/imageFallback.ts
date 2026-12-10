import React from 'react';

export const LOCAL_FALLBACK_IMAGES = {
  mixed: '/assets/images/hero_mediterranean_pantry_1794054052086.webp',
  nuts: '/assets/images/kashmiri_mamra_almonds_1796730536864.jpg',
  powders: '/assets/images/dry_fruit_powders_culinary_1794054053020.webp',
  'dates-raisins': '/assets/images/madinah_ajwa_dates_1796730537259.jpg',
  'gift-boxes': '/assets/images/luxury_olive_gift_box_1794054054136.webp',
  pine: '/assets/images/pinewood_gift_chest_1796730537579.jpg',
  walnuts: '/assets/images/gilgit_walnut_kernels_1796730537329.jpg',
  chilgoza: '/assets/images/balochistan_chilgoza_pines_1796730537283.jpg',
  cashews: '/assets/images/cashews_pistachios_roast_1796730538608.jpg',
  story: '/assets/images/editorial_brand_story_1794054052483.webp',
} as const;

export function getCategoryFallbackImage(category?: string): string {
  switch (category) {
    case 'nuts':
      return LOCAL_FALLBACK_IMAGES.nuts;
    case 'powders':
      return LOCAL_FALLBACK_IMAGES.powders;
    case 'dates-raisins':
      return LOCAL_FALLBACK_IMAGES['dates-raisins'];
    case 'gift-boxes':
      return LOCAL_FALLBACK_IMAGES['gift-boxes'];
    case 'mixed':
    default:
      return LOCAL_FALLBACK_IMAGES.mixed;
  }
}

export function handleImageError(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallbackUrl: string = LOCAL_FALLBACK_IMAGES.mixed
): void {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === 'true') {
    return;
  }
  img.dataset.fallbackApplied = 'true';
  img.src = fallbackUrl;
}
