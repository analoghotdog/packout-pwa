#!/usr/bin/env node
/**
 * Generates the PWA PNG icons (180 / 192 / 512 / maskable-512) without any
 * image dependencies — pure Node + zlib. The artwork is the same suitcase
 * design as public/icons/favicon.svg.
 *
 * Run automatically by `npm run build`, or standalone via `npm run icons`.
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');

/* ---------------- PNG encoding ---------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

/* ---------------- drawing ---------------- */

function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function inRoundedRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.max(x0 + r, Math.min(x1 - r, x));
  const cy = Math.max(y0 + r, Math.min(y1 - r, y));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

function drawIcon(size, { maskable }) {
  const rgba = Buffer.alloc(size * size * 4);
  // Background gradient: sky -> indigo
  const top = [14, 165, 233];
  const bottom = [79, 70, 229];
  const radius = maskable ? 0 : size * 0.2;

  // Artwork layout: maskable icons keep everything inside the 80% safe zone.
  const pad = maskable ? size * 0.22 : size * 0.12;
  const suitX0 = pad;
  const suitX1 = size - pad;
  const bodyY0 = size * (maskable ? 0.36 : 0.33);
  const bodyY1 = size * (maskable ? 0.68 : 0.79);
  const handleW = (suitX1 - suitX0) * 0.34;
  const handleX0 = (size - handleW) / 2;
  const handleX1 = handleX0 + handleW;
  const handleY0 = bodyY0 - (bodyY1 - bodyY0) * 0.32;
  const handleY1 = bodyY0 + (bodyY1 - bodyY0) * 0.12;
  const bandY0 = bodyY0 + (bodyY1 - bodyY0) * 0.42;
  const bandY1 = bandY0 + (bodyY1 - bodyY0) * 0.13;
  const latchW = (suitX1 - suitX0) * 0.075;
  const latchY0 = bandY0 - (bodyY1 - bodyY0) * 0.1;
  const latchY1 = bandY1 + (bodyY1 - bodyY0) * 0.12;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const px = x + 0.5;
      const py = y + 0.5;

      // background (with rounded corners for non-maskable)
      if (!maskable && !inRoundedRect(px, py, 0, 0, size, size, radius)) {
        rgba[i] = 0;
        rgba[i + 1] = 0;
        rgba[i + 2] = 0;
        rgba[i + 3] = 0;
        continue;
      }
      const t = y / (size - 1);
      let r = lerp(top[0], bottom[0], t);
      let g = lerp(top[1], bottom[1], t);
      let b = lerp(top[2], bottom[2], t);

      // suitcase handle (outline style: draw bar, then "cut" inner with bg-ish tone)
      if (inRoundedRect(px, py, handleX0, handleY0, handleX1, handleY1, size * 0.03)) {
        const thick = (handleY1 - handleY0) * 0.38;
        const inner =
          px > handleX0 + thick &&
          px < handleX1 - thick &&
          py > handleY0 + thick &&
          py < handleY1;
        if (!inner) {
          r = 255;
          g = 255;
          b = 255;
        }
      }

      // suitcase body
      if (inRoundedRect(px, py, suitX0, bodyY0, suitX1, bodyY1, size * 0.055)) {
        r = 255;
        g = 255;
        b = 255;
      }

      // accent band
      if (inRoundedRect(px, py, suitX0, bandY0, suitX1, bandY1, size * 0.01)) {
        r = 199;
        g = 210;
        b = 254;
      }

      // latches
      for (const cx of [size * 0.36, size * 0.64]) {
        if (inRoundedRect(px, py, cx - latchW / 2, latchY0, cx + latchW / 2, latchY1, size * 0.012)) {
          r = 99;
          g = 102;
          b = 241;
        }
      }

      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync(OUT_DIR, { recursive: true });
const targets = [
  ['icon-180.png', 180, { maskable: false }],
  ['icon-192.png', 192, { maskable: false }],
  ['icon-512.png', 512, { maskable: false }],
  ['icon-maskable-512.png', 512, { maskable: true }],
];
for (const [name, size, opts] of targets) {
  writeFileSync(join(OUT_DIR, name), drawIcon(size, opts));
  console.log(`✓ public/icons/${name} (${size}x${size})`);
}
