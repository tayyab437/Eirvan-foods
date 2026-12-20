import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { apiRequest } from '../services/apiClient';
import { LOCAL_FALLBACK_IMAGES, getCategoryFallbackImage } from '../utils/imageFallback';
import { sanitizePublicStoreSettings } from '../utils/storeSettings';
import {
  AdminAuthDiagnostic,
  createAdminVerificationCoordinator,
} from '../utils/adminAuth';
import {
  Product,
  ProductVariant,
  CartItem,
  CustomBuildSpec,
  Order,
  OrderStatus,
  StoreSettings,
  PrivateStoreSettings,
  SettingsMigrationStatus,
  SettingsMigrationReport,
  CatalogBackfillReport,
  Coupon,
  CustomerReview,
  BlogPost,
  CategoryItem,
  ShahiMixBox,
  ShahiMixIngredient,
  UnboxingReview,
  WholesaleInquiry,
  PaymentMethod,
} from '../types';
import { parseCatalogBackfillResponse } from '../utils/catalogBackfill';
import {
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
  INITIAL_PRIVATE_SETTINGS,
  INITIAL_COUPONS,
  INITIAL_REVIEWS,
  INITIAL_BLOGS,
  INITIAL_CATEGORIES,
  INITIAL_SHAHI_MIX_BOXES,
  INITIAL_SHAHI_MIX_INGREDIENTS,
  INITIAL_UNBOXING_REVIEWS,
} from '../data/mockData';

export interface PlaceOrderPayload {
  idempotencyKey: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  city: string;
  province: string;
  address: string;
  specialInstructions?: string;
  paymentMethod: PaymentMethod;
  bankReference?: string;
  couponCode?: string;
  items: {
    productId: string;
    variantId: string;
    quantity: number;
    customBuild?: CustomBuildSpec;
  }[];
}

export interface AddReviewPayload {
  productId: string;
  productName: string;
  customerName: string;
  city: string;
  rating: number;
  comment: string;
  orderNumber?: string;
  phone?: string;
}

export interface AdminPaginationState {
  nextPageToken: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  refreshing: boolean;
}

const DEFAULT_PAGINATION: AdminPaginationState = {
  nextPageToken: null,
  hasMore: false,
  loadingMore: false,
  refreshing: false,
};

const ADMIN_PAGE_LIMIT = 50;

interface StoreContextType {
  products: Product[];
  categoriesList: CategoryItem[];
  shahiMixBoxes: ShahiMixBox[];
  shahiMixIngredients: ShahiMixIngredient[];
  unboxingReviews: UnboxingReview[];
  categories: { id: string; name: string; count: number; image: string; description?: string; isSystem?: boolean }[];
  cart: CartItem[];
  cartSubtotal: number;
  shippingFee: number;
  appliedCoupon: Coupon | null;
  couponDiscount: number;
  cartTotal: number;
  freeShippingRemaining: number;
  orders: Order[];
  reviews: CustomerReview[];
  blogs: BlogPost[];
  coupons: Coupon[];
  wholesaleInquiries: WholesaleInquiry[];
  ordersPagination: AdminPaginationState;
  couponsPagination: AdminPaginationState;
  reviewsPagination: AdminPaginationState;
  wholesalePagination: AdminPaginationState;
  settings: StoreSettings;
  privateSettings: PrivateStoreSettings | null;
  settingsMigrationStatus: SettingsMigrationStatus | null;
  wishlist: string[];
  searchQuery: string;
  isCartOpen: boolean;
  isWishlistOpen: boolean;
  isAiSommelierOpen: boolean;
  isAiStudioOpen: boolean;
  isGiftWizardOpen: boolean;
  lastPlacedOrder: Order | null;
  isFirebaseSyncing: boolean;
  firebaseConnected: boolean;
  currentUser: { uid: string; email: string | null; displayName: string | null; emailVerified: boolean } | null;
  isAuthReady: boolean;
  isAdminUser: boolean;
  adminAuthDiagnostic: AdminAuthDiagnostic;
  retryAdminVerification: () => Promise<void>;

  setSearchQuery: (query: string) => void;
  setIsCartOpen: (open: boolean) => void;
  setIsWishlistOpen: (open: boolean) => void;
  setIsAiSommelierOpen: (open: boolean) => void;
  setIsAiStudioOpen: (open: boolean) => void;
  setIsGiftWizardOpen: (open: boolean) => void;

