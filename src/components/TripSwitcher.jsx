import { BriefcaseBusiness, ChevronDown, Layers3 } from 'lucide-react';

export default function TripSwitcher({
  trips,
  activeTripId,
  onSwitchTrip,
  onOpenManager,
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-ink-200 bg-white px-3 py-2 shadow-card">
      <BriefcaseBusiness size={15} className="shrink-0 text-sky-600" />
      <label htmlFor="current-trip" className="shrink-0 text-[11px] font-semibold text-ink-500">
        Trip
      </label>
      <div className="relative min-w-0 flex-1">
        <select
          id="current-trip"
          value={activeTripId}
          onChange={(event) => onSwitchTrip(event.target.value)}
          className="w-full appearance-none truncate bg-transparent py-1 pr-6 text-[13px] font-semibold text-ink-900 focus:outline-none"
        >
          {trips.map((trip) => (
            <option key={trip.id} value={trip.id}>{trip.name}</option>
          ))}
        </select>
        <ChevronDown
          size={14}
          className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-ink-400"
        />
      </div>
      <span className="hidden text-[11px] text-ink-400 sm:inline">
        {trips.length} {trips.length === 1 ? 'trip' : 'trips'}
      </span>
      <button
        type="button"
        onClick={onOpenManager}
        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-ink-200 px-2.5 text-[11px] font-semibold text-ink-600 transition hover:border-sky-300 hover:text-sky-700 sm:px-3 sm:text-[12px]"
        aria-label="Manage trips and templates"
      >
        <Layers3 size={14} />
        <span>Manage</span>
      </button>
    </div>
  );
}
