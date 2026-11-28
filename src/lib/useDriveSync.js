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
import { normalizeDb, saveDb } from './store.js';
import { getSyncAction } from './syncPolicy.js';

const AUTO_SYNC_DELAY_MS = 2500;

export function useDriveSync({ db, setDb, onNotice }) {
  const [status, setStatus] = useState('disconnected'); // disconnected | pending | syncing | synced | offline | error | conflict
  const [detail, setDetail] = useState('');
  const [lastSyncAt, setLastSyncAt] = useState(null);
  const [connected, setConnected] = useState(false);
  const [conflict, setConflict] = useState(null); // { remote, local }
  const [conflictVisible, setConflictVisible] = useState(false);

  const dbRef = useRef(db);
  const fileIdRef = useRef(null);
  // The `lastUpdated` value that is safely on the server (or adopted from it).
  const syncedSnapshotRef = useRef(null);
  const syncingRef = useRef(false);
  const timerRef = useRef(null);
  dbRef.current = db;

  const notice = useCallback((msg) => onNotice && onNotice(msg), [onNotice]);

  const markSynced = useCallback((dbValue) => {
    syncedSnapshotRef.current = dbValue ? dbValue.lastUpdated : null;
    setLastSyncAt(new Date());
    setStatus('synced');
    setDetail('');
  }, []);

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
      setStatus('syncing');
      setDetail('');
      try {
        const local = dbRef.current;
        let file = await findSyncFile();
        fileIdRef.current = file ? file.id : null;

        if (!file) {
          const created = await uploadState(local, null);
          fileIdRef.current = created.id;
          markSynced(local);
          return;
        }

        const remote = await downloadState(file.id);
        const remoteDb = remote ? normalizeDb(remote) : null;

        if (!remoteDb || !remoteDb.lastUpdated) {
          await uploadState(local, file.id);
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
          saveDb(remoteDb);
          markSynced(remoteDb);
          notice('Loaded newer data from Google Drive');
          return;
        }

        if (action === 'upload') {
          await uploadState(local, file.id);
          markSynced(local);
          return;
        }

        markSynced(local);
      } catch (err) {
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
        syncingRef.current = false;
      }
    },
    [conflict, markSynced, notice, setDb],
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
    fileIdRef.current = null;
    syncedSnapshotRef.current = null;
    setStatus('disconnected');
    setDetail('');
    setConflict(null);
    setConflictVisible(false);
  }, []);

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
        saveDb(current.remote);
        markSynced(current.remote);
        notice('Kept the Google Drive copy');
      } else {
        try {
          let file = fileIdRef.current ? { id: fileIdRef.current } : await findSyncFile();
          await uploadState(current.local, file ? file.id : null);
          markSynced(current.local);
          notice('Kept this device’s copy');
        } catch (err) {
          setStatus('error');
          setDetail(err.message || 'Upload failed');
        }
      }
    },
    [conflict, markSynced, notice, setDb],
  );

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
