import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LOCAL_FALLBACK_IMAGES, getCategoryFallbackImage } from '../utils/imageFallback';
import { ResponsiveImage } from './ResponsiveImage';

export const CategoryGrid: React.FC = () => {
  const navigate = useNavigate();

  const handleCategoryClick = (catId: string) => {
    navigate(`/shop/${catId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const collections = [
    {
      id: 'mixed',
      title: 'Mixed Dry Fruits',
      subtitle: 'Harmonious blends of mountain nuts, seeds, and sun-dried vine fruits',
      image: LOCAL_FALLBACK_IMAGES.mixed,
      eyebrow: 'Curated Blends',
      span: 'lg:col-span-7',
      aspect: 'aspect-16/10 sm:aspect-16/9',
      width: 800,
      height: 597,
      sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 58vw',
    },
    {
      id: 'nuts',
      title: 'Premium Single-Origin Nuts',
      subtitle: 'Kashmiri Mamra almonds, Gilgit walnuts, and roasted King cashews',
      image: LOCAL_FALLBACK_IMAGES.nuts,
      eyebrow: 'Single-Origin',
      span: 'lg:col-span-5',
      aspect: 'aspect-4/3 lg:aspect-auto lg:h-full',
      width: 800,
      height: 597,
      sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 42vw',
    },
    {
      id: 'powders',
      title: 'Dry Fruit Powders & Panjiri',
      subtitle: 'Cold stone-ground preparations for milk, porridges, and nourishment',
      image: LOCAL_FALLBACK_IMAGES.powders,
      eyebrow: 'Stone-Ground',
      span: 'lg:col-span-4',
      aspect: 'aspect-4/3',
      width: 640,
      height: 478,
      sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
    },
    {
      id: 'dates-raisins',
      title: 'Dates & Vine Raisins',
      subtitle: 'Sacred Madinah Ajwa dates and sun-dried Kandahari golden raisins',
      image: LOCAL_FALLBACK_IMAGES['dates-raisins'],
      eyebrow: 'Sun-Cured',
      span: 'lg:col-span-4',
      aspect: 'aspect-4/3',
      width: 640,
      height: 478,
      sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
    },
    {
      id: 'gift-boxes',
      title: 'Luxury Gift Collections',
      subtitle: 'Handcrafted Chiniot pinewood chests and olive keepsake hampers',
      image: LOCAL_FALLBACK_IMAGES['gift-boxes'],
      eyebrow: 'Artisanal Keepsakes',
      span: 'lg:col-span-4',
      aspect: 'aspect-4/3',
      width: 640,
      height: 478,
      sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 pb-4 border-b border-[#E3DBCD] gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#366C26] mb-1.5">
            Pantry Taxonomy
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F354D]">
            Shop by Collection
          </h2>
        </div>
        <button
          type="button"
          onClick={() => navigate('/shop/all')}
          className="text-xs uppercase tracking-[0.16em] font-bold text-[#0F354D] hover:text-[#366C26] flex items-center space-x-1.5 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <span>View All Selections</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Editorial Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-6">
        {collections.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleCategoryClick(item.id)}
            className={`${item.span} group relative rounded-2xl overflow-hidden border border-[#E3DBCD] bg-white shadow-xs hover:shadow-xl transition-all duration-300 cursor-pointer text-left block w-full`}
          >
            <div className={`${item.aspect} w-full overflow-hidden bg-[#F1ECE2] relative`}>
              <ResponsiveImage
                src={item.image}
                fallbackSrc={getCategoryFallbackImage(item.id)}
                alt={item.title}
                width={item.width}
                height={item.height}
                sizes={item.sizes}
                className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A2536]/85 via-[#0A2536]/25 to-transparent" />

              <div className="absolute bottom-5 left-5 right-5 text-white">
                <span className="block text-[10px] uppercase tracking-[0.2em] font-semibold text-[#F1ECE2]/90 mb-1">
                  {item.eyebrow}
                </span>
                <h3 className="font-serif text-2xl text-white font-semibold leading-tight mb-1 group-hover:text-[#F1ECE2] transition-colors">
                  {item.title}
                </h3>
                <p className="text-xs text-[#EEF3F6]/90 line-clamp-2 max-w-md font-sans">
                  {item.subtitle}
                </p>
                <div className="mt-3 inline-flex items-center text-xs font-bold uppercase tracking-[0.14em] text-[#E2B874] group-hover:translate-x-1 transition-transform">
                  <span>Explore Collection</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" aria-hidden="true" />
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
