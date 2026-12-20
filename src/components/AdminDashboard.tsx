import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { Product } from '../types';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { AdminTabId, ConfirmRequest } from './admin/adminTypes';
import { AdminAuthGate } from './admin/AdminAuthGate';
import { AdminLayout } from './admin/AdminLayout';
import { AdminAnalyticsTab } from './admin/AdminAnalyticsTab';
import { AdminProductsTab } from './admin/AdminProductsTab';
import { AdminProductModal } from './admin/AdminProductModal';
import { AdminCatalogTaxonomyTab } from './admin/AdminCatalogTaxonomyTab';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminCustomersTab } from './admin/AdminCustomersTab';
import { AdminWholesaleTab } from './admin/AdminWholesaleTab';
import { AdminInventoryTab } from './admin/AdminInventoryTab';
import { AdminCouponsTab } from './admin/AdminCouponsTab';
import { AdminReviewsTab } from './admin/AdminReviewsTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';
import { AdminDiagnosticsTab } from './admin/AdminDiagnosticsTab';

export const AdminDashboard: React.FC = () => {
  const {
    products,
    categoriesList,
    shahiMixBoxes,
    shahiMixIngredients,
    orders,
    coupons,
    reviews,
    settings,
    privateSettings,
    settingsMigrationStatus,
    updateSettings,
    updatePrivateSettings,
    migrateLegacySettings,
    updateProduct,
    addNewProduct,
    deleteProduct,
    updateOrderStatus,
    addCoupon,
    toggleCoupon,
    deleteCoupon,
    addCategory,
    updateCategory,
    deleteCategory,
    addShahiMixBox,
    updateShahiMixBox,
    deleteShahiMixBox,
    addShahiMixIngredient,
    updateShahiMixIngredient,
    deleteShahiMixIngredient,
    wholesaleInquiries,
    updateWholesaleStatus,
    deleteWholesaleInquiry,
    moderateReview,
    deleteReview,
    backfillCatalogToFirestore,
    ordersPagination,
    couponsPagination,
    reviewsPagination,
    wholesalePagination,
    loadMoreOrders,
    loadMoreCoupons,
    loadMoreReviews,
    loadMoreWholesale,
    refreshAdminData,
    currentUser,
    isAuthReady,
    isAdminUser,
    adminAuthDiagnostic,
    retryAdminVerification,
    signInWithGoogle,
    signOutUser,
    isFirebaseSyncing,
  } = useStore();

  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AdminTabId>('analytics');
  const [orderSearch, setOrderSearch] = useState('');
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);

  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const counts = useMemo(() => {
    const activeOrders = orders.filter(
      (o) =>
        o.orderStatus !== 'Delivered' &&
        o.orderStatus !== 'Returned' &&
        o.orderStatus !== 'Cancelled'
    ).length;
    const completedOrders = orders.filter(
      (o) => o.orderStatus === 'Delivered' || o.orderStatus === 'Cancelled'
    ).length;
    const returns = orders.filter((o) => o.orderStatus === 'Returned').length;
    const customers = new Set(orders.map((o) => o.customerPhone)).size;
    const lowStock = products.flatMap((p) =>
      p.variants.filter((v) => v.stock < 10)
    ).length;

    return {
      products: products.length,
      categories: categoriesList.length,
      activeOrders,
      completedOrders,
      returns,
      customers,
      wholesale: wholesaleInquiries.length,
      lowStock,
      coupons: coupons.length,
      reviews: reviews.length,
      shahiIngredients: shahiMixIngredients.length,
    };
  }, [
    orders,
    products,
    categoriesList.length,
    wholesaleInquiries.length,
    coupons.length,
    reviews.length,
    shahiMixIngredients.length,
  ]);

  if (!isAuthReady || !currentUser || !isAdminUser) {
    return (
      <AdminAuthGate
        isAuthReady={isAuthReady}
        currentUser={currentUser}
        adminAuthStatus={adminAuthDiagnostic.status}
        adminAuthMessage={adminAuthDiagnostic.message}
        retryAdminVerification={retryAdminVerification}
        signInWithGoogle={signInWithGoogle}
        signOutUser={signOutUser}
        onNavigateStorefront={() => navigate('/')}
      />
    );
  }

  const handleConfirmAction = async () => {
    if (!confirmRequest) return;
    setConfirmBusy(true);
    try {
      await confirmRequest.action();
      setConfirmRequest(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <AdminLayout
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      userEmail={currentUser.email}
      isFirebaseSyncing={isFirebaseSyncing}
      counts={counts}
      onPreviewStorefront={() => navigate('/')}
      onSignOut={() => void signOutUser()}
    >
      {catalogError && (
        <div
          role="alert"
          className="mb-4 p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-4 text-xs text-rose-800"
        >
          <span>{catalogError}</span>
          <button
            type="button"
            onClick={() => setCatalogError(null)}
            className="px-2.5 py-1 bg-white border border-rose-200 rounded-lg text-[11px] font-bold hover:bg-rose-100 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'analytics' && (
        <AdminAnalyticsTab orders={orders} products={products} reviews={reviews} />
      )}

      {activeTab === 'products' && (
        <AdminProductsTab
          products={products}
          onManageCategories={() => setActiveTab('categories')}
          onCreateProduct={(blank) => {
            setCatalogError(null);
            setEditingProduct(blank);
            setIsNewProduct(true);
          }}
          onEditProduct={(prod) => {
            setCatalogError(null);
            setEditingProduct(prod);
            setIsNewProduct(false);
          }}
          onDeleteProduct={deleteProduct}
          onRequestConfirm={setConfirmRequest}
          onError={setCatalogError}
        />
      )}

      {(activeTab === 'categories' || activeTab === 'shahi-mix') && (
        <AdminCatalogTaxonomyTab
          mode={activeTab}
          categoriesList={categoriesList}
          products={products}
          shahiMixBoxes={shahiMixBoxes}
          shahiMixIngredients={shahiMixIngredients}
          addCategory={addCategory}
          updateCategory={updateCategory}
          deleteCategory={deleteCategory}
          addShahiMixBox={addShahiMixBox}
          updateShahiMixBox={updateShahiMixBox}
          deleteShahiMixBox={deleteShahiMixBox}
          addShahiMixIngredient={addShahiMixIngredient}
          updateShahiMixIngredient={updateShahiMixIngredient}
          deleteShahiMixIngredient={deleteShahiMixIngredient}
          onRequestConfirm={setConfirmRequest}
        />
      )}

      {(activeTab === 'orders' || activeTab === 'completed-orders' || activeTab === 'returns') && (
        <AdminOrdersTab
          mode={activeTab}
          orders={orders}
          orderSearch={orderSearch}
          setOrderSearch={setOrderSearch}
          ordersPagination={ordersPagination}
          onRefresh={refreshAdminData}
          onLoadMore={loadMoreOrders}
          onUpdateStatus={updateOrderStatus}
        />
      )}

      {activeTab === 'customers' && (
        <AdminCustomersTab
          orders={orders}
          onViewCustomerOrders={(phone) => {
            setOrderSearch(phone);
            setActiveTab('orders');
          }}
        />
      )}

      {activeTab === 'wholesale' && (
        <AdminWholesaleTab
          inquiries={wholesaleInquiries}
          pagination={wholesalePagination}
          onUpdateStatus={updateWholesaleStatus}
          onDeleteInquiry={deleteWholesaleInquiry}
          onLoadMore={loadMoreWholesale}
          onRequestConfirm={setConfirmRequest}
        />
      )}

      {activeTab === 'inventory' && (
        <AdminInventoryTab
          products={products}
          onQuickRestock={async (p, variantId) => {
            setCatalogError(null);
            try {
              const updatedVariants = p.variants.map((vr) =>
                vr.id === variantId ? { ...vr, stock: vr.stock + 10 } : vr
              );
              await updateProduct({
                ...p,
                variants: updatedVariants,
                inStock: updatedVariants.some((vr) => vr.stock > 0),
              });
            } catch (err) {
              setCatalogError(err instanceof Error ? err.message : 'Unable to update stock.');
            }
          }}
        />
      )}

      {activeTab === 'coupons' && (
        <AdminCouponsTab
          coupons={coupons}
          pagination={couponsPagination}
          onAddCoupon={addCoupon}
          onToggleCoupon={toggleCoupon}
          onDeleteCoupon={deleteCoupon}
          onLoadMore={loadMoreCoupons}
          onRequestConfirm={setConfirmRequest}
        />
      )}

      {activeTab === 'reviews' && (
        <AdminReviewsTab
          reviews={reviews}
          pagination={reviewsPagination}
          onModerateReview={moderateReview}
          onDeleteReview={deleteReview}
          onLoadMore={loadMoreReviews}
          onRequestConfirm={setConfirmRequest}
        />
      )}

      {activeTab === 'settings' && (
        <AdminSettingsTab
          settings={settings}
          privateSettings={privateSettings}
          settingsMigrationStatus={settingsMigrationStatus}
          onUpdateSettings={updateSettings}
          onUpdatePrivateSettings={updatePrivateSettings}
          onMigrateLegacySettings={migrateLegacySettings}
        />
      )}

      {activeTab === 'ionos' && (
        <AdminDiagnosticsTab onBackfillCatalog={backfillCatalogToFirestore} />
      )}

      <AdminProductModal
        product={editingProduct}
        isNew={isNewProduct}
        categoriesList={categoriesList}
        onClose={() => {
          setEditingProduct(null);
          setIsNewProduct(false);
        }}
        onSave={async (productToSave, isNewItem) => {
          setCatalogError(null);
          if (isNewItem) {
            await addNewProduct(productToSave);
          } else {
            await updateProduct(productToSave);
          }
          setEditingProduct(null);
          setIsNewProduct(false);
        }}
        onError={setCatalogError}
      />

      <ConfirmDialog
        open={Boolean(confirmRequest)}
        title={confirmRequest?.title || ''}
        description={confirmRequest?.description || ''}
        confirmLabel={confirmRequest?.confirmLabel || 'Confirm'}
        tone={confirmRequest?.tone || 'danger'}
        busy={confirmBusy}
        onConfirm={() => void handleConfirmAction()}
        onCancel={() => !confirmBusy && setConfirmRequest(null)}
      />
    </AdminLayout>
  );
};
