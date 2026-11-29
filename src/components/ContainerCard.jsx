import { useEffect, useRef, useState } from 'react';
import {
  FolderPlus,
  Pencil,
  Check,
  X,
  Trash2,
  PackageOpen,
  PackageCheck,
  CornerUpLeft,
  Boxes,
  MoreHorizontal,
  ChevronDown,
  ChevronRight,
  Printer,
} from 'lucide-react';
import {
  childContainers,
  itemsIn,
  containerBreadcrumb,
  containerDepth,
  containerInMode,
  containerMoveTargets,
  itemInMode,
  MAX_CONTAINER_DEPTH,
} from '../lib/store.js';
import { cx, packedStats } from '../lib/ui.js';
import ItemRow from './ItemRow.jsx';
import ModeChips from './ModeChips.jsx';
import { ContainerMoveSelect } from './ContainerSelect.jsx';

const CONTAINER_COLORS = [
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#f97316',
  '#8b5cf6',
  '#ec4899',
];

export function hasVisibleContent(db, containerId, roomCheck) {
  const visible = roomCheck
    ? itemsIn(db, containerId).filter((i) => i.state !== 'packed')
    : itemsIn(db, containerId);
  if (visible.length) return true;
  return childContainers(db, containerId).some((c) => hasVisibleContent(db, c.id, roomCheck));
}

export function hasModeContent(db, containerId, modeId) {
  const container = db.containers.find((entry) => entry.id === containerId);
  if (!container) return false;
  if (containerInMode(db, container, modeId)) return true;
  if (itemsIn(db, containerId).some((item) => itemInMode(db, item, modeId))) return true;
  return childContainers(db, containerId).some((child) => hasModeContent(db, child.id, modeId));
}

/**
 * A container card. Recursive: nested containers render inside their parent
 * (up to 3 levels). Drop target for items and containers; drag-and-drop AND
 * quick-move menus both supported (menus work on touchscreens).
 */
