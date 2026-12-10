import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import {
  ShoppingBag,
  Heart,
  Search,
  Menu,
  X,
  Phone,
  Package,
  Gift,
  BookOpen,
  ArrowRight,
  Sparkles,
  Building2,
  Mail,
  MessageCircle,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { PWAInstallButton } from './PWAInstallButton';
import { getCategoryFallbackImage, handleImageError } from '../utils/imageFallback';
import { getStoreContactInfo } from '../utils/storeSettings';

export const Navbar: React.FC = () => {
  const {
    cart,
    wishlist,
    products,
    settings,
    setSearchQuery,
    setIsCartOpen,
    setIsWishlistOpen,
  } = useStore();

  const navigate = useNavigate();
  const location = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchPanelRef = useRef<HTMLDivElement>(null);

  const cartItemCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const wishlistCount = wishlist.length;
  const contact = getStoreContactInfo(settings);

  const handleNavClick = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (searchPanelRef.current && !searchPanelRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const searchResults = searchInput.trim()
    ? products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(searchInput.toLowerCase()) ||
            p.shortDescription.toLowerCase().includes(searchInput.toLowerCase()) ||
            p.categoryLabel.toLowerCase().includes(searchInput.toLowerCase())
        )
        .slice(0, 5)
    : [];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    setSearchQuery(q);
    setSearchOpen(false);
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const navItems = [
    {
      label: 'Shop',
      path: '/shop',
      active: location.pathname === '/shop' || location.pathname.startsWith('/shop/'),
    },
    {
      label: 'Gift Studio',
      path: '/gift-builder',
      active: location.pathname === '/gift-builder',
    },
    {
      label: 'Custom Shahi Mix',
      path: '/select-ingredients',
      active: location.pathname === '/select-ingredients' || location.pathname === '/custom-mix',
    },
    {
      label: 'Wholesale',
      path: '/wholesale',
      active: location.pathname === '/wholesale',
    },
    {
      label: 'Journal',
      path: '/blog',
      active: location.pathname === '/blog',
    },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F1]/95 backdrop-blur-md border-b border-[#E3DBCD] transition-colors w-full max-w-full">
      {/* Slim Announcement Bar */}
      {settings.announcementActive && (
        <div className="bg-[#0F354D] text-[#FAF7F1] py-2 px-4 text-xs font-medium tracking-wide border-b border-[#0A2536]">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center space-x-2 truncate">
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#5AA343] font-bold font-sans shrink-0">
                Eirvan Dispatch
              </span>
              <span className="text-[#FAF7F1]/40">·</span>
              <span className="truncate text-[#FAF7F1]/95 font-sans">
                {settings.announcementBarMessage}
              </span>
            </div>
            <div className="hidden md:flex items-center space-x-4 text-xs text-[#EEF3F6] shrink-0">
              <a
                href={contact.telHref}
                className="flex items-center space-x-1.5 hover:text-[#5AA343] transition-colors tabular-nums"
              >
                <Phone className="w-3.5 h-3.5 text-[#5AA343]" />
                <span>{contact.phone}</span>
              </a>
              <span className="text-white/25">|</span>
              <a
                href={contact.whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-1.5 hover:text-[#5AA343] transition-colors tabular-nums"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#5AA343]" />
                <span>WhatsApp</span>
              </a>
              <span className="text-white/25">|</span>
              <a
                href={contact.emailHref}
                className="hidden lg:flex items-center space-x-1.5 hover:text-[#5AA343] transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#5AA343]" />
                <span>{contact.email}</span>
              </a>
              <span className="hidden lg:inline text-white/25">|</span>
              <button
                type="button"
                onClick={() => handleNavClick('/track')}
                className="hover:text-[#5AA343] transition-colors cursor-pointer"
              >
                Track Consignment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Navigation Header */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 w-full">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-3 w-full">
          {/* Mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl text-[#0F354D] hover:bg-[#F1ECE2] transition-colors shrink-0 cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Zone 1: Brand Crest */}
          <button
            type="button"
            onClick={() => handleNavClick('/')}
            className="flex items-center space-x-2.5 cursor-pointer group shrink-0 text-left"
          >
            <div className="h-10 sm:h-12 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/Eirvan_Foods_Natural_Goodness_Logo_8d5cce5b.png"
                alt="Eirvan Foods - Natural Goodness • Better Tomorrow"
                width="48"
                height="48"
                decoding="async"
                className="h-10 sm:h-12 w-auto object-contain group-hover:scale-102 transition-transform"
              />
            </div>
            <div className="flex items-baseline space-x-1">
              <span
                className="text-lg sm:text-2xl font-bold text-[#0F354D] tracking-wide group-hover:text-[#478A33] transition-colors"
                style={{ fontFamily: 'Cinzel, Georgia, serif' }}
              >
                EIRVAN
              </span>
              <span className="text-[10px] sm:text-xs font-sans font-extrabold text-[#0F354D] tracking-wider uppercase">
                FOODS
              </span>
              <span className="text-[10px] text-[#0F354D] font-mono">®</span>
            </div>
          </button>

          {/* Zone 2: Clean Desktop Navigation (5 focused items) */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6 xl:gap-8 text-[13px] font-semibold text-[#15222E]">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNavClick(item.path)}
                className={`py-2 transition-colors cursor-pointer whitespace-nowrap relative ${
                  item.active
                    ? 'text-[#0F354D] after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[2px] after:bg-[#478A33]'
                    : 'text-[#526372] hover:text-[#0F354D]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Search, Wishlist, Cart & PWA Install */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="relative" ref={searchPanelRef}>
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                className="p-2 text-[#15222E] hover:text-[#0F354D] hover:bg-[#F1ECE2] rounded-xl transition-colors cursor-pointer"
                title="Search harvests"
                aria-label="Search harvests"
                aria-expanded={searchOpen}
              >
                <Search className="w-5 h-5" />
              </button>

              {searchOpen && (
                <div className="absolute right-0 mt-3 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 bg-white rounded-2xl shadow-2xl border border-[#E3DBCD] p-3.5 z-50">
                  <form onSubmit={handleSearchSubmit} className="relative">
                    <Search className="w-4 h-4 text-[#526372] absolute left-3 top-3" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search Mamra, Walnuts, Panjiri, Dates..."
                      aria-label="Search pantry products"
                      className="w-full pl-9 pr-16 py-2 text-xs bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] text-[#15222E] focus:outline-hidden focus:border-[#0F354D]"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="absolute right-1.5 top-1.5 px-2.5 py-1 bg-[#0F354D] text-white text-[10px] font-bold uppercase tracking-wider rounded-lg cursor-pointer hover:bg-[#0A2536]"
                    >
                      Go
                    </button>
                  </form>

                  {searchResults.length > 0 && (
                    <div className="mt-2.5 divide-y divide-[#E3DBCD]/50 max-h-64 overflow-y-auto">
                      {searchResults.map((item) => {
                        const firstPrice = item.variants?.[0]?.salePrice || item.variants?.[0]?.price;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNavClick(`/product/${item.slug}`)}
                            className="w-full text-left flex items-center space-x-3 p-2 hover:bg-[#FAF7F1] rounded-xl cursor-pointer transition-colors"
                          >
                            <img
                              src={item.imageUrl || getCategoryFallbackImage(item.category)}
                              alt={item.name}
                              onError={(e) => handleImageError(e, getCategoryFallbackImage(item.category))}
                              className="w-10 h-10 rounded-lg object-cover border border-[#E3DBCD]"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-[#0F354D] truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-[#B5843A] font-semibold tabular-nums">
                                {firstPrice ? `From Rs. ${firstPrice.toLocaleString()}` : item.categoryLabel}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {searchInput && searchResults.length === 0 && (
                    <p className="text-xs text-[#526372] text-center py-4">
                      No harvests found matching &quot;{searchInput}&quot;
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Wishlist Drawer Trigger */}
            <button
              type="button"
              onClick={() => setIsWishlistOpen(true)}
              className="relative p-2 text-[#15222E] hover:text-[#0F354D] hover:bg-[#F1ECE2] rounded-xl transition-colors cursor-pointer"
              title="Saved Wishlist"
              aria-label={`Open wishlist (${wishlistCount} saved items)`}
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-[#B5843A] text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>

            {/* Cart Drawer Trigger */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center space-x-1.5 px-2.5 sm:px-3 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-[#FAF7F1] rounded-xl transition-colors cursor-pointer"
              title="Shopping Bag"
              aria-label={`Open shopping bag (${cartItemCount} items)`}
            >
              <ShoppingBag className="w-4 h-4 text-[#B5843A]" />
              <span className="hidden sm:inline text-xs font-bold tracking-wide">Bag</span>
              <span className="min-w-[18px] h-[18px] px-1 bg-[#478A33] text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                {cartItemCount}
              </span>
            </button>

            <div className="hidden xl:block">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#FAF7F1] border-b border-[#E3DBCD] px-4 pt-3 pb-6 space-y-3 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleNavClick('/')}
              className="text-left px-3 py-2.5 text-sm font-semibold text-[#0F354D] bg-white border border-[#E3DBCD] rounded-xl"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/shop')}
              className="text-left px-3 py-2.5 text-sm font-semibold text-[#0F354D] bg-white border border-[#E3DBCD] rounded-xl"
            >
              All Harvests
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/shop/mixed')}
              className="text-left px-3 py-2 text-sm text-[#15222E] hover:bg-[#F1ECE2] rounded-xl"
            >
              Mixed Dry Fruits
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/shop/nuts')}
              className="text-left px-3 py-2 text-sm text-[#15222E] hover:bg-[#F1ECE2] rounded-xl"
            >
              Single-Origin Nuts
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/shop/powders')}
              className="text-left px-3 py-2 text-sm text-[#15222E] hover:bg-[#F1ECE2] rounded-xl"
            >
              Stone-Ground Powders
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/shop/dates-raisins')}
              className="text-left px-3 py-2 text-sm text-[#15222E] hover:bg-[#F1ECE2] rounded-xl"
            >
              Dates &amp; Raisins
            </button>
          </div>

          <div className="pt-2 border-t border-[#E3DBCD] space-y-2">
            <button
              type="button"
              onClick={() => handleNavClick('/gift-builder')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 bg-white border border-[#E3DBCD] text-[#0F354D] font-semibold text-sm rounded-xl"
            >
              <span className="flex items-center space-x-2">
                <Gift className="w-4 h-4 text-[#B5843A]" />
                <span>Gift Studio</span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#0F354D]" />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('/select-ingredients')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 bg-[#0F354D] text-white font-semibold text-sm rounded-xl"
            >
              <span className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-[#B5843A]" />
                <span>Custom Shahi Mix</span>
              </span>
              <ArrowRight className="w-4 h-4 text-white" />
            </button>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleNavClick('/wholesale')}
                className="flex flex-col items-center justify-center p-2.5 text-xs font-medium text-[#15222E] bg-white border border-[#E3DBCD] rounded-xl"
              >
                <Building2 className="w-4 h-4 text-[#0F354D] mb-1" />
                <span>Wholesale</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('/track')}
                className="flex flex-col items-center justify-center p-2.5 text-xs font-medium text-[#15222E] bg-white border border-[#E3DBCD] rounded-xl"
              >
                <Package className="w-4 h-4 text-[#0F354D] mb-1" />
                <span>Track Order</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('/blog')}
                className="flex flex-col items-center justify-center p-2.5 text-xs font-medium text-[#15222E] bg-white border border-[#E3DBCD] rounded-xl"
              >
                <BookOpen className="w-4 h-4 text-[#0F354D] mb-1" />
                <span>Journal</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[#E3DBCD] space-y-2">
              <p className="text-[10px] uppercase tracking-widest font-bold text-[#526372]">
                Direct Concierge &amp; Support
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <a
                  href={contact.telHref}
                  className="flex items-center space-x-2 px-3 py-2 bg-white border border-[#E3DBCD] rounded-xl text-[#0F354D] font-semibold tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-[#478A33] shrink-0" />
                  <span>{contact.phone}</span>
                </a>
                <a
                  href={contact.whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center space-x-2 px-3 py-2 bg-white border border-[#E3DBCD] rounded-xl text-[#0F354D] font-semibold tabular-nums"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#478A33] shrink-0" />
                  <span>WhatsApp: {contact.whatsapp}</span>
                </a>
                <a
                  href={contact.emailHref}
                  className="flex items-center space-x-2 px-3 py-2 bg-white border border-[#E3DBCD] rounded-xl text-[#0F354D] font-semibold truncate"
                >
                  <Mail className="w-3.5 h-3.5 text-[#478A33] shrink-0" />
                  <span className="truncate">{contact.email}</span>
                </a>
              </div>
            </div>

            <div className="pt-2 flex justify-center">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
