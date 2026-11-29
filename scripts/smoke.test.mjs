/**
 * Quick logic smoke tests (no test runner needed):
 *   node scripts/smoke.test.mjs
 *
 * Verifies the state model: nesting limits, transitions, search, backup round-trip.
 */
import assert from 'node:assert/strict';
import {
  addItems,
  moveItem,
  moveContainer,
  deleteContainer,
  addContainer,
  transitionPlan,
  searchItems,
  containerDepth,
  itemBreadcrumb,
  importDb,
  updateItem,
  cycleItemState,
  getItem,
  toggleEntityMode,
  deleteMode,
} from '../src/lib/store.js';
import { sampleDb } from '../src/lib/sampleData.js';
import { createChecklist } from '../src/lib/checklist.js';
import { packItems, packSubtree } from '../src/lib/store.js';
import { compareItemCopies, countItemStates, getSyncAction } from '../src/lib/syncPolicy.js';
import {
  cloneTemplateRecord,
  cloneTripRecord,
  createEmptyTripRecord,
  loadTripDb,
  loadTripWorkspace,
  tripRecordFromDriveFile,
} from '../src/lib/tripStore.js';

let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
};

check('sample data loads with 4 modes and nested containers', () => {
  const db = sampleDb();
  assert.equal(db.modes.length, 4);
  assert.ok(db.containers.length >= 6);
  assert.equal(containerDepth(db, 'c-satchel'), 2); // nested inside Carry-On
});

check('first sync with an existing Drive file always asks before choosing a copy', () => {
  for (const [localTime, remoteTime] of [[20, 10], [10, 20], [10, 10]]) {
    assert.equal(
      getSyncAction({ hasBaseline: false, localDirty: false, localTime, remoteTime }),
      'conflict',
    );
  }
});

check('established sync still downloads newer Drive data and uploads newer local data', () => {
  assert.equal(
    getSyncAction({ hasBaseline: true, localDirty: false, localTime: 10, remoteTime: 20 }),
    'download',
  );
  assert.equal(
    getSyncAction({ hasBaseline: true, localDirty: false, localTime: 20, remoteTime: 10 }),
    'upload',
  );
});

check('brain dump splits on commas and newlines', () => {
  let db = sampleDb();
  db = addItems(db, 'sun hat, bug spray\npower strip; laundry pods');
  const names = db.items.map((i) => i.name);
  assert.ok(names.includes('sun hat'));
  assert.ok(names.includes('bug spray'));
  assert.ok(names.includes('power strip'));
  assert.ok(names.includes('laundry pods'));
  assert.equal(db.items.filter((i) => !i.containerId).length >= 4, true);
});

check('transition plan reproduces the spec example (Passport & Power Bank → Small Satchel for Walking Around)', () => {
  const db = sampleDb();
  const { itemMoves, containerMoves } = transitionPlan(db, 'mode-walk');
  const names = itemMoves.map((m) => m.item.name).sort();
  assert.deepEqual(
    names,
    ['Passport', 'Power Bank 20000mAh', 'Prescription Meds', 'Sunscreen SPF50'].sort(),
  );
  for (const move of itemMoves.filter((m) => ['i-passport', 'i-powerbank'].includes(m.item.id))) {
    assert.equal(move.fromId, 'c-carryon');
    assert.equal(move.toId, 'c-satchel');
  }
  // Small Satchel + Tech Pouch live inside the Carry-On which is not in Walking mode
  const movedContainers = containerMoves.map((m) => m.container.id).sort();
  assert.deepEqual(movedContainers, ['c-satchel', 'c-tech']);
});

check('no transition moves in All Gear mode', () => {
  const db = sampleDb();
  const { itemMoves, containerMoves } = transitionPlan(db, 'mode-all');
  assert.equal(itemMoves.length, 0);
  assert.equal(containerMoves.length, 0);
});

check('explicit mode targets win over suggestions', () => {
  let db = sampleDb();
  db = moveItem(db, 'i-passport', 'c-satchel');
  const { itemMoves } = transitionPlan(db, 'mode-walk');
  assert.equal(itemMoves.find((m) => m.item.id === 'i-passport'), undefined);
});

check('container nesting is capped at 3 levels', () => {
  let db = sampleDb();
  db = addContainer(db, 'Passport Sleeve', 'c-satchel'); // level 3 — ok
  const sleeve = db.containers.find((c) => c.name === 'Passport Sleeve');
  assert.equal(containerDepth(db, sleeve.id), 3);
  db = addContainer(db, 'Too Deep', sleeve.id); // level 4 — rejected
  assert.equal(db.containers.find((c) => c.name === 'Too Deep'), undefined);
});

check('moving a parent updates breadcrumbs of everything inside', () => {
  let db = sampleDb();
  assert.match(itemBreadcrumb(db, getItem(db, 'i-passport')), /Small Satchel|Carry-On/);
  db = moveContainer(db, 'c-satchel', null); // take out to top level
  const crumb = itemBreadcrumb(db, getItem(db, 'i-boardingpass'));
  assert.equal(crumb, 'Boarding Pass (printed) → Small Satchel');
});

