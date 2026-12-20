import React, { useState, useMemo, useRef } from 'react';
import { Order, OrderStatus } from '../../types';
import { buildSafeCsv } from '../../utils/csvExport';
import {
  ShoppingBag,
  CheckCircle2,
  RotateCcw,
  Search,
  Download,
  Printer,
  Eye,
  X,
} from 'lucide-react';
import { triggerDownloadFile } from './adminTypes';
import { useDialogFocus } from '../../hooks/useDialogFocus';

interface AdminOrdersTabProps {
  mode: 'orders' | 'completed-orders' | 'returns';
  orders: Order[];
  orderSearch: string;
  setOrderSearch: (value: string) => void;
  ordersPagination: { hasMore: boolean; loadingMore: boolean; refreshing: boolean };
  onRefresh: () => Promise<void> | void;
  onLoadMore: () => Promise<void> | void;
  onUpdateStatus: (orderId: string, status: OrderStatus, note?: string) => Promise<void>;
}

const TRANSITION_MAP: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Confirmed', 'Processing', 'Packed', 'Shipped', 'Cancelled'],
  Confirmed: ['Processing', 'Packed', 'Shipped', 'Cancelled'],
  Processing: ['Packed', 'Shipped', 'Cancelled'],
  Packed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered', 'Returned', 'Cancelled'],
  Delivered: ['Returned'],
  Cancelled: [],
  Returned: [],
};

