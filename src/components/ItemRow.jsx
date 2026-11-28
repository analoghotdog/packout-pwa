import { Trash2, StickyNote } from 'lucide-react';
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

  return (
    <div
      id={`item-${item.id}`}
      data-item-row
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-packout', JSON.stringify({ kind: 'item', id: item.id }));
        e.dataTransfer.effectAllowed = 'move';
      }}
      className={cx(
        'group rounded-xl border bg-white px-3 py-2 shadow-sm transition hover:shadow-card',
        activeInMode ? 'border-ink-200' : 'border-ink-100 opacity-50',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="cursor-grab text-ink-300 opacity-0 transition group-hover:opacity-100" title="Drag to move">
              ⠿
            </span>
            <p className="truncate text-[15px] font-medium leading-tight text-ink-900">{item.name}</p>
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

        <button
          type="button"
          onClick={() => onCycleState(item.id)}
          title={`${meta.hint} — tap to change`}
          className={cx(
            'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold',
            meta.badge,
          )}
        >
          <StateIcon size={12} />
          {meta.short}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <ItemMoveSelect db={db} item={item} onMoveItem={onMoveItem} />
        <ModeChips db={db} kind="item" entity={item} onToggle={onToggleMode} />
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