check('cannot move a container into its own descendant', () => {
  const db = sampleDb();
  const after = moveContainer(db, 'c-carryon', 'c-satchel');
  assert.equal(after.containers.find((c) => c.id === 'c-carryon').parentId, null);
});

check('delete container keeps items (moved up one level)', () => {
  let db = sampleDb();
  const before = db.items.filter((i) => i.containerId === 'c-tech').length;
  db = deleteContainer(db, 'c-tech');
  const nowInCarryon = db.items.filter((i) => i.containerId === 'c-carryon').length;
  assert.ok(before > 0);
  assert.ok(nowInCarryon > 0);
});

check('item state cycles unpacked → packed → out → unpacked', () => {
  let db = sampleDb();
  db = cycleItemState(db, 'i-adapter');
  assert.equal(getItem(db, 'i-adapter').state, 'packed');
  db = cycleItemState(db, 'i-adapter');
  assert.equal(getItem(db, 'i-adapter').state, 'out');
  db = cycleItemState(db, 'i-adapter');
  assert.equal(getItem(db, 'i-adapter').state, 'unpacked');
});

check('editing an item updates its name and note without changing its other data', () => {
  const db = sampleDb();
  const updated = updateItem(db, 'i-passport', { name: 'Passport card', note: 'Keep in wallet' });
  const item = getItem(updated, 'i-passport');
  assert.equal(item.name, 'Passport card');
  assert.equal(item.note, 'Keep in wallet');
  assert.equal(item.state, getItem(db, 'i-passport').state);
  assert.equal(updated.sample, false);
});

check('packout toggles affect membership; deleting a mode cleans up', () => {
  let db = sampleDb();
  db = toggleEntityMode(db, 'item', 'i-adapter', 'mode-hotel');
  assert.ok(getItem(db, 'i-adapter').packouts.includes('mode-hotel'));
  db = deleteMode(db, 'mode-hotel');
  assert.equal(getItem(db, 'i-adapter').packouts.includes('mode-hotel'), false);
  assert.equal(db.modes.find((m) => m.id === 'mode-hotel'), undefined);
});

check('search returns breadcrumb paths', () => {
  const db = sampleDb();
  const results = searchItems(db, 'travel adapter');
  assert.ok(results.length >= 1);
  assert.match(results[0].breadcrumb, /Universal Travel Adapter → Tech Pouch → Carry-On Backpack/);
});

check('JSON export → import round-trip preserves state', () => {
  const db = sampleDb();
  const restored = importDb(JSON.stringify(db));
  assert.equal(restored.items.length, db.items.length);
  assert.equal(restored.containers.length, db.containers.length);
  assert.equal(restored.lastUpdated, db.lastUpdated);
});

check('print checklists include all items or only items directly assigned to the selected mode', () => {
  const db = sampleDb();
  const all = createChecklist(db);
  const walking = createChecklist(db, { modeId: 'mode-walk' });
  const allIds = [
    ...all.unassigned.map((item) => item.id),
    ...all.sections.flatMap((section) => flattenSectionItems(section).map((item) => item.id)),
  ];
  const walkingIds = [
    ...walking.unassigned.map((item) => item.id),
    ...walking.sections.flatMap((section) => flattenSectionItems(section).map((item) => item.id)),
  ];
  assert.equal(all.count, db.items.length);
  assert.deepEqual(new Set(walkingIds), new Set(db.items.filter((item) => item.packouts.includes('mode-walk')).map((item) => item.id)));
});

check('container print checklist includes its complete nested subtree and excludes unrelated items', () => {
  const db = sampleDb();
  const checklist = createChecklist(db, { containerId: 'c-carryon' });
  const includedIds = checklist.sections.flatMap((section) => flattenSectionItems(section).map((item) => item.id));
  assert.ok(includedIds.includes('i-adapter'));
  assert.ok(includedIds.includes('i-passport'));
  assert.ok(!includedIds.includes('i-clothes'));
  assert.equal(checklist.count, includedIds.length);
});

check('container identity and JSON round-trip preserve icon and colour', () => {
  const db = sampleDb();
  const tech = db.containers.find((container) => container.id === 'c-tech');
  assert.equal(tech.icon, '🔌');
  assert.equal(tech.color, '#10b981');
  const restored = importDb(JSON.stringify(db));
  assert.equal(restored.containers.find((container) => container.id === 'c-tech').icon, '🔌');
  assert.equal(restored.containers.find((container) => container.id === 'c-tech').color, '#10b981');
});

check('fuzzy search tolerates typos ("travle adapter")', () => {
  const db = sampleDb();
  const results = searchItems(db, 'travle adapter');
  assert.ok(results.length >= 1);
  assert.equal(results[0].item.id, 'i-adapter');
  // Exact matches still rank first.
  assert.equal(searchItems(db, 'passport')[0].item.id, 'i-passport');
});

