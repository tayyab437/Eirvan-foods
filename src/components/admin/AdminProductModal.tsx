import React, { useState, useEffect } from 'react';
import { Upload, ImagePlus, Eye, X } from 'lucide-react';
import { Product, ProductVariant, CategoryItem } from '../../types';
import { LOCAL_FALLBACK_IMAGES, handleImageError } from '../../utils/imageFallback';
import { generateSlug, isSafeCatalogImageUrl } from './adminTypes';
import { useCatalogMediaUpload } from './useCatalogMediaUpload';

interface AdminProductModalProps {
  product: Product | null;
  isNew: boolean;
  categoriesList: CategoryItem[];
  onClose: () => void;
  onSave: (product: Product, isNew: boolean) => Promise<void>;
  onError: (message: string) => void;
}

export const AdminProductModal: React.FC<AdminProductModalProps> = ({
  product,
  isNew,
  categoriesList,
  onClose,
  onSave,
  onError,
}) => {
  const [draft, setDraft] = useState<Product | null>(product);
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [healthBenefitsText, setHealthBenefitsText] = useState('');
  const [saving, setSaving] = useState(false);

  const {
    uploadingMediaTarget,
    mediaUploadStatus,
    setMediaUploadStatus,
    uploadCatalogImageFile,
    deleteManagedDraftUrl,
    cleanupSessionDrafts,
    resetSessionUploads,
  } = useCatalogMediaUpload();

  useEffect(() => {
    setDraft(product);
    setGalleryUrlInput('');
    setHealthBenefitsText((product?.healthBenefits || []).join('\n'));
    setMediaUploadStatus(null);
  }, [product, setMediaUploadStatus]);

  const handleClose = () => {
    cleanupSessionDrafts(draft?.id);
    onClose();
  };

  useEffect(() => {
    if (!draft) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, saving]);

  if (!draft) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSafeCatalogImageUrl(draft.imageUrl)) {
      setMediaUploadStatus({
        type: 'error',
        text: 'Please provide a valid primary image URL (https://... or /uploads/products/... or /assets/images/...).',
      });
      return;
    }

    const cleanSlug = draft.slug.trim() || generateSlug(draft.name) || `product-${Date.now()}`;
    const parsedBenefits = healthBenefitsText
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean);

    const productToSave: Product = {
      ...draft,
      slug: cleanSlug,
      imageUrl: draft.imageUrl.trim(),
      galleryImages: (draft.galleryImages || [])
        .map((u) => u.trim())
        .filter((u) => isSafeCatalogImageUrl(u)),
      healthBenefits: parsedBenefits,
    };

    setSaving(true);
    try {
      await onSave(productToSave, isNew);
      resetSessionUploads();
      setGalleryUrlInput('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          handleClose();
        }
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-[#0A2536]/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-[#E3DBCD] overflow-hidden my-8 max-h-[90vh] flex flex-col">
        <div className="p-6 border-b border-[#E3DBCD] flex items-center justify-between bg-[#FAF7F1]">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[#B5843A] font-bold">
              {isNew ? 'Create New Harvest' : 'Edit Harvest Catalog'}
            </span>
            <h2 id="product-modal-title" className="font-serif text-2xl font-bold text-[#0F354D] mt-0.5">
              {isNew ? 'Add Catalog Product' : draft.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close product modal"
            className="p-2 rounded-lg hover:bg-[#F1ECE2] text-[#526372] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
          {/* Title & Urdu Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-name" className="font-bold text-[#15222E] block mb-1">
                Product Title *
              </label>
              <input
                id="prod-name"
                type="text"
                required
                placeholder="e.g. Kashmiri Mamra Almonds"
                value={draft.name}
                onChange={(e) => {
                  const name = e.target.value;
                  const newSlug = generateSlug(name);
                  const currentAutoSlug = generateSlug(draft.name);
                  const shouldAuto = isNew || !draft.slug || draft.slug === currentAutoSlug;
                  setDraft({
                    ...draft,
                    name,
                    slug: shouldAuto ? newSlug : draft.slug,
                  });
                }}
                className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden"
              />
            </div>

            <div>
              <label htmlFor="prod-urdu" className="font-bold text-[#15222E] block mb-1">
                Urdu / Regional Name
              </label>
              <input
                id="prod-urdu"
                type="text"
                placeholder="e.g. کشمیری مامرا بادام"
                value={draft.urduName || ''}
                onChange={(e) => setDraft({ ...draft, urduName: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden"
              />
            </div>
          </div>

          {/* Slug, Category, Origin */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="prod-slug" className="font-bold text-[#15222E] block">
                  URL Slug *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const auto = generateSlug(draft.name);
                    if (auto) setDraft({ ...draft, slug: auto });
                  }}
                  className="text-[11px] text-[#0F354D] hover:underline font-semibold cursor-pointer"
                >
                  Auto-generate
                </button>
              </div>
              <input
                id="prod-slug"
                type="text"
                required
                placeholder="e.g. kashmiri-mamra-almonds"
                value={draft.slug}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'),
                  })
                }
                className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden font-mono text-[11px]"
              />
              <p className="text-[10px] text-[#526372] mt-1 truncate">
                /product/{draft.slug || generateSlug(draft.name) || 'product-slug'}
              </p>
            </div>

            <div>
              <label htmlFor="prod-cat" className="font-bold text-[#15222E] block mb-1">
                Category *
              </label>
              <select
                id="prod-cat"
                value={draft.category}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  const found = categoriesList.find((c) => c.id === selectedId);
                  setDraft({
                    ...draft,
                    category: selectedId,
                    categoryLabel: found ? found.name : 'Premium Harvest',
                  });
                }}
                className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden font-medium"
              >
                {categoriesList.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-origin" className="font-bold text-[#15222E] block mb-1">
                Origin *
              </label>
              <input
                id="prod-origin"
                type="text"
                required
                value={draft.origin}
                onChange={(e) => setDraft({ ...draft, origin: e.target.value })}
                placeholder="e.g. Gilgit-Baltistan, Pakistan"
                className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden"
              />
            </div>
          </div>

          {/* Packaging & Shelf Life */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-pack" className="font-bold text-[#15222E] block mb-1">
                Packaging Format
              </label>
              <input
                id="prod-pack"
                type="text"
                value={draft.packaging}
                onChange={(e) => setDraft({ ...draft, packaging: e.target.value })}
                placeholder="e.g. Airtight Glass Jar / Moisture-Lock Tin"
                className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden"
              />
            </div>

            <div>
              <label htmlFor="prod-shelf" className="font-bold text-[#15222E] block mb-1">
                Shelf Life
              </label>
              <input
                id="prod-shelf"
                type="text"
                value={draft.shelfLife}
                onChange={(e) => setDraft({ ...draft, shelfLife: e.target.value })}
                placeholder="e.g. 12 Months"
                className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden"
              />
            </div>
          </div>

          {/* Primary & Gallery Images */}
          <div className="space-y-3">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label htmlFor="prod-img" className="font-bold text-[#15222E] block">
                  Primary Product Image (IONOS Upload or URL) *
                </label>
                <span className="text-[10px] text-[#526372]">
                  JPEG, PNG, WebP • Max 5 MB
                </span>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <input
                  id="prod-img"
                  type="text"
                  required
                  value={draft.imageUrl}
                  onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                  placeholder="https://... or /uploads/products/..."
                  className="flex-1 min-w-[200px] p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden font-mono text-[11px]"
                />
                <label className="px-3.5 py-2.5 rounded-xl bg-[#0F354D] hover:bg-[#0A2536] text-white font-bold text-[11px] flex items-center space-x-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[#B5843A]" />
                  <span>
                    {uploadingMediaTarget === 'product-main' ? 'Uploading...' : 'Upload to IONOS'}
                  </span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingMediaTarget !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void uploadCatalogImageFile(file, {
                        target: 'product-main',
                        label: draft.slug || draft.name || 'product',
                        previousUrl: draft.imageUrl,
                        docId: draft.id,
                        onUploaded: (url) =>
                          setDraft((prev) => (prev ? { ...prev, imageUrl: url } : prev)),
                      });
                    }}
                  />
                </label>
                {draft.imageUrl && (
                  <div className="flex items-center space-x-1.5 shrink-0">
                    <img
                      src={draft.imageUrl}
                      alt="Primary product preview"
                      onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES.mixed)}
                      className="w-10 h-10 rounded-xl object-cover border border-[#E3DBCD]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const removed = draft.imageUrl;
                        setDraft({ ...draft, imageUrl: '' });
                        void deleteManagedDraftUrl(removed, draft.id);
                      }}
                      className="p-1.5 rounded-lg border border-[#E3DBCD] hover:bg-rose-50 text-[#526372] hover:text-rose-700 cursor-pointer"
                      title="Clear primary image"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
              {mediaUploadStatus && (
                <div
                  className={`mt-2 p-2.5 rounded-xl text-[11px] font-medium flex items-center justify-between gap-2 ${
                    mediaUploadStatus.type === 'error'
                      ? 'bg-rose-50 border border-rose-200 text-rose-800'
                      : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  }`}
                >
                  <span className="break-all">{mediaUploadStatus.text}</span>
                  <button
                    type="button"
                    onClick={() => setMediaUploadStatus(null)}
                    className="text-[10px] underline shrink-0 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>

            {/* Gallery Images (up to 10) */}
            <div className="p-3 bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#15222E] text-[11px] tabular-nums">
                  Gallery Images ({(draft.galleryImages || []).length}/10)
                </span>
                {(draft.galleryImages || []).length < 10 && (
                  <label className="px-3 py-1.5 rounded-lg bg-white border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] font-bold text-[11px] flex items-center space-x-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>
                      {uploadingMediaTarget === 'product-gallery'
                        ? 'Uploading...'
                        : 'Upload Gallery Image'}
                    </span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingMediaTarget !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void uploadCatalogImageFile(file, {
                          target: 'product-gallery',
                          label: `${draft.slug || draft.name || 'product'}-gallery`,
                          docId: draft.id,
                          onUploaded: (url) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    galleryImages: [...(prev.galleryImages || []), url].slice(0, 10),
                                  }
                                : prev
                            ),
                        });
                      }}
                    />
                  </label>
                )}
              </div>

              {(draft.galleryImages || []).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {(draft.galleryImages || []).map((gUrl, idx) => (
                    <div
                      key={`${gUrl}-${idx}`}
                      className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#E3DBCD] bg-white"
                    >
                      <img
                        src={gUrl}
                        alt={`Gallery ${idx + 1}`}
                        onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES.mixed)}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = (draft.galleryImages || []).filter((_, i) => i !== idx);
                          setDraft({ ...draft, galleryImages: updated });
                          void deleteManagedDraftUrl(gUrl, draft.id);
                        }}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-700 cursor-pointer"
                        title="Remove gallery image"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {(draft.galleryImages || []).length < 10 && (
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={galleryUrlInput}
                    onChange={(e) => setGalleryUrlInput(e.target.value)}
                    placeholder="Or paste gallery image URL (/uploads/... or https://...)"
                    className="flex-1 p-2 rounded-xl border border-[#E3DBCD] bg-white focus:outline-hidden font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = galleryUrlInput.trim();
                      if (!isSafeCatalogImageUrl(trimmed)) return;
                      setDraft({
                        ...draft,
                        galleryImages: [...(draft.galleryImages || []), trimmed].slice(0, 10),
                      });
                      setGalleryUrlInput('');
                    }}
                    className="px-3 py-2 rounded-xl border border-[#E3DBCD] bg-white hover:bg-[#F1ECE2] text-[#0F354D] font-bold text-[11px] cursor-pointer shrink-0"
                  >
                    Add URL
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Descriptions */}
          <div>
            <label htmlFor="prod-short" className="font-bold text-[#15222E] block mb-1">
              Short Description *
            </label>
            <textarea
              id="prod-short"
              rows={2}
              required
              value={draft.shortDescription}
              onChange={(e) => setDraft({ ...draft, shortDescription: e.target.value })}
              placeholder="One sentence summary for catalog cards"
              className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden"
            />
          </div>

          <div>
            <label htmlFor="prod-desc" className="font-bold text-[#15222E] block mb-1">
              Detailed Description *
            </label>
            <textarea
              id="prod-desc"
              rows={3}
              required
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder="In-depth botanical, sourcing and preparation story"
              className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden"
            />
          </div>

          {/* Portion Variants */}
          <div className="space-y-3 pt-2 border-t border-[#E3DBCD]">
            <div className="flex items-center justify-between">
              <label className="font-bold text-[#15222E] uppercase tracking-wider text-[11px]">
                Portion Weights, Prices &amp; Stock Inventory
              </label>
              <button
                type="button"
                onClick={() => {
                  const newV: ProductVariant = {
                    id: `v-${Date.now()}-${draft.variants.length + 1}`,
                    weight: '250g',
                    sku: `ZDS-GEN-${Math.floor(100 + Math.random() * 900)}`,
                    price: 1500,
                    stock: 20,
                  };
                  setDraft({ ...draft, variants: [...draft.variants, newV] });
                }}
                className="text-[11px] text-[#0F354D] font-bold hover:underline cursor-pointer"
              >
                + Add Portion Weight
              </button>
            </div>

            <div className="space-y-2">
              {draft.variants.map((variant, idx) => (
                <div
                  key={variant.id || idx}
                  className="p-3 bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] grid grid-cols-1 sm:grid-cols-5 gap-2 items-center"
                >
                  <div>
                    <span className="text-[10px] text-[#526372] block">Weight:</span>
                    <input
                      type="text"
                      required
                      value={variant.weight}
                      onChange={(e) => {
                        const updated = [...draft.variants];
                        updated[idx] = { ...updated[idx], weight: e.target.value };
                        setDraft({ ...draft, variants: updated });
                      }}
                      placeholder="e.g. 250g"
                      className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white font-medium"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#526372] block">SKU Code:</span>
                    <input
                      type="text"
                      required
                      value={variant.sku}
                      onChange={(e) => {
                        const updated = [...draft.variants];
                        updated[idx] = { ...updated[idx], sku: e.target.value };
                        setDraft({ ...draft, variants: updated });
                      }}
                      className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white font-mono text-[11px]"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#526372] block">Price (PKR):</span>
                    <input
                      type="number"
                      required
                      min={1}
                      value={variant.price}
                      onChange={(e) => {
                        const updated = [...draft.variants];
                        updated[idx] = { ...updated[idx], price: Number(e.target.value) };
                        setDraft({ ...draft, variants: updated });
                      }}
                      className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#526372] block">Sale Price:</span>
                    <input
                      type="number"
                      min={0}
                      value={variant.salePrice || ''}
                      onChange={(e) => {
                        const updated = [...draft.variants];
                        const val = e.target.value ? Number(e.target.value) : undefined;
                        updated[idx] = { ...updated[idx], salePrice: val };
                        setDraft({ ...draft, variants: updated });
                      }}
                      placeholder="None"
                      className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white text-[#B5843A] font-semibold tabular-nums"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <span className="text-[10px] text-[#526372] block">Stock Qty:</span>
                      <input
                        type="number"
                        min={0}
                        required
                        value={variant.stock}
                        onChange={(e) => {
                          const updated = [...draft.variants];
                          updated[idx] = { ...updated[idx], stock: Number(e.target.value) };
                          setDraft({ ...draft, variants: updated });
                        }}
                        className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white font-bold tabular-nums"
                      />
                    </div>
                    {draft.variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = draft.variants.filter((_, i) => i !== idx);
                          setDraft({ ...draft, variants: updated });
                        }}
                        className="p-1.5 text-rose-600 hover:text-rose-800 cursor-pointer mt-4"
                        title="Remove portion"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Nutrition Facts & Health Benefits */}
          <div className="space-y-3 pt-2 border-t border-[#E3DBCD]">
            <h3 className="font-bold text-[#15222E] uppercase tracking-wider text-[11px]">
              Nutrition Profile &amp; Health Benefits
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FAF7F1] p-3 rounded-xl border border-[#E3DBCD]">
              <div>
                <span className="text-[10px] text-[#526372] block">Serving Size</span>
                <input
                  type="text"
                  value={draft.nutritionFacts.servingSize}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      nutritionFacts: { ...draft.nutritionFacts, servingSize: e.target.value },
                    })
                  }
                  className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-[#526372] block">Calories (kcal)</span>
                <input
                  type="number"
                  min={0}
                  value={draft.nutritionFacts.calories}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      nutritionFacts: {
                        ...draft.nutritionFacts,
                        calories: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white tabular-nums"
                />
              </div>
              <div>
                <span className="text-[10px] text-[#526372] block">Protein</span>
                <input
                  type="text"
                  value={draft.nutritionFacts.protein}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      nutritionFacts: { ...draft.nutritionFacts, protein: e.target.value },
                    })
                  }
                  className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-[#526372] block">Healthy Fats</span>
                <input
                  type="text"
                  value={draft.nutritionFacts.healthyFats}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      nutritionFacts: { ...draft.nutritionFacts, healthyFats: e.target.value },
                    })
                  }
                  className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-[#526372] block">Carbs</span>
                <input
                  type="text"
                  value={draft.nutritionFacts.carbs}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      nutritionFacts: { ...draft.nutritionFacts, carbs: e.target.value },
                    })
                  }
                  className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-[#526372] block">Fiber</span>
                <input
                  type="text"
                  value={draft.nutritionFacts.fiber}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      nutritionFacts: { ...draft.nutritionFacts, fiber: e.target.value },
                    })
                  }
                  className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white"
                />
              </div>
              <div className="col-span-2">
                <span className="text-[10px] text-[#526372] block">Key Minerals</span>
                <input
                  type="text"
                  value={draft.nutritionFacts.minerals}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      nutritionFacts: { ...draft.nutritionFacts, minerals: e.target.value },
                    })
                  }
                  className="w-full p-1.5 rounded-lg border border-[#E3DBCD] bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prod-benefits" className="font-bold text-[#15222E] block mb-1">
                Health Benefits (one per line or comma-separated)
              </label>
              <textarea
                id="prod-benefits"
                rows={2}
                value={healthBenefitsText}
                onChange={(e) => setHealthBenefitsText(e.target.value)}
                placeholder="e.g. Rich in antioxidants&#10;Natural omega-3 fatty acids"
                className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white focus:outline-hidden"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-6 pt-3 border-t border-[#E3DBCD]">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.featured}
                onChange={(e) => setDraft({ ...draft, featured: e.target.checked })}
                className="rounded text-[#0F354D]"
              />
              <span className="font-semibold text-[#15222E]">Feature on Homepage</span>
            </label>

            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.bestSeller}
                onChange={(e) => setDraft({ ...draft, bestSeller: e.target.checked })}
                className="rounded text-[#0F354D]"
              />
              <span className="font-semibold text-[#15222E]">Curator&apos;s Best Seller Badge</span>
            </label>

            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.inStock}
                onChange={(e) => setDraft({ ...draft, inStock: e.target.checked })}
                className="rounded text-[#0F354D]"
              />
              <span className="font-semibold text-[#15222E]">In Stock for Ordering</span>
            </label>
          </div>

          {/* Analytics Read-Only */}
          <div className="p-4 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-lg bg-[#0F354D]/10 text-[#0F354D]">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-[#15222E] text-xs">Total User Visits Counter</h4>
                <p className="text-[11px] text-[#526372]">
                  Read-only analytics counter incremented on the server when shoppers view this product.
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg border border-[#E3DBCD] bg-white tabular-nums">
              <span className="font-bold text-xs text-[#0F354D]">
                {(draft.viewCount ?? 0).toLocaleString()}
              </span>
              <span className="text-[11px] text-[#526372]">views</span>
            </div>
          </div>

          <div className="p-4 bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={handleClose}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl border border-[#E3DBCD] bg-white font-bold text-[#15222E] hover:bg-[#F1ECE2] cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#0F354D] hover:bg-[#0A2536] text-white font-bold shadow-xs cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : isNew ? 'Create & Publish Harvest' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
