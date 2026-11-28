import Modal from './Modal.jsx';

function summarize(db) {
  return `${db.items.length} items · ${db.containers.length} containers`;
}

/**
 * Conflict resolution: the Drive copy is newer than this device AND this device
 * has unsynced changes. The user picks which copy wins.
 */
export default function ConflictModal({ conflict, onResolve }) {
  if (!conflict) return null;
  const { remote, local } = conflict;

  return (
    <Modal open={Boolean(conflict)} onClose={() => onResolve('local')} title="Which copy should win?">
      <p className="text-[13px] leading-relaxed text-ink-600">
        The Google Drive copy is newer than the data on this device, but this device has changes that haven't been
        uploaded yet. Pick the copy you want to keep — the other one is replaced.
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

      <p className="mt-3 text-[11px] text-ink-400">
        Tip: export a JSON backup from Settings first if you're not sure.
      </p>
    </Modal>
  );
}
