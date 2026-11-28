/**
 * React hook wiring the Drive sync service to app state:
 *  - debounced auto-sync on change (when connected + online)
 *  - background reconnect on load
 *  - conflict detection via `lastUpdated` comparison
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  findSyncFile,
  downloadState,
  uploadState,
  getClientId,
  setStoredClientId,
  isDriveConnectedFlag,
  setDriveConnectedFlag,
  signOut,
  ensureAccessToken,
} from './driveSync.js';
import { normalizeDb, saveDbForTrip } from './store.js';
import { getSyncAction } from './syncPolicy.js';

const AUTO_SYNC_DELAY_MS = 2500;

export function useDriveSync({ db, setDb, onNotice, tripId, tripName, syncFileName }) {
  const [status, setStatus] = useState('disconnected'); // disconnected | pending | syncing | synced | offline | error | conflict
  const [detail, setDetail] = useState('');
  const [lastSyncAt, setLastSyncAt] = useState(null);
  const [connected, setConnected] = useState(false);
  const [conflict, setConflict] = useState(null); // { remote, local }
  const [conflictVisible, setConflictVisible] = useState(false);

  const dbRef = useRef(db);
  const activeTripIdRef = useRef(tripId);
  const fileIdRef = useRef(null);
  const fileIdsByTripRef = useRef(new Map());
  // The `lastUpdated` value that is safely on the server (or adopted from it).
  const syncedSnapshotRef = useRef(null);
  const syncedSnapshotsByTripRef = useRef(new Map());
  const syncingRef = useRef(false);
  const syncGenerationRef = useRef(0);
  const timerRef = useRef(null);
  dbRef.current = db;
  activeTripIdRef.current = tripId;

  const notice = useCallback((msg) => onNotice && onNotice(msg), [onNotice]);

  const markSynced = useCallback((dbValue) => {
    const snapshot = dbValue ? dbValue.lastUpdated : null;
    syncedSnapshotRef.current = snapshot;
    syncedSnapshotsByTripRef.current.set(tripId, snapshot);
    setLastSyncAt(new Date());
    setStatus('synced');
    setDetail('');
  }, [tripId]);

  /** Full two-way sync: pull remote, compare timestamps, push when local is newer. */
  const syncNow = useCallback(
    async ({ interactive = true } = {}) => {
      if (syncingRef.current) return;
      if (conflict) {
        setConflictVisible(true);
        setStatus('conflict');
        return;
      }
      if (!navigator.onLine) {
        setStatus('offline');
        setDetail('No network connection');
        return;
      }
      if (!getClientId()) {
        setStatus('disconnected');
        setDetail('Add a Google Client ID in Settings');
        return;
      }
      syncingRef.current = true;
      const generation = syncGenerationRef.current;
      const isCurrentTrip = () =>
        generation === syncGenerationRef.current && activeTripIdRef.current === tripId;
      setStatus('syncing');
      setDetail('');
      try {
        const local = dbRef.current;
        let file = await findSyncFile(syncFileName);
        if (!isCurrentTrip()) return;
        fileIdRef.current = file ? file.id : null;
        if (file) fileIdsByTripRef.current.set(tripId, file.id);

        if (!file) {
          const created = await uploadState(local, null, syncFileName, tripName);
          if (!isCurrentTrip()) return;
          fileIdRef.current = created.id;
          fileIdsByTripRef.current.set(tripId, created.id);
          markSynced(local);
          return;
        }

        const remote = await downloadState(file.id);
        if (!isCurrentTrip()) return;
        const remoteDb = remote ? normalizeDb(remote) : null;

        if (!remoteDb || !remoteDb.lastUpdated) {
          await uploadState(local, file.id, syncFileName, tripName);
          if (!isCurrentTrip()) return;
          markSynced(local);
          return;
        }

        const remoteTime = Date.parse(remoteDb.lastUpdated) || 0;
        const localTime = Date.parse(local.lastUpdated) || 0;
        const hasBaseline = syncedSnapshotRef.current !== null;
        const localDirty = hasBaseline && syncedSnapshotRef.current !== local.lastUpdated;
        const action = getSyncAction({ hasBaseline, localDirty, localTime, remoteTime });

        if (action === 'conflict') {
          setConflict({ remote: remoteDb, local, firstSync: !hasBaseline });
          setConflictVisible(true);
          setStatus('conflict');
          setDetail(
            hasBaseline
              ? 'Drive and this device have different unsynced copies'
              : 'Choose which copy to use on this browser',
          );
          return;
        }

        if (action === 'download') {
          setDb(remoteDb);
          saveDbForTrip(remoteDb, tripId);
          markSynced(remoteDb);
          notice('Loaded newer data from Google Drive');
          return;
        }

        if (action === 'upload') {
          await uploadState(local, file.id, syncFileName, tripName);
          if (!isCurrentTrip()) return;
          markSynced(local);
          return;
        }

        markSynced(local);
      } catch (err) {
        if (!isCurrentTrip()) return;
        if (err && (err.code === 'NO_CLIENT_ID' || err.code === 'SILENT_AUTH_FAILED')) {
          setStatus('disconnected');
          setDetail(err.code === 'NO_CLIENT_ID' ? 'Add a Google Client ID in Settings' : 'Sign in again');
          setConnected(false);
        } else if (!navigator.onLine) {
          setStatus('offline');
          setDetail('No network connection');
        } else {
          console.warn('Packout sync failed', err);
          setStatus('error');
          setDetail(err.message || 'Sync failed');
        }
      } finally {
        if (isCurrentTrip()) syncingRef.current = false;
      }
    },
    [conflict, markSynced, notice, setDb, syncFileName, tripId, tripName],
  );

  /** Interactive sign-in. */
  const connect = useCallback(async () => {
    if (!getClientId()) {
      setStatus('disconnected');
      setDetail('Add a Google Client ID in Settings first');
      return false;
    }
    try {
      setStatus('syncing');
      await ensureAccessToken({ interactive: true });
      setConnected(true);
      setDriveConnectedFlag(true);
      await syncNow({ interactive: true });
      return true;
    } catch (err) {
      setStatus('error');
      setDetail(err.message || 'Sign-in failed');
      return false;
    }
  }, [syncNow]);

  const disconnect = useCallback(() => {
    signOut();
    setConnected(false);
    fileIdsByTripRef.current.delete(tripId);
    syncedSnapshotsByTripRef.current.delete(tripId);
    fileIdRef.current = null;
    syncedSnapshotRef.current = null;
    setStatus('disconnected');
    setDetail('');
    setConflict(null);
    setConflictVisible(false);
  }, [tripId]);

  const dismissConflict = useCallback(() => {
    setConflictVisible(false);
  }, []);

  const resolveConflict = useCallback(
    async (choice) => {
      const current = conflict;
      setConflict(null);
      setConflictVisible(false);
      if (!current) return;
      if (choice === 'remote') {
        setDb(current.remote);
        saveDbForTrip(current.remote, tripId);
        markSynced(current.remote);
        notice('Kept the Google Drive copy');
      } else {
        try {
          let file = fileIdRef.current ? { id: fileIdRef.current } : await findSyncFile(syncFileName);
          if (activeTripIdRef.current !== tripId) return;
          await uploadState(current.local, file ? file.id : null, syncFileName, tripName);
          if (activeTripIdRef.current !== tripId) return;
          markSynced(current.local);
          notice('Kept this device’s copy');
        } catch (err) {
          if (activeTripIdRef.current !== tripId) return;
          setStatus('error');
          setDetail(err.message || 'Upload failed');
        }
      }
    },
    [conflict, markSynced, notice, setDb, syncFileName, tripId, tripName],
  );

  useEffect(() => {
    syncGenerationRef.current += 1;
    syncingRef.current = false;
    fileIdRef.current = fileIdsByTripRef.current.get(tripId) || null;
    syncedSnapshotRef.current = syncedSnapshotsByTripRef.current.get(tripId) || null;
    setConflict(null);
    setConflictVisible(false);
    setLastSyncAt(null);
    setStatus(connected ? 'pending' : 'disconnected');
    setDetail('');
  }, [tripId]);

  // Reconnect silently on load if the user previously connected.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isDriveConnectedFlag() || !getClientId()) return;
      try {
        await ensureAccessToken({ interactive: false });
        if (cancelled) return;
        setConnected(true);
        await syncNow({ interactive: false });
      } catch {
        if (!cancelled) {
          setConnected(false);
          setStatus('disconnected');
          setDetail('Sign in to sync');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced auto-sync whenever local state changes.
  useEffect(() => {
    if (!connected || conflict) return;
    if (syncedSnapshotRef.current !== db.lastUpdated) {
      if (navigator.onLine) {
        setStatus('pending');
        setDetail('Local changes waiting to sync');
      } else {
        setStatus('offline');
        setDetail('No network connection — changes are saved locally');
      }
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      syncNow({ interactive: false });
    }, AUTO_SYNC_DELAY_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [db, connected, conflict, syncNow]);

  // Reflect connectivity changes.
  useEffect(() => {
    const onOnline = () => {
      if (connected) syncNow({ interactive: false });
      else if (getClientId()) setStatus('disconnected');
    };
    const onOffline = () => {
      setStatus('offline');
      setDetail('No network connection');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    if (!navigator.onLine) onOffline();
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [connected, syncNow]);

  return {
    status,
    detail,
    lastSyncAt,
    connected,
    conflict: conflictVisible ? conflict : null,
    dismissConflict,
    connect,
    disconnect,
    syncNow,
    resolveConflict,
    setClientId: setStoredClientId,
    getClientId,
  };
}
