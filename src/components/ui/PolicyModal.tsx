import React, { useEffect } from 'react';
import { X, Truck, RotateCcw, ShieldCheck } from 'lucide-react';
import { StoreSettings } from '../../types';
import { getStoreContactInfo } from '../../utils/storeSettings';

export type PolicyTopic = 'cod' | 'freshness' | null;

interface PolicyModalProps {
  topic: PolicyTopic;
  settings: StoreSettings;
  onClose: () => void;
}

export const PolicyModal: React.FC<PolicyModalProps> = ({ topic, settings, onClose }) => {
  const contact = getStoreContactInfo(settings);
  useEffect(() => {
    if (!topic) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [topic, onClose]);

  if (!topic) return null;

  const isCod = topic === 'cod';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0A2536]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
    >
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white border border-[#E3DBCD] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#0F354D] text-[#FAF7F1] flex items-center justify-between border-b border-[#0A2536]">
          <div className="flex items-center space-x-2.5">
            {isCod ? (
              <Truck className="w-5 h-5 text-[#B5843A]" />
            ) : (
              <RotateCcw className="w-5 h-5 text-[#478A33]" />
            )}
            <h3 id="policy-modal-title" className="font-serif text-xl font-semibold text-white">
              {isCod ? 'Cash on Delivery & Payment Protocol' : '7-Day Freshness & Return Guarantee'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#FAF7F1]/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close policy dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm text-[#526372] leading-relaxed">
          {isCod ? (
            <>
              <p className="text-[#15222E] font-medium">
                Orders across Pakistan may be settled at your doorstep or electronically in advance:
              </p>
              <ul className="space-y-2.5 text-xs sm:text-sm list-disc pl-5">
                <li>
                  <strong className="text-[#0F354D]">Cash on Delivery (COD):</strong> Available nationwide with a flat shipping fee of Rs. {settings.standardShippingRate.toLocaleString()}, or complimentary shipping on orders of Rs. {settings.freeShippingThreshold.toLocaleString()} and above.
                </li>
                <li>
                  <strong className="text-[#0F354D]">Direct Bank Transfer:</strong> Electronic settlement via {settings.bankDetails.bankName} (Account Title: {settings.bankDetails.accountTitle}). Share your payment reference at checkout for expedited verification.
                </li>
                <li>
                  <strong className="text-[#0F354D]">Dispatch Timelines:</strong> 24–48 hours across Lahore &amp; Islamabad/Rawalpindi; 2–4 business days across major cities via courier.
                </li>
                <li>
                  <strong className="text-[#0F354D]">Payment Concierge:</strong> Need help confirming a bank transfer? Call{' '}
                  <a href={contact.telHref} className="text-[#0F354D] font-semibold underline tabular-nums">
                    {contact.phone}
                  </a>
                  , message us on{' '}
                  <a
                    href={contact.whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#478A33] font-semibold underline"
                  >
                    WhatsApp
                  </a>
                  , or email{' '}
                  <a href={contact.emailHref} className="text-[#0F354D] font-semibold underline">
                    {contact.email}
                  </a>
                  .
                </li>
              </ul>
            </>
          ) : (
            <>
              <p className="text-[#15222E] font-medium">
                Every jar, pouch, and gift chest leaves our Lahore packing room freshly sealed:
              </p>
              <ul className="space-y-2.5 text-xs sm:text-sm list-disc pl-5">
                <li>
                  <strong className="text-[#0F354D]">7-Day Replacement Window:</strong> If a shipment arrives damaged, unsealed, or short of your freshness expectations, contact our helpline within 7 days of delivery with photos of the outer seal.
                </li>
                <li>
                  <strong className="text-[#0F354D]">Airtight Protection:</strong> Nitrogen-flushed food-grade jars, matte pouches, and moisture absorbers preserve delicate natural nut oils without chemical preservatives.
                </li>
                <li>
                  <strong className="text-[#0F354D]">Direct Resolution:</strong> Reach our care team at{' '}
                  <a href={contact.telHref} className="text-[#0F354D] font-semibold underline tabular-nums">
                    {contact.phone}
                  </a>
                  ,{' '}
                  <a
                    href={contact.whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#478A33] font-semibold underline"
                  >
                    WhatsApp ({contact.whatsapp})
                  </a>
                  , or{' '}
                  <a href={contact.emailHref} className="text-[#0F354D] font-semibold underline">
                    {contact.email}
                  </a>{' '}
                  with your order number.
                </li>
              </ul>
            </>
          )}

          <div className="pt-3 border-t border-[#E3DBCD] flex items-center justify-between text-xs text-[#526372]">
            <span className="inline-flex items-center space-x-1.5">
              <ShieldCheck className="w-4 h-4 text-[#478A33]" />
              <span>Eirvan Foods Quality Standard</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
