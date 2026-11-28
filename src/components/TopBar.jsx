import {
  Search,
  Cloud,
  CloudOff,
  Loader2,
  WifiOff,
  AlertCircle,
  AlertTriangle,
  CloudCog,
  Settings,
  ClipboardCheck,
  X,
  Undo2,
} from 'lucide-react';
import { STATE_META, cx, formatTime, highlightParts } from '../lib/ui.js';

function syncMeta(status, detail) {
  switch (status) {
    case 'syncing':
      return { icon: Loader2, label: 'Syncing…', cls: 'text-sky-200', spin: true };
    case 'synced':
      return { icon: Cloud, label: 'Synced', cls: 'text-emerald-300' };
    case 'pending':
      return { icon: CloudCog, label: 'Pending', cls: 'text-amber-300' };
    case 'offline':
      return { icon: WifiOff, label: 'Offline', cls: 'text-amber-300' };
    case 'error':
      return { icon: AlertCircle, label: 'Sync error', cls: 'text-red-300' };
    case 'conflict':
      return { icon: AlertTriangle, label: 'Conflict', cls: 'text-amber-300' };
    default:
      return { icon: CloudOff, label: 'Connect Google Drive', cls: 'text-ink-300' };
  }
}

/** Sticky top bar: brand, "Where is it?" search, room-check toggle, sync + settings. */
export default function TopBar({
  query,
  setQuery,
  searchResults,
  onJump,
  roomCheck,
  onToggleRoomCheck,
  sync,
  onSyncClick,
  onOpenSettings,
  canUndo,
  onUndo,
}) {
  const meta = syncMeta(sync.status, sync.detail);
  const SyncIcon = meta.icon;

  return (
    <header className="sticky top-0 z-40 border-b border-ink-800 bg-ink-900/95 backdrop-blur">
      <div className="mx-auto max-w-5xl px-3 pb-2.5 pt-3 sm:px-4">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden>
              🧳
            </span>
            <div className="leading-tight">
              <h1 className="text-[16px] font-bold tracking-tight text-white">Packout</h1>
              <p className="hidden text-[11px] text-ink-300 sm:block">Pack by container. Leave nothing behind.</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-ink-700 bg-ink-800/80 text-ink-300 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            title="Undo last change"
            aria-label="Undo last change"
          >
            <Undo2 size={16} />
          </button>

          <button
            type="button"
            onClick={onSyncClick}
            disabled={sync.status === 'syncing'}
            title={sync.detail || sync.label || 'Google Drive sync'}
            aria-live="polite"
            className={cx(
              'ml-auto inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-800/80 px-3 py-2 text-[12px] font-medium transition hover:border-ink-600 disabled:opacity-60',
              meta.cls,
            )}
          >
            <SyncIcon size={14} className={meta.spin ? 'animate-spin' : ''} />
            <span className="text-[11px] sm:text-[12px]">{meta.label}</span>
            {sync.status === 'synced' && sync.lastSyncAt ? (
              <span className="text-ink-400">· {formatTime(sync.lastSyncAt)}</span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center rounded-full border border-ink-700 bg-ink-800/80 p-2 text-ink-300 transition hover:text-white"
            title="Settings, backup & Google Drive"
          >
            <Settings size={16} />
          </button>
        </div>

        {/* search */}
        <div className="relative mt-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                id="packout-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchResults.length > 0) {
                    e.preventDefault();
                    onJump(searchResults[0].item.id);
                  }
                  if (e.key === 'Escape') setQuery('');
                }}
                placeholder='Where is it? Search items, e.g. "travel adapter"'
                className="w-full rounded-xl border border-ink-700 bg-ink-800/80 py-2.5 pl-9 pr-9 text-[14px] text-white placeholder:text-ink-400 focus:border-sky-500 focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-400 hover:text-white"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={onToggleRoomCheck}
              title="Show only Unpacked + In Use / Out items — verify nothing is left behind"
              className={cx(
                'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2.5 text-[12px] font-semibold transition',
                roomCheck
                  ? 'border-amber-400 bg-amber-400 text-ink-900'
                  : 'border-ink-700 bg-ink-800/80 text-ink-300 hover:text-white',
              )}
            >
              <ClipboardCheck size={15} />
              <span className="sm:hidden">Check</span>
              <span className="hidden sm:inline">Re-pack check</span>
            </button>
          </div>

          {/* instant results */}
          {query.trim() ? (
            <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-[22rem] overflow-y-auto rounded-2xl border border-ink-700 bg-ink-900 p-1.5 shadow-2xl">
              {searchResults.length === 0 ? (
                <p className="px-3 py-3 text-[13px] text-ink-400">No items match “{query.trim()}”.</p>
              ) : (
                searchResults.map(({ item, breadcrumb }) => {
                  const state = STATE_META[item.state] || STATE_META.unpacked;
                  const parts = highlightParts(item.name, query.trim());
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onJump(item.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition hover:bg-ink-800"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium text-white">
                          {parts.length === 3 ? (
                            <>
                              {parts[0]}
                              <mark className="rounded bg-sky-500/40 px-0.5 text-white">{parts[1]}</mark>
                              {parts[2]}
                            </>
                          ) : (
                            item.name
                          )}
                        </span>
                        <span className="block truncate text-[11px] text-ink-400">{breadcrumb}</span>
                      </span>
                      <span
                        className={cx(
                          'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                          state.badge,
                        )}
                      >
                        {state.short}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
