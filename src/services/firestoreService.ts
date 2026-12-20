import {
  doc,
  collection,
  getDocs,
  query,
  where,
  onSnapshot,
} from 'firebase/firestore';
import { getFirestoreDb } from '../firebase/config';
import {
  Product,
  StoreSettings,
  CustomerReview,
  CategoryItem,
  ShahiMixBox,
  ShahiMixIngredient,
} from '../types';
import { formatContactPhone, normalizeContactEmail } from '../utils/storeSettings';
import { sortByInitialOrder } from '../utils/catalogOrder';
import {
  INITIAL_PRODUCTS,
  INITIAL_CATEGORIES,
  INITIAL_SHAHI_MIX_BOXES,
  INITIAL_SHAHI_MIX_INGREDIENTS,
} from '../data/mockData';

/**
 * Public read-only storefront Firestore synchronization.
 * Sensitive collections (orders, coupons, wholesale_inquiries, unapproved reviews)
 * are NEVER downloaded to unauthenticated storefront visitors, and admin collections
 * are fetched exclusively through paginated PHP /api/* endpoints.
 */
function withDocId<T>(docSnap: { id: string; data: () => Record<string, any> }): T {
  const data = docSnap.data();
  const embeddedId = typeof data?.id === 'string' ? data.id.trim() : '';
  return {
    ...data,
    id: embeddedId.length > 0 ? embeddedId : docSnap.id,
  } as T;
}

export interface CatalogSnapshotDoc {
  id: string;
  data: () => Record<string, any>;
}

export interface CatalogSnapshotLike {
  empty?: boolean;
  size?: number;
  metadata?: {
    fromCache?: boolean;
    hasPendingWrites?: boolean;
  };
  forEach: (callback: (docSnap: CatalogSnapshotDoc) => void) => void;
}

export interface CatalogSnapshotHandlerOptions<T> {
  onData: (items: T[]) => void;
  initialOrder?: readonly T[];
}

export function createCatalogSnapshotHandler<T extends { id?: string | null }>(
  options: CatalogSnapshotHandlerOptions<T>
): (snapshot: CatalogSnapshotLike) => boolean {
  let hasServerSnapshot = false;

  return (snapshot: CatalogSnapshotLike): boolean => {
    const loaded: T[] = [];
    snapshot.forEach((docSnap) => loaded.push(withDocId<T>(docSnap)));

    const isFromCache = snapshot.metadata?.fromCache === true;
    const isEmpty = snapshot.empty ?? loaded.length === 0;

    if (!isFromCache) {
      hasServerSnapshot = true;
    }

    // Do not overwrite initial bundled/fallback catalog data when Firestore only
    // emits an unverified empty cache snapshot (e.g., cold offline load or blocked channel).
    if (isEmpty && isFromCache && !hasServerSnapshot) {
      return false;
    }

    const nextItems = options.initialOrder
      ? sortByInitialOrder(loaded, options.initialOrder)
      : loaded;
    options.onData(nextItems);
    return true;
  };
}

export interface PublicSyncCallbacks {
  onProducts: (products: Product[]) => void;
  onReviews: (reviews: CustomerReview[]) => void;
  onSettings: (settings: StoreSettings) => void;
  onCategories: (categories: CategoryItem[]) => void;
  onShahiBoxes: (boxes: ShahiMixBox[]) => void;
  onShahiIngredients: (ingredients: ShahiMixIngredient[]) => void;
  onError: (error: unknown, path: string) => void;
}

export interface PublicSyncDeps {
  db: any;
  docFn: typeof doc;
  collectionFn: typeof collection;
  queryFn: typeof query;
  whereFn: typeof where;
  onSnapshotFn: (
    target: any,
    onNext: (snapshot: any) => void,
    onErr: (error: unknown) => void
  ) => () => void;
}

export function sanitizePublicSettingsDocument(raw: Record<string, any>): StoreSettings {
  const rawBank = raw?.bankDetails && typeof raw.bankDetails === 'object' ? raw.bankDetails : undefined;
  const sanitized: Partial<StoreSettings> = {
    ...(typeof raw.storeName === 'string' ? { storeName: raw.storeName } : {}),
    ...(typeof raw.tagline === 'string' ? { tagline: raw.tagline } : {}),
    ...(typeof raw.contactPhone === 'string' && raw.contactPhone.trim()
      ? { contactPhone: formatContactPhone(raw.contactPhone) }
      : {}),
    ...(typeof raw.whatsappNumber === 'string' && raw.whatsappNumber.trim()
      ? { whatsappNumber: formatContactPhone(raw.whatsappNumber) }
      : {}),
    ...(typeof raw.contactEmail === 'string' && raw.contactEmail.trim()
      ? { contactEmail: normalizeContactEmail(raw.contactEmail) }
      : {}),
    ...(typeof raw.freeShippingThreshold === 'number' ? { freeShippingThreshold: raw.freeShippingThreshold } : {}),
    ...(typeof raw.standardShippingRate === 'number' ? { standardShippingRate: raw.standardShippingRate } : {}),
    ...(typeof raw.codEnabled === 'boolean' ? { codEnabled: raw.codEnabled } : {}),
    ...(typeof raw.onlinePaymentEnabled === 'boolean'
      ? { onlinePaymentEnabled: raw.onlinePaymentEnabled }
      : {}),
    ...(typeof raw.announcementBarMessage === 'string' ? { announcementBarMessage: raw.announcementBarMessage } : {}),
    ...(typeof raw.announcementActive === 'boolean' ? { announcementActive: raw.announcementActive } : {}),
    ...(rawBank
      ? {
          bankDetails: {
            bankName: String(rawBank.bankName ?? ''),
            accountTitle: String(rawBank.accountTitle ?? ''),
            accountNumber: String(rawBank.accountNumber ?? ''),
            iban: String(rawBank.iban ?? ''),
          },
        }
      : {}),
  };
  return sanitized as StoreSettings;
}

