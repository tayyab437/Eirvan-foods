import React, { useState, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import {
  X,
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  Tag,
  Truck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LOCAL_FALLBACK_IMAGES } from '../utils/imageFallback';
import { ResponsiveImage } from './ResponsiveImage';
import { useDialogFocus } from '../hooks/useDialogFocus';

export const CartDrawer: React.FC = () => {
  const navigate = useNavigate();
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    removeFromCart,
    cartSubtotal,
    shippingFee,
    appliedCoupon,
    couponDiscount,
    cartTotal,
    freeShippingRemaining,
    applyCoupon,
    removeCoupon,
    settings,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useDialogFocus(isCartOpen, drawerRef, () => setIsCartOpen(false));

  if (!isCartOpen) return null;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim() || applyingCoupon) return;
    setApplyingCoupon(true);
    try {
      const result = await applyCoupon(couponInput);
      setCouponFeedback(result);
      if (result.success) {
        setCouponInput('');
      }
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    navigate('/checkout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const progressPct = settings.freeShippingThreshold > 0
    ? Math.min(100, Math.round(((settings.freeShippingThreshold - freeShippingRemaining) / settings.freeShippingThreshold) * 100))
    : 100;

  return (
    <div
      ref={drawerRef}
      className="fixed inset-0 z-50 overflow-hidden bg-[#0A2536]/60 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
    >
      <div className="absolute inset-0" onClick={() => setIsCartOpen(false)} />
      <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between border-l border-[#E3DBCD]">
        {/* Drawer Header */}
        <div className="px-6 py-4.5 bg-[#FAF7F1] border-b border-[#E3DBCD] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0F354D]" aria-hidden="true" />
            <h2 id="cart-drawer-title" className="font-serif text-xl font-semibold text-[#0F354D]">
              Your Pantry Bag ({cart.reduce((a, b) => a + b.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            data-autofocus="true"
            onClick={() => setIsCartOpen(false)}
            className="p-2 rounded-xl hover:bg-[#F1ECE2] text-[#526372] hover:text-[#15222E] transition-colors cursor-pointer"
            aria-label="Close shopping bag"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        <div className="px-6 py-3 bg-[#0F354D] text-[#FAF7F1] text-xs">
          {freeShippingRemaining > 0 ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] text-[#EEF3F6]">
                  Add Rs. {freeShippingRemaining.toLocaleString()} for complimentary delivery
                </span>
                <span className="font-bold text-[#D9AA62] tabular-nums">
                  {progressPct}%
                </span>
              </div>
              <div className="w-full bg-white/15 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#78C860] h-full transition-all duration-300 rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center space-x-2 font-semibold text-[#EEF3F6]">
              <Truck className="w-4 h-4 text-[#78C860]" aria-hidden="true" />
              <span>Complimentary nationwide delivery unlocked across Pakistan.</span>
            </div>
          )}
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-6 divide-y divide-[#E3DBCD]/60">
          {cart.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#FAF7F1] border border-[#E3DBCD] flex items-center justify-center mx-auto text-[#0F354D]/60">
                <ShoppingBag className="w-7 h-7" aria-hidden="true" />
              </div>
              <h3 className="font-serif text-xl font-semibold text-[#0F354D]">
                Your pantry bag is empty
              </h3>
              <p className="text-xs text-[#526372] max-w-xs mx-auto leading-relaxed">
                Explore hand-cracked Kashmiri Mamra almonds, Gilgit snow-white walnuts, and custom Shahi gift hampers.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/shop');
                }}
                className="px-6 py-2.5 bg-[#0F354D] text-[#FAF7F1] text-xs uppercase tracking-wider font-bold rounded-xl hover:bg-[#0A2536] cursor-pointer transition-colors"
              >
                Explore Selections
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.variantId} className="py-4 flex space-x-3.5">
                <ResponsiveImage
                  src={item.imageUrl || LOCAL_FALLBACK_IMAGES.mixed}
                  fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                  alt={item.productName}
                  width={72}
                  height={72}
                  sizes="72px"
                  pictureClassName="w-18 h-18 rounded-xl overflow-hidden border border-[#E3DBCD] bg-[#FAF7F1] shrink-0 block"
                  className="w-full h-full object-cover"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="text-xs font-bold text-[#0F354D] truncate">
                        {item.productName}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId)}
                        className="text-[#526372] hover:text-rose-700 p-1 transition-colors cursor-pointer shrink-0"
                        aria-label={`Remove ${item.productName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-[11px] text-[#526372] font-medium">
                      Weight: {item.weight}
                    </div>

                    {item.boxStyle && (
                      <div className="text-[10px] text-[#8A6123] font-medium line-clamp-1">
                        Presentation: {item.boxStyle}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between mt-2.5">
                    <div className="flex items-center border border-[#E3DBCD] rounded-lg bg-[#FAF7F1] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variantId, item.quantity - 1)}
                        className="p-1.5 hover:bg-[#F1ECE2] text-[#0F354D] cursor-pointer"
                        aria-label={`Decrease quantity for ${item.productName}`}
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center text-xs font-bold text-[#15222E] tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variantId, item.quantity + 1)}
                        className="p-1.5 hover:bg-[#F1ECE2] text-[#0F354D] cursor-pointer"
                        aria-label={`Increase quantity for ${item.productName}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="text-xs font-bold text-[#0F354D] tabular-nums">
                      Rs. {(item.price * item.quantity).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Drawer Footer */}
        {cart.length > 0 && (
          <div className="p-6 bg-[#FAF7F1] border-t border-[#E3DBCD] space-y-4">
            <div>
              {appliedCoupon ? (
                <div className="flex items-center justify-between p-2.5 bg-white border border-[#E3DBCD] rounded-xl text-xs text-[#0F354D]">
                  <div className="flex items-center space-x-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#366C26]" aria-hidden="true" />
                    <span>
                      Voucher <strong>{appliedCoupon.code}</strong> applied (-Rs. {couponDiscount.toLocaleString()})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={removeCoupon}
                    className="text-rose-700 hover:underline font-semibold cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="flex space-x-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[#526372] absolute left-3 top-2.5" aria-hidden="true" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Promo Code (e.g. WELCOME10)"
                      aria-label="Promo code"
                      className="w-full pl-8 pr-3 py-2 text-xs bg-white rounded-xl border border-[#E3DBCD] text-[#15222E] focus:border-[#0F354D]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={applyingCoupon}
                    className="px-3.5 py-2 bg-[#0F354D] text-[#FAF7F1] text-xs uppercase tracking-wider font-bold rounded-xl hover:bg-[#0A2536] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {applyingCoupon ? 'Checking...' : 'Apply'}
                  </button>
                </form>
              )}

              {couponFeedback && !appliedCoupon && (
                <p
                  className={`text-[11px] mt-1.5 ${
                    couponFeedback.success ? 'text-[#366C26]' : 'text-rose-700'
                  }`}
                >
                  {couponFeedback.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-xs text-[#526372]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-semibold text-[#15222E] tabular-nums">
                  Rs. {cartSubtotal.toLocaleString()}
                </span>
              </div>

              <div className="flex justify-between">
                <span>Nationwide Shipping</span>
                <span>
                  {shippingFee === 0 ? (
                    <span className="text-[#366C26] font-semibold">Complimentary</span>
                  ) : (
                    <span className="tabular-nums">Rs. {shippingFee.toLocaleString()}</span>
                  )}
                </span>
              </div>

              {couponDiscount > 0 && (
                <div className="flex justify-between text-[#366C26] font-semibold">
                  <span>Promo Discount</span>
                  <span className="tabular-nums">- Rs. {couponDiscount.toLocaleString()}</span>
                </div>
              )}

              <div className="pt-2 border-t border-[#E3DBCD] flex justify-between text-sm font-bold text-[#0F354D]">
                <span>Estimated Total</span>
                <span className="font-serif text-lg tabular-nums">
                  Rs. {cartTotal.toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleProceedToCheckout}
              className="w-full py-3.5 bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] rounded-xl font-bold text-xs uppercase tracking-widest flex items-center justify-center space-x-2 shadow-md transition-all cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