export default function ContainerCard({
  db,
  container,
  className,
  roomCheck,
  activeModeId,
  onAddContainer,
  onUpdateContainer,
  onMoveContainer,
  onDeleteContainer,
  onMoveItem,
  onCycleState,
  onUpdateItem,
  onDeleteItem,
  onToggleMode,
  onPackSubtree,
  onPrintContainer,
  expanded = true,
  onToggleExpanded,
  onSelectContainer,
  expandedContainerIds,
  compact = false,
  selectedCount = 0,
  selectedIds = new Set(),
  onMoveItemsTo,
  onExpand,
}) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(container.name);
  const [draftIcon, setDraftIcon] = useState(container.icon || '');
  const [draftColor, setDraftColor] = useState(container.color || '');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [moveHighlight, setMoveHighlight] = useState(false);
  const moveHighlightTimer = useRef(null);
  const springLoadTimer = useRef(null);

  useEffect(
    () => () => {
      if (moveHighlightTimer.current) clearTimeout(moveHighlightTimer.current);
      if (springLoadTimer.current) clearTimeout(springLoadTimer.current);
    },
    [],
  );

  const highlightMovedInto = () => {
    setMoveHighlight(true);
    if (moveHighlightTimer.current) clearTimeout(moveHighlightTimer.current);
    moveHighlightTimer.current = setTimeout(() => setMoveHighlight(false), 600);
  };

  const depth = containerDepth(db, container.id);
  const borderStyle = depth === 1 ? 'border-solid' : depth === 2 ? 'border-dashed' : 'border-dotted border-2';
  const borderColor = dragOver ? 'border-sky-400' : depth === 3 ? 'border-ink-400' : 'border-ink-300';
  const children = childContainers(db, container.id).filter((c) =>
    (!roomCheck || hasVisibleContent(db, c.id, true)) && hasModeContent(db, c.id, activeModeId),
  );
  const allItems = itemsIn(db, container.id);
  const items = allItems.filter(
    (item) => (!roomCheck || item.state !== 'packed') && itemInMode(db, item, activeModeId),
  );

  // Whole-subtree stats (this container + everything nested inside it).
  const subtreeIds = [];
  const collect = (cid) => {
    for (const i of itemsIn(db, cid)) subtreeIds.push(i.id);
    for (const c of childContainers(db, cid)) collect(c.id);
  };
  collect(container.id);
  const subtreeIdSet = new Set(subtreeIds);
  const subtreeItems = db.items.filter((i) => subtreeIdSet.has(i.id));
  const sub = packedStats({ ...db, items: subtreeItems });
  const toPackCount = subtreeItems.filter(
    (item) => item.state === 'unpacked' && itemInMode(db, item, activeModeId),
  ).length;
  const outCount = subtreeItems.filter((i) => i.state === 'out').length;

  const isAllMode = db.modes.find((m) => m.id === activeModeId)?.isAll;
  const activeSelf = containerInMode(db, container, activeModeId);

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    if (springLoadTimer.current) clearTimeout(springLoadTimer.current);
    springLoadTimer.current = null;
    const raw = e.dataTransfer.getData('application/x-packout');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw);
      if (payload.kind === 'item') onMoveItem(payload.id, container.id);
      if (payload.kind === 'items') {
        onMoveItemsTo(payload.ids, container.id);
        if (!expanded) highlightMovedInto();
      }
      if (payload.kind === 'container') onMoveContainer(payload.id, container.id);
    } catch {
      /* ignore malformed payloads */
    }
  };

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(true);
      }}
      onDragEnter={() => {
        if (compact && !expanded && children.length && onExpand && !springLoadTimer.current) {
          springLoadTimer.current = setTimeout(() => {
            springLoadTimer.current = null;
            onExpand(container.id);
          }, 600);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setDragOver(false);
          if (springLoadTimer.current) clearTimeout(springLoadTimer.current);
          springLoadTimer.current = null;
        }
      }}
      onDrop={handleDrop}
      className={cx(
        'min-w-0 rounded-2xl bg-white shadow-card transition',
        className,
        'border',
        borderStyle,
        borderColor,
        dragOver && 'ring-2 ring-sky-200',
        moveHighlight && 'ring-2 ring-emerald-300',
        depth === 1 ? 'p-2 sm:p-4' : 'bg-ink-50/60 p-1.5 sm:p-3',
      )}
      style={container.color ? { borderLeftWidth: '4px', borderLeftColor: container.color } : undefined}
    >
      {/* header */}
      <div className="flex flex-col gap-2">
        <div className="min-w-0">
          <div
            draggable={!editing}
            onDragStart={(e) => {
              e.stopPropagation();
              e.dataTransfer.setData(
                'application/x-packout',
                JSON.stringify({ kind: 'container', id: container.id }),
              );
              e.dataTransfer.effectAllowed = 'move';
            }}
            className="flex min-w-0 items-center gap-1.5"
          >
            <span className="cursor-grab text-ink-300" title="Drag to move this container">
              ⠿
            </span>
            {onToggleExpanded ? (
              <button
                type="button"
                onClick={() => onToggleExpanded(container.id)}
                className="shrink-0 rounded p-0.5 text-ink-400 transition hover:text-ink-700"
                aria-label={`${expanded ? 'Collapse' : 'Expand'} ${container.name}`}
                aria-expanded={expanded}
                title={`${expanded ? 'Collapse' : 'Expand'} ${container.name}`}
              >
                {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
            ) : null}
            {depth > 1 ? <Boxes size={14} className="shrink-0 text-ink-400" /> : null}
            {editing ? (
              <form
                className="flex min-w-0 flex-wrap items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draftName.trim()) {
                    onUpdateContainer(container.id, {
                      name: draftName.trim(),
                      icon: draftIcon.trim(),
                      color: draftColor,
                    });
                  }
                  setEditing(false);
                }}
              >
                <input
                  aria-label="Container icon"
                  value={draftIcon}
                  onChange={(e) => setDraftIcon(e.target.value.slice(0, 2))}
                  placeholder="Icon"
                  className="w-12 rounded-lg border border-ink-200 px-2 py-1 text-center text-sm focus:border-sky-300 focus:outline-none"
                  title="Container icon or emoji"
                />
                <input
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="min-w-32 flex-1 rounded-lg border border-sky-300 px-2 py-1 text-sm focus:outline-none"
                />
                <div className="flex items-center gap-1" aria-label="Container colour">
                  {CONTAINER_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setDraftColor(color)}
                      className={cx(
                        'h-5 w-5 rounded-full border-2',
                        draftColor === color ? 'border-ink-900' : 'border-white ring-1 ring-ink-200',
                      )}
                      style={{ backgroundColor: color }}
                      aria-label={`Use colour ${color}`}
                      aria-pressed={draftColor === color}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setDraftColor('')}
                    className="h-5 w-5 rounded-full border border-ink-300 bg-white"
                    aria-label="Remove container colour"
                    aria-pressed={!draftColor}
                    title="No colour"
                  />
                </div>
                <button type="submit" className="rounded-lg bg-emerald-100 p-1 text-emerald-700">
                  <Check size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(container.name);
                    setDraftIcon(container.icon || '');
                    setDraftColor(container.color || '');
                    setEditing(false);
                  }}
                  className="rounded-lg bg-ink-100 p-1 text-ink-500"
                >
                  <X size={14} />
                </button>
              </form>
            ) : (
              <h3
                className="min-w-0 text-[15px] font-semibold leading-snug text-ink-900"
                title={containerBreadcrumb(db, container)}
              >
                {container.icon ? (
                  <span className="mr-1.5 inline-block align-middle" aria-hidden="true">
                    {container.icon}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => onSelectContainer?.(container.id)}
                  className="line-clamp-2 min-w-0 text-left"
                  title={`View ${container.name} breadcrumb`}
                >
                  {container.name}
                </button>
              </h3>
            )}
          </div>
          <div className="ml-5 mt-1 flex items-center gap-2">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink-100" title={`${sub.percent}% packed (whole subtree)`}>
              <div
                className={cx('h-full rounded-full transition-all', sub.percent === 100 ? 'bg-emerald-400' : 'bg-sky-400')}
                style={{ width: `${sub.percent}%` }}
              />
            </div>
            <p className="text-[11px] text-ink-400">
              {sub.packed}/{sub.total} packed
              {toPackCount ? <span className="text-amber-600"> · {toPackCount} to pack</span> : null}
              {outCount ? <span className="text-violet-600"> · {outCount} out</span> : null}
              {isAllMode ? null : activeSelf ? <span className="text-sky-600"> · in this mode</span> : null}
            </p>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-1 sm:w-auto">
          <button
            type="button"
            onClick={() => onPrintContainer(container.id)}
            className={cx(
              'inline-flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-[11px] font-medium text-ink-500 transition hover:text-sky-700',
              !mobileOptionsOpen && 'hidden sm:inline-flex',
            )}
            title={`Print ${container.name} and its nested items`}
          >
            <Printer size={13} />
            Print
          </button>
          {(!compact || expanded) && !editing && (
            <button
              type="button"
              onClick={() => {
                setDraftName(container.name);
                setDraftIcon(container.icon || '');
                setDraftColor(container.color || '');
                setEditing(true);
              }}
              className={cx(
                'rounded-lg border border-ink-200 bg-white p-1.5 text-ink-400 transition hover:text-ink-700',
                !mobileOptionsOpen && 'hidden sm:inline-flex',
              )}
              title="Rename container"
            >
              <Pencil size={13} />
            </button>
          )}
          {toPackCount > 0 && (
            <button
              type="button"
              onClick={() => onPackSubtree(container.id, activeModeId)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
              title={`Mark all ${toPackCount} unpacked item(s) inside as packed`}
            >
              <PackageCheck size={13} />
              Pack all ({toPackCount})
            </button>
          )}
          {selectedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onMoveItemsTo(selectedIds, container.id);
                if (!expanded) highlightMovedInto();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-sky-700"
            >
              Move {selectedCount} here
            </button>
          )}
          {(!compact || expanded) && depth < MAX_CONTAINER_DEPTH && (
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className={cx(
                'rounded-lg border border-ink-200 bg-white p-1.5 text-ink-400 transition hover:text-ink-700',
                !mobileOptionsOpen && 'hidden sm:inline-flex',
              )}
              title="Add a container inside this one"
            >
              <FolderPlus size={13} />
            </button>
          )}
          {(!compact || expanded) && container.parentId && (
            <button
              type="button"
              onClick={() => onMoveContainer(container.id, null)}
              className={cx(
                'inline-flex items-center gap-1 rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-[11px] text-ink-500 transition hover:text-ink-800',
                !mobileOptionsOpen && 'hidden sm:inline-flex',
              )}
              title="Take out / move to top level"
            >
              <CornerUpLeft size={12} />
              Take out
            </button>
          )}
          {(!compact || expanded) && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${container.name}"? Items inside move up one level.`)) {
                  onDeleteContainer(container.id);
                }
              }}
              className={cx(
                'rounded-lg border border-ink-200 bg-white p-1.5 text-ink-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600',
                !mobileOptionsOpen && 'hidden sm:inline-flex',
              )}
              title="Delete container"
            >
              <Trash2 size={13} />
            </button>
          )}
          {(!compact || expanded) && (
            <button
              type="button"
              onClick={() => setMobileOptionsOpen((open) => !open)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-500 sm:hidden"
              title={mobileOptionsOpen ? 'Hide container options' : 'Show container options'}
              aria-label={`${mobileOptionsOpen ? 'Hide' : 'Show'} options for ${container.name}`}
              aria-expanded={mobileOptionsOpen}
            >
              {mobileOptionsOpen ? <X size={15} /> : <MoreHorizontal size={15} />}
            </button>
          )}
        </div>
      </div>

      {!expanded && (
        <p className="ml-5 mt-1 text-[11px] text-ink-500">
          {subtreeItems.length} items · {sub.packed} packed
          {subtreeItems.length - sub.packed > 0
            ? ` · ${subtreeItems.length - sub.packed} remaining`
            : ' · complete'}
        </p>
      )}

      {/* add sub-container form */}
      {adding && (!compact || expanded) && (
        <form
          className="mt-2 flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (newName.trim()) onAddContainer(newName.trim(), container.id);
            setNewName('');
            setAdding(false);
          }}
        >
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New container name…"
            className="flex-1 rounded-lg border border-ink-200 px-2 py-1.5 text-sm focus:border-sky-400 focus:outline-none"
          />
          <button type="submit" className="rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-medium text-white">
            Add
          </button>
        </form>
      )}

      {/* mode assignment + quick move */}
      {(!compact || expanded) && (
        <div className={cx('mt-2 flex flex-wrap items-center gap-1.5', !mobileOptionsOpen && 'hidden sm:flex')}>
          <ModeChips db={db} kind="container" entity={container} onToggle={onToggleMode} />
          {container.parentId || containerMoveTargets(db, container.id).length > 0 ? (
            <ContainerMoveSelect db={db} container={container} onMoveContainer={onMoveContainer} />
          ) : null}
        </div>
      )}

      {/* nested containers */}
      {expanded && children.length > 0 && (
        <div className={cx('mt-3 space-y-2', depth >= 1 && 'border-l-2 border-ink-100 pl-1 sm:pl-3')}>
          {children.map((child) => (
            <ContainerCard
              key={child.id}
              db={db}
              container={child}
              roomCheck={roomCheck}
              activeModeId={activeModeId}
              onAddContainer={onAddContainer}
              onUpdateContainer={onUpdateContainer}
              onMoveContainer={onMoveContainer}
              onDeleteContainer={onDeleteContainer}
              onMoveItem={onMoveItem}
              onCycleState={onCycleState}
              onUpdateItem={onUpdateItem}
              onDeleteItem={onDeleteItem}
              onToggleMode={onToggleMode}
              onPackSubtree={onPackSubtree}
              onPrintContainer={onPrintContainer}
              expanded={expandedContainerIds ? expandedContainerIds.has(child.id) : true}
              onToggleExpanded={onToggleExpanded}
              onSelectContainer={onSelectContainer}
              expandedContainerIds={expandedContainerIds}
              compact={compact}
              selectedCount={selectedCount}
              selectedIds={selectedIds}
              onMoveItemsTo={onMoveItemsTo}
              onExpand={onExpand}
            />
          ))}
        </div>
      )}

      {/* items */}
      {expanded && items.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {items.map((item) => (
            <ItemRow
              key={item.id}
              db={db}
              item={item}
              activeInMode={itemInMode(db, item, activeModeId)}
              onCycleState={onCycleState}
              onMoveItem={onMoveItem}
              onUpdateItem={onUpdateItem}
              onDeleteItem={onDeleteItem}
              onToggleMode={onToggleMode}
            />
          ))}
        </div>
      )}

      {expanded && items.length === 0 && children.length === 0 && (
        <p className="mt-2 flex items-center gap-1.5 rounded-xl border border-dashed border-ink-200 px-3 py-3 text-[12px] text-ink-400">
          <PackageOpen size={14} />
          Empty — drag items here or use an item's “Move” menu.
        </p>
      )}
    </section>
  );
}


