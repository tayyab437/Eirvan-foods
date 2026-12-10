import React from 'react';
import { WholesaleInquiry } from '../../types';
import { buildSafeCsv } from '../../utils/csvExport';
import { Download, Calendar, Phone, Mail, MessageSquare, Trash2 } from 'lucide-react';
import { ConfirmRequest, triggerDownloadFile } from './adminTypes';

interface AdminWholesaleTabProps {
  inquiries: WholesaleInquiry[];
  pagination: { hasMore: boolean; loadingMore: boolean };
  onUpdateStatus: (inquiryId: string, status: WholesaleInquiry['status']) => Promise<void>;
  onDeleteInquiry: (inquiryId: string) => Promise<void>;
  onLoadMore: () => Promise<void> | void;
  onRequestConfirm: (req: ConfirmRequest) => void;
}

export const AdminWholesaleTab: React.FC<AdminWholesaleTabProps> = ({
  inquiries,
  pagination,
  onUpdateStatus,
  onDeleteInquiry,
  onLoadMore,
  onRequestConfirm,
}) => {
  const handleExportLeads = () => {
    const headers = ['Company', 'Contact', 'Type', 'Quantity', 'Phone', 'Email', 'Status', 'Date'];
    const rows = inquiries.map((w) => [
      w.companyName,
      w.contactName,
      w.inquiryType,
      w.estimatedQuantity,
      w.phone,
      w.email,
      w.status,
      new Date(w.createdAt).toLocaleDateString(),
    ]);
    const csv = buildSafeCsv(headers, rows);
    triggerDownloadFile(
      csv,
      `wholesale_leads_${new Date().toISOString().split('T')[0]}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  return (
    <div className="py-4 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl font-bold text-[#0F354D]">
            Wholesale &amp; Corporate Inquiries
          </h2>
          <p className="text-xs text-[#526372]">
            Manage bulk orders, corporate gifting leads, and wedding event inquiries.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportLeads}
          className="px-4 py-2 bg-white border border-[#E3DBCD] text-[#0F354D] text-xs font-bold rounded-xl flex items-center space-x-2 hover:bg-[#F1ECE2] cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Export Leads CSV</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-xs min-w-[900px] border-collapse">
            <thead>
              <tr className="bg-[#FAF7F1] border-b border-[#E3DBCD] text-left text-[#526372] uppercase text-[10px] font-bold">
                <th className="p-4 border-r border-[#E3DBCD]">Lead Date</th>
                <th className="p-4 border-r border-[#E3DBCD]">Company &amp; Contact</th>
                <th className="p-4 border-r border-[#E3DBCD]">Type</th>
                <th className="p-4 border-r border-[#E3DBCD]">Requirements</th>
                <th className="p-4 border-r border-[#E3DBCD]">Contact Info</th>
                <th className="p-4 border-r border-[#E3DBCD]">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DBCD]/60">
              {inquiries.length > 0 ? (
                inquiries.map((inquiry) => (
                  <tr key={inquiry.id} className="hover:bg-[#FAF7F1]/60 transition-colors">
                    <td className="p-4 border-r border-[#E3DBCD]/40 font-mono text-[#526372] tabular-nums">
                      {new Date(inquiry.createdAt).toLocaleDateString()}
                      <br />
                      {new Date(inquiry.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="p-4 border-r border-[#E3DBCD]/40">
                      <div className="font-bold text-[#0F354D]">{inquiry.companyName}</div>
                      <div className="text-[#526372]">{inquiry.contactName}</div>
                    </td>
                    <td className="p-4 border-r border-[#E3DBCD]/40">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          inquiry.inquiryType === 'Corporate Gifting'
                            ? 'bg-purple-100 text-purple-800'
                            : inquiry.inquiryType === 'Wholesale Purchase'
                            ? 'bg-blue-100 text-blue-800'
                            : inquiry.inquiryType === 'Wedding Favors'
                            ? 'bg-pink-100 text-pink-800'
                            : 'bg-[#FAF7F1] text-[#15222E]'
                        }`}
                      >
                        {inquiry.inquiryType}
                      </span>
                    </td>
                    <td className="p-4 border-r border-[#E3DBCD]/40">
                      <div className="font-semibold text-[#15222E]">
                        Qty: {inquiry.estimatedQuantity}
                      </div>
                      {inquiry.eventDate && (
                        <div className="text-[10px] text-[#526372] mt-1 flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3 h-3" />{' '}
                          {new Date(inquiry.eventDate).toLocaleDateString()}
                        </div>
                      )}
                      <div
                        className="mt-1.5 text-[#526372] line-clamp-2 italic"
                        title={inquiry.message}
                      >
                        &ldquo;{inquiry.message}&rdquo;
                      </div>
                    </td>
                    <td className="p-4 border-r border-[#E3DBCD]/40">
                      <div className="flex flex-col gap-1.5">
                        <a
                          href={`tel:${inquiry.phone}`}
                          className="flex items-center gap-1.5 text-[#0F354D] font-bold hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3" /> {inquiry.phone}
                        </a>
                        <a
                          href={`mailto:${inquiry.email}`}
                          className="flex items-center gap-1.5 text-[#526372] hover:text-[#0F354D]"
                        >
                          <Mail className="w-3 h-3" /> {inquiry.email}
                        </a>
                      </div>
                    </td>
                    <td className="p-4 border-r border-[#E3DBCD]/40">
                      <select
                        value={inquiry.status}
                        aria-label={`Lead status for ${inquiry.companyName}`}
                        onChange={(e) =>
                          void onUpdateStatus(
                            inquiry.id,
                            e.target.value as WholesaleInquiry['status']
                          )
                        }
                        className={`w-full text-[10px] font-bold px-2 py-1.5 rounded-lg border outline-hidden ${
                          inquiry.status === 'New'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : inquiry.status === 'Contacted'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : inquiry.status === 'Quoted'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : inquiry.status === 'Converted'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-[#FAF7F1] text-[#15222E] border-[#E3DBCD]'
                        }`}
                      >
                        <option value="New">NEW</option>
                        <option value="Contacted">CONTACTED</option>
                        <option value="Quoted">QUOTED</option>
                        <option value="Converted">CONVERTED</option>
                        <option value="Closed">CLOSED</option>
                      </select>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={`https://wa.me/${inquiry.phone.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-[#478A33] hover:bg-emerald-100"
                          title="WhatsApp Client"
                          aria-label={`Message ${inquiry.companyName} on WhatsApp`}
                        >
                          <MessageSquare className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            onRequestConfirm({
                              title: 'Delete Wholesale Inquiry',
                              description: `Delete inquiry from "${inquiry.companyName}"?`,
                              confirmLabel: 'Delete Inquiry',
                              tone: 'danger',
                              action: () => onDeleteInquiry(inquiry.id),
                            })
                          }
                          className="p-1.5 rounded-lg border border-[#E3DBCD] hover:bg-rose-50 hover:text-rose-700 text-[#526372] cursor-pointer"
                          title="Delete Inquiry"
                          aria-label={`Delete inquiry from ${inquiry.companyName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-[#526372]">
                    No wholesale inquiries found yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pagination.hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => void onLoadMore()}
            disabled={pagination.loadingMore}
            className="px-5 py-2.5 bg-white border border-[#E3DBCD] hover:bg-[#F1ECE2] text-[#0F354D] text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
          >
            {pagination.loadingMore ? 'Loading More Leads...' : 'Load More Wholesale Leads'}
          </button>
        </div>
      )}
    </div>
  );
};
