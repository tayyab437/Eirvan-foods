import React, { useState, useMemo } from 'react';
import { Product } from '../../types';
import { LOCAL_FALLBACK_IMAGES, getCategoryFallbackImage, handleImageError } from '../../utils/imageFallback';
import { Search, Filter, Eye, Layers, Plus, Edit, Trash2, Users } from 'lucide-react';
import { ConfirmRequest } from './adminTypes';

interface AdminProductsTabProps {
  products: Product[];
  onManageCategories: () => void;
  onCreateProduct: (blank: Product) => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => Promise<void>;
  onRequestConfirm: (req: ConfirmRequest) => void;
  onError: (message: string) => void;
}

export const AdminProductsTab: React.FC<AdminProductsTabProps> = ({
  products,
  onManageCategories,
  onCreateProduct,
  onEditProduct,
  onDeleteProduct,
  onRequestConfirm,
  onError,
}) => {
  const [productSearch, setProductSearch] = useState('');
  const [productSort, setProductSort] = useState<'default' | 'views-desc' | 'views-asc' | 'stock-low'>('default');

  const filteredProducts = useMemo(() => {
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
          p.categoryLabel.toLowerCase().includes(productSearch.toLowerCase())
      )
      .sort((a, b) => {
        if (productSort === 'views-desc') return (b.viewCount || 0) - (a.viewCount || 0);
        if (productSort === 'views-asc') return (a.viewCount || 0) - (b.viewCount || 0);
        if (productSort === 'stock-low') {
          const stockA = a.variants.reduce((acc, v) => acc + v.stock, 0);
          const stockB = b.variants.reduce((acc, v) => acc + v.stock, 0);
          return stockA - stockB;
        }
        return 0;
      });
  }, [products, productSearch, productSort]);

  const totalCatalogViews = useMemo(
    () => products.reduce((acc, p) => acc + (p.viewCount || 0), 0),
    [products]
  );

  const handleOpenBlankProduct = () => {
    const blank: Product = {
      id: `prod-${Date.now()}`,
      name: '',
      urduName: '',
      slug: '',
      category: 'nuts',
      categoryLabel: 'Premium Nuts',
      shortDescription: 'Fresh mountain harvest from Pakistan.',
      description: 'Detailed nutritional and origin description.',
      origin: 'Gilgit-Baltistan, Pakistan',
      packaging: 'Airtight Vacuum Jar',
      shelfLife: '12 Months',
      imageUrl: LOCAL_FALLBACK_IMAGES.mixed,
      galleryImages: [],
      variants: [
        {
          id: `v-${Date.now()}-1`,
          weight: '250g',
          sku: 'ZDS-NEW-250',
          price: 1500,
          stock: 25,
        },
      ],
      featured: false,
      bestSeller: false,
      rating: 5.0,
      reviewCount: 0,
      nutritionFacts: {
        servingSize: '30g',
        calories: 160,
        protein: '5.0g',
        healthyFats: '14.0g',
        carbs: '8.0g',
        fiber: '2.5g',
        minerals: 'Potassium, Zinc, Iron',
      },
      healthBenefits: ['Heart health', 'Daily vitality'],
      inStock: true,
      viewCount: 0,
    };
    onCreateProduct(blank);
  };

  return (
    <div className="py-4 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#526372] absolute left-3 top-2.5" />
            <input
              type="text"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search catalog by name or category..."
              aria-label="Search products"
              className="w-full text-xs pl-9 pr-3 py-2 bg-white rounded-xl border border-[#E3DBCD] text-[#15222E]"
            />
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            <Filter className="w-3.5 h-3.5 text-[#526372]" />
            <select
              value={productSort}
              onChange={(e) => setProductSort(e.target.value as typeof productSort)}
              aria-label="Sort products"
              className="text-xs py-2 px-2.5 bg-white rounded-xl border border-[#E3DBCD] text-[#15222E]"
            >
              <option value="default">Sort by Default</option>
              <option value="views-desc">Most Visited First</option>
              <option value="views-asc">Least Visited</option>
              <option value="stock-low">Lowest Stock First</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden md:flex items-center space-x-1.5 px-3 py-1.5 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl text-xs text-[#15222E] tabular-nums">
            <Eye className="w-3.5 h-3.5 text-[#0F354D]" />
            <span>Catalog Views:</span>
            <span className="font-bold text-[#0F354D]">{totalCatalogViews.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onManageCategories}
            className="px-3.5 py-2 bg-white border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] text-xs font-bold rounded-xl flex items-center space-x-1.5 cursor-pointer"
          >
            <Layers className="w-4 h-4 text-[#8A6123]" />
            <span>Manage Categories</span>
          </button>

          <button
            type="button"
            onClick={handleOpenBlankProduct}
            className="px-4 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold rounded-xl flex items-center space-x-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Product</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-xs min-w-[740px]">
            <thead>
              <tr className="bg-[#FAF7F1] border-b border-[#E3DBCD] text-left text-[#526372] uppercase text-[10px]">
                <th className="p-3.5">Product</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5">Variants &amp; Prices</th>
                <th className="p-3.5">Total Stock</th>
                <th className="p-3.5">User Visits</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DBCD]/60">
              {filteredProducts.map((p) => {
                const totalStock = p.variants.reduce((a, v) => a + v.stock, 0);
                const visits = p.viewCount || 0;
                return (
                  <tr key={p.id} className="hover:bg-[#FAF7F1]/60 transition-colors">
                    <td className="p-3.5">
                      <div className="flex items-center space-x-3">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          width={40}
                          height={40}
                          decoding="async"
                          onError={(e) => handleImageError(e, getCategoryFallbackImage(p.category))}
                          className="w-10 h-10 rounded-lg object-cover border border-[#E3DBCD] shrink-0"
                        />
                        <div>
                          <span className="font-bold text-[#15222E] block">{p.name}</span>
                          <span className="text-[11px] text-[#8A6123]">{p.origin}</span>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 font-medium text-[#526372]">{p.categoryLabel}</td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {p.variants.map((v) => (
                          <span
                            key={v.id}
                            className="inline-block px-2 py-0.5 rounded bg-[#FAF7F1] border border-[#E3DBCD] text-[10px] tabular-nums"
                          >
                            <strong>{v.weight}:</strong> Rs.{' '}
                            {(v.salePrice || v.price).toLocaleString()} ({v.stock} left)
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3.5 tabular-nums">
                      <span
                        className={`font-bold ${
                          totalStock < 15 ? 'text-rose-700' : 'text-[#366C26]'
                        }`}
                      >
                        {totalStock} units
                      </span>
                    </td>
                    <td className="p-3.5">
                      <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F1] border border-[#E3DBCD] text-[#15222E] tabular-nums">
                        <Users className="w-3 h-3 text-[#0F354D]" />
                        <span className="font-bold text-[11px]">{visits.toLocaleString()}</span>
                        <span className="text-[10px] text-[#526372]">views</span>
                      </div>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          type="button"
                          onClick={() => onEditProduct(p)}
                          className="p-1.5 rounded-lg border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] cursor-pointer"
                          title="Edit product"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onRequestConfirm({
                              title: 'Archive Product',
                              description: `Remove "${p.name}" from the active catalog?`,
                              confirmLabel: 'Archive Product',
                              tone: 'danger',
                              action: async () => {
                                try {
                                  await onDeleteProduct(p.id);
                                } catch (err) {
                                  onError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Unable to archive product.'
                                  );
                                }
                              },
                            })
                          }
                          className="p-1.5 rounded-lg border border-[#E3DBCD] hover:bg-rose-50 text-rose-700 cursor-pointer"
                          title="Archive product"
                          aria-label={`Archive ${p.name}`}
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
  );
};
