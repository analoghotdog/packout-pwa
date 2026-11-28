/**
 * Google Drive sync service.
 *
 * - Google Identity Services (OAuth 2.0 implicit/token flow) for sign-in.
 * - Google Drive REST API with the `drive.file` scope only.
 * - App state lives in a single file: `packout-sync-data.json`.
 *
 * The Client ID is read from VITE_GOOGLE_CLIENT_ID at build time and can be
 * overridden at runtime via the in-app Settings modal (stored in localStorage),
 * so the app works after deployment without a rebuild.
 */

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FILES_ENDPOINT = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD_ENDPOINT = 'https://www.googleapis.com/upload/drive/v3/files';
export const SYNC_FILE_NAME = 'packout-sync-data.json';

const CLIENT_ID_KEY = 'packout.googleClientId';
const CONNECTED_KEY = 'packout.driveConnected';

let tokenClient = null;
let accessToken = null;
let accessTokenExpiresAt = 0;
let gsiLoading = null;
let clientIdAtInit = null;

/* ------------------------------ client id ------------------------------ */

export function getEnvClientId() {
  try {
    return import.meta.env?.VITE_GOOGLE_CLIENT_ID || '';
  } catch {
    return '';
  }
}

export function getStoredClientId() {
  try {
    return localStorage.getItem(CLIENT_ID_KEY) || '';
  } catch {
    return '';
  }
}

export function getClientId() {
  return getStoredClientId() || getEnvClientId() || '';
}

export function setStoredClientId(value) {
  const trimmed = String(value || '').trim();
  try {
    if (trimmed) localStorage.setItem(CLIENT_ID_KEY, trimmed);
    else localStorage.removeItem(CLIENT_ID_KEY);
  } catch {
    /* ignore */
  }
  // A new client id invalidates any token client built for the old one.
  if (trimmed !== clientIdAtInit) resetAuthState();
}

export function isDriveConnectedFlag() {
  try {
    return localStorage.getItem(CONNECTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDriveConnectedFlag(on) {
  try {
    if (on) localStorage.setItem(CONNECTED_KEY, '1');
    else localStorage.removeItem(CONNECTED_KEY);
  } catch {
    /* ignore */
  }
}

/* ------------------------------ GIS bootstrap ------------------------------ */

function loadGis() {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gsiLoading) return gsiLoading;
  gsiLoading = new Promise((resolve, reject) => {
    const existing = document.getElementById('google-gsi');
    const script = existing || document.createElement('script');
    script.id = 'google-gsi';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      // The script can load before the namespace is ready.
      const wait = (tries) => {
        if (window.google?.accounts?.oauth2) resolve();
        else if (tries > 50) reject(new Error('Google Identity Services failed to initialize'));
        else setTimeout(() => wait(tries + 1), 100);
      };
      wait(0);
    };
    script.onerror = () => {
      gsiLoading = null;
      reject(new Error('Could not load Google Identity Services (offline?)'));
    };
    if (!existing) document.head.appendChild(script);
  });
  return gsiLoading;
}

function resetAuthState() {
  tokenClient = null;
  clientIdAtInit = null;
  accessToken = null;
  accessTokenExpiresAt = 0;
}

export function signOut() {
  try {
    if (accessToken && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(accessToken, () => {});
    }
  } catch {
    /* ignore */
  }
  resetAuthState();
  setDriveConnectedFlag(false);
}

function hasValidToken() {
  return Boolean(accessToken) && Date.now() < accessTokenExpiresAt;
}

/**
 * Obtain an access token. `interactive: false` tries to reuse/refresh silently
 * (no consent popup); `interactive: true` may show the Google consent screen.
 */
export async function ensureAccessToken({ interactive = true } = {}) {
  const clientId = getClientId();
  if (!clientId) {
    const err = new Error('NO_CLIENT_ID');
    err.code = 'NO_CLIENT_ID';
    throw err;
  }
  if (hasValidToken()) return accessToken;

  await loadGis();
  const oauth2 = window.google.accounts.oauth2;

  if (!tokenClient || clientIdAtInit !== clientId) {
    tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: () => {},
    });
    clientIdAtInit = clientId;
  }

  return new Promise((resolve, reject) => {
    tokenClient.callback = (response) => {
      if (response.error) {
        const err = new Error(response.error);
        err.code = response.error;
        reject(err);
        return;
      }
      accessToken = response.access_token;
      const expiresIn = Number(response.expires_in || 3500);
      accessTokenExpiresAt = Date.now() + Math.max(60, expiresIn - 60) * 1000;
      setDriveConnectedFlag(true);
      resolve(accessToken);
    };
    try {
      tokenClient.requestAccessToken({ prompt: interactive ? '' : '' });
    } catch (err) {
      reject(err);
    }
  }).catch((err) => {
    if (!interactive) {
      const wrapped = new Error('SILENT_AUTH_FAILED');
      wrapped.code = 'SILENT_AUTH_FAILED';
      wrapped.cause = err;
      throw wrapped;
    }
    throw err;
  });
}

/* ------------------------------ Drive REST ------------------------------ */

async function driveFetch(url, options = {}) {
  const token = await ensureAccessToken({ interactive: options.interactive !== false });
  const headers = { ...(options.headers || {}), Authorization: `Bearer ${token}` };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    resetAuthState();
    const err = new Error('UNAUTHORIZED');
    err.code = 'UNAUTHORIZED';
    throw err;
  }
  return res;
}

export async function findSyncFile(fileName = SYNC_FILE_NAME) {
  const escapedName = String(fileName).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = encodeURIComponent(`name='${escapedName}' and trashed=false`);
  const res = await driveFetch(
    `${FILES_ENDPOINT}?q=${q}&spaces=drive&fields=files(id,name,modifiedTime,version)&pageSize=1`,
  );
  if (!res.ok) throw new Error(`Drive list failed (${res.status})`);
  const data = await res.json();
  return data.files && data.files.length ? data.files[0] : null;
}

export async function listTripFiles() {
  const files = [];
  let pageToken = null;
  do {
    const params = new URLSearchParams({
      q: "name contains 'packout-trip-' and trashed=false",
      spaces: 'drive',
      fields: 'nextPageToken,files(id,name,description)',
      pageSize: '1000',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await driveFetch(`${FILES_ENDPOINT}?${params.toString()}`, { interactive: false });
    if (!res.ok) throw new Error(`Drive trip list failed (${res.status})`);
    const data = await res.json();
    files.push(...(data.files || []));
    pageToken = data.nextPageToken || null;
  } while (pageToken);
  return files;
}

export async function downloadState(fileId) {
  const res = await driveFetch(`${FILES_ENDPOINT}/${fileId}?alt=media`);
  if (!res.ok) throw new Error(`Drive download failed (${res.status})`);
  return res.json();
}

export async function uploadState(state, fileId = null, fileName = SYNC_FILE_NAME, tripName = '') {
  const boundary = `packout-${Date.now().toString(36)}`;
  const metadata = { name: fileName, mimeType: 'application/json' };
  if (tripName) metadata.description = tripName;
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(state)}\r\n` +
    `--${boundary}--`;

  const url = fileId
    ? `${UPLOAD_ENDPOINT}/${fileId}?uploadType=multipart&fields=id,name,modifiedTime,version`
    : `${UPLOAD_ENDPOINT}?uploadType=multipart&fields=id,name,modifiedTime,version`;

  const res = await driveFetch(url, {
    method: fileId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  if (!res.ok) throw new Error(`Drive upload failed (${res.status})`);
  return res.json();
}
