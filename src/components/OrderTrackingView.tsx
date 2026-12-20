import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../services/apiClient';
import { Order, OrderStatus } from '../types';
import { isValidPakistaniPhone, normalizePakistaniPhone } from '../utils/phone';
import { getStoreContactInfo } from '../utils/storeSettings';
import {
  Package,
  Search,
  CheckCircle2,
  Truck,
  Printer,
  ShieldCheck,
  AlertCircle,
  ShoppingBag,
  Lock,
} from 'lucide-react';

const STATUS_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Delivered',
];

const TIMELINE_STAGES = [
  { label: 'Placed', icon: ShoppingBag, status: 'Pending' as OrderStatus },
  { label: 'QA Check', icon: ShieldCheck, status: 'Processing' as OrderStatus },
  { label: 'Sealed', icon: Package, status: 'Packed' as OrderStatus },
  { label: 'Dispatched', icon: Truck, status: 'Shipped' as OrderStatus },
  { label: 'Delivered', icon: CheckCircle2, status: 'Delivered' as OrderStatus },
];

function loadSavedOrder(): Order | null {
  try {
    const raw = sessionStorage.getItem('eirvan_last_order');
    return raw ? (JSON.parse(raw) as Order) : null;
  } catch {
    return null;
  }
}

export const OrderTrackingView: React.FC = () => {
  const { lastPlacedOrder, settings, refreshOrderPaymentStatus, clearCart } = useStore();
  const contact = getStoreContactInfo(settings);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialOrder = lastPlacedOrder || loadSavedOrder();

  const [orderRefInput, setOrderRefInput] = useState(
    searchParams.get('ref') || initialOrder?.orderNumber || ''
  );
  const [phoneInput, setPhoneInput] = useState(initialOrder?.customerPhone || '');
  const [searchedOrder, setSearchedOrder] = useState<Order | null>(initialOrder);
  const [privacyLevel, setPrivacyLevel] = useState<'full' | 'masked'>('full');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [gatewayVerifying, setGatewayVerifying] = useState(false);

  useEffect(() => {
    if (lastPlacedOrder) {
      setSearchedOrder(lastPlacedOrder);
      setOrderRefInput(lastPlacedOrder.orderNumber);
      setPrivacyLevel('full');
    }
  }, [lastPlacedOrder]);

  useEffect(() => {
    const ref = searchParams.get('ref')?.trim();
    const token = searchParams.get('token')?.trim();
    const isGatewayReturn = searchParams.get('gatewayReturn') === '1';
    if (!ref || !token) return;

    let active = true;
    let pollTimer: number | null = null;
    setSearching(true);
    setSearchError(null);

    if (isGatewayReturn) {
      setGatewayVerifying(true);
      const pollStatus = async (attempt: number) => {
        try {
          const order = await refreshOrderPaymentStatus(ref, token);
          if (!active) return;
          setSearchedOrder(order);
          setPrivacyLevel('full');
          if (order.paymentStatus === 'Paid') {
            clearCart();
            setGatewayVerifying(false);
            setSearching(false);
            return;
          }
          if (order.paymentMethod === 'Safepay' && order.paymentStatus === 'Pending' && attempt < 4) {
            pollTimer = window.setTimeout(() => {
              void pollStatus(attempt + 1);
            }, 2000);
            return;
          }
          setGatewayVerifying(false);
          setSearching(false);
        } catch (err: unknown) {
          if (!active) return;
          setGatewayVerifying(false);
          setSearching(false);
          setSearchError(
            err instanceof Error ? err.message : 'Unable to verify online payment status right now.'
          );
        }
      };
      void pollStatus(0);
    } else {
      apiRequest<{ success: boolean; privacyLevel?: 'full' | 'masked'; order: Order }>(
        '/api/tracking',
        {
          method: 'POST',
          body: { orderNumber: ref, trackingToken: token },
        }
      )
        .then((res) => {
          if (!active) return;
          setSearchedOrder(res.order);
          setPrivacyLevel(res.privacyLevel || 'full');
        })
        .catch((err: unknown) => {
          if (!active) return;
          setSearchError(
            err instanceof Error ? err.message : 'Unable to locate order for this tracking link.'
          );
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }

    return () => {
      active = false;
      if (pollTimer !== null) {
        window.clearTimeout(pollTimer);
      }
    };
  }, [searchParams, refreshOrderPaymentStatus, clearCart]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);

    const ref = orderRefInput.trim().toUpperCase();
    const phone = normalizePakistaniPhone(phoneInput);

    if (!ref || !isValidPakistaniPhone(phone)) {
      setSearchError(
        'Please enter both your Order Reference (e.g. ZDS-2026-...) and your registered Pakistani mobile number (03XX-XXXXXXX or +923XX...).'
      );
      return;
    }

    setSearching(true);
    try {
      const res = await apiRequest<{
        success: boolean;
        privacyLevel?: 'full' | 'masked';
        order: Order;
      }>('/api/tracking', {
        method: 'POST',
        body: { orderNumber: ref, phone },
      });

      setSearchedOrder(res.order);
      setPrivacyLevel(res.privacyLevel || 'masked');
    } catch (err: unknown) {
      setSearchError(
        err instanceof Error
          ? err.message
          : 'No matching order found. Please verify your Order Reference and 03XX mobile number.'
      );
    } finally {
      setSearching(false);
    }
  };

  const currentStepIndex = searchedOrder
    ? STATUS_STEPS.indexOf(searchedOrder.orderStatus)
    : 0;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
      {/* Search Bar */}
      <div className="text-center max-w-2xl mx-auto mb-10 print:hidden">
        <div className="inline-flex items-center space-x-1.5 text-[11px] tracking-[0.2em] uppercase font-semibold text-[#8A6123] mb-2">
          <Truck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Courier Logistics &amp; Dispatch Verification</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#0F354D] font-semibold">
          Track Your Pantry Consignment
        </h1>
        <p className="text-xs sm:text-sm text-[#526372] mt-2">
          For your privacy, please verify both your Order Reference and registered Pakistani mobile number.
        </p>

        <form onSubmit={handleSearch} className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-5">
            <label htmlFor="track-order-ref" className="sr-only">
              Order Reference Number
            </label>
            <Search className="w-4 h-4 text-[#526372] absolute left-3.5 top-3.5" aria-hidden="true" />
            <input
              id="track-order-ref"
              type="text"
              required
              value={orderRefInput}
              onChange={(e) => setOrderRefInput(e.target.value)}
              placeholder="Order Ref (e.g. ZDS-2026-A1B2C3)"
              className="w-full text-xs pl-10 pr-3 py-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E] focus:border-[#0F354D] tabular-nums"
            />
          </div>
          <div className="relative sm:col-span-4">
            <label htmlFor="track-phone" className="sr-only">
              Registered Mobile Number
            </label>
            <input
              id="track-phone"
              type="tel"
              required
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="03XX-XXXXXXX"
              className="w-full text-xs px-3.5 py-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E] focus:border-[#0F354D] tabular-nums"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="sm:col-span-3 px-5 py-3 bg-[#0F354D] text-[#FAF7F1] rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#0A2536] cursor-pointer transition-colors shadow-xs disabled:opacity-50"
          >
            {searching ? 'Checking...' : 'Track Order'}
          </button>
        </form>

        {searchError && (
          <p
            role="alert"
            className="text-xs text-rose-700 mt-3 flex items-center justify-center space-x-1 font-medium"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{searchError}</span>
          </p>
        )}
      </div>

      {searchedOrder ? (
        <div className="space-y-8">
          {searchedOrder.paymentMethod === 'Safepay' && (
            <div
              role="status"
              data-testid="tracking-gateway-status"
              className={`p-4 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden ${
                searchedOrder.paymentStatus === 'Paid'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : searchedOrder.paymentStatus === 'Pending'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="space-y-1">
                <p className="font-bold">
                  {searchedOrder.paymentStatus === 'Paid'
                    ? 'Online Payment Verified via Safepay'
                    : searchedOrder.paymentStatus === 'Pending'
                    ? gatewayVerifying
                      ? 'Verifying online payment with Safepay...'
                      : 'Online Payment Pending Server Verification'
                    : `Online Payment Status: ${searchedOrder.paymentStatus}`}
                </p>
                <p className="text-[11px] opacity-90">
                  {searchedOrder.paymentStatus === 'Paid'
                    ? 'Your payment has been cryptographically confirmed and your consignment is queued for dispatch.'
                    : searchedOrder.paymentStatus === 'Pending'
                    ? 'We only confirm Safepay orders after server-to-server verification succeeds. Check back shortly if payment was just submitted.'
                    : 'This online payment did not settle. Your previous cart items remain safe if you would like to retry or choose Cash on Delivery.'}
                </p>
              </div>
              {searchedOrder.paymentStatus !== 'Paid' && (
                <button
                  type="button"
                  onClick={() => navigate('/checkout')}
                  className="px-4 py-2 rounded-lg bg-[#0F354D] text-white text-[11px] font-bold uppercase tracking-wider shrink-0 cursor-pointer hover:bg-[#0A2536]"
                >
                  Return to Checkout
                </button>
              )}
            </div>
          )}

          {privacyLevel === 'masked' && (
            <div className="p-3.5 bg-[#F1ECE2] border border-[#E3DBCD] rounded-xl text-[#15222E] text-xs flex items-center space-x-2 print:hidden">
              <Lock className="w-4 h-4 text-[#8A6123] shrink-0" aria-hidden="true" />
              <span>
                Privacy protection active: street address and personal digits are masked during lookup verification.
              </span>
            </div>
          )}

          {/* Status Tracker Card (Hidden in print) */}
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-[#E3DBCD] shadow-xs print:hidden space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-[#E3DBCD] gap-3">
              <div>
                <span className="text-[11px] text-[#526372] block uppercase tracking-wider font-semibold">
                  Consignment Reference
                </span>
                <span className="font-serif text-2xl font-bold text-[#0F354D] tabular-nums">
                  {searchedOrder.orderNumber}
                </span>
              </div>
              <div className="flex items-center space-x-3">
                <span className="text-xs px-3 py-1 rounded-md font-semibold uppercase tracking-wider bg-[#FAF7F1] text-[#0F354D] border border-[#0F354D]/25">
                  Status: {searchedOrder.orderStatus}
                </span>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="p-2 rounded-lg border border-[#E3DBCD] hover:bg-[#FAF7F1] text-[#15222E] transition-colors cursor-pointer"
                  aria-label="Print Formal Invoice"
                  title="Print Formal Invoice"
                >
                  <Printer className="w-4 h-4" />
                </button>
              </div>
            </div>

            {searchedOrder.orderStatus === 'Cancelled' ||
            searchedOrder.orderStatus === 'Returned' ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                This consignment has been marked as{' '}
                <strong>{searchedOrder.orderStatus}</strong>. Contact our helpline at{' '}
                <a href={contact.telHref} className="underline font-bold tabular-nums">
                  {contact.phone}
                </a>
                ,{' '}
                <a
                  href={contact.whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="underline font-bold tabular-nums"
                >
                  WhatsApp
                </a>
                , or{' '}
                <a href={contact.emailHref} className="underline font-bold">
                  {contact.email}
                </a>{' '}
                for stock or settlement assistance.
              </div>
            ) : (
              <>
                {/* Mobile Vertical Timeline Stepper (< sm) */}
                <div className="sm:hidden space-y-3 py-2">
                  {TIMELINE_STAGES.map((stage, idx) => {
                    const statusIdx = STATUS_STEPS.indexOf(stage.status);
                    const isCompleted = currentStepIndex >= statusIdx;
                    const isCurrent = searchedOrder.orderStatus === stage.status;

                    return (
                      <div key={stage.label} className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isCompleted
                                ? 'bg-[#0F354D] text-[#FAF7F1]'
                                : 'bg-[#F1ECE2] text-[#526372] border border-[#E3DBCD]'
                            }`}
                          >
                            <stage.icon className="w-4 h-4" aria-hidden="true" />
                          </div>
                          {idx < TIMELINE_STAGES.length - 1 && (
                            <div
                              className={`w-0.5 h-5 mt-1 ${
                                isCompleted ? 'bg-[#0F354D]' : 'bg-[#E3DBCD]'
                              }`}
                            />
                          )}
                        </div>
                        <div className="pt-1.5 flex items-center gap-2">
                          <span
                            className={`text-xs font-bold uppercase tracking-wider ${
                              isCompleted ? 'text-[#0F354D]' : 'text-[#526372]'
                            }`}
                          >
                            {stage.label}
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] bg-[#8A6123]/15 text-[#6E4B19] px-2 py-0.5 rounded font-bold">
                              Active
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tablet / Desktop Flex Stepper (sm+) */}
                <div className="hidden sm:block py-4">
                  <div className="relative flex items-start justify-between">
                    <div className="absolute top-6 left-6 right-6 h-1 bg-[#F1ECE2] rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-[#0F354D] transition-all duration-500 ease-out"
                        style={{
                          width: `${
                            (Math.max(0, currentStepIndex) / (STATUS_STEPS.length - 1)) * 100
                          }%`,
                        }}
                      />
                    </div>

                    {TIMELINE_STAGES.map((stage) => {
                      const statusIdx = STATUS_STEPS.indexOf(stage.status);
                      const isCompleted = currentStepIndex >= statusIdx;
                      const isCurrent = searchedOrder.orderStatus === stage.status;

                      return (
                        <div
                          key={stage.label}
                          className="relative z-10 flex-1 flex flex-col items-center text-center px-1"
                        >
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${
                              isCompleted
                                ? 'bg-[#0F354D] text-[#FAF7F1] shadow-sm'
                                : 'bg-white text-[#526372] border border-[#E3DBCD]'
                            } ${isCurrent ? 'ring-4 ring-[#8A6123]/30' : ''}`}
                          >
                            <stage.icon className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <span
                            className={`mt-3 text-[11px] font-bold uppercase tracking-wider ${
                              isCompleted ? 'text-[#0F354D]' : 'text-[#526372]'
                            }`}
                          >
                            {stage.label}
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] bg-[#8A6123]/15 text-[#6E4B19] px-2 py-0.5 rounded font-bold mt-1">
                              Active
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* Courier dispatch note */}
            <div className="p-4 bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-3">
              <div className="flex items-center space-x-3">
                <Truck className="w-5 h-5 text-[#8A6123] shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#15222E]">
                    Logistics Courier: {searchedOrder.courier || 'TCS Express Pakistan'}
                  </p>
                  <p className="text-[#526372] text-[11px] tabular-nums">
                    Consignment No:{' '}
                    <span className="font-semibold text-[#15222E]">
                      {searchedOrder.trackingNumber || 'Pending Courier Intake'}
                    </span>
                  </p>
                </div>
              </div>
              <div className="sm:text-right">
                <span className="text-[10px] uppercase tracking-wider text-[#526372] block">
                  Est. Arrival Window:
                </span>
                <span className="font-serif text-sm font-semibold text-[#0F354D]">
                  {searchedOrder.city === 'Lahore' || searchedOrder.city === 'Islamabad'
                    ? '24–48 Hours Priority Transit'
                    : '2 to 4 Business Days'}
                </span>
              </div>
            </div>
          </div>

          {/* Printable Formal Tax Invoice & Receipt */}
          <div className="bg-white p-6 sm:p-10 rounded-2xl border border-[#E3DBCD] shadow-xs text-[#15222E] print:border-none print:shadow-none print:p-0">
            {/* Invoice Top Header */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 pb-6 border-b border-[#E3DBCD]">
              <div>
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-xl bg-white p-1 border border-[#E3DBCD] flex items-center justify-center shrink-0">
                    <img
                      src="/assets/aistudio/Eirvan_Foods_Natural_Goodness_Logo_8d5cce5b.png"
                      alt="Eirvan Foods"
                      width={72}
                      height={48}
                      decoding="async"
                      className="w-full h-auto object-contain"
                    />
                  </div>
                  <div>
                    <span className="font-serif text-2xl font-bold text-[#0F354D]">
                      Eirvan Foods®
                    </span>
                    <span className="block text-[10px] font-bold text-[#366C26] tracking-wider uppercase">
                      Natural Goodness • Better Tomorrow
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#526372] mt-2">
                  Eirvan Foods • Single-Origin Mountain Harvests
                </p>
                <p className="text-[11px] text-[#526372] mt-0.5">
                  {contact.address} • Helpline:{' '}
                  <a
                    href={contact.telHref}
                    className="text-[#0F354D] hover:underline font-semibold tabular-nums"
                  >
                    {contact.phone}
                  </a>{' '}
                  •{' '}
                  <a
                    href={contact.emailHref}
                    className="text-[#0F354D] hover:underline font-semibold"
                  >
                    {contact.email}
                  </a>
                </p>
              </div>

              <div className="sm:text-right">
                <span className="text-[10px] uppercase tracking-widest text-[#8A6123] font-semibold block">
                  Official Harvest Invoice
                </span>
                <span className="font-serif text-xl font-bold text-[#15222E] block mt-0.5 tabular-nums">
                  {searchedOrder.orderNumber}
                </span>
                <span className="text-xs text-[#526372] block tabular-nums">
                  Date: {new Date(searchedOrder.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>

            {/* Customer & Address Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-[#E3DBCD] text-xs">
              <div>
                <span className="uppercase text-[10px] tracking-wider text-[#526372] block mb-1 font-semibold">
                  Recipient &amp; Destination:
                </span>
                <p className="font-semibold text-sm text-[#15222E]">
                  {searchedOrder.customerName}
                </p>
                <p className="text-[#526372] mt-0.5">{searchedOrder.address}</p>
                <p className="text-[#526372]">
                  {searchedOrder.city}, {searchedOrder.province}, Pakistan
                </p>
                <p className="text-[#15222E] mt-1 tabular-nums">
                  Contact: {searchedOrder.customerPhone}
                </p>
              </div>

              <div className="sm:text-right">
                <span className="uppercase text-[10px] tracking-wider text-[#526372] block mb-1 font-semibold">
                  Settlement Details:
                </span>
                <p className="font-semibold text-sm text-[#15222E]">
                  {searchedOrder.paymentMethod === 'COD'
                    ? 'Cash on Delivery (COD)'
                    : searchedOrder.paymentMethod === 'BankTransfer'
                    ? 'Direct Bank Transfer'
                    : searchedOrder.paymentMethod === 'Safepay'
                    ? 'Online Payment (Safepay)'
                    : 'Instant Mobile Bank Transfer'}
                </p>
                <p className="text-[#526372] mt-0.5">
                  Payment Status:{' '}
                  <span className="font-bold text-[#0F354D]">{searchedOrder.paymentStatus}</span>
                </p>
                {searchedOrder.gatewayTransactionRef && (
                  <p className="text-[#526372] mt-0.5 font-mono text-[11px] tabular-nums">
                    Gateway Ref: {searchedOrder.gatewayTransactionRef}
                  </p>
                )}
                {searchedOrder.specialInstructions && (
                  <p className="text-[#526372] italic mt-1">
                    Note: &quot;{searchedOrder.specialInstructions}&quot;
                  </p>
                )}
              </div>
            </div>

            {/* Items Table */}
            <div className="py-6 border-b border-[#E3DBCD] overflow-x-auto w-full">
              <table className="w-full text-xs min-w-[500px]">
                <thead>
                  <tr className="border-b border-[#E3DBCD] text-left text-[#526372] uppercase text-[10px] tracking-wider">
                    <th className="pb-2">Harvest Description</th>
                    <th className="pb-2">Weight</th>
                    <th className="pb-2">SKU</th>
                    <th className="pb-2 text-right">Unit Price</th>
                    <th className="pb-2 text-center">Qty</th>
                    <th className="pb-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DBCD]/60">
                  {searchedOrder.items.map((item: any, idx: number) => (
                    <tr key={idx}>
                      <td className="py-3 font-medium text-[#15222E]">{item.productName}</td>
                      <td className="py-3 text-[#526372] text-[11px]">{item.variantWeight}</td>
                      <td className="py-3 text-[11px] text-[#526372] tabular-nums">{item.sku}</td>
                      <td className="py-3 text-right text-[#15222E] tabular-nums">
                        Rs. {item.price.toLocaleString()}
                      </td>
                      <td className="py-3 text-center font-medium tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-3 text-right font-bold text-[#0F354D] tabular-nums">
                        Rs. {(item.price * item.quantity).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Calculations Total */}
            <div className="py-6 flex justify-end">
              <div className="w-64 space-y-2 text-xs">
                <div className="flex justify-between text-[#526372]">
                  <span>Subtotal:</span>
                  <span className="tabular-nums text-[#15222E]">
                    Rs. {searchedOrder.subtotal.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-[#526372]">
                  <span>Nationwide Courier:</span>
                  <span className="tabular-nums text-[#15222E]">
                    {searchedOrder.shippingFee === 0
                      ? 'FREE'
                      : `Rs. ${searchedOrder.shippingFee.toLocaleString()}`}
                  </span>
                </div>
                {searchedOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-[#366C26] font-semibold">
                    <span>Discount Privilege:</span>
                    <span className="tabular-nums">
                      - Rs. {searchedOrder.discountAmount.toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="pt-3 border-t border-[#E3DBCD] flex justify-between font-bold text-sm text-[#0F354D]">
                  <span>Total Payable:</span>
                  <span className="font-serif text-lg tabular-nums">
                    Rs. {searchedOrder.totalAmount.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer notes on receipt */}
            <div className="pt-4 border-t border-[#E3DBCD] flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#526372] space-y-2 sm:space-y-0">
              <p className="text-center sm:text-left">
                Thank you for patronizing authentic Pakistani harvests. WhatsApp:{' '}
                <a
                  href={contact.whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#0F354D] hover:underline tabular-nums"
                >
                  {contact.whatsapp}
                </a>{' '}
                · Email:{' '}
                <a
                  href={contact.emailHref}
                  className="font-medium text-[#0F354D] hover:underline"
                >
                  {contact.email}
                </a>
              </p>
              <div className="flex items-center space-x-1.5 text-[#8A6123]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span className="text-[10px] uppercase tracking-wider font-semibold">
                  100% Single-Origin Botanical Guarantee
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#E3DBCD] p-8 space-y-4">
          <Package className="w-12 h-12 text-[#8A6123] mx-auto stroke-1" aria-hidden="true" />
          <h2 className="font-serif text-xl font-bold text-[#15222E]">No Active Orders Found</h2>
          <p className="text-xs text-[#526372] max-w-sm mx-auto leading-relaxed">
            Enter your order reference above or explore our seasonal harvests to place an order.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-2.5 bg-[#0F354D] text-[#FAF7F1] rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#0A2536] cursor-pointer"
          >
            Explore The Pantry
          </button>
        </div>
      )}
    </div>
  );
};
