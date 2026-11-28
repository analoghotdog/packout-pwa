import { useState } from 'react';
import { Tags, Check } from 'lucide-react';
import { cx } from '../lib/ui.js';

/**
 * Inline expandable packout-mode assignment for an item or container.
 * Tap "Modes" to reveal one chip per packout mode; tapping toggles membership.
 */
export default function ModeChips({ db, kind, entity, onToggle }) {
  const [open, setOpen] = useState(false);
  const active = entity.packouts || [];

  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cx(
          'inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium transition',
          open
            ? 'border-sky-300 bg-sky-50 text-sky-700'
            : 'border-ink-200 bg-white text-ink-500 hover:border-ink-300 hover:text-ink-700',
        )}
        title="Choose which packout modes include this"
      >
        <Tags size={12} />
        Modes{active.length ? ` · ${active.length}` : ''}
      </button>

      {open && (
        <div className="flex w-full flex-wrap items-center gap-1 pt-1">
          {db.modes.map((mode) => {
            const on = active.includes(mode.id);
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onToggle(kind, entity.id, mode.id)}
                className={cx(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium transition',
                  on
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                    : 'border-ink-200 bg-white text-ink-400 hover:text-ink-600',
                )}
              >
                <span aria-hidden>{mode.emoji}</span>
                {mode.name}
                {on && <Check size={11} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
