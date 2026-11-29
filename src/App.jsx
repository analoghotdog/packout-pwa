import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as S from './lib/store.js';
import { listTripFiles } from './lib/driveSync.js';
import { downloadJson, cx, packedStats } from './lib/ui.js';
import { pushSnapshot, restorePointDb } from './lib/history.js';
import { useDriveSync } from './lib/useDriveSync.js';
import useMediaQuery from './lib/useMediaQuery.js';
import {
  cloneTemplateRecord,
  cloneTripRecord,
  createEmptyTripRecord,
  loadTripDb,
  loadTripWorkspace,
  saveTripCatalog,
  tripRecordFromDriveFile,
} from './lib/tripStore.js';

import TopBar from './components/TopBar.jsx';
import ModeSwitcher from './components/ModeSwitcher.jsx';
import TransitionBanner from './components/TransitionBanner.jsx';
import { BrainDumpInput, UnassignedPile } from './components/BrainDump.jsx';
import ContainerCard, { hasVisibleContent } from './components/ContainerCard.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import ModesModal from './components/ModesModal.jsx';
import ConflictModal from './components/ConflictModal.jsx';
import ChecklistExportModal from './components/ChecklistExportModal.jsx';
import ChecklistPrintView from './components/ChecklistPrintView.jsx';
import TripSwitcher from './components/TripSwitcher.jsx';
import TripsModal from './components/TripsModal.jsx';
import {
  ClipboardCheck,
  Sparkles,
  PackageOpen,
  Check,
  Download,
  Undo2,
  ChevronsUp,
  ChevronsDown,
  Printer,
} from 'lucide-react';
import { createChecklist } from './lib/checklist.js';

const TOPBAR_OFFSET = '7rem';

