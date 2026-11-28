import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Modal from './Modal.jsx';

/** Manage packout modes: rename, re-emoji, delete, add. */
export default function ModesModal({ open, onClose, db, onUpdateMode, onDeleteMode, onAddMode }) {
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState('📦');

  return (
    <Modal open={open} onClose={onClose} title="Packout Modes">
      <p className="text-[12px] leading-relaxed text-ink-500">
        A packout mode is a context — “Flight”, “Walking Around”, “Hotel Room”. Assign items and containers to the
        modes they belong to, then switch modes to see what needs to move where.
      </p>

      <div className="mt-4 space-y-2">
        {db.modes.map((mode) => (
          <div
            key={mode.id}
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-ink-200 px-3 py-2.5"
          >
            <input
              value={mode.emoji}
              onChange={(e) => onUpdateMode(mode.id, { emoji: e.target.value.slice(0, 4) })}
              className="w-12 rounded-xl border border-ink-200 px-2 py-1.5 text-center text-[16px] focus:border-sky-400 focus:outline-none"
              title="Emoji"
            />
            <input
              value={mode.name}
              onChange={(e) => onUpdateMode(mode.id, { name: e.target.value })}
              className="min-w-[8rem] flex-1 rounded-xl border border-ink-200 px-3 py-1.5 text-[14px] focus:border-sky-400 focus:outline-none"
            />
            {mode.isAll ? (
              <span className="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-medium text-ink-500">
                shows everything
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete mode "${mode.name}"? Items keep existing, they just lose this tag.`)) {
                    onDeleteMode(mode.id);
                  }
                }}
                className="rounded-full border border-ink-200 p-2 text-ink-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                title="Delete mode"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        ))}
      </div>

      <form
        className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-ink-300 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (newName.trim()) {
            onAddMode(newName.trim(), newEmoji || '📦');
            setNewName('');
          }
        }}
      >
        <input
          value={newEmoji}
          onChange={(e) => setNewEmoji(e.target.value.slice(0, 4))}
          className="w-12 rounded-xl border border-ink-200 px-2 py-1.5 text-center text-[16px] focus:border-sky-400 focus:outline-none"
          title="Emoji"
        />
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New mode, e.g. Day Trip"
          className="min-w-[8rem] flex-1 rounded-xl border border-ink-200 px-3 py-1.5 text-[14px] focus:border-sky-400 focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-[12px] font-semibold text-white"
        >
          <Plus size={13} />
          Add mode
        </button>
      </form>
    </Modal>
  );
}
