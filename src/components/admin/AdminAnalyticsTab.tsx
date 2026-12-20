import React from 'react';
import { Order, Product, CustomerReview } from '../../types';
import { DollarSign, ShoppingBag, TrendingUp, AlertTriangle } from 'lucide-react';

interface AdminAnalyticsTabProps {
  orders: Order[];
  products: Product[];
  reviews: CustomerReview[];
}

export const AdminAnalyticsTab: React.FC<AdminAnalyticsTabProps> = ({
  orders,
  products,
  reviews,
}) => {
  const totalRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalOrdersCount = orders.length;
  const pendingOrdersCount = orders.filter((o) => o.orderStatus === 'Pending').length;
  const completedCount = orders.filter((o) => o.orderStatus === 'Delivered').length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'pending').length;

  const lowStockVariants = products.flatMap((p) =>
    p.variants
      .filter((v) => v.stock < 10)
      .map((v) => ({ product: p, variant: v }))
  );

  const averageOrderValue =
    totalOrdersCount > 0 ? Math.round(totalRevenue / totalOrdersCount) : 0;

  return (
    <div className="py-4 space-y-6">
      {/* Live KPI Cards — Strict Real Numbers Only */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-[#E3DBCD] shadow-xs">
          <div className="flex items-center justify-between text-[#526372] mb-2">
            <span className="text-xs font-semibold">Recorded Order Revenue</span>
            <DollarSign className="w-4 h-4 text-[#8A6123]" aria-hidden="true" />
          </div>
          <div className="font-serif text-2xl font-bold text-[#0F354D] tabular-nums">
            Rs. {totalRevenue.toLocaleString()}
          </div>
          <p className="text-[11px] text-[#366C26] font-medium mt-1 tabular-nums">
            {completedCount} completed deliveries
          </p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#E3DBCD] shadow-xs">
          <div className="flex items-center justify-between text-[#526372] mb-2">
            <span className="text-xs font-semibold">Total Loaded Orders</span>
            <ShoppingBag className="w-4 h-4 text-[#0F354D]" aria-hidden="true" />
          </div>
          <div className="font-serif text-2xl font-bold text-[#15222E] tabular-nums">
            {totalOrdersCount}
          </div>
          <p className="text-[11px] text-[#526372] mt-1 tabular-nums">
            {pendingOrdersCount} pending dispatch
          </p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#E3DBCD] shadow-xs">
          <div className="flex items-center justify-between text-[#526372] mb-2">
            <span className="text-xs font-semibold">Average Order Value</span>
            <TrendingUp className="w-4 h-4 text-[#8A6123]" aria-hidden="true" />
          </div>
          <div className="font-serif text-2xl font-bold text-[#15222E] tabular-nums">
            Rs. {averageOrderValue.toLocaleString()}
          </div>
          <p className="text-[11px] text-[#526372] mt-1 tabular-nums">
            {pendingReviewsCount} reviews awaiting moderation
          </p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#E3DBCD] shadow-xs">
          <div className="flex items-center justify-between text-[#526372] mb-2">
            <span className="text-xs font-semibold">Low-Stock Variants (&lt;10)</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <div className="font-serif text-2xl font-bold text-rose-700 tabular-nums">
            {lowStockVariants.length}
          </div>
          <p className="text-[11px] text-rose-700 font-medium mt-1">
            {lowStockVariants.length > 0
              ? 'Requires warehouse replenishment'
              : 'All variants adequately stocked'}
          </p>
        </div>
      </div>

      {/* Recent Orders table */}
      <div className="bg-white rounded-2xl p-6 border border-[#E3DBCD] shadow-xs">
        <h2 className="font-serif text-lg font-bold text-[#0F354D] mb-4">
          Recent Customer Orders (Pakistan)
        </h2>
        <div className="overflow-x-auto w-full">
          <table className="w-full text-xs min-w-[520px]">
            <thead>
              <tr className="border-b border-[#E3DBCD] text-left text-[#526372] uppercase text-[10px]">
                <th className="pb-3">Order ID</th>
                <th className="pb-3">Customer</th>
                <th className="pb-3">City</th>
                <th className="pb-3">Payment</th>
                <th className="pb-3 text-right">Amount</th>
                <th className="pb-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DBCD]/60">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#526372]">
                    No orders loaded yet.
                  </td>
                </tr>
              ) : (
                orders.slice(0, 5).map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 font-bold text-[#0F354D] tabular-nums">
                      {ord.orderNumber}
                    </td>
                    <td className="py-3">
                      <div className="font-bold text-[#15222E]">{ord.customerName}</div>
                      <div className="text-[11px] text-[#526372] tabular-nums">
                        {ord.customerPhone}
                      </div>
                    </td>
                    <td className="py-3 text-[#15222E]">{ord.city}</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded bg-[#FAF7F1] border border-[#E3DBCD] text-[#15222E] font-medium text-[10px]">
                        {ord.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3 text-right font-bold text-[#15222E] tabular-nums">
                      Rs. {ord.totalAmount.toLocaleString()}
                    </td>
                    <td className="py-3 text-center">
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#8A6123]/15 text-[#6E4B19]">
                        {ord.orderStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
