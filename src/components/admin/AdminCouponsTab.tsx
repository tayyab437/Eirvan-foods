import React, { useState, useEffect } from 'react';
import { Coupon } from '../../types';
import { Plus, X } from 'lucide-react';
import { ConfirmRequest } from './adminTypes';

interface AdminCouponsTabProps {
  coupons: Coupon[];
  pagination: { hasMore: boolean; loadingMore: boolean };
  onAddCoupon: (coupon: Coupon) => Promise<void>;
  onToggleCoupon: (code: string) => Promise<void>;
  onDeleteCoupon: (code: string) => Promise<void>;
  onLoadMore: () => Promise<void> | void;
  onRequestConfirm: (req: ConfirmRequest) => void;
}

const DEFAULT_COUPON: Coupon = {
  code: '',
  discountType: 'percentage',
  discountValue: 10,
  minOrderAmount: 2000,
  isActive: true,
  expiryDate: '2026-12-31',
  usageCount: 0,
  usageLimit: undefined,
};

export const AdminCouponsTab: React.FC<AdminCouponsTabProps> = ({
  coupons,
  pagination,
  onAddCoupon,
  onToggleCoupon,
  onDeleteCoupon,
  onLoadMore,
  onRequestConfirm,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [couponForm, setCouponForm] = useState<Coupon>(DEFAULT_COUPON);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isModalOpen]);

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponForm.code.trim()) return;

    const payload: Coupon = {
      ...couponForm,
      usageLimit:
        typeof couponForm.usageLimit === 'number' && couponForm.usageLimit > 0
          ? couponForm.usageLimit
          : undefined,
    };

    await onAddCoupon(payload);
    setIsModalOpen(false);
    setCouponForm(DEFAULT_COUPON);
  };

  return (
    <div className="py-4 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-[#E3DBCD] shadow-xs">
        <div>
          <h2 className="font-serif text-lg font-bold text-[#0F354D] tabular-nums">
            Store Coupon Codes &amp; Promotions ({coupons.length})
          </h2>
          <p className="text-xs text-[#526372] mt-0.5">
            Manage promotional discount codes, minimum order thresholds, and activation status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCouponForm(DEFAULT_COUPON);
            setIsModalOpen(true);
          }}
          className="px-4 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold rounded-xl flex items-center space-x-1.5 shadow-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Coupon</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {coupons.map((c) => (
          <div
            key={c.code}
            className="p-5 bg-white rounded-2xl border border-[#E3DBCD] shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-base font-bold text-[#0F354D] bg-[#FAF7F1] px-2.5 py-0.5 rounded-lg border border-[#E3DBCD]">
                  {c.code}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    c.isActive
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-[#FAF7F1] text-[#526372]'
                  }`}
                >
                  {c.isActive ? 'Active' : 'Disabled'}
                </span>
              </div>

              <p className="text-xs text-[#15222E] mt-2 tabular-nums">
                Discount:{' '}
                <strong>
                  {c.discountType === 'percentage'
                    ? `${c.discountValue}%`
                    : `Rs. ${c.discountValue}`}
                </strong>
              </p>
              <p className="text-[11px] text-[#526372] tabular-nums">
                Min Order: Rs. {c.minOrderAmount.toLocaleString()} • Used: {c.usageCount}
                {typeof c.usageLimit === 'number' && c.usageLimit > 0
                  ? ` / ${c.usageLimit}`
                  : ' times'}
              </p>
              {c.expiryDate && (
                <p className="text-[10px] text-[#526372] mt-1 font-mono tabular-nums">
                  Expires: {c.expiryDate}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-[#E3DBCD]/60 mt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => void onToggleCoupon(c.code)}
                className="text-xs text-[#0F354D] font-semibold hover:underline cursor-pointer"
              >
                {c.isActive ? 'Disable' : 'Enable'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onRequestConfirm({
                    title: 'Delete Coupon',
                    description: `Delete promotional code "${c.code}"? Customers will no longer be able to redeem it.`,
                    confirmLabel: 'Delete Coupon',
                    tone: 'danger',
                    action: () => onDeleteCoupon(c.code),
                  })
                }
                className="text-xs text-rose-700 font-semibold hover:underline cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {pagination.hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => void onLoadMore()}
            disabled={pagination.loadingMore}
            className="px-5 py-2.5 bg-white border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
          >
            {pagination.loadingMore ? 'Loading More Coupons...' : 'Load More Coupons'}
          </button>
        </div>
      )}

      {/* Create Coupon Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="coupon-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
          className="fixed inset-0 z-50 overflow-y-auto bg-[#0A2536]/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E3DBCD] overflow-hidden my-8 flex flex-col">
            <div className="p-6 border-b border-[#E3DBCD] flex items-center justify-between bg-[#FAF7F1]">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-[#B5843A] font-bold">
                  Promotional Offers
                </span>
                <h2 id="coupon-modal-title" className="font-serif text-2xl font-bold text-[#0F354D] mt-0.5">
                  Create New Coupon Code
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close coupon modal"
                className="p-2 rounded-lg hover:bg-[#F1ECE2] text-[#526372] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} className="p-6 space-y-4 text-xs">
              <div>
                <label htmlFor="cpn-code" className="font-bold text-[#15222E] block mb-1">
                  Coupon Promo Code *
                </label>
                <input
                  id="cpn-code"
                  type="text"
                  required
                  placeholder="e.g. WINTER20, SEHAT500, EIDGIFT"
                  value={couponForm.code}
                  onChange={(e) =>
                    setCouponForm({
                      ...couponForm,
                      code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden font-mono font-bold uppercase"
                />
                <p className="text-[10px] text-[#526372] mt-1">
                  Letters, numbers, and hyphens only.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cpn-type" className="font-bold text-[#15222E] block mb-1">
                    Discount Type *
                  </label>
                  <select
                    id="cpn-type"
                    value={couponForm.discountType}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        discountType: e.target.value as 'percentage' | 'fixed',
                      })
                    }
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-semibold"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (PKR)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cpn-val" className="font-bold text-[#15222E] block mb-1">
                    Discount Value *
                  </label>
                  <input
                    id="cpn-val"
                    type="number"
                    required
                    min={1}
                    max={couponForm.discountType === 'percentage' ? 100 : 50000}
                    value={couponForm.discountValue}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        discountValue: Math.max(1, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="cpn-min" className="font-bold text-[#15222E] block mb-1">
                    Min Order (PKR) *
                  </label>
                  <input
                    id="cpn-min"
                    type="number"
                    required
                    min={0}
                    value={couponForm.minOrderAmount}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        minOrderAmount: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-semibold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="cpn-limit" className="font-bold text-[#15222E] block mb-1">
                    Usage Limit
                  </label>
                  <input
                    id="cpn-limit"
                    type="number"
                    min={1}
                    value={couponForm.usageLimit ?? ''}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        usageLimit: e.target.value
                          ? Math.max(1, parseInt(e.target.value, 10) || 1)
                          : undefined,
                      })
                    }
                    placeholder="Unlimited"
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-semibold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="cpn-exp" className="font-bold text-[#15222E] block mb-1">
                    Expiry Date
                  </label>
                  <input
                    id="cpn-exp"
                    type="date"
                    value={couponForm.expiryDate || '2026-12-31'}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        expiryDate: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-mono tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center space-x-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={couponForm.isActive}
                  onChange={(e) =>
                    setCouponForm({
                      ...couponForm,
                      isActive: e.target.checked,
                    })
                  }
                  className="rounded text-[#0F354D]"
                />
                <span className="font-semibold text-[#15222E]">Activate Coupon Immediately</span>
              </label>

              <div className="p-4 bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] flex items-center justify-end space-x-3 mt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-[#E3DBCD] bg-white font-bold text-[#15222E] hover:bg-[#F1ECE2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#0F354D] hover:bg-[#0A2536] text-white font-bold shadow-xs cursor-pointer"
                >
                  Save &amp; Publish Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
