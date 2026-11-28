import { Download } from 'lucide-react';
import Modal from './Modal.jsx';
import { compareItemCopies, countItemStates } from '../lib/syncPolicy.js';

function summarize(db) {
  const counts = countItemStates(db);
  return `${counts.packed} packed · ${counts.unpacked} unpacked · ${counts.out} out · ${db.containers.length} containers`;
}

function DiffSection({ title, items, renderItem, tone = 'text-ink-700' }) {
  if (!items.length) return null;
  return (
    <section className="border-t border-ink-100 px-4 py-3 sm:px-5">
      <h3 className="text-[12px] font-semibold text-ink-800">{title}</h3>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item.id} className={`text-[12px] leading-relaxed ${tone}`}>
            {renderItem(item)}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The user explicitly chooses which copy to keep when Drive and this device
 * have not yet been reconciled.
 */
export default function ConflictModal({ conflict, onResolve, onDismiss, onExport }) {
  if (!conflict) return null;
  const { remote, local, firstSync } = conflict;
  const diff = compareItemCopies(local, remote);
  const hasDifferences =
    diff.missingFromLocal.length ||
    diff.missingFromRemote.length ||
    diff.changedState.length ||
    diff.movedContainers.length;

  return (
    <Modal open={Boolean(conflict)} onClose={onDismiss} title="Which copy should win?" wide>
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

      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-200">
        <div className="flex items-center justify-between border-b border-ink-100 bg-ink-50/70 px-4 py-3 sm:px-5">
          <h2 className="text-[13px] font-semibold text-ink-800">What is different</h2>
          <p className="text-[11px] text-ink-500">
            {hasDifferences ? 'Compared by item ID' : 'No item differences'}
          </p>
        </div>

        {!hasDifferences && (
          <p className="px-4 py-4 text-[12px] text-ink-600 sm:px-5">
            Item counts match, and no item is missing or moved.
          </p>
        )}

        <DiffSection
          title="Missing from this device"
          items={diff.missingFromLocal}
          renderItem={(item) => <><strong>{item.name}</strong> — exists in Google Drive</>}
          tone="text-indigo-700"
        />
        <DiffSection
          title="Missing from Google Drive"
          items={diff.missingFromRemote}
          renderItem={(item) => <><strong>{item.name}</strong> — exists on this device</>}
          tone="text-sky-700"
        />
        <DiffSection
          title="Changed state"
          items={diff.changedState}
          renderItem={(item) => (
            <><strong>{item.name}</strong> — device: {item.localState}; Drive: {item.remoteState}</>
          )}
        />
        <DiffSection
          title="Moved containers"
          items={diff.movedContainers}
          renderItem={(item) => (
            <><strong>{item.name}</strong> — device: {item.localContainer}; Drive: {item.remoteContainer}</>
          )}
        />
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
