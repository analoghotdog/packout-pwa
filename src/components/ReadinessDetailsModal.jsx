import Modal from './Modal.jsx';
import { containerBreadcrumb, getContainer } from '../lib/store.js';
import { STATE_META } from '../lib/ui.js';

const LIST_META = {
  unpacked: { title: 'Items to pack', matches: (item) => item.state === 'unpacked' },
  out: { title: 'Items currently out', matches: (item) => item.state === 'out' },
  unassigned: { title: 'Unassigned items', matches: (item) => !item.containerId },
  mode: { title: 'Items in this mode', matches: null },
};

export default function ReadinessDetailsModal({ open, onClose, db, activeModeId, list }) {
  if (!open || !list || !LIST_META[list]) return null;

  const meta = LIST_META[list];
  const mode = db.modes.find((entry) => entry.id === activeModeId);
  const items = db.items.filter((item) => {
    if (list === 'mode') return mode?.isAll || (item.packouts || []).includes(activeModeId);
    return meta.matches(item);
  });

  return (
    <Modal open={open} onClose={onClose} title={meta.title} wide>
      <p className="mb-3 text-[12px] text-ink-500">
        {mode ? `${mode.emoji} ${mode.name} · ` : ''}{items.length} {items.length === 1 ? 'item' : 'items'}
      </p>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-ink-200 px-3 py-5 text-center text-[13px] text-ink-400">
          No items in this list.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const targetId = item.modeTargets?.[activeModeId];
            const targetContainer = targetId ? getContainer(db, targetId) : null;
            const currentContainer = item.containerId ? getContainer(db, item.containerId) : null;
            const currentLocation = currentContainer ? containerBreadcrumb(db, currentContainer) : 'Unassigned';
            const destination = targetContainer
              ? containerBreadcrumb(db, targetContainer)
              : currentContainer
                ? containerBreadcrumb(db, currentContainer)
                : 'No destination assigned';
            const state = STATE_META[item.state] || STATE_META.unpacked;

            return (
              <li
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[13px] font-semibold text-ink-900">{item.name}</p>
                  <p className="mt-0.5 break-words text-[11px] text-ink-500">
                    Destination: <span className="font-medium text-ink-700">{destination}</span>
                  </p>
                  {targetContainer && targetContainer.id !== item.containerId && (
                    <p className="mt-0.5 break-words text-[11px] text-ink-400">
                      Currently in {currentLocation}
                    </p>
                  )}
                </div>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${state.badge}`}>
                  {state.short}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
