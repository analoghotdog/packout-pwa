import { Download } from 'lucide-react';
import Modal from './Modal.jsx';

function summarize(db) {
  const packed = db.items.filter((item) => item.state === 'packed').length;
  return `${packed} packed · ${db.items.length} items · ${db.containers.length} containers`;
}

/**
 * The user explicitly chooses which copy to keep when Drive and this device
 * have not yet been reconciled.
 */
export default function ConflictModal({ conflict, onResolve, onDismiss, onExport }) {
  if (!conflict) return null;
  const { remote, local, firstSync } = conflict;

  return (
    <Modal open={Boolean(conflict)} onClose={onDismiss} title="Which copy should win?">
      <p className="text-[13px] leading-relaxed text-ink-600">
        {firstSync
          ? 'This browser has no sync history for this Drive file. Choose which copy to keep before syncing; the other one is replaced.'
          : 'Google Drive and this device have unsynced changes. Pick the copy you want to keep — the other one is replaced.'}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-sky-700">This device</p>
          <p className="mt-1 text-[13px] text-ink-700">{summarize(local)}</p>
          <p className="text-[11px] text-ink-500">Last updated {new Date(local.lastUpdated).toLocaleString()}</p>
          <button
            type="button"
            onClick={() => onResolve('local')}
            className="mt-3 w-full rounded-xl bg-sky-600 px-3 py-2 text-[12px] font-semibold text-white"
          >
            Keep this device
          </button>
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-indigo-700">Google Drive</p>
          <p className="mt-1 text-[13px] text-ink-700">{summarize(remote)}</p>
          <p className="text-[11px] text-ink-500">Last updated {new Date(remote.lastUpdated).toLocaleString()}</p>
          <button
            type="button"
            onClick={() => onResolve('remote')}
            className="mt-3 w-full rounded-xl bg-indigo-600 px-3 py-2 text-[12px] font-semibold text-white"
          >
            Use Drive copy
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-ink-400">Sync stays paused if you close this dialog without choosing.</p>
        <button
          type="button"
          onClick={onExport}
          className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 py-2 text-[12px] font-medium text-ink-600 transition hover:border-sky-300 hover:text-sky-700"
        >
          <Download size={13} />
          Export device copy
        </button>
      </div>
    </Modal>
  );
}
