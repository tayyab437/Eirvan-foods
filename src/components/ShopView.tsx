import React, { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { ProductCard } from './ProductCard';
import { Product } from '../types';
import { Search, SlidersHorizontal, X } from 'lucide-react';

function getProductPrimaryPrice(product: Product): number {
  const firstVariant = product.variants?.[0];
  if (!firstVariant) return 0;
  return firstVariant.salePrice || firstVariant.price;
}

export const ShopView: React.FC = () => {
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
        <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#366C26]">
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
                  ? 'text-[#0F354D] font-bold border-b-2 border-[#366C26]'
                  : 'text-[#526372] hover:text-[#0F354D]'
              }`}
            >
              <span>{cat.name}</span>
              <span className="ml-1.5 text-[10px] text-[#8A6123] font-semibold tabular-nums">({cat.count})</span>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-[#E3DBCD] rounded-2xl p-4 sm:p-5 mb-10 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
          <div className="flex flex-1 items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search aria-hidden="true" className="w-4 h-4 text-[#526372] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleLocalSearchChange(e.target.value)}
                placeholder="Search harvest, origin, or type..."
                aria-label="Search pantry products"
                className="w-full pl-9 pr-8 py-2 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl text-xs text-[#15222E] focus:border-[#0F354D]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleLocalSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-2.5 text-[#526372] hover:text-[#0F354D] cursor-pointer"
                >
                  <X aria-hidden="true" className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              aria-expanded={mobileFiltersOpen}
              className="md:hidden px-3 py-2 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl text-xs font-semibold text-[#0F354D] flex items-center space-x-1.5 cursor-pointer"
            >
              <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5" />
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
