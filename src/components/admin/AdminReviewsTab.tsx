import React from 'react';
import { CustomerReview } from '../../types';
import { Trash2 } from 'lucide-react';
import { ConfirmRequest } from './adminTypes';

interface AdminReviewsTabProps {
  reviews: CustomerReview[];
  pagination: { hasMore: boolean; loadingMore: boolean };
  onModerateReview: (reviewId: string, status: 'approved' | 'rejected') => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onLoadMore: () => Promise<void> | void;
  onRequestConfirm: (req: ConfirmRequest) => void;
}

export const AdminReviewsTab: React.FC<AdminReviewsTabProps> = ({
  reviews,
  pagination,
  onModerateReview,
  onDeleteReview,
  onLoadMore,
  onRequestConfirm,
}) => {
  return (
    <div className="py-4 space-y-4">
      {reviews.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border border-[#E3DBCD] text-center text-xs text-[#526372]">
          No customer reviews submitted yet.
        </div>
      ) : (
        reviews.map((rev) => (
          <div
            key={rev.id}
            className="p-5 bg-white rounded-2xl border border-[#E3DBCD] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
          >
            <div>
              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                <span className="font-bold text-[#15222E]">{rev.customerName}</span>
                <span className="text-[#526372]">• {rev.city}</span>
                <span className="text-[#B5843A] font-bold tabular-nums">★ {rev.rating}/5</span>
                {rev.verifiedPurchase && (
                  <span className="text-[10px] bg-emerald-50 text-[#478A33] border border-emerald-200 px-2 py-0.5 rounded font-semibold">
                    Verified Order
                  </span>
                )}
              </div>
              <p className="text-[#526372] mt-1.5 italic">&ldquo;{rev.comment}&rdquo;</p>
              <p className="text-[10px] text-[#526372] mt-1 tabular-nums">
                Product: {rev.productName} • Date: {rev.date}
              </p>
            </div>

            <div className="flex items-center space-x-2 shrink-0 flex-wrap gap-y-1">
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded ${
                  rev.status === 'approved'
                    ? 'bg-emerald-100 text-emerald-800'
                    : rev.status === 'rejected'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {rev.status === 'approved'
                  ? 'Approved'
                  : rev.status === 'rejected'
                  ? 'Rejected'
                  : 'Pending'}
              </span>

              {rev.status !== 'approved' && (
                <button
                  type="button"
                  onClick={() => void onModerateReview(rev.id, 'approved')}
                  className="px-2.5 py-1 bg-[#0F354D] hover:bg-[#0A2536] text-white rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Approve
                </button>
              )}

              {rev.status !== 'rejected' && (
                <button
                  type="button"
                  onClick={() => void onModerateReview(rev.id, 'rejected')}
                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Reject
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onRequestConfirm({
                    title: 'Delete Review',
                    description: `Delete customer review by "${rev.customerName}" for ${rev.productName}?`,
                    confirmLabel: 'Delete Review',
                    tone: 'danger',
                    action: () => onDeleteReview(rev.id),
                  })
                }
                className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg border border-rose-200 cursor-pointer"
                title="Delete Review"
                aria-label={`Delete review by ${rev.customerName}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))
      )}

      {pagination.hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => void onLoadMore()}
            disabled={pagination.loadingMore}
            className="px-5 py-2.5 bg-white border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
          >
            {pagination.loadingMore ? 'Loading More Reviews...' : 'Load More Reviews'}
          </button>
        </div>
      )}
    </div>
  );
};
