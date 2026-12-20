import React, { useState, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { MessageCircle, X, ChevronRight, Phone, Mail } from 'lucide-react';
import { getStoreContactInfo } from '../utils/storeSettings';
import { useDialogFocus } from '../hooks/useDialogFocus';

export const WhatsAppButton: React.FC = () => {
  const { settings } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const contact = getStoreContactInfo(settings);

  useDialogFocus(isOpen, dialogRef, () => setIsOpen(false));

  const quickMessages = [
    {
      title: 'Order Status & Courier Dispatch',
      text: 'Salam! I would like to check the delivery time and status of an order at Eirvan Foods.',
    },
    {
      title: 'Bespoke Gift Boxes & Corporate Orders',
      text: 'Salam! I am looking for custom dry fruit gift collections for an upcoming wedding / corporate event at Eirvan Foods.',
    },
    {
      title: 'Kashmiri Mamra & Harvest Origin Details',
      text: 'Salam! Please share details about the oil content and freshness of your Kashmiri Mamra almonds at Eirvan Foods.',
    },
    {
      title: 'Direct Chat with Sourcing Concierge',
      text: 'Salam! I have a question about dry fruits and health powders at Eirvan Foods.',
    },
  ];

  return (
    <div className="fixed bottom-6 right-6 z-40">
      {/* Popover Menu */}
      {isOpen && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="whatsapp-concierge-title"
          className="mb-3 w-80 bg-white border border-[#E3DBCD] rounded-2xl shadow-2xl overflow-hidden"
        >
          <div className="p-4 bg-[#0F354D] text-[#FAF7F1] flex items-center justify-between border-b border-[#0A2536]">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-full bg-[#15803D] text-white flex items-center justify-center font-bold">
                <MessageCircle className="w-4 h-4 fill-current" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="whatsapp-concierge-title"
                  className="font-serif text-sm font-semibold tracking-wide text-white"
                >
                  Eirvan Concierge
                </h2>
                <p className="text-[10px] text-[#FAF7F1]/85">
                  Direct WhatsApp • Mon–Sat 9AM–10PM
                </p>
              </div>
            </div>
            <button
              type="button"
              data-autofocus="true"
              onClick={() => setIsOpen(false)}
              aria-label="Close WhatsApp concierge"
              className="text-[#FAF7F1]/80 hover:text-white p-1 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-3 space-y-1.5 max-h-60 overflow-y-auto bg-white">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#526372] px-1 mb-1">
              Select inquiry topic:
            </p>
            {quickMessages.map((item, idx) => (
              <a
                key={idx}
                href={contact.buildWhatsAppHref(item.text)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsOpen(false)}
                className="w-full text-left p-2.5 hover:bg-[#FAF7F1] rounded-xl text-xs text-[#15222E] transition-colors flex items-center justify-between group border border-transparent hover:border-[#E3DBCD]"
              >
                <span className="truncate pr-2 font-medium">{item.title}</span>
                <ChevronRight
                  className="w-3.5 h-3.5 text-[#526372] group-hover:text-[#366C26] shrink-0"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>

          <div className="p-3 bg-[#FAF7F1] border-t border-[#E3DBCD] text-center space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-[#526372] tabular-nums">
              <a
                href={contact.telHref}
                className="inline-flex items-center gap-1 text-[#0F354D] hover:underline font-semibold"
              >
                <Phone className="w-3 h-3 text-[#366C26]" aria-hidden="true" />
                <span>{contact.phone}</span>
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={contact.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#366C26] hover:underline font-semibold"
              >
                WhatsApp: {contact.whatsapp}
              </a>
            </div>
            <div>
              <a
                href={contact.emailHref}
                className="inline-flex items-center gap-1 text-[10px] text-[#0F354D] hover:underline font-medium"
              >
                <Mail className="w-3 h-3 text-[#8A6123]" aria-hidden="true" />
                <span>{contact.email}</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Main floating button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-13 h-13 rounded-full bg-[#15803D] hover:bg-[#166534] text-white flex items-center justify-center shadow-xl hover:scale-105 transition-all cursor-pointer ring-4 ring-white"
        title="WhatsApp Support"
        aria-label="WhatsApp Support"
      >
        <MessageCircle className="w-6 h-6 fill-current" aria-hidden="true" />
      </button>
    </div>
  );
};
