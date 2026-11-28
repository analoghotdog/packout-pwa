import { Plus, Settings2 } from 'lucide-react';
import { cx } from '../lib/ui.js';

/**
 * Packout Mode switcher: presets + custom modes. The active mode highlights
 * what's needed right now and drives the transition checklist.
 */
export default function ModeSwitcher({ db, activeModeId, onSelect, onManage, onAddMode }) {
  const countFor = (mode) =>
    mode.isAll ? db.items.length : db.items.filter((i) => (i.packouts || []).includes(mode.id)).length;

  return (
    <div className="flex items-center gap-2">
      <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
        {db.modes.map((mode) => {
          const active = mode.id === activeModeId;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onSelect(mode.id)}
              className={cx(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition',
                active
                  ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                  : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300 hover:text-ink-900',
              )}
              title={mode.isAll ? 'Show everything' : `Focus on: ${mode.name}`}
            >
              <span aria-hidden>{mode.emoji}</span>
              {mode.name}
              <span
                className={cx(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  active ? 'bg-white/20 text-white' : 'bg-ink-100 text-ink-400',
                )}
              >
                {countFor(mode)}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onAddMode}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-ink-300 px-3 py-2 text-[13px] font-medium text-ink-500 transition hover:border-sky-400 hover:text-sky-600"
          title="Create a packout mode"
        >
          <Plus size={14} />
          Mode
        </button>
      </div>
      <button
        type="button"
        onClick={onManage}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3 py-2 text-[12px] font-medium text-ink-500 transition hover:text-ink-800"
        title="Manage packout modes"
      >
        <Settings2 size={14} />
        <span className="hidden sm:inline">Manage</span>
      </button>
    </div>
  );
}
