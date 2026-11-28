import { X } from 'lucide-react';
import { cx } from '../lib/ui.js';

/** Minimal accessible modal shell (overlay + card + close). */
export default function Modal({ open, onClose, title, children, wide = false }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink-950/60 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-ink-100 bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6">
          <h2 className="text-[17px] font-bold text-ink-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-ink-200 p-1.5 text-ink-400 transition hover:text-ink-700"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
        <div className="px-4 py-4 sm:px-6 sm:py-5">{children}</div>
      </div>
    </div>
  );
}
