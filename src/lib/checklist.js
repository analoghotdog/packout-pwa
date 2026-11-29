import { childContainers, getContainer, isAllMode, itemInMode, itemsIn } from './store.js';

function buildContainerSection(db, container, includeItem, ancestors = new Set()) {
  if (ancestors.has(container.id)) return null;
  const nextAncestors = new Set(ancestors);
  nextAncestors.add(container.id);

  const items = itemsIn(db, container.id).filter(includeItem);
  const children = childContainers(db, container.id)
    .map((child) => buildContainerSection(db, child, includeItem, nextAncestors))
    .filter(Boolean);

  if (!items.length && !children.length) return null;
  return {
    id: container.id,
    name: container.name,
    icon: container.icon || '',
    items,
    children,
  };
}

export function createChecklist(db, { containerId = null, modeId = null } = {}) {
  const selectedContainer = containerId ? getContainer(db, containerId) : null;
  if (containerId && !selectedContainer) {
    throw new Error(`Cannot create checklist: container "${containerId}" was not found`);
  }

  const includeItem = (item) =>
    !modeId || isAllMode(db, modeId) || itemInMode(db, item, modeId);
  const roots = selectedContainer
    ? [selectedContainer]
    : childContainers(db, null);
  const sections = roots
    .map((container) => buildContainerSection(db, container, includeItem))
    .filter(Boolean);
  const unassigned = selectedContainer
    ? []
    : db.items.filter((item) => !item.containerId && includeItem(item));
  const count = unassigned.length + sections.reduce(
    (total, section) => total + countSectionItems(section),
    0,
  );

  return { sections, unassigned, count };
}

function countSectionItems(section) {
  return section.items.length + section.children.reduce(
    (total, child) => total + countSectionItems(child),
    0,
  );
}
