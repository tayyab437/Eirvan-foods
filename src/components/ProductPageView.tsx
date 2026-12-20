import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { ProductVariant } from '../types';
import { ImageMagnifier } from './ImageMagnifier';
import { ResponsiveImage } from './ResponsiveImage';
import { getCategoryFallbackImage } from '../utils/imageFallback';
import {
  Star,
  ShoppingBag,
  Truck,
  ShieldCheck,
  RotateCcw,
  Plus,
  Minus,
  Check,
  Zap,
  MapPin,
  Package,
  Clock,
  Sparkles,
  Heart,
  ChevronRight,
  Phone,
  MessageCircle,
  Mail,
} from 'lucide-react';
import { getStoreContactInfo } from '../utils/storeSettings';
import { buildProductWhatsAppOrderHref } from '../utils/whatsappOrder';

export const ProductPageView: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    products,
    settings,
    addToCart,
    reviews,
    addReview,
    setIsCartOpen,
    wishlist,
    toggleWishlist,
    recordProductView,
  } = useStore();
  const contact = getStoreContactInfo(settings);

  const product = products.find((p) => p.slug === slug);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addedToast, setAddedToast] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'nutrition' | 'reviews'>('details');

  // Review submission state
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerCity, setReviewerCity] = useState('');
  const [reviewerOrderNumber, setReviewerOrderNumber] = useState('');
  const [reviewerPhone, setReviewerPhone] = useState('');
  const [reviewerRating, setReviewerRating] = useState(5);
  const [reviewerComment, setReviewerComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSubmittedMsg, setReviewSubmittedMsg] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants?.[0] || null);
      setQuantity(1);
      setActiveImageIndex(0);
      setAddedToast(false);
      recordProductView(product.id);
    }
  }, [product, recordProductView]);

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-5">
        <h1 className="font-serif text-3xl text-[#0F354D] font-semibold">Harvest Item Not Found</h1>
        <p className="text-sm text-[#526372]">
          The requested item may have been updated or moved. Browse our full single-origin catalogue.
        </p>
        <Link
          to="/shop"
          className="inline-block px-6 py-3 bg-[#0F354D] text-[#FAF7F1] text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-[#0A2536] transition-colors"
        >
          Return to Pantry Catalogue
        </Link>
      </div>
    );
  }

  const variants = product.variants && product.variants.length > 0 ? product.variants : [];
  const currentVariant = selectedVariant || variants[0] || null;
  const fallbackImg = getCategoryFallbackImage(product.category);
  const rawImages =
    product.galleryImages && product.galleryImages.length > 0
      ? product.galleryImages
      : [product.imageUrl || fallbackImg];
  const images = rawImages.filter(Boolean);

  const currentPrice = currentVariant ? currentVariant.salePrice || currentVariant.price : null;
  const originalPrice = currentVariant && currentVariant.salePrice ? currentVariant.price : null;
  const productReviews = reviews.filter(
    (r) => r.productId === product.id && (!r.status || r.status === 'approved')
  );
  const isWishlisted = wishlist.includes(product.id);
  const canPurchase = Boolean(currentVariant && currentVariant.stock > 0 && product.inStock);
  const whatsappOrderHref = buildProductWhatsAppOrderHref(contact.whatsapp, {
    productName: product.name,
    productSlug: product.slug,
    price: currentPrice,
    quantity,
    variantWeight: currentVariant?.weight || null,
    variantSku: currentVariant?.sku || null,
    inStock: canPurchase,
  });

  const handleAddToCart = () => {
    if (!currentVariant || !canPurchase) return;
    addToCart(product, currentVariant, quantity);
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 2000);
  };

  const handleBuyNow = () => {
    if (!currentVariant || !canPurchase) return;
    addToCart(product, currentVariant, quantity);
    navigate('/checkout');
    setIsCartOpen(false);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewerName.trim() || !reviewerComment.trim() || reviewSubmitting) return;
    setReviewError(null);
    setReviewSubmitting(true);

    try {
      const res = await addReview({
        productId: product.id,
        productName: product.name,
        customerName: reviewerName.trim(),
        city: reviewerCity.trim() || 'Pakistan',
        rating: reviewerRating,
        comment: reviewerComment.trim(),
        ...(reviewerOrderNumber.trim() ? { orderNumber: reviewerOrderNumber.trim() } : {}),
        ...(reviewerPhone.trim() ? { phone: reviewerPhone.trim() } : {}),
      });

      setReviewSubmittedMsg(
        res.message || 'Thank you! Your review has been submitted for moderation.'
      );
      setReviewerName('');
      setReviewerCity('');
      setReviewerOrderNumber('');
      setReviewerPhone('');
      setReviewerComment('');
      setTimeout(() => setReviewSubmittedMsg(null), 5000);
    } catch (err: unknown) {
      setReviewError(
        err instanceof Error ? err.message : 'Unable to submit review right now.'
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  const related = products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24 lg:pb-12">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-[#526372] mb-8 pb-4 border-b border-[#E3DBCD]">
        <Link to="/" className="hover:text-[#0F354D] transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#E3DBCD]" aria-hidden="true" />
        <Link to="/shop" className="hover:text-[#0F354D] transition-colors">
          Catalogue
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#E3DBCD]" aria-hidden="true" />
        <Link to={`/shop/${product.category}`} className="text-[#366C26] font-semibold hover:underline">
          {product.categoryLabel}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#E3DBCD]" aria-hidden="true" />
        <span className="text-[#0F354D] font-semibold truncate max-w-[200px] sm:max-w-sm">
          {product.name}
        </span>
      </nav>

      {/* Main Product Hero Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start mb-16">
        {/* Gallery Column */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-square sm:aspect-4/3 rounded-2xl overflow-hidden bg-[#F1ECE2] border border-[#E3DBCD] relative shadow-sm">
            <ImageMagnifier
              src={images[activeImageIndex] || product.imageUrl || fallbackImg}
              alt={product.name}
              fallbackSrc={fallbackImg}
              className="w-full h-full"
              zoomLevel={2.4}
            />

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              className={`absolute top-4 right-4 p-3 rounded-xl backdrop-blur-md transition-all shadow-sm cursor-pointer ${
                isWishlisted
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-white/90 text-[#0F354D] hover:bg-white hover:text-rose-700'
              }`}
            >
              <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} aria-hidden="true" />
            </button>
          </div>

          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`View gallery image ${idx + 1}`}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                    activeImageIndex === idx
                      ? 'border-[#0F354D] shadow-sm'
                      : 'border-[#E3DBCD] opacity-70 hover:opacity-100'
                  }`}
                >
                  <ResponsiveImage
                    src={img}
                    fallbackSrc={fallbackImg}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    width={80}
                    height={80}
                    sizes="80px"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Trust Guarantees */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-white rounded-2xl border border-[#E3DBCD] text-xs text-[#526372]">
            <div className="flex items-center space-x-2.5">
              <Truck className="w-4 h-4 text-[#366C26] shrink-0" aria-hidden="true" />
              <div>
                <span className="font-bold block text-[#0F354D]">Fast Shipping</span>
                <span className="text-[11px] text-[#526372]">24–48h Delivery</span>
              </div>
            </div>
            <div className="flex items-center space-x-2.5 sm:border-x sm:border-[#E3DBCD] sm:px-3">
              <ShieldCheck className="w-4 h-4 text-[#366C26] shrink-0" aria-hidden="true" />
              <div>
                <span className="font-bold block text-[#0F354D]">100% Pure</span>
                <span className="text-[11px] text-[#526372]">Single Origin</span>
              </div>
            </div>
            <div className="flex items-center space-x-2.5 sm:pl-1">
              <RotateCcw className="w-4 h-4 text-[#366C26] shrink-0" aria-hidden="true" />
              <div>
                <span className="font-bold block text-[#0F354D]">7-Day Guarantee</span>
                <span className="text-[11px] text-[#526372]">Freshness Promise</span>
              </div>
            </div>
          </div>
        </div>

        {/* Product Purchase Column */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center flex-wrap gap-2 mb-2 text-xs">
              <span className="uppercase tracking-[0.18em] font-semibold text-[#366C26]">
                {product.categoryLabel}
              </span>
              {currentVariant?.sku && (
                <>
                  <span className="text-[#E3DBCD]">·</span>
                  <span className="text-[#526372] font-mono">SKU: {currentVariant.sku}</span>
                </>
              )}
              {product.origin && (
                <>
                  <span className="text-[#E3DBCD]">·</span>
                  <span className="inline-flex items-center space-x-1 text-[#0F354D] font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#8A6123]" aria-hidden="true" />
                    <span>{product.origin}</span>
                  </span>
                </>
              )}
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F354D] leading-tight mb-3">
              {product.name}
            </h1>

            <p className="text-sm text-[#526372] leading-relaxed mb-4">
              {product.shortDescription}
            </p>

            {/* Rating Summary */}
            <div className="flex items-center space-x-2 mb-4">
              <div role="img" className="flex text-[#8A6123]" aria-label={`Rated ${product.rating} out of 5`}>
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    aria-hidden="true"
                    className={`w-4 h-4 ${
                      i < Math.floor(product.rating) ? 'fill-current' : 'text-[#E3DBCD]'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-bold text-[#0F354D] tabular-nums">
                {product.rating}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('reviews');
                  document.getElementById('reviews-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-xs text-[#526372] hover:text-[#0F354D] underline cursor-pointer"
              >
                ({productReviews.length} verified reviews)
              </button>
            </div>

            {/* Price Box */}
            {currentPrice !== null && (
              <div className="flex items-baseline space-x-3 p-4 bg-white rounded-2xl border border-[#E3DBCD]">
                <span className="font-serif text-3xl font-bold text-[#0F354D] tabular-nums">
                  Rs. {currentPrice.toLocaleString()}
                </span>
                {originalPrice && (
                  <span className="text-base text-[#526372] line-through tabular-nums">
                    Rs. {originalPrice.toLocaleString()}
                  </span>
                )}
                {originalPrice && (
                  <span className="bg-[#8A6123] text-white text-[11px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-md tabular-nums">
                    Save Rs. {(originalPrice - currentPrice).toLocaleString()}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Size / Weight Selection */}
          {variants.length > 0 && currentVariant && (
            <div>
              <div className="flex justify-between items-center text-xs font-semibold text-[#0F354D] mb-2.5">
                <span>Select Portion Weight / Size</span>
                <span className="font-mono text-[#366C26]">
                  {currentVariant.stock > 0 && product.inStock
                    ? `${currentVariant.stock} in stock`
                    : 'Restocking soon'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {variants.map((v) => {
                  const isSel = currentVariant.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariant(v)}
                      className={`py-3 px-3 rounded-xl border text-center transition-all cursor-pointer ${
                        isSel
                          ? 'border-[#0F354D] bg-[#0F354D] text-white shadow-sm font-bold'
                          : 'border-[#E3DBCD] bg-white text-[#15222E] hover:border-[#0F354D]'
                      }`}
                    >
                      <div className="text-xs font-bold font-mono">{v.weight}</div>
                      <div
                        className={`text-xs font-semibold tabular-nums mt-0.5 ${
                          isSel ? 'text-[#D9AA62]' : 'text-[#526372]'
                        }`}
                      >
                        Rs. {(v.salePrice || v.price).toLocaleString()}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity Controls & Subtotal */}
          {currentVariant && currentPrice !== null && (
            <div className="flex items-center space-x-5">
              <div className="flex items-center border border-[#E3DBCD] rounded-xl bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                  className="p-3 hover:bg-[#FAF7F1] text-[#0F354D] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center text-sm font-bold text-[#15222E] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(Math.min(Math.max(1, currentVariant.stock), quantity + 1))}
                  disabled={quantity >= currentVariant.stock}
                  aria-label="Increase quantity"
                  className="p-3 hover:bg-[#FAF7F1] text-[#0F354D] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs text-[#526372]">
                <span>Subtotal</span>
                <span className="font-serif font-bold text-[#0F354D] text-lg tabular-nums block">
                  Rs. {(currentPrice * quantity).toLocaleString()}
                </span>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {currentVariant && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!canPurchase}
                  onClick={handleAddToCart}
                  className={`w-full py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center space-x-2 shadow-sm disabled:opacity-50 ${
                    addedToast
                      ? 'bg-[#366C26] text-white'
                      : 'bg-[#0F354D] hover:bg-[#0A2536] text-white'
                  }`}
                >
                  {addedToast ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
                      <span>{canPurchase ? 'Add to Bag' : 'Currently Restocking'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!canPurchase}
                  onClick={handleBuyNow}
                  className="w-full py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider bg-[#8A6123] hover:bg-[#73501C] text-white flex items-center justify-center space-x-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  <Zap className="w-4 h-4" aria-hidden="true" />
                  <span>Buy Now</span>
                </button>
              </div>

              <a
                href={whatsappOrderHref}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="product-whatsapp-order-cta"
                className="w-full min-h-[44px] py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider bg-[#366C26] hover:bg-[#2B571E] text-[#FAF7F1] flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </a>
            </div>
          )}

          {!currentVariant && (
            <div className="pt-1">
              <a
                href={whatsappOrderHref}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="product-whatsapp-order-cta"
                className="w-full min-h-[44px] py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider bg-[#366C26] hover:bg-[#2B571E] text-[#FAF7F1] flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </a>
            </div>
          )}

          {/* Specs List */}
          <div className="border-t border-[#E3DBCD] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#526372]">
            <div className="flex items-start space-x-2">
              <Package className="w-4 h-4 text-[#0F354D] shrink-0 mt-0.5" aria-hidden="true" />
              <span>Packaging: {product.packaging}</span>
            </div>
            <div className="flex items-start space-x-2">
              <Clock className="w-4 h-4 text-[#0F354D] shrink-0 mt-0.5" aria-hidden="true" />
              <span>Shelf Life: {product.shelfLife}</span>
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-[#E3DBCD]/60 text-[11px]">
              <span className="font-semibold text-[#0F354D]">Concierge Support:</span>
              <a
                href={contact.telHref}
                className="inline-flex items-center gap-1 text-[#0F354D] font-semibold hover:underline tabular-nums"
              >
                <Phone className="w-3 h-3 text-[#366C26]" aria-hidden="true" />
                <span>{contact.phone}</span>
              </a>
              <a
                href={contact.whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#366C26] font-semibold hover:underline tabular-nums"
              >
                <MessageCircle className="w-3 h-3" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
              <a
                href={contact.emailHref}
                className="inline-flex items-center gap-1 text-[#0F354D] font-semibold hover:underline"
              >
                <Mail className="w-3 h-3 text-[#8A6123]" aria-hidden="true" />
                <span>{contact.email}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Section */}
      <div id="reviews-section" className="bg-white rounded-2xl border border-[#E3DBCD] p-6 sm:p-10 shadow-xs mb-16">
        <div role="tablist" aria-label="Product details tabs" className="flex border-b border-[#E3DBCD] gap-6 sm:gap-8 text-xs sm:text-sm uppercase tracking-wider font-bold mb-8 overflow-x-auto">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'details'}
            onClick={() => setActiveTab('details')}
            className={`pb-3.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'details'
                ? 'border-[#0F354D] text-[#0F354D]'
                : 'border-transparent text-[#526372] hover:text-[#0F354D]'
            }`}
          >
            Description &amp; Origin
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'nutrition'}
            onClick={() => setActiveTab('nutrition')}
            className={`pb-3.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'nutrition'
                ? 'border-[#0F354D] text-[#0F354D]'
                : 'border-transparent text-[#526372] hover:text-[#0F354D]'
            }`}
          >
            Nutritional Breakdown
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reviews'}
            onClick={() => setActiveTab('reviews')}
            className={`pb-3.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'reviews'
                ? 'border-[#0F354D] text-[#0F354D]'
                : 'border-transparent text-[#526372] hover:text-[#0F354D]'
            }`}
          >
            Verified Reviews ({productReviews.length})
          </button>
        </div>

        {/* Tab 1: Details */}
        {activeTab === 'details' && (
          <div className="space-y-6 text-sm text-[#526372] leading-relaxed">
            <p className="text-base text-[#15222E] leading-relaxed">{product.description}</p>
            {product.healthBenefits && product.healthBenefits.length > 0 && (
              <div className="bg-[#FAF7F1] p-6 rounded-2xl border border-[#E3DBCD]">
                <h2 className="font-serif text-xl font-semibold text-[#0F354D] mb-4 flex items-center space-x-2">
                  <Sparkles className="w-5 h-5 text-[#8A6123]" aria-hidden="true" />
                  <span>Key Health Advantages &amp; Sourcing Credo</span>
                </h2>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {product.healthBenefits.map((b, idx) => (
                    <li key={idx} className="flex items-start space-x-2 text-xs sm:text-sm text-[#15222E]">
                      <Check className="w-4 h-4 text-[#366C26] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Nutrition */}
        {activeTab === 'nutrition' && product.nutritionFacts && (
          <div className="bg-[#FAF7F1] p-6 rounded-2xl border border-[#E3DBCD]">
            <h2 className="font-serif text-xl font-semibold text-[#0F354D] mb-4">
              Nutritional Profile per {product.nutritionFacts.servingSize}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 text-xs">
              <div className="bg-white p-4 rounded-xl border border-[#E3DBCD] text-center">
                <span className="text-[#526372] block mb-1">Energy</span>
                <span className="font-bold text-base text-[#0F354D] tabular-nums">
                  {product.nutritionFacts.calories} kcal
                </span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-[#E3DBCD] text-center">
                <span className="text-[#526372] block mb-1">Protein</span>
                <span className="font-bold text-base text-[#0F354D]">
                  {product.nutritionFacts.protein}
                </span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-[#E3DBCD] text-center">
                <span className="text-[#526372] block mb-1">Healthy Fats</span>
                <span className="font-bold text-base text-[#0F354D]">
                  {product.nutritionFacts.healthyFats}
                </span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-[#E3DBCD] text-center">
                <span className="text-[#526372] block mb-1">Carbs</span>
                <span className="font-bold text-base text-[#0F354D]">
                  {product.nutritionFacts.carbs}
                </span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-[#E3DBCD] text-center">
                <span className="text-[#526372] block mb-1">Fiber</span>
                <span className="font-bold text-base text-[#0F354D]">
                  {product.nutritionFacts.fiber}
                </span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-[#E3DBCD] text-center">
                <span className="text-[#526372] block mb-1">Minerals</span>
                <span className="font-bold text-xs text-[#0F354D]">
                  {product.nutritionFacts.minerals}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Reviews */}
        {activeTab === 'reviews' && (
          <div className="space-y-8">
            <div className="space-y-4">
              {productReviews.length === 0 ? (
                <p className="text-sm text-[#526372] py-6 text-center">
                  Be the first customer to share feedback on this harvest.
                </p>
              ) : (
                productReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-5 rounded-2xl bg-[#FAF7F1] border border-[#E3DBCD] text-xs sm:text-sm"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-bold text-[#0F354D]">{rev.customerName}</span>
                        <span className="text-[#526372]">· {rev.city}</span>
                        {rev.verifiedPurchase && (
                          <span className="text-[10px] bg-[#366C26]/10 text-[#366C26] px-2 py-0.5 rounded-md font-semibold">
                            Verified Purchase
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-[#526372]">{rev.date}</span>
                    </div>
                    <div role="img" className="flex text-[#8A6123] mb-2" aria-label={`Rated ${rev.rating} out of 5`}>
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          aria-hidden="true"
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating ? 'fill-current' : 'text-[#E3DBCD]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[#15222E] leading-relaxed">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>

            {/* Review Form */}
            <div className="p-6 rounded-2xl bg-[#FAF7F1] border border-[#E3DBCD]">
              <h2 className="font-serif text-xl font-semibold text-[#0F354D] mb-4">
                Leave a Customer Review
              </h2>
              {reviewSubmittedMsg ? (
                <div className="p-4 bg-[#366C26]/10 border border-[#366C26]/30 text-[#366C26] rounded-xl text-xs font-semibold flex items-center space-x-2">
                  <Check className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{reviewSubmittedMsg}</span>
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="space-y-4">
                  {reviewError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium">
                      {reviewError}
                    </div>
                  )}

                  <div className="flex items-center space-x-3">
                    <span className="text-xs font-semibold text-[#0F354D]">Rating</span>
                    <div className="flex text-[#8A6123]" role="group" aria-label="Select rating">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setReviewerRating(num)}
                          aria-label={`Rate ${num} stars`}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            aria-hidden="true"
                            className={`w-4 h-4 ${
                              num <= reviewerRating
                                ? 'fill-current text-[#8A6123]'
                                : 'text-[#E3DBCD]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="reviewer-name" className="block text-xs font-semibold text-[#0F354D] mb-1">
                        Your Name *
                      </label>
                      <input
                        id="reviewer-name"
                        type="text"
                        required
                        value={reviewerName}
                        onChange={(e) => setReviewerName(e.target.value)}
                        placeholder="e.g. Tariq Mahmood"
                        className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E] focus:border-[#0F354D]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reviewer-city" className="block text-xs font-semibold text-[#0F354D] mb-1">
                        City
                      </label>
                      <input
                        id="reviewer-city"
                        type="text"
                        value={reviewerCity}
                        onChange={(e) => setReviewerCity(e.target.value)}
                        placeholder="e.g. Islamabad"
                        className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E] focus:border-[#0F354D]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="reviewer-order" className="block text-xs font-semibold text-[#0F354D] mb-1">
                        Order Reference (optional)
                      </label>
                      <input
                        id="reviewer-order"
                        type="text"
                        value={reviewerOrderNumber}
                        onChange={(e) => setReviewerOrderNumber(e.target.value)}
                        placeholder="For Verified Purchase badge"
                        className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E] focus:border-[#0F354D] font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="reviewer-phone" className="block text-xs font-semibold text-[#0F354D] mb-1">
                        Order Mobile 03XX (optional)
                      </label>
                      <input
                        id="reviewer-phone"
                        type="tel"
                        value={reviewerPhone}
                        onChange={(e) => setReviewerPhone(e.target.value)}
                        placeholder="03XX-XXXXXXX"
                        className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E] focus:border-[#0F354D] font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reviewer-comment" className="block text-xs font-semibold text-[#0F354D] mb-1">
                      Review *
                    </label>
                    <textarea
                      id="reviewer-comment"
                      required
                      rows={4}
                      value={reviewerComment}
                      onChange={(e) => setReviewerComment(e.target.value)}
                      placeholder="Share details on freshness, aroma, packaging, and taste..."
                      className="w-full text-xs p-3 rounded-xl border border-[#E3DBCD] bg-white text-[#15222E] focus:border-[#0F354D]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={reviewSubmitting}
                    className="px-6 py-3 bg-[#0F354D] text-[#FAF7F1] text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-[#0A2536] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {reviewSubmitting ? 'Submitting...' : 'Submit Review for Moderation'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F354D] mb-6">
            Harmonious Pantry Pairings
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((rel) => {
              const relVariant = rel.variants?.[0];
              const relPrice = relVariant ? relVariant.salePrice || relVariant.price : null;
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => {
                    navigate(`/product/${rel.slug}`);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="bg-white rounded-2xl p-4 border border-[#E3DBCD] hover:shadow-lg transition-all cursor-pointer group flex flex-col justify-between text-left"
                >
                  <div>
                    <div className="aspect-4/3 rounded-xl overflow-hidden bg-[#F1ECE2] mb-3">
                      <ResponsiveImage
                        src={rel.imageUrl || getCategoryFallbackImage(rel.category)}
                        fallbackSrc={getCategoryFallbackImage(rel.category)}
                        alt={rel.name}
                        width={480}
                        height={358}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="w-full h-full object-cover group-hover:scale-103 transition-transform"
                      />
                    </div>
                    <span className="text-[10px] uppercase tracking-wider text-[#366C26] font-semibold block mb-1">
                      {rel.categoryLabel}
                    </span>
                    <h3 className="font-serif text-lg font-semibold text-[#0F354D] truncate">
                      {rel.name}
                    </h3>
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#E3DBCD] flex items-center justify-between w-full">
                    <span className="font-serif text-sm font-bold text-[#0F354D] tabular-nums">
                      {relPrice !== null ? `Rs. ${relPrice.toLocaleString()}` : 'View'}
                    </span>
                    <span className="text-xs text-[#366C26] font-bold">Explore</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sticky Mobile Add-to-Bag Bar (compact <= 68px) */}
      {currentVariant && currentPrice !== null && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E3DBCD] px-4 py-2.5 shadow-lg flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <span className="text-[11px] text-[#526372] block truncate">
              {product.name} · {currentVariant.weight}
            </span>
            <span className="font-serif text-lg font-bold text-[#0F354D] tabular-nums">
              Rs. {(currentPrice * quantity).toLocaleString()}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={whatsappOrderHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Order ${product.name} on WhatsApp`}
              className="px-3 py-2.5 bg-[#366C26] hover:bg-[#2B571E] text-[#FAF7F1] rounded-xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              disabled={!canPurchase}
              onClick={handleAddToCart}
              className="px-4 py-2.5 bg-[#0F354D] hover:bg-[#0A2536] text-white rounded-xl text-xs font-bold uppercase tracking-wider shrink-0 cursor-pointer disabled:opacity-50"
            >
              {addedToast ? 'Added' : canPurchase ? 'Add to Bag' : 'Out of Stock'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
