import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0A2536]/60 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
    >
      <div className="absolute inset-0" onClick={() => !busy && onCancel()} />
      <div className="relative z-10 w-full max-w-md bg-white border border-[#E3DBCD] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#FAF7F1] border-b border-[#E3DBCD] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 ${
                tone === 'danger' ? 'text-rose-700' : 'text-[#0F354D]'
              }`}
            />
            <h3 id="confirm-dialog-title" className="font-serif text-xl font-semibold text-[#0F354D]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="p-1.5 rounded-lg text-[#526372] hover:text-[#15222E] hover:bg-[#F1ECE2] transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          <p id="confirm-dialog-desc" className="text-sm text-[#526372] leading-relaxed">
            {description}
          </p>
        </div>

        <div className="px-6 py-4 bg-[#FAF7F1] border-t border-[#E3DBCD] flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#15222E] bg-white border border-[#E3DBCD] rounded-xl hover:bg-[#F1ECE2] transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-5 py-2 text-xs font-bold uppercase tracking-wider text-white rounded-xl transition-colors cursor-pointer disabled:opacity-50 ${
              tone === 'danger'
                ? 'bg-rose-700 hover:bg-rose-800'
                : 'bg-[#0F354D] hover:bg-[#0A2536]'
            }`}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
