/**
 * Post-build step: inject the exact built asset list + a build-unique cache
 * version into dist/sw.js.
 *
 * This guarantees the service worker precaches index.html together with its
 * hashed JS/CSS/icons at install time, so the app boots fully offline and a new
 * deploy never leaves a stale HTML shell pointing at deleted bundles.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const sw = readFileSync(join(root, 'public', 'sw.js'), 'utf8');

// Bundled JS/CSS referenced by index.html (relative to the app root).
const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) =>
  m[1].startsWith('./') ? m[1] : `./${m[1].replace(/^\//, '')}`,
);

// Everything in dist/icons (PNG sizes + favicon.svg).
const icons = readdirSync(join(dist, 'icons')).map((f) => `./icons/${f}`);

const precache = ['./', './index.html', './manifest.webmanifest', ...new Set([...assets, ...icons])];
const version = createHash('sha256').update(precache.join('|')).digest('hex').slice(0, 10);

const out = sw
  .replace(/const CACHE_VERSION = '[^']*';/, `const CACHE_VERSION = '${version}';`)
  .replace(/const CORE_ASSETS = \[[^\]]*\];/, `const CORE_ASSETS = ${JSON.stringify(precache)};`);

if (out === sw) throw new Error('build-sw: placeholders not found in public/sw.js');
writeFileSync(join(dist, 'sw.js'), out);
console.log(`✓ dist/sw.js written (cache ${version}, ${precache.length} precached assets)`);
