import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useNavigate } from 'react-router-dom';
import { ShahiMixIngredient, Product, ProductVariant } from '../types';
import { LOCAL_FALLBACK_IMAGES } from '../utils/imageFallback';
import { ResponsiveImage } from './ResponsiveImage';
import {
  Plus,
  Trash2,
  ShoppingBag,
  CheckCircle2,
  Sparkles,
  Scale,
  Search,
  ArrowRight,
  Package,
  Info,
  MessageCircle,
} from 'lucide-react';
import { getStoreContactInfo } from '../utils/storeSettings';
import { buildCustomMixWhatsAppOrderHref } from '../utils/whatsappOrder';

export interface SelectedMixItem {
  ingredientId: string;
  name: string;
  image: string;
  weightLabel: string;
  weightGrams: number;
  price: number;
}

export const CustomMixBuilder: React.FC = () => {
  const { shahiMixIngredients, addToCart, setIsCartOpen, settings } = useStore();
  const navigate = useNavigate();
  const contact = getStoreContactInfo(settings);

  const [mixTitle, setMixTitle] = useState('My Custom Pantry Super Mix');
  const [customInstructions, setCustomInstructions] = useState('');
  const [selectedItems, setSelectedItems] = useState<SelectedMixItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStockOnly, setFilterStockOnly] = useState(false);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const [itemWeightSelection, setItemWeightSelection] = useState<Record<string, string>>({});
  const [confirmClear, setConfirmClear] = useState(false);

  const DEFAULT_WEIGHT = '100g';

  const WEIGHT_OPTIONS = [
    { label: '10g', grams: 10, isKg: false },
    { label: '50g', grams: 50, isKg: false },
    { label: '100g', grams: 100, isKg: false },
    { label: '250g', grams: 250, isKg: false },
  ];

  const isIngredientTracked = (ing: ShahiMixIngredient): boolean =>
    ing.inventoryPolicy === 'tracked' ||
    (ing.inventoryPolicy !== 'unlimited' && typeof ing.stockGrams === 'number');

  const getIngredientPriceForWeight = (ing: ShahiMixIngredient, weightLabel: string): number => {
    const exactPortion = ing.portions?.find((p) => p.weight === weightLabel);
    if (exactPortion) {
      return exactPortion.price;
    }

    const p1k = ing.portions?.find((p) => p.weight === '1kg')?.price;
    const p500 = ing.portions?.find((p) => p.weight === '500g')?.price;
    const p250 = ing.portions?.find((p) => p.weight === '250g')?.price;
    const p100 = ing.portions?.find((p) => p.weight === '100g')?.price;
    const p50 = ing.portions?.find((p) => p.weight === '50g')?.price;
    const p10 = ing.portions?.find((p) => p.weight === '10g')?.price;

    const base100g =
      p100 ||
      (p250
        ? Math.round(p250 / 2.5)
        : p500
        ? Math.round(p500 / 5)
        : p1k
        ? Math.round(p1k / 10)
        : 150);
    const base1kg = p1k || (p500 ? p500 * 2 : p250 ? p250 * 4 : base100g * 10);

    if (weightLabel === '10g') return p10 || Math.max(15, Math.round(base100g / 10));
    if (weightLabel === '50g') return p50 || Math.max(50, Math.round(base100g / 2));
    if (weightLabel === '100g') return base100g;
    if (weightLabel === '250g') return p250 || Math.round(base100g * 2.375);
    if (weightLabel === '500g') return p500 || Math.round(base100g * 4.625);
    if (weightLabel === '1kg') return base1kg;
    if (weightLabel === '2kg') return Math.round(base1kg * 1.95);
    if (weightLabel === '5kg') return Math.round(base1kg * 4.75);

    return base100g;
  };

  const handleAddIngredient = (ing: ShahiMixIngredient) => {
    const chosenWeightLabel = itemWeightSelection[ing.id] || DEFAULT_WEIGHT;
    const weightOpt =
      WEIGHT_OPTIONS.find((w) => w.label === chosenWeightLabel) || WEIGHT_OPTIONS[2];
    const itemPrice = getIngredientPriceForWeight(ing, chosenWeightLabel);

    const existingGramsForIng = selectedItems
      .filter((s) => s.ingredientId === ing.id)
      .reduce((acc, s) => acc + s.weightGrams, 0);

    if (isIngredientTracked(ing) && typeof ing.stockGrams === 'number') {
      if (existingGramsForIng + weightOpt.grams > ing.stockGrams) {
        setAddedNotice(`Only ${ing.stockGrams}g of ${ing.name} currently available in stock.`);
        setTimeout(() => setAddedNotice(null), 3500);
        return;
      }
    }

    const newItem: SelectedMixItem = {
      ingredientId: ing.id,
      name: ing.name,
      image: ing.image || LOCAL_FALLBACK_IMAGES.mixed,
      weightLabel: chosenWeightLabel,
      weightGrams: weightOpt.grams,
      price: itemPrice,
    };

    setSelectedItems((prev) => {
      const existingIdx = prev.findIndex(
        (item) => item.ingredientId === ing.id && item.weightLabel === chosenWeightLabel
      );
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          price: updated[existingIdx].price + itemPrice,
          weightGrams: updated[existingIdx].weightGrams + weightOpt.grams,
        };
        return updated;
      }
      return [...prev, newItem];
    });

    setAddedNotice(`Added ${ing.name} (${chosenWeightLabel}) to your custom mix.`);
    setTimeout(() => setAddedNotice(null), 3000);
  };

  const handleRemoveItem = (index: number) => {
    setSelectedItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClearMix = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    setSelectedItems([]);
    setConfirmClear(false);
  };

  const totalWeightGrams = selectedItems.reduce((sum, item) => sum + item.weightGrams, 0);
  const totalWeightKg = (totalWeightGrams / 1000).toFixed(2);
  const totalPrice = selectedItems.reduce((sum, item) => sum + item.price, 0);
  const whatsappOrderHref = buildCustomMixWhatsAppOrderHref(contact.whatsapp, {
    mixTitle,
    items: selectedItems,
    totalWeightGrams,
    totalPrice,
    instructions: customInstructions,
  });

  const totalNutrition = selectedItems.reduce(
    (acc, item) => {
      const ing = shahiMixIngredients.find((i) => i.id === item.ingredientId);
      if (ing?.nutritionFacts) {
        const ratio = item.weightGrams / 100;
        acc.calories += ing.nutritionFacts.calories * ratio;
        acc.protein += ing.nutritionFacts.protein * ratio;
        acc.fat += ing.nutritionFacts.fat * ratio;
        acc.carbs += ing.nutritionFacts.carbs * ratio;
      }
      return acc;
    },
    { calories: 0, protein: 0, fat: 0, carbs: 0 }
  );

  const filteredCatalog = shahiMixIngredients.filter((ing) => {
    const matchesSearch = ing.name.toLowerCase().includes(searchQuery.toLowerCase());
    const available = ing.inStock && (!isIngredientTracked(ing) || (ing.stockGrams ?? 0) > 0);
    const matchesStock = filterStockOnly ? available : true;
    return matchesSearch && matchesStock;
  });

  const handleAddToCart = (directCheckout = false) => {
    if (selectedItems.length === 0) return;

    const formattedTitle = mixTitle.trim() || 'Bespoke Pantry Mix';
    const ingredientBreakdownText = selectedItems
      .map((item) => `${item.name} (${item.weightLabel})`)
      .join(' + ');

    const customProduct: Product = {
      id: `custom-mix-${Date.now()}`,
      name: formattedTitle,
      slug: `custom-mix-${Date.now()}`,
      category: 'mixed',
      categoryLabel: 'Custom Pantry Mix',
      shortDescription: `${totalWeightGrams}g custom mix containing: ${ingredientBreakdownText}`,
      description: `Bespoke pantry selection created by customer: ${ingredientBreakdownText}. Special instructions: ${
        customInstructions || 'Standard vacuum packaging.'
      }`,
      origin: 'Custom Farm Sourcing',
      packaging: 'Vacuum Sealed Airtight Pouch',
      shelfLife: '12 Months',
      imageUrl: selectedItems[0]?.image || LOCAL_FALLBACK_IMAGES.mixed,
      galleryImages: [],
      variants: [],
      featured: false,
      bestSeller: false,
      rating: 5.0,
      reviewCount: 1,
      nutritionFacts: {
        servingSize: '100g',
        calories: Math.round(totalNutrition.calories / Math.max(0.1, totalWeightGrams / 100)),
        protein: `${Math.round(totalNutrition.protein / Math.max(0.1, totalWeightGrams / 100))}g`,
        healthyFats: `${Math.round(totalNutrition.fat / Math.max(0.1, totalWeightGrams / 100))}g`,
        carbs: `${Math.round(totalNutrition.carbs / Math.max(0.1, totalWeightGrams / 100))}g`,
        fiber: '3.5g',
        minerals: 'Potassium, Zinc, Magnesium, Iron',
      },
      healthBenefits: ['Freshly Portion-Packed', '100% Raw Single-Origin Harvests'],
      inStock: true,
    };

    const customVariant: ProductVariant = {
      id: `var-custom-${Date.now()}`,
      weight:
        totalWeightGrams >= 1000
          ? `${totalWeightKg} kg (${totalWeightGrams}g)`
          : `${totalWeightGrams}g`,
      sku: `ZDS-CUSTOM-${Date.now().toString().slice(-5)}`,
      price: totalPrice,
      stock: 100,
    };

    const customBuild = {
      kind: 'custom-mix' as const,
      title: formattedTitle,
      items: selectedItems.map((item) => {
        const baseOpt = WEIGHT_OPTIONS.find((w) => w.label === item.weightLabel);
        const multiplier =
          baseOpt && baseOpt.grams > 0
            ? Math.max(1, Math.round(item.weightGrams / baseOpt.grams))
            : 1;
        return {
          ingredientId: item.ingredientId,
          weightLabel: item.weightLabel,
          multiplier,
        };
      }),
    };

    addToCart(
      customProduct,
      customVariant,
      1,
      customInstructions,
      'Custom Ingredients Pantry Bag',
      customBuild
    );

    if (directCheckout) {
      navigate('/checkout');
    } else {
      setIsCartOpen(true);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 w-full overflow-x-hidden">
      {/* Page Header */}
      <div className="text-center max-w-3xl mx-auto space-y-2.5">
        <span className="inline-flex items-center space-x-2 text-[11px] uppercase tracking-[0.22em] font-semibold text-[#8A6123]">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Bespoke Pantry Crafting</span>
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl text-[#0F354D] leading-tight font-semibold">
          Select Your Own Ingredients
        </h1>
        <p className="text-xs sm:text-sm text-[#526372] leading-relaxed">
          Handpick your favorite single-origin mountain dry fruits, nuts, and dates directly from our live pantry collection. Build your custom blend with live nutritional metrics.
        </p>
      </div>

      {/* Added Notification Feedback Banner */}
      {addedNotice && (
        <div
          role="status"
          className="p-4 bg-[#0F354D] text-[#FAF7F1] rounded-xl text-xs font-semibold flex items-center justify-between shadow-sm border border-[#D9AA62]/40"
        >
          <div className="flex items-center space-x-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#D9AA62] shrink-0" aria-hidden="true" />
            <span>{addedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setAddedNotice(null)}
            className="text-[11px] underline text-[#FAF7F1]/85 hover:text-white cursor-pointer ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Grid: Catalog Left (2 Columns) & Live Mix Summary Right (1 Column) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* LEFT AREA: Ingredients Catalog Menu */}
        <div className="lg:col-span-2 space-y-6">
          {/* Catalog Controls Header */}
          <div className="bg-white p-5 rounded-2xl border border-[#E3DBCD] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1">
              <label htmlFor="custom-mix-search" className="sr-only">
                Search pantry ingredients
              </label>
              <Search className="w-4 h-4 text-[#526372] absolute left-3.5 top-3" aria-hidden="true" />
              <input
                id="custom-mix-search"
                type="text"
                placeholder="Search ingredients (e.g. Pine Nuts, Mamra, Ajwa)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl text-xs text-[#15222E] focus:border-[#0F354D]"
              />
            </div>

            <div className="flex items-center space-x-3 shrink-0">
              <label className="flex items-center space-x-2 text-xs font-semibold text-[#15222E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterStockOnly}
                  onChange={(e) => setFilterStockOnly(e.target.checked)}
                  className="rounded text-[#0F354D] focus:ring-0"
                />
                <span>In Stock Only</span>
              </label>

              <span className="text-xs text-[#526372] tabular-nums">
                {filteredCatalog.length} {filteredCatalog.length === 1 ? 'Item' : 'Items'}
              </span>
            </div>
          </div>

          {/* Ingredients Menu Cards Grid */}
          {filteredCatalog.length === 0 ? (
            <div className="p-10 bg-white rounded-2xl border border-[#E3DBCD] text-center space-y-2">
              <p className="font-serif text-lg font-bold text-[#15222E]">
                {shahiMixIngredients.length === 0
                  ? 'Custom Mix Ingredients Are Being Replenished'
                  : 'No matching ingredients found'}
              </p>
              <p className="text-xs text-[#526372]">
                {shahiMixIngredients.length === 0
                  ? 'Please browse our pre-packed harvests in the shop while our pantry ingredient pool refreshes.'
                  : 'Try clearing your search filter or unchecking In Stock Only.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {filteredCatalog.map((ing) => {
                const currentWeightLabel = itemWeightSelection[ing.id] || DEFAULT_WEIGHT;
                const currentPrice = getIngredientPriceForWeight(ing, currentWeightLabel);
                const ingAvailable =
                  ing.inStock && (!isIngredientTracked(ing) || (ing.stockGrams ?? 0) > 0);

                return (
                  <div
                    key={ing.id}
                    className="bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                  >
                    <div className="p-5 space-y-4">
                      {/* Image & Status */}
                      <div className="aspect-4/3 rounded-xl overflow-hidden bg-[#F1ECE2] relative border border-[#E3DBCD]/60">
                        <ResponsiveImage
                          src={ing.image || LOCAL_FALLBACK_IMAGES.mixed}
                          fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                          alt={ing.name}
                          width={480}
                          height={358}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
                        />
                        <span
                          className={`absolute top-3 right-3 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md ${
                            ingAvailable
                              ? 'bg-[#0F354D] text-[#FAF7F1]'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {ingAvailable ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </div>

                      {/* Ingredient Title & Details */}
                      <div>
                        <h2 className="font-serif text-lg font-bold text-[#15222E]">{ing.name}</h2>
                        <div className="flex flex-wrap gap-2 mt-1.5">
                          {ing.nutritionFacts && (
                            <>
                              <span className="text-[10px] bg-[#FAF7F1] text-[#0F354D] px-2 py-0.5 rounded-md font-semibold border border-[#E3DBCD] tabular-nums">
                                {ing.nutritionFacts.calories} kcal / 100g
                              </span>
                              <span className="text-[10px] bg-[#FAF7F1] text-[#0F354D] px-2 py-0.5 rounded-md font-semibold border border-[#E3DBCD] tabular-nums">
                                {ing.nutritionFacts.protein}g Protein
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Weight Selection Buttons (Grams) */}
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold text-[#526372] block">
                          Select Portion Weight:
                        </span>
                        <div className="grid grid-cols-4 gap-1 bg-[#FAF7F1] p-1 rounded-xl border border-[#E3DBCD]">
                          {WEIGHT_OPTIONS.map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() =>
                                setItemWeightSelection((prev) => ({
                                  ...prev,
                                  [ing.id]: opt.label,
                                }))
                              }
                              className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer tabular-nums ${
                                currentWeightLabel === opt.label
                                  ? 'bg-[#0F354D] text-white shadow-xs'
                                  : 'text-[#526372] hover:text-[#0F354D]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Card Action Footer */}
                    <div className="p-5 pt-3 border-t border-[#E3DBCD]/60 bg-[#FAF7F1]/70 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-[#526372] block uppercase tracking-wider">
                          Portion Price
                        </span>
                        <span className="font-serif text-lg font-bold text-[#0F354D] tabular-nums">
                          Rs. {currentPrice.toLocaleString()}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddIngredient(ing)}
                        disabled={!ingAvailable}
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                          ingAvailable
                            ? 'bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] shadow-xs'
                            : 'bg-[#F1ECE2] text-[#526372] cursor-not-allowed'
                        }`}
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Add ({currentWeightLabel})</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT AREA: Custom Mix Recipe Tray & Subtotal Summary */}
        <div className="lg:sticky lg:top-24 space-y-6">
          <div className="bg-white rounded-2xl border border-[#E3DBCD] p-6 shadow-sm space-y-5">
            {/* Tray Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#E3DBCD]">
              <div className="flex items-center space-x-2">
                <Package className="w-5 h-5 text-[#0F354D]" />
                <h2 className="font-serif text-xl font-bold text-[#15222E]">Your Custom Mix</h2>
              </div>

              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearMix}
                  className="text-xs text-rose-700 hover:underline flex items-center space-x-1 cursor-pointer font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{confirmClear ? 'Confirm Clear' : 'Clear All'}</span>
                </button>
              )}
            </div>

            {/* Custom Mix Title Input */}
            <div>
              <label
                htmlFor="custom-mix-title"
                className="text-xs font-bold text-[#15222E] block mb-1"
              >
                Name Your Custom Mix:
              </label>
              <input
                id="custom-mix-title"
                type="text"
                value={mixTitle}
                onChange={(e) => setMixTitle(e.target.value)}
                placeholder="e.g. Royal Winter Energy Blend"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl text-xs font-serif font-bold text-[#15222E] focus:bg-white focus:border-[#0F354D]"
              />
            </div>

            {/* Nutrition Calculator Live Dashboard */}
            {selectedItems.length > 0 && (
              <div className="bg-[#0F354D] rounded-xl p-4 border border-[#D9AA62]/30">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-3.5 h-3.5 text-[#D9AA62]" aria-hidden="true" />
                  <span className="text-[10px] font-bold text-[#FAF7F1] uppercase tracking-widest">
                    Live Nutrition Tracker
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="text-center">
                    <div className="text-[10px] text-white/80 uppercase">Calories</div>
                    <div className="text-lg font-serif font-bold text-white leading-none tabular-nums">
                      {Math.round(totalNutrition.calories)}
                    </div>
                    <div className="text-[9px] text-[#D9AA62]">kcal</div>
                  </div>
                  <div className="text-center border-x border-white/15 px-2">
                    <div className="text-[10px] text-white/80 uppercase">Protein</div>
                    <div className="text-lg font-serif font-bold text-white leading-none tabular-nums">
                      {totalNutrition.protein.toFixed(1)}
                    </div>
                    <div className="text-[9px] text-[#D9AA62]">grams</div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] text-white/80 uppercase">Healthy Fat</div>
                    <div className="text-lg font-serif font-bold text-white leading-none tabular-nums">
                      {totalNutrition.fat.toFixed(1)}
                    </div>
                    <div className="text-[9px] text-[#D9AA62]">grams</div>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-white/15 flex justify-between items-center">
                  <span className="text-[10px] text-white/80">Total Carbs</span>
                  <span className="text-xs font-bold text-white tabular-nums">
                    {totalNutrition.carbs.toFixed(1)}g
                  </span>
                </div>
              </div>
            )}

            {/* Selected Ingredients List */}
            {selectedItems.length === 0 ? (
              <div className="py-10 text-center bg-[#FAF7F1] rounded-xl border border-dashed border-[#E3DBCD] p-6 space-y-3">
                <Scale className="w-8 h-8 text-[#526372] mx-auto" aria-hidden="true" />
                <p className="text-xs text-[#526372]">
                  Your custom mix tray is empty. Pick ingredients to see live nutrition and pricing.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {selectedItems.map((item, idx) => (
                  <div
                    key={`${item.ingredientId}-${idx}`}
                    className="p-3 bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <ResponsiveImage
                        src={item.image || LOCAL_FALLBACK_IMAGES.mixed}
                        fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                        alt={item.name}
                        width={40}
                        height={40}
                        sizes="40px"
                        pictureClassName="w-10 h-10 rounded-lg overflow-hidden border border-[#E3DBCD] shrink-0 block"
                        className="w-full h-full object-cover"
                      />
                      <div className="min-w-0">
                        <span className="font-bold text-[#15222E] block truncate">{item.name}</span>
                        <span className="text-[11px] text-[#8A6123] font-semibold tabular-nums">
                          {item.weightLabel} ({item.weightGrams}g)
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      <span className="font-serif font-bold text-[#0F354D] tabular-nums">
                        Rs. {item.price.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-[#526372] hover:text-rose-700 cursor-pointer p-1"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Weight & Price Calculations Box */}
            <div className="p-4 bg-[#0F354D] text-[#FAF7F1] rounded-xl space-y-3">
              <div className="flex items-center justify-between text-xs border-b border-white/15 pb-2">
                <span className="text-[#D9AA62] font-bold uppercase text-[10px] tracking-wider">
                  Total Mix Weight
                </span>
                <span className="font-bold tabular-nums">
                  {totalWeightGrams} g ({totalWeightKg} kg)
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-white/90 block">Mix Subtotal</span>
                  <span className="text-[10px] text-[#FAF7F1]/80">Free Delivery over Rs. 3,500</span>
                </div>
                <span className="font-serif text-2xl font-bold text-white tabular-nums">
                  Rs. {totalPrice.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Special Instructions */}
            <div>
              <label
                htmlFor="custom-mix-notes"
                className="text-xs font-bold text-[#15222E] block mb-1"
              >
                Packaging Instructions (Optional):
              </label>
              <textarea
                id="custom-mix-notes"
                rows={2}
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                placeholder="e.g. Vacuum pack each ingredient separately..."
                className="w-full p-2.5 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl text-xs text-[#15222E] focus:border-[#0F354D]"
              />
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleAddToCart(false)}
                disabled={selectedItems.length === 0}
                className={`w-full py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                  selectedItems.length > 0
                    ? 'bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] shadow-sm'
                    : 'bg-[#F1ECE2] text-[#526372] cursor-not-allowed'
                }`}
              >
                <ShoppingBag className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
                <span>Add Custom Mix to Cart</span>
              </button>

              <button
                type="button"
                onClick={() => handleAddToCart(true)}
                disabled={selectedItems.length === 0}
                className={`w-full py-3 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center space-x-2 transition-all cursor-pointer border ${
                  selectedItems.length > 0
                    ? 'border-[#0F354D] text-[#0F354D] hover:bg-[#0F354D] hover:text-white'
                    : 'border-[#E3DBCD] text-[#526372] cursor-not-allowed'
                }`}
              >
                <span>Instant Checkout</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <a
                href={whatsappOrderHref}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="custom-mix-whatsapp-order-cta"
                className="w-full min-h-[44px] py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider bg-[#366C26] hover:bg-[#2B571E] text-[#FAF7F1] flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Guarantee Box */}
          <div className="p-4 bg-white rounded-2xl border border-[#E3DBCD] text-xs text-[#526372] space-y-1.5">
            <div className="flex items-center space-x-2 text-[#0F354D] font-semibold">
              <Info className="w-4 h-4 text-[#8A6123]" aria-hidden="true" />
              <span>Freshness &amp; Sourcing Promise</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Every custom ingredient order is hand-inspected, weigh-verified, and vacuum-sealed for oil preservation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