export default function App() {
  const [workspace] = useState(() => loadTripWorkspace());
  const wide = useMediaQuery('(min-width: 1024px)');
  const [layout, setLayout] = useState(() => {
    try {
      const saved = localStorage.getItem('packout.layout');
      if (saved === 'organise' || saved === 'pack') return saved;
    } catch (err) {
      console.warn('Packout: could not read layout preference', err);
    }
    return wide ? 'organise' : 'pack';
  });
  const [db, setDb] = useState(workspace.db);
  const [tripCatalog, setTripCatalog] = useState(workspace.catalog);
  const [query, setQuery] = useState('');
  const [brainDumpText, setBrainDumpText] = useState('');
  const [roomCheck, setRoomCheck] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tripsOpen, setTripsOpen] = useState(false);
  const [checklistExportOpen, setChecklistExportOpen] = useState(false);
  const [printChecklist, setPrintChecklist] = useState(null);
  const [modesOpen, setModesOpen] = useState(false);
  const [focusedContainerId, setFocusedContainerId] = useState(null);
  const [expandedContainerIds, setExpandedContainerIds] = useState(new Set());
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [toast, setToast] = useState(null); // { message, actionLabel, onAction }
  const [undoDepth, setUndoDepth] = useState(0);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [updateReady, setUpdateReady] = useState(false);
  const toastTimer = useRef(null);
  const toastPausedRef = useRef(false);
  const undoStack = useRef([]);
  const knownContainerIds = useRef(new Set());
  const dbRef = useRef(db);
  const tripCatalogRef = useRef(tripCatalog);
  dbRef.current = db;
  tripCatalogRef.current = tripCatalog;

  /* ---------------- toasts + undo ---------------- */
  const scheduleToastDismiss = useCallback((duration) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    if (!toastPausedRef.current) {
      toastTimer.current = setTimeout(() => setToast(null), duration);
    }
  }, []);

  const showToast = useCallback((message, action = null) => {
    setToast({ message, action });
    scheduleToastDismiss(action ? 6000 : 2800);
  }, [scheduleToastDismiss]);

  const pauseToastDismiss = () => {
    toastPausedRef.current = true;
    if (toastTimer.current) clearTimeout(toastTimer.current);
  };

  const onPrintChecklist = ({ title, options }) => {
    setPrintChecklist({
      checklist: createChecklist(db, options),
      title,
      tripName: activeTrip.name,
      printedAt: new Date().toLocaleString(),
    });
    setChecklistExportOpen(false);
  };

  const resumeToastDismiss = () => {
    if (!toastPausedRef.current) return;
    toastPausedRef.current = false;
    if (toast) scheduleToastDismiss(toast.action ? 6000 : 2800);
  };

  const pushUndo = useCallback(() => {
    undoStack.current.push(dbRef.current);
    if (undoStack.current.length > 12) undoStack.current.shift();
    setUndoDepth(undoStack.current.length);
  }, []);

  const undo = useCallback(() => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    setUndoDepth(undoStack.current.length);
    setDb(prev);
    showToast('Change undone');
  }, [showToast]);

  /** Apply a mutation and offer Undo in the toast. */
  const commitUndoable = useCallback(
    (fn, message) => {
      pushUndo();
      const next = fn(dbRef.current);
      setDb(next);
      showToast(message, { label: 'Undo', onAction: undo });
    },
    [pushUndo, undo, showToast],
  );

  const activeTrip = tripCatalog.trips.find(
    (trip) => trip.id === tripCatalog.activeTripId && trip.type === 'trip',
  );
  const sync = useDriveSync({
    db,
    setDb,
    onNotice: showToast,
    tripId: activeTrip.id,
    tripName: activeTrip.name,
    syncFileName: activeTrip.fileName,
  });

  // Local-first: persist every change immediately; keep throttled restore points.
  useEffect(() => {
    S.saveDbForTrip(db, activeTrip.id);
    pushSnapshot(db, { tripId: activeTrip.id });
  }, [db, activeTrip.id]);

  useEffect(() => {
    saveTripCatalog(tripCatalog);
  }, [tripCatalog]);

  useEffect(() => {
    try {
      localStorage.setItem('packout.layout', layout);
    } catch (err) {
      console.warn('Packout: could not save layout preference', err);
    }
  }, [layout]);

  useEffect(() => {
    if (!sync.connected) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const files = await listTripFiles();
        if (cancelled) return;
        const discovered = files.map(tripRecordFromDriveFile).filter(Boolean);
        setTripCatalog((current) => {
          const knownIds = new Set(current.trips.map((trip) => trip.id));
          const additions = discovered.filter((trip) => !knownIds.has(trip.id));
          return additions.length
            ? { ...current, trips: [...current.trips, ...additions] }
            : current;
        });
      } catch (err) {
        if (!cancelled) {
          console.warn('Packout: could not discover trips in Google Drive', err);
          showToast('Could not load trips from Google Drive');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sync.connected, showToast]);

  useEffect(() => {
    setExpandedContainerIds((current) => {
      const validIds = new Set(db.containers.map((container) => container.id));
      const next = new Set([...current].filter((id) => validIds.has(id)));
      for (const id of validIds) {
        if (!knownContainerIds.current.size || !knownContainerIds.current.has(id)) next.add(id);
      }
      knownContainerIds.current = validIds;
      return next;
    });
    if (focusedContainerId && !S.getContainer(db, focusedContainerId)) setFocusedContainerId(null);
  }, [db]);

  useEffect(() => {
    const unassignedIds = new Set(
      db.items
        .filter((item) => !item.containerId && (!roomCheck || item.state !== 'packed'))
        .map((item) => item.id),
    );
    setSelectedIds((current) => {
      const next = new Set([...current].filter((id) => unassignedIds.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [db.items, roomCheck]);

  // PWA lifecycle: update available + install prompt.
  useEffect(() => {
    const onUpdate = () => setUpdateReady(true);
    const onInstallPrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('packout:update-available', onUpdate);
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('packout:update-available', onUpdate);
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (updateReady) {
      showToast('New version of Packout is ready', {
        label: 'Reload',
        onAction: () => window.location.reload(),
      });
      setUpdateReady(false);
    }
  }, [updateReady, showToast]);

  useEffect(() => {
    if (!printChecklist) return undefined;
    const previousTitle = document.title;
    document.title = `${printChecklist.tripName} - ${printChecklist.title}`.replace(/[\\/:*?"<>|]+/g, '-');
    const clearPrintChecklist = () => {
      document.title = previousTitle;
      setPrintChecklist(null);
    };
    const timer = setTimeout(() => window.print(), 150);
    window.addEventListener('afterprint', clearPrintChecklist);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('afterprint', clearPrintChecklist);
      document.title = previousTitle;
    };
  }, [printChecklist]);

  // Keyboard shortcuts: "/" focuses search, "?" shows a hint toast.
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target && e.target.tagName) || '';
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        const el = document.getElementById('packout-search');
        if (el) el.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const activeModeId = db.activeModeId;
  const activeMode = S.getMode(db, activeModeId);
  const isAll = Boolean(activeMode && activeMode.isAll);
  const searchResults = useMemo(() => S.searchItems(db, query), [db, query]);
  const stats = useMemo(() => packedStats(db), [db]);

  /* ---------------- mutation helpers (all immutable + timestamped) ---------------- */
  const mut = (fn) => (...args) => setDb((d) => fn(d, ...args));
  const onAddItems = mut(S.addItems);
  const onMoveItem = (itemId, containerId) =>
    commitUndoable((d) => S.moveItem(d, itemId, containerId), 'Item moved');
  const onCycleState = mut(S.cycleItemState);
  const onUpdateItem = (id, patch) =>
    commitUndoable((d) => S.updateItem(d, id, patch), 'Item updated');
  const onToggleMode = mut(S.toggleEntityMode);
  const onAddContainer = mut(S.addContainer);
  const onUpdateContainer = mut(S.updateContainer);
  const onMoveContainer = (containerId, parentId) =>
    commitUndoable((d) => S.moveContainer(d, containerId, parentId), 'Container moved');
  const onSelectMode = mut(S.setActiveMode);
  const onUpdateMode = mut(S.updateMode);

  const onDeleteItem = (id) =>
    commitUndoable((d) => S.deleteItem(d, id), 'Item deleted');
  const onDeleteContainer = (id) =>
    commitUndoable((d) => S.deleteContainer(d, id), 'Container deleted');
  const onDeleteMode = (id) =>
    commitUndoable((d) => S.deleteMode(d, id), 'Packout mode deleted');

  const onAddMode = (name, emoji) => {
    setDb((d) => S.addMode(d, name, emoji));
    showToast(`Mode “${name}” created — tag items & containers to include them`);
  };

  const onPackSubtree = (containerId) => {
    const before = S.roomCheckItems(dbRef.current).filter((i) => {
      const chain = i.containerId ? S.containerPath(dbRef.current, i.containerId) : [];
      return i.state === 'unpacked' && (i.containerId === containerId || chain.some((c) => c.id === containerId));
    }).length;
    if (!before) return;
    commitUndoable((d) => S.packSubtree(d, containerId), `Marked ${before} item(s) packed`);
  };

  const onMoveItemsBulk = (moves) => {
    commitUndoable(
      (d) => moves.reduce((acc, m) => S.moveItem(acc, m.item.id, m.toId), d),
      `${moves.length} item(s) moved into place`,
    );
  };

  const onMarkAllPacked = () => {
    const ids = S.roomCheckItems(dbRef.current).map((i) => i.id);
    if (!ids.length) return;
    commitUndoable((d) => S.packItems(d, ids, ['unpacked', 'out']), `All ${ids.length} item(s) marked packed`);
  };

  const onClearPile = () => {
    if (!window.confirm('Delete all unassigned items?')) return;
    commitUndoable(
      (d) => ({
        ...d,
        sample: false,
        lastUpdated: new Date().toISOString(),
        items: d.items.filter((i) => i.containerId),
      }),
      'Brain dump cleared',
    );
  };

  /* ---------------- backup / sample / restore ---------------- */
  const onExport = () => {
    downloadJson(db, S.exportFileName());
    showToast('Backup downloaded');
  };

  const activateTrip = (trip, nextCatalog) => {
    S.saveDbForTrip(dbRef.current, tripCatalogRef.current.activeTripId);
    setTripCatalog(nextCatalog);
    setDb(loadTripDb(trip.id));
    setQuery('');
    setRoomCheck(false);
    setFocusedContainerId(null);
    setExpandedContainerIds(new Set());
    setSelectedIds(new Set());
    knownContainerIds.current = new Set();
    undoStack.current = [];
    setUndoDepth(0);
  };

  const onSwitchTrip = (tripId) => {
    const catalog = tripCatalogRef.current;
    const trip = catalog.trips.find((entry) => entry.id === tripId && entry.type === 'trip');
    if (!trip || trip.id === catalog.activeTripId) return;
    activateTrip(trip, { ...catalog, activeTripId: trip.id });
  };

  const onCreateTrip = (name = 'New trip') => {
    const trip = createEmptyTripRecord(name);
    const catalog = tripCatalogRef.current;
    activateTrip(trip, { ...catalog, activeTripId: trip.id, trips: [...catalog.trips, trip] });
    showToast(`Created ${trip.name}`);
  };

  const onDuplicateTrip = (name) => {
    const catalog = tripCatalogRef.current;
    const source = catalog.trips.find((trip) => trip.id === catalog.activeTripId);
    if (!source) return;
    const trip = cloneTripRecord(name || `${source.name} copy`, dbRef.current);
    activateTrip(trip, { ...catalog, activeTripId: trip.id, trips: [...catalog.trips, trip] });
    showToast(`Duplicated as ${trip.name}`);
  };

  const onSaveAsTemplate = (name) => {
    const template = cloneTemplateRecord(name, dbRef.current);
    setTripCatalog((current) => ({ ...current, trips: [...current.trips, template] }));
    showToast(`Saved ${template.name} as a template`);
  };

  const onStartFromTemplate = (templateId, name) => {
    const catalog = tripCatalogRef.current;
    const template = catalog.trips.find((trip) => trip.id === templateId && trip.type === 'template');
    if (!template) return;
    const trip = cloneTripRecord(name || template.name, loadTripDb(template.id));
    activateTrip(trip, { ...catalog, activeTripId: trip.id, trips: [...catalog.trips, trip] });
    showToast(`Started ${trip.name}`);
  };

  const onImportFile = async (file) => {
    try {
      const text = await file.text();
      const next = S.importDb(text);
      pushSnapshot(dbRef.current, { force: true, tripId: tripCatalogRef.current.activeTripId });
      pushUndo();
      setDb(next);
      showToast('Backup imported', { label: 'Undo', onAction: undo });
    } catch (err) {
      window.alert(`Import failed: ${err.message}`);
    }
  };

  const onClearSample = () => {
    pushSnapshot(dbRef.current, { force: true, tripId: tripCatalogRef.current.activeTripId });
    commitUndoable((d) => S.clearSample(d), 'Cleared — fresh start with your packout modes');
    setSettingsOpen(false);
  };

  const onLoadSample = () => {
    pushSnapshot(dbRef.current, { force: true, tripId: tripCatalogRef.current.activeTripId });
    commitUndoable((d) => S.reloadSample(d), 'Sample trip loaded');
    setSettingsOpen(false);
  };

  const onRestorePoint = (entry) => {
    pushSnapshot(dbRef.current, { force: true, tripId: tripCatalogRef.current.activeTripId });
    pushUndo();
    setDb(restorePointDb(entry));
    showToast('Restore point applied', { label: 'Undo', onAction: undo });
    setSettingsOpen(false);
  };

  /* ---------------- search jump ---------------- */
  const flashIntoView = (el) => {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('ring-2', 'ring-sky-400', 'ring-offset-2');
    setTimeout(() => el.classList.remove('ring-2', 'ring-sky-400', 'ring-offset-2'), 1800);
  };

  const onJump = (itemId) => {
    setQuery('');
    const item = S.getItem(dbRef.current, itemId);
    if (item?.containerId) selectContainer(item.containerId);
    setTimeout(() => {
      let el = document.getElementById(`item-${itemId}`);
      if (!el && roomCheck) {
        setRoomCheck(false);
        setTimeout(() => {
          const retry = document.getElementById(`item-${itemId}`);
          if (retry) flashIntoView(retry);
        }, 120);
        return;
      }
      if (el) flashIntoView(el);
    }, 120);
  };

  const scrollToUnassigned = () => {
    const pile = document.getElementById('unassigned-pile');
    if (pile) {
      pile.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (roomCheck) {
      setRoomCheck(false);
      setTimeout(() => {
        document.getElementById('unassigned-pile')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    }
  };

  /* ---------------- derived views ---------------- */
  const topLevel = S.childContainers(db, null).filter((c) =>
    roomCheck ? hasVisibleContent(db, c.id, true) : true,
  );
  const unassigned = db.items.filter((i) => !i.containerId);
  const visibleUnassigned = roomCheck ? unassigned.filter((i) => i.state !== 'packed') : unassigned;
  const roomItems = S.roomCheckItems(db);
  const hasAnything = db.items.length > 0 || db.containers.length > 0;
  const sidebar = wide && layout === 'organise';
  const packLayout = !wide || layout === 'pack';

  const focusedContainer = focusedContainerId ? S.getContainer(db, focusedContainerId) : null;
  const focusedBreadcrumb = focusedContainer ? S.containerBreadcrumb(db, focusedContainer) : '';

  const toggleContainerExpanded = (containerId) => {
    setExpandedContainerIds((current) => {
      const next = new Set(current);
      if (next.has(containerId)) next.delete(containerId);
      else next.add(containerId);
      return next;
    });
  };

  const expandAllContainers = () => {
    setExpandedContainerIds(new Set(db.containers.map((container) => container.id)));
  };

  const collapseAllContainers = () => {
    setExpandedContainerIds(new Set());
  };

  useEffect(() => {
    if (!wide) {
      setExpandedContainerIds(new Set(dbRef.current.containers.map((container) => container.id)));
    } else if (layout === 'organise') {
      setExpandedContainerIds(new Set());
    }
  }, [wide, layout]);

  const setWorkspaceLayout = (nextLayout) => {
    if (nextLayout === layout) return;
    setLayout(nextLayout);
    setSelectedIds(new Set());
    if (nextLayout === 'organise') collapseAllContainers();
    else expandAllContainers();
  };

  const toggleSelected = (ids, selected) => {
    if (selected === true) {
      setSelectedIds(new Set(ids));
      return;
    }
    setSelectedIds((current) => {
      const next = new Set(current);
      if (ids.length === 0 && selected === false) next.clear();
      else {
        for (const id of ids) {
          if (selected === true) next.add(id);
          else if (selected === false) next.delete(id);
          else if (next.has(id)) next.delete(id);
          else next.add(id);
        }
      }
      return next;
    });
  };

  const onMoveItemsTo = (ids, containerId) => {
    const unassignedIds = new Set(
      dbRef.current.items.filter((item) => !item.containerId).map((item) => item.id),
    );
    const list = [...ids].filter((id) => unassignedIds.has(id));
    if (!list.length) return;
    const target = containerId ? S.getContainer(dbRef.current, containerId) : null;
    commitUndoable(
      (d) => list.reduce((acc, id) => S.moveItem(acc, id, containerId), d),
      `${list.length} item(s) moved to ${target ? target.name : 'the pile'}`,
    );
    setSelectedIds(new Set());
  };

  const onExpand = (containerId) => {
    setExpandedContainerIds((current) => new Set([...current, containerId]));
  };

  const selectContainer = (containerId) => {
    setFocusedContainerId(containerId);
    setExpandedContainerIds((current) => {
      const next = new Set(current);
      next.add(containerId);
      let container = S.getContainer(db, containerId);
      while (container?.parentId) {
        next.add(container.parentId);
        container = S.getContainer(db, container.parentId);
      }
      return next;
    });
  };

  const onSyncClick = () => {
    if (sync.connected) sync.syncNow({ interactive: true });
    else if (!sync.getClientId()) setSettingsOpen(true);
    else sync.connect();
  };

  const modeSwitcher = (
    <div className="flex min-w-0 items-center gap-3">
      <div className="min-w-0 flex-1">
        <ModeSwitcher
          db={db}
          activeModeId={activeModeId}
          onSelect={onSelectMode}
          onManage={() => setModesOpen(true)}
          onAddMode={() => {
            const name = window.prompt('Name for the new packout mode (e.g. “Day Trip”):');
            if (name && name.trim()) onAddMode(name.trim(), '📦');
          }}
        />
      </div>
      <button
        type="button"
        onClick={() => setChecklistExportOpen(true)}
        aria-label="Print checklist"
        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 text-[12px] font-semibold text-ink-600 transition hover:border-sky-300 hover:text-sky-700"
        title="Print all items or the current mode"
      >
        <Printer size={14} />
        <span className="hidden sm:inline">Print</span>
      </button>
      {wide && (
        <div className="inline-flex shrink-0 rounded-xl border border-ink-200 bg-white p-1" aria-label="Layout">
          {['organise', 'pack'].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setWorkspaceLayout(option)}
              aria-pressed={layout === option}
              className={cx(
                'rounded-lg px-3 py-1.5 text-[12px] font-semibold capitalize transition',
                layout === option ? 'bg-ink-900 text-white' : 'text-ink-500 hover:text-ink-800',
              )}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const tripSwitcher = (
    <TripSwitcher
      trips={tripCatalog.trips.filter((trip) => trip.type === 'trip')}
      activeTripId={activeTrip.id}
      onSwitchTrip={onSwitchTrip}
      onOpenManager={() => setTripsOpen(true)}
    />
  );

  const readinessStrip = (
    <StatsStrip
      db={db}
      stats={stats}
      activeModeId={activeModeId}
      isAll={isAll}
      roomCheck={roomCheck}
      onJumpToUnassigned={scrollToUnassigned}
      sidebar={sidebar}
    />
  );

  const transitionChecklist = !isAll && (
    <TransitionBanner
      db={db}
      activeModeId={activeModeId}
      onMoveItem={onMoveItem}
      onMoveContainer={onMoveContainer}
      onMoveItemsBulk={onMoveItemsBulk}
    />
  );

  const roomCheckBanner = roomCheck && (
    <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900 shadow-card">
      <ClipboardCheck size={17} className="shrink-0 text-amber-600" />
      <p className="flex-1 min-w-[14rem]">
        {roomItems.length === 0 ? (
          <>
            <span className="font-semibold">🎉 Room check clear</span> — nothing left behind. You're good to close that
            door.
          </>
        ) : (
          <>
            <span className="font-semibold">Re-pack / room check:</span> showing only{' '}
            <strong>{roomItems.filter((i) => i.state === 'unpacked').length} unpacked</strong> and{' '}
            <strong>{roomItems.filter((i) => i.state === 'out').length} in use / out</strong> items. Tap a state badge
            to tick things off.
          </>
        )}
      </p>
      {roomItems.length > 0 && (
        <button
          type="button"
          onClick={onMarkAllPacked}
          className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-amber-600"
          title="I walked the room — mark everything as packed (undo available)"
        >
          <Check size={13} />
          Mark all packed
        </button>
      )}
    </div>
  );

  const containerWorkspace = hasAnything ? (
    <>
      <div className="flex min-w-0 items-center gap-2">
        {focusedContainer ? (
          <button
            type="button"
            onClick={() => setFocusedContainerId(null)}
            className="min-w-0 flex-1 truncate rounded-xl border border-ink-200 bg-white px-3 py-2 text-left text-[12px] text-ink-600"
            title={focusedBreadcrumb}
            aria-label={`Clear breadcrumb: ${focusedBreadcrumb}`}
          >
            {focusedBreadcrumb}
          </button>
        ) : (
          <div className="flex-1" />
        )}
        <button
          type="button"
          onClick={expandAllContainers}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-ink-200 bg-white px-2.5 text-[11px] font-medium text-ink-600"
          title="Expand all containers"
        >
          <ChevronsDown size={13} />
          <span className="hidden sm:inline">Expand all</span>
        </button>
        <button
          type="button"
          onClick={collapseAllContainers}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-ink-200 bg-white px-2.5 text-[11px] font-medium text-ink-600"
          title="Collapse all containers"
        >
          <ChevronsUp size={13} />
          <span className="hidden sm:inline">Collapse all</span>
        </button>
      </div>

      {topLevel.length > 0 ? (
        <div className={cx(
          'grid min-w-0 gap-3',
          sidebar ? 'grid-cols-2 2xl:grid-cols-3' : 'sm:grid-cols-2',
        )}>
          {topLevel.map((container) => (
            <ContainerCard
              key={container.id}
              db={db}
              container={container}
              className={
                packLayout && (container.name.length > 28 || S.childContainers(db, container.id).length > 0)
                  ? 'sm:col-span-2'
                  : undefined
              }
              expanded={expandedContainerIds.has(container.id)}
              expandedContainerIds={expandedContainerIds}
              onToggleExpanded={toggleContainerExpanded}
              onSelectContainer={selectContainer}
              compact={sidebar}
              selectedCount={selectedIds.size}
              selectedIds={selectedIds}
              onMoveItemsTo={onMoveItemsTo}
              onExpand={onExpand}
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
              onPrintContainer={(containerId) =>
                onPrintChecklist({
                  title: `${S.containerBreadcrumb(db, S.getContainer(db, containerId))} checklist`,
                  options: { containerId },
                })
              }
            />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-ink-300 bg-white/60 px-4 py-3 text-[13px] text-ink-500">
          {roomCheck
            ? 'Nothing left to re-pack in your containers. 🎉'
            : 'No containers yet — add one below or nest one inside an existing container.'}
        </p>
      )}

    </>
  ) : (
    <div className="rounded-3xl border border-dashed border-ink-300 bg-white/70 px-6 py-10 text-center">
      <PackageOpen size={36} className="mx-auto text-ink-300" />
      <h2 className="mt-3 text-[17px] font-semibold text-ink-800">Empty suitcase, empty mind</h2>
      <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-ink-500">
        Brain-dump everything you're thinking about above, then organize into containers —{' '}
        <span className="font-medium text-ink-700">Checked Suitcase → Packing Cube</span>, that kind of thing.
        Or load the sample trip from Settings to see how it works.
      </p>
    </div>
  );

  const pileProps = {
    db,
    items: visibleUnassigned,
    activeModeId,
    onMoveItem,
    onCycleState,
    onUpdateItem,
    onDeleteItem,
    onToggleMode,
    onClearPile,
  };

  /* ---------------- render ---------------- */
  return (
    <div className="min-h-screen bg-ink-100 pb-[calc(env(safe-area-inset-bottom)+5.5rem)]">
      <TopBar
        query={query}
        setQuery={setQuery}
        searchResults={searchResults}
        onJump={onJump}
        roomCheck={roomCheck}
        onToggleRoomCheck={() => setRoomCheck((v) => !v)}
        sync={sync}
        onSyncClick={onSyncClick}
        onOpenSettings={() => setSettingsOpen(true)}
        canUndo={undoDepth > 0}
        onUndo={undo}
      />

      <ChecklistExportModal
        open={checklistExportOpen}
        onClose={() => setChecklistExportOpen(false)}
        db={db}
        activeMode={activeMode}
        onPrint={onPrintChecklist}
      />
      <ChecklistPrintView
        checklist={printChecklist?.checklist}
        title={printChecklist?.title}
        tripName={printChecklist?.tripName}
        printedAt={printChecklist?.printedAt}
      />

      {sidebar ? (
        <main className="mx-auto max-w-[90rem] px-3 py-4 sm:px-4">
          <div className="grid grid-cols-[22rem_minmax(0,1fr)] items-start gap-4">
            <aside
              className="sticky space-y-3 overflow-y-auto"
              style={{
                top: TOPBAR_OFFSET,
                maxHeight: `calc(100vh - ${TOPBAR_OFFSET} - 1rem)`,
              }}
            >
              <BrainDumpInput
                onAddItems={onAddItems}
                text={brainDumpText}
                setText={setBrainDumpText}
                compact
              />
              <UnassignedPile
                {...pileProps}
                compact
                selectedIds={selectedIds}
                onToggleSelected={toggleSelected}
                onMoveItemsTo={onMoveItemsTo}
              />
            </aside>
            <div className="min-w-0 space-y-4">
              {tripSwitcher}
              {modeSwitcher}
              {readinessStrip}
              {transitionChecklist}
              {roomCheckBanner}
              {containerWorkspace}
              {hasAnything && <AddTopLevelContainer onAddContainer={(name) => onAddContainer(name, null)} />}
            </div>
          </div>
        </main>
      ) : (
        <main className="mx-auto max-w-5xl space-y-4 px-3 py-4 sm:px-4">
          {tripSwitcher}
          {modeSwitcher}
          {readinessStrip}
          {transitionChecklist}
          <BrainDumpInput
            onAddItems={onAddItems}
            text={brainDumpText}
            setText={setBrainDumpText}
          />
          {roomCheckBanner}
          {containerWorkspace}
          {(visibleUnassigned.length > 0 || !roomCheck) && <UnassignedPile {...pileProps} />}
          {hasAnything && <AddTopLevelContainer onAddContainer={(name) => onAddContainer(name, null)} />}
        </main>
      )}

      {/* footer */}
      <footer className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-2 px-3 pb-6 pt-2 text-[11px] text-ink-400 sm:px-4">
        {installPrompt && (
          <button
            type="button"
            onClick={async () => {
              installPrompt.prompt();
              await installPrompt.userChoice;
              setInstallPrompt(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-white px-3 py-1.5 font-semibold text-sky-700"
          >
            <Download size={12} />
            Install Packout on this device
          </button>
        )}
        <p>
          {db.sample ? (
            <>
              Showing sample data ·{' '}
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Clear the sample trip and start with an empty list?')) onClearSample();
                }}
                className="font-medium text-ink-500 underline underline-offset-2 hover:text-ink-700"
              >
                Clear sample data
              </button>
            </>
          ) : (
            <>
              Packout · local-first · works offline ·{' '}
              {sync.connected ? 'Drive sync on' : 'Drive sync off'} · press <kbd className="rounded border border-ink-200 bg-white px-1">/</kbd> to search
            </>
          )}
        </p>
      </footer>

      {/* toast */}
      {toast && (
        <div
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink-900 py-2.5 pl-4 pr-2 text-[13px] font-medium text-white shadow-2xl"
          role="status"
          onPointerDown={pauseToastDismiss}
          onPointerUp={resumeToastDismiss}
          onPointerCancel={resumeToastDismiss}
          onPointerLeave={resumeToastDismiss}
        >
          {toast.message}
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action.onAction();
                setToast(null);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold text-white transition hover:bg-white/25"
            >
              <Undo2 size={12} />
              {toast.action.label}
            </button>
          )}
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        sync={sync}
        db={db}
        activeTrip={activeTrip}
        activeTripId={activeTrip.id}
        onExport={onExport}
        onImportFile={onImportFile}
        onClearSample={onClearSample}
        onLoadSample={onLoadSample}
        onRestorePoint={onRestorePoint}
      />

      <TripsModal
        open={tripsOpen}
        onClose={() => setTripsOpen(false)}
        trips={tripCatalog.trips.filter((trip) => trip.type === 'trip')}
        templates={tripCatalog.trips.filter((trip) => trip.type === 'template')}
        activeTripId={activeTrip.id}
        activeTripName={activeTrip.name}
        onSwitchTrip={onSwitchTrip}
        onCreateTrip={onCreateTrip}
        onDuplicateTrip={onDuplicateTrip}
        onSaveAsTemplate={onSaveAsTemplate}
        onStartFromTemplate={onStartFromTemplate}
      />

      <ModesModal
        open={modesOpen}
        onClose={() => setModesOpen(false)}
        db={db}
        onUpdateMode={onUpdateMode}
        onDeleteMode={onDeleteMode}
        onAddMode={onAddMode}
      />

      <ConflictModal
        conflict={sync.conflict}
        onResolve={sync.resolveConflict}
        onDismiss={sync.dismissConflict}
        onExport={onExport}
      />
    </div>
  );
}

/** Trip-readiness strip: packing progress + the counts that matter. */
function StatsStrip({ db, stats, activeModeId, isAll, roomCheck, onJumpToUnassigned, sidebar = false }) {
  const modeItems = isAll
    ? stats.total
    : db.items.filter((i) => (i.packouts || []).includes(activeModeId)).length;
  const chips = [
    { label: `${stats.unpacked} to pack`, cls: 'bg-amber-100 text-amber-800' },
    { label: `${stats.out} out`, cls: 'bg-violet-100 text-violet-800' },
    { label: `${stats.unassigned} unassigned`, cls: 'bg-ink-100 text-ink-600' },
    { label: `${modeItems} in mode`, cls: 'bg-sky-100 text-sky-800' },
  ];

  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-ink-200 bg-white px-3.5 py-2.5 shadow-card sm:px-4">
      <div className="flex items-center gap-2.5">
        <div
          className="relative h-9 w-9 shrink-0 rounded-full"
          style={{
            background: `conic-gradient(#10b981 ${stats.percent * 3.6}deg, #e2e8f0 0deg)`,
          }}
          title={`${stats.percent}% packed`}
        >
          <div className="absolute inset-[3px] flex items-center justify-center rounded-full bg-white text-[9px] font-bold text-ink-700">
            {stats.percent}%
          </div>
        </div>
        <div>
          <p className="text-[12px] font-semibold leading-tight text-ink-800">
            {stats.total === 0
              ? 'Nothing packed yet'
              : stats.percent === 100
                ? 'Fully packed 🎉'
                : `${stats.packed}/${stats.total} packed`}
          </p>
          <p className="text-[10px] leading-tight text-ink-400">
            {roomCheck ? 'room-check view active' : 'trip readiness'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.slice(0, 2).map((chip) => (
          <span
            key={`mobile-${chip.label}`}
            className={cx('rounded-full px-2.5 py-1 text-[11px] font-semibold sm:hidden', chip.cls)}
          >
            {chip.label}
          </span>
        ))}
        {stats.unassigned > 0 && (
          <button
            type="button"
            onClick={onJumpToUnassigned}
            className={cx(
              'rounded-full px-2.5 py-1 text-[11px] font-semibold sm:hidden',
              chips[2].cls,
            )}
          >
            {chips[2].label}
          </button>
        )}
        {chips.map((chip) => (
          chip === chips[2] && !sidebar ? (
            <button
              key={chip.label}
              type="button"
              onClick={onJumpToUnassigned}
              className={cx('hidden rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex', chip.cls)}
            >
              {chip.label}
            </button>
          ) : (
            <span
              key={chip.label}
              className={cx('hidden rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex', chip.cls)}
            >
              {chip.label}
            </span>
          )
        ))}
      </div>
    </section>
  );
}

function AddTopLevelContainer({ onAddContainer }) {
  const [name, setName] = useState('');
  return (
    <form
      className="flex items-center gap-2 rounded-2xl border border-dashed border-ink-300 bg-white/70 p-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) {
          onAddContainer(name.trim());
          setName('');
        }
      }}
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="+ New top-level container (e.g. “Checked Suitcase”, “Daypack”)"
        className="min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2.5 py-2 text-[14px] text-ink-800 placeholder:text-ink-400 focus:border-sky-300 focus:bg-white focus:outline-none"
      />
      <button
        type="submit"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ink-900 px-3 py-2 text-[13px] font-semibold text-white sm:px-4"
        aria-label="Add top-level container"
      >
        <Sparkles size={14} />
        <span className="sm:hidden">Add</span>
        <span className="hidden sm:inline">Add container</span>
      </button>
    </form>
  );
}
