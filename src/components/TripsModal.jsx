import { useEffect, useState } from 'react';
import { BookmarkPlus, CopyPlus, Plane, Plus, Sparkles } from 'lucide-react';
import Modal from './Modal.jsx';
import { cx } from '../lib/ui.js';

export default function TripsModal({
  open,
  onClose,
  trips,
  templates,
  activeTripId,
  activeTripName,
  onSwitchTrip,
  onCreateTrip,
  onDuplicateTrip,
  onSaveAsTemplate,
  onStartFromTemplate,
}) {
  const [tab, setTab] = useState('trips');
  const [newTripOpen, setNewTripOpen] = useState(false);
  const [newTripName, setNewTripName] = useState('');
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateName, setDuplicateName] = useState('');
  const [templateFormOpen, setTemplateFormOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [templateTripName, setTemplateTripName] = useState('');

  useEffect(() => {
    if (open) {
      setTab('trips');
      setNewTripOpen(false);
      setNewTripName('');
      setDuplicateOpen(false);
      setDuplicateName('');
      setTemplateFormOpen(false);
      setTemplateName('');
      setSelectedTemplate(null);
      setTemplateTripName('');
    }
  }, [open]);

  if (!open) return null;

  const createTrip = (event) => {
    event.preventDefault();
    const name = newTripName.trim();
    if (!name) return;
    onCreateTrip(name);
    setNewTripOpen(false);
    onClose();
  };

  const saveTemplate = (event) => {
    event.preventDefault();
    const name = templateName.trim();
    if (!name) return;
    onSaveAsTemplate(name);
    setTemplateName('');
    setTemplateFormOpen(false);
  };

  const duplicateTrip = (event) => {
    event.preventDefault();
    const name = duplicateName.trim();
    if (!name) return;
    onDuplicateTrip(name);
    onClose();
  };

  const startFromTemplate = (event) => {
    event.preventDefault();
    const name = templateTripName.trim();
    if (!name || !selectedTemplate) return;
    onStartFromTemplate(selectedTemplate.id, name);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Trips & Templates" wide>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-ink-100 p-1" role="tablist" aria-label="Trip manager">
        {[
          { id: 'trips', label: `Trips (${trips.length})` },
          { id: 'templates', label: `Templates (${templates.length})` },
        ].map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            id={`${entry.id}-tab`}
            aria-controls={`${entry.id}-panel`}
            aria-selected={tab === entry.id}
            onClick={() => setTab(entry.id)}
            className={cx(
              'rounded-lg px-3 py-2 text-[12px] font-semibold transition',
              tab === entry.id ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800',
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === 'trips' ? (
        <section id="trips-panel" role="tabpanel" aria-labelledby="trips-tab" className="mt-4">
          <p className="text-[12px] leading-relaxed text-ink-500">
            Each trip has its own list and, when Drive sync is enabled, its own Google Drive file.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setNewTripOpen((value) => !value);
                setNewTripName('');
                setDuplicateOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-[12px] font-semibold text-white hover:bg-sky-700"
            >
              <Plane size={14} />
              New blank trip
            </button>
            <button
              type="button"
              onClick={() => {
                setDuplicateOpen((value) => !value);
                setDuplicateName(`${activeTripName} copy`);
                setNewTripOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-[12px] font-semibold text-ink-700 hover:bg-ink-50"
            >
              <CopyPlus size={14} />
              Duplicate current
            </button>
          </div>

          {newTripOpen ? (
            <form onSubmit={createTrip} className="mt-3 flex flex-wrap gap-2 rounded-xl bg-ink-50 p-3">
              <label className="sr-only" htmlFor="new-trip-name">New trip name</label>
              <input
                id="new-trip-name"
                autoFocus
                value={newTripName}
                onChange={(event) => setNewTripName(event.target.value)}
                placeholder="e.g. Weekend in Wellington"
                className="min-w-0 flex-1 rounded-lg border border-ink-200 bg-white px-3 py-2 text-[13px] focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newTripName.trim()}
                className="rounded-lg bg-ink-900 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
              >
                Create trip
              </button>
            </form>
          ) : null}
          {duplicateOpen ? (
            <form onSubmit={duplicateTrip} className="mt-3 flex flex-wrap gap-2 rounded-xl bg-ink-50 p-3">
              <label className="sr-only" htmlFor="duplicate-trip-name">Duplicate trip name</label>
              <input
                id="duplicate-trip-name"
                autoFocus
                value={duplicateName}
                onChange={(event) => setDuplicateName(event.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-ink-200 bg-white px-3 py-2 text-[13px] focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!duplicateName.trim()}
                className="rounded-lg bg-ink-900 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
              >
                Create duplicate
              </button>
            </form>
          ) : null}

          <ul className="mt-4 space-y-2">
            {trips.map((trip) => {
              const isCurrent = trip.id === activeTripId;
              return (
                <li
                  key={trip.id}
                  className={cx(
                    'flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5',
                    isCurrent ? 'border-sky-200 bg-sky-50' : 'border-ink-200 bg-white',
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink-800">{trip.name}</p>
                    <p className="text-[11px] text-ink-400">
                      {isCurrent ? 'Currently open' : 'Separate trip list'}
                    </p>
                  </div>
                  {isCurrent ? (
                    <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-1 text-[10px] font-bold text-sky-700">
                      Current
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchTrip(trip.id);
                        onClose();
                      }}
                      className="shrink-0 rounded-lg border border-ink-200 px-3 py-1.5 text-[11px] font-semibold text-ink-600 hover:bg-ink-50"
                    >
                      Open trip
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <section id="templates-panel" role="tabpanel" aria-labelledby="templates-tab" className="mt-4">
          <p className="text-[12px] leading-relaxed text-ink-500">
            Templates are reusable starting points and are stored on this device. Trips sync individually to Google Drive.
          </p>
          <button
            type="button"
            onClick={() => {
              setTemplateFormOpen((value) => !value);
              setTemplateName('');
            }}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-[12px] font-semibold text-ink-700 hover:bg-ink-50"
          >
            <BookmarkPlus size={14} />
            Save current trip as template
          </button>

          {templateFormOpen ? (
            <form onSubmit={saveTemplate} className="mt-3 flex flex-wrap gap-2 rounded-xl bg-ink-50 p-3">
              <label className="sr-only" htmlFor="new-template-name">Template name</label>
              <input
                id="new-template-name"
                autoFocus
                value={templateName}
                onChange={(event) => setTemplateName(event.target.value)}
                placeholder="e.g. Two-week summer trip"
                className="min-w-0 flex-1 rounded-lg border border-ink-200 bg-white px-3 py-2 text-[13px] focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!templateName.trim()}
                className="rounded-lg bg-ink-900 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
              >
                Save template
              </button>
            </form>
          ) : null}

          {templates.length ? (
            <ul className="mt-4 space-y-2">
              {templates.map((template) => (
                <li key={template.id} className="rounded-xl border border-ink-200 bg-white p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <Sparkles size={15} className="shrink-0 text-violet-500" />
                      <span className="truncate text-[13px] font-semibold text-ink-800">{template.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTemplate(template);
                        setTemplateTripName(template.name);
                      }}
                      className="shrink-0 rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-700"
                    >
                      Start trip
                    </button>
                  </div>
                  {selectedTemplate?.id === template.id ? (
                    <form onSubmit={startFromTemplate} className="mt-3 flex flex-wrap gap-2">
                      <label className="sr-only" htmlFor={`template-trip-${template.id}`}>New trip name</label>
                      <input
                        id={`template-trip-${template.id}`}
                        autoFocus
                        value={templateTripName}
                        onChange={(event) => setTemplateTripName(event.target.value)}
                        className="min-w-0 flex-1 rounded-lg border border-ink-200 px-3 py-2 text-[12px] focus:border-sky-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!templateTripName.trim()}
                        className="rounded-lg bg-ink-900 px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-40"
                      >
                        Create trip
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate(null)}
                        className="rounded-lg px-2 py-2 text-[11px] font-medium text-ink-500 hover:text-ink-800"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-ink-300 px-4 py-6 text-center">
              <Plus size={18} className="mx-auto text-ink-300" />
              <p className="mt-2 text-[12px] font-medium text-ink-600">No templates yet</p>
              <p className="mt-1 text-[11px] text-ink-400">
                Save a trip as a template to reuse its containers and items.
              </p>
            </div>
          )}
        </section>
      )}
      <p className="sr-only">Active trip: {activeTripName}</p>
    </Modal>
  );
}
