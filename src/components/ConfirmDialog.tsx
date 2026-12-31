import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="df-glass w-full max-w-md rounded-2xl border shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-900/10 px-5 py-4 dark:border-white/12">
          <div className="flex items-center gap-2.5">
            {destructive && (
              <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 dark:text-rose-400" />
            )}
            <h3
              id="confirm-dialog-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-900/8 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="px-5 py-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
          {description}
        </p>

        <div className="flex items-center justify-end gap-2.5 rounded-b-2xl border-t border-slate-900/10 bg-white/35 px-5 py-3 dark:border-white/12 dark:bg-slate-950/30">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-300/80 bg-white/70 px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-white dark:border-white/20 dark:bg-white/8 dark:text-slate-100 dark:hover:bg-white/15 whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap disabled:opacity-60 ${
              destructive
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-[#0F9D81] hover:bg-[#0D8A72]'
            }`}
          >
            {busy ? 'Đang xử lý...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
