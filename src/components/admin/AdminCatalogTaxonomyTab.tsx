import React, { useState, useRef, useCallback } from 'react';
import {
  CategoryItem,
  Product,
  ShahiMixBox,
  ShahiMixIngredient,
} from '../../types';
import {
  LOCAL_FALLBACK_IMAGES,
  getCategoryFallbackImage,
  handleImageError,
} from '../../utils/imageFallback';
import {
  Search,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmRequest } from './adminTypes';
import { useCatalogMediaUpload } from './useCatalogMediaUpload';
import { useDialogFocus } from '../../hooks/useDialogFocus';

interface AdminCatalogTaxonomyTabProps {
  mode: 'categories' | 'shahi-mix';
  categoriesList: CategoryItem[];
  products: Product[];
  shahiMixBoxes: ShahiMixBox[];
  shahiMixIngredients: ShahiMixIngredient[];
  addCategory: (cat: { name: string; image: string; description: string }) => Promise<{ success: boolean; message: string }>;
  updateCategory: (cat: CategoryItem) => Promise<{ success: boolean; message: string }>;
  deleteCategory: (categoryId: string) => Promise<{ success: boolean; message: string }>;
  addShahiMixBox: (box: ShahiMixBox) => Promise<void>;
  updateShahiMixBox: (box: ShahiMixBox) => Promise<void>;
  deleteShahiMixBox: (boxId: string) => Promise<void>;
  addShahiMixIngredient: (ing: ShahiMixIngredient) => Promise<void>;
  updateShahiMixIngredient: (ing: ShahiMixIngredient) => Promise<void>;
  deleteShahiMixIngredient: (ingId: string) => Promise<void>;
  onRequestConfirm: (req: ConfirmRequest) => void;
}