check('packSubtree packs a whole bag but leaves "In Use / Out" alone', () => {
  let db = sampleDb();
  const before = db.items.filter((i) => i.state === 'unpacked').length;
  assert.ok(before > 0);
  db = packSubtree(db, 'c-carryon'); // includes nested Small Satchel + Tech Pouch
  // Everything inside Carry-On (at any depth) is now packed or out — never unpacked.
  const stillUnpacked = db.items.filter((i) => {
    if (i.state !== 'unpacked') return false;
    let cur = i.containerId ? db.containers.find((c) => c.id === i.containerId) : null;
    const seen = new Set();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      if (cur.id === 'c-carryon') return true;
      cur = cur.parentId ? db.containers.find((c) => c.id === cur.parentId) : null;
    }
    return false;
  });
  assert.equal(stillUnpacked.length, 0);
  // "In Use / Out" items keep their state (they're still on the desk).
  assert.ok(db.items.some((i) => i.state === 'out'));
});

check('packSubtree respects the selected mode', () => {
  const db = {
    ...sampleDb(),
    items: [
      { id: 'mode-item', name: 'Mode item', containerId: 'c-carryon', state: 'unpacked', packouts: ['mode-flight'] },
      { id: 'other-item', name: 'Other item', containerId: 'c-carryon', state: 'unpacked', packouts: ['mode-walk'] },
    ],
  };
  const next = packSubtree(db, 'c-carryon', 'mode-flight');
  assert.equal(next.items.find((item) => item.id === 'mode-item').state, 'packed');
  assert.equal(next.items.find((item) => item.id === 'other-item').state, 'unpacked');
});

check('packItems with out-state covers room-check bulk actions', () => {
  let db = sampleDb();
  const ids = db.items.filter((i) => i.state !== 'packed').map((i) => i.id);
  db = packItems(db, ids, ['unpacked', 'out']);
  assert.equal(db.items.filter((i) => i.state !== 'packed').length, 0);
});

check('sync conflict comparison counts states and identifies item differences', () => {
  const local = sampleDb();
  const remote = JSON.parse(JSON.stringify(local));

  remote.items = remote.items.filter((item) => item.id !== 'i-umbrella');
  remote.items.push({
    id: 'i-drive-only',
    name: 'Drive-only item',
    containerId: 'c-tech',
    state: 'out',
  });
  const passport = remote.items.find((item) => item.id === 'i-passport');
  passport.state = 'unpacked';
  passport.containerId = 'c-satchel';

  assert.deepEqual(countItemStates(local), {
    packed: local.items.filter((item) => item.state === 'packed').length,
    unpacked: local.items.filter((item) => item.state === 'unpacked').length,
    out: local.items.filter((item) => item.state === 'out').length,
  });

  const diff = compareItemCopies(local, remote);
  assert.deepEqual(diff.missingFromLocal.map((item) => item.id), ['i-drive-only']);
  assert.deepEqual(diff.missingFromRemote.map((item) => item.id), ['i-umbrella']);
  assert.ok(diff.changedState.some((item) => item.id === 'i-passport'));
  assert.ok(diff.movedContainers.some((item) => item.id === 'i-passport'));

  const move = diff.movedContainers.find((item) => item.id === 'i-passport');
  assert.equal(move.localContainer, 'Carry-On Backpack');
  assert.equal(move.remoteContainer, 'Small Satchel');
});

check('trip workspaces migrate existing data and isolate reusable trip copies', () => {
  const entries = new Map();
  globalThis.localStorage = {
    getItem: (key) => entries.get(key) || null,
    setItem: (key, value) => entries.set(key, String(value)),
  };
  const original = sampleDb();
  localStorage.setItem('packout.db.v1', JSON.stringify(original));

  const workspace = loadTripWorkspace();
  assert.equal(workspace.catalog.activeTripId, 'trip-default');
  assert.equal(workspace.catalog.trips[0].fileName, 'packout-sync-data.json');
  assert.equal(loadTripDb('trip-default').items.length, original.items.length);

  const template = cloneTemplateRecord('Winter city break', original);
  const tripA = cloneTripRecord('Conference, 3 nights', loadTripDb(template.id));
  const tripB = cloneTripRecord('Conference copy', loadTripDb(template.id));
  assert.equal(loadTripDb(tripA.id).items.length, original.items.length);
  assert.equal(loadTripDb(tripB.id).items.length, original.items.length);
  assert.notEqual(tripA.fileName, tripB.fileName);
  assert.deepEqual(tripRecordFromDriveFile({
    name: tripA.fileName,
    description: tripA.name,
  }), tripA);

  const blank = createEmptyTripRecord('Empty trip');
  assert.equal(loadTripDb(blank.id).items.length, 0);
});

console.log(`\n${passed} checks passed.`);

function flattenSectionItems(section) {
  return [
    ...section.items,
    ...section.children.flatMap(flattenSectionItems),
  ];
}
