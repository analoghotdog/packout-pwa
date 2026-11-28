import { useState } from 'react';
import { Inbox, Plus, Trash2, MoreHorizontal, ChevronUp } from 'lucide-react';
import { cx } from '../lib/ui.js';
import { containerBreadcrumb } from '../lib/store.js';
import ItemRow from './ItemRow.jsx';

/**
 * Low-friction capture: type (or paste) many items at once, separated by
 * commas or newlines, hit Enter. They land in the Unassigned / Brain Dump pile.
 */
export function BrainDumpInput({ onAddItems, compact = false, text, setText }) {
  const [localText, setLocalText] = useState('');
  const value = text === undefined ? localText : text;
  const updateText = setText || setLocalText;
  const [expanded, setExpanded] = useState(
    () => typeof window === 'undefined' || window.matchMedia('(min-width: 640px)').matches,
  );

  const submit = () => {
    if (!value.trim()) return;
    onAddItems(value);
    updateText('');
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
            value={value}
            onChange={(e) => updateText(e.target.value)}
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
          Enter to add · Shift+Enter for a new line · assign them {compact ? 'from' : 'to containers from'} the pile below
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
  compact = false,
  selectedIds = new Set(),
  onToggleSelected,
  onMoveItemsTo,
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
          if (payload.kind === 'items') onMoveItemsTo(payload.ids, null);
        } catch {
          /* ignore */
        }
      }}
      className={cx(
        'rounded-2xl border bg-white p-3 shadow-card transition sm:p-4',
        dragOver ? 'border-sky-400 ring-2 ring-sky-200' : 'border-ink-200',
      )}
    >
      {compact ? (
        <CompactPile
          db={db}
          items={items}
          activeModeId={activeModeId}
          selectedIds={selectedIds}
          onToggleSelected={onToggleSelected}
          onMoveItemsTo={onMoveItemsTo}
          onMoveItem={onMoveItem}
          onCycleState={onCycleState}
          onUpdateItem={onUpdateItem}
          onDeleteItem={onDeleteItem}
          onToggleMode={onToggleMode}
          onClearPile={onClearPile}
        />
      ) : (
        <>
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
        </>
      )}
    </section>
  );
}

function CompactPile({ db, items, activeModeId, selectedIds, onToggleSelected, onMoveItemsTo, onMoveItem, onCycleState, onUpdateItem, onDeleteItem, onToggleMode, onClearPile }) {
  const containers = db.containers
    .map((container) => ({ container, breadcrumb: containerBreadcrumb(db, container) }))
    .sort((a, b) => a.breadcrumb.localeCompare(b.breadcrumb));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink-900">
          <Inbox size={15} className="text-amber-500" />
          Unassigned
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
            {items.length}
          </span>
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleSelected(items.map((item) => item.id), true)}
            className="rounded-lg border border-ink-200 px-2 py-1 text-[10px] font-medium text-ink-600"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => onToggleSelected([], false)}
            className="rounded-lg border border-ink-200 px-2 py-1 text-[10px] font-medium text-ink-600"
          >
            None
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearPile}
              className="rounded-lg border border-ink-200 p-1.5 text-ink-400 hover:border-red-200 hover:text-red-600"
              title="Clear pile"
              aria-label="Clear pile"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {selectedIds.size > 0 && (
        <label className="mt-2 block">
          <span className="sr-only">Move {selectedIds.size} selected items to</span>
          <select
            value=""
            onChange={(event) => {
              if (event.target.value) onMoveItemsTo(selectedIds, event.target.value);
            }}
            className="w-full rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-2 text-[12px] font-semibold text-sky-800"
          >
            <option value="">Move {selectedIds.size} selected to…</option>
            {containers.map(({ container, breadcrumb }) => (
              <option key={container.id} value={container.id}>{breadcrumb}</option>
            ))}
          </select>
        </label>
      )}

      {items.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-ink-200 px-3 py-3 text-[12px] text-ink-400">
          Nothing here — brain-dump items above, or drag items here to unassign them.
        </p>
      ) : (
        <div className="mt-2 space-y-1">
          {items.map((item) => (
            <PileRow
              key={item.id}
              db={db}
              item={item}
              selected={selectedIds.has(item.id)}
              activeInMode={
                db.modes.find((mode) => mode.id === activeModeId)?.isAll ||
                (item.packouts || []).includes(activeModeId)
              }
              selectedIds={selectedIds}
              onToggleSelected={onToggleSelected}
              onCycleState={onCycleState}
              onMoveItem={onMoveItem}
              onUpdateItem={onUpdateItem}
              onDeleteItem={onDeleteItem}
              onToggleMode={onToggleMode}
            />
          ))}
        </div>
      )}
    </>
  );
}

function PileRow({ db, item, selected, activeInMode, selectedIds, onToggleSelected, onCycleState, onMoveItem, onUpdateItem, onDeleteItem, onToggleMode }) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  return (
    <div>
      <div
        id={detailsOpen ? undefined : `item-${item.id}`}
        draggable
        onDragStart={(event) => {
          const payload = selected && selectedIds.size > 1
            ? { kind: 'items', ids: [...selectedIds] }
            : { kind: 'item', id: item.id };
          event.dataTransfer.setData('application/x-packout', JSON.stringify(payload));
          event.dataTransfer.effectAllowed = 'move';
        }}
        className={cx(
          'flex min-w-0 items-center gap-2 rounded-xl border px-2 py-1.5',
          selected ? 'border-sky-300 bg-sky-50' : 'border-ink-200 bg-white',
        )}
      >
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggleSelected([item.id])}
          aria-label={`Select ${item.name}`}
          className="h-4 w-4 shrink-0 accent-sky-600"
        />
        <span className="line-clamp-2 min-w-0 flex-1 break-words text-[12px] leading-snug font-medium text-ink-800">{item.name}</span>
        <button
          type="button"
          onClick={() => setDetailsOpen((open) => !open)}
          className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100"
          aria-label={`${detailsOpen ? 'Hide' : 'Show'} details for ${item.name}`}
          aria-expanded={detailsOpen}
        >
          {detailsOpen ? <ChevronUp size={15} /> : <MoreHorizontal size={15} />}
        </button>
      </div>
      {detailsOpen && (
        <div className="mt-1">
          <ItemRow
            db={db}
            item={item}
            activeInMode={activeInMode}
            onCycleState={onCycleState}
            onMoveItem={onMoveItem}
            onUpdateItem={onUpdateItem}
            onDeleteItem={onDeleteItem}
            onToggleMode={onToggleMode}
          />
        </div>
      )}
    </div>
  );
}
