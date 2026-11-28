/**
 * Local restore points — a rolling, auto-saved history of packing states.
 *
 * Snapshots are throttled (max one per MIN_INTERVAL_MS) and capped, so
 * `localStorage` stays small. "Oh no, I deleted the wrong thing an hour ago"
 * becomes recoverable. Restore points survive reloads; they stay on-device.
 */
import { normalizeDb } from './store.js';

const HISTORY_KEY = 'packout.history.v1';
export const MAX_SNAPSHOTS = 15;
const MIN_INTERVAL_MS = 2 * 60 * 1000;

export function loadHistory(tripId = null) {
  try {
    const raw =
      (tripId && localStorage.getItem(`${HISTORY_KEY}.${tripId}`)) ||
      (!tripId || tripId === 'trip-default' ? localStorage.getItem(HISTORY_KEY) : null);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(entries, tripId = null) {
  const key = tripId ? `${HISTORY_KEY}.${tripId}` : HISTORY_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(entries));
  } catch {
    // Quota exceeded: drop the oldest half and retry once.
    try {
      const trimmed = entries.slice(0, Math.ceil(MAX_SNAPSHOTS / 2));
      localStorage.setItem(key, JSON.stringify(trimmed));
    } catch {
      /* give up silently — history is a safety net, not core data */
    }
  }
}

/**
 * Record a restore point for `db`.
 * `force: true` bypasses the throttle (used before destructive bulk actions).
 */
export function pushSnapshot(db, { force = false, tripId = null } = {}) {
  if (!db || !db.lastUpdated) return;
  const entries = loadHistory(tripId);
  const newest = entries[0];
  if (newest && newest.db && newest.db.lastUpdated === db.lastUpdated) return;
  if (!force && newest && Date.now() - Date.parse(newest.savedAt) < MIN_INTERVAL_MS) return;

  entries.unshift({
    savedAt: new Date().toISOString(),
    lastUpdated: db.lastUpdated,
    itemCount: db.items.length,
    containerCount: db.containers.length,
    db,
  });
  saveHistory(entries.slice(0, MAX_SNAPSHOTS), tripId);
}

/** Full db for a restore point (normalized so older snapshots stay valid). */
export function restorePointDb(entry) {
  return normalizeDb(entry.db);
}
