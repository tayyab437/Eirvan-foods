import React from 'react';
import { Product } from '../../types';
import { AlertTriangle } from 'lucide-react';

interface AdminInventoryTabProps {
  products: Product[];
  onQuickRestock: (product: Product, variantId: string) => Promise<void>;
}

export const AdminInventoryTab: React.FC<AdminInventoryTabProps> = ({
  products,
  onQuickRestock,
}) => {
  return (
    <div className="py-4 space-y-6">
      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center space-x-2">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          Real-time stock audit prevents overselling. Stock decreases automatically when orders are confirmed.
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-xs min-w-[550px]">
            <thead>
              <tr className="bg-[#FAF7F1] border-b border-[#E3DBCD] text-left text-[#526372] uppercase text-[10px]">
                <th className="p-3">Product Name</th>
                <th className="p-3">SKU</th>
                <th className="p-3">Variant Weight</th>
                <th className="p-3">Current Stock</th>
                <th className="p-3 text-right">Quick Restock (+10)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DBCD]/60">
              {products.flatMap((p) =>
                p.variants.map((v) => (
                  <tr key={v.id} className="hover:bg-[#FAF7F1]/70">
                    <td className="p-3 font-bold text-[#15222E]">{p.name}</td>
                    <td className="p-3 text-[#526372] tabular-nums">{v.sku}</td>
                    <td className="p-3 text-[#15222E]">{v.weight}</td>
                    <td className="p-3">
                      <span
                        className={`font-bold px-2 py-0.5 rounded tabular-nums ${
                          v.stock < 10
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-[#478A33]/15 text-[#366C26]'
                        }`}
                      >
                        {v.stock} units
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onQuickRestock(p, v.id)}
                        className="px-3 py-1 bg-[#0F354D] text-white text-[11px] font-bold rounded-lg hover:bg-[#0A2536] cursor-pointer"
                      >
                        +10 Units
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
