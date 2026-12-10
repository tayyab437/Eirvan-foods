import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

const CANONICAL_ORIGIN = 'https://www.eirvanfoods.com';
const DEFAULT_TITLE = 'Eirvan Foods® - Natural Goodness • Better Tomorrow';
const DEFAULT_DESCRIPTION =
  'Eirvan Foods - Premium single-origin dry fruits, wholesome nuts, stone-ground powders, and artisan gift hampers delivered nationwide across Pakistan.';
const DEFAULT_IMAGE = `${CANONICAL_ORIGIN}/assets/images/hero_mediterranean_pantry_1794054052086.webp`;

const ROUTE_META: Record<
  string,
  { title: string; description: string; robots?: string; canonicalPath?: string; crumbLabel?: string }
> = {
  '/': {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalPath: '/',
  },
  '/shop': {
    title: 'Shop Pure Mountain Harvests | Eirvan Foods®',
    description:
      'Explore single-origin Kashmiri Mamra almonds, Gilgit walnuts, cold stone-ground Panjiri powders, and Madinah Ajwa dates.',
    canonicalPath: '/shop',
    crumbLabel: 'Pantry',
  },
  '/gift-builder': {
    title: 'Artisan Gift Box Builder | Eirvan Foods®',
    description:
      'Design a bespoke pinewood or olive linen dry fruit gift hamper with custom calligraphy card and ribbon.',
    canonicalPath: '/gift-builder',
    crumbLabel: 'Gift Box Studio',
  },
  '/custom-mix': {
    title: 'Custom Shahi Mix Builder | Eirvan Foods®',
    description:
      'Craft your personal nutrient-dense Shahi dry fruit blend by selecting single-origin nuts, seeds, and compartment boxes.',
    canonicalPath: '/custom-mix',
    crumbLabel: 'Custom Shahi Mix',
  },
  '/select-ingredients': {
    title: 'Custom Shahi Mix Builder | Eirvan Foods®',
    description:
      'Craft your personal nutrient-dense Shahi dry fruit blend by selecting single-origin nuts, seeds, and compartment boxes.',
    robots: 'noindex, follow',
    canonicalPath: '/custom-mix',
    crumbLabel: 'Custom Shahi Mix',
  },
  '/wholesale': {
    title: 'Corporate Gifting & Wholesale Orders | Eirvan Foods®',
    description:
      'Partner with Eirvan Foods® for bulk wholesale dry fruit sourcing and bespoke corporate gifting across Pakistan.',
    canonicalPath: '/wholesale',
    crumbLabel: 'Wholesale & Corporate',
  },
  '/blog': {
    title: 'Sourcing Chronicles & Harvest Journal | Eirvan Foods®',
    description:
      'Stories from the mountain valleys of Kashmir, Gilgit-Baltistan, Balochistan, and Madinah harvests.',
    canonicalPath: '/blog',
    crumbLabel: 'Sourcing Chronicles',
  },
  '/track': {
    title: 'Track Your Order | Eirvan Foods®',
    description:
      'Check real-time dispatch and nationwide courier delivery status for your Eirvan Foods order.',
    canonicalPath: '/track',
    crumbLabel: 'Order Tracking',
  },
  '/checkout': {
    title: 'Checkout | Eirvan Foods®',
    description: 'Complete your Eirvan Foods order with Cash on Delivery or Direct Bank Transfer.',
    robots: 'noindex, nofollow',
    canonicalPath: '/checkout',
  },
  '/admin': {
    title: 'Staff Portal | Eirvan Foods®',
    description: 'Protected Eirvan Foods staff operations portal.',
    robots: 'noindex, nofollow',
    canonicalPath: '/admin',
  },
};

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function toAbsoluteUrl(urlOrPath: string): string {
  if (!urlOrPath) return DEFAULT_IMAGE;
  if (urlOrPath.startsWith('https://') || urlOrPath.startsWith('http://')) {
    return urlOrPath;
  }
  const normalized = urlOrPath.startsWith('/') ? urlOrPath : `/${urlOrPath}`;
  return `${CANONICAL_ORIGIN}${normalized}`;
}

function buildBreadcrumbSchema(items: { name: string; item: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: entry.name,
      item: entry.item,
    })),
  };
}

