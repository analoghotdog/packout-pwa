# 🧳 Packout — Travel Packing PWA

A local-first, offline-capable Progressive Web App for international travel packing, built around **nested containers** and **packout modes** instead of a flat checklist.

## Preview

| Desktop | Mobile |
|---|---|
| [![Packout desktop](./screenshots/v1.1-desktop.png)](./screenshots/desktop-full.png) | [![Packout mobile](./screenshots/mobile.png)](./screenshots/mobile.png) |

Additional screenshots: [walking mode](./screenshots/walk-mode.png) · [settings](./screenshots/v1.1-settings.png)

## Features

- **Nested containers** — model real luggage: `Checked Suitcase → Packing Cube`, `Carry-On Backpack → Small Satchel / Tech Pouch` (up to 3 levels). Moving a parent updates every breadcrumb inside it.
- **Packout Modes** — contexts like `Flight / Transit`, `Walking Around`, and `Hotel Room`. Switch modes to see what's needed right now, with a transition checklist for the items that need to move.
- **Brain dump capture** — paste `passport, headphones, meds…` and press Enter.
- **Editable items** — rename list items and add or change notes after creation; edits can be undone.
- **Three item states** — `Unpacked → Packed → In Use / Out`. Tap the badge to cycle states, or use Re-pack / Room Check before leaving a hotel or boarding a flight.
- **“Where is it?” search** — instant breadcrumb paths such as `Travel Adapter → Tech Pouch → Carry-On Backpack [Unpacked]`. Search is typo-tolerant.
- **Local-first** — every change is saved to `localStorage` immediately. The app remains fully usable offline.
- **Multiple trips and templates** — switch trips from the main workspace, create blank or duplicate trips, and manage reusable templates separately. Each trip syncs to its own Drive file; templates are stored on this device.
- **Google Drive sync** — optional per-trip sync with a debounce, status indicators, and conflict resolution. See [SETUP_GOOGLE_DRIVE.md](./SETUP_GOOGLE_DRIVE.md).
- **Installable PWA** — install Packout from a supported browser and use it from an airplane mode or no-network connection after it has loaded.
- **Backup and restore** — export/import JSON manually, and use automatic local restore points.
- **Printable checklists** — print all items, the current packout mode, or any container and its nested contents; save as PDF through the browser's print dialog.
- **Sample data** — a realistic international trip is loaded on first launch. Clear it from Settings or the footer.

## What’s new in v1.1

- **Undo everywhere** — deletes, bulk actions, imports, and restores offer a one-tap Undo toast, up to 12 levels deep.
- **Trip readiness** — live packed percentage, item counts for to-pack, out, unassigned, and active mode states, plus per-container progress.
- **Pack all** — mark every unpacked item in a bag and its nested containers as packed.
- **Move all into place** — apply every transition in the active mode with one click.
- **Typo-tolerant search** — for example, `travle adapter` finds your travel adapter. Enter jumps to the top result, Escape clears search, and `/` focuses search.
- **Restore points** — automatic local snapshots, throttled and capped at 15, with a restore interface in Settings.
- **PWA updates** — a reload prompt appears when a new version is available, plus an install button when installation is offered by the browser.
- **Room-check celebration** — a completed state appears when nothing is left behind.

## Tech

React 18 · Vite 5 · Tailwind CSS 3 · Lucide icons · Vanilla service worker · Google Identity Services + Drive REST API (`drive.file` scope only)

## Requirements

- Node.js 18 or newer
- npm
- A modern browser with PWA and `localStorage` support

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

```bash
npm run build      # generate icons, build Vite, and add the service-worker precache
npm run preview    # preview the production build at http://localhost:4173
npm test           # smoke tests for nesting, transitions, search, and backup logic
```

## Install as a PWA

After opening the app in a browser that supports installation:

- **Desktop:** use the install icon in the address bar or the **Install Packout** button in the app.
- **Mobile:** use the browser menu and choose **Add to Home Screen** or **Install app**.

Google Drive sync is optional. The app continues to use local storage even if sync is not configured.

## Deploy

The build is fully static (`dist/`) and uses relative asset paths, so it can be hosted on Netlify, Vercel, Cloudflare Pages, GitHub Pages, S3, or another static host.

```bash
npm run build
# Upload dist/ to your static host.
```

The GitHub Pages workflow builds the app and publishes `dist/` automatically when changes are pushed to `main`.

After deployment, add the exact deployed origin to the OAuth Client ID's **Authorized JavaScript origins**. See [SETUP_GOOGLE_DRIVE.md](./SETUP_GOOGLE_DRIVE.md).

### Google Drive sync configuration

Copy the example environment file:

```bash
cp .env.example .env
```

Set `VITE_GOOGLE_CLIENT_ID` in `.env`, then build:

```bash
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com npm run build
```

Alternatively, open **⚙️ Settings → Google OAuth Client ID** on the deployed site and paste the Client ID. This requires no rebuild.

Full setup instructions are in [SETUP_GOOGLE_DRIVE.md](./SETUP_GOOGLE_DRIVE.md).

## How sync works

1. Each trip lives in a separate JSON Drive document containing items, containers, packout modes, timestamps, and a `lastUpdated` field.
2. Local changes save to `localStorage` immediately and remain available offline.
3. While signed in and online, changes upload approximately 2.5 seconds after edits stop and on app start.
4. Existing installs keep using `packout-sync-data.json` for the original trip.
5. Before overwriting a newer Drive copy, the app asks which copy to keep when local edits exist.

## Project layout

```text
packout-pwa/
├── index.html
├── public/
│   ├── manifest.webmanifest
│   ├── sw.js
│   └── icons/
├── screenshots/
├── scripts/
│   ├── generate-icons.mjs
│   ├── build-sw.mjs
│   └── smoke.test.mjs
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   ├── index.css
│   └── lib/
│       ├── store.js
│       ├── sampleData.js
│       ├── driveSync.js
│       ├── useDriveSync.js
│       └── ui.js
├── .env.example
├── SETUP_GOOGLE_DRIVE.md
└── README.md
```

## Keyboard and touch notes

- Brain dump: **Enter** adds items; **Shift+Enter** adds a newline.
- Drag-and-drop actions also have a quick-move menu for touch devices.
- Tap an item's state badge to cycle `Unpacked → Packed → In Use / Out`.
- Press `/` to focus search, Enter to open the top hit, and Escape to clear.