const ALL_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Delivered',
  'Returned',
  'Cancelled',
];

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({
  mode,
  orders,
  orderSearch,
  setOrderSearch,
  ordersPagination,
  onRefresh,
  onLoadMore,
  onUpdateStatus,
}) => {
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderError, setOrderError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [inspectingOrder, setInspectingOrder] = useState<Order | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useDialogFocus(Boolean(inspectingOrder), modalRef, () => setInspectingOrder(null));

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const q = orderSearch.toLowerCase();
      const matchesSearch =
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(orderSearch);

      let matchesTab = true;
      if (mode === 'orders') {
        matchesTab =
          o.orderStatus !== 'Delivered' &&
          o.orderStatus !== 'Returned' &&
          o.orderStatus !== 'Cancelled';
      } else if (mode === 'completed-orders') {
        matchesTab = o.orderStatus === 'Delivered' || o.orderStatus === 'Cancelled';
      } else if (mode === 'returns') {
        matchesTab = o.orderStatus === 'Returned';
      }

      const matchesStatus = orderStatusFilter === 'all' || o.orderStatus === orderStatusFilter;
      return matchesSearch && matchesStatus && matchesTab;
    });
  }, [orders, orderSearch, orderStatusFilter, mode]);

  const handleExportOrders = () => {
    const headers = [
      'Order Number',
      'Date',
      'Customer Name',
      'Phone',
      'City',
      'Address',
      'Items',
      'Total Amount',
      'Payment',
      'Status',
    ];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      new Date(o.createdAt).toLocaleDateString(),
      o.customerName,
      o.customerPhone,
      o.city,
      o.address,
      o.items.map((it) => `${it.productName} (${it.variantWeight} x ${it.quantity})`).join(' | '),
      o.totalAmount,
      o.paymentMethod,
      o.orderStatus,
    ]);

    const csvContent = buildSafeCsv(headers, rows);
    triggerDownloadFile(
      csvContent,
      `eirvan_orders_${new Date().toISOString().split('T')[0]}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  return (
    <div className="py-4 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center space-x-2.5">
          <div
            className={`p-2 rounded-xl border ${
              mode === 'orders'
                ? 'bg-[#0F354D]/10 border-[#0F354D]/20 text-[#0F354D]'
                : mode === 'completed-orders'
                ? 'bg-emerald-50 border-emerald-200 text-[#366C26]'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {mode === 'orders' && <ShoppingBag className="w-5 h-5" />}
            {mode === 'completed-orders' && <CheckCircle2 className="w-5 h-5" />}
            {mode === 'returns' && <RotateCcw className="w-5 h-5" />}
          </div>
          <h2 className="font-serif text-2xl font-bold text-[#0F354D]">
            {mode === 'orders' && 'Active Customer Orders'}
            {mode === 'completed-orders' && 'Completed (Delivered & Cancelled) Orders'}
            {mode === 'returns' && 'Customer Returns'}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => void onRefresh()}
          disabled={ordersPagination.refreshing}
          className="px-3.5 py-2 bg-white border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
        >
          {ordersPagination.refreshing ? 'Refreshing...' : 'Refresh Orders'}
        </button>
      </div>

      {orderError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center justify-between">
          <span>{orderError}</span>
          <button type="button" onClick={() => setOrderError(null)} className="underline ml-4 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 max-w-2xl">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#526372] absolute left-3 top-2.5" />
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search order #, customer, phone..."
              aria-label="Search orders"
              className="w-full text-xs pl-9 pr-3 py-2 bg-white rounded-xl border border-[#E3DBCD]"
            />
          </div>

          <select
            value={orderStatusFilter}
            onChange={(e) => setOrderStatusFilter(e.target.value)}
            aria-label="Filter order status"
            className="text-xs p-2 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E]"
          >
            <option value="all">All Statuses</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportOrders}
            className="px-3.5 py-2 bg-[#366C26] hover:bg-[#2B571E] text-white text-[11px] font-bold rounded-xl flex items-center space-x-1.5 shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        <span className="text-xs text-[#526372] whitespace-nowrap tabular-nums">
          {filteredOrders.length} Orders Shown
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-[11px] min-w-[1250px] border-collapse">
            <thead>
              <tr className="bg-[#FAF7F1] border-b border-[#E3DBCD] text-left text-[#526372] uppercase font-bold">
                <th className="p-3 border-r border-[#E3DBCD]">Order ID</th>
                <th className="p-3 border-r border-[#E3DBCD]">Date</th>
                <th className="p-3 border-r border-[#E3DBCD]">Customer Name</th>
                <th className="p-3 border-r border-[#E3DBCD]">Phone</th>
                <th className="p-3 border-r border-[#E3DBCD]">City</th>
                <th className="p-3 border-r border-[#E3DBCD]">Full Address</th>
                <th className="p-3 border-r border-[#E3DBCD]">Items Detail</th>
                <th className="p-3 border-r border-[#E3DBCD] text-right">Total (PKR)</th>
                <th className="p-3 border-r border-[#E3DBCD] text-center">Payment</th>
                <th className="p-3 border-r border-[#E3DBCD]">Order Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DBCD]/60">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-12 text-center text-[#526372] italic bg-[#FAF7F1]/50">
                    No orders match your current filters.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => {
                  const allowedNext = TRANSITION_MAP[ord.orderStatus] ?? [];
                  const isTerminal = ord.stockRestored === true || allowedNext.length === 0;
                  return (
                    <tr key={ord.id} className="hover:bg-[#FAF7F1]/60 transition-colors">
                      <td className="p-2.5 border-r border-[#E3DBCD]/50 font-mono font-bold text-[#0F354D] tabular-nums">
                        {ord.orderNumber}
                      </td>
                      <td className="p-2.5 border-r border-[#E3DBCD]/50 whitespace-nowrap tabular-nums text-[#526372]">
                        {new Date(ord.createdAt).toLocaleDateString()}{' '}
                        {new Date(ord.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="p-2.5 border-r border-[#E3DBCD]/50 font-semibold text-[#15222E]">
                        {ord.customerName}
                      </td>
                      <td className="p-2.5 border-r border-[#E3DBCD]/50 font-mono tabular-nums">
                        {ord.customerPhone}
                      </td>
                      <td className="p-2.5 border-r border-[#E3DBCD]/50">{ord.city}</td>
                      <td className="p-2.5 border-r border-[#E3DBCD]/50 leading-relaxed min-w-[200px]">
                        {ord.address}
                      </td>
                      <td className="p-2.5 border-r border-[#E3DBCD]/50">
                        <div className="space-y-1">
                          {ord.items.map((it, idx) => (
                            <div key={idx} className="flex items-center space-x-1.5">
                              <span className="font-bold text-[#0F354D] tabular-nums">
                                {it.quantity}×
                              </span>
                              <span>
                                {it.productName} ({it.variantWeight})
                              </span>
                            </div>
                          ))}
                          {ord.internalNotes && ord.internalNotes.length > 0 && (
                            <div className="mt-1 p-1 bg-amber-50 text-[10px] text-amber-800 rounded italic">
                              Note: {ord.internalNotes.slice(-1)[0]}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-2.5 border-r border-[#E3DBCD]/50 font-bold text-[#0F354D] text-right tabular-nums">
                        {ord.totalAmount.toLocaleString()}
                      </td>
                      <td className="p-2.5 border-r border-[#E3DBCD]/50 text-center space-y-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase inline-block ${
                            ord.paymentStatus === 'Paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.paymentStatus === 'Failed' ||
                                ord.paymentStatus === 'Cancelled' ||
                                ord.paymentStatus === 'Expired' ||
                                ord.paymentStatus === 'Disputed'
                              ? 'bg-rose-100 text-rose-800'
                              : ord.paymentStatus === 'Refunded'
                              ? 'bg-slate-200 text-slate-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {ord.paymentMethod === 'Safepay' ? 'Online (Safepay)' : ord.paymentMethod} ·{' '}
                          {ord.paymentStatus}
                        </span>
                        {ord.fulfillmentReviewRequired && (
                          <span className="block px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                            Stock Review Required
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 border-r border-[#E3DBCD]/50">
                        <select
                          value={ord.orderStatus}
                          disabled={isTerminal || updatingOrderId === ord.id}
                          aria-label={`Order status for ${ord.orderNumber}`}
                          onChange={async (e) => {
                            const nextStatus = e.target.value as OrderStatus;
                            if (nextStatus === ord.orderStatus) return;
                            setOrderError(null);
                            setUpdatingOrderId(ord.id);
                            try {
                              await onUpdateStatus(
                                ord.id,
                                nextStatus,
                                `Admin changed status to ${nextStatus}`
                              );
                            } catch (err) {
                              setOrderError(
                                err instanceof Error
                                  ? `Order ${ord.orderNumber}: ${err.message}`
                                  : `Failed to update status for ${ord.orderNumber}.`
                              );
                            } finally {
                              setUpdatingOrderId(null);
                            }
                          }}
                          title={
                            isTerminal
                              ? 'Terminal order status — cannot transition further.'
                              : 'Select next order stage'
                          }
                          className={`w-full text-[10px] p-1.5 rounded-lg border font-bold disabled:opacity-70 ${
                            ord.orderStatus === 'Delivered'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : ord.orderStatus === 'Cancelled' || ord.orderStatus === 'Returned'
                              ? 'bg-rose-50 border-rose-200 text-rose-800'
                              : 'bg-white border-[#E3DBCD] text-[#15222E]'
                          }`}
                        >
                          {ALL_STATUSES.map((statusOption) => (
                            <option
                              key={statusOption}
                              value={statusOption}
                              disabled={
                                statusOption !== ord.orderStatus &&
                                !allowedNext.includes(statusOption)
                              }
                            >
                              {statusOption}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2.5 text-right">
                        <div className="flex items-center justify-end space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingOrder(ord);
                              setTimeout(() => window.print(), 150);
                            }}
                            title="Inspect & Print Order Slip"
                            aria-label={`Print slip for ${ord.orderNumber}`}
                            className="p-1.5 rounded-lg bg-[#FAF7F1] border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectingOrder(ord)}
                            title="Inspect Full Order Details"
                            aria-label={`Inspect order ${ord.orderNumber}`}
                            className="p-1.5 rounded-lg bg-[#FAF7F1] border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {ordersPagination.hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => void onLoadMore()}
            disabled={ordersPagination.loadingMore}
            className="px-5 py-2.5 bg-white border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
          >
            {ordersPagination.loadingMore ? 'Loading More Orders...' : 'Load More Orders'}
          </button>
        </div>
      )}

      {/* Order Inspector Modal */}
      {inspectingOrder && (
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-order-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectingOrder(null);
          }}
          className="fixed inset-0 z-50 overflow-y-auto bg-[#0A2536]/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#E3DBCD] overflow-hidden my-8">
            <div className="p-6 border-b border-[#E3DBCD] flex items-center justify-between bg-[#FAF7F1]">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-[#8A6123] font-bold">
                  Consignment Detail Slip
                </span>
                <h2 id="inspect-order-title" className="font-serif text-xl font-bold text-[#0F354D] mt-0.5 tabular-nums">
                  {inspectingOrder.orderNumber}
                </h2>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold rounded-lg flex items-center space-x-1.5 cursor-pointer print:hidden"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  data-autofocus="true"
                  onClick={() => setInspectingOrder(null)}
                  aria-label="Close order slip"
                  className="p-2 rounded-lg hover:bg-[#F1ECE2] text-[#526372] cursor-pointer print:hidden"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF7F1] p-4 rounded-xl border border-[#E3DBCD]">
                <div>
                  <span className="text-[10px] uppercase text-[#526372] block">Recipient</span>
                  <p className="font-bold text-[#15222E]">{inspectingOrder.customerName}</p>
                  <p className="font-mono text-[#526372] tabular-nums">
                    {inspectingOrder.customerPhone}
                  </p>
                  {inspectingOrder.customerEmail && (
                    <p className="text-[#526372]">{inspectingOrder.customerEmail}</p>
                  )}
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#526372] block">
                    Delivery Address
                  </span>
                  <p className="text-[#15222E]">{inspectingOrder.address}</p>
                  <p className="text-[#526372]">
                    {inspectingOrder.city}, {inspectingOrder.province}
                  </p>
                  {inspectingOrder.paymentReference && (
                    <p className="font-mono text-[11px] text-[#0F354D] mt-1">
                      Payment Ref: {inspectingOrder.paymentReference}
                    </p>
                  )}
                </div>
              </div>

              <div className="divide-y divide-[#E3DBCD]/60 border border-[#E3DBCD] rounded-xl overflow-hidden">
                {inspectingOrder.items.map((item, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-[#15222E]">{item.productName}</p>
                      <p className="text-[11px] text-[#526372]">
                        {item.variantWeight} • SKU: {item.sku}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="block">
                        {item.quantity} × Rs. {item.price.toLocaleString()}
                      </span>
                      <span className="font-bold text-[#0F354D]">
                        Rs. {item.subtotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-[#E3DBCD] font-bold text-sm text-[#0F354D]">
                <span>
                  {inspectingOrder.paymentMethod} ({inspectingOrder.paymentStatus}) • Status:{' '}
                  {inspectingOrder.orderStatus}
                </span>
                <span className="font-serif text-lg tabular-nums">
                  Total: Rs. {inspectingOrder.totalAmount.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
