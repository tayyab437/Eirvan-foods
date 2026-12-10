import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { PaymentMethod } from '../types';
import { PAKISTAN_CITIES } from '../data/mockData';
import { LOCAL_FALLBACK_IMAGES, handleImageError } from '../utils/imageFallback';
import {
  ShieldCheck,
  Building,
  Smartphone,
  Banknote,
  ArrowLeft,
  AlertCircle,
  Lock,
  Phone,
  MessageCircle,
  Mail,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useNavigate } from 'react-router-dom';
import { isValidPakistaniPhone, normalizePakistaniPhone } from '../utils/phone';
import { getStoreContactInfo } from '../utils/storeSettings';

export const CheckoutView: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    shippingFee,
    appliedCoupon,
    couponDiscount,
    cartTotal,
    placeOrder,
    settings,
  } = useStore();

  const navigate = useNavigate();
  const contact = getStoreContactInfo(settings);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('03');
  const [customerEmail, setCustomerEmail] = useState('');
  const [province, setProvince] = useState('Punjab');
  const [city, setCity] = useState('Lahore');
  const [address, setAddress] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [bankRef, setBankRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createIdempotencyKey = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `ord-${crypto.randomUUID()}`;
    }
    return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  };

  const [idempotencyKey, setIdempotencyKey] = useState<string>(createIdempotencyKey);

  const orderSignature = React.useMemo(
    () =>
      JSON.stringify({
        items: cart.map((c) => ({
          productId: c.productId,
          variantId: c.variantId,
          quantity: c.quantity,
          customBuild: c.customBuild ?? null,
        })),
        couponCode: appliedCoupon?.code || '',
        customerName: customerName.trim(),
        customerPhone: normalizePakistaniPhone(customerPhone),
        customerEmail: customerEmail.trim(),
        province,
        city,
        address: address.trim(),
        specialInstructions: specialInstructions.trim(),
        paymentMethod,
        bankRef: bankRef.trim(),
      }),
    [
      cart,
      appliedCoupon?.code,
      customerName,
      customerPhone,
      customerEmail,
      province,
      city,
      address,
      specialInstructions,
      paymentMethod,
      bankRef,
    ]
  );

  React.useEffect(() => {
    setIdempotencyKey(createIdempotencyKey());
  }, [orderSignature]);

  React.useEffect(() => {
    if (settings.codEnabled === false && paymentMethod === 'COD') {
      setPaymentMethod('BankTransfer');
    }
  }, [settings.codEnabled, paymentMethod]);

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-bold text-[#0F354D]">
          Your Selection is Empty
        </h1>
        <p className="text-xs sm:text-sm text-[#526372]">
          Please add items to your cart before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-3 bg-[#0F354D] text-[#FAF7F1] text-xs uppercase tracking-wider font-bold rounded-xl hover:bg-[#0A2536] cursor-pointer"
        >
          Explore Mountain Harvests
        </button>
      </div>
    );
  }

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!customerName.trim()) {
      setErrorMessage('Please provide your recipient name.');
      return;
    }

    if (!isValidPakistaniPhone(customerPhone)) {
      setErrorMessage(
        'Please enter a valid Pakistani mobile number (e.g. 0300-1234567 or +923001234567).'
      );
      return;
    }

    if (!address.trim() || address.trim().length < 8) {
      setErrorMessage('Please provide a complete street/house/sector delivery address.');
      return;
    }

    if (paymentMethod === 'BankTransfer' && !bankRef.trim()) {
      setErrorMessage(
        'Please provide your Bank Transfer transaction reference ID or sender account title.'
      );
      return;
    }

    setSubmitting(true);

    try {
      const orderItems = cart.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        ...(item.customBuild ? { customBuild: item.customBuild } : {}),
      }));

      await placeOrder({
        idempotencyKey,
        customerName: customerName.trim(),
        customerPhone: normalizePakistaniPhone(customerPhone),
        customerEmail: customerEmail.trim() || undefined,
        city,
        province,
        address: address.trim(),
        specialInstructions: specialInstructions.trim() || undefined,
        paymentMethod,
        bankReference: bankRef.trim() || undefined,
        couponCode: appliedCoupon?.code,
        items: orderItems,
      });

      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });

      navigate('/track');
    } catch (err: unknown) {
      console.error(err);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'An unexpected error occurred while placing your order. Your cart items have been preserved — please try again.';
      setErrorMessage(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={() => navigate('/shop')}
        className="inline-flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#0F354D] hover:underline mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Return to Pantry</span>
      </button>

      <div className="text-center max-w-2xl mx-auto mb-10">
        <span className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#B5843A] block mb-1.5">
          Finalize Selection
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#0F354D] font-semibold">
          Checkout · Nationwide Delivery
        </h1>
        <p className="text-xs text-[#526372] mt-2 flex items-center justify-center space-x-1.5">
          <Lock className="w-3.5 h-3.5 text-[#B5843A]" />
          <span>Encrypted Order Processing · Direct Dispatch from Central Hub</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form (2 cols) */}
        <form onSubmit={handleSubmitOrder} className="lg:col-span-2 space-y-6" noValidate>
          {errorMessage && (
            <div
              role="alert"
              className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-start space-x-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1. Contact Information */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E3DBCD] shadow-xs space-y-4">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-[#E3DBCD]">
              <span className="w-5 h-5 rounded-md bg-[#0F354D] text-[#FAF7F1] text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h2 className="font-serif text-lg font-bold text-[#15222E]">
                Recipient &amp; Contact Details
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label
                  htmlFor="checkout-name"
                  className="text-xs font-bold text-[#15222E] uppercase tracking-wider block mb-1"
                >
                  Full Name <span className="text-rose-700">*</span>
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Tariq Mehmood"
                  className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:outline-hidden focus:border-[#0F354D]"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="text-xs font-bold text-[#15222E] uppercase tracking-wider block mb-1"
                >
                  Mobile Number (03XX-XXXXXXX) <span className="text-rose-700">*</span>
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-[#526372] absolute left-3 top-3.5" />
                  <input
                    id="checkout-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="0300-1234567"
                    className="w-full text-xs pl-9 pr-3 py-3 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:outline-hidden focus:border-[#0F354D] tabular-nums"
                  />
                </div>
                <span className="text-[10px] text-[#526372] mt-1 block">
                  Rider will send dispatch confirmation via SMS.
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="checkout-email"
                className="text-xs font-bold text-[#15222E] uppercase tracking-wider block mb-1"
              >
                Email Address (Optional)
              </label>
              <input
                id="checkout-email"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:outline-hidden focus:border-[#0F354D]"
              />
            </div>
          </div>

          {/* 2. Delivery Address */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E3DBCD] shadow-xs space-y-4">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-[#E3DBCD]">
              <span className="w-5 h-5 rounded-md bg-[#0F354D] text-[#FAF7F1] text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h2 className="font-serif text-lg font-bold text-[#15222E]">
                Delivery Address in Pakistan
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label
                  htmlFor="checkout-province"
                  className="text-xs font-bold text-[#15222E] uppercase tracking-wider block mb-1"
                >
                  Province
                </label>
                <select
                  id="checkout-province"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E]"
                >
                  <option>Punjab</option>
                  <option>Sindh</option>
                  <option>Khyber Pakhtunkhwa (KPK)</option>
                  <option>Balochistan</option>
                  <option>Islamabad Capital Territory</option>
                  <option>Gilgit-Baltistan</option>
                  <option>Azad Jammu &amp; Kashmir (AJK)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="checkout-city"
                  className="text-xs font-bold text-[#15222E] uppercase tracking-wider block mb-1"
                >
                  City
                </label>
                <select
                  id="checkout-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E]"
                >
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="checkout-address"
                className="text-xs font-bold text-[#15222E] uppercase tracking-wider block mb-1"
              >
                Complete Street Address <span className="text-rose-700">*</span>
              </label>
              <textarea
                id="checkout-address"
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / Flat No., Street, Sector / Block, Colony or Town"
                className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:outline-hidden focus:border-[#0F354D] leading-relaxed"
              />
            </div>

            <div>
              <label
                htmlFor="checkout-notes"
                className="text-xs font-bold text-[#15222E] uppercase tracking-wider block mb-1"
              >
                Special Delivery Notes (Optional)
              </label>
              <input
                id="checkout-notes"
                type="text"
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="e.g. Ring gate bell, Nearest landmark"
                className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:outline-hidden focus:border-[#0F354D]"
              />
            </div>
          </div>

          {/* 3. Payment Method */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E3DBCD] shadow-xs space-y-4">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-[#E3DBCD]">
              <span className="w-5 h-5 rounded-md bg-[#0F354D] text-[#FAF7F1] text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h2 className="font-serif text-lg font-bold text-[#15222E]">
                Select Payment Method
              </h2>
            </div>

            <div className="space-y-3 pt-1">
              {settings.codEnabled !== false && (
                <label
                  htmlFor="pay-cod"
                  className={`p-4 rounded-xl border flex items-start space-x-3.5 cursor-pointer transition-all ${
                    paymentMethod === 'COD'
                      ? 'border-[#0F354D] bg-[#FAF7F1]'
                      : 'border-[#E3DBCD] bg-white'
                  }`}
                >
                  <input
                    id="pay-cod"
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setPaymentMethod('COD')}
                    className="mt-1 text-[#0F354D]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <Banknote className="w-4 h-4 text-[#0F354D]" />
                      <span className="text-sm font-bold text-[#15222E]">
                        Cash on Delivery (COD)
                      </span>
                      <span className="bg-[#478A33]/15 text-[#366C26] text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                        Standard
                      </span>
                    </div>
                    <p className="text-xs text-[#526372] mt-1 leading-relaxed">
                      Pay in cash upon doorstep delivery by courier across all cities in Pakistan.
                    </p>
                  </div>
                </label>
              )}

              <label
                htmlFor="pay-bank"
                className={`p-4 rounded-xl border flex items-start space-x-3.5 cursor-pointer transition-all ${
                  paymentMethod === 'BankTransfer'
                    ? 'border-[#0F354D] bg-[#FAF7F1]'
                    : 'border-[#E3DBCD] bg-white'
                }`}
              >
                <input
                  id="pay-bank"
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'BankTransfer'}
                  onChange={() => setPaymentMethod('BankTransfer')}
                  className="mt-1 text-[#0F354D]"
                />
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <Building className="w-4 h-4 text-[#0F354D]" />
                    <span className="text-sm font-bold text-[#15222E]">
                      Direct Bank Transfer ({settings.bankDetails.bankName})
                    </span>
                  </div>
                  <p className="text-xs text-[#526372] mt-1 leading-relaxed">
                    Online IBFT or ATM transfer to our {settings.bankDetails.bankName} account.
                  </p>

                  {paymentMethod === 'BankTransfer' && (
                    <div className="mt-3.5 p-3.5 rounded-xl bg-white border border-[#E3DBCD] space-y-2 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#15222E]">
                        <div>
                          <span className="text-[#526372] block text-[10px]">Bank:</span>
                          <span className="font-bold">{settings.bankDetails.bankName}</span>
                        </div>
                        <div>
                          <span className="text-[#526372] block text-[10px]">Title:</span>
                          <span className="font-bold">{settings.bankDetails.accountTitle}</span>
                        </div>
                        <div>
                          <span className="text-[#526372] block text-[10px]">Account No:</span>
                          <span className="font-bold tabular-nums">
                            {settings.bankDetails.accountNumber}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#526372] block text-[10px]">IBAN:</span>
                          <span className="font-bold text-[11px] break-all block tabular-nums">
                            {settings.bankDetails.iban}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2">
                        <label
                          htmlFor="checkout-bank-ref"
                          className="text-[11px] font-bold text-[#15222E] block mb-1"
                        >
                          Transfer Reference ID / Sender Title:
                        </label>
                        <input
                          id="checkout-bank-ref"
                          type="text"
                          value={bankRef}
                          onChange={(e) => setBankRef(e.target.value)}
                          placeholder="e.g. Trx ID 948271 or Sender Tariq Mehmood"
                          className="w-full text-xs p-2.5 rounded-lg border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </label>

              <label
                htmlFor="pay-raast"
                className={`p-4 rounded-xl border flex items-start space-x-3.5 cursor-pointer transition-all ${
                  paymentMethod === 'Raast'
                    ? 'border-[#0F354D] bg-[#FAF7F1]'
                    : 'border-[#E3DBCD] bg-white'
                }`}
              >
                <input
                  id="pay-raast"
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'Raast'}
                  onChange={() => setPaymentMethod('Raast')}
                  className="mt-1 text-[#0F354D]"
                />
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <Smartphone className="w-4 h-4 text-[#0F354D]" />
                    <span className="text-sm font-bold text-[#15222E]">
                      Instant Mobile Banking / IBAN Transfer
                    </span>
                  </div>
                  <p className="text-xs text-[#526372] mt-1 leading-relaxed">
                    Zero-fee instant mobile banking settlement directly via our {settings.bankDetails.bankName} IBAN.
                  </p>

                  {paymentMethod === 'Raast' && (
                    <div className="mt-3.5 p-3.5 rounded-xl bg-white border border-[#E3DBCD] space-y-2 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#15222E]">
                        <div>
                          <span className="text-[#526372] block text-[10px]">Bank:</span>
                          <span className="font-bold">{settings.bankDetails.bankName}</span>
                        </div>
                        <div>
                          <span className="text-[#526372] block text-[10px]">Title:</span>
                          <span className="font-bold">{settings.bankDetails.accountTitle}</span>
                        </div>
                        <div>
                          <span className="text-[#526372] block text-[10px]">Account No:</span>
                          <span className="font-bold tabular-nums">
                            {settings.bankDetails.accountNumber}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#526372] block text-[10px]">IBAN:</span>
                          <span className="font-bold text-[11px] break-all block tabular-nums">
                            {settings.bankDetails.iban}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2">
                        <label
                          htmlFor="checkout-instant-ref"
                          className="text-[11px] font-bold text-[#15222E] block mb-1"
                        >
                          Transfer Reference ID (Optional):
                        </label>
                        <input
                          id="checkout-instant-ref"
                          type="text"
                          value={bankRef}
                          onChange={(e) => setBankRef(e.target.value)}
                          placeholder="e.g. Trx ID 948271 or Sender Title"
                          className="w-full text-xs p-2.5 rounded-lg border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] rounded-xl text-xs uppercase tracking-widest font-bold flex items-center justify-center space-x-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4 text-[#B5843A]" />
            <span className="tabular-nums">
              {submitting
                ? 'Processing Your Order...'
                : `Confirm Order · Rs. ${cartTotal.toLocaleString()}`}
            </span>
          </button>
        </form>

        {/* Order Summary (1 col) */}
        <div className="bg-white rounded-2xl p-6 border border-[#E3DBCD] shadow-sm h-fit space-y-5 lg:sticky lg:top-24">
          <h2 className="font-serif text-lg font-bold text-[#15222E] pb-3 border-b border-[#E3DBCD]">
            Order Summary ({cart.reduce((a, b) => a + b.quantity, 0)} Items)
          </h2>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div
                key={item.variantId}
                className="flex items-center space-x-3 text-xs py-1.5 border-b border-[#E3DBCD]/60"
              >
                <img
                  src={item.imageUrl || LOCAL_FALLBACK_IMAGES.mixed}
                  alt={item.productName}
                  onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES.mixed)}
                  className="w-12 h-12 rounded-lg object-cover border border-[#E3DBCD] shrink-0 bg-[#F1ECE2]"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[#15222E] truncate">{item.productName}</p>
                  <p className="text-[11px] text-[#526372] tabular-nums">
                    {item.weight} × {item.quantity}
                  </p>
                </div>
                <span className="font-semibold text-[#0F354D] tabular-nums">
                  Rs. {(item.price * item.quantity).toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-xs text-[#526372] bg-[#FAF7F1] p-4 rounded-xl border border-[#E3DBCD]">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="font-semibold text-[#15222E] tabular-nums">
                Rs. {cartSubtotal.toLocaleString()}
              </span>
            </div>

            <div className="flex justify-between">
              <span>Shipping to {city}:</span>
              <span className="tabular-nums">
                {shippingFee === 0 ? (
                  <span className="text-[#478A33] font-semibold">Complimentary</span>
                ) : (
                  `Rs. ${shippingFee.toLocaleString()}`
                )}
              </span>
            </div>

            {couponDiscount > 0 && (
              <div className="flex justify-between text-[#478A33] font-semibold">
                <span>Voucher ({appliedCoupon?.code}):</span>
                <span className="tabular-nums">- Rs. {couponDiscount.toLocaleString()}</span>
              </div>
            )}

            <div className="pt-3 border-t border-[#E3DBCD] flex justify-between font-bold text-sm text-[#0F354D]">
              <span>Payable Total:</span>
              <span className="font-serif text-xl tabular-nums">
                Rs. {cartTotal.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F1] border border-[#E3DBCD] text-[11px] text-[#526372] space-y-1.5">
            <p className="font-bold text-[#0F354D] uppercase tracking-wider text-[10px]">
              Order &amp; Payment Concierge
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <a
                href={contact.telHref}
                className="inline-flex items-center gap-1 text-[#0F354D] font-semibold hover:underline tabular-nums"
              >
                <Phone className="w-3 h-3 text-[#478A33]" />
                <span>{contact.phone}</span>
              </a>
              <a
                href={contact.whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#478A33] font-semibold hover:underline tabular-nums"
              >
                <MessageCircle className="w-3 h-3" />
                <span>WhatsApp</span>
              </a>
              <a
                href={contact.emailHref}
                className="inline-flex items-center gap-1 text-[#0F354D] font-semibold hover:underline"
              >
                <Mail className="w-3 h-3 text-[#B5843A]" />
                <span>{contact.email}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
    );
  };
