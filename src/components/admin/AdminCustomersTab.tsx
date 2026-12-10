import React, { useMemo } from 'react';
import { Order } from '../../types';
import { Phone, MapPin } from 'lucide-react';

interface AdminCustomersTabProps {
  orders: Order[];
  onViewCustomerOrders: (customerPhone: string) => void;
}

export const AdminCustomersTab: React.FC<AdminCustomersTabProps> = ({
  orders,
  onViewCustomerOrders,
}) => {
  const uniqueCustomers = useMemo(() => {
    const customerMap: Record<
      string,
      {
        phone: string;
        name: string;
        city: string;
        ordersCount: number;
        totalSpent: number;
        lastOrderDate: string;
      }
    > = {};

    orders.forEach((order) => {
      if (!customerMap[order.customerPhone]) {
        customerMap[order.customerPhone] = {
          phone: order.customerPhone,
          name: order.customerName,
          city: order.city,
          ordersCount: 0,
          totalSpent: 0,
          lastOrderDate: order.createdAt,
        };
      }

      const cust = customerMap[order.customerPhone];
      cust.ordersCount += 1;
      cust.totalSpent += order.totalAmount;
      if (new Date(order.createdAt) > new Date(cust.lastOrderDate)) {
        cust.lastOrderDate = order.createdAt;
      }
    });

    return Object.values(customerMap).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders]);

  return (
    <div className="py-4 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="font-serif text-xl font-bold text-[#0F354D]">
          Customer Directory &amp; Lifetime Value
        </h2>
        <div className="text-xs text-[#526372] tabular-nums">
          Unique Customers: <strong className="text-[#15222E]">{uniqueCustomers.length}</strong>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-xs min-w-[700px]">
            <thead>
              <tr className="bg-[#FAF7F1] border-b border-[#E3DBCD] text-left text-[#526372] uppercase text-[10px] font-bold">
                <th className="p-4">Customer Name</th>
                <th className="p-4">Contact Info</th>
                <th className="p-4 text-center">Orders</th>
                <th className="p-4">Total Revenue (LTV)</th>
                <th className="p-4">Last Order</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DBCD]/60">
              {uniqueCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#526372]">
                    No customer records derived from loaded orders yet.
                  </td>
                </tr>
              ) : (
                uniqueCustomers.map((cust) => (
                  <tr key={cust.phone} className="hover:bg-[#FAF7F1]/70 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-lg bg-[#FAF7F1] border border-[#E3DBCD] flex items-center justify-center font-bold text-[#0F354D]">
                          {cust.name.charAt(0)}
                        </div>
                        <span className="font-bold text-[#15222E]">{cust.name}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="space-y-0.5">
                        <span className="flex items-center space-x-1.5 tabular-nums text-[#15222E]">
                          <Phone className="w-3 h-3 text-[#526372]" />
                          <span>{cust.phone}</span>
                        </span>
                        <span className="flex items-center space-x-1.5 text-[#526372]">
                          <MapPin className="w-3 h-3" />
                          <span>{cust.city}</span>
                        </span>
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <span className="px-2.5 py-0.5 rounded bg-[#FAF7F1] border border-[#E3DBCD] text-[#0F354D] font-bold tabular-nums">
                        {cust.ordersCount}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="font-serif font-bold text-[#0F354D] text-sm tabular-nums">
                        Rs. {cust.totalSpent.toLocaleString()}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-[11px] text-[#526372] tabular-nums">
                        {new Date(cust.lastOrderDate).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => onViewCustomerOrders(cust.phone)}
                        className="px-3 py-1.5 rounded-lg border border-[#E3DBCD] hover:bg-[#FAF7F1] text-[#0F354D] text-[11px] font-bold transition-all cursor-pointer"
                      >
                        View Order History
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
