/**
 * Local-first state store.
 *
 * Every mutation returns a NEW db object with `lastUpdated` bumped; the app
 * persists it to localStorage immediately (fast, offline-proof) and the Drive
 * sync layer pushes it (debounced) when connected.
 */
import { sampleDb, emptyDb } from './sampleData.js';

export const STORAGE_KEY = 'packout.db.v1';
export const CLIENT_ID_KEY = 'packout.googleClientId';
export const SYNC_FLAG_KEY = 'packout.driveConnected';
export const MAX_CONTAINER_DEPTH = 3;

/* ------------------------------ utilities ------------------------------ */

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function touch(db) {
  return { ...db, lastUpdated: new Date().toISOString() };
}

export function getContainer(db, id) {
  return db.containers.find((c) => c.id === id) || null;
}

export function getItem(db, id) {
  return db.items.find((i) => i.id === id) || null;
}

export function getMode(db, id) {
  return db.modes.find((m) => m.id === id) || null;
}

export function isAllMode(db, modeId) {
  const mode = getMode(db, modeId);
  return Boolean(mode && mode.isAll);
}

/** Root -> self chain of containers for a container id. */
export function containerPath(db, containerId) {
  const path = [];
  let current = getContainer(db, containerId);
  const guard = new Set();
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    path.unshift(current);
    current = current.parentId ? getContainer(db, current.parentId) : null;
  }
  return path;
}

/** 1 for top-level containers, 2 for their children, ... (max MAX_CONTAINER_DEPTH). */
export function containerDepth(db, containerId) {
  return containerPath(db, containerId).length;
}

export function childContainers(db, parentId) {
  return db.containers.filter((c) => (c.parentId || null) === (parentId || null));
}

export function itemsIn(db, containerId) {
  return db.items.filter((i) => (i.containerId || null) === (containerId || null));
}

export function isDescendantOf(db, candidateId, ancestorId) {
  let current = getContainer(db, candidateId);
  const guard = new Set();
  while (current && current.parentId && !guard.has(current.id)) {
    guard.add(current.id);
    if (current.parentId === ancestorId) return true;
    current = getContainer(db, current.parentId);
  }
  return false;
}

/** Human breadcrumb, e.g. "Travel Adapter → Tech Pouch → Carry-On Backpack". */
export function itemBreadcrumb(db, item) {
  const parts = [item.name];
  if (item.containerId) {
    const chain = containerPath(db, item.containerId);
    for (const c of [...chain].reverse()) parts.push(c.name);
  } else {
    parts.push('Unassigned');
  }
  return parts.join(' → ');
}

export function containerBreadcrumb(db, container) {
  const chain = containerPath(db, container.id);
  return chain.map((c) => c.name).join(' → ');
}

/** Top-level ancestor of a container (or itself when top-level). */
export function rootContainer(db, containerId) {
  const chain = containerPath(db, containerId);
  return chain.length ? chain[0] : null;
}

/* ------------------------------ persistence ------------------------------ */

export function loadDb() {
  return loadDbForKey(STORAGE_KEY);
}

