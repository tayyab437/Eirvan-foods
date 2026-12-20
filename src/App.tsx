import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { CategoryGrid } from './components/CategoryGrid';
import { ProductCard } from './components/ProductCard';
import { UnboxingGallery } from './components/UnboxingGallery';
import { RouteSeoManager } from './components/RouteSeoManager';
import { ResponsiveImage } from './components/ResponsiveImage';
import { useDialogFocus } from './hooks/useDialogFocus';
import { Routes, Route, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { LOCAL_FALLBACK_IMAGES } from './utils/imageFallback';
import { getStoreContactInfo } from './utils/storeSettings';

const ShopView = lazy(() => import('./components/ShopView').then(m => ({ default: m.ShopView })));
const ProductPageView = lazy(() => import('./components/ProductPageView').then(m => ({ default: m.ProductPageView })));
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
            <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#366C26] mb-1.5">
              Curated Winter Selection
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F354D]">
              Most Cherished Winter Harvests
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="text-xs uppercase tracking-[0.16em] font-bold text-[#0F354D] hover:text-[#366C26] flex items-center space-x-1.5 transition-colors cursor-pointer group self-start sm:self-auto"
          >
            <span>Explore Full Collection</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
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
              <ResponsiveImage
                src={LOCAL_FALLBACK_IMAGES.story}
                fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                alt="Artisanal hands selecting sun-cured nuts and dates on olive wood"
                width={640}
                height={478}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="w-full h-full object-cover hover:scale-102 transition-transform duration-700"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#366C26] mb-2">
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
                className="inline-flex items-center space-x-2 text-xs uppercase tracking-[0.16em] font-bold text-[#0F354D] hover:text-[#366C26] transition-colors cursor-pointer group"
              >
                <span>Read The Sourcing Chronicles</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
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
              <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#366C26] mb-2">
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
                <ArrowRight className="w-4 h-4 text-[#78C860]" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-4/3 sm:aspect-square rounded-2xl overflow-hidden border border-[#E3DBCD] shadow-sm bg-[#F1ECE2]">
              <ResponsiveImage
                src={LOCAL_FALLBACK_IMAGES.powders}
                fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                alt="Golden stone-ground dry fruit powder dusting a wooden spoon"
                width={640}
                height={478}
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="w-full h-full object-cover hover:scale-102 transition-transform duration-700"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Bespoke Builders & Gifting Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#0F354D] rounded-2xl p-8 sm:p-14 border border-[#0A2536] shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center text-[#FAF7F1]">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#78C860]">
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
                className="px-6 py-3.5 bg-[#8A6123] hover:bg-[#73501C] text-white rounded-xl font-bold text-xs uppercase tracking-[0.14em] transition-colors flex items-center space-x-2 cursor-pointer"
              >
                <Gift className="w-4 h-4" aria-hidden="true" />
                <span>Open Gift Studio</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/select-ingredients')}
                className="px-6 py-3.5 bg-white text-[#0F354D] hover:bg-[#FAF7F1] rounded-xl font-bold text-xs uppercase tracking-[0.14em] transition-colors flex items-center space-x-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#366C26]" aria-hidden="true" />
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
              <ResponsiveImage
                src={LOCAL_FALLBACK_IMAGES['gift-boxes']}
                fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                alt="Handcrafted Eirvan Foods keepsake gift chest"
                width={800}
                height={597}
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Interactive FAQ Accordion */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#366C26] mb-1.5">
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
                    aria-hidden="true"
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
              <Phone className="w-3.5 h-3.5 text-[#366C26]" aria-hidden="true" />
              <span>{contact.phone}</span>
            </a>
            <a
              href={contact.whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#366C26] hover:underline tabular-nums"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>WhatsApp: {contact.whatsapp}</span>
            </a>
            <a
              href={contact.emailHref}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0F354D] hover:underline"
            >
              <Mail className="w-3.5 h-3.5 text-[#8A6123]" aria-hidden="true" />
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

const MainContent: React.FC = () => {
  const {
    isAiSommelierOpen,
    isAiStudioOpen,
    isGiftWizardOpen,
    setIsGiftWizardOpen,
  } = useStore();
  const giftWizardRef = useRef<HTMLDivElement>(null);

  useDialogFocus(isGiftWizardOpen, giftWizardRef, () => setIsGiftWizardOpen(false));

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F1] w-full max-w-full overflow-x-hidden">
      <ScrollToTop />
      <RouteSeoManager />
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1 w-full max-w-full overflow-x-hidden">
        <Routes>
          <Route path="/" element={<HomeView />} />
          <Route path="/shop" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Pantry Collection...</div>}><ShopView /></Suspense>} />
          <Route path="/shop/:categoryId" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Pantry Collection...</div>}><ShopView /></Suspense>} />
          <Route path="/product/:slug" element={<Suspense fallback={<div className="p-20 text-center text-sm text-[#526372]">Loading Harvest Details...</div>}><ProductPageView /></Suspense>} />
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
            ref={giftWizardRef}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2536]/65 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Gift Concierge Wizard"
          >
            <div className="absolute inset-0" onClick={() => setIsGiftWizardOpen(false)} />
            <div className="relative z-10 w-full max-w-xl">
              <button
                type="button"
                data-autofocus="true"
                onClick={() => setIsGiftWizardOpen(false)}
                className="mb-3 ml-auto text-white/90 hover:text-white flex items-center gap-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                aria-label="Close Gift Wizard"
              >
                <span>Close</span>
                <span className="w-7 h-7 rounded-xl border border-white/30 flex items-center justify-center" aria-hidden="true">×</span>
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
