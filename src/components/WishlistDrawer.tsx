import React, { useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { useNavigate } from 'react-router-dom';
import { X, Heart, ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import { getCategoryFallbackImage, handleImageError } from '../utils/imageFallback';

export const WishlistDrawer: React.FC = () => {
  const navigate = useNavigate();
  const {
    products,
    wishlist,
    isWishlistOpen,
    setIsWishlistOpen,
    toggleWishlist,
    addToCart,
  } = useStore();

  useEffect(() => {
    if (!isWishlistOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsWishlistOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isWishlistOpen, setIsWishlistOpen]);

  if (!isWishlistOpen) return null;

  const wishlistedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-[#0A2536]/60 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wishlist-drawer-title"
    >
      <div className="absolute inset-0" onClick={() => setIsWishlistOpen(false)} />
      <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between border-l border-[#E3DBCD]">
        <div className="px-6 py-4.5 bg-[#FAF7F1] border-b border-[#E3DBCD] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <Heart className="w-5 h-5 text-[#B5843A] fill-current" />
            <h3 id="wishlist-drawer-title" className="font-serif text-xl font-semibold text-[#0F354D]">
              Saved Pantry ({wishlistedProducts.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setIsWishlistOpen(false)}
            className="p-2 rounded-xl hover:bg-[#F1ECE2] text-[#526372] hover:text-[#15222E] transition-colors cursor-pointer"
            aria-label="Close wishlist"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 divide-y divide-[#E3DBCD]/60">
          {wishlistedProducts.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#FAF7F1] border border-[#E3DBCD] flex items-center justify-center mx-auto text-[#B5843A]">
                <Heart className="w-7 h-7" />
              </div>
              <h4 className="font-serif text-xl font-semibold text-[#0F354D]">
                No saved harvests yet
              </h4>
              <p className="text-xs text-[#526372] max-w-xs mx-auto leading-relaxed">
                Save Kashmiri Mamra almonds, single-origin walnuts, or gift hampers to compare and reorder effortlessly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsWishlistOpen(false);
                  navigate('/shop');
                }}
                className="px-6 py-2.5 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs uppercase tracking-wider font-bold rounded-xl transition-colors cursor-pointer"
              >
                Explore Harvests
              </button>
            </div>
          ) : (
            wishlistedProducts.map((product) => {
              const primaryVariant = product.variants?.[0];
              const price = primaryVariant ? primaryVariant.salePrice || primaryVariant.price : null;
              const isAvailable = Boolean(primaryVariant && primaryVariant.stock > 0 && product.inStock);

              return (
                <div key={product.id} className="py-4 flex space-x-3.5 items-start">
                  <img
                    src={product.imageUrl || getCategoryFallbackImage(product.category)}
                    alt={product.name}
                    onError={(e) => handleImageError(e, getCategoryFallbackImage(product.category))}
                    className="w-18 h-18 rounded-xl object-cover border border-[#E3DBCD] bg-[#FAF7F1] shrink-0 cursor-pointer"
                    onClick={() => {
                      setIsWishlistOpen(false);
                      navigate(`/product/${product.slug}`);
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsWishlistOpen(false);
                          navigate(`/product/${product.slug}`);
                        }}
                        className="text-left text-xs font-bold text-[#0F354D] hover:text-[#478A33] transition-colors line-clamp-1 cursor-pointer"
                      >
                        {product.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(product.id)}
                        className="text-[#526372] hover:text-rose-700 p-1 transition-colors cursor-pointer shrink-0"
                        aria-label={`Remove ${product.name} from wishlist`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-[#526372] mt-0.5">
                      {product.categoryLabel}
                      {primaryVariant ? ` · ${primaryVariant.weight}` : ''}
                    </p>
                    <div className="flex items-center justify-between mt-3">
                      <span className="font-serif text-base font-bold text-[#0F354D] tabular-nums">
                        {price !== null ? `Rs. ${price.toLocaleString()}` : 'View options'}
                      </span>
                      {primaryVariant && (
                        <button
                          type="button"
                          disabled={!isAvailable}
                          onClick={() => {
                            addToCart(product, primaryVariant, 1);
                            setIsWishlistOpen(false);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider flex items-center space-x-1.5 transition-colors cursor-pointer ${
                            isAvailable
                              ? 'bg-[#0F354D] hover:bg-[#0A2536] text-white'
                              : 'bg-[#F1ECE2] text-[#526372] cursor-not-allowed'
                          }`}
                        >
                          <ShoppingBag className="w-3 h-3" />
                          <span>{isAvailable ? 'Add to Bag' : 'Out of Stock'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-6 bg-[#FAF7F1] border-t border-[#E3DBCD]">
          <button
            type="button"
            onClick={() => {
              setIsWishlistOpen(false);
              navigate('/shop');
            }}
            className="w-full py-3 bg-white border border-[#E3DBCD] hover:border-[#0F354D] text-[#0F354D] rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center space-x-2 transition-colors cursor-pointer"
          >
            <span>Continue Shopping</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
