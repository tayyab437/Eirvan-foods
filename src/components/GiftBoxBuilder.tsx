import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { ShahiMixBox, ShahiMixIngredient, ShahiMixPortion } from '../types';
import { LOCAL_FALLBACK_IMAGES } from '../utils/imageFallback';
import { ResponsiveImage } from './ResponsiveImage';
import {
  Gift,
  Check,
  Trash2,
  ShoppingBag,
  ArrowRight,
  Scale,
  ChevronDown,
  ChevronUp,
  MessageCircle,
} from 'lucide-react';
import { getStoreContactInfo } from '../utils/storeSettings';
import { buildShahiBoxWhatsAppOrderHref } from '../utils/whatsappOrder';

const RIBBON_COLORS = [
  { name: 'Aegean Navy', hex: '#0F354D' },
  { name: 'Harvest Gold', hex: '#8A6123' },
  { name: 'Botanical Leaf', hex: '#366C26' },
  { name: 'Deep Slate', hex: '#15222E' },
];

export interface SelectedFillingItem {
  ingredientId: string;
  name: string;
  portion: ShahiMixPortion;
  image: string;
}

function isBoxAvailable(box?: ShahiMixBox | null): boolean {
  if (!box) return false;
  if (box.inStock === false) return false;
  if (box.inventoryPolicy !== 'unlimited' && typeof box.stock === 'number' && box.stock <= 0) {
    return false;
  }
  return true;
}

function isIngredientPortionAvailable(ing: ShahiMixIngredient, portion: ShahiMixPortion): boolean {
  if (!ing.inStock) return false;
  if (ing.inventoryPolicy !== 'unlimited' && typeof ing.stockGrams === 'number') {
    return ing.stockGrams >= portion.weightGrams;
  }
  return true;
}

