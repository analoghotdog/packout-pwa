import { Printer } from 'lucide-react';
import Modal from './Modal.jsx';
import { createChecklist } from '../lib/checklist.js';

export default function ChecklistExportModal({
  open,
  onClose,
  db,
  activeMode,
  onPrint,
}) {
  if (!open) return null;
  const allCount = createChecklist(db).count;
  const modeCount = activeMode ? createChecklist(db, { modeId: activeMode.id }).count : 0;

  return (
    <Modal open={open} onClose={onClose} title="Print checklist">
      <p className="text-[13px] leading-relaxed text-ink-500">
        Print a paper checklist or choose “Save as PDF” in your browser. This won’t change your trip or packing status.
      </p>
      <div className="mt-4 grid gap-2">
        <button
          type="button"
          onClick={() => onPrint({ title: 'All items', options: {} })}
          className="flex items-center justify-between gap-3 rounded-xl border border-ink-200 px-4 py-3 text-left transition hover:border-sky-300 hover:bg-sky-50"
        >
          <span className="flex items-center gap-2 text-[13px] font-semibold text-ink-800">
            <Printer size={15} />
            All items
          </span>
          <span className="text-[11px] text-ink-400">{allCount} items</span>
        </button>
        {activeMode && !activeMode.isAll ? (
          <button
            type="button"
            onClick={() => onPrint({ title: `${activeMode.name} checklist`, options: { modeId: activeMode.id } })}
            className="flex items-center justify-between gap-3 rounded-xl border border-ink-200 px-4 py-3 text-left transition hover:border-sky-300 hover:bg-sky-50"
          >
            <span className="flex items-center gap-2 text-[13px] font-semibold text-ink-800">
              <Printer size={15} />
              Current mode: {activeMode.name}
            </span>
            <span className="text-[11px] text-ink-400">{modeCount} items</span>
          </button>
        ) : null}
      </div>
    </Modal>
  );
}