export const RouteSeoManager: React.FC = () => {
  const { pathname } = useLocation();
  const { products, categoriesList } = useStore();

  useEffect(() => {
    const cleanPath = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/';
    let title = DEFAULT_TITLE;
    let description = DEFAULT_DESCRIPTION;
    let robots = 'index, follow';
    let canonicalUrl = `${CANONICAL_ORIGIN}${cleanPath}`;
    let ogImage = DEFAULT_IMAGE;
    let ogType = 'website';
    const graphNodes: Record<string, unknown>[] = [];

    const exact = ROUTE_META[cleanPath];
    if (exact) {
      title = exact.title;
      description = exact.description;
      if (exact.robots) robots = exact.robots;
      canonicalUrl = `${CANONICAL_ORIGIN}${exact.canonicalPath || cleanPath}`;
      if (exact.crumbLabel) {
        graphNodes.push(
          buildBreadcrumbSchema([
            { name: 'Home', item: `${CANONICAL_ORIGIN}/` },
            { name: exact.crumbLabel, item: canonicalUrl },
          ])
        );
      }
    } else if (cleanPath.startsWith('/shop/')) {
      const catId = decodeURIComponent(cleanPath.slice('/shop/'.length));
      const cat = categoriesList.find((c) => c.id === catId);
      const label =
        cat?.name || catId.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
      title = `${label} | Eirvan Foods®`;
      description =
        cat?.description ||
        `Shop single-origin ${label} delivered fresh across Pakistan by Eirvan Foods®.`;
      canonicalUrl = `${CANONICAL_ORIGIN}/shop/${encodeURIComponent(catId)}`;
      graphNodes.push(
        buildBreadcrumbSchema([
          { name: 'Home', item: `${CANONICAL_ORIGIN}/` },
          { name: 'Pantry', item: `${CANONICAL_ORIGIN}/shop` },
          { name: label, item: canonicalUrl },
        ])
      );
    } else if (cleanPath.startsWith('/product/')) {
      const slug = decodeURIComponent(cleanPath.slice('/product/'.length));
      const product = products.find((p) => p.slug === slug);
      if (product) {
        title = `${product.name} | Eirvan Foods®`;
        description = product.shortDescription || product.description.slice(0, 155);
        canonicalUrl = `${CANONICAL_ORIGIN}/product/${encodeURIComponent(product.slug)}`;
        ogImage = toAbsoluteUrl(product.imageUrl);
        ogType = 'product';

        const prices = product.variants.map((v) => v.salePrice || v.price).filter((p) => p > 0);
        const lowPrice = prices.length ? Math.min(...prices) : 0;
        const highPrice = prices.length ? Math.max(...prices) : 0;
        const primarySku = product.variants?.[0]?.sku;

        graphNodes.push(
          buildBreadcrumbSchema([
            { name: 'Home', item: `${CANONICAL_ORIGIN}/` },
            { name: 'Pantry', item: `${CANONICAL_ORIGIN}/shop` },
            {
              name: product.categoryLabel || product.category,
              item: `${CANONICAL_ORIGIN}/shop/${encodeURIComponent(product.category)}`,
            },
            { name: product.name, item: canonicalUrl },
          ])
        );

        const productNode: Record<string, unknown> = {
          '@type': 'Product',
          name: product.name,
          description: product.shortDescription || product.description,
          image: [ogImage],
          ...(primarySku ? { sku: primarySku } : {}),
          brand: {
            '@type': 'Brand',
            name: 'Eirvan Foods',
          },
          category: product.categoryLabel || product.category,
          url: canonicalUrl,
          offers: {
            '@type': prices.length > 1 ? 'AggregateOffer' : 'Offer',
            priceCurrency: 'PKR',
            ...(prices.length > 1
              ? { lowPrice, highPrice, offerCount: prices.length }
              : { price: lowPrice }),
            availability: product.inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            url: canonicalUrl,
          },
        };

        if (product.reviewCount > 0 && product.rating > 0) {
          productNode.aggregateRating = {
            '@type': 'AggregateRating',
            ratingValue: Number(product.rating.toFixed(1)),
            reviewCount: product.reviewCount,
          };
        }

        graphNodes.push(productNode);
      } else {
        title = 'Harvest Item | Eirvan Foods®';
        robots = 'noindex, follow';
      }
    }

    document.title = title;
    upsertMetaTag('name', 'description', description);
    upsertMetaTag('name', 'robots', robots);
    upsertMetaTag('property', 'og:title', title);
    upsertMetaTag('property', 'og:description', description);
    upsertMetaTag('property', 'og:type', ogType);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:image', ogImage);
    upsertMetaTag('name', 'twitter:image', ogImage);
    upsertCanonicalLink(canonicalUrl);

    const existingScript = document.getElementById('eirvan-route-jsonld');
    if (graphNodes.length > 0) {
      const payload = {
        '@context': 'https://schema.org',
        '@graph': graphNodes,
      };
      const script = existingScript || document.createElement('script');
      script.id = 'eirvan-route-jsonld';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(payload);
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [pathname, products, categoriesList]);

  return null;
};
