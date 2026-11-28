/** Small shared UI helpers. */
import { Circle, CheckCircle2, Sparkles } from 'lucide-react';

export const STATE_META = {
  unpacked: {
    label: 'Unpacked',
    short: 'Unpacked',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    dot: 'bg-amber-400',
    icon: Circle,
    hint: 'Still needs to go into its container',
  },
  packed: {
    label: 'Packed',
    short: 'Packed',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-400',
    icon: CheckCircle2,
    hint: 'Inside its container — good to go',
  },
  out: {
    label: 'In Use / Out',
    short: 'Out',
    badge: 'bg-violet-100 text-violet-800 border-violet-200',
    dot: 'bg-violet-400',
    icon: Sparkles,
    hint: 'Currently out — put it back before you leave',
  },
};

export function cx(...parts) {
  return parts.filter(Boolean).join(' ');
}

export function downloadJson(data, fileName) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatTime(dateValue) {
  if (!dateValue) return '';
  const d = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function packedStats(db) {
  const total = db.items.length;
  const packed = db.items.filter((i) => i.state === 'packed').length;
  const out = db.items.filter((i) => i.state === 'out').length;
  const unpacked = db.items.filter((i) => i.state === 'unpacked').length;
  const unassigned = db.items.filter((i) => !i.containerId).length;
  return {
    total,
    packed,
    out,
    unpacked,
    unassigned,
    percent: total ? Math.round((packed / total) * 100) : 0,
  };
}

/** Split a name around the first case-insensitive match of `query` (for highlighting). */
export function highlightParts(name, query) {
  const q = String(query || '').trim();
  if (!q) return [name];
  const idx = name.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return [name];
  return [name.slice(0, idx), name.slice(idx, idx + q.length), name.slice(idx + q.length)];
}
