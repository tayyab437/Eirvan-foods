export interface ShahiMixPortion {
  id: string;
  weight: string; // e.g. "100g", "250g", "500g", "1kg"
  weightGrams: number;
  price: number; // PKR
}

export interface ShahiMixIngredient {
  id: string;
  name: string;
  urduName?: string;
  image: string;
  inStock: boolean;
  inventoryPolicy?: 'tracked' | 'unlimited';
  stockGrams?: number;
  portions: ShahiMixPortion[];
  nutritionFacts?: {
    calories: number; // per 100g
    protein: number; // per 100g
    fat: number; // per 100g
    carbs: number; // per 100g
  };
}

export interface ShahiMixBox {
  id: string;
  name: string;
  urduName?: string;
  capacity: number; // compartments count
  basePrice: number; // PKR
  image: string;
  description: string;
  inStock?: boolean;
  inventoryPolicy?: 'tracked' | 'unlimited';
  stock?: number;
}

export interface UnboxingReview {
  id: string;
  customerName: string;
  city: string;
  rating: number;
  productName: string;
  unboxingPhoto: string;
  comment: string;
  date: string;
  verifiedBuyer: boolean;
  boxStyle?: string;
}

export interface ProductVariant {
  id: string;
  weight: string; // e.g. "250g", "500g", "1kg"
  sku: string;
  price: number; // in PKR
  salePrice?: number;
  stock: number;
}

export interface CategoryItem {
  id: string;
  name: string;
  image?: string;
  description?: string;
  isSystem?: boolean;
}

export interface Product {
  id: string;
  name: string;
  urduName?: string;
  slug: string;
  category: string;
  categoryLabel: string;
  shortDescription: string;
  description: string;
  origin: string; // e.g. "Hunza, Gilgit-Baltistan", "Madinah Munawwarah", "Kashmir"
  packaging: string; // e.g. "Vacuum Sealed Luxury Tin", "Airtight Food-Grade Glass Jar"
  shelfLife: string; // e.g. "12 Months in cool dry place"
  imageUrl: string;
  galleryImages: string[];
  variants: ProductVariant[];
  featured: boolean;
  bestSeller: boolean;
  rating: number;
  reviewCount: number;
  nutritionFacts: {
    servingSize: string;
    calories: number;
    protein: string;
    healthyFats: string;
    carbs: string;
    fiber: string;
    minerals: string;
  };
  healthBenefits: string[];
  inStock: boolean;
  viewCount?: number;
}

export interface CustomBuildEntry {
  ingredientId: string;
  weightLabel?: string;
  portionId?: string;
  multiplier?: number;
}

export interface CustomBuildSpec {
  kind: 'custom-mix' | 'shahi-box';
  title?: string;
  boxId?: string;
  items: CustomBuildEntry[];
}

export interface CartItem {
  productId: string;
  productName: string;
  imageUrl: string;
  variantId: string;
  weight: string;
  price: number;
  quantity: number;
  sku: string;
  maxStock: number;
  customGiftNote?: string;
  boxStyle?: string;
  customBuild?: CustomBuildSpec;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type PaymentMethod = 'COD' | 'BankTransfer' | 'Raast' | 'Safepay';
export type PaymentStatus =
  | 'Pending'
  | 'Paid'
  | 'Failed'
  | 'Cancelled'
  | 'Expired'
  | 'Refunded'
  | 'Disputed';

export interface OrderItem {
  productId: string;
  productName: string;
  variantId?: string;
  variantWeight: string;
  sku: string;
  price: number;
  quantity: number;
  subtotal: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string; // e.g. "ZDS-2026-9812"
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  city: string;
  province: string;
  address: string;
  postalCode?: string;
  specialInstructions?: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  couponCode?: string;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  trackingNumber?: string;
  trackingToken?: string;
  courier?: string; // "TCS", "Leopard Courier", "M&P", "Trax"
  stockRestored?: boolean;
  internalNotes?: string[];
  gatewayProvider?: 'safepay';
  gatewayEnvironment?: 'sandbox' | 'production';
  gatewayTrackerToken?: string;
  gatewayTransactionRef?: string;
  paymentProcessed?: boolean;
  paidAt?: string;
  fulfillmentReviewRequired?: boolean;
  updatedAt?: string;
}

export interface Coupon {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  isActive: boolean;
  expiryDate?: string;
  usageCount: number;
  usageLimit?: number;
}

export interface CustomerReview {
  id: string;
  productId: string;
  productName: string;
  customerName: string;
  city: string;
  rating: number; // 1 to 5
  date: string;
  comment: string;
  verifiedPurchase: boolean;
  status: 'approved' | 'pending' | 'rejected';
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  author: string;
  readTime: string;
  date: string;
  imageUrl: string;
  tags: string[];
}

export interface PublicStoreSettings {
  storeName: string;
  tagline: string;
  contactPhone: string;
  whatsappNumber: string;
  contactEmail: string;
  freeShippingThreshold: number; // in PKR
  standardShippingRate: number; // in PKR
  codEnabled: boolean;
  onlinePaymentEnabled?: boolean;
  bankDetails: {
    bankName: string;
    accountTitle: string;
    accountNumber: string;
    iban: string;
  };
  announcementBarMessage: string;
  announcementActive: boolean;
}

export type StoreSettings = PublicStoreSettings;

export interface PrivateStoreSettings {
  internalNotificationEmail: string;
  internalOpsPhone: string;
  financeSettlementNotes: string;
  lowStockAlertThreshold: number;
  taxRegistrationNumber: string;
  maintenanceMode: boolean;
  migratedFromLegacyAt?: string;
  legacyPreservedFields?: Record<string, unknown>;
  updatedAt?: string;
  updatedByUid?: string;
}

export interface SettingsMigrationStatus {
  hasPublicSettings: boolean;
  hasPrivateSettings: boolean;
  hasLegacySettings: boolean;
}

export interface SettingsMigrationReport {
  success: boolean;
  dryRun: boolean;
  legacyFound: boolean;
  legacyDocumentPreserved?: boolean;
  publicTargetExisted?: boolean;
  privateTargetExisted?: boolean;
  publicKeysCopied: string[];
  publicKeysSkippedExisting: string[];
  privateKeysCopied: string[];
  privateKeysSkippedExisting: string[];
  legacyPreservedKeysCopied: string[];
  message?: string;
}

export interface BackfillRecordOutcome {
  collection: string;
  id: string;
  reason?: string;
}

export interface BackfillFailureOutcome {
  collection: string;
  id: string;
  status?: number | null;
  error: string;
}

export interface CatalogBackfillReport {
  success: boolean;
  httpStatus?: number;
  created: BackfillRecordOutcome[];
  skipped: BackfillRecordOutcome[];
  failed: BackfillFailureOutcome[];
  createdIds: string[];
  skippedIds: string[];
  failedIds: string[];
  totalAttempted: number;
  totalCreated: number;
  totalSkipped: number;
  totalFailed: number;
  errorSummary: string | null;
  createdMissingDocs?: number;
}

export interface WholesaleInquiry {
  id: string;
  createdAt: string;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  inquiryType: 'Corporate Gifting' | 'Wholesale Purchase' | 'Wedding Favors' | 'Other';
  estimatedQuantity: string;
  eventDate?: string;
  message: string;
  status: 'New' | 'Contacted' | 'Quoted' | 'Converted' | 'Closed';
}
