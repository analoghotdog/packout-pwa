import { containerBreadcrumb, containerMoveTargets, childContainers, MAX_CONTAINER_DEPTH, containerDepth } from '../lib/store.js';

function indentLabel(label, depth) {
  return `${depth > 1 ? `${'· '.repeat(depth - 1)}` : ''}${label}`;
}

/** Flat, path-labelled list of containers in tree order (for select dropdowns). */
export function containerOptions(db) {
  const out = [];
  const walk = (parentId, depth) => {
    for (const c of childContainers(db, parentId)) {
      out.push({ id: c.id, label: indentLabel(containerBreadcrumb(db, c), depth), depth });
      walk(c.id, depth + 1);
    }
  };
  walk(null, 1);
  return out;
}

/** Quick-move dropdown for an item: "Unassigned" + every container. */
export function ItemMoveSelect({ db, item, onMoveItem }) {
  const options = containerOptions(db);
  return (
    <select
      value={item.containerId || ''}
      onChange={(e) => onMoveItem(item.id, e.target.value || null)}
      className="min-w-[12rem] flex-1 rounded-lg border border-ink-200 bg-white px-2 py-1 text-[11px] text-ink-600 focus:border-sky-400 focus:outline-none sm:max-w-[16rem]"
      title="Move this item to a container"
    >
      <option value="">Unassigned</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Quick-move dropdown for a container: "Top level" + valid parents (depth & cycle safe). */
export function ContainerMoveSelect({ db, container, onMoveContainer }) {
  const targets = containerMoveTargets(db, container.id);
  return (
    <select
      value={container.parentId || ''}
      onChange={(e) => onMoveContainer(container.id, e.target.value || null)}
      className="min-w-[12rem] max-w-full rounded-lg border border-ink-200 bg-white px-2 py-1 text-[11px] text-ink-600 focus:border-sky-400 focus:outline-none"
      title="Move this container (nesting updates every item inside)"
    >
      <option value="">Top level</option>
      {targets.map((c) => (
        <option key={c.id} value={c.id}>
          {indentLabel(containerBreadcrumb(db, c), containerDepth(db, c.id))}
        </option>
      ))}
    </select>
  );
}
