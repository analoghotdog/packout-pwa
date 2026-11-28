# 🧳 Packout — Travel Packing PWA

A local-first, offline-capable Progressive Web App for international travel
packing, built around **nested containers** and **packout modes** instead of a
flat checklist.

- **Nested containers** — model your real luggage: `Checked Suitcase → Packing
  Cube`, `Carry-On Backpack → Small Satchel / Tech Pouch` (up to 3 levels).
  Moving a parent updates every breadcrumb inside it.
- **Packout Modes** — contexts like `Flight / Transit`, `Walking Around`,
  `Hotel Room`. Switch modes to see what's needed *right now*, with a
  **Transition Checklist** telling you exactly what to move where:
  *"Move Passport & Power Bank from Carry-On Backpack → Small Satchel for
  Walking Around"*.
- **Brain dump capture** — paste `passport, headphones, meds…` and hit Enter.
- **Editable items** — rename list items and add or change notes after creation;
  edits can be undone.
- **3 item states** — `Unpacked` → `Packed` → `In Use / Out` (tap the badge to
  cycle), plus a **Re-pack / Room Check** filter that shows only what's still
  out before you leave a hotel or board a flight.
- **"Where is it?" search** — instant breadcrumb paths:
  `Travel Adapter → Tech Pouch → Carry-On Backpack [Unpacked]`.
- **Local-first** — every change lands in `localStorage` immediately; the app
  is 100% functional with no network.
- **Multiple trips & templates** — save reusable trip templates, start a new
  trip from one, duplicate trips, and switch between trips. Each trip syncs to
  its own Drive file, which is discovered when connecting on another device;
  templates are stored on this device.
- **Google Drive sync** — optional, with debounced auto-sync and conflict
  detection per trip. See
  [SETUP_GOOGLE_DRIVE.md](./SETUP_GOOGLE_DRIVE.md).
- **PWA** — installable to a phone home screen, service worker for airplane
  mode, JSON export/import as a manual backup.
- **Ships with sample data** — a realistic international trip on first launch
  ("Clear sample data" in Settings or the footer).

## What's new in v1.1

- ↩️ **Undo everywhere** — deletes, bulk actions, imports and restores all offer
  a one-tap **Undo** in the toast (12 levels deep).
- 📊 **Trip readiness strip** — live packed %, "to pack / out / unassigned / in
  mode" counts, plus per-container progress bars and item counts on mode pills.
- 📦 **Pack all** — one tap marks every unpacked item in a bag (nested ones
  included) as packed. **Mark all packed** in room-check mode for the final
  sweep.
- ⚡ **Move all into place** — the transition checklist now applies every item
  move for the active mode in one click.
- 🔍 **Typo-tolerant search** — `travle adapter` finds your travel adapter;
  Enter jumps to the top hit, Esc clears, `/` focuses search from anywhere.
- 🕰️ **Restore points** — automatic local snapshots (throttled, capped at 15)
  with a restore UI in Settings; survive reloads.
- 🔔 **PWA polish** — "new version available → Reload" prompt and an
  "Install Packout" button when the browser offers installation.
- 🎉 Room-check celebration state when nothing is left behind.

## Tech

React 18 · Vite 5 · Tailwind CSS 3 · Lucide icons · vanilla service worker ·
Google Identity Services + Drive REST API (`drive.file` scope only).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # icons + vite build + service-worker manifest injection
npm run preview    # serve the production build on :4173
npm test           # logic smoke tests (nesting, transitions, search, backup)
```

## Deploy

The build is fully static (`dist/`) with **relative asset paths**, so it works
from any static host and any sub-path (Netlify, Vercel, Cloudflare Pages,
GitHub Pages, S3…):

```bash
npm run build
# upload dist/ to your host
```

The GitHub Pages workflow builds the app and publishes `dist/` automatically
when changes are pushed to `main`.

After deploying, add the deployed origin to your OAuth Client ID's
**Authorized JavaScript origins** (see [SETUP_GOOGLE_DRIVE.md](./SETUP_GOOGLE_DRIVE.md)).

### Google Drive sync configuration

Either bake the Client ID in at build time:

```bash
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com npm run build
```

…or paste it into **⚙️ Settings → Google OAuth Client ID** on the deployed site
(no rebuild needed).

## How sync works

1. Each trip's state lives in its own JSON document (items, containers,
   packout modes, timestamps) with a `lastUpdated` field.
2. Local changes save to `localStorage` instantly (offline-safe).
3. When signed in and online, changes upload to that trip's Drive file ~2.5s
   after you stop typing, and on app start. Existing installs keep using
   `packout-sync-data.json` for their original trip.
4. On a browser's first sync with an existing Drive file, the app asks which
   copy to keep instead of overwriting either one automatically. Later, if the
   Drive copy is newer **and** this device has unsynced edits, it shows the
   same conflict dialog.

## Project layout

```
packout-pwa/
├── index.html                     # app shell + manifest links
├── public/
│   ├── manifest.webmanifest       # PWA manifest
│   ├── sw.js                      # service worker (offline cache)
│   └── icons/                     # generated PNG icons + favicon.svg
├── scripts/
│   ├── generate-icons.mjs         # dependency-free PNG icon generator
│   ├── build-sw.mjs               # injects precache manifest into dist/sw.js
│   └── smoke.test.mjs             # logic smoke tests (npm test)
├── src/
│   ├── App.jsx                    # layout, state wiring, toasts
│   ├── main.jsx                   # entry + service worker registration
│   ├── index.css                  # Tailwind entry
│   ├── lib/
│   │   ├── store.js               # state model + all mutations + transition plan
│   │   ├── sampleData.js          # realistic sample trip
│   │   ├── driveSync.js           # Google Identity + Drive REST client
│   │   ├── useDriveSync.js        # React hook: debounce, conflicts, status
│   │   └── ui.js                  # state colors, helpers
│   └── components/                # TopBar, ModeSwitcher, ContainerCard,
│                                  # ItemRow, BrainDump, TransitionBanner,
│                                  # SettingsModal, ModesModal, ConflictModal…
├── SETUP_GOOGLE_DRIVE.md          # OAuth Client ID step-by-step
└── README.md
```

## Keyboard / touch notes

- Brain dump: **Enter** adds items, **Shift+Enter** = newline.
- Everything drag-and-drop also has a **quick-move menu** (works on touch).
- Tap an item's state badge to cycle Unpacked → Packed → In Use/Out.
