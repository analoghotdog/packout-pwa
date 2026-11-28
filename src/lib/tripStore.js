import { emptyDb } from './sampleData.js';
import {
  loadDb,
  loadDbForTrip,
  normalizeDb,
  saveDbForTrip,
  uid,
} from './store.js';

export const TRIP_CATALOG_KEY = 'packout.trips.v1';
export const LEGACY_SYNC_FILE_NAME = 'packout-sync-data.json';

export function tripDriveFileName(tripId) {
  return `packout-trip-${tripId}.json`;
}

export function tripRecordFromDriveFile(file) {
  const prefix = 'packout-trip-';
  const suffix = '.json';
  if (!file.name.startsWith(prefix) || !file.name.endsWith(suffix)) return null;
  const id = file.name.slice(prefix.length, -suffix.length);
  if (!id) return null;
  return {
    id,
    name: file.description || id,
    type: 'trip',
    fileName: file.name,
  };
}

function persistCatalog(catalog) {
  try {
    localStorage.setItem(TRIP_CATALOG_KEY, JSON.stringify(catalog));
  } catch (err) {
    console.warn('Packout: could not persist trip catalog', err);
  }
}

export function loadTripWorkspace() {
  try {
    const raw = localStorage.getItem(TRIP_CATALOG_KEY);
    if (raw) {
      const catalog = JSON.parse(raw);
      if (catalog && Array.isArray(catalog.trips)) {
        const activeTrip =
          catalog.trips.find((trip) => trip.id === catalog.activeTripId && trip.type === 'trip') ||
          catalog.trips.find((trip) => trip.type === 'trip');
        if (activeTrip) {
          const db = loadDbForTrip(activeTrip.id) || emptyDb();
          const normalized = { ...catalog, activeTripId: activeTrip.id };
          persistCatalog(normalized);
          return { catalog: normalized, db };
        }
      }
    }
  } catch (err) {
    console.warn('Packout: could not read trip catalog; migrating existing trip', err);
  }

  const db = loadDb();
  const initialTrip = {
    id: 'trip-default',
    name: db.sample ? 'Sample trip' : 'My trip',
    type: 'trip',
    fileName: LEGACY_SYNC_FILE_NAME,
  };
  saveDbForTrip(db, initialTrip.id);
  const catalog = { activeTripId: initialTrip.id, trips: [initialTrip] };
  persistCatalog(catalog);
  return { catalog, db };
}

export function createTripRecord(name, db, type = 'trip') {
  const id = uid(type === 'template' ? 'template' : 'trip');
  const record = {
    id,
    name: String(name || '').trim() || (type === 'template' ? 'Trip template' : 'New trip'),
    type,
    ...(type === 'trip' ? { fileName: tripDriveFileName(id) } : {}),
  };
  const copy = normalizeDb({ ...db, sample: false, lastUpdated: new Date().toISOString() });
  saveDbForTrip(copy, id);
  return record;
}

export function createEmptyTripRecord(name) {
  return createTripRecord(name, emptyDb(), 'trip');
}

export function cloneTripRecord(name, sourceDb) {
  return createTripRecord(name, sourceDb, 'trip');
}

export function cloneTemplateRecord(name, templateDb) {
  return createTripRecord(name, templateDb, 'template');
}

export function loadTripDb(tripId) {
  return loadDbForTrip(tripId) || emptyDb();
}

export function saveTripCatalog(catalog) {
  persistCatalog(catalog);
}
