import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useNavigate } from 'react-router-dom';
import {
  Phone,
  Mail,
  MapPin,
  MessageCircle,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { PolicyModal, PolicyTopic } from './ui/PolicyModal';
import { getStoreContactInfo } from '../utils/storeSettings';

export const Footer: React.FC = () => {
  const { settings } = useStore();
  const navigate = useNavigate();
  const [activePolicy, setActivePolicy] = useState<PolicyTopic>(null);

  const navigateTo = (path: string) => {
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const contact = getStoreContactInfo(settings);

  return (
    <>
      <footer className="bg-[#0F354D] text-[#FAF7F1] border-t border-[#0A2536] mt-20 w-full max-w-full overflow-x-hidden">
        {/* Main Footer Columns */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-18">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-12">
            {/* Brand Column */}
            <div className="lg:col-span-2 space-y-5">
              <div className="flex items-center space-x-3.5">
                <div className="w-16 h-12 rounded-xl bg-white p-1.5 shadow-md flex items-center justify-center shrink-0 border border-white/20">
                  <img
                    src="/assets/aistudio/Eirvan_Foods_Natural_Goodness_Logo_8d5cce5b.png"
                    alt="Eirvan Foods - Natural Goodness • Better Tomorrow"
                    width="72"
                    height="48"
                    decoding="async"
                    loading="lazy"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <div className="flex items-baseline space-x-1.5">
                    <span className="font-brand-title text-2xl font-bold tracking-wide text-white">
                      EIRVAN
                    </span>
                    <span className="text-sm font-sans font-extrabold text-[#EEF3F6] tracking-wider uppercase">
                      FOODS
                    </span>
                    <span className="text-xs text-[#78C860] font-mono">®</span>
                  </div>
                  <span className="block text-[10px] font-sans font-semibold text-[#78C860] tracking-[0.2em] uppercase">
                    Natural Goodness • Better Tomorrow
                  </span>
                </div>
              </div>

              <p className="text-sm text-[#EEF3F6]/85 leading-relaxed pr-4 font-light">
                {settings.tagline}. Curating pure mountain harvests and sun-cured botanicals—from hand-cracked Kashmiri Mamra almonds and snow-white Gilgit walnuts to cold-stone dry fruit nutrition powders and sacred Madinah Ajwa dates.
              </p>

              <div className="space-y-2.5 pt-1 text-xs text-[#EEF3F6]/90">
                <div className="flex items-start space-x-2.5">
                  <MapPin className="w-4 h-4 text-[#78C860] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{contact.address}</span>
                </div>
                <div className="flex items-center space-x-2.5">
                  <Phone className="w-4 h-4 text-[#78C860] shrink-0" aria-hidden="true" />
                  <span>
                    Helpline:{' '}
                    <a
                      href={contact.telHref}
                      className="hover:text-white hover:underline transition-colors font-medium tabular-nums"
                    >
                      {contact.phone}
                    </a>
                    {' · '}WhatsApp:{' '}
                    <a
                      href={contact.whatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-[#78C860] hover:underline transition-colors font-medium tabular-nums"
                    >
                      {contact.whatsapp}
                    </a>
                  </span>
                </div>
                <div className="flex items-center space-x-2.5">
                  <Mail className="w-4 h-4 text-[#78C860] shrink-0" aria-hidden="true" />
                  <a
                    href={contact.emailHref}
                    className="hover:text-white hover:underline transition-colors"
                  >
                    {contact.email}
                  </a>
                </div>
              </div>
            </div>

            {/* Pantry Collections */}
            <div>
              <h2 className="font-serif text-lg font-semibold tracking-wide text-[#D9AA62] mb-4">
                Pantry Collections
              </h2>
              <ul className="space-y-2.5 text-xs text-[#EEF3F6] tracking-wide">
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/shop/mixed')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Mixed Trail Medleys
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/shop/nuts')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Mamra Almonds &amp; Cashews
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/shop/powders')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Stone-Ground Nut Powders
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/shop/dates-raisins')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Ajwa Dates &amp; Golden Raisins
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/select-ingredients')}
                    className="hover:text-white transition-colors cursor-pointer text-[#78C860] font-semibold text-left flex items-center space-x-1"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#D9AA62]" aria-hidden="true" />
                    <span>Custom Shahi Mix</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/gift-builder')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Gift Studio Hampers
                  </button>
                </li>
              </ul>
            </div>

            {/* Care & Guidance */}
            <div>
              <h2 className="font-serif text-lg font-semibold tracking-wide text-[#D9AA62] mb-4">
                Care &amp; Guidance
              </h2>
              <ul className="space-y-2.5 text-xs text-[#EEF3F6] tracking-wide">
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/track')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Track Courier Order
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/wholesale')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Corporate &amp; Wholesale
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/blog')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    The Pantry Journal
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActivePolicy('cod')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Cash on Delivery Protocol
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActivePolicy('freshness')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Freshness &amp; Return Guarantee
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('/admin')}
                    className="text-xs text-[#EEF3F6]/80 hover:text-white transition-colors cursor-pointer text-left pt-1"
                  >
                    Staff Portal
                  </button>
                </li>
              </ul>
            </div>

            {/* Direct Harvest Concierge & Channels */}
            <div>
              <h2 className="font-serif text-lg font-semibold tracking-wide text-[#D9AA62] mb-4">
                Harvest Dispatch Desk
              </h2>
              <div className="bg-[#0A2536] p-4 rounded-xl border border-white/15 space-y-3">
                <p className="text-xs text-[#EEF3F6]/85 leading-relaxed">
                  Request seasonal arrival alerts for fresh Gilgit walnuts, Zhob Chilgoza, and Ramadan dates directly from our Lahore concierge desk.
                </p>
                <a
                  href={contact.buildWhatsAppHref('Salam! Please notify me on seasonal harvest dispatches at Eirvan Foods.')}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-3 bg-[#366C26] hover:bg-[#2B571E] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center justify-center space-x-2 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Join Concierge Alerts</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 text-[11px] text-[#EEF3F6]/80 space-y-1">
                <p className="font-semibold text-[#D9AA62] tracking-wider uppercase text-[10px]">
                  Payment Channels Accepted
                </p>
                <p className="text-xs">Cash on Delivery (COD) · Direct Bank Transfer</p>
                <p className="text-[10px] text-[#EEF3F6]/80">
                  {settings.bankDetails.bankName} · Title: {settings.bankDetails.accountTitle}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-7 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-xs text-[#EEF3F6]/80 space-y-3 sm:space-y-0">
            <p className="font-light">
              © {new Date().getFullYear()} Eirvan Foods. All rights reserved.
            </p>
            <div className="flex items-center space-x-4 text-[11px]">
              <span>Currency: PKR (Pakistani Rupees)</span>
              <span>·</span>
              <span className="text-[#78C860] font-medium">Artisanal Sourcing Across Pakistan</span>
            </div>
          </div>
        </div>
      </footer>

      <PolicyModal
        topic={activePolicy}
        settings={settings}
        onClose={() => setActivePolicy(null)}
      />
    </>
  );
};
