import React, { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { CategoryGrid } from './components/CategoryGrid';
import { ProductCard } from './components/ProductCard';
import { UnboxingGallery } from './components/UnboxingGallery';
import { RouteSeoManager } from './components/RouteSeoManager';
import { ProductPageView } from './components/ProductPageView';
import { Routes, Route, useLocation, useParams, useNavigate, useSearchParams, Navigate } from 'react-router-dom';
import { LOCAL_FALLBACK_IMAGES, handleImageError } from './utils/imageFallback';
import { getStoreContactInfo } from './utils/storeSettings';
import { Product } from './types';

const CartDrawer = lazy(() => import('./components/CartDrawer').then(m => ({ default: m.CartDrawer })));
const WishlistDrawer = lazy(() => import('./components/WishlistDrawer').then(m => ({ default: m.WishlistDrawer })));
const WhatsAppButton = lazy(() => import('./components/WhatsAppButton').then(m => ({ default: m.WhatsAppButton })));
const GiftBoxBuilder = lazy(() => import('./components/GiftBoxBuilder').then(m => ({ default: m.GiftBoxBuilder })));
const AiImageStudio = lazy(() => import('./components/AiImageStudio').then(m => ({ default: m.AiImageStudio })));
const AiSommelierChat = lazy(() => import('./components/AiSommelierChat').then(m => ({ default: m.AiSommelierChat })));
const CheckoutView = lazy(() => import('./components/CheckoutView').then(m => ({ default: m.CheckoutView })));
const OrderTrackingView = lazy(() => import('./components/OrderTrackingView').then(m => ({ default: m.OrderTrackingView })));
const BlogView = lazy(() => import('./components/BlogView').then(m => ({ default: m.BlogView })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const CustomMixBuilder = lazy(() => import('./components/CustomMixBuilder').then(m => ({ default: m.CustomMixBuilder })));
const WholesaleForm = lazy(() => import('./components/WholesaleForm'));
const GiftWizard = lazy(() => import('./components/GiftWizard'));

import {
  Sparkles,
  Gift,
  ArrowRight,
  ChevronDown,
  Search,
  SlidersHorizontal,
  X,
  Phone,
  MessageCircle,
  Mail,
} from 'lucide-react';

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

function getProductPrimaryPrice(product: Product): number {
  const firstVariant = product.variants?.[0];
  if (!firstVariant) return 0;
  return firstVariant.salePrice || firstVariant.price;
}

const HOME_FAQS = [
  {
    q: 'How do you guarantee freshness during nationwide shipment across Pakistan?',
    a: 'All mountain harvests and stone-ground powders are packed inside food-grade vacuum-sealed pouches, matte tins, or airtight amber glass jars equipped with food-safe oxygen absorbers.',
  },
  {
    q: 'What is the delivery timeline for Lahore, Islamabad, Karachi, and other cities?',
    a: 'Orders within Lahore and Islamabad/Rawalpindi typically arrive within 24 to 48 hours. Nationwide deliveries across Karachi, Peshawar, Multan, Faisalabad, and regional districts arrive in 2 to 4 business days.',
  },
  {
    q: 'Which payment methods are accepted?',
    a: 'We support Cash on Delivery (COD) nationwide and Direct Bank Transfer / Instant Mobile IBAN Settlement via Meezan Bank.',
  },
  {
    q: 'What is the difference between Kashmiri Mamra and standard commercial almonds?',
    a: 'Kashmiri Mamra is grown traditionally without chemical bleaching or steam pasteurization, preserving roughly 50%+ natural almond oil and richer riboflavin content.',
  },
];

const HomeView: React.FC = () => {
  const { products, settings, setIsGiftWizardOpen } = useStore();
  const contact = getStoreContactInfo(settings);
  const bestSellers = products.filter((p) => p.bestSeller);
  const displayProducts = bestSellers.length > 0 ? bestSellers.slice(0, 4) : products.slice(0, 4);
  const navigate = useNavigate();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <div className="space-y-20 sm:space-y-26 w-full max-w-full overflow-x-hidden">
      <HeroSection />
      <CategoryGrid />

      {/* Featured Harvests */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 pb-4 border-b border-[#E3DBCD] gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#478A33] mb-1.5">
              Curated Winter Selection
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F354D]">
              Most Cherished Winter Harvests
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="text-xs uppercase tracking-[0.16em] font-bold text-[#0F354D] hover:text-[#478A33] flex items-center space-x-1.5 transition-colors cursor-pointer group self-start sm:self-auto"
          >
            <span>Explore Full Collection</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-7">
          {displayProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Origin Story */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-6 relative">
            <div className="aspect-4/3 sm:aspect-5/4 rounded-2xl overflow-hidden border border-[#E3DBCD] shadow-md bg-white">
              <img
                src={LOCAL_FALLBACK_IMAGES.story}
                alt="Artisanal hands selecting sun-cured nuts and dates on olive wood"
                onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES.mixed)}
                className="w-full h-full object-cover hover:scale-102 transition-transform duration-700"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#478A33] mb-2">
                Single-Origin Provenance
              </p>
              <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#0F354D] leading-tight">
                A Little Closer to Nature.
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#15222E] leading-relaxed">
              From the sun-drenched terraced groves of Gilgit and Swat to the ancient orchards of Kashmir and the palm oases of Madinah, our harvests are gathered with patience and reverence.
            </p>
            <p className="text-sm text-[#526372] leading-relaxed">
              We let pure mountain earth, glacial streams, and unhurried sunshine speak for themselves—free from chemical bleaching, sulfur sprays, or synthetic glosses.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E3DBCD]">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#0F354D]">100% Single-Origin</h3>
                <p className="text-xs text-[#526372] mt-1">Harvested from verified mountain micro-groves.</p>
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#0F354D]">Zero Bleach</h3>
                <p className="text-xs text-[#526372] mt-1">Raw natural shell color and intact essential oils.</p>
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#0F354D]">Cold Milled</h3>
                <p className="text-xs text-[#526372] mt-1">Stone-ground Panjiri kept below 35°C for natural richness.</p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/blog')}
                className="inline-flex items-center space-x-2 text-xs uppercase tracking-[0.16em] font-bold text-[#0F354D] hover:text-[#478A33] transition-colors cursor-pointer group"
              >
                <span>Read The Sourcing Chronicles</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Stone-Ground Powders Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#E3DBCD] rounded-2xl p-6 sm:p-12 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center shadow-xs">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#478A33] mb-2">
                Culinary &amp; Restorative Blends
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#0F354D] leading-tight">
                Goodness, Made Versatile.
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#526372] leading-relaxed">
              Stone-ground dry fruit powders offer a gentle, nutrient-dense way to enrich daily nourishment—whisked into warm morning cardamom milk, folded into wholewheat doughs, or prepared for toddlers and elders.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-4 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl">
                <h3 className="font-serif text-lg font-semibold text-[#0F354D]">Morning Vitality</h3>
                <p className="text-xs text-[#526372] mt-1.5 leading-relaxed">
                  Stirred into warm saffron almond milk for natural sustained stamina.
                </p>
              </div>
              <div className="p-4 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl">
                <h3 className="font-serif text-lg font-semibold text-[#0F354D]">Toddler Nutrition</h3>
                <p className="text-xs text-[#526372] mt-1.5 leading-relaxed">
                  Micro-milled nuts and seeds with zero refined sugar or fillers.
                </p>
              </div>
              <div className="p-4 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl">
                <h3 className="font-serif text-lg font-semibold text-[#0F354D]">Culinary Dusting</h3>
                <p className="text-xs text-[#526372] mt-1.5 leading-relaxed">
                  Artisan pistachio and cashew finish over halwas and yogurts.
                </p>
              </div>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/shop/powders')}
                className="px-7 py-3.5 bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] text-xs font-bold uppercase tracking-[0.16em] rounded-xl transition-all cursor-pointer shadow-xs inline-flex items-center space-x-2"
              >
                <span>Explore Stone-Ground Powders</span>
                <ArrowRight className="w-4 h-4 text-[#5AA343]" />
              </button>
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-4/3 sm:aspect-square rounded-2xl overflow-hidden border border-[#E3DBCD] shadow-sm bg-[#F1ECE2]">
              <img
                src={LOCAL_FALLBACK_IMAGES.powders}
                alt="Golden stone-ground dry fruit powder dusting a wooden spoon"
                onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES.mixed)}
                className="w-full h-full object-cover hover:scale-102 transition-transform duration-700"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Bespoke Builders & Gifting Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#0F354D] rounded-2xl p-8 sm:p-14 border border-[#0A2536] shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center text-[#FAF7F1]">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#5AA343]">
              Custom Builders &amp; Concierge Gifting
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-white leading-tight">
              Compose Your Own Shahi Box or Bespoke Pantry Mix.
            </h2>
            <p className="text-sm sm:text-base text-[#EEF3F6]/85 max-w-xl leading-relaxed">
              Curate multi-partition keepsake hampers with personalized calligraphy notes, weigh your own single-origin mix gram by gram, or consult our Gift Concierge for corporate &amp; wedding occasions.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/gift-builder')}
                className="px-6 py-3.5 bg-[#B5843A] hover:bg-[#93692B] text-white rounded-xl font-bold text-xs uppercase tracking-[0.14em] transition-colors flex items-center space-x-2 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>Open Gift Studio</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/select-ingredients')}
                className="px-6 py-3.5 bg-white text-[#0F354D] hover:bg-[#FAF7F1] rounded-xl font-bold text-xs uppercase tracking-[0.14em] transition-colors flex items-center space-x-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#478A33]" />
                <span>Custom Shahi Mix</span>
              </button>
              <button
                type="button"
                onClick={() => setIsGiftWizardOpen(true)}
                className="px-5 py-3.5 bg-white/10 hover:bg-white/20 text-white border border-white/25 rounded-xl font-bold text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                Gift Concierge Wizard
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-4/3 rounded-2xl overflow-hidden border border-white/15 bg-[#0A2536]">
              <img
                src={LOCAL_FALLBACK_IMAGES['gift-boxes']}
                alt="Handcrafted Eirvan Foods keepsake gift chest"
                onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES.mixed)}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Interactive FAQ Accordion */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#478A33] mb-1.5">
            Customer Guidance
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F354D]">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-[#526372] mt-2">
            Sourcing origins, cold stone-milling, airtight packaging, and nationwide courier timelines.
          </p>
        </div>

        <div className="space-y-3">
          {HOME_FAQS.map((faq, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={idx} className="bg-white border border-[#E3DBCD] rounded-2xl overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F1] transition-colors cursor-pointer"
                >
                  <span className="font-serif text-lg font-semibold text-[#0F354D]">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#0F354D] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-[#526372] leading-relaxed border-t border-[#E3DBCD]/50">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-6 p-4 sm:p-5 bg-[#FAF7F1] border border-[#E3DBCD] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-[#0F354D]">
            Direct Concierge Desk ({contact.address})
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[#15222E]">
            <a
              href={contact.telHref}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0F354D] hover:underline tabular-nums"
            >
              <Phone className="w-3.5 h-3.5 text-[#478A33]" />
              <span>{contact.phone}</span>
            </a>
            <a
              href={contact.whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#478A33] hover:underline tabular-nums"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp: {contact.whatsapp}</span>
            </a>
            <a
              href={contact.emailHref}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0F354D] hover:underline"
            >
              <Mail className="w-3.5 h-3.5 text-[#B5843A]" />
              <span>{contact.email}</span>
            </a>
          </div>
        </div>
      </section>

      {/* Unboxing Reviews Gallery */}
      <UnboxingGallery />
    </div>
  );
};

const ShopView: React.FC = () => {
  const { categoryId = 'all' } = useParams<{ categoryId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, categories, searchQuery, setSearchQuery, isFirebaseSyncing } = useStore();
  const navigate = useNavigate();

  const [sortBy, setSortBy] = useState<'featured' | 'price-low' | 'price-high' | 'rating'>('featured');
  const [maxPriceFilter, setMaxPriceFilter] = useState<number>(18000);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  const urlQuery = searchParams.get('q') || '';
  useEffect(() => {
    if (urlQuery !== searchQuery) {
      setSearchQuery(urlQuery);
    }
  }, [urlQuery, searchQuery, setSearchQuery]);

  const handleLocalSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim()) {
      setSearchParams({ q: value });
    } else {
      setSearchParams({});
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        const matchesCategory = categoryId === 'all' || p.category === categoryId;
        const basePrice = getProductPrimaryPrice(p);
        const matchesPrice = basePrice <= maxPriceFilter;
        const matchesStock = inStockOnly
          ? p.inStock && (p.variants?.some((v) => v.stock > 0) ?? true)
          : true;
        const matchesSearch =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q) ||
          (p.origin || '').toLowerCase().includes(q);
        return matchesCategory && matchesPrice && matchesStock && matchesSearch;
      })
      .sort((a, b) => {
        const priceA = getProductPrimaryPrice(a);
        const priceB = getProductPrimaryPrice(b);
        if (sortBy === 'price-low') return priceA - priceB;
        if (sortBy === 'price-high') return priceB - priceA;
        if (sortBy === 'rating') return b.rating - a.rating;
        return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      });
  }, [products, categoryId, maxPriceFilter, inStockOnly, searchQuery, sortBy]);

  const resetAllFilters = () => {
    setMaxPriceFilter(18000);
    setInStockOnly(false);
    setSortBy('featured');
    handleLocalSearchChange('');
    navigate('/shop/all');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
        <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#478A33]">
          Single-Origin Collection
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#0F354D]">
          The Complete Dry Fruits Pantry
        </h1>
      </div>

      {/* Category Tabs */}
      <div className="flex border-b border-[#E3DBCD] space-x-6 overflow-x-auto pb-3 mb-8 text-xs uppercase tracking-[0.14em] w-full">
        {categories.map((cat) => {
          const isSel = categoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/shop/${cat.id}`)}
              className={`pb-2 transition-all cursor-pointer whitespace-nowrap shrink-0 relative ${
                isSel
                  ? 'text-[#0F354D] font-bold border-b-2 border-[#478A33]'
                  : 'text-[#526372] hover:text-[#0F354D]'
              }`}
            >
              <span>{cat.name}</span>
              <span className="ml-1.5 text-[10px] text-[#B5843A] tabular-nums">({cat.count})</span>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-[#E3DBCD] rounded-2xl p-4 sm:p-5 mb-10 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
          <div className="flex flex-1 items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#526372] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleLocalSearchChange(e.target.value)}
                placeholder="Search harvest, origin, or type..."
                aria-label="Search pantry products"
                className="w-full pl-9 pr-8 py-2 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl text-xs text-[#15222E] focus:outline-hidden focus:border-[#0F354D]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleLocalSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-2.5 text-[#526372] hover:text-[#0F354D] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              className="md:hidden px-3 py-2 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl text-xs font-semibold text-[#0F354D] flex items-center space-x-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>
          </div>

          <div className="hidden md:flex items-center space-x-5">
            <div className="flex items-center space-x-2.5">
              <label htmlFor="shop-max-price" className="text-[#526372] whitespace-nowrap">
                Max Price
              </label>
              <input
                id="shop-max-price"
                type="range"
                min="1000"
                max="18000"
                step="500"
                value={maxPriceFilter}
                onChange={(e) => setMaxPriceFilter(Number(e.target.value))}
                className="accent-[#0F354D] cursor-pointer"
              />
              <span className="font-bold text-[#0F354D] tabular-nums w-20">
                Rs. {maxPriceFilter.toLocaleString()}
              </span>
            </div>

            <label className="flex items-center space-x-2 text-[#15222E] font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded accent-[#0F354D]"
              />
              <span>In Stock</span>
            </label>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-3">
            <span className="text-[#526372] tabular-nums">
              <strong className="text-[#0F354D]">{filteredProducts.length}</strong> items
            </span>
            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-2 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-xs font-semibold text-[#0F354D]"
            >
              <option value="featured">Featured Collection</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Mobile Collapsible Price & Stock Filters */}
        {mobileFiltersOpen && (
          <div className="md:hidden pt-3 border-t border-[#E3DBCD] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="mobile-max-price" className="text-[#526372] font-semibold">
                Max Price
              </label>
              <span className="font-bold text-[#0F354D] tabular-nums">
                Rs. {maxPriceFilter.toLocaleString()}
              </span>
            </div>
            <input
              id="mobile-max-price"
              type="range"
              min="1000"
              max="18000"
              step="500"
              value={maxPriceFilter}
              onChange={(e) => setMaxPriceFilter(Number(e.target.value))}
              className="w-full accent-[#0F354D]"
            />
            <label className="flex items-center space-x-2 text-[#15222E] font-semibold">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded accent-[#0F354D]"
              />
              <span>Show In-Stock Harvests Only</span>
            </label>
          </div>
        )}
      </div>

      {/* Product Grid or Skeleton */}
      {isFirebaseSyncing && products.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-[#E3DBCD] p-5 space-y-4 animate-pulse">
              <div className="aspect-4/3 bg-[#F1ECE2] rounded-xl" />
              <div className="h-4 bg-[#F1ECE2] rounded w-2/3" />
              <div className="h-3 bg-[#F1ECE2] rounded w-full" />
              <div className="h-8 bg-[#F1ECE2] rounded w-full" />
            </div>
          ))}
        </div>
      ) : filteredProducts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-7">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#E3DBCD] p-8 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#0F354D]">
            No harvests match these filters
          </h2>
          <p className="text-xs text-[#526372]">
            Try raising your price range or clearing active search terms.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="px-6 py-2.5 bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
};

const MainContent: React.FC = () => {
  const {
    isAiSommelierOpen,
    isAiStudioOpen,
    isGiftWizardOpen,
    setIsGiftWizardOpen,
  } = useStore();

  useEffect(() => {
    if (!isGiftWizardOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsGiftWizardOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isGiftWizardOpen, setIsGiftWizardOpen]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F1] w-full max-w-full overflow-x-hidden">
      <ScrollToTop />
      <RouteSeoManager />
      <Navbar />

      <main className="flex-1 w-full max-w-full overflow-x-hidden">
        <Routes>
          <Route path="/" element={<HomeView />} />
          <Route path="/shop" element={<ShopView />} />
          <Route path="/shop/:categoryId" element={<ShopView />} />
          <Route path="/product/:slug" element={<ProductPageView />} />
          <Route path="/gift-builder" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Gift Studio...</div>}><GiftBoxBuilder /></Suspense>} />
          <Route path="/select-ingredients" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Custom Mix Builder...</div>}><CustomMixBuilder /></Suspense>} />
          <Route path="/custom-mix" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Custom Mix Builder...</div>}><CustomMixBuilder /></Suspense>} />
          <Route path="/blog" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Journal...</div>}><BlogView /></Suspense>} />
          <Route path="/track" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Order Tracker...</div>}><OrderTrackingView /></Suspense>} />
          <Route path="/checkout" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Checkout...</div>}><CheckoutView /></Suspense>} />
          <Route path="/wholesale" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Wholesale Portal...</div>}><WholesaleForm /></Suspense>} />
          <Route path="/admin" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Staff Portal...</div>}><AdminDashboard /></Suspense>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Global Drawers & Modals */}
      <Suspense fallback={null}>
        <CartDrawer />
        <WishlistDrawer />
        {isAiStudioOpen && <AiImageStudio />}
        {isAiSommelierOpen && <AiSommelierChat />}
        {isGiftWizardOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2536]/65 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Gift Concierge Wizard"
          >
            <div className="absolute inset-0" onClick={() => setIsGiftWizardOpen(false)} />
            <div className="relative z-10 w-full max-w-xl">
              <button
                type="button"
                onClick={() => setIsGiftWizardOpen(false)}
                className="mb-3 ml-auto text-white/90 hover:text-white flex items-center gap-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                aria-label="Close Gift Wizard"
              >
                <span>Close</span>
                <span className="w-7 h-7 rounded-xl border border-white/30 flex items-center justify-center">×</span>
              </button>
              <GiftWizard />
            </div>
          </div>
        )}
        <WhatsAppButton />
      </Suspense>

      <Footer />
    </div>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <MainContent />
    </StoreProvider>
  );
}
