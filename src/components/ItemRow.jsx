import { Check, MoreHorizontal, Pencil, StickyNote, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { STATE_META, cx } from '../lib/ui.js';
import { itemBreadcrumb } from '../lib/store.js';
import { ItemMoveSelect } from './ContainerSelect.jsx';
import ModeChips from './ModeChips.jsx';

/**
 * One packing item: name, optional note, 3-state badge (tap to cycle),
 * quick move dropdown, packout-mode assignment and delete.
 */
export default function ItemRow({
  db,
  item,
  activeInMode,
  showBreadcrumb = false,
  onCycleState,
  onMoveItem,
  onDeleteItem,
  onUpdateItem,
  onToggleMode,
}) {
  const meta = STATE_META[item.state] || STATE_META.unpacked;
  const StateIcon = meta.icon;
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(item.name);
  const [draftNote, setDraftNote] = useState(item.note || '');
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);

  const startEditing = () => {
    setDraftName(item.name);
    setDraftNote(item.note || '');
    setEditing(true);
  };

  const cancelEditing = () => {
    setDraftName(item.name);
    setDraftNote(item.note || '');
    setEditing(false);
  };

  const saveEditing = (event) => {
    event.preventDefault();
    const name = draftName.trim();
    if (!name) return;
    const note = draftNote.trim();
    if (name !== item.name || note !== (item.note || '')) {
      onUpdateItem(item.id, { name, note });
    }
    setEditing(false);
  };

  return (
    <div
      id={`item-${item.id}`}
      data-item-row
      draggable={!editing}
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-packout', JSON.stringify({ kind: 'item', id: item.id }));
        e.dataTransfer.effectAllowed = 'move';
      }}
      className={cx(
        'group rounded-xl border bg-white px-2.5 py-2 shadow-sm transition hover:shadow-card sm:px-3',
        activeInMode ? 'border-ink-200' : 'border-ink-100 opacity-50',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        {editing ? (
          <form
            className="min-w-0 flex-1 space-y-1.5"
            onSubmit={saveEditing}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                cancelEditing();
              }
            }}
          >
            <input
              autoFocus
              aria-label="Item name"
              required
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              className="w-full rounded-lg border border-sky-300 px-2 py-1 text-sm text-ink-900 focus:outline-none"
            />
            <input
              aria-label="Item note"
              value={draftNote}
              onChange={(event) => setDraftNote(event.target.value)}
              placeholder="Optional note"
              className="w-full rounded-lg border border-ink-200 px-2 py-1 text-xs text-ink-700 focus:border-sky-300 focus:outline-none"
            />
            <div className="flex gap-1">
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-1 text-[11px] font-medium text-emerald-700"
              >
                <Check size={12} />
                Save
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                className="inline-flex items-center gap-1 rounded-lg bg-ink-100 px-2 py-1 text-[11px] font-medium text-ink-600"
              >
                <X size={12} />
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="cursor-grab text-ink-300 opacity-0 transition group-hover:opacity-100" title="Drag to move">
                ⠿
              </span>
              <p className="line-clamp-2 text-[15px] font-medium leading-snug text-ink-900">{item.name}</p>
            </div>
            {item.note ? (
              <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-ink-400">
                <StickyNote size={11} className="shrink-0" />
                <span className="truncate">{item.note}</span>
              </p>
            ) : null}
            {showBreadcrumb ? (
              <p className="mt-0.5 truncate text-[11px] text-ink-400">{itemBreadcrumb(db, item)}</p>
            ) : null}
          </div>
        )}

        <button
          type="button"
          onClick={() => onCycleState(item.id)}
          title={`${meta.hint} — tap to change`}
          className={cx(
            'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold sm:min-h-0 sm:px-2',
            meta.badge,
          )}
        >
          <StateIcon size={12} />
          {meta.short}
        </button>
        <button
          type="button"
          onClick={() => setMobileOptionsOpen((open) => !open)}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-500 sm:hidden"
          aria-label={`${mobileOptionsOpen ? 'Hide' : 'Show'} options for ${item.name}`}
          aria-expanded={mobileOptionsOpen}
        >
          {mobileOptionsOpen ? <X size={16} /> : <MoreHorizontal size={16} />}
        </button>
      </div>

      <div className={cx('mt-2 flex flex-wrap items-center gap-1.5', !mobileOptionsOpen && 'hidden sm:flex')}>
        <ItemMoveSelect db={db} item={item} onMoveItem={onMoveItem} />
        <ModeChips db={db} kind="item" entity={item} onToggle={onToggleMode} />
        {!editing && (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-white px-2 py-1 text-[11px] text-ink-400 transition hover:text-ink-700"
            title="Edit item"
            aria-label={`Edit ${item.name}`}
          >
            <Pencil size={12} />
            Edit
          </button>
        )}
        <button
          type="button"
          onClick={() => onDeleteItem(item.id)}
          className="ml-auto inline-flex items-center gap-1 rounded-full border border-ink-200 bg-white px-2 py-1 text-[11px] text-ink-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          title="Delete item"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}
