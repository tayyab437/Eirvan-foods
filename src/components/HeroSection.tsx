import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  PackageCheck,
  Truck,
  HeartHandshake,
} from 'lucide-react';
import { LOCAL_FALLBACK_IMAGES, handleImageError } from '../utils/imageFallback';

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden bg-[#FAF7F1] border-b border-[#E3DBCD] w-full max-w-full">
      {/* Editorial Hero Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Editorial Copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.22em] font-semibold text-[#478A33]">
                Single-Origin Pantry &amp; Apothecary · Pakistan
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-6xl text-[#0F354D] tracking-tight leading-[1.06] font-semibold"
                style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
              >
                Nature’s Finest, Thoughtfully Gathered.
              </h1>
            </div>

            <p className="text-sm sm:text-base text-[#526372] leading-relaxed max-w-xl font-sans font-normal">
              Exquisitely selected single-origin dry fruits, cold stone-ground superfoods, and artisanal hampers by{' '}
              <strong className="text-[#0F354D] font-semibold">Eirvan Foods®</strong>. Hand-cracked Kashmiri Mamra almonds, high-mountain Gilgit walnuts, and authentic Madinah dates—pure wellness for a better tomorrow.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-7 py-3.5 bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] font-sans text-xs uppercase tracking-[0.18em] font-bold rounded-xl flex items-center justify-center space-x-2 shadow-md transition-all cursor-pointer group"
              >
                <span>Explore the Collection</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-[#5AA343]" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/gift-builder')}
                className="px-7 py-3.5 bg-white border border-[#E3DBCD] hover:border-[#0F354D] text-[#0F354D] font-sans text-xs uppercase tracking-[0.18em] font-bold rounded-xl flex items-center justify-center transition-all cursor-pointer"
              >
                <span>Bespoke Gift Studio</span>
              </button>
            </div>
          </div>

          {/* Right Editorial Still Life */}
          <div className="lg:col-span-6 relative">
            <div className="relative mx-auto max-w-lg lg:max-w-none">
              <div className="aspect-4/3 sm:aspect-5/4 rounded-2xl overflow-hidden border border-[#E3DBCD] shadow-lg bg-white relative">
                <picture className="w-full h-full">
                  <source srcSet="/assets/images/hero_mediterranean_pantry_mobile.webp" media="(max-width: 640px)" type="image/webp" />
                  <source srcSet="/assets/images/hero_mediterranean_pantry_1794054052086.webp" type="image/webp" />
                  <img
                    src="/assets/images/hero_mediterranean_pantry_mobile.webp"
                    alt="Eirvan Foods Natural Goodness Dry Fruits Still Life"
                    width="600"
                    height="480"
                    fetchPriority="high"
                    decoding="async"
                    onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES.mixed)}
                    className="w-full h-full object-cover"
                  />
                </picture>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4-Item Trust Strip */}
      <div className="border-t border-[#E3DBCD] bg-[#F1ECE2]/65 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-8">
            <div className="flex items-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#E3DBCD] flex items-center justify-center shrink-0 text-[#478A33]">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs uppercase tracking-wider font-bold text-[#0F354D]">
                  Carefully Selected
                </h2>
                <p className="text-[11px] text-[#526372] leading-snug mt-0.5">
                  Hand-inspected single-origin mountain harvests.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#E3DBCD] flex items-center justify-center shrink-0 text-[#478A33]">
                <PackageCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs uppercase tracking-wider font-bold text-[#0F354D]">
                  Thoughtful Packaging
                </h2>
                <p className="text-[11px] text-[#526372] leading-snug mt-0.5">
                  Airtight vacuum seals preserving natural oils.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#E3DBCD] flex items-center justify-center shrink-0 text-[#478A33]">
                <Truck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs uppercase tracking-wider font-bold text-[#0F354D]">
                  Convenient Ordering
                </h2>
                <p className="text-[11px] text-[#526372] leading-snug mt-0.5">
                  Nationwide COD &amp; Bank Transfer across Pakistan.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#E3DBCD] flex items-center justify-center shrink-0 text-[#478A33]">
                <HeartHandshake className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs uppercase tracking-wider font-bold text-[#0F354D]">
                  7-Day Promise
                </h2>
                <p className="text-[11px] text-[#526372] leading-snug mt-0.5">
                  Dedicated concierge helpline &amp; freshness guarantee.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
