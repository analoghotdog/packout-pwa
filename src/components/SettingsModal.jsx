import { useEffect, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  Upload,
  Trash2,
  FlaskConical,
  RefreshCw,
  PlugZap,
  Loader2,
  KeyRound,
  Info,
  History,
  CopyPlus,
  BookmarkPlus,
  Plane,
} from 'lucide-react';
import Modal from './Modal.jsx';
import { cx, formatTime } from '../lib/ui.js';
import { getEnvClientId } from '../lib/driveSync.js';
import { loadHistory, restorePointDb, MAX_SNAPSHOTS } from '../lib/history.js';

/** Settings: Google Drive connection, manual backup/restore, sample data. */
export default function SettingsModal({
  open,
  onClose,
  sync,
  db,
  tripCatalog,
  activeTripId,
  onSwitchTrip,
  onCreateTrip,
  onDuplicateTrip,
  onSaveAsTemplate,
  onStartFromTemplate,
  onExport,
  onImportFile,
  onClearSample,
  onLoadSample,
  onRestorePoint,
}) {
  const [clientId, setClientId] = useState('');
  const [savedFlash, setSavedFlash] = useState(false);
  const [history, setHistory] = useState([]);
  const activeTrip = tripCatalog.trips.find((trip) => trip.id === activeTripId);

  useEffect(() => {
    if (open) {
      setClientId(sync.getClientId() || '');
      setSavedFlash(false);
      setHistory(loadHistory(activeTripId));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeTripId]);

  const saveClientId = () => {
    sync.setClientId(clientId.trim());
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const statusLabel = {
    disconnected: 'Not connected',
    syncing: 'Syncing…',
    synced: `Synced${sync.lastSyncAt ? ` at ${formatTime(sync.lastSyncAt)}` : ''}`,
    offline: 'Offline — changes are saved locally',
    error: sync.detail ? `Error: ${sync.detail}` : 'Sync error',
    conflict: 'Conflict — pick a copy to keep',
  }[sync.status] || '';

  return (
    <Modal open={open} onClose={onClose} title="Settings & Backup">
      <section>
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink-900">
          <Plane size={15} className="text-sky-600" />
          Trips & templates
        </h3>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-500">
          Each trip syncs to its own Google Drive file. Templates are saved on this device.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="active-trip">Current trip</label>
          <select
            id="active-trip"
            value={activeTripId}
            onChange={(event) => onSwitchTrip(event.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-ink-200 bg-white px-3 py-2 text-[12px] text-ink-700"
          >
            {tripCatalog.trips.filter((trip) => trip.type === 'trip').map((trip) => (
              <option key={trip.id} value={trip.id}>{trip.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={onDuplicateTrip}
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-[12px] font-medium text-ink-700"
          >
            <CopyPlus size={13} />
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => {
              const name = window.prompt('Name for the new trip:', 'New trip');
              if (name && name.trim()) onCreateTrip(name.trim());
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-[12px] font-medium text-ink-700"
          >
            <Plane size={13} />
            New trip
          </button>
          <button
            type="button"
            onClick={() => {
              const name = window.prompt('Name for this template:', 'Reusable trip');
              if (name && name.trim()) onSaveAsTemplate(name.trim());
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-[12px] font-medium text-ink-700"
          >
            <BookmarkPlus size={13} />
            Save as template
          </button>
        </div>
        {tripCatalog.trips.some((trip) => trip.type === 'template') && (
          <ul className="mt-3 space-y-1.5">
            {tripCatalog.trips.filter((trip) => trip.type === 'template').map((template) => (
              <li key={template.id} className="flex items-center justify-between gap-2 rounded-xl bg-ink-50 px-3 py-2">
                <span className="min-w-0 truncate text-[12px] font-medium text-ink-700">{template.name}</span>
                <button
                  type="button"
                  onClick={() => onStartFromTemplate(template.id)}
                  className="shrink-0 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                >
                  Start trip
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------- Google Drive ---------- */}
      <section>
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink-900">
          <Cloud size={16} className="text-sky-600" />
          Sync with Google Drive
        </h3>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-500">
          This trip is stored in <code className="rounded bg-ink-100 px-1">{activeTrip?.fileName}</code> in your Google
          Drive (app folder scope only). Everything is saved locally first — sync is a bonus.
        </p>

        <div className="mt-3 rounded-2xl border border-ink-200 p-3">
          <label className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-700">
            <KeyRound size={13} />
            Google OAuth Client ID
          </label>
          <input
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="1234567890-abc.apps.googleusercontent.com"
            spellCheck={false}
            className="mt-1.5 w-full rounded-xl border border-ink-200 px-3 py-2 text-[13px] focus:border-sky-400 focus:outline-none"
          />
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={saveClientId}
              className="rounded-xl bg-ink-900 px-3.5 py-2 text-[12px] font-semibold text-white"
            >
              Save Client ID
            </button>
            {savedFlash && <span className="text-[11px] font-medium text-emerald-600">Saved ✓</span>}
            <span className="text-[11px] text-ink-400">
              {getEnvClientId()
                ? 'A Client ID is also baked in from VITE_GOOGLE_CLIENT_ID — this field overrides it.'
                : 'Saved on this device only. See SETUP_GOOGLE_DRIVE.md for how to create one.'}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {sync.connected ? (
            <>
              <button
                type="button"
                onClick={() => sync.syncNow({ interactive: true })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-[12px] font-semibold text-white"
              >
                {sync.status === 'syncing' ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                Sync now
              </button>
              <button
                type="button"
                onClick={sync.disconnect}
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3.5 py-2 text-[12px] font-medium text-ink-600"
              >
                <CloudOff size={13} />
                Disconnect
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={sync.connect}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-[12px] font-semibold text-white"
            >
              <PlugZap size={13} />
              Connect Google Drive
            </button>
          )}
          <span
            className={cx(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
              sync.status === 'synced'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : sync.status === 'error' || sync.status === 'conflict'
                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-ink-200 bg-ink-50 text-ink-500',
            )}
          >
            {sync.status === 'synced' ? <Cloud size={12} /> : <CloudOff size={12} />}
            {statusLabel}
          </span>
        </div>
      </section>

      {/* ---------- backup ---------- */}
      <section className="mt-6 border-t border-ink-100 pt-5">
        <h3 className="text-[14px] font-semibold text-ink-900">Manual backup</h3>
        <p className="mt-1 text-[12px] text-ink-500">JSON export/import works with zero setup — always available offline.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3.5 py-2 text-[12px] font-medium text-ink-700"
          >
            <Download size={13} />
            Export JSON
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-ink-200 px-3.5 py-2 text-[12px] font-medium text-ink-700">
            <Upload size={13} />
            Import JSON
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files && e.target.files[0];
                if (file) onImportFile(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </section>

      {/* ---------- sample data ---------- */}
      <section className="mt-6 border-t border-ink-100 pt-5">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink-900">
          <FlaskConical size={15} className="text-indigo-500" />
          Sample data
        </h3>
        <p className="mt-1 text-[12px] text-ink-500">
          {db.sample
            ? 'The current list is the built-in international-travel sample.'
            : 'You are working with your own data.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Replace the current list with the sample trip?')) onLoadSample();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3.5 py-2 text-[12px] font-medium text-ink-700"
          >
            <FlaskConical size={13} />
            Load sample trip
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Clear ALL items and containers (keeps your packout modes)?')) onClearSample();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-[12px] font-medium text-red-600"
          >
            <Trash2 size={13} />
            Clear sample data
          </button>
        </div>
      </section>

      {/* ---------- restore points ---------- */}
      <section className="mt-6 border-t border-ink-100 pt-5">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink-900">
          <History size={15} className="text-indigo-500" />
          Restore points
        </h3>
        <p className="mt-1 text-[12px] text-ink-500">
          Auto-saved snapshots of your list (every few minutes, up to {MAX_SNAPSHOTS}). Undo an “oh no” moment even
          after a reload.
        </p>
        {history.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-ink-200 px-3 py-2.5 text-[12px] text-ink-400">
            No snapshots yet — they appear as you make changes.
          </p>
        ) : (
          <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {history.map((entry, idx) => (
              <div
                key={`${entry.savedAt}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-ink-200 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-ink-700">
                    {new Date(entry.savedAt).toLocaleString()}
                  </p>
                  <p className="text-[11px] text-ink-400">
                    {entry.itemCount} items · {entry.containerCount} containers
                    {entry.lastUpdated ? ` · state of ${formatTime(entry.lastUpdated)}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Restore this snapshot? Your current state gets its own restore point first.')) {
                      onRestorePoint(entry);
                      setHistory(loadHistory(activeTripId));
                    }
                  }}
                  className="shrink-0 rounded-full border border-ink-200 px-3 py-1.5 text-[11px] font-semibold text-ink-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-500">
        <p className="flex items-start gap-1.5">
          <Info size={13} className="mt-0.5 shrink-0" />
          <span>
            Packout is local-first: every change is written to this device instantly and works 100% offline.
            Google Drive sync (when connected) keeps your laptop and phone in step via{' '}
            one Drive file per trip.
          </span>
        </p>
      </section>
    </Modal>
  );
}
