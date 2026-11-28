# Setup: Google Drive Sync

Packout stores everything on your device first and always works offline. Google
Drive sync is optional — it keeps your laptop and phone in step by storing
each trip in its own file. Existing installs continue using their original
file:

```
packout-sync-data.json
```

The app only requests the `https://www.googleapis.com/auth/drive.file` scope,
which limits access to files the app itself creates/opens. It cannot see the
rest of your Drive.

---

## 1. Create a Google Cloud project

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Click the project dropdown (top bar) → **New Project**.
3. Name it something like `Packout PWA` → **Create**.

## 2. Enable the Google Drive API

1. In the Cloud Console, open **APIs & Services → Library**
   ([direct link](https://console.cloud.google.com/apis/library)).
2. Search for **Google Drive API** → click it → **Enable**.

## 3. Configure the OAuth consent screen

1. Open **APIs & Services → OAuth consent screen**
   ([direct link](https://console.cloud.google.com/apis/consent)).
2. Choose **External** (unless you have a Workspace org and only you will use it
   with your org account) → **Create**.
3. Fill in:
   - **App name:** `Packout` (or anything)
   - **User support email:** your email
   - **Developer contact email:** your email
4. **Save and continue** through *Scopes* (you can leave scopes empty — the app
   requests `drive.file` at runtime) and *Test users*.
5. Under **Test users**, click **Add users** and add the Google account(s) you'll
   sign in with. (While the app is in "Testing" status, only test users can
   sign in. You can also click **Publish app** to make it available to your
   account without the testing expiry.)

## 4. Create the OAuth Client ID

1. Open **APIs & Services → Credentials**
   ([direct link](https://console.cloud.google.com/apis/credentials)).
2. **+ Create Credentials → OAuth client ID**.
3. **Application type: Web application**.
4. Name it `Packout Web`.
5. Under **Authorized JavaScript origins**, add every URL you will run the app
   from — **exact scheme + host + port, no trailing slash**:

   | Where you run it | Origin to add |
   |---|---|
   | Local dev server | `http://localhost:5173` |
   | Vite preview | `http://localhost:4173` |
   | Your deployed site | `https://your-domain.example` |
   | GitHub Pages | `https://<username>.github.io` |

   > ⚠️ `http://localhost` is **not** enough — Google requires the port too
   > (`http://localhost:5173`). And no trailing slash.
6. **Authorized redirect URIs** can be left empty — the app uses the token flow
   (Google Identity Services), not the redirect flow.
7. **Create** → copy the **Client ID** (looks like
   `1234567890-abc.apps.googleusercontent.com`).

You can add more origins later by editing the same credential.

## 5. Give the app your Client ID

Pick **one** of these (both work, including after deployment):

### Option A — environment variable (baked in at build time)

```bash
cp .env.example .env
# edit .env and set VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
npm run build
```

For other stacks, export `NEXT_PUBLIC_GOOGLE_CLIENT_ID` instead — the app reads
either name pattern at build time.

### Option B — paste it in the app (no rebuild)

1. Open the app → **⚙️ Settings** (top right).
2. Paste the Client ID into **Google OAuth Client ID**.
3. **Save Client ID** → **Connect Google Drive**.

The Client ID is stored in this browser's `localStorage` only.

## 6. Connect and sync

1. Click **Connect Google Drive** (top bar or Settings).
2. Pick your Google account → **Allow**.
3. The status pill turns into **Synced** — the current trip's JSON file is
   created in your Drive (visible under *My Drive → Google Drive app data
   folder* / app-created files). New trips get their own file.

From then on:

- Every change saves locally instantly and uploads automatically (debounced ~2.5s)
  when you're signed in and online.
- **Synced / Syncing… / Offline / Connect Google Drive** shows the live status;
  click it any time to force a sync.
- Sign in on your other devices with the same Google account to get the same
  list.

## Conflicts

If the Drive copy is **newer** than this device *and* this device has unsynced
changes, Packout shows a "Which copy should win?" dialog with both timestamps.
Pick one — the other is replaced. If you're unsure, export a JSON backup from
Settings first.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `idpiframe_initialization_failed` / `origin not allowed` | Add your exact origin (with port) to **Authorized JavaScript origins**, then hard-refresh. |
| Popup blocked when connecting | Allow popups for the site, click Connect again. |
| `invalid_client` | The Client ID is wrong — re-check Settings → Client ID. |
| `access_not_configured` / 403 | Enable the **Google Drive API** for the project (step 2). |
| `Sign-in failed: SILENT_AUTH_FAILED` | Session expired — click **Connect Google Drive** again. |
| 401 after working for a while | Token expired mid-upload — click **Sync now**. |
| "Test users" error | Add your account to the OAuth consent screen's test users, or publish the app. |

## Privacy notes

- Sync uses only `drive.file`: the app can only read/write the file it created.
- Packing data is written to your own Google Drive — nowhere else.
- The Client ID is not secret (it's a public identifier), but treat your Client
  *secret* as secret — this app never needs one and you should never create one
  for it.