export const AdminCatalogTaxonomyTab: React.FC<AdminCatalogTaxonomyTabProps> = ({
  mode,
  categoriesList,
  products,
  shahiMixBoxes,
  shahiMixIngredients,
  addCategory,
  updateCategory,
  deleteCategory,
  addShahiMixBox,
  updateShahiMixBox,
  deleteShahiMixBox,
  addShahiMixIngredient,
  updateShahiMixIngredient,
  deleteShahiMixIngredient,
  onRequestConfirm,
}) => {
  const {
    uploadingMediaTarget,
    mediaUploadStatus,
    setMediaUploadStatus,
    uploadCatalogImageFile,
    cleanupSessionDrafts,
    resetSessionUploads,
  } = useCatalogMediaUpload();

  // Category state
  const [categorySearch, setCategorySearch] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryIsSystem, setEditingCategoryIsSystem] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '', image: '' });
  const [categoryFeedback, setCategoryFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Shahi Mix Builder state
  const [shahiMixSubTab, setShahiMixSubTab] = useState<'ingredients' | 'boxes'>('ingredients');
  const [shahiMixFeedback, setShahiMixFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [isIngredientModalOpen, setIsIngredientModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<ShahiMixIngredient | null>(null);
  const [ingredientForm, setIngredientForm] = useState({
    name: '',
    image: '',
    inStock: true,
    inventoryPolicy: 'tracked' as 'tracked' | 'unlimited',
    stockGrams: 5000,
    price10g: 90,
    price50g: 450,
    price100g: 800,
    price250g: 1900,
    price500g: 3700,
    price1kg: 7200,
  });

  const [isBoxModalOpen, setIsBoxModalOpen] = useState(false);
  const [editingBox, setEditingBox] = useState<ShahiMixBox | null>(null);
  const [boxForm, setBoxForm] = useState({
    name: '',
    urduName: '',
    capacity: 4 as 4 | 6,
    basePrice: 1950,
    image: '',
    description: '',
    inStock: true,
    inventoryPolicy: 'tracked' as 'tracked' | 'unlimited',
    stock: 25,
  });

  const categoryModalRef = useRef<HTMLDivElement>(null);
  const ingredientModalRef = useRef<HTMLDivElement>(null);
  const boxModalRef = useRef<HTMLDivElement>(null);

  const closeCategoryModal = useCallback(() => {
    cleanupSessionDrafts();
    setIsCategoryModalOpen(false);
  }, [cleanupSessionDrafts]);

  const closeIngredientModal = useCallback(() => {
    cleanupSessionDrafts();
    setIsIngredientModalOpen(false);
  }, [cleanupSessionDrafts]);

  const closeBoxModal = useCallback(() => {
    cleanupSessionDrafts();
    setIsBoxModalOpen(false);
  }, [cleanupSessionDrafts]);

  useDialogFocus(isCategoryModalOpen, categoryModalRef, closeCategoryModal);
  useDialogFocus(isIngredientModalOpen, ingredientModalRef, closeIngredientModal);
  useDialogFocus(isBoxModalOpen, boxModalRef, closeBoxModal);

  if (mode === 'categories') {
    return (
      <div className="py-4 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E3DBCD]">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A6123]">
              Pantry Taxonomy • {categoriesList.length} Categories
            </span>
            <h2 className="font-serif text-2xl font-bold text-[#0F354D] mt-0.5">
              Store Categories Catalogue
            </h2>
            <p className="text-xs text-[#526372]">
              Create, edit, or archive harvest categories across product forms and shop navigation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#526372] absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search categories..."
                aria-label="Search categories"
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                className="pl-9 pr-3 py-2 bg-white border border-[#E3DBCD] rounded-xl text-xs focus:border-[#0F354D] w-48 sm:w-60"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setCategoryFeedback(null);
                setEditingCategoryId(null);
                setEditingCategoryIsSystem(false);
                setCategoryForm({ name: '', description: '', image: '' });
                setMediaUploadStatus(null);
                setIsCategoryModalOpen(true);
              }}
              className="px-4 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold rounded-xl flex items-center space-x-1.5 shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Category</span>
            </button>
          </div>
        </div>

        {categoryFeedback && (
          <div
            className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
              categoryFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            <div className="flex items-center space-x-2">
              {categoryFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#366C26]" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-700" />
              )}
              <span>{categoryFeedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setCategoryFeedback(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categoriesList
            .filter(
              (cat) =>
                cat.name.toLowerCase().includes(categorySearch.toLowerCase()) ||
                cat.id.toLowerCase().includes(categorySearch.toLowerCase())
            )
            .map((cat) => {
              const prodCount = products.filter((p) => p.category === cat.id).length;
              return (
                <div
                  key={cat.id}
                  className="bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                >
                  <div>
                    <div className="aspect-16/9 w-full bg-[#FAF7F1] overflow-hidden relative">
                      <img
                        src={cat.image || getCategoryFallbackImage(cat.id)}
                        alt={cat.name}
                        width={640}
                        height={360}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => handleImageError(e, getCategoryFallbackImage(cat.id))}
                        className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
                      />
                      <span className="absolute top-3 left-3 bg-[#0F354D]/90 text-[#FAF7F1] text-[10px] font-mono font-bold px-2.5 py-1 rounded-md">
                        ID: {cat.id}
                      </span>
                      {cat.isSystem && (
                        <span className="absolute top-3 right-3 bg-[#366C26] text-white text-[10px] font-bold px-2.5 py-1 rounded-md">
                          System
                        </span>
                      )}
                    </div>

                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif text-lg font-bold text-[#15222E]">
                          {cat.name}
                        </h3>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FAF7F1] border border-[#E3DBCD] text-[#0F354D] tabular-nums shrink-0">
                          {prodCount} {prodCount === 1 ? 'Product' : 'Products'}
                        </span>
                      </div>
                      <p className="text-xs text-[#526372] line-clamp-2 leading-relaxed">
                        {cat.description || 'Natural harvest category.'}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 pt-3 border-t border-[#E3DBCD]/60 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#526372] font-mono truncate">
                      /shop/{cat.id}
                    </span>

                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setCategoryFeedback(null);
                          setEditingCategoryId(cat.id);
                          setEditingCategoryIsSystem(Boolean(cat.isSystem));
                          setCategoryForm({
                            name: cat.name,
                            description: cat.description || '',
                            image: cat.image || '',
                          });
                          setMediaUploadStatus(null);
                          setIsCategoryModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] text-xs font-bold flex items-center space-x-1 cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onRequestConfirm({
                            title: 'Remove Category',
                            description: `Remove category "${cat.name}"?${
                              prodCount > 0
                                ? ` Note: ${prodCount} product(s) are currently tagged with this category.`
                                : ''
                            }`,
                            confirmLabel: 'Remove Category',
                            tone: 'danger',
                            action: async () => {
                              const res = await deleteCategory(cat.id);
                              setCategoryFeedback({
                                type: res.success ? 'success' : 'error',
                                text: res.message,
                              });
                            },
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold flex items-center space-x-1 cursor-pointer border border-rose-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Add / Edit Category Modal */}
        {isCategoryModalOpen && (
          <div
            ref={categoryModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cat-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                closeCategoryModal();
              }
            }}
            className="fixed inset-0 z-50 overflow-y-auto bg-[#0A2536]/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E3DBCD] overflow-hidden my-8">
              <div className="p-6 border-b border-[#E3DBCD] flex items-center justify-between bg-[#FAF7F1]">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-[#8A6123] font-bold">
                    {editingCategoryId ? 'Update Category' : 'Catalogue Expansion'}
                  </span>
                  <h2 id="cat-modal-title" className="font-serif text-xl font-bold text-[#0F354D] mt-0.5">
                    {editingCategoryId ? `Edit ${categoryForm.name}` : 'Add New Category'}
                  </h2>
                </div>
                <button
                  type="button"
                  data-autofocus="true"
                  onClick={closeCategoryModal}
                  aria-label="Close category modal"
                  className="p-2 rounded-lg hover:bg-[#F1ECE2] text-[#526372] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = editingCategoryId
                    ? await updateCategory({
                        id: editingCategoryId,
                        name: categoryForm.name,
                        description: categoryForm.description,
                        image: categoryForm.image,
                        isSystem: editingCategoryIsSystem,
                      })
                    : await addCategory({
                        name: categoryForm.name,
                        description: categoryForm.description,
                        image: categoryForm.image,
                      });

                  setCategoryFeedback({
                    type: res.success ? 'success' : 'error',
                    text: res.message,
                  });

                  if (res.success) {
                    resetSessionUploads();
                    setIsCategoryModalOpen(false);
                    setEditingCategoryId(null);
                    setCategoryForm({ name: '', description: '', image: '' });
                  }
                }}
                className="p-6 space-y-4 text-xs"
              >
                <div>
                  <label htmlFor="cat-name" className="font-bold text-[#15222E] block mb-1">
                    Category Name *
                  </label>
                  <input
                    id="cat-name"
                    type="text"
                    required
                    placeholder="e.g. Organic Kashmiri Saffron"
                    value={categoryForm.name}
                    onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white"
                  />
                  <p className="text-[10px] text-[#526372] mt-1 font-mono">
                    Category ID:{' '}
                    <strong className="text-[#0F354D]">
                      {editingCategoryId ||
                        (categoryForm.name
                          ? categoryForm.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')
                          : 'category-id')}
                    </strong>
                  </p>
                </div>

                <div>
                  <label htmlFor="cat-desc" className="font-bold text-[#15222E] block mb-1">
                    Short Description
                  </label>
                  <textarea
                    id="cat-desc"
                    rows={3}
                    placeholder="Pure single-harvest natural goods."
                    value={categoryForm.description}
                    onChange={(e) =>
                      setCategoryForm({ ...categoryForm, description: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="cat-img" className="font-bold text-[#15222E] block mb-1">
                    Cover Image URL or IONOS Upload
                  </label>
                  <div className="flex flex-wrap gap-2 items-center">
                    <input
                      id="cat-img"
                      type="text"
                      placeholder="https://... or /uploads/products/..."
                      value={categoryForm.image}
                      onChange={(e) => setCategoryForm({ ...categoryForm, image: e.target.value })}
                      className="flex-1 min-w-[200px] p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white font-mono text-[11px]"
                    />
                    <label className="px-3 py-2.5 rounded-xl bg-[#0F354D] hover:bg-[#0A2536] text-white font-bold text-[11px] flex items-center space-x-1.5 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingMediaTarget === 'category' ? 'Uploading...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingMediaTarget !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          void uploadCatalogImageFile(file, {
                            target: 'category',
                            label: categoryForm.name || 'category',
                            previousUrl: categoryForm.image,
                            docId: editingCategoryId || undefined,
                            onUploaded: (url) =>
                              setCategoryForm((prev) => ({ ...prev, image: url })),
                          });
                        }}
                      />
                    </label>
                  </div>
                  {mediaUploadStatus && (
                    <p
                      className={`text-[10px] mt-1 font-medium ${
                        mediaUploadStatus.type === 'error' ? 'text-rose-700' : 'text-[#366C26]'
                      }`}
                    >
                      {mediaUploadStatus.text}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E3DBCD] flex items-center justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => {
                      cleanupSessionDrafts();
                      setIsCategoryModalOpen(false);
                    }}
                    className="px-4 py-2.5 bg-white border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#15222E] font-bold rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#0F354D] hover:bg-[#0A2536] text-white font-bold rounded-xl cursor-pointer shadow-xs"
                  >
                    {editingCategoryId ? 'Update Category' : 'Save Category'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Shahi Mix Builder Mode
  return (
    <div className="py-4 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E3DBCD]">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A6123]">
            Bespoke Packaging &amp; Mixes • {shahiMixIngredients.length} Ingredients, {shahiMixBoxes.length} Boxes
          </span>
          <h2 className="font-serif text-2xl font-bold text-[#0F354D] mt-0.5">
            Custom Shahi Mix Builder Management
          </h2>
          <p className="text-xs text-[#526372]">
            Manage gram pricing, tracked inventory, and handcrafted gift box options.
          </p>
        </div>

        <div className="flex items-center p-1 bg-[#FAF7F1] rounded-xl border border-[#E3DBCD] shrink-0">
          <button
            type="button"
            onClick={() => setShahiMixSubTab('ingredients')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer tabular-nums ${
              shahiMixSubTab === 'ingredients'
                ? 'bg-[#0F354D] text-white shadow-xs'
                : 'text-[#526372] hover:text-[#0F354D]'
            }`}
          >
            Ingredients ({shahiMixIngredients.length})
          </button>
          <button
            type="button"
            onClick={() => setShahiMixSubTab('boxes')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer tabular-nums ${
              shahiMixSubTab === 'boxes'
                ? 'bg-[#0F354D] text-white shadow-xs'
                : 'text-[#526372] hover:text-[#0F354D]'
            }`}
          >
            Box Styles ({shahiMixBoxes.length})
          </button>
        </div>
      </div>

      {shahiMixFeedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
            shahiMixFeedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            {shahiMixFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#366C26]" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-700" />
            )}
            <span>{shahiMixFeedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setShahiMixFeedback(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {shahiMixSubTab === 'ingredients' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold text-[#0F354D]">
              Pantry Dry Fruits &amp; Exotic Ingredients
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingIngredient(null);
                setIngredientForm({
                  name: '',
                  image: '',
                  inStock: true,
                  inventoryPolicy: 'tracked',
                  stockGrams: 5000,
                  price10g: 90,
                  price50g: 450,
                  price100g: 800,
                  price250g: 1900,
                  price500g: 3700,
                  price1kg: 7200,
                });
                setMediaUploadStatus(null);
                setIsIngredientModalOpen(true);
              }}
              className="px-4 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold rounded-xl flex items-center space-x-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Ingredient</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-xs min-w-[780px]">
                <thead>
                  <tr className="bg-[#FAF7F1] border-b border-[#E3DBCD] text-left text-[#526372] uppercase text-[10px]">
                    <th className="p-3.5">Ingredient</th>
                    <th className="p-3.5">Portion Prices</th>
                    <th className="p-3.5">Inventory &amp; Policy</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DBCD]/60">
                  {shahiMixIngredients.map((ing) => {
                    const p10 = ing.portions.find((p) => p.weight === '10g')?.price || 0;
                    const p50 = ing.portions.find((p) => p.weight === '50g')?.price || 0;
                    const p100 = ing.portions.find((p) => p.weight === '100g')?.price || 0;
                    const p250 = ing.portions.find((p) => p.weight === '250g')?.price || 0;
                    const p500 = ing.portions.find((p) => p.weight === '500g')?.price || 0;
                    const p1k = ing.portions.find((p) => p.weight === '1kg')?.price || 0;
                    const policy = ing.inventoryPolicy === 'unlimited' ? 'unlimited' : 'tracked';
                    const stockGrams = typeof ing.stockGrams === 'number' ? ing.stockGrams : 0;

                    return (
                      <tr key={ing.id} className="hover:bg-[#FAF7F1]/60">
                        <td className="p-3.5">
                          <div className="flex items-center space-x-3">
                            <img
                              src={ing.image}
                              alt={ing.name}
                              width={40}
                              height={40}
                              loading="lazy"
                              decoding="async"
                              onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES.mixed)}
                              className="w-10 h-10 rounded-lg object-cover border border-[#E3DBCD]"
                            />
                            <div>
                              <span className="font-bold text-[#15222E] block">{ing.name}</span>
                              <span className="text-[10px] text-[#526372] font-mono">
                                ID: {ing.id}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5">
                          <div className="flex items-center flex-wrap gap-1.5 tabular-nums">
                            {p10 > 0 && (
                              <span className="px-2 py-0.5 rounded bg-[#FAF7F1] border border-[#E3DBCD] text-[10px]">
                                <strong>10g:</strong> Rs. {p10}
                              </span>
                            )}
                            {p50 > 0 && (
                              <span className="px-2 py-0.5 rounded bg-[#FAF7F1] border border-[#E3DBCD] text-[10px]">
                                <strong>50g:</strong> Rs. {p50}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded bg-[#FAF7F1] border border-[#E3DBCD] text-[10px]">
                              <strong>100g:</strong> Rs. {p100}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#FAF7F1] border border-[#E3DBCD] text-[10px]">
                              <strong>250g:</strong> Rs. {p250}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#FAF7F1] border border-[#E3DBCD] text-[10px]">
                              <strong>500g:</strong> Rs. {p500}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#FAF7F1] border border-[#E3DBCD] text-[10px]">
                              <strong>1kg:</strong> Rs. {p1k}
                            </span>
                          </div>
                        </td>
                        <td className="p-3.5 space-y-1">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              ing.inStock
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {ing.inStock ? 'In Stock' : 'Out of Stock'}
                          </span>
                          <div className="text-[10px] font-mono text-[#526372] tabular-nums">
                            {policy === 'unlimited'
                              ? 'Policy: Unlimited'
                              : `Tracked: ${stockGrams.toLocaleString()}g`}
                          </div>
                        </td>
                        <td className="p-3.5 text-right">
                          <div className="inline-flex items-center space-x-1.5">
                            {policy === 'tracked' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await updateShahiMixIngredient({
                                      ...ing,
                                      inventoryPolicy: 'tracked',
                                      stockGrams: stockGrams + 1000,
                                      inStock: true,
                                    });
                                    setShahiMixFeedback({
                                      type: 'success',
                                      text: `Added +1,000g stock to ${ing.name}`,
                                    });
                                  } catch (err) {
                                    setShahiMixFeedback({
                                      type: 'error',
                                      text:
                                        err instanceof Error
                                          ? err.message
                                          : 'Failed to restock ingredient.',
                                    });
                                  }
                                }}
                                className="px-2 py-1 rounded-lg bg-[#0F354D] text-white text-[10px] font-bold hover:bg-[#0A2536] cursor-pointer"
                              >
                                +1kg
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIngredient(ing);
                                setIngredientForm({
                                  name: ing.name,
                                  image: ing.image,
                                  inStock: ing.inStock,
                                  inventoryPolicy: policy,
                                  stockGrams,
                                  price10g: p10 || 90,
                                  price50g: p50 || 450,
                                  price100g: p100 || 800,
                                  price250g: p250 || 1900,
                                  price500g: p500 || 3700,
                                  price1kg: p1k || 7200,
                                });
                                setMediaUploadStatus(null);
                                setIsIngredientModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] cursor-pointer"
                              title="Edit Ingredient"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await updateShahiMixIngredient({
                                    ...ing,
                                    inventoryPolicy: policy,
                                    ...(policy === 'tracked' ? { stockGrams } : {}),
                                    inStock: !ing.inStock,
                                  });
                                } catch (err) {
                                  setShahiMixFeedback({
                                    type: 'error',
                                    text:
                                      err instanceof Error
                                        ? err.message
                                        : 'Failed to toggle availability.',
                                  });
                                }
                              }}
                              className="px-2 py-1 rounded-lg border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[10px] font-semibold text-[#15222E] cursor-pointer"
                            >
                              {ing.inStock ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onRequestConfirm({
                                  title: 'Remove Ingredient',
                                  description: `Remove "${ing.name}" from the Shahi Mix builder ingredient pool?`,
                                  confirmLabel: 'Remove Ingredient',
                                  tone: 'danger',
                                  action: async () => {
                                    await deleteShahiMixIngredient(ing.id);
                                    setShahiMixFeedback({
                                      type: 'success',
                                      text: `Removed ${ing.name}`,
                                    });
                                  },
                                })
                              }
                              className="p-1.5 rounded-lg border border-[#E3DBCD] hover:bg-rose-50 text-rose-700 cursor-pointer"
                              title="Delete Ingredient"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {shahiMixSubTab === 'boxes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold text-[#0F354D]">
              Outer Luxury Box Packaging Styles
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingBox(null);
                setBoxForm({
                  name: '',
                  urduName: '',
                  capacity: 4,
                  basePrice: 1950,
                  image: '',
                  description: '',
                  inStock: true,
                  inventoryPolicy: 'tracked',
                  stock: 25,
                });
                setMediaUploadStatus(null);
                setIsBoxModalOpen(true);
              }}
              className="px-4 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold rounded-xl flex items-center space-x-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Box Packaging Option</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {shahiMixBoxes.map((box) => {
              const boxPolicy = box.inventoryPolicy === 'unlimited' ? 'unlimited' : 'tracked';
              const boxStock = typeof box.stock === 'number' ? box.stock : 0;
              const boxAvailable =
                box.inStock !== false && (boxPolicy === 'unlimited' || boxStock > 0);
              return (
                <div
                  key={box.id}
                  className="bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-16/9 w-full bg-[#FAF7F1] relative overflow-hidden">
                      <img
                        src={box.image || LOCAL_FALLBACK_IMAGES['gift-boxes']}
                        alt={box.name}
                        width={640}
                        height={360}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES['gift-boxes'])}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-3 left-3 bg-[#0F354D]/90 text-[#FAF7F1] text-[10px] font-bold px-2.5 py-1 rounded-md">
                        {box.capacity} Compartments
                      </span>
                      <span className="absolute top-3 right-3 bg-[#8A6123] text-white text-[11px] font-bold px-2.5 py-1 rounded-md tabular-nums">
                        Rs. {box.basePrice.toLocaleString()}
                      </span>
                    </div>

                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-serif text-base font-bold text-[#15222E]">{box.name}</h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 tabular-nums ${
                            boxAvailable
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {boxAvailable
                            ? boxPolicy === 'unlimited'
                              ? 'Unlimited'
                              : `${boxStock} left`
                            : 'Out of Stock'}
                        </span>
                      </div>
                      <p className="text-xs text-[#526372] line-clamp-2 leading-relaxed">
                        {box.description || 'Handcrafted partition presentation box.'}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 pt-3 border-t border-[#E3DBCD]/60 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-[#526372] font-mono truncate">
                      ID: {box.id}
                    </span>
                    <div className="flex items-center space-x-1.5 shrink-0">
                      {boxPolicy === 'tracked' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateShahiMixBox({
                                ...box,
                                inventoryPolicy: 'tracked',
                                stock: boxStock + 10,
                                inStock: true,
                              });
                              setShahiMixFeedback({
                                type: 'success',
                                text: `Added +10 stock to ${box.name}`,
                              });
                            } catch (err) {
                              setShahiMixFeedback({
                                type: 'error',
                                text:
                                  err instanceof Error
                                    ? err.message
                                    : 'Failed to restock box.',
                              });
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F354D] text-white text-[10px] font-bold hover:bg-[#0A2536] cursor-pointer"
                        >
                          +10
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBox(box);
                          setBoxForm({
                            name: box.name,
                            urduName: box.urduName || '',
                            capacity: box.capacity === 6 ? 6 : 4,
                            basePrice: box.basePrice,
                            image: box.image,
                            description: box.description,
                            inStock: box.inStock !== false,
                            inventoryPolicy: boxPolicy,
                            stock: boxStock,
                          });
                          setMediaUploadStatus(null);
                          setIsBoxModalOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] text-xs font-bold flex items-center space-x-1 cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRequestConfirm({
                            title: 'Delete Box Style',
                            description: `Remove box option "${box.name}" from the Gift Box builder?`,
                            confirmLabel: 'Delete Box',
                            tone: 'danger',
                            action: async () => {
                              await deleteShahiMixBox(box.id);
                              setShahiMixFeedback({
                                type: 'success',
                                text: `Deleted box style ${box.name}`,
                              });
                            },
                          })
                        }
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                        title="Delete Box Style"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Ingredient Create/Edit Modal */}
      {isIngredientModalOpen && (
        <div
          ref={ingredientModalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ing-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeIngredientModal();
            }
          }}
          className="fixed inset-0 z-50 overflow-y-auto bg-[#0A2536]/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E3DBCD] overflow-hidden my-8">
            <div className="p-6 border-b border-[#E3DBCD] flex items-center justify-between bg-[#FAF7F1]">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-[#8A6123] font-bold">
                  Custom Shahi Mix
                </span>
                <h2 id="ing-modal-title" className="font-serif text-xl font-bold text-[#0F354D] mt-0.5">
                  {editingIngredient ? `Edit ${editingIngredient.name}` : 'Add Shahi Mix Ingredient'}
                </h2>
              </div>
              <button
                type="button"
                data-autofocus="true"
                onClick={closeIngredientModal}
                aria-label="Close ingredient modal"
                className="p-2 rounded-lg hover:bg-[#F1ECE2] text-[#526372] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!ingredientForm.name.trim()) return;

                const ingPayload: ShahiMixIngredient = {
                  id: editingIngredient ? editingIngredient.id : `ing-${Date.now()}`,
                  name: ingredientForm.name.trim(),
                  image: ingredientForm.image.trim() || LOCAL_FALLBACK_IMAGES.mixed,
                  inStock: ingredientForm.inStock,
                  inventoryPolicy: ingredientForm.inventoryPolicy,
                  ...(ingredientForm.inventoryPolicy === 'tracked'
                    ? { stockGrams: Math.max(0, Number(ingredientForm.stockGrams) || 0) }
                    : {}),
                  portions: [
                    { id: `p10-${Date.now()}`, weight: '10g', weightGrams: 10, price: ingredientForm.price10g },
                    { id: `p50-${Date.now()}`, weight: '50g', weightGrams: 50, price: ingredientForm.price50g },
                    { id: `p100-${Date.now()}`, weight: '100g', weightGrams: 100, price: ingredientForm.price100g },
                    { id: `p250-${Date.now()}`, weight: '250g', weightGrams: 250, price: ingredientForm.price250g },
                    { id: `p500-${Date.now()}`, weight: '500g', weightGrams: 500, price: ingredientForm.price500g },
                    { id: `p1kg-${Date.now()}`, weight: '1kg', weightGrams: 1000, price: ingredientForm.price1kg },
                  ],
                };

                if (editingIngredient) {
                  await updateShahiMixIngredient(ingPayload);
                  setShahiMixFeedback({ type: 'success', text: `Updated ${ingPayload.name}.` });
                } else {
                  await addShahiMixIngredient(ingPayload);
                  setShahiMixFeedback({
                    type: 'success',
                    text: `Added ${ingPayload.name} to Shahi Mix ingredient pool.`,
                  });
                }
                resetSessionUploads();
                setIsIngredientModalOpen(false);
              }}
              className="p-6 space-y-4 text-xs"
            >
              <div>
                <label htmlFor="ing-name" className="font-bold text-[#15222E] block mb-1">
                  Ingredient Name *
                </label>
                <input
                  id="ing-name"
                  type="text"
                  required
                  placeholder="e.g. Royal Pine Nuts"
                  value={ingredientForm.name}
                  onChange={(e) => setIngredientForm({ ...ingredientForm, name: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="ing-img" className="font-bold text-[#15222E] block mb-1">
                  Image URL or IONOS Upload
                </label>
                <div className="flex flex-wrap gap-2 items-center">
                  <input
                    id="ing-img"
                    type="text"
                    placeholder="https://... or /uploads/products/..."
                    value={ingredientForm.image}
                    onChange={(e) =>
                      setIngredientForm({ ...ingredientForm, image: e.target.value })
                    }
                    className="flex-1 min-w-[200px] p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white font-mono text-[11px]"
                  />
                  <label className="px-3 py-2.5 rounded-xl bg-[#0F354D] hover:bg-[#0A2536] text-white font-bold text-[11px] flex items-center space-x-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingMediaTarget === 'ingredient' ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingMediaTarget !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void uploadCatalogImageFile(file, {
                          target: 'ingredient',
                          label: ingredientForm.name || 'ingredient',
                          previousUrl: ingredientForm.image,
                          docId: editingIngredient?.id,
                          onUploaded: (url) =>
                            setIngredientForm((prev) => ({ ...prev, image: url })),
                        });
                      }}
                    />
                  </label>
                </div>
                {mediaUploadStatus && (
                  <p
                    className={`text-[10px] mt-1 font-medium ${
                      mediaUploadStatus.type === 'error' ? 'text-rose-700' : 'text-[#366C26]'
                    }`}
                  >
                    {mediaUploadStatus.text}
                  </p>
                )}
              </div>

              <div>
                <label className="font-bold text-[#0F354D] block mb-2">
                  Portion Weight Prices (PKR) *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  {(
                    [
                      ['10g', 'price10g'],
                      ['50g', 'price50g'],
                      ['100g', 'price100g'],
                      ['250g', 'price250g'],
                      ['500g', 'price500g'],
                      ['1kg', 'price1kg'],
                    ] as const
                  ).map(([label, key]) => (
                    <div key={key}>
                      <span className="text-[10px] text-[#526372] font-bold block mb-1">
                        {label}
                      </span>
                      <input
                        type="number"
                        required
                        min={1}
                        value={ingredientForm[key]}
                        onChange={(e) =>
                          setIngredientForm({
                            ...ingredientForm,
                            [key]: Number(e.target.value),
                          })
                        }
                        className="w-full p-2 rounded-lg border border-[#E3DBCD] bg-[#FAF7F1] text-center font-bold text-xs tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="font-bold text-[#15222E] block mb-1">Inventory Policy *</label>
                  <select
                    value={ingredientForm.inventoryPolicy}
                    onChange={(e) =>
                      setIngredientForm({
                        ...ingredientForm,
                        inventoryPolicy: e.target.value as 'tracked' | 'unlimited',
                      })
                    }
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-semibold"
                  >
                    <option value="tracked">Tracked (Gram Stock)</option>
                    <option value="unlimited">Unlimited</option>
                  </select>
                </div>

                {ingredientForm.inventoryPolicy === 'tracked' && (
                  <div>
                    <label className="font-bold text-[#15222E] block mb-1">
                      Available Stock (g) *
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={ingredientForm.stockGrams}
                      onChange={(e) =>
                        setIngredientForm({
                          ...ingredientForm,
                          stockGrams: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-bold tabular-nums"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center space-x-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={ingredientForm.inStock}
                  onChange={(e) =>
                    setIngredientForm({ ...ingredientForm, inStock: e.target.checked })
                  }
                  className="rounded text-[#0F354D]"
                />
                <span className="font-semibold text-[#15222E]">
                  Available in Stock for Custom Boxes
                </span>
              </label>

              <div className="pt-3 border-t border-[#E3DBCD] flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    cleanupSessionDrafts();
                    setIsIngredientModalOpen(false);
                  }}
                  className="px-4 py-2 bg-white border border-[#E3DBCD] text-[#15222E] font-bold rounded-xl cursor-pointer hover:bg-[#F1ECE2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white font-bold rounded-xl shadow-xs cursor-pointer"
                >
                  {editingIngredient ? 'Update Ingredient' : 'Save Ingredient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Box Create/Edit Modal */}
      {isBoxModalOpen && (
        <div
          ref={boxModalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="box-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeBoxModal();
            }
          }}
          className="fixed inset-0 z-50 overflow-y-auto bg-[#0A2536]/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E3DBCD] overflow-hidden my-8">
            <div className="p-6 border-b border-[#E3DBCD] flex items-center justify-between bg-[#FAF7F1]">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-[#8A6123] font-bold">
                  Custom Packaging
                </span>
                <h2 id="box-modal-title" className="font-serif text-xl font-bold text-[#0F354D] mt-0.5">
                  {editingBox ? `Edit ${editingBox.name}` : 'Add Luxury Box Style'}
                </h2>
              </div>
              <button
                type="button"
                data-autofocus="true"
                onClick={closeBoxModal}
                aria-label="Close box modal"
                className="p-2 rounded-lg hover:bg-[#F1ECE2] text-[#526372] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!boxForm.name.trim()) return;

                const boxPayload: ShahiMixBox = {
                  id: editingBox ? editingBox.id : `box-${Date.now()}`,
                  name: boxForm.name.trim(),
                  urduName: boxForm.urduName.trim() || boxForm.name.trim(),
                  capacity: Number(boxForm.capacity) as 4 | 6,
                  basePrice: Number(boxForm.basePrice),
                  image: boxForm.image.trim() || LOCAL_FALLBACK_IMAGES['gift-boxes'],
                  description: boxForm.description.trim() || 'Handcrafted presentation box.',
                  inStock: boxForm.inStock,
                  inventoryPolicy: boxForm.inventoryPolicy,
                  ...(boxForm.inventoryPolicy === 'tracked'
                    ? { stock: Math.max(0, Number(boxForm.stock) || 0) }
                    : {}),
                };

                if (editingBox) {
                  await updateShahiMixBox(boxPayload);
                  setShahiMixFeedback({
                    type: 'success',
                    text: `Updated packaging style ${boxPayload.name}`,
                  });
                } else {
                  await addShahiMixBox(boxPayload);
                  setShahiMixFeedback({
                    type: 'success',
                    text: `Added packaging style ${boxPayload.name}`,
                  });
                }
                resetSessionUploads();
                setIsBoxModalOpen(false);
              }}
              className="p-6 space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="box-name" className="font-bold text-[#15222E] block mb-1">
                    Box Style Name *
                  </label>
                  <input
                    id="box-name"
                    type="text"
                    required
                    placeholder="e.g. Regal Octagon Box"
                    value={boxForm.name}
                    onChange={(e) => setBoxForm({ ...boxForm, name: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="box-urdu" className="font-bold text-[#15222E] block mb-1">
                    Urdu / Heritage Title
                  </label>
                  <input
                    id="box-urdu"
                    type="text"
                    value={boxForm.urduName}
                    onChange={(e) => setBoxForm({ ...boxForm, urduName: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="box-cap" className="font-bold text-[#15222E] block mb-1">
                    Partition Capacity *
                  </label>
                  <select
                    id="box-cap"
                    value={boxForm.capacity}
                    onChange={(e) =>
                      setBoxForm({ ...boxForm, capacity: Number(e.target.value) as 4 | 6 })
                    }
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-bold"
                  >
                    <option value={4}>4 Compartments / Slots</option>
                    <option value={6}>6 Compartments / Slots</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="box-price" className="font-bold text-[#15222E] block mb-1">
                    Base Box Price (PKR) *
                  </label>
                  <input
                    id="box-price"
                    type="number"
                    required
                    min={0}
                    value={boxForm.basePrice}
                    onChange={(e) => setBoxForm({ ...boxForm, basePrice: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="box-img" className="font-bold text-[#15222E] block mb-1">
                  Box Image URL or IONOS Upload
                </label>
                <div className="flex flex-wrap gap-2 items-center">
                  <input
                    id="box-img"
                    type="text"
                    placeholder="https://... or /uploads/products/..."
                    value={boxForm.image}
                    onChange={(e) => setBoxForm({ ...boxForm, image: e.target.value })}
                    className="flex-1 min-w-[200px] p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white font-mono text-[11px]"
                  />
                  <label className="px-3 py-2.5 rounded-xl bg-[#0F354D] hover:bg-[#0A2536] text-white font-bold text-[11px] flex items-center space-x-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingMediaTarget === 'box' ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingMediaTarget !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void uploadCatalogImageFile(file, {
                          target: 'box',
                          label: boxForm.name || 'shahi-box',
                          previousUrl: boxForm.image,
                          docId: editingBox?.id,
                          onUploaded: (url) => setBoxForm((prev) => ({ ...prev, image: url })),
                        });
                      }}
                    />
                  </label>
                </div>
                {mediaUploadStatus && (
                  <p
                    className={`text-[10px] mt-1 font-medium ${
                      mediaUploadStatus.type === 'error' ? 'text-rose-700' : 'text-[#366C26]'
                    }`}
                  >
                    {mediaUploadStatus.text}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="box-desc" className="font-bold text-[#15222E] block mb-1">
                  Short Description
                </label>
                <textarea
                  id="box-desc"
                  rows={2}
                  value={boxForm.description}
                  onChange={(e) => setBoxForm({ ...boxForm, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-[#15222E] block mb-1">Inventory Policy *</label>
                  <select
                    value={boxForm.inventoryPolicy}
                    onChange={(e) =>
                      setBoxForm({
                        ...boxForm,
                        inventoryPolicy: e.target.value as 'tracked' | 'unlimited',
                      })
                    }
                    className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-semibold"
                  >
                    <option value="tracked">Tracked (Box Count)</option>
                    <option value="unlimited">Unlimited</option>
                  </select>
                </div>

                {boxForm.inventoryPolicy === 'tracked' && (
                  <div>
                    <label className="font-bold text-[#15222E] block mb-1">Box Stock Qty *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={boxForm.stock}
                      onChange={(e) =>
                        setBoxForm({
                          ...boxForm,
                          stock: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-bold tabular-nums"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={boxForm.inStock}
                  onChange={(e) => setBoxForm({ ...boxForm, inStock: e.target.checked })}
                  className="rounded text-[#0F354D]"
                />
                <span className="font-semibold text-[#15222E]">In Stock for Custom Orders</span>
              </label>

              <div className="pt-3 border-t border-[#E3DBCD] flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    cleanupSessionDrafts();
                    setIsBoxModalOpen(false);
                  }}
                  className="px-4 py-2 bg-white border border-[#E3DBCD] text-[#15222E] font-bold rounded-xl cursor-pointer hover:bg-[#F1ECE2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white font-bold rounded-xl shadow-xs cursor-pointer"
                >
                  {editingBox ? 'Update Box Style' : 'Save Box Style'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