export const GiftBoxBuilder: React.FC = () => {
  const { addToCart, setIsCartOpen, shahiMixBoxes, shahiMixIngredients, settings } = useStore();
  const contact = getStoreContactInfo(settings);

  const boxes = shahiMixBoxes && shahiMixBoxes.length > 0 ? shahiMixBoxes : [];
  const ingredients = shahiMixIngredients && shahiMixIngredients.length > 0 ? shahiMixIngredients : [];

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedBox, setSelectedBox] = useState<ShahiMixBox | undefined>(
    () => boxes.find(isBoxAvailable) ?? boxes[0]
  );
  const [selectedFillings, setSelectedFillings] = useState<SelectedFillingItem[]>([]);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  React.useEffect(() => {
    if (boxes.length === 0) {
      if (selectedBox) setSelectedBox(undefined);
      return;
    }
    if (!selectedBox || !boxes.some((b) => b.id === selectedBox.id)) {
      setSelectedBox(boxes.find(isBoxAvailable) ?? boxes[0]);
    } else {
      const refreshed = boxes.find((b) => b.id === selectedBox.id);
      if (refreshed && refreshed !== selectedBox) {
        setSelectedBox(refreshed);
      }
    }
  }, [boxes, selectedBox]);

  const [ribbonColor, setRibbonColor] = useState(RIBBON_COLORS[0].name);
  const [giftOccasion, setGiftOccasion] = useState('Wedding / Shadi Mubarak');
  const [giftCardRecipient, setGiftCardRecipient] = useState('');
  const [giftCardMessage, setGiftCardMessage] = useState(
    'Wishing you and your family abundant health, barakah, and joyous celebrations with these mountain harvests.'
  );
  const [builderError, setBuilderError] = useState<string | null>(null);

  const fillingsPrice = selectedFillings.reduce((acc, f) => acc + f.portion.price, 0);
  const totalWeightGrams = selectedFillings.reduce((acc, f) => acc + f.portion.weightGrams, 0);
  const totalBoxPrice = (selectedBox?.basePrice || 0) + fillingsPrice;
  const whatsappOrderHref = selectedBox
    ? buildShahiBoxWhatsAppOrderHref(contact.whatsapp, {
        boxName: selectedBox.name,
        ribbonColor,
        occasion: giftOccasion,
        recipient: giftCardRecipient,
        giftCardMessage,
        fillings: selectedFillings.map((f) => ({
          name: f.name,
          weight: f.portion.weight,
          weightGrams: f.portion.weightGrams,
          price: f.portion.price,
        })),
        totalWeightGrams,
        totalPrice: totalBoxPrice,
      })
    : contact.whatsappHref;

  const handleSelectPortion = (ing: ShahiMixIngredient, portion: ShahiMixPortion) => {
    setBuilderError(null);
    if (!selectedBox) return;

    if (!isIngredientPortionAvailable(ing, portion)) {
      setBuilderError(
        `${ing.name} (${portion.weight}) does not have enough stock remaining right now.`
      );
      return;
    }

    const existingIndex = selectedFillings.findIndex((f) => f.ingredientId === ing.id);
    if (existingIndex > -1) {
      const updated = [...selectedFillings];
      updated[existingIndex] = {
        ingredientId: ing.id,
        name: ing.name,
        portion,
        image: ing.image,
      };
      setSelectedFillings(updated);
    } else {
      if (selectedFillings.length >= selectedBox.capacity) {
        setBuilderError(
          `This box can hold a maximum of ${selectedBox.capacity} compartments. Please remove one item first.`
        );
        return;
      }
      setSelectedFillings([
        ...selectedFillings,
        {
          ingredientId: ing.id,
          name: ing.name,
          portion,
          image: ing.image,
        },
      ]);
    }
  };

  const removeFilling = (ingredientId: string) => {
    setBuilderError(null);
    setSelectedFillings(selectedFillings.filter((f) => f.ingredientId !== ingredientId));
  };

  const handleAddBoxToCart = () => {
    if (!selectedBox || !isBoxAvailable(selectedBox)) {
      setBuilderError(
        'Selected gift box packaging is currently out of stock. Please pick another box style.'
      );
      return;
    }
    if (selectedFillings.length < 2) {
      setBuilderError(
        'Please select at least 2 dry fruit portion fillings for your Shahi Mix Box.'
      );
      return;
    }
    for (const f of selectedFillings) {
      const liveIng = ingredients.find((i) => i.id === f.ingredientId);
      if (!liveIng || !isIngredientPortionAvailable(liveIng, f.portion)) {
        setBuilderError(
          `${f.name} (${f.portion.weight}) is no longer available in stock. Please adjust your selection.`
        );
        return;
      }
    }
    setBuilderError(null);

    const customProduct = {
      id: `custom-shahi-${Date.now()}`,
      name: `Custom Shahi Mix (${selectedBox.name})`,
      slug: `custom-shahi-mix-${Date.now()}`,
      category: 'gift-boxes',
      categoryLabel: 'Shahi Mix Curation',
      shortDescription: `Bespoke curation: ${selectedFillings.map((f) => `${f.name} (${f.portion.weight})`).join(', ')}.`,
      description: `Bespoke Shahi Mix Box (${totalWeightGrams}g total harvest) with ${ribbonColor} ribbon. Occasion: ${giftOccasion}. Note: "${giftCardMessage}"`,
      origin: 'Hand-packed in Lahore Hub',
      packaging: selectedBox.name,
      shelfLife: '12 Months',
      imageUrl: selectedBox.image || LOCAL_FALLBACK_IMAGES['gift-boxes'],
      galleryImages: [selectedBox.image || LOCAL_FALLBACK_IMAGES['gift-boxes']],
      variants: [
        {
          id: `var-shahi-${Date.now()}`,
          weight: `${totalWeightGrams}g Total (${selectedFillings.length} Fillings)`,
          sku: `SHAHI-MIX-${Math.floor(1000 + Math.random() * 9000)}`,
          price: totalBoxPrice,
          stock:
            selectedBox.inventoryPolicy === 'tracked' && typeof selectedBox.stock === 'number'
              ? Math.max(1, selectedBox.stock)
              : 50,
        },
      ],
      featured: true,
      bestSeller: true,
      rating: 5.0,
      reviewCount: 1,
      nutritionFacts: {
        servingSize: `${totalWeightGrams}g Assorted Shahi Mix`,
        calories: Math.round(totalWeightGrams * 5.5),
        protein: `${Math.round(totalWeightGrams * 0.18)}g`,
        healthyFats: `${Math.round(totalWeightGrams * 0.45)}g`,
        carbs: `${Math.round(totalWeightGrams * 0.22)}g`,
        fiber: `${Math.round(totalWeightGrams * 0.08)}g`,
        minerals: 'Zinc, Potassium, Iron, Essential Fatty Acids',
      },
      healthBenefits: ['Artisanal custom portion mix tailored to your preference'],
      inStock: true,
    };

    const customBuild = {
      kind: 'shahi-box' as const,
      boxId: selectedBox.id,
      items: selectedFillings.map((f) => ({
        ingredientId: f.ingredientId,
        portionId: f.portion.id,
      })),
    };

    addToCart(
      customProduct,
      customProduct.variants[0],
      1,
      `Occasion: ${giftOccasion} | To: ${giftCardRecipient || 'Beloved Family'} | Total Grams: ${totalWeightGrams}g | Note: ${giftCardMessage}`,
      selectedBox.name,
      customBuild
    );

    setIsCartOpen(true);
  };

  if (!selectedBox || boxes.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white rounded-2xl border border-[#E3DBCD] p-10 text-center space-y-3 shadow-xs">
          <Gift className="w-10 h-10 text-[#8A6123] mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-2xl sm:text-3xl text-[#0F354D] font-bold">
            Shahi Mix Gift Box Builder Currently Unavailable
          </h1>
          <p className="text-xs sm:text-sm text-[#526372] max-w-lg mx-auto">
            Our handcrafted outer box styles are currently being replenished in our warehouse. Please check back shortly or browse our ready-to-ship Gift Boxes collection.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
        <span className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#8A6123] block mb-2">
          Custom Shahi Mix Studio
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#0F354D] font-semibold">
          Build Your Own Shahi Dry Fruit Box
        </h1>
        <p className="text-xs sm:text-sm text-[#526372] mt-2.5 leading-relaxed">
          Pick your outer keepsake packaging, select exact portion weights (100g, 250g, 500g, or 1kg), and compose a complimentary calligraphy card.
        </p>
      </div>

      {builderError && (
        <div
          role="alert"
          className="max-w-3xl mx-auto mb-6 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center justify-between"
        >
          <span>{builderError}</span>
          <button
            type="button"
            onClick={() => setBuilderError(null)}
            className="underline text-[11px] cursor-pointer ml-4 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Mobile Collapsible Live Box Summary */}
      <div className="lg:hidden mb-6 bg-white border border-[#E3DBCD] rounded-2xl overflow-hidden shadow-xs">
        <button
          type="button"
          onClick={() => setMobileSummaryOpen((prev) => !prev)}
          aria-expanded={mobileSummaryOpen}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left bg-[#F1ECE2]/60"
        >
          <div>
            <span className="text-[10px] uppercase tracking-widest font-semibold text-[#8A6123] block">
              {selectedBox.name} · {selectedFillings.length}/{selectedBox.capacity} Slots
            </span>
            <span className="font-serif text-base font-bold text-[#0F354D] tabular-nums">
              Total: Rs. {totalBoxPrice.toLocaleString()} ({totalWeightGrams}g)
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F354D]">
            <span>{mobileSummaryOpen ? 'Hide' : 'Review'}</span>
            {mobileSummaryOpen ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {mobileSummaryOpen && (
          <div className="p-4 border-t border-[#E3DBCD] space-y-3">
            {selectedFillings.length === 0 ? (
              <p className="text-xs text-[#526372]">No portion fillings selected yet.</p>
            ) : (
              <div className="space-y-2">
                {selectedFillings.map((f) => (
                  <div key={f.ingredientId} className="flex items-center justify-between text-xs">
                    <span className="text-[#15222E] font-medium">
                      {f.name} ({f.portion.weight})
                    </span>
                    <span className="font-semibold text-[#0F354D] tabular-nums">
                      Rs. {f.portion.price.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={handleAddBoxToCart}
              className="w-full py-3 bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
              <span>Add Custom Box · Rs. {totalBoxPrice.toLocaleString()}</span>
            </button>
          </div>
        )}
      </div>

      {/* Stepper Header */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-3 sm:gap-8 mb-8 sm:mb-10 border-b border-[#E3DBCD] pb-4">
        <button
          type="button"
          onClick={() => setStep(1)}
          className={`flex items-center space-x-2 text-xs uppercase tracking-wider font-bold pb-2 cursor-pointer transition-all ${
            step === 1
              ? 'text-[#0F354D] border-b-2 border-[#0F354D]'
              : 'text-[#526372] hover:text-[#15222E]'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-md text-[10px] flex items-center justify-center font-bold ${
              step === 1 ? 'bg-[#0F354D] text-[#FAF7F1]' : 'bg-[#F1ECE2] text-[#0F354D]'
            }`}
          >
            1
          </span>
          <span>Outer Box Craft</span>
        </button>

        <button
          type="button"
          onClick={() => setStep(2)}
          className={`flex items-center space-x-2 text-xs uppercase tracking-wider font-bold pb-2 cursor-pointer transition-all ${
            step === 2
              ? 'text-[#0F354D] border-b-2 border-[#0F354D]'
              : 'text-[#526372] hover:text-[#15222E]'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-md text-[10px] flex items-center justify-center font-bold ${
              step === 2 ? 'bg-[#0F354D] text-[#FAF7F1]' : 'bg-[#F1ECE2] text-[#0F354D]'
            }`}
          >
            2
          </span>
          <span>
            Select Grams &amp; Products ({selectedFillings.length}/{selectedBox.capacity})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStep(3)}
          className={`flex items-center space-x-2 text-xs uppercase tracking-wider font-bold pb-2 cursor-pointer transition-all ${
            step === 3
              ? 'text-[#0F354D] border-b-2 border-[#0F354D]'
              : 'text-[#526372] hover:text-[#15222E]'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-md text-[10px] flex items-center justify-center font-bold ${
              step === 3 ? 'bg-[#0F354D] text-[#FAF7F1]' : 'bg-[#F1ECE2] text-[#0F354D]'
            }`}
          >
            3
          </span>
          <span>Ribbon &amp; Card Message</span>
        </button>
      </div>

      {/* Main Grid: Options on Left, Live Box Summary on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Step Content */}
        <div className="lg:col-span-2">
          {/* STEP 1: BOX SELECTION */}
          {step === 1 && (
            <div className="space-y-6">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#15222E]">
                Step 1: Choose Your Outer Keepsake Packaging
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {boxes.map((box) => {
                  const isSel = selectedBox.id === box.id;
                  const boxAvailable = isBoxAvailable(box);
                  return (
                    <button
                      key={box.id}
                      type="button"
                      onClick={() => {
                        if (!boxAvailable) {
                          setBuilderError(`"${box.name}" is currently out of stock.`);
                          return;
                        }
                        setBuilderError(null);
                        setSelectedBox(box);
                        if (selectedFillings.length > box.capacity) {
                          setSelectedFillings(selectedFillings.slice(0, box.capacity));
                        }
                      }}
                      className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                        !boxAvailable
                          ? 'border-[#E3DBCD] bg-[#F1ECE2]/70 opacity-60 cursor-not-allowed'
                          : isSel
                          ? 'border-[#0F354D] bg-white shadow-md ring-2 ring-[#0F354D]/15 cursor-pointer'
                          : 'border-[#E3DBCD] bg-[#FAF7F1] hover:bg-white cursor-pointer'
                      }`}
                    >
                      <div className="w-full">
                        <div className="aspect-4/3 rounded-xl overflow-hidden mb-3 bg-[#F1ECE2] relative">
                          <ResponsiveImage
                            src={box.image || LOCAL_FALLBACK_IMAGES['gift-boxes']}
                            fallbackSrc={LOCAL_FALLBACK_IMAGES['gift-boxes']}
                            alt={box.name}
                            width={480}
                            height={358}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 33vw, 240px"
                            className="w-full h-full object-cover"
                          />
                          {!boxAvailable && (
                            <span className="absolute top-2 right-2 bg-rose-700 text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded-md">
                              Out of Stock
                            </span>
                          )}
                        </div>
                        <h3 className="font-serif text-base font-bold text-[#15222E] leading-snug mb-1">
                          {box.name}
                        </h3>
                        <p className="text-xs text-[#526372] mb-3 leading-relaxed">
                          {box.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#E3DBCD] flex items-center justify-between w-full">
                        <span className="text-xs font-bold text-[#0F354D] tabular-nums">
                          Base: Rs. {box.basePrice.toLocaleString()}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider bg-[#F1ECE2] px-2 py-0.5 rounded-md font-semibold text-[#15222E]">
                          {box.capacity} Slots
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end pt-4">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-6 py-3 bg-[#0F354D] text-[#FAF7F1] text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-[#0A2536] flex items-center space-x-2 cursor-pointer shadow-sm"
                >
                  <span>Select Grams &amp; Products</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: INGREDIENTS & GRAM WEIGHTS */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#15222E]">
                    Step 2: Pick Products &amp; Portion Weights
                  </h2>
                  <p className="text-xs text-[#526372]">
                    Selected:{' '}
                    <strong className="text-[#0F354D]">
                      {selectedFillings.length} of {selectedBox.capacity}
                    </strong>{' '}
                    slots · Total Net Weight:{' '}
                    <strong className="text-[#0F354D] tabular-nums">{totalWeightGrams}g</strong> (
                    {(totalWeightGrams / 1000).toFixed(2)} kg)
                  </p>
                </div>

                {selectedFillings.length === selectedBox.capacity && (
                  <span className="bg-[#366C26]/10 text-[#366C26] text-[11px] font-semibold px-2.5 py-1 rounded-md flex items-center space-x-1 border border-[#366C26]/30">
                    <Check className="w-3.5 h-3.5 text-[#366C26]" aria-hidden="true" />
                    <span>Box Capacity Full</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4">
                {ingredients.length === 0 ? (
                  <div className="p-8 bg-white rounded-2xl border border-[#E3DBCD] text-center text-xs text-[#526372]">
                    No dry fruit portions are currently available in stock. Please check back soon.
                  </div>
                ) : (
                  ingredients.map((ing) => {
                    const currentSelected = selectedFillings.find((f) => f.ingredientId === ing.id);
                    const hasAnyPortion = ing.portions.some((p) =>
                      isIngredientPortionAvailable(ing, p)
                    );
                    return (
                      <div
                        key={ing.id}
                        className={`p-4 rounded-2xl border transition-all ${
                          !hasAnyPortion
                            ? 'border-[#E3DBCD] bg-[#F1ECE2]/60 opacity-60'
                            : currentSelected
                            ? 'border-[#0F354D] bg-white shadow-sm ring-1 ring-[#0F354D]/15'
                            : 'border-[#E3DBCD] bg-[#FAF7F1]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-center space-x-3.5">
                            <ResponsiveImage
                              src={ing.image || LOCAL_FALLBACK_IMAGES.mixed}
                              fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                              alt={ing.name}
                              width={64}
                              height={64}
                              sizes="64px"
                              pictureClassName="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-[#E3DBCD] block"
                              className="w-full h-full object-cover"
                            />
                            <div>
                              <h3 className="text-sm font-bold text-[#15222E]">{ing.name}</h3>
                              <span className="text-[11px] text-[#526372] block tabular-nums">
                                {hasAnyPortion
                                  ? ing.inventoryPolicy !== 'unlimited' &&
                                    typeof ing.stockGrams === 'number'
                                    ? `In Stock (${ing.stockGrams}g available)`
                                    : 'Available in 100g, 250g, 500g, 1kg'
                                  : 'Out of Stock'}
                              </span>
                            </div>
                          </div>

                          {/* Weight selector buttons */}
                          <div className="flex flex-wrap items-center gap-2">
                            {ing.portions.map((portion) => {
                              const isPortionSel = currentSelected?.portion.id === portion.id;
                              const portionAvailable = isIngredientPortionAvailable(ing, portion);
                              return (
                                <button
                                  key={portion.id}
                                  type="button"
                                  disabled={!portionAvailable}
                                  onClick={() => handleSelectPortion(ing, portion)}
                                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex flex-col items-center min-w-[74px] ${
                                    !portionAvailable
                                      ? 'bg-[#F1ECE2] border border-[#E3DBCD] text-[#526372] cursor-not-allowed line-through'
                                      : isPortionSel
                                      ? 'bg-[#0F354D] text-white shadow-sm cursor-pointer'
                                      : 'bg-white border border-[#E3DBCD] text-[#15222E] hover:border-[#0F354D] cursor-pointer'
                                  }`}
                                >
                                  <span className="tabular-nums">{portion.weight}</span>
                                  <span
                                    className={`text-[10px] font-medium mt-0.5 tabular-nums ${
                                      !portionAvailable
                                        ? 'text-[#526372]'
                                        : isPortionSel
                                        ? 'text-[#FAF7F1]/85'
                                        : 'text-[#526372]'
                                    }`}
                                  >
                                    Rs. {portion.price.toLocaleString()}
                                  </span>
                                </button>
                              );
                            })}

                            {currentSelected && (
                              <button
                                type="button"
                                onClick={() => removeFilling(ing.id)}
                                className="p-2 text-rose-700 hover:bg-rose-50 rounded-xl cursor-pointer"
                                aria-label={`Remove ${ing.name}`}
                                title="Remove item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 border border-[#E3DBCD] text-xs font-bold uppercase tracking-wider rounded-xl text-[#15222E] hover:bg-[#F1ECE2] cursor-pointer"
                >
                  Back to Outer Box
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  disabled={selectedFillings.length === 0}
                  className="px-6 py-3 bg-[#0F354D] text-[#FAF7F1] text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-[#0A2536] flex items-center space-x-2 cursor-pointer shadow-sm disabled:opacity-50"
                >
                  <span>Ribbon &amp; Card Message</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: RIBBON & GREETING */}
          {step === 3 && (
            <div className="space-y-6">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#15222E]">
                Step 3: Satin Ribbon &amp; Calligraphy Card
              </h2>

              <div>
                <span className="text-xs font-bold text-[#15222E] block mb-2 uppercase tracking-wider">
                  Ribbon Color:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {RIBBON_COLORS.map((rc) => {
                    const isSel = ribbonColor === rc.name;
                    return (
                      <button
                        key={rc.name}
                        type="button"
                        onClick={() => setRibbonColor(rc.name)}
                        className={`p-3 rounded-xl border flex items-center space-x-2 text-xs font-semibold cursor-pointer transition-all ${
                          isSel
                            ? 'border-[#0F354D] bg-white shadow-xs ring-1 ring-[#0F354D]/20'
                            : 'border-[#E3DBCD] bg-[#FAF7F1] hover:bg-white'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-black/20 shrink-0"
                          style={{ backgroundColor: rc.hex }}
                        />
                        <span className="truncate text-[#15222E]">{rc.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="gift-occasion"
                    className="text-xs font-bold text-[#15222E] block mb-1 uppercase tracking-wider"
                  >
                    Occasion / Event:
                  </label>
                  <select
                    id="gift-occasion"
                    value={giftOccasion}
                    onChange={(e) => setGiftOccasion(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E]"
                  >
                    <option>Wedding / Shadi Mubarak</option>
                    <option>Eid Mubarak Greetings</option>
                    <option>Corporate Appreciation &amp; VIP Delegate</option>
                    <option>Newborn Mubarakbaad</option>
                    <option>Hajj &amp; Umrah Welcome</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="gift-recipient"
                    className="text-xs font-bold text-[#15222E] block mb-1 uppercase tracking-wider"
                  >
                    Recipient Name / Family:
                  </label>
                  <input
                    id="gift-recipient"
                    type="text"
                    value={giftCardRecipient}
                    onChange={(e) => setGiftCardRecipient(e.target.value)}
                    placeholder="e.g. Mr. & Mrs. Tariq Aziz"
                    className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="gift-card-message"
                  className="text-xs font-bold text-[#15222E] block mb-1 uppercase tracking-wider"
                >
                  Printed Calligraphy Card Message:
                </label>
                <textarea
                  id="gift-card-message"
                  rows={3}
                  value={giftCardMessage}
                  onChange={(e) => setGiftCardMessage(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E] leading-relaxed"
                />
              </div>

              <div className="flex justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 border border-[#E3DBCD] text-xs font-bold uppercase tracking-wider rounded-xl text-[#15222E] hover:bg-[#F1ECE2] cursor-pointer"
                >
                  Back to Ingredients
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Summary Sidebar */}
        <div className="bg-white rounded-2xl p-6 border border-[#E3DBCD] shadow-sm flex flex-col justify-between h-fit lg:sticky lg:top-24">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <Gift className="w-4 h-4 text-[#8A6123]" aria-hidden="true" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#0F354D]">
                Shahi Mix Summary
              </span>
            </div>

            <h3 className="font-serif text-xl font-bold text-[#15222E] mb-1">
              {selectedBox.name}
            </h3>
            <p className="text-xs text-[#526372] mb-4">
              Ribbon: <span className="font-semibold text-[#15222E]">{ribbonColor}</span> ·{' '}
              {giftOccasion}
            </p>

            <div className="aspect-4/3 rounded-xl overflow-hidden bg-[#F1ECE2] mb-4 border border-[#E3DBCD]">
              <ResponsiveImage
                src={selectedBox.image || LOCAL_FALLBACK_IMAGES['gift-boxes']}
                fallbackSrc={LOCAL_FALLBACK_IMAGES['gift-boxes']}
                alt={selectedBox.name}
                width={480}
                height={358}
                sizes="(max-width: 1024px) 100vw, 360px"
                className="w-full h-full object-cover"
              />
            </div>

            {/* Selected items with portion weights */}
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#526372] uppercase tracking-wider">
                <span>
                  Selected Items ({selectedFillings.length}/{selectedBox.capacity}):
                </span>
                <span className="text-[#0F354D] tabular-nums">{totalWeightGrams}g</span>
              </div>

              {selectedFillings.length === 0 ? (
                <p className="text-xs text-[#526372] py-2">
                  No dry fruit portions selected yet. Step 2 allows choosing portions in 100g, 250g, 500g, or 1kg.
                </p>
              ) : (
                selectedFillings.map((f) => (
                  <div
                    key={f.ingredientId}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-[#E3DBCD]/60"
                  >
                    <div>
                      <span className="font-semibold text-[#15222E] block truncate max-w-[155px]">
                        {f.name}
                      </span>
                      <span className="text-[10px] bg-[#0F354D] px-2 py-0.5 rounded text-[#FAF7F1] font-semibold tabular-nums inline-block mt-0.5">
                        {f.portion.weight} ({f.portion.weightGrams}g)
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-[#0F354D] tabular-nums">
                        Rs. {f.portion.price.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFilling(f.ingredientId)}
                        className="text-[#526372] hover:text-rose-700 cursor-pointer"
                        aria-label={`Remove ${f.name}`}
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Total weight & price Breakdown */}
            <div className="bg-[#FAF7F1] p-4 rounded-xl border border-[#E3DBCD] space-y-2 text-xs text-[#526372] mb-6">
              <div className="flex justify-between items-center">
                <span className="flex items-center space-x-1">
                  <Scale className="w-3.5 h-3.5 text-[#0F354D]" aria-hidden="true" />
                  <span>Total Net Weight:</span>
                </span>
                <span className="font-bold text-[#0F354D] tabular-nums">
                  {totalWeightGrams}g ({(totalWeightGrams / 1000).toFixed(2)} kg)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Box Craftsmanship:</span>
                <span className="tabular-nums text-[#15222E]">
                  Rs. {selectedBox.basePrice.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Portion Fillings:</span>
                <span className="tabular-nums text-[#15222E]">
                  Rs. {fillingsPrice.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Calligraphy Card:</span>
                <span className="text-[#366C26] font-semibold">Complimentary</span>
              </div>
              <div className="pt-2 border-t border-[#E3DBCD] flex justify-between font-bold text-sm text-[#0F354D]">
                <span>Total Box Price:</span>
                <span className="font-serif text-lg tabular-nums">
                  Rs. {totalBoxPrice.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleAddBoxToCart}
              className="w-full py-4 bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center space-x-2 shadow-sm transition-all cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
              <span>Add Custom Shahi Mix to Cart</span>
            </button>

            <a
              href={whatsappOrderHref}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="gift-box-whatsapp-order-cta"
              className="w-full min-h-[44px] py-3.5 px-4 bg-[#366C26] hover:bg-[#2B571E] text-[#FAF7F1] rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Order on WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
