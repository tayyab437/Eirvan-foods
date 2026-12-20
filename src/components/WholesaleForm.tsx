import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  Building2,
  Mail,
  Phone,
  User,
  Calendar,
  MessageSquare,
  Send,
  CheckCircle,
  MessageCircle,
} from 'lucide-react';
import { getStoreContactInfo } from '../utils/storeSettings';

const WholesaleForm: React.FC = () => {
  const { submitWholesaleInquiry, settings } = useStore();
  const contact = getStoreContactInfo(settings);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const initialFormState = {
    companyName: '',
    contactName: '',
    phone: '',
    email: '',
    inquiryType: 'Corporate Gifting' as
      | 'Corporate Gifting'
      | 'Wholesale Purchase'
      | 'Wedding Favors'
      | 'Other',
    estimatedQuantity: '',
    eventDate: '',
    message: '',
  };
  const [formData, setFormData] = useState(initialFormState);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setSubmitError(null);
    try {
      const sanitizedPayload = {
        companyName: formData.companyName.trim().slice(0, 100),
        contactName: formData.contactName.trim().slice(0, 100),
        phone: formData.phone.trim().slice(0, 30),
        email: formData.email.trim().slice(0, 100),
        inquiryType: formData.inquiryType,
        estimatedQuantity: formData.estimatedQuantity.trim().slice(0, 100),
        ...(formData.eventDate ? { eventDate: formData.eventDate.slice(0, 32) } : {}),
        message: formData.message.trim().slice(0, 2000),
      };
      await submitWholesaleInquiry(sanitizedPayload);
      setIsSubmitted(true);
      setFormData(initialFormState);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      console.error('Submission error:', error);
      setSubmitError(
        'Unable to submit inquiry right now. Please verify your details and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  if (isSubmitted) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#FAF7F1] px-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 text-center border border-[#E3DBCD]">
          <div className="w-16 h-16 bg-[#366C26]/10 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="w-9 h-9 text-[#366C26]" aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-serif font-bold text-[#0F354D] mb-3">
            Inquiry Received
          </h1>
          <p className="text-sm text-[#526372] mb-8 leading-relaxed">
            Thank you for reaching out. Our corporate sales team will review your inquiry and contact you within 24–48 hours.
          </p>
          <button
            type="button"
            onClick={() => setIsSubmitted(false)}
            className="w-full py-3.5 bg-[#0F354D] text-[#FAF7F1] rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-[#0A2536] transition-all cursor-pointer"
          >
            Send Another Inquiry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF7F1] py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          {/* Left Side: Content */}
          <div className="space-y-8">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#8A6123] block mb-2">
                B2B &amp; Bespoke Event Concierge
              </span>
              <h1 className="text-4xl sm:text-5xl font-serif font-bold text-[#0F354D] mb-5 leading-tight">
                Elevated Solutions for <span className="text-[#8A6123]">Wholesale &amp; Gifting</span>
              </h1>
              <p className="text-base text-[#526372] leading-relaxed max-w-xl">
                Curate corporate gifting, wedding favors, or bulk pantry stock with single-origin mountain dry fruits and keepsake boxes. Competitive wholesale tiers and custom branding included.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  title: 'Corporate Gifting',
                  desc: 'Executive wooden hampers tailored for Eid, AGM delegates, and milestones.',
                },
                {
                  title: 'Wholesale Orders',
                  desc: 'Export-grade harvest lots packed for gourmet grocers and hospitality.',
                },
                {
                  title: 'Wedding Favors',
                  desc: 'Satin-ribbon keepsakes and calligraphy cards prepared per guest count.',
                },
                {
                  title: 'Custom Branding',
                  desc: 'Laser-etched crests, sleeve printing, and bespoke portioning.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="p-5 bg-white rounded-2xl border border-[#E3DBCD] shadow-xs"
                >
                  <h2 className="font-serif text-lg font-bold text-[#0F354D] mb-1.5">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[#526372] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="p-7 bg-[#0F354D] rounded-2xl text-[#FAF7F1] space-y-4">
              <div>
                <h2 className="font-serif text-xl font-bold mb-1.5 flex items-center gap-2">
                  <Phone className="w-5 h-5 text-[#D9AA62]" aria-hidden="true" /> Direct Concierge Desk
                </h2>
                <p className="text-sm text-white/80">
                  Need immediate assistance with a bulk order or event timeline?
                </p>
              </div>
              <div className="space-y-2.5 text-sm">
                <a
                  href={contact.telHref}
                  className="flex items-center gap-2.5 text-xl sm:text-2xl font-bold text-[#D9AA62] hover:text-white transition-colors tabular-nums"
                >
                  <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{contact.phone}</span>
                </a>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-[#EEF3F6]">
                  <a
                    href={contact.whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#78C860] transition-colors font-semibold tabular-nums"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#78C860]" aria-hidden="true" />
                    <span>WhatsApp: {contact.whatsapp}</span>
                  </a>
                  <a
                    href={contact.emailHref}
                    className="inline-flex items-center gap-1.5 hover:text-white transition-colors font-semibold"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#D9AA62]" aria-hidden="true" />
                    <span>{contact.email}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side: Form */}
          <div className="bg-white rounded-2xl shadow-sm p-6 sm:p-8 border border-[#E3DBCD]">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="ws-company"
                    className="text-xs font-bold uppercase tracking-wider text-[#15222E] mb-1.5 flex items-center gap-1.5"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#8A6123]" aria-hidden="true" /> Company Name
                  </label>
                  <input
                    id="ws-company"
                    required
                    type="text"
                    name="companyName"
                    maxLength={100}
                    value={formData.companyName}
                    onChange={handleChange}
                    placeholder="Enter company or event name"
                    className="w-full px-3.5 py-3 text-xs rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:border-[#0F354D]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ws-contact"
                    className="text-xs font-bold uppercase tracking-wider text-[#15222E] mb-1.5 flex items-center gap-1.5"
                  >
                    <User className="w-3.5 h-3.5 text-[#8A6123]" aria-hidden="true" /> Contact Person
                  </label>
                  <input
                    id="ws-contact"
                    required
                    type="text"
                    name="contactName"
                    maxLength={100}
                    value={formData.contactName}
                    onChange={handleChange}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-3 text-xs rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:border-[#0F354D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="ws-phone"
                    className="text-xs font-bold uppercase tracking-wider text-[#15222E] mb-1.5 flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#8A6123]" aria-hidden="true" /> Phone Number
                  </label>
                  <input
                    id="ws-phone"
                    required
                    type="tel"
                    name="phone"
                    minLength={3}
                    maxLength={30}
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="e.g. 0300 1234567"
                    className="w-full px-3.5 py-3 text-xs rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:border-[#0F354D] tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ws-email"
                    className="text-xs font-bold uppercase tracking-wider text-[#15222E] mb-1.5 flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#8A6123]" aria-hidden="true" /> Email Address
                  </label>
                  <input
                    id="ws-email"
                    required
                    type="email"
                    name="email"
                    minLength={3}
                    maxLength={100}
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="your@email.com"
                    className="w-full px-3.5 py-3 text-xs rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:border-[#0F354D]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ws-type"
                  className="block text-xs font-bold uppercase tracking-wider text-[#15222E] mb-1.5"
                >
                  Inquiry Type
                </label>
                <select
                  id="ws-type"
                  name="inquiryType"
                  value={formData.inquiryType}
                  onChange={handleChange}
                  className="w-full px-3.5 py-3 text-xs rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:border-[#0F354D]"
                >
                  <option value="Corporate Gifting">Corporate Gifting</option>
                  <option value="Wholesale Purchase">Wholesale Purchase</option>
                  <option value="Wedding Favors">Wedding Favors</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="ws-quantity"
                    className="block text-xs font-bold uppercase tracking-wider text-[#15222E] mb-1.5"
                  >
                    Estimated Quantity
                  </label>
                  <input
                    id="ws-quantity"
                    required
                    type="text"
                    name="estimatedQuantity"
                    maxLength={100}
                    value={formData.estimatedQuantity}
                    onChange={handleChange}
                    placeholder="e.g. 50 boxes / 100 kg"
                    className="w-full px-3.5 py-3 text-xs rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:border-[#0F354D]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ws-date"
                    className="text-xs font-bold uppercase tracking-wider text-[#15222E] mb-1.5 flex items-center gap-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#8A6123]" aria-hidden="true" /> Preferred Date
                  </label>
                  <input
                    id="ws-date"
                    type="date"
                    name="eventDate"
                    value={formData.eventDate}
                    onChange={handleChange}
                    className="w-full px-3.5 py-3 text-xs rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:border-[#0F354D]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ws-message"
                  className="text-xs font-bold uppercase tracking-wider text-[#15222E] mb-1.5 flex items-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#8A6123]" aria-hidden="true" /> Message / Requirements
                </label>
                <textarea
                  id="ws-message"
                  name="message"
                  maxLength={2000}
                  value={formData.message}
                  onChange={handleChange}
                  rows={4}
                  placeholder="Tell us about your specific needs..."
                  className="w-full px-3.5 py-3 text-xs rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] text-[#15222E] focus:border-[#0F354D] resize-none"
                />
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
                >
                  {submitError}
                </div>
              )}

              <button
                disabled={isLoading}
                type="submit"
                className="w-full py-4 bg-[#0F354D] text-[#FAF7F1] rounded-xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#0A2536] transition-all shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Send className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
                    <span>Submit Inquiry</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WholesaleForm;