  addToCart: (
    product: Product,
    variant: ProductVariant,
    quantity?: number,
    customGiftNote?: string,
    boxStyle?: string,
    customBuild?: CustomBuildSpec
  ) => void;
  updateCartQuantity: (variantId: string, quantity: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  applyCoupon: (code: string) => Promise<{ success: boolean; message: string }>;
  removeCoupon: () => void;
  placeOrder: (orderData: PlaceOrderPayload) => Promise<Order>;
  initiateOnlinePayment: (orderData: PlaceOrderPayload) => Promise<{
    order: Order;
    checkoutUrl?: string;
    trackingToken?: string;
    alreadyPaid?: boolean;
  }>;
  refreshOrderPaymentStatus: (orderNumber: string, trackingToken: string) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus, adminNote?: string) => Promise<void>;
  submitWholesaleInquiry: (inquiryData: Omit<WholesaleInquiry, 'id' | 'createdAt' | 'status'>) => Promise<void>;
  updateWholesaleStatus: (inquiryId: string, status: WholesaleInquiry['status']) => Promise<void>;
  deleteWholesaleInquiry: (inquiryId: string) => Promise<void>;
  signInWithGoogle: (useRedirect?: boolean) => Promise<void>;
  signOutUser: () => Promise<void>;
  toggleWishlist: (productId: string) => void;
  addReview: (review: AddReviewPayload) => Promise<{ success: boolean; message: string }>;
  moderateReview: (reviewId: string, status: CustomerReview['status']) => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  updateSettings: (newSettings: Partial<StoreSettings>) => Promise<void>;
  updatePrivateSettings: (newSettings: Partial<PrivateStoreSettings>) => Promise<void>;
  migrateLegacySettings: (options: { dryRun: boolean; confirm?: boolean }) => Promise<SettingsMigrationReport>;
  updateProduct: (updated: Product) => Promise<void>;
  addNewProduct: (product: Product) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  recordProductView: (productId: string) => Promise<void>;
  addCoupon: (coupon: Coupon) => Promise<void>;
  toggleCoupon: (code: string) => Promise<void>;
  deleteCoupon: (code: string) => Promise<void>;
  addCategory: (category: { name: string; image?: string; description?: string }) => Promise<{ success: boolean; message: string }>;
  updateCategory: (category: CategoryItem) => Promise<{ success: boolean; message: string }>;
  deleteCategory: (categoryId: string) => Promise<{ success: boolean; message: string }>;
  addShahiMixBox: (box: ShahiMixBox) => Promise<void>;
  updateShahiMixBox: (box: ShahiMixBox) => Promise<void>;
  deleteShahiMixBox: (boxId: string) => Promise<void>;
  addShahiMixIngredient: (ingredient: ShahiMixIngredient) => Promise<void>;
  updateShahiMixIngredient: (ingredient: ShahiMixIngredient) => Promise<void>;
  deleteShahiMixIngredient: (ingredientId: string) => Promise<void>;
  backfillCatalogToFirestore: () => Promise<CatalogBackfillReport>;
  loadMoreOrders: () => Promise<void>;
  loadMoreCoupons: () => Promise<void>;
  loadMoreReviews: () => Promise<void>;
  loadMoreWholesale: () => Promise<void>;
  refreshAdminData: () => Promise<void>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

function isExpiredDate(expiryDate?: string): boolean {
  if (!expiryDate) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) return true;
  const exp = new Date(`${expiryDate}T23:59:59+05:00`);
  if (Number.isNaN(exp.getTime())) return true;
  return Date.now() > exp.getTime();
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [categoriesList, setCategoriesList] = useState<CategoryItem[]>(INITIAL_CATEGORIES);
  const [shahiMixBoxes, setShahiMixBoxes] = useState<ShahiMixBox[]>(INITIAL_SHAHI_MIX_BOXES);
  const [shahiMixIngredients, setShahiMixIngredients] = useState<ShahiMixIngredient[]>(INITIAL_SHAHI_MIX_INGREDIENTS);
  const [unboxingReviews] = useState<UnboxingReview[]>(INITIAL_UNBOXING_REVIEWS);

