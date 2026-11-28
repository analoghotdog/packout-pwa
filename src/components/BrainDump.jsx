import { useState } from 'react';
import { Inbox, Plus, Trash2 } from 'lucide-react';
import { cx } from '../lib/ui.js';
import ItemRow from './ItemRow.jsx';

/**
 * Low-friction capture: type (or paste) many items at once, separated by
 * commas or newlines, hit Enter. They land in the Unassigned / Brain Dump pile.
 */
export function BrainDumpInput({ onAddItems }) {
  const [text, setText] = useState('');
  const [expanded, setExpanded] = useState(
    () => typeof window === 'undefined' || window.matchMedia('(min-width: 640px)').matches,
  );

  const submit = () => {
    if (!text.trim()) return;
    onAddItems(text);
    setText('');
  };

  return (
    <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-indigo-50 p-3 shadow-card sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="brain-dump" className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-ink-700">
          <Inbox size={16} className="shrink-0 text-sky-600" />
          <span>
            Brain dump
            <span className="hidden sm:inline"> — type anything, separated by commas or new lines</span>
          </span>
        </label>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 sm:hidden"
          aria-expanded={expanded}
          aria-controls="brain-dump-entry"
        >
          <Plus size={13} />
          {expanded ? 'Close' : 'Add items'}
        </button>
      </div>
      <div id="brain-dump-entry" className={expanded ? '' : 'hidden'}>
        <div className="mt-2 flex items-end gap-2">
          <textarea
            id="brain-dump"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={2}
            placeholder={'passport, noise-canceling headphones, meds,\ntravel adapter, rain shell'}
            className="min-h-[3.25rem] min-w-0 flex-1 resize-y rounded-xl border border-ink-200 bg-white px-3 py-2 text-[15px] leading-relaxed text-ink-900 placeholder:text-ink-300 focus:border-sky-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={submit}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
          >
            <Plus size={16} />
            Dump
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-ink-400">
          Enter to add · Shift+Enter for a new line · assign them to containers from the pile below
        </p>
      </div>
    </div>
  );
}

/** The "Unassigned / Brain Dump" pile — a drop target too. */
export function UnassignedPile({
  db,
  items,
  activeModeId,
  onMoveItem,
  onCycleState,
  onUpdateItem,
  onDeleteItem,
  onToggleMode,
  onClearPile,
}) {
  const [dragOver, setDragOver] = useState(false);

  return (
    <section
      id="unassigned-pile"
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(false);
        const raw = e.dataTransfer.getData('application/x-packout');
        if (!raw) return;
        try {
          const payload = JSON.parse(raw);
          if (payload.kind === 'item') onMoveItem(payload.id, null);
        } catch {
          /* ignore */
        }
      }}
      className={cx(
        'rounded-2xl border bg-white p-3 shadow-card transition sm:p-4',
        dragOver ? 'border-sky-400 ring-2 ring-sky-200' : 'border-ink-200',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink-900">
          <Inbox size={16} className="text-amber-500" />
          Unassigned / Brain Dump
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
            {items.length}
          </span>
        </h3>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearPile}
            className="inline-flex items-center gap-1 rounded-full border border-ink-200 px-2.5 py-1 text-[11px] text-ink-400 transition hover:border-red-200 hover:text-red-600"
            title="Delete all unassigned items"
          >
            <Trash2 size={12} />
            Clear pile
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-ink-200 px-3 py-3 text-[12px] text-ink-400">
          Nothing here — brain-dump items above, or drag items here to unassign them.
        </p>
      ) : (
        <div className="mt-2 space-y-1.5">
          {items.map((item) => (
            <ItemRow
              key={item.id}
              db={db}
              item={item}
              activeInMode={
                db.modes.find((m) => m.id === activeModeId)?.isAll ||
                (item.packouts || []).includes(activeModeId)
              }
              onCycleState={onCycleState}
              onMoveItem={onMoveItem}
              onUpdateItem={onUpdateItem}
              onDeleteItem={onDeleteItem}
              onToggleMode={onToggleMode}
            />
          ))}
        </div>
      )}
    </section>
  );
}
