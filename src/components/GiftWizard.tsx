import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { getCategoryFallbackImage } from '../utils/imageFallback';
import { ResponsiveImage } from './ResponsiveImage';
import { Gift, Heart, User, Sparkles, ArrowRight, ChevronLeft, CheckCircle2, ShoppingBag } from 'lucide-react';

const GiftWizard: React.FC = () => {
  const [step, setStep] = useState(1);
  const [selections, setSelections] = useState({
    occasion: '',
    recipient: '',
    budget: '',
  });
  const navigate = useNavigate();
  const { products } = useStore();

  const OCCASIONS = [
    { id: 'wedding', label: 'Wedding / Mehndi', icon: Heart },
    { id: 'corporate', label: 'Corporate Gifting', icon: Sparkles },
    { id: 'family', label: 'Family & Friends', icon: User },
    { id: 'wellness', label: 'Health & Wellness', icon: Gift },
  ];

  const RECIPIENTS = [
    { id: 'parents', label: 'Parents / Elders' },
    { id: 'friends', label: 'Friends' },
    { id: 'colleagues', label: 'Colleagues / Clients' },
    { id: 'someone-special', label: 'Someone Special' },
  ];

  const BUDGETS = [
    { id: 'under-3000', label: 'Under Rs. 3,000', max: 3000 },
    { id: '3000-6000', label: 'Rs. 3,000 - Rs. 6,000', max: 6000 },
    { id: 'above-6000', label: 'Premium (Above Rs. 6,000)', max: 50000 },
  ];

  const handleSelect = (field: keyof typeof selections, value: string) => {
    setSelections((prev) => ({ ...prev, [field]: value }));
    if (step < 3) setStep(step + 1);
    else setStep(4);
  };

  const getRecommendations = () => {
    const budgetMax = BUDGETS.find((b) => b.id === selections.budget)?.max || 50000;

    return products
      .filter((p) => {
        const firstVariant = p.variants?.[0];
        if (!firstVariant) return false;
        const price = firstVariant.salePrice || firstVariant.price;
        const matchesBudget = price <= budgetMax;

        if (selections.occasion === 'wedding' || selections.occasion === 'corporate') {
          return matchesBudget && (p.category === 'gift-boxes' || p.category === 'mixed');
        }
        if (selections.occasion === 'wellness') {
          return matchesBudget && (p.category === 'powders' || p.category === 'nuts');
        }

        return matchesBudget;
      })
      .slice(0, 3);
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-6">
            <h3 className="text-2xl font-serif font-bold text-[#0F354D] text-center">
              What is the occasion?
            </h3>
            <div className="grid grid-cols-2 gap-4">
              {OCCASIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect('occasion', item.id)}
                  className="p-6 bg-white border border-[#E3DBCD] rounded-2xl flex flex-col items-center gap-3 hover:border-[#0F354D] hover:bg-[#F1ECE2]/60 transition-all group cursor-pointer"
                >
                  <item.icon className="w-8 h-8 text-[#8A6123] group-hover:scale-105 transition-transform" aria-hidden="true" />
                  <span className="text-sm font-bold text-[#15222E]">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-6">
            <h3 className="text-2xl font-serif font-bold text-[#0F354D] text-center">
              Who is it for?
            </h3>
            <div className="grid grid-cols-1 gap-3">
              {RECIPIENTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect('recipient', item.id)}
                  className="p-4 bg-white border border-[#E3DBCD] rounded-xl text-left font-bold text-[#15222E] hover:border-[#0F354D] hover:bg-[#F1ECE2]/60 transition-all flex justify-between items-center group cursor-pointer"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="w-4 h-4 text-[#0F354D] opacity-60 group-hover:opacity-100 transition-all" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-6">
            <h3 className="text-2xl font-serif font-bold text-[#0F354D] text-center">
              Select your budget range
            </h3>
            <div className="grid grid-cols-1 gap-3">
              {BUDGETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect('budget', item.id)}
                  className="p-4 bg-white border border-[#E3DBCD] rounded-xl text-left font-bold text-[#15222E] hover:border-[#0F354D] hover:bg-[#F1ECE2]/60 transition-all flex justify-between items-center group cursor-pointer"
                >
                  <span>{item.label}</span>
                  <div className="w-5 h-5 rounded-md border border-[#E3DBCD] flex items-center justify-center group-hover:bg-[#0F354D] group-hover:border-[#0F354D] transition-colors">
                    <ArrowRight className="w-3 h-3 text-white opacity-0 group-hover:opacity-100" aria-hidden="true" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      case 4: {
        const recommendations = getRecommendations();
        return (
          <div className="space-y-6">
            <div className="text-center">
              <div className="w-12 h-12 bg-[#366C26]/10 rounded-xl flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-6 h-6 text-[#366C26]" aria-hidden="true" />
              </div>
              <h3 className="text-2xl font-serif font-bold text-[#0F354D]">
                Here are our curated picks
              </h3>
              <p className="text-sm text-[#526372] mt-1">
                Matched for {OCCASIONS.find((o) => o.id === selections.occasion)?.label || 'your occasion'}
              </p>
            </div>

            {recommendations.length === 0 ? (
              <div className="p-6 bg-white rounded-2xl border border-[#E3DBCD] text-center space-y-2">
                <p className="text-sm text-[#15222E] font-semibold">
                  No exact pre-packed box matches this exact filter.
                </p>
                <p className="text-xs text-[#526372]">
                  Build a custom Shahi Box to tailor every compartment to your exact budget.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {recommendations.map((p) => {
                  const firstVar = p.variants?.[0];
                  const price = firstVar ? firstVar.salePrice || firstVar.price : 0;
                  const fallback = getCategoryFallbackImage(p.category);
                  return (
                    <div
                      key={p.id}
                      className="p-4 bg-white border border-[#E3DBCD] rounded-2xl flex items-center gap-4 shadow-xs"
                    >
                      <ResponsiveImage
                        src={p.imageUrl || fallback}
                        fallbackSrc={fallback}
                        alt={p.name}
                        width={72}
                        height={72}
                        sizes="72px"
                        pictureClassName="w-18 h-18 rounded-xl overflow-hidden shrink-0 bg-[#F1ECE2] block"
                        className="w-full h-full object-cover"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-serif font-bold text-[#15222E] truncate">{p.name}</h4>
                        <p className="text-xs text-[#526372] line-clamp-1">{p.shortDescription}</p>
                        <div className="mt-1 font-bold text-[#0F354D] tabular-nums text-sm">
                          Rs. {price.toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/product/${p.slug}`)}
                        className="p-3 bg-[#0F354D] text-white rounded-xl hover:bg-[#0A2536] transition-colors cursor-pointer shrink-0"
                        aria-label={`View ${p.name}`}
                      >
                        <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-full py-3 text-[#0F354D] font-bold text-sm hover:underline cursor-pointer"
            >
              Start Over
            </button>
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="max-w-xl mx-auto bg-[#FAF7F1] rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xl">
      <div className="bg-[#0F354D] p-6 text-center text-white relative">
        <div className="flex items-center justify-center gap-2 mb-1.5">
          <Gift className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
          <span className="text-[10px] font-bold tracking-widest text-[#D9AA62] uppercase">
            Gift Concierge
          </span>
        </div>
        <h2 className="text-2xl font-serif font-semibold">Help Me Choose</h2>

        {step > 1 && step < 4 && (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            aria-label="Previous step"
            className="absolute left-5 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="p-6 sm:p-8 min-h-[380px]">
        <div className="flex gap-2 mb-7">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-sm transition-all duration-300 ${
                step >= i ? 'bg-[#0F354D]' : 'bg-[#E3DBCD]'
              }`}
            />
          ))}
        </div>

        {renderStep()}
      </div>
    </div>
  );
};

export default GiftWizard;