export function loadDbForTrip(tripId) {
  const key = `${STORAGE_KEY}.${tripId}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.containers)) {
      return normalizeDb(parsed);
    }
    console.warn(`Packout: invalid saved trip data for ${tripId}`);
  } catch (err) {
    console.warn(`Packout: could not read saved trip ${tripId}`, err);
  }
  return null;
}

function loadDbForKey(key) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.containers)) {
        return normalizeDb(parsed);
      }
    }
  } catch (err) {
    console.warn('Packout: could not read saved state, starting fresh', err);
  }
  const fresh = sampleDb();
  saveDb(fresh);
  return fresh;
}

export function saveDb(db) {
  saveDbForKey(db, STORAGE_KEY);
}

export function saveDbForTrip(db, tripId) {
  saveDbForKey(db, `${STORAGE_KEY}.${tripId}`);
}

function saveDbForKey(db, key) {
  try {
    localStorage.setItem(key, JSON.stringify(db));
  } catch (err) {
    console.warn('Packout: could not persist state', err);
  }
}

export function normalizeDb(db) {
  return {
    schema: 1,
    sample: Boolean(db.sample),
    lastUpdated: db.lastUpdated || new Date().toISOString(),
    activeModeId: db.activeModeId || (db.modes && db.modes[0] ? db.modes[0].id : 'mode-all'),
    modes: Array.isArray(db.modes) ? db.modes : emptyDb().modes,
    containers: (db.containers || []).map((c) => ({
      id: c.id,
      name: c.name || 'Container',
      parentId: c.parentId || null,
      packouts: Array.isArray(c.packouts) ? c.packouts : [],
      icon: c.icon || '',
      color: c.color || '',
    })),
    items: (db.items || []).map((i) => ({
      id: i.id,
      name: i.name || 'Item',
      note: i.note || '',
      containerId: i.containerId || null,
      state: ['unpacked', 'packed', 'out'].includes(i.state) ? i.state : 'unpacked',
      packouts: Array.isArray(i.packouts) ? i.packouts : [],
      modeTargets: i.modeTargets && typeof i.modeTargets === 'object' ? i.modeTargets : {},
    })),
  };
}

export function exportFileName() {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `packout-backup-${stamp}.json`;
}

export function importDb(text) {
  const parsed = JSON.parse(text);
  if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.containers)) {
    throw new Error('Not a Packout backup file');
  }
  return normalizeDb(parsed);
}

/* ------------------------------ items ------------------------------ */

export function addItems(db, rawText) {
  const names = String(rawText || '')
    .split(/[,\n;]+/g)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!names.length) return db;
  const newItems = names.map((name) => ({
    id: uid('i'),
    name,
    note: '',
    containerId: null,
    state: 'unpacked',
    packouts: [],
    modeTargets: {},
  }));
  return touch({ ...db, sample: false, items: [...db.items, ...newItems] });
}

export function updateItem(db, itemId, patch) {
  return touch({
    ...db,
    sample: false,
    items: db.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)),
  });
}

export function deleteItem(db, itemId) {
  return touch({ ...db, items: db.items.filter((i) => i.id !== itemId) });
}

export function moveItem(db, itemId, containerId) {
  // Valid target: null (unassigned) or an existing container within depth limit.
  let target = null;
  if (containerId) {
    target = getContainer(db, containerId);
    if (!target) return db;
    if (containerDepth(db, containerId) > MAX_CONTAINER_DEPTH) return db;
  }
  return touch({
    ...db,
    items: db.items.map((i) => (i.id === itemId ? { ...i, containerId: containerId || null } : i)),
  });
}

const STATE_CYCLE = { unpacked: 'packed', packed: 'out', out: 'unpacked' };
export function cycleItemState(db, itemId) {
  const item = getItem(db, itemId);
  if (!item) return db;
  return updateItem(db, itemId, { state: STATE_CYCLE[item.state] || 'unpacked' });
}

export function toggleEntityMode(db, kind, id, modeId) {
  const list = kind === 'item' ? db.items : db.containers;
  const entity = list.find((e) => e.id === id);
  if (!entity) return db;
  const has = (entity.packouts || []).includes(modeId);
  const packouts = has
    ? entity.packouts.filter((m) => m !== modeId)
    : [...(entity.packouts || []), modeId];
  const patch = { packouts };
  if (kind === 'item' && has && entity.modeTargets) {
    const modeTargets = { ...entity.modeTargets };
    delete modeTargets[modeId];
    patch.modeTargets = modeTargets;
  }
  return updateAny(db, kind, id, patch);
}

function updateAny(db, kind, id, patch) {
  const key = kind === 'item' ? 'items' : 'containers';
  return touch({ ...db, [key]: db[key].map((e) => (e.id === id ? { ...e, ...patch } : e)) });
}

export function setItemModeTarget(db, itemId, modeId, containerId) {
  const item = getItem(db, itemId);
  if (!item) return db;
  const modeTargets = { ...(item.modeTargets || {}) };
  if (containerId) modeTargets[modeId] = containerId;
  else delete modeTargets[modeId];
  return updateItem(db, itemId, { modeTargets });
}

/* ------------------------------ containers ------------------------------ */

export function addContainer(db, name, parentId = null, identity = {}) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return db;
  if (parentId) {
    const parent = getContainer(db, parentId);
    if (!parent) return db;
    if (containerDepth(db, parentId) >= MAX_CONTAINER_DEPTH) return db;
  }
  const container = {
    id: uid('c'),
    name: trimmed,
    parentId: parentId || null,
    packouts: [],
    icon: identity.icon || '',
    color: identity.color || '',
  };
  return touch({ ...db, sample: false, containers: [...db.containers, container] });
}

export function updateContainer(db, containerId, patch) {
  return updateAny(db, 'container', containerId, patch);
}

/** Move a container under a new parent (or to top level with parentId=null). */
export function moveContainer(db, containerId, parentId) {
  const container = getContainer(db, containerId);
  if (!container) return db;
  if (parentId === containerId) return db;
  if (parentId && (parentId === containerId || isDescendantOf(db, parentId, containerId))) return db;

  let nextParent = null;
  if (parentId) {
    nextParent = getContainer(db, parentId);
    if (!nextParent) return db;
  }

  // Depth check: simulate the move before committing.
  const depthOfParent = parentId ? containerDepth(db, parentId) : 0;
  const subtreeMaxDepth = maxSubtreeDepth(db, containerId);
  if (depthOfParent + subtreeMaxDepth > MAX_CONTAINER_DEPTH) return db;

  return touch({
    ...db,
    containers: db.containers.map((c) => (c.id === containerId ? { ...c, parentId: parentId || null } : c)),
  });
}

/** Deepest chain length below (and including) the given container. */
function maxSubtreeDepth(db, containerId) {
  let max = 1;
  for (const child of childContainers(db, containerId)) {
    max = Math.max(max, 1 + maxSubtreeDepth(db, child.id));
  }
  return max;
}

/** Remove a container: children move up one level, items move to its parent. */
export function deleteContainer(db, containerId) {
  const container = getContainer(db, containerId);
  if (!container) return db;
  const parentId = container.parentId || null;
  return touch({
    ...db,
    containers: db.containers
      .filter((c) => c.id !== containerId)
      .map((c) => (c.parentId === containerId ? { ...c, parentId } : c)),
    items: db.items.map((i) => (i.containerId === containerId ? { ...i, containerId: parentId } : i)),
  });
}

/** Valid destinations when moving a container (excludes self/descendants and depth violations). */
export function containerMoveTargets(db, containerId) {
  const subtreeDepth = maxSubtreeDepth(db, containerId);
  return db.containers.filter((c) => {
    if (c.id === containerId) return false;
    if (isDescendantOf(db, c.id, containerId)) return false;
    return containerDepth(db, c.id) + subtreeDepth <= MAX_CONTAINER_DEPTH;
  });
}

/* ------------------------------ modes ------------------------------ */

export function addMode(db, name, emoji = '📦') {
  const trimmed = String(name || '').trim();
  if (!trimmed) return db;
  const mode = { id: uid('mode'), name: trimmed, emoji, isAll: false };
  return touch({ ...db, modes: [...db.modes, mode] });
}

export function updateMode(db, modeId, patch) {
  return touch({ ...db, modes: db.modes.map((m) => (m.id === modeId ? { ...m, ...patch } : m)) });
}

export function deleteMode(db, modeId) {
  const mode = getMode(db, modeId);
  if (!mode || mode.isAll) return db;
  const strip = (list) =>
    list.map((e) => {
      const packouts = (e.packouts || []).filter((m) => m !== modeId);
      const modeTargets = { ...(e.modeTargets || {}) };
      delete modeTargets[modeId];
      return { ...e, packouts, modeTargets };
    });
  return touch({
    ...db,
    modes: db.modes.filter((m) => m.id !== modeId),
    items: strip(db.items),
    containers: strip(db.containers),
    activeModeId: db.activeModeId === modeId ? 'mode-all' : db.activeModeId,
  });
}

export function setActiveMode(db, modeId) {
  if (!getMode(db, modeId)) return db;
  return touch({ ...db, activeModeId: modeId });
}

/* ------------------------------ membership ------------------------------ */

export function containerInMode(db, container, modeId) {
  if (!modeId || isAllMode(db, modeId)) return true;
  return (container.packouts || []).includes(modeId);
}

export function itemInMode(db, item, modeId) {
  if (!modeId || isAllMode(db, modeId)) return true;
  return (item.packouts || []).includes(modeId);
}

/* ------------------------------ transition plan ------------------------------ */

/**
 * For the active packout mode, work out which items/containers are not where
 * they should be, and where they should go instead.
 */
export function transitionPlan(db, modeId) {
  const itemMoves = [];
  const containerMoves = [];
  if (!modeId || isAllMode(db, modeId) || !getMode(db, modeId)) return { itemMoves, containerMoves };

  const containersInMode = db.containers.filter((c) => containerInMode(db, c, modeId));

  for (const item of db.items) {
    if (!itemInMode(db, item, modeId)) continue;

    const desiredId = item.modeTargets?.[modeId] && getContainer(db, item.modeTargets[modeId])
      ? item.modeTargets[modeId]
      : null;

    if (desiredId) {
      if (desiredId !== item.containerId) {
        itemMoves.push({ item, fromId: item.containerId, toId: desiredId, kind: 'target' });
      }
      continue;
    }

    // No explicit target: in place when sitting in (or under) a container of this mode.
    const chain = item.containerId ? containerPath(db, item.containerId) : [];
    const inPlace = chain.some((c) => containerInMode(db, c, modeId));
    if (inPlace) continue;

    // Suggest the nearest ancestor container that belongs to the mode,
    // otherwise the first container of this mode in tree order.
    const ancestor = [...chain].reverse().find((c) => containerInMode(db, c, modeId));
    let toId = ancestor ? ancestor.id : null;
    if (!toId && containersInMode.length) {
      const candidate =
        containersInMode.find((c) => (c.parentId || null) === (item.containerId || null)) ||
        containersInMode[0];
      toId = candidate.id;
    }
    if (toId && toId !== item.containerId) {
      itemMoves.push({ item, fromId: item.containerId, toId, kind: 'suggest' });
    } else if (!toId) {
      itemMoves.push({ item, fromId: item.containerId, toId: null, kind: 'needs-container' });
    }
  }

  for (const container of containersInMode) {
    if (!container.parentId) continue;
    const parent = getContainer(db, container.parentId);
    if (parent && !containerInMode(db, parent, modeId)) {
      containerMoves.push({ container, fromId: container.parentId, toId: null, kind: 'take-out' });
    }
  }

  return { itemMoves, containerMoves };
}

/* ------------------------------ room check / search ------------------------------ */

export const ROOM_CHECK_STATES = ['unpacked', 'out'];

export function roomCheckItems(db) {
  return db.items.filter((i) => ROOM_CHECK_STATES.includes(i.state));
}

export function searchItems(db, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const qCompact = q.replace(/\s+/g, '');
  return db.items
    .map((item) => {
      const breadcrumb = itemBreadcrumb(db, item);
      const name = item.name.toLowerCase();
      const note = (item.note || '').toLowerCase();
      const full = `${name} ${note} ${breadcrumb.toLowerCase()}`;
      const nameCompact = name.replace(/\s+/g, '');
      const fullCompact = full.replace(/\s+/g, '');

      let score = 0;
      if (name.includes(q)) score = 100 + (name.startsWith(q) ? 40 : 0);
      else if (breadcrumb.toLowerCase().includes(q)) score = 70;
      else if (note.includes(q)) score = 60;
      else if (isSubsequence(qCompact, nameCompact)) score = 40;
      else if (isSubsequence(qCompact, fullCompact)) score = 25;

      return { item, breadcrumb, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    .slice(0, 24);
}

/** Typo-tolerant matching: every query char appears in order inside the text. */
function isSubsequence(q, text) {
  if (!q) return false;
  let i = 0;
  for (const ch of text) {
    if (ch === q[i]) i += 1;
    if (i === q.length) return true;
  }
  return i === q.length;
}

/* ------------------------------ bulk state changes ------------------------------ */

/**
 * Mark items as packed. `states` limits which current states are affected:
 * ['unpacked'] for "pack everything in this bag", ['unpacked','out'] for
 * "I walked the room, everything is back".
 */
export function packItems(db, ids, states = ['unpacked']) {
  const set = new Set(ids);
  return touch({
    ...db,
    items: db.items.map((i) => (set.has(i.id) && states.includes(i.state) ? { ...i, state: 'packed' } : i)),
  });
}

/** Pack unpacked items in a container subtree, optionally limited to a mode. */
export function packSubtree(db, containerId, modeId) {
  const ids = [];
  const walk = (cid) => {
    for (const item of itemsIn(db, cid)) {
      if (item.state === 'unpacked' && itemInMode(db, item, modeId)) ids.push(item.id);
    }
    for (const child of childContainers(db, cid)) walk(child.id);
  };
  walk(containerId);
  return packItems(db, ids);
}

/* ------------------------------ sample handling ------------------------------ */

export function clearSample(db) {
  return touch({ ...emptyDb(), sample: false });
}

export function reloadSample(db) {
  return touch({ ...sampleDb() });
}
