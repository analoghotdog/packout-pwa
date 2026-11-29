import { containerBreadcrumb } from '../lib/store.js';
import { STATE_META } from '../lib/ui.js';

export default function ModeItemsView({ db, mode }) {
  const items = db.items
    .filter((item) => (item.packouts || []).includes(mode.id))
    .map((item) => {
      const container = db.containers.find((entry) => entry.id === item.containerId);
      const target = db.containers.find((entry) => entry.id === item.modeTargets?.[mode.id]);
      return {
        item,
        location: container ? containerBreadcrumb(db, container) : 'Unassigned',
        target: target ? containerBreadcrumb(db, target) : null,
      };
    })
    .sort((a, b) => a.location.localeCompare(b.location) || a.item.name.localeCompare(b.item.name));

  return (
    <section className="rounded-2xl border border-ink-200 bg-white p-3 shadow-card sm:p-4">
      <h1 className="text-[16px] font-bold text-ink-900">
        <span aria-hidden>{mode.emoji}</span> {mode.name}
        <span className="ml-2 text-[12px] font-medium text-ink-400">{items.length} items</span>
      </h1>
      {items.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-ink-200 px-3 py-5 text-center text-[13px] text-ink-400">
          No items are assigned to this mode.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-ink-100">
          {items.map(({ item, location, target }) => {
            const state = STATE_META[item.state] || STATE_META.unpacked;
            return (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[13px] font-semibold text-ink-900">{item.name}</p>
                  <p className="mt-0.5 break-words text-[11px] text-ink-500">
                    In: <span className="font-medium text-ink-700">{location}</span>
                  </p>
                  {target && target !== location && (
                    <p className="mt-0.5 break-words text-[11px] text-sky-700">
                      For this mode: {target}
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
    </section>
  );
}
