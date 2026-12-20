import React, { useState, useRef } from 'react';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import {
  BarChart3,
  Package,
  ShoppingBag,
  Layers,
  Tag,
  MessageSquare,
  Settings,
  Server,
  ChevronRight,
  Users,
  Gift,
  RotateCcw,
  Building2,
  CheckCircle2,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { AdminTabId } from './adminTypes';

interface AdminLayoutProps {
  activeTab: AdminTabId;
  setActiveTab: (tab: AdminTabId) => void;
  userEmail: string | null;
  isFirebaseSyncing: boolean;
  counts: {
    products: number;
    categories: number;
    activeOrders: number;
    completedOrders: number;
    returns: number;
    customers: number;
    wholesale: number;
    lowStock: number;
    coupons: number;
    reviews: number;
    shahiIngredients: number;
  };
  onPreviewStorefront: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeTab,
  setActiveTab,
  userEmail,
  isFirebaseSyncing,
  counts,
  onPreviewStorefront,
  onSignOut,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  useDialogFocus(mobileMenuOpen, mobileDrawerRef, () => setMobileMenuOpen(false));

  const handleSelectTab = (tab: AdminTabId) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const navBtnClass = (tab: AdminTabId) =>
    `w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
      activeTab === tab
        ? 'bg-[#0F354D] text-[#FAF7F1] shadow-xs'
        : 'text-[#15222E]/80 hover:bg-[#F1ECE2] hover:text-[#0F354D]'
    }`;

  const badgeClass = (tab: AdminTabId) =>
    `text-[10px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
      activeTab === tab
        ? 'bg-white/20 text-white'
        : 'bg-[#FAF7F1] border border-[#E3DBCD] text-[#15222E]'
    }`;

  const sidebarContent = (
    <div className="space-y-5">
      <div className="px-3.5 py-3 bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] flex items-center space-x-3">
        <div className="w-9 h-9 rounded-lg bg-[#0F354D] text-[#D9AA62] flex items-center justify-center font-bold font-serif text-base shadow-xs shrink-0">
          E
        </div>
        <div className="min-w-0 flex-1">
          <span className="font-serif font-bold text-sm text-[#0F354D] block leading-tight truncate">
            Eirvan Control
          </span>
          <span className="text-[11px] text-[#526372] block truncate">Staff Portal</span>
        </div>
      </div>

      {/* Group 1: Core Operations */}
      <div className="space-y-1">
        <div className="px-3 text-[10px] font-bold text-[#526372] uppercase tracking-wider mb-1.5">
          Core Operations
        </div>

        <button
          type="button"
          onClick={() => handleSelectTab('analytics')}
          className={navBtnClass('analytics')}
        >
          <div className="flex items-center space-x-2.5">
            <BarChart3 className="w-4 h-4" />
            <span>Dashboard KPI</span>
          </div>
          {activeTab === 'analytics' && <ChevronRight className="w-3.5 h-3.5 opacity-80" />}
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('products')}
          className={navBtnClass('products')}
        >
          <div className="flex items-center space-x-2.5">
            <Package className="w-4 h-4" />
            <span>Products</span>
          </div>
          <span className={badgeClass('products')}>{counts.products}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('categories')}
          className={navBtnClass('categories')}
        >
          <div className="flex items-center space-x-2.5">
            <Layers className="w-4 h-4 text-[#8A6123]" aria-hidden="true" />
            <span>Categories</span>
          </div>
          <span className={badgeClass('categories')}>{counts.categories}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('orders')}
          className={navBtnClass('orders')}
        >
          <div className="flex items-center space-x-2.5">
            <ShoppingBag className="w-4 h-4" />
            <span>Active Orders</span>
          </div>
          <span className={badgeClass('orders')}>{counts.activeOrders}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('completed-orders')}
          className={navBtnClass('completed-orders')}
        >
          <div className="flex items-center space-x-2.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Completed Orders</span>
          </div>
          <span className={badgeClass('completed-orders')}>{counts.completedOrders}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('returns')}
          className={navBtnClass('returns')}
        >
          <div className="flex items-center space-x-2.5">
            <RotateCcw className="w-4 h-4" />
            <span>Returns</span>
          </div>
          <span className={badgeClass('returns')}>{counts.returns}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('customers')}
          className={navBtnClass('customers')}
        >
          <div className="flex items-center space-x-2.5">
            <Users className="w-4 h-4" />
            <span>Customers</span>
          </div>
          <span className={badgeClass('customers')}>{counts.customers}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('wholesale')}
          className={navBtnClass('wholesale')}
        >
          <div className="flex items-center space-x-2.5">
            <Building2 className="w-4 h-4" />
            <span>Wholesale Leads</span>
          </div>
          <span className={badgeClass('wholesale')}>{counts.wholesale}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('inventory')}
          className={navBtnClass('inventory')}
        >
          <div className="flex items-center space-x-2.5">
            <Layers className="w-4 h-4" />
            <span>Stock Audit</span>
          </div>
          {counts.lowStock > 0 && (
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                activeTab === 'inventory'
                  ? 'bg-amber-400 text-[#15222E]'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {counts.lowStock} Low
            </span>
          )}
        </button>
      </div>

      {/* Group 2: Management */}
      <div className="space-y-1 pt-3 border-t border-[#E3DBCD]">
        <div className="px-3 text-[10px] font-bold text-[#526372] uppercase tracking-wider mb-1.5">
          Management
        </div>

        <button
          type="button"
          onClick={() => handleSelectTab('coupons')}
          className={navBtnClass('coupons')}
        >
          <div className="flex items-center space-x-2.5">
            <Tag className="w-4 h-4" />
            <span>Coupons</span>
          </div>
          <span className={badgeClass('coupons')}>{counts.coupons}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('reviews')}
          className={navBtnClass('reviews')}
        >
          <div className="flex items-center space-x-2.5">
            <MessageSquare className="w-4 h-4" />
            <span>Reviews</span>
          </div>
          <span className={badgeClass('reviews')}>{counts.reviews}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('shahi-mix')}
          className={navBtnClass('shahi-mix')}
        >
          <div className="flex items-center space-x-2.5">
            <Gift className="w-4 h-4 text-[#8A6123]" aria-hidden="true" />
            <span>Shahi Mix Builder</span>
          </div>
          <span className={badgeClass('shahi-mix')}>{counts.shahiIngredients}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('settings')}
          className={navBtnClass('settings')}
        >
          <div className="flex items-center space-x-2.5">
            <Settings className="w-4 h-4" />
            <span>Store Settings</span>
          </div>
          {activeTab === 'settings' && <ChevronRight className="w-3.5 h-3.5 opacity-80" />}
        </button>
      </div>

      {/* Group 3: Hosting & Diagnostics */}
      <div className="space-y-1 pt-3 border-t border-[#E3DBCD]">
        <div className="px-3 text-[10px] font-bold text-[#526372] uppercase tracking-wider mb-1.5">
          Infrastructure
        </div>

        <button
          type="button"
          onClick={() => handleSelectTab('ionos')}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'ionos'
              ? 'bg-[#8A6123] text-white shadow-xs'
              : 'text-[#8A6123] hover:bg-[#F1ECE2]'
          }`}
        >
          <div className="flex items-center space-x-2.5">
            <Server className="w-4 h-4" aria-hidden="true" />
            <span>IONOS PHP Diagnostics</span>
          </div>
        </button>
      </div>

      {/* Concise Sync Indicator */}
      <div className="p-3 bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] text-[11px]">
        <div className="flex items-center justify-between text-[#15222E] font-semibold">
          <span>Catalog &amp; Orders</span>
          <span className="text-[10px] text-[#366C26] font-bold">
            {isFirebaseSyncing ? 'Syncing...' : 'Synced'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 w-full overflow-x-hidden">
      {/* Top Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-[#E3DBCD] gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
              <span className="text-[11px] bg-[#0F354D] text-[#FAF7F1] px-2.5 py-0.5 rounded-md font-bold uppercase tracking-wider">
                Staff Portal
              </span>
              {userEmail && (
                <span className="text-xs text-[#526372]">{userEmail}</span>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F354D] mt-1">
              Eirvan Store Administration
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open admin navigation drawer"
            className="lg:hidden p-2.5 rounded-xl bg-white border border-[#E3DBCD] text-[#0F354D] hover:bg-[#F1ECE2] cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPreviewStorefront}
            className="px-3.5 py-2 bg-white border border-[#E3DBCD] text-xs font-bold text-[#15222E] rounded-xl hover:bg-[#F1ECE2] cursor-pointer"
          >
            Preview Storefront
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab('ionos')}
            className="px-3.5 py-2 bg-[#8A6123] hover:bg-[#73501C] text-white text-xs font-bold rounded-xl flex items-center space-x-1.5 cursor-pointer"
          >
            <Server className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Diagnostics</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="px-3.5 py-2 bg-white border border-[#E3DBCD] text-xs font-bold text-[#15222E] rounded-xl hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 flex items-center space-x-1.5 cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Main Responsive Layout */}
      <div className="flex flex-col lg:flex-row gap-6 items-start mt-6">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden lg:block w-60 shrink-0 bg-white rounded-2xl border border-[#E3DBCD] p-4 shadow-xs lg:sticky lg:top-6">
          {sidebarContent}
        </aside>

        {/* Mobile Slide-Out Sidebar Drawer */}
        {mobileMenuOpen && (
          <div
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Admin Navigation"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
            className="fixed inset-0 z-50 lg:hidden bg-[#0A2536]/60 backdrop-blur-xs flex"
          >
            <div className="w-72 max-w-[85vw] bg-white h-full overflow-y-auto p-5 shadow-2xl border-r border-[#E3DBCD] flex flex-col">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E3DBCD]">
                <span className="font-serif text-lg font-bold text-[#0F354D]">Admin Sections</span>
                <button
                  type="button"
                  data-autofocus="true"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-[#526372] hover:bg-[#F1ECE2] cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              {sidebarContent}
            </div>
          </div>
        )}

        {/* Active Tab Workspace */}
        <div className="flex-1 w-full min-w-0">{children}</div>
      </div>
    </div>
  );
};