export function attachPublicCatalogListeners(
  deps: PublicSyncDeps,
  callbacks: PublicSyncCallbacks
): () => void {
  const { db, docFn, collectionFn, queryFn, whereFn, onSnapshotFn } = deps;

  const handleProductsSnapshot = createCatalogSnapshotHandler<Product>({
    onData: callbacks.onProducts,
    initialOrder: INITIAL_PRODUCTS,
  });
  const unsubProducts = onSnapshotFn(
    collectionFn(db, 'products'),
    handleProductsSnapshot,
    (error) => callbacks.onError(error, 'products')
  );

  // Only fetch approved reviews publicly
  const approvedReviewsQuery = queryFn(
    collectionFn(db, 'reviews'),
    whereFn('status', '==', 'approved')
  );
  const handleReviewsSnapshot = createCatalogSnapshotHandler<CustomerReview>({
    onData: callbacks.onReviews,
  });
  const unsubReviews = onSnapshotFn(
    approvedReviewsQuery,
    handleReviewsSnapshot,
    (error) => callbacks.onError(error, 'reviews')
  );

  const unsubSettings = onSnapshotFn(
    docFn(db, 'public_settings', 'main'),
    (docSnap: { exists: () => boolean; data: () => Record<string, any> }) => {
      if (docSnap.exists()) {
        const raw = docSnap.data() as Record<string, any>;
        callbacks.onSettings(sanitizePublicSettingsDocument(raw));
      }
    },
    (error) => callbacks.onError(error, 'public_settings/main')
  );

  const handleCategoriesSnapshot = createCatalogSnapshotHandler<CategoryItem>({
    onData: callbacks.onCategories,
    initialOrder: INITIAL_CATEGORIES,
  });
  const unsubCategories = onSnapshotFn(
    collectionFn(db, 'categories'),
    handleCategoriesSnapshot,
    (error) => callbacks.onError(error, 'categories')
  );

  const handleBoxesSnapshot = createCatalogSnapshotHandler<ShahiMixBox>({
    onData: callbacks.onShahiBoxes,
    initialOrder: INITIAL_SHAHI_MIX_BOXES,
  });
  const unsubBoxes = onSnapshotFn(
    collectionFn(db, 'shahi_boxes'),
    handleBoxesSnapshot,
    (error) => callbacks.onError(error, 'shahi_boxes')
  );

  const handleIngredientsSnapshot = createCatalogSnapshotHandler<ShahiMixIngredient>({
    onData: callbacks.onShahiIngredients,
    initialOrder: INITIAL_SHAHI_MIX_INGREDIENTS,
  });
  const unsubIngredients = onSnapshotFn(
    collectionFn(db, 'shahi_ingredients'),
    handleIngredientsSnapshot,
    (error) => callbacks.onError(error, 'shahi_ingredients')
  );

  return () => {
    unsubProducts();
    unsubReviews();
    unsubSettings();
    unsubCategories();
    unsubBoxes();
    unsubIngredients();
  };
}

export const db_initPublicSync = async (
  onProducts: (products: Product[]) => void,
  onReviews: (reviews: CustomerReview[]) => void,
  onSettings: (settings: StoreSettings) => void,
  onCategories: (categories: CategoryItem[]) => void,
  onShahiBoxes: (boxes: ShahiMixBox[]) => void,
  onShahiIngredients: (ingredients: ShahiMixIngredient[]) => void,
  onError: (error: unknown, path: string) => void
) => {
  const db = await getFirestoreDb();

  return attachPublicCatalogListeners(
    {
      db,
      docFn: doc,
      collectionFn: collection,
      queryFn: query,
      whereFn: where,
      onSnapshotFn: onSnapshot,
    },
    {
      onProducts,
      onReviews,
      onSettings,
      onCategories,
      onShahiBoxes,
      onShahiIngredients,
      onError,
    }
  );
};

export { doc, collection, onSnapshot, getDocs, query, where };
