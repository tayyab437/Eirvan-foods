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
  ChevronDown,
  Home,
  LayoutGrid,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { PWAInstallButton } from './PWAInstallButton';
import { ResponsiveImage } from './ResponsiveImage';
import { useDialogFocus, hasOpenDialog } from '../hooks/useDialogFocus';
import { getCategoryFallbackImage } from '../utils/imageFallback';
import { getStoreContactInfo } from '../utils/storeSettings';

export function handleNavbarSearchKeyDown(
  e: Pick<KeyboardEvent, 'key' | 'preventDefault'>,
  options: {
    isOpen: boolean;
    hasModalOpen: () => boolean;
    closeSearch: () => void;
    toggleButton: HTMLElement | null;
  }
): boolean {
  if (e.key !== 'Escape' || options.hasModalOpen() || !options.isOpen) {
    return false;
  }
  e.preventDefault();
  options.closeSearch();
  if (
    options.toggleButton &&
    options.toggleButton.isConnected &&
    typeof options.toggleButton.focus === 'function'
  ) {
    options.toggleButton.focus({ preventScroll: true });
  }
  return true;
}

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
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(false);
  const searchPanelRef = useRef<HTMLDivElement>(null);
  const searchToggleRef = useRef<HTMLButtonElement>(null);
  const searchOpenRef = useRef<boolean>(searchOpen);
  searchOpenRef.current = searchOpen;
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  useDialogFocus(mobileMenuOpen, mobileDrawerRef, () => setMobileMenuOpen(false));

  const cartItemCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const wishlistCount = wishlist.length;
  const contact = getStoreContactInfo(settings);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  const handleNavClick = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      handleNavbarSearchKeyDown(e, {
        isOpen: searchOpenRef.current,
        hasModalOpen: () => hasOpenDialog(),
        closeSearch: () => setSearchOpen(false),
        toggleButton: searchToggleRef.current,
      });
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
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0F354D] focus:text-white focus:rounded-xl focus:text-xs focus:font-bold"
      >
        Skip to main content
      </a>

      {/* Slim Announcement Bar */}
      {settings.announcementActive && (
        <div className="bg-[#0F354D] text-[#FAF7F1] py-2 px-4 text-xs font-medium tracking-wide border-b border-[#0A2536]">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center space-x-2 truncate">
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#78C860] font-bold font-sans shrink-0">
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
                className="flex items-center space-x-1.5 hover:text-[#78C860] transition-colors tabular-nums"
              >
                <Phone className="w-3.5 h-3.5 text-[#78C860]" aria-hidden="true" />
                <span>{contact.phone}</span>
              </a>
              <span className="text-white/25">|</span>
              <a
                href={contact.whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-1.5 hover:text-[#78C860] transition-colors tabular-nums"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#78C860]" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
              <span className="text-white/25">|</span>
              <a
                href={contact.emailHref}
                className="hidden lg:flex items-center space-x-1.5 hover:text-[#78C860] transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#78C860]" aria-hidden="true" />
                <span>{contact.email}</span>
              </a>
              <span className="hidden lg:inline text-white/25">|</span>
              <button
                type="button"
                onClick={() => handleNavClick('/track')}
                className="hover:text-[#78C860] transition-colors cursor-pointer"
              >
                Track Consignment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Navigation Header */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 w-full">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-1.5 sm:gap-3 w-full">
          {/* Mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1.5 sm:p-2 rounded-xl text-[#0F354D] hover:bg-[#F1ECE2] transition-colors shrink-0 cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>

          {/* Zone 1: Brand Crest */}
          <button
            type="button"
            onClick={() => handleNavClick('/')}
            className="flex items-center space-x-1.5 sm:space-x-2.5 cursor-pointer group shrink-0 text-left min-w-0"
          >
            <div className="h-9 sm:h-12 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/Eirvan_Foods_Natural_Goodness_Logo_8d5cce5b.png"
                alt="Eirvan Foods - Natural Goodness • Better Tomorrow"
                width="72"
                height="48"
                decoding="async"
                className="h-9 sm:h-12 w-11 sm:w-18 object-contain group-hover:scale-102 transition-transform"
              />
            </div>
            <div className="flex items-baseline space-x-1">
              <span className="font-brand-title text-base sm:text-2xl font-bold text-[#0F354D] tracking-wide group-hover:text-[#366C26] transition-colors">
                EIRVAN
              </span>
              <span className="text-[9px] sm:text-xs font-sans font-extrabold text-[#0F354D] tracking-wider uppercase">
                FOODS
              </span>
              <span className="hidden sm:inline text-[10px] text-[#0F354D] font-mono">®</span>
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
                    ? 'text-[#0F354D] after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[2px] after:bg-[#366C26]'
                    : 'text-[#526372] hover:text-[#0F354D]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Search, Wishlist, Cart & PWA Install */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <div className="relative" ref={searchPanelRef}>
              <button
                ref={searchToggleRef}
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                className="p-1.5 sm:p-2 text-[#15222E] hover:text-[#0F354D] hover:bg-[#F1ECE2] rounded-xl transition-colors cursor-pointer"
                title="Search harvests"
                aria-label="Search harvests"
                aria-expanded={searchOpen}
                aria-controls="navbar-search-popover"
              >
                <Search className="w-5 h-5" aria-hidden="true" />
              </button>

              {searchOpen && (
                <div
                  id="navbar-search-popover"
                  className="absolute right-0 mt-3 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 bg-white rounded-2xl shadow-2xl border border-[#E3DBCD] p-3.5 z-50"
                >
                  <form onSubmit={handleSearchSubmit} className="relative">
                    <Search className="w-4 h-4 text-[#526372] absolute left-3 top-3" aria-hidden="true" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search Mamra, Walnuts, Panjiri, Dates..."
                      aria-label="Search pantry products"
                      className="w-full pl-9 pr-16 py-2 text-xs bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] text-[#15222E] focus:border-[#0F354D]"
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
                            <ResponsiveImage
                              src={item.imageUrl || getCategoryFallbackImage(item.category)}
                              fallbackSrc={getCategoryFallbackImage(item.category)}
                              alt={item.name}
                              width={40}
                              height={40}
                              sizes="40px"
                              pictureClassName="w-10 h-10 shrink-0 rounded-lg overflow-hidden border border-[#E3DBCD] block"
                              className="w-full h-full object-cover"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-[#0F354D] truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-[#8A6123] font-semibold tabular-nums">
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
              className="relative p-1.5 sm:p-2 text-[#15222E] hover:text-[#0F354D] hover:bg-[#F1ECE2] rounded-xl transition-colors cursor-pointer"
              title="Saved Wishlist"
              aria-label={`Open wishlist (${wishlistCount} saved items)`}
            >
              <Heart className="w-5 h-5" aria-hidden="true" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-[#8A6123] text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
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
              <ShoppingBag className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
              <span className="hidden sm:inline text-xs font-bold tracking-wide">Bag</span>
              <span className="min-w-[18px] h-[18px] px-1 bg-[#366C26] text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                {cartItemCount}
              </span>
            </button>

            <div className="hidden xl:block">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Single-Column Vertical Drawer (< 1024px) */}
      {mobileMenuOpen && (
        <div
          ref={mobileDrawerRef}
          id="mobile-navigation-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile and tablet navigation menu"
          data-testid="mobile-nav-drawer"
          className="lg:hidden bg-[#FAF7F1] border-b border-[#E3DBCD] px-4 pt-3 pb-6 shadow-lg max-h-[calc(100vh-4.5rem)] overflow-y-auto overflow-x-hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1.5 w-full">
            <button
              type="button"
              data-autofocus="true"
              onClick={() => handleNavClick('/')}
              className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                location.pathname === '/'
                  ? 'bg-[#0F354D] text-[#FAF7F1] border-[#0F354D]'
                  : 'bg-white text-[#0F354D] border-[#E3DBCD] hover:bg-[#F1ECE2]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Home</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0 opacity-60" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('/shop')}
              className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                location.pathname === '/shop'
                  ? 'bg-[#0F354D] text-[#FAF7F1] border-[#0F354D]'
                  : 'bg-white text-[#0F354D] border-[#E3DBCD] hover:bg-[#F1ECE2]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>All Harvests</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0 opacity-60" aria-hidden="true" />
            </button>

            {/* Collapsible Vertical Pantry Categories Accordion */}
            <div className="w-full rounded-xl border border-[#E3DBCD] bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setMobileCategoriesOpen((prev) => !prev)}
                aria-expanded={mobileCategoriesOpen}
                aria-controls="mobile-pantry-categories-list"
                data-testid="mobile-categories-accordion"
                className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left text-sm font-semibold text-[#0F354D] hover:bg-[#FAF7F1] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <LayoutGrid className="w-4 h-4 text-[#8A6123] shrink-0" aria-hidden="true" />
                  <span>Pantry Categories</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 text-[#526372] transition-transform ${
                    mobileCategoriesOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {mobileCategoriesOpen && (
                <div
                  id="mobile-pantry-categories-list"
                  className="flex flex-col border-t border-[#E3DBCD] bg-[#FAF7F1]/70 divide-y divide-[#E3DBCD]/60"
                >
                  <button
                    type="button"
                    onClick={() => handleNavClick('/shop/mixed')}
                    className="w-full min-h-[44px] px-4 pl-11 py-2.5 text-left text-sm text-[#15222E] hover:bg-[#F1ECE2] transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <span>Mixed Dry Fruits</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#526372]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('/shop/nuts')}
                    className="w-full min-h-[44px] px-4 pl-11 py-2.5 text-left text-sm text-[#15222E] hover:bg-[#F1ECE2] transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <span>Single-Origin Nuts</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#526372]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('/shop/powders')}
                    className="w-full min-h-[44px] px-4 pl-11 py-2.5 text-left text-sm text-[#15222E] hover:bg-[#F1ECE2] transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <span>Stone-Ground Powders</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#526372]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('/shop/dates-raisins')}
                    className="w-full min-h-[44px] px-4 pl-11 py-2.5 text-left text-sm text-[#15222E] hover:bg-[#F1ECE2] transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <span>Dates &amp; Raisins</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#526372]" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleNavClick('/gift-builder')}
              className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                location.pathname === '/gift-builder'
                  ? 'bg-[#0F354D] text-[#FAF7F1] border-[#0F354D]'
                  : 'bg-white text-[#0F354D] border-[#E3DBCD] hover:bg-[#F1ECE2]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Gift className="w-4 h-4 text-[#8A6123] shrink-0" aria-hidden="true" />
                <span>Gift Studio</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0 opacity-60" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('/select-ingredients')}
              className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left text-sm font-semibold rounded-xl bg-[#0F354D] text-white hover:bg-[#0A2536] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Sparkles className="w-4 h-4 text-[#D9AA62] shrink-0" aria-hidden="true" />
                <span>Custom Shahi Mix</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0 text-white" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('/wholesale')}
              className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                location.pathname === '/wholesale'
                  ? 'bg-[#0F354D] text-[#FAF7F1] border-[#0F354D]'
                  : 'bg-white text-[#15222E] border-[#E3DBCD] hover:bg-[#F1ECE2]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Building2 className="w-4 h-4 text-[#0F354D] shrink-0" aria-hidden="true" />
                <span>Wholesale</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0 opacity-60" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('/track')}
              className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                location.pathname === '/track'
                  ? 'bg-[#0F354D] text-[#FAF7F1] border-[#0F354D]'
                  : 'bg-white text-[#15222E] border-[#E3DBCD] hover:bg-[#F1ECE2]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Package className="w-4 h-4 text-[#0F354D] shrink-0" aria-hidden="true" />
                <span>Track Order</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0 opacity-60" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('/blog')}
              className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                location.pathname === '/blog'
                  ? 'bg-[#0F354D] text-[#FAF7F1] border-[#0F354D]'
                  : 'bg-white text-[#15222E] border-[#E3DBCD] hover:bg-[#F1ECE2]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <BookOpen className="w-4 h-4 text-[#0F354D] shrink-0" aria-hidden="true" />
                <span>Journal</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0 opacity-60" aria-hidden="true" />
            </button>
          </nav>

          <div className="mt-4 pt-3 border-t border-[#E3DBCD] flex flex-col gap-2 w-full">
            <p className="text-[10px] uppercase tracking-widest font-bold text-[#526372]">
              Direct Concierge &amp; Support
            </p>
            <a
              href={contact.telHref}
              className="w-full min-h-[44px] flex items-center gap-3 px-4 py-2.5 bg-white border border-[#E3DBCD] rounded-xl text-xs text-[#0F354D] font-semibold tabular-nums hover:bg-[#F1ECE2]"
            >
              <Phone className="w-4 h-4 text-[#366C26] shrink-0" aria-hidden="true" />
              <span>{contact.phone}</span>
            </a>
            <a
              href={contact.whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="w-full min-h-[44px] flex items-center gap-3 px-4 py-2.5 bg-white border border-[#E3DBCD] rounded-xl text-xs text-[#0F354D] font-semibold tabular-nums hover:bg-[#F1ECE2]"
            >
              <MessageCircle className="w-4 h-4 text-[#366C26] shrink-0" aria-hidden="true" />
              <span>WhatsApp: {contact.whatsapp}</span>
            </a>
            <a
              href={contact.emailHref}
              className="w-full min-h-[44px] flex items-center gap-3 px-4 py-2.5 bg-white border border-[#E3DBCD] rounded-xl text-xs text-[#0F354D] font-semibold truncate hover:bg-[#F1ECE2]"
            >
              <Mail className="w-4 h-4 text-[#366C26] shrink-0" aria-hidden="true" />
              <span className="truncate">{contact.email}</span>
            </a>
          </div>

          <div className="pt-3 w-full flex justify-center">
            <PWAInstallButton />
          </div>
        </div>
      )}
    </header>
  );
};
