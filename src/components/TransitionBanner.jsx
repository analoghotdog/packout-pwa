import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, MoveRight, Undo2, AlertTriangle } from 'lucide-react';
import { transitionPlan, itemBreadcrumb, containerBreadcrumb, getContainer } from '../lib/store.js';
import { cx } from '../lib/ui.js';

function locationLabel(db, containerId) {
  const container = containerId ? getContainer(db, containerId) : null;
  return container ? container.name : 'Unassigned';
}

/**
 * "Transition Checklist / Move Items" — shown when a packout mode is active and
 * items/containers that belong to it are not in the right place yet, e.g.
 * "Move Power Bank & Passport from Carry-On Backpack → Small Satchel for Walking Around".
 */
export default function TransitionBanner({ db, activeModeId, onMoveItem, onMoveContainer, onMoveItemsBulk }) {
  const [open, setOpen] = useState(
    () => typeof window === 'undefined' || window.matchMedia('(min-width: 640px)').matches,
  );
  const { itemMoves, containerMoves } = transitionPlan(db, activeModeId);

  if (!itemMoves.length && !containerMoves.length) return null;

  const mode = db.modes.find((m) => m.id === activeModeId);
  // Group item moves by (from -> to) for the human summary line.
  const groups = new Map();
  for (const move of itemMoves) {
    const key = `${move.fromId || 'none'}=>${move.toId || 'none'}`;
    if (!groups.has(key)) groups.set(key, { fromId: move.fromId, toId: move.toId, items: [] });
    groups.get(key).items.push(move.item);
  }
  const summaries = [...groups.values()].map((g) => {
    const names = g.items.map((i) => i.name);
    const joined =
      names.length <= 2 ? names.join(' & ') : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
    return {
      ...g,
      text: g.toId
        ? `Move ${joined} from ${locationLabel(db, g.fromId)} → ${locationLabel(db, g.toId)}`
        : `Find a home in this mode for ${joined}`,
    };
  });

  const movableItems = itemMoves.filter((m) => m.toId);

  return (
    <section className="overflow-hidden rounded-2xl border border-amber-300 bg-amber-50 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-amber-400/30 p-1.5 text-amber-700">
            <AlertTriangle size={16} />
          </span>
          <div>
            <h3 className="text-[14px] font-semibold text-amber-900">
              Transition checklist{mode ? ` — ${mode.emoji} ${mode.name}` : ''}
            </h3>
            <p className="hidden text-[12px] text-amber-800/90 sm:block">
              {mode ? `for ${mode.emoji} ${mode.name}: ` : ''}
              {summaries.map((s) => s.text).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {movableItems.length > 1 && (
            <button
              type="button"
              onClick={() => onMoveItemsBulk(movableItems)}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-amber-600"
              title={`Move all ${movableItems.length} items into place for this mode`}
            >
              <MoveRight size={13} />
              Move all ({movableItems.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white/70 px-3 py-1.5 text-[12px] font-medium text-amber-800"
          >
            {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            {itemMoves.length + containerMoves.length} move(s)
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-1.5 border-t border-amber-200/70 bg-white/60 px-3 py-2.5 sm:px-4">
          {containerMoves.map((move) => (
            <div
              key={`c-${move.container.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2"
            >
              <p className="min-w-0 text-[13px] text-ink-700">
                <span className="font-semibold">{move.container.name}</span> is nested inside{' '}
                <span className="text-ink-500">{locationLabel(db, move.fromId)}</span>
                <MoveRight size={12} className="mx-1 inline text-amber-600" />{' '}
                take it out for this mode
              </p>
              <button
                type="button"
                onClick={() => onMoveContainer(move.container.id, null)}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-amber-600"
              >
                <Undo2 size={13} />
                Take out to top level
              </button>
            </div>
          ))}

          {itemMoves.map((move) => (
            <div
              key={`i-${move.item.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-[13px] text-ink-800">
                  <span className="font-semibold">{move.item.name}</span>
                  <ArrowRight size={12} className="mx-1.5 inline text-ink-300" />
                  <span className="text-ink-500">{locationLabel(db, move.fromId)}</span>
                  {move.toId ? (
                    <>
                      <MoveRight size={12} className="mx-1 inline text-amber-600" />
                      <span className="font-medium text-amber-800">{locationLabel(db, move.toId)}</span>
                    </>
                  ) : (
                    <span className="ml-1 text-amber-700">(no container in this mode yet)</span>
                  )}
                </p>
                <p className="truncate text-[11px] text-ink-400">{itemBreadcrumb(db, move.item)}</p>
              </div>
              {move.toId ? (
                <button
                  type="button"
                  onClick={() => onMoveItem(move.item.id, move.toId)}
                  className={cx(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white transition',
                    move.kind === 'target' ? 'bg-indigo-500 hover:bg-indigo-600' : 'bg-amber-500 hover:bg-amber-600',
                  )}
                >
                  Move
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