  const [orders, setOrders] = useState<Order[]>([]);
  const [wholesaleInquiries, setWholesaleInquiries] = useState<WholesaleInquiry[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [privateSettings, setPrivateSettings] = useState<PrivateStoreSettings | null>(null);
  const [settingsMigrationStatus, setSettingsMigrationStatus] = useState<SettingsMigrationStatus | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>(INITIAL_COUPONS);
  const [reviews, setReviews] = useState<CustomerReview[]>(INITIAL_REVIEWS);
  const [blogs] = useState<BlogPost[]>(INITIAL_BLOGS);

  const [ordersPagination, setOrdersPagination] = useState<AdminPaginationState>(DEFAULT_PAGINATION);
  const [couponsPagination, setCouponsPagination] = useState<AdminPaginationState>(DEFAULT_PAGINATION);
  const [reviewsPagination, setReviewsPagination] = useState<AdminPaginationState>(DEFAULT_PAGINATION);
  const [wholesalePagination, setWholesalePagination] = useState<AdminPaginationState>(DEFAULT_PAGINATION);

  const location = useLocation();
  const AUTH_HINT_KEY = 'eirvan_auth_active';

  const hasAuthHint = useCallback((): boolean => {
    try {
      if (localStorage.getItem(AUTH_HINT_KEY) === '1') return true;
    } catch {
      // Storage unavailable
    }
    if (typeof window !== 'undefined') {
      return /[?&#](state|code|apiKey)=/.test(`${window.location.search}${window.location.hash}`);
    }
    return false;
  }, []);

  const [authRequested, setAuthRequested] = useState<boolean>(
    () => location.pathname.startsWith('/admin') || hasAuthHint()
  );
  const authInitializedRef = useRef<boolean>(false);

  const [isFirebaseSyncing, setIsFirebaseSyncing] = useState<boolean>(true);
  const [firebaseConnected, setFirebaseConnected] = useState<boolean>(true);
  const [currentUser, setCurrentUser] = useState<{
    uid: string;
    email: string | null;
    displayName: string | null;
    emailVerified: boolean;
  } | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(() => !authRequested);
  const [isAdminUser, setIsAdminUser] = useState<boolean>(false);
  const [adminAuthDiagnostic, setAdminAuthDiagnostic] = useState<AdminAuthDiagnostic>(() => ({
    status: authRequested ? 'checking' : 'unauthenticated',
    message: null,
    source: 'none',
  }));
  const latestAuthUserRef = useRef<{
    uid: string;
    email: string | null;
    displayName: string | null;
    emailVerified: boolean;
  } | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('zds_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('zds_wishlist');
      return saved ? JSON.parse(saved) : ['prod-3', 'prod-9'];
    } catch {
      return ['prod-3', 'prod-9'];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState<boolean>(false);
  const [isAiSommelierOpen, setIsAiSommelierOpen] = useState<boolean>(false);
  const [isAiStudioOpen, setIsAiStudioOpen] = useState<boolean>(false);
  const [isGiftWizardOpen, setIsGiftWizardOpen] = useState<boolean>(false);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);

  const verificationCoordinatorRef = useRef<ReturnType<typeof createAdminVerificationCoordinator> | null>(null);
  if (!verificationCoordinatorRef.current) {
    verificationCoordinatorRef.current = createAdminVerificationCoordinator({
      fetchBackendSession: () =>
        apiRequest<{
          authenticated?: boolean;
          isAdmin?: boolean;
          authStatus?: string;
        }>('/api/auth/session', {
          optionalAuth: true,
        }),
      fetchFirestoreAdminDoc: async (uid) => {
        const { getFirestoreDb } = await import('../firebase/config');
        const { doc, getDoc } = await import('firebase/firestore');
        const db = await getFirestoreDb();
        const adminSnap = await getDoc(doc(db, 'admins', uid));
        return {
          exists: adminSnap.exists(),
          data: adminSnap.exists()
            ? (adminSnap.data() as { active?: unknown; role?: unknown })
            : null,
        };
      },
      onStateChange: (patch) => {
        if ('currentUser' in patch && patch.currentUser !== undefined) {
          latestAuthUserRef.current = patch.currentUser;
          setCurrentUser(patch.currentUser);
        }
        if ('isAdminUser' in patch && patch.isAdminUser !== undefined) {
          setIsAdminUser(patch.isAdminUser);
        }
        if ('adminAuthDiagnostic' in patch && patch.adminAuthDiagnostic !== undefined) {
          setAdminAuthDiagnostic(patch.adminAuthDiagnostic);
        }
        if ('isAuthReady' in patch && patch.isAuthReady !== undefined) {
          setIsAuthReady(patch.isAuthReady);
        }
      },
      onFirestoreError: (classifiedStatus) => {
        console.warn('Administrator verification rejected:', classifiedStatus);
      },
    });
  }

  const verifyAdminSessionForUser = useCallback(
    async (
      user: {
        uid: string;
        email: string | null;
        displayName: string | null;
        emailVerified: boolean;
      } | null
    ) => {
      await verificationCoordinatorRef.current?.verifyUser(user);
    },
    []
  );

  const retryAdminVerification = useCallback(async () => {
    setAuthRequested(true);
    await verificationCoordinatorRef.current?.retry();
  }, []);

  // 1a. Latch auth activation when admin, AI Studio, or auth-hint route is active
  // (never tears down existing Firebase Auth listeners when navigating back to storefront routes)
  useEffect(() => {
    if (!authRequested && (location.pathname.startsWith('/admin') || isAiStudioOpen || hasAuthHint())) {
      setAuthRequested(true);
    }
  }, [authRequested, hasAuthHint, isAiStudioOpen, location.pathname]);

  // 1b. Single-lifecycle Firebase Auth & server-side admin session verification
  useEffect(() => {
    if (!authRequested) {
      return;
    }

    const coordinator = verificationCoordinatorRef.current;
    coordinator?.resetForMount();

    let unsubAuth = () => {};
    let mounted = true;
    if (!authInitializedRef.current) {
      setIsAuthReady(false);
      setAdminAuthDiagnostic({ status: 'checking', message: null, source: 'none' });
    }

    const initAuth = async () => {
      try {
        authInitializedRef.current = true;
        const { getFirebaseAuth } = await import('../firebase/config');
        const { onAuthStateChanged, getRedirectResult } = await import('firebase/auth');
        const auth = await getFirebaseAuth();

        let redirectErrorMessage: string | null = null;
        try {
          await getRedirectResult(auth);
        } catch (redirectErr: unknown) {
          redirectErrorMessage =
            redirectErr instanceof Error
              ? redirectErr.message
              : 'Google redirect sign-in could not be completed. Please try signing in again.';
          console.warn('Google redirect sign-in error:', redirectErr);
        }

        if (!mounted) return;
        if (redirectErrorMessage) {
          coordinator?.setRedirectError(redirectErrorMessage);
        }

        const unsub = onAuthStateChanged(auth, async (user) => {
          if (!mounted) return;
          if (!user) {
            try {
              localStorage.removeItem(AUTH_HINT_KEY);
            } catch {
              // Storage unavailable
            }
            await verifyAdminSessionForUser(null);
            return;
          }

          try {
            localStorage.setItem(AUTH_HINT_KEY, '1');
          } catch {
            // Storage unavailable
          }

          const mappedUser = {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            emailVerified: user.emailVerified,
          };
          await verifyAdminSessionForUser(mappedUser);
        });

        if (!mounted) {
          unsub();
          return;
        }
        unsubAuth = unsub;
      } catch (err) {
        console.error('Failed to initialize Firebase Auth:', err);
        if (mounted) {
          setIsAdminUser(false);
          setAdminAuthDiagnostic({ status: 'backend_error', message: null, source: 'none' });
          setIsAuthReady(true);
        }
      }
    };

    initAuth();
    return () => {
      mounted = false;
      coordinator?.dispose();
      unsubAuth();
    };
  }, [authRequested, verifyAdminSessionForUser]);

  // 2. Public Read-Only Storefront Sync (No orders, no coupon list, no unauth seeding)
  useEffect(() => {
    let unsubPublic = () => {};
    let mounted = true;

    const initFirestorePublicSync = async () => {
      try {
        setIsFirebaseSyncing(true);
        const { db_initPublicSync } = await import('../services/firestoreService');

        let receivedPublicSettingsSnapshot = false;
        const stopSync = await db_initPublicSync(
          (prods) => setProducts(prods),
          (revs) => setReviews(revs),
          (setts) => {
            receivedPublicSettingsSnapshot = true;
            setSettings(sanitizePublicStoreSettings(setts as unknown as Record<string, unknown>, INITIAL_SETTINGS));
          },
          (cats) => setCategoriesList(cats),
          (boxes) => setShahiMixBoxes(boxes),
          (ings) => setShahiMixIngredients(ings),
          (error, path) => {
            console.warn(`[Firestore Public Sync] Listener warning on "${path}":`, error);
          }
        );

        // Non-destructive pre-migration compatibility fallback via strictly filtered PHP GET /api/settings
        apiRequest<{ settings?: Partial<StoreSettings> | null }>('/api/settings')
          .then((res) => {
            if (!mounted || receivedPublicSettingsSnapshot || !res?.settings) return;
            setSettings((prev) =>
              sanitizePublicStoreSettings(res.settings as unknown as Record<string, unknown>, prev)
            );
          })
          .catch(() => {
            // Optional fallback only when PHP API is mounted
          });

        if (!mounted) {
          stopSync();
          return;
        }
        unsubPublic = stopSync;
        setFirebaseConnected(true);
        setIsFirebaseSyncing(false);
      } catch (err) {
        console.error('Failed to initialize public Firestore sync:', err);
        setFirebaseConnected(false);
        setIsFirebaseSyncing(false);
      }
    };

    initFirestorePublicSync();
    return () => {
      mounted = false;
      unsubPublic();
    };
  }, []);

  // 3. Admin-Only Protected Paginated API Sync (Orders, Coupons, All Reviews, Wholesale Inquiries, Private Settings)
  const fetchInitialAdminCollections = async (isMountedCheck: () => boolean = () => true) => {
    setOrdersPagination((prev) => ({ ...prev, refreshing: true }));
    setCouponsPagination((prev) => ({ ...prev, refreshing: true }));
    setReviewsPagination((prev) => ({ ...prev, refreshing: true }));
    setWholesalePagination((prev) => ({ ...prev, refreshing: true }));

    try {
      const [ordRes, coupRes, revRes, whlRes, privSettRes] = await Promise.allSettled([
        apiRequest<{ orders: Order[]; nextPageToken?: string | null; hasMore?: boolean }>(
          `/api/orders?limit=${ADMIN_PAGE_LIMIT}`,
          { requireAuth: true }
        ),
        apiRequest<{ coupons: Coupon[]; nextPageToken?: string | null; hasMore?: boolean }>(
          `/api/coupons?limit=${ADMIN_PAGE_LIMIT}`,
          { requireAuth: true }
        ),
        apiRequest<{ reviews: CustomerReview[]; nextPageToken?: string | null; hasMore?: boolean }>(
          `/api/reviews?limit=${ADMIN_PAGE_LIMIT}`,
          { requireAuth: true }
        ),
        apiRequest<{ inquiries: WholesaleInquiry[]; nextPageToken?: string | null; hasMore?: boolean }>(
          `/api/wholesale?limit=${ADMIN_PAGE_LIMIT}`,
          { requireAuth: true }
        ),
        apiRequest<{
          privateSettings?: PrivateStoreSettings;
          migrationStatus?: SettingsMigrationStatus;
        }>('/api/settings/private', { requireAuth: true }),
      ]);

      if (!isMountedCheck()) return;

      if (privSettRes.status === 'fulfilled' && privSettRes.value) {
        if (privSettRes.value.privateSettings) {
          setPrivateSettings({
            ...INITIAL_PRIVATE_SETTINGS,
            ...privSettRes.value.privateSettings,
          });
        }
        if (privSettRes.value.migrationStatus) {
          setSettingsMigrationStatus(privSettRes.value.migrationStatus);
        }
      }

      if (ordRes.status === 'fulfilled' && Array.isArray(ordRes.value.orders)) {
        setOrders(ordRes.value.orders);
        setOrdersPagination({
          nextPageToken: ordRes.value.nextPageToken ?? null,
          hasMore: Boolean(ordRes.value.hasMore),
          loadingMore: false,
          refreshing: false,
        });
      } else {
        setOrdersPagination((prev) => ({ ...prev, refreshing: false }));
      }

      if (coupRes.status === 'fulfilled' && Array.isArray(coupRes.value.coupons)) {
        setCoupons(coupRes.value.coupons);
        setCouponsPagination({
          nextPageToken: coupRes.value.nextPageToken ?? null,
          hasMore: Boolean(coupRes.value.hasMore),
          loadingMore: false,
          refreshing: false,
        });
      } else {
        setCouponsPagination((prev) => ({ ...prev, refreshing: false }));
      }

      if (revRes.status === 'fulfilled' && Array.isArray(revRes.value.reviews)) {
        setReviews(revRes.value.reviews);
        setReviewsPagination({
          nextPageToken: revRes.value.nextPageToken ?? null,
          hasMore: Boolean(revRes.value.hasMore),
          loadingMore: false,
          refreshing: false,
        });
      } else {
        setReviewsPagination((prev) => ({ ...prev, refreshing: false }));
      }

      if (whlRes.status === 'fulfilled' && Array.isArray(whlRes.value.inquiries)) {
        setWholesaleInquiries(whlRes.value.inquiries);
        setWholesalePagination({
          nextPageToken: whlRes.value.nextPageToken ?? null,
          hasMore: Boolean(whlRes.value.hasMore),
          loadingMore: false,
          refreshing: false,
        });
      } else {
        setWholesalePagination((prev) => ({ ...prev, refreshing: false }));
      }
    } catch (err) {
      console.warn('Admin API hydration warning:', err);
      if (isMountedCheck()) {
        setOrdersPagination((prev) => ({ ...prev, refreshing: false }));
        setCouponsPagination((prev) => ({ ...prev, refreshing: false }));
        setReviewsPagination((prev) => ({ ...prev, refreshing: false }));
        setWholesalePagination((prev) => ({ ...prev, refreshing: false }));
      }
    }
  };

  useEffect(() => {
    if (!isAuthReady || !isAdminUser) {
      setOrders([]);
      setWholesaleInquiries([]);
      setCoupons([]);
      setPrivateSettings(null);
      setSettingsMigrationStatus(null);
      setOrdersPagination(DEFAULT_PAGINATION);
      setCouponsPagination(DEFAULT_PAGINATION);
      setReviewsPagination(DEFAULT_PAGINATION);
      setWholesalePagination(DEFAULT_PAGINATION);
      return;
    }

    let mounted = true;
    fetchInitialAdminCollections(() => mounted);
    return () => {
      mounted = false;
    };
  }, [isAuthReady, isAdminUser]);

  const refreshAdminData = async () => {
    if (!isAdminUser) return;
    await fetchInitialAdminCollections();
  };

  const loadMoreOrders = async () => {
    if (!isAdminUser || !ordersPagination.hasMore || !ordersPagination.nextPageToken || ordersPagination.loadingMore) {
      return;
    }
    setOrdersPagination((prev) => ({ ...prev, loadingMore: true }));
    try {
      const res = await apiRequest<{ orders: Order[]; nextPageToken?: string | null; hasMore?: boolean }>(
        `/api/orders?limit=${ADMIN_PAGE_LIMIT}&pageToken=${encodeURIComponent(ordersPagination.nextPageToken)}`,
        { requireAuth: true }
      );
      if (Array.isArray(res.orders)) {
        setOrders((prev) => {
          const seen = new Set(prev.map((o) => o.id));
          return [...prev, ...res.orders.filter((o) => !seen.has(o.id))];
        });
      }
      setOrdersPagination({
        nextPageToken: res.nextPageToken ?? null,
        hasMore: Boolean(res.hasMore),
        loadingMore: false,
        refreshing: false,
      });
    } catch {
      setOrdersPagination((prev) => ({ ...prev, loadingMore: false }));
    }
  };

  const loadMoreCoupons = async () => {
    if (!isAdminUser || !couponsPagination.hasMore || !couponsPagination.nextPageToken || couponsPagination.loadingMore) {
      return;
    }
    setCouponsPagination((prev) => ({ ...prev, loadingMore: true }));
    try {
      const res = await apiRequest<{ coupons: Coupon[]; nextPageToken?: string | null; hasMore?: boolean }>(
        `/api/coupons?limit=${ADMIN_PAGE_LIMIT}&pageToken=${encodeURIComponent(couponsPagination.nextPageToken)}`,
        { requireAuth: true }
      );
      if (Array.isArray(res.coupons)) {
        setCoupons((prev) => {
          const seen = new Set(prev.map((c) => c.code));
          return [...prev, ...res.coupons.filter((c) => !seen.has(c.code))];
        });
      }
      setCouponsPagination({
        nextPageToken: res.nextPageToken ?? null,
        hasMore: Boolean(res.hasMore),
        loadingMore: false,
        refreshing: false,
      });
    } catch {
      setCouponsPagination((prev) => ({ ...prev, loadingMore: false }));
    }
  };

  const loadMoreReviews = async () => {
    if (!isAdminUser || !reviewsPagination.hasMore || !reviewsPagination.nextPageToken || reviewsPagination.loadingMore) {
      return;
    }
    setReviewsPagination((prev) => ({ ...prev, loadingMore: true }));
    try {
      const res = await apiRequest<{ reviews: CustomerReview[]; nextPageToken?: string | null; hasMore?: boolean }>(
        `/api/reviews?limit=${ADMIN_PAGE_LIMIT}&pageToken=${encodeURIComponent(reviewsPagination.nextPageToken)}`,
        { requireAuth: true }
      );
      if (Array.isArray(res.reviews)) {
        setReviews((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          return [...prev, ...res.reviews.filter((r) => !seen.has(r.id))];
        });
      }
      setReviewsPagination({
        nextPageToken: res.nextPageToken ?? null,
        hasMore: Boolean(res.hasMore),
        loadingMore: false,
        refreshing: false,
      });
    } catch {
      setReviewsPagination((prev) => ({ ...prev, loadingMore: false }));
    }
  };

  const loadMoreWholesale = async () => {
    if (!isAdminUser || !wholesalePagination.hasMore || !wholesalePagination.nextPageToken || wholesalePagination.loadingMore) {
      return;
    }
    setWholesalePagination((prev) => ({ ...prev, loadingMore: true }));
    try {
      const res = await apiRequest<{ inquiries: WholesaleInquiry[]; nextPageToken?: string | null; hasMore?: boolean }>(
        `/api/wholesale?limit=${ADMIN_PAGE_LIMIT}&pageToken=${encodeURIComponent(wholesalePagination.nextPageToken)}`,
        { requireAuth: true }
      );
      if (Array.isArray(res.inquiries)) {
        setWholesaleInquiries((prev) => {
          const seen = new Set(prev.map((w) => w.id));
          return [...prev, ...res.inquiries.filter((w) => !seen.has(w.id))];
        });
      }
      setWholesalePagination({
        nextPageToken: res.nextPageToken ?? null,
        hasMore: Boolean(res.hasMore),
        loadingMore: false,
        refreshing: false,
      });
    } catch {
      setWholesalePagination((prev) => ({ ...prev, loadingMore: false }));
    }
  };

  // Persist cart and wishlist locally
  useEffect(() => {
    try {
      localStorage.setItem('zds_cart', JSON.stringify(cart));
    } catch {
      // Storage unavailable
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('zds_wishlist', JSON.stringify(wishlist));
    } catch {
      // Storage unavailable
    }
  }, [wishlist]);

  const categories = [
    {
      id: 'all',
      name: 'All Products',
      count: products.length,
      image: LOCAL_FALLBACK_IMAGES.mixed,
      isSystem: true,
    },
    ...categoriesList.map((cat) => ({
      id: cat.id,
      name: cat.name,
      count: products.filter((p) => p.category === cat.id).length,
      image: cat.image || getCategoryFallbackImage(cat.id),
      description: cat.description,
      isSystem: cat.isSystem,
    })),
  ];

  // Derived cart preview totals (server remains authoritative on order submission)
  const cartSubtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const shippingFee =
    cartSubtotal === 0 || cartSubtotal >= settings.freeShippingThreshold
      ? 0
      : settings.standardShippingRate;
  const freeShippingRemaining = Math.max(0, settings.freeShippingThreshold - cartSubtotal);

  let couponDiscount = 0;
  if (appliedCoupon && appliedCoupon.isActive && !isExpiredDate(appliedCoupon.expiryDate) && cartSubtotal >= appliedCoupon.minOrderAmount) {
    if (appliedCoupon.discountType === 'percentage') {
      couponDiscount = Math.round((cartSubtotal * appliedCoupon.discountValue) / 100);
    } else {
      couponDiscount = Math.min(cartSubtotal, appliedCoupon.discountValue);
    }
  }
  const cartTotal = Math.max(0, cartSubtotal + shippingFee - couponDiscount);

  const addToCart = (
    product: Product,
    variant: ProductVariant,
    quantity = 1,
    customGiftNote?: string,
    boxStyle?: string,
    customBuild?: CustomBuildSpec
  ) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.variantId === variant.id);
      const effectivePrice = variant.salePrice || variant.price;

      if (existingIndex > -1 && !customBuild) {
        const updated = [...prev];
        const newQty = Math.min(variant.stock, updated[existingIndex].quantity + quantity);
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: newQty,
          customGiftNote: customGiftNote || updated[existingIndex].customGiftNote,
          boxStyle: boxStyle || updated[existingIndex].boxStyle,
        };
        return updated;
      }

      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          imageUrl: product.imageUrl,
          variantId: variant.id,
          weight: variant.weight,
          price: effectivePrice,
          quantity: Math.min(variant.stock, quantity),
          sku: variant.sku,
          maxStock: variant.stock,
          customGiftNote,
          boxStyle,
          ...(customBuild ? { customBuild } : {}),
        },
      ];
    });
    setIsCartOpen(true);
  };

  const updateCartQuantity = (variantId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(variantId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.variantId === variantId ? { ...item, quantity: Math.min(item.maxStock, quantity) } : item
      )
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((item) => item.variantId !== variantId));
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  const applyCoupon = async (code: string): Promise<{ success: boolean; message: string }> => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      return { success: false, message: 'Please enter a promo code.' };
    }

    try {
      const res = await apiRequest<{
        success: boolean;
        message: string;
        coupon?: Coupon;
      }>('/api/coupons/validate', {
        method: 'POST',
        body: { code: trimmed, subtotal: cartSubtotal },
      });

      if (res.success && res.coupon) {
        setAppliedCoupon(res.coupon);
        return { success: true, message: res.message };
      }
      return { success: false, message: res.message || 'Invalid or expired coupon code.' };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Unable to validate coupon code.',
      };
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  // Authoritative Server-Side Order Creation — NEVER swallows errors or clears cart on failure!
  const placeOrder = async (orderData: PlaceOrderPayload): Promise<Order> => {
    const response = await apiRequest<{
      success: boolean;
      order: Order;
      trackingToken?: string;
    }>('/api/orders', {
      method: 'POST',
      body: orderData,
    });

    if (!response?.order?.id) {
      throw new Error('Server did not return a confirmed order record.');
    }

    const confirmedOrder: Order = {
      ...response.order,
      ...(response.trackingToken ? { trackingToken: response.trackingToken } : {}),
    };

    try {
      sessionStorage.setItem('eirvan_last_order', JSON.stringify(confirmedOrder));
    } catch {
      // sessionStorage restricted
    }

    setLastPlacedOrder(confirmedOrder);
    clearCart();
    return confirmedOrder;
  };

  // Initiates a server-side Pending order + Safepay checkout session; never clears cart before verified Paid webhook/reporter check.
  const initiateOnlinePayment = async (
    orderData: PlaceOrderPayload
  ): Promise<{
    order: Order;
    checkoutUrl?: string;
    trackingToken?: string;
    alreadyPaid?: boolean;
  }> => {
    const response = await apiRequest<{
      success: boolean;
      order: Order;
      checkoutUrl?: string;
      trackingToken?: string;
      alreadyPaid?: boolean;
    }>('/api/payments/initiate', {
      method: 'POST',
      body: {
        ...orderData,
        paymentMethod: 'Safepay',
      },
    });

    if (!response?.order?.id) {
      throw new Error('Server did not return a payment order record.');
    }

    const initializedOrder: Order = {
      ...response.order,
      ...(response.trackingToken ? { trackingToken: response.trackingToken } : {}),
    };

    try {
      sessionStorage.setItem('eirvan_last_order', JSON.stringify(initializedOrder));
    } catch {
      // sessionStorage restricted
    }

    setLastPlacedOrder(initializedOrder);
    if (response.alreadyPaid || initializedOrder.paymentStatus === 'Paid') {
      clearCart();
    }

    return {
      order: initializedOrder,
      checkoutUrl: response.checkoutUrl,
      trackingToken: response.trackingToken,
      alreadyPaid: Boolean(response.alreadyPaid),
    };
  };

  const refreshOrderPaymentStatus = async (
    orderNumber: string,
    trackingToken: string
  ): Promise<Order> => {
    const params = new URLSearchParams({
      orderNumber: orderNumber.trim().toUpperCase(),
      trackingToken: trackingToken.trim(),
    });
    const res = await apiRequest<{ success: boolean; order: Order }>(
      `/api/payments/status?${params.toString()}`,
      { method: 'GET' }
    );
    if (!res?.order?.id) {
      throw new Error('Unable to verify online payment status.');
    }
    const enrichedOrder: Order = {
      ...res.order,
      trackingToken,
    };
    try {
      sessionStorage.setItem('eirvan_last_order', JSON.stringify(enrichedOrder));
    } catch {
      // sessionStorage restricted
    }
    setLastPlacedOrder(enrichedOrder);
    return enrichedOrder;
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus, adminNote?: string) => {
    const res = await apiRequest<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      requireAuth: true,
      body: { orderStatus: status, adminNote },
    });

    if (res?.order) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    }
  };

  const submitWholesaleInquiry = async (
    inquiryData: Omit<WholesaleInquiry, 'id' | 'createdAt' | 'status'>
  ) => {
    await apiRequest('/api/wholesale', {
      method: 'POST',
      body: inquiryData,
    });
  };

  const updateWholesaleStatus = async (inquiryId: string, status: WholesaleInquiry['status']) => {
    await apiRequest(`/api/wholesale/${encodeURIComponent(inquiryId)}`, {
      method: 'PATCH',
      requireAuth: true,
      body: { status },
    });
    setWholesaleInquiries((prev) =>
      prev.map((w) => (w.id === inquiryId ? { ...w, status } : w))
    );
  };

  const deleteWholesaleInquiry = async (inquiryId: string) => {
    await apiRequest(`/api/wholesale/${encodeURIComponent(inquiryId)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
    setWholesaleInquiries((prev) => prev.filter((w) => w.id !== inquiryId));
  };

  const signInWithGoogle = async (useRedirect = false) => {
    try {
      localStorage.setItem(AUTH_HINT_KEY, '1');
    } catch {
      // Storage unavailable
    }
    setAuthRequested(true);
    const { getFirebaseAuth } = await import('../firebase/config');
    const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import('firebase/auth');
    const auth = await getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    if (useRedirect) {
      await signInWithRedirect(auth, provider);
      return;
    }
    try {
      await signInWithPopup(auth, provider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, provider);
        return;
      }
      throw err;
    }
  };

  const signOutUser = async () => {
    try {
      localStorage.removeItem(AUTH_HINT_KEY);
    } catch {
      // Storage unavailable
    }
    const { getFirebaseAuth } = await import('../firebase/config');
    const { signOut } = await import('firebase/auth');
    const auth = await getFirebaseAuth();
    await signOut(auth);
  };

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const addReview = async (review: AddReviewPayload) => {
    const res = await apiRequest<{ success: boolean; message: string; review?: CustomerReview }>('/api/reviews', {
      method: 'POST',
      body: review,
    });
    return {
      success: true,
      message: res.message || 'Review submitted for moderation.',
    };
  };

  const moderateReview = async (reviewId: string, status: CustomerReview['status']) => {
    await apiRequest(`/api/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'PATCH',
      requireAuth: true,
      body: { status },
    });
    setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, status } : r)));
  };

  const deleteReview = async (reviewId: string) => {
    await apiRequest(`/api/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
  };

  const updateSettings = async (newSettings: Partial<StoreSettings>) => {
    const res = await apiRequest<{ settings: StoreSettings }>('/api/settings', {
      method: 'PUT',
      requireAuth: true,
      body: newSettings,
    });
    if (res?.settings) {
      setSettings((prev) =>
        sanitizePublicStoreSettings(res.settings as unknown as Record<string, unknown>, prev)
      );
    }
  };

  const updatePrivateSettings = async (newSettings: Partial<PrivateStoreSettings>) => {
    const res = await apiRequest<{ privateSettings: PrivateStoreSettings }>('/api/settings/private', {
      method: 'PUT',
      requireAuth: true,
      body: newSettings,
    });
    if (res?.privateSettings) {
      setPrivateSettings({
        ...INITIAL_PRIVATE_SETTINGS,
        ...res.privateSettings,
      });
    }
  };

  const migrateLegacySettings = async (options: { dryRun: boolean; confirm?: boolean }) => {
    const res = await apiRequest<SettingsMigrationReport>('/api/settings/migrate', {
      method: 'POST',
      requireAuth: true,
      body: options,
    });
    if (!options.dryRun) {
      await fetchInitialAdminCollections();
    }
    return res;
  };

  const updateProduct = async (updated: Product) => {
    const res = await apiRequest<{ product?: Product }>(`/api/products/${encodeURIComponent(updated.id)}`, {
      method: 'PUT',
      requireAuth: true,
      body: updated,
    });
    const saved = res?.product || updated;
    setProducts((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
  };

  const addNewProduct = async (product: Product) => {
    const res = await apiRequest<{ product?: Product }>('/api/products', {
      method: 'POST',
      requireAuth: true,
      body: product,
    });
    const saved = res?.product || product;
    setProducts((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
  };

  const deleteProduct = async (productId: string) => {
    await apiRequest(`/api/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
    setProducts((prev) => prev.filter((p) => p.id !== productId));
  };

  const recordProductView = async (productId: string) => {
    try {
      const viewedKey = `viewed_prod_${productId}`;
      if (sessionStorage.getItem(viewedKey)) {
        return;
      }
      sessionStorage.setItem(viewedKey, 'true');
    } catch {
      // sessionStorage restricted
    }

    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, viewCount: (p.viewCount || 0) + 1 } : p))
    );

    try {
      await fetch(`/api/products/${encodeURIComponent(productId)}/view`, {
        method: 'POST',
        keepalive: true,
      });
    } catch {
      // Non-blocking analytics failure
    }
  };

  const addCoupon = async (coupon: Coupon) => {
    const formatted: Coupon = {
      ...coupon,
      code: coupon.code.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, ''),
    };
    const res = await apiRequest<{ coupon: Coupon }>('/api/coupons', {
      method: 'POST',
      requireAuth: true,
      body: formatted,
    });
    const saved = res?.coupon || formatted;
    setCoupons((prev) => [saved, ...prev.filter((c) => c.code !== saved.code)]);
  };

  const toggleCoupon = async (code: string) => {
    const res = await apiRequest<{ isActive: boolean }>(`/api/coupons/${encodeURIComponent(code)}/toggle`, {
      method: 'PATCH',
      requireAuth: true,
    });
    setCoupons((prev) =>
      prev.map((c) => (c.code === code ? { ...c, isActive: Boolean(res?.isActive) } : c))
    );
  };

  const deleteCoupon = async (code: string) => {
    await apiRequest(`/api/coupons/${encodeURIComponent(code)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
    setCoupons((prev) => prev.filter((c) => c.code !== code));
  };

  const addCategory = async (newCat: { name: string; image?: string; description?: string }) => {
    const trimmedName = newCat.name.trim();
    if (!trimmedName) {
      return { success: false, message: 'Category name cannot be empty.' };
    }
    const catId = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!catId) {
      return { success: false, message: 'Invalid category name.' };
    }
    if (categoriesList.some((c) => c.id === catId || c.name.toLowerCase() === trimmedName.toLowerCase())) {
      return { success: false, message: `Category "${trimmedName}" already exists.` };
    }

    const itemToSave: CategoryItem = {
      id: catId,
      name: trimmedName,
      image: newCat.image || getCategoryFallbackImage(catId),
      description: newCat.description || 'Artisanal organic pantry category',
      isSystem: false,
    };

    try {
      await apiRequest('/api/categories', {
        method: 'POST',
        requireAuth: true,
        body: itemToSave,
      });
      setCategoriesList((prev) => [...prev, itemToSave]);
      return { success: true, message: `Category "${trimmedName}" created successfully!` };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Failed to create category.',
      };
    }
  };

  const updateCategory = async (cat: CategoryItem) => {
    const trimmedName = cat.name.trim();
    if (!trimmedName || !cat.id.trim()) {
      return { success: false, message: 'Valid category ID and name are required.' };
    }
    const itemToSave: CategoryItem = {
      ...cat,
      name: trimmedName,
      image: cat.image?.trim() || getCategoryFallbackImage(cat.id),
      description: cat.description?.trim() || 'Natural organic pantry category',
    };
    try {
      const res = await apiRequest<{ category?: CategoryItem }>('/api/categories', {
        method: 'POST',
        requireAuth: true,
        body: itemToSave,
      });
      const saved = res?.category || itemToSave;
      setCategoriesList((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
      return { success: true, message: `Category "${saved.name}" updated successfully.` };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Failed to update category.',
      };
    }
  };

  const deleteCategory = async (categoryId: string) => {
    const found = categoriesList.find((c) => c.id === categoryId);
    if (!found) {
      return { success: false, message: 'Category not found.' };
    }
    try {
      await apiRequest(`/api/categories/${encodeURIComponent(categoryId)}`, {
        method: 'DELETE',
        requireAuth: true,
      });
      setCategoriesList((prev) => prev.filter((c) => c.id !== categoryId));
      return { success: true, message: `Category "${found.name}" removed successfully!` };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Failed to remove category.',
      };
    }
  };

  const addShahiMixBox = async (box: ShahiMixBox) => {
    const res = await apiRequest<{ box?: ShahiMixBox }>('/api/shahi-mix/boxes', {
      method: 'POST',
      requireAuth: true,
      body: box,
    });
    const saved = res?.box || box;
    setShahiMixBoxes((prev) => [saved, ...prev.filter((b) => b.id !== saved.id)]);
  };

  const updateShahiMixBox = async (box: ShahiMixBox) => {
    const res = await apiRequest<{ box?: ShahiMixBox }>('/api/shahi-mix/boxes', {
      method: 'POST',
      requireAuth: true,
      body: box,
    });
    const saved = res?.box || box;
    setShahiMixBoxes((prev) => prev.map((b) => (b.id === saved.id ? saved : b)));
  };

  const deleteShahiMixBox = async (boxId: string) => {
    await apiRequest(`/api/shahi-mix/boxes/${encodeURIComponent(boxId)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
    setShahiMixBoxes((prev) => prev.filter((b) => b.id !== boxId));
  };

  const addShahiMixIngredient = async (ingredient: ShahiMixIngredient) => {
    const res = await apiRequest<{ ingredient?: ShahiMixIngredient }>('/api/shahi-mix/ingredients', {
      method: 'POST',
      requireAuth: true,
      body: ingredient,
    });
    const saved = res?.ingredient || ingredient;
    setShahiMixIngredients((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
  };

  const updateShahiMixIngredient = async (ingredient: ShahiMixIngredient) => {
    const res = await apiRequest<{ ingredient?: ShahiMixIngredient }>('/api/shahi-mix/ingredients', {
      method: 'POST',
      requireAuth: true,
      body: ingredient,
    });
    const saved = res?.ingredient || ingredient;
    setShahiMixIngredients((prev) => prev.map((i) => (i.id === saved.id ? saved : i)));
  };

  const deleteShahiMixIngredient = async (ingredientId: string) => {
    await apiRequest(`/api/shahi-mix/ingredients/${encodeURIComponent(ingredientId)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
    setShahiMixIngredients((prev) => prev.filter((i) => i.id !== ingredientId));
  };

  const backfillCatalogToFirestore = async (): Promise<CatalogBackfillReport> => {
    try {
      const res = await apiRequest<unknown>('/api/settings/backfill', {
        method: 'POST',
        requireAuth: true,
        body: {
          categories: INITIAL_CATEGORIES,
          shahiBoxes: INITIAL_SHAHI_MIX_BOXES,
          shahiIngredients: INITIAL_SHAHI_MIX_INGREDIENTS,
          products: INITIAL_PRODUCTS,
        },
      });
      return parseCatalogBackfillResponse(res, 200);
    } catch (err) {
      const apiErr = err as { status?: number; data?: unknown; message?: string };
      if (apiErr?.data !== undefined) {
        try {
          return parseCatalogBackfillResponse(apiErr.data, apiErr.status ?? 500);
        } catch {
          // Malformed error payload: fall through and rethrow explicit failure
        }
      }
      throw new Error(apiErr?.message || 'Catalog backfill request failed.');
    }
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        categoriesList,
        shahiMixBoxes,
        shahiMixIngredients,
        unboxingReviews,
        categories,
        cart,
        cartSubtotal,
        shippingFee,
        appliedCoupon,
        couponDiscount,
        cartTotal,
        freeShippingRemaining,
        orders,
        reviews,
        blogs,
        coupons,
        wholesaleInquiries,
        ordersPagination,
        couponsPagination,
        reviewsPagination,
        wholesalePagination,
        settings,
        privateSettings,
        settingsMigrationStatus,
        wishlist,
        searchQuery,
        isCartOpen,
        isWishlistOpen,
        isAiSommelierOpen,
        isAiStudioOpen,
        isGiftWizardOpen,
        lastPlacedOrder,
        isFirebaseSyncing,
        firebaseConnected,
        currentUser,
        isAuthReady,
        isAdminUser,
        adminAuthDiagnostic,
        retryAdminVerification,
        setSearchQuery,
        setIsCartOpen,
        setIsWishlistOpen,
        setIsAiSommelierOpen,
        setIsAiStudioOpen,
        setIsGiftWizardOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        applyCoupon,
        removeCoupon,
        placeOrder,
        initiateOnlinePayment,
        refreshOrderPaymentStatus,
        updateOrderStatus,
        submitWholesaleInquiry,
        updateWholesaleStatus,
        deleteWholesaleInquiry,
        signInWithGoogle,
        signOutUser,
        toggleWishlist,
        addReview,
        moderateReview,
        deleteReview,
        updateSettings,
        updatePrivateSettings,
        migrateLegacySettings,
        updateProduct,
        addNewProduct,
        deleteProduct,
        recordProductView,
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
        backfillCatalogToFirestore,
        loadMoreOrders,
        loadMoreCoupons,
        loadMoreReviews,
        loadMoreWholesale,
        refreshAdminData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
