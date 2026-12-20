import React, { useState } from 'react';
import { Product, ProductVariant } from '../types';
import { useStore } from '../context/StoreContext';
import { Heart, Star, ShoppingBag, Eye, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getCategoryFallbackImage } from '../utils/imageFallback';
import { ResponsiveImage } from './ResponsiveImage';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const navigate = useNavigate();

  const variants = product.variants && product.variants.length > 0 ? product.variants : [];
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    variants[0] || null
  );
  const [addedAnimation, setAddedAnimation] = useState(false);

  const isWishlisted = wishlist.includes(product.id);
  const currentPrice = selectedVariant ? selectedVariant.salePrice || selectedVariant.price : null;
  const originalPrice =
    selectedVariant && selectedVariant.salePrice ? selectedVariant.price : null;
  const discountPercent =
    originalPrice && currentPrice !== null
      ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100)
      : null;

  const openDetail = () => {
    navigate(`/product/${product.slug}`);
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!selectedVariant || selectedVariant.stock <= 0 || !product.inStock) return;
    addToCart(product, selectedVariant, 1);
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1200);
  };

  return (
    <article className="group bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden hover:shadow-lg hover:border-[#0F354D]/35 transition-all duration-300 flex flex-col justify-between relative">
      {/* Top Image Area */}
      <div className="relative aspect-4/3 w-full bg-[#F1ECE2] overflow-hidden">
        <button
          type="button"
          onClick={openDetail}
          aria-label={`View ${product.name}`}
          className="block w-full h-full cursor-pointer text-left"
        >
          <ResponsiveImage
            src={product.imageUrl || getCategoryFallbackImage(product.category)}
            fallbackSrc={getCategoryFallbackImage(product.category)}
            alt={product.name}
            width={800}
            height={597}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
          />

          {/* Subtle Hover View CTA */}
          <span className="hidden sm:flex absolute inset-0 bg-[#0A2536]/15 opacity-0 group-hover:opacity-100 transition-opacity items-center justify-center pointer-events-none">
            <span className="bg-white/95 text-[#0F354D] text-xs font-semibold px-3.5 py-1.5 rounded-xl shadow-md flex items-center space-x-1.5">
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>View Harvest</span>
            </span>
          </span>
        </button>

        {/* Restrained Top-Left Status Label */}
        {(discountPercent || product.bestSeller) && (
          <div className="absolute top-3 left-3 flex flex-col gap-1 z-10 pointer-events-none">
            {discountPercent && (
              <span className="bg-[#8A6123] text-white text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md">
                {discountPercent}% Off
              </span>
            )}
            {product.bestSeller && (
              <span className="bg-[#0F354D] text-[#FAF7F1] text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-md">
                Curator’s Choice
              </span>
            )}
          </div>
        )}

        {/* Wishlist Toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          className={`absolute top-3 right-3 p-2 rounded-xl backdrop-blur-md transition-all shadow-xs z-10 cursor-pointer ${
            isWishlisted
              ? 'bg-rose-50 text-rose-700 border border-rose-200'
              : 'bg-white/90 text-[#15222E] hover:bg-white hover:text-rose-700'
          }`}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Unboxed Metadata Row */}
          <div className="flex items-center justify-between text-[11px] text-[#526372] uppercase tracking-[0.12em] font-semibold mb-1.5 gap-2">
            <span className="text-[#366C26] truncate">{product.categoryLabel}</span>
            {product.origin && (
              <span className="truncate max-w-[135px] text-[#526372] font-normal normal-case tracking-normal">
                {product.origin.split(',')[0]}
              </span>
            )}
          </div>

          <h3 className="font-serif text-xl font-semibold text-[#0F354D] leading-snug mb-1.5">
            <button
              type="button"
              onClick={openDetail}
              className="text-left hover:text-[#366C26] transition-colors line-clamp-1 cursor-pointer w-full"
            >
              {product.name}
            </button>
          </h3>

          {/* Rating */}
          <div className="flex items-center space-x-1.5 mb-2.5">
            <div role="img" className="flex text-[#8A6123]" aria-label={`Rated ${product.rating} out of 5`}>
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  aria-hidden="true"
                  className={`w-3 h-3 ${
                    i < Math.floor(product.rating)
                      ? 'fill-current'
                      : 'text-[#E3DBCD]'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs font-semibold text-[#15222E] tabular-nums">
              {product.rating}
            </span>
            <span className="text-[11px] text-[#526372] tabular-nums">
              ({product.reviewCount})
            </span>
          </div>

          <p className="text-xs text-[#526372] line-clamp-2 mb-4 leading-relaxed font-sans">
            {product.shortDescription}
          </p>

          {/* Weight Variant Selector */}
          {variants.length > 0 && (
            <div className="mb-4">
              <div className="flex flex-wrap gap-1.5">
                {variants.map((v) => {
                  const isSelected = selectedVariant?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedVariant(v);
                      }}
                      className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F354D] text-white font-semibold'
                          : 'bg-[#FAF7F1] text-[#15222E] hover:bg-[#F1ECE2] border border-[#E3DBCD]'
                      }`}
                    >
                      {v.weight}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer: Pricing & Quick Add */}
        <div className="pt-3.5 border-t border-[#E3DBCD] flex items-center justify-between gap-2">
          <div>
            {currentPrice !== null ? (
              <>
                <div className="flex items-baseline space-x-2">
                  <span className="font-serif text-lg font-bold text-[#0F354D] tabular-nums">
                    Rs. {currentPrice.toLocaleString()}
                  </span>
                  {originalPrice && (
                    <span className="text-xs text-[#526372] line-through tabular-nums">
                      Rs. {originalPrice.toLocaleString()}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-[#526372] block">
                  {selectedVariant && selectedVariant.stock > 0 && product.inStock ? (
                    <span className="text-[#366C26] font-semibold">In Stock</span>
                  ) : (
                    <span className="text-[#8A6123] font-semibold">Restocking</span>
                  )}
                  {selectedVariant?.sku ? ` · ${selectedVariant.sku}` : ''}
                </span>
              </>
            ) : (
              <span className="text-xs font-semibold text-[#526372]">View Options</span>
            )}
          </div>

          {selectedVariant ? (
            <button
              type="button"
              disabled={selectedVariant.stock <= 0 || !product.inStock}
              onClick={handleQuickAdd}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center space-x-1.5 transition-all cursor-pointer shrink-0 ${
                addedAnimation
                  ? 'bg-[#366C26] text-white'
                  : selectedVariant.stock <= 0 || !product.inStock
                  ? 'bg-[#F1ECE2] text-[#526372] cursor-not-allowed'
                  : 'bg-[#0F354D] hover:bg-[#0A2536] text-white'
              }`}
            >
              {addedAnimation ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={openDetail}
              className="px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-[#0F354D] hover:bg-[#0A2536] text-white cursor-pointer"
            >
              View
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
