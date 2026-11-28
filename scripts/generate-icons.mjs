/**
 * Genere les icones PNG de la PWA sans dependance externe.
 *
 * Pourquoi coder l'encodeur plutot que d'installer sharp ou canvas : ces deux
 * paquets embarquent des binaires natifs lourds ; zlib est dans Node.
 *
 * Usage : node scripts/generate-icons.mjs
 */

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = join(ROOT, 'public');

const ACCENT = [10, 132, 255]; // #0A84FF, le token de la landing.
const WHITE = [255, 255, 255];

/* -------------------------------------------------------------------------- */
/* Encodeur PNG                                                                */
/* -------------------------------------------------------------------------- */

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

/** rgba : Buffer de size x size x 4 octets. */
function encodePng(rgba, size) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // profondeur 8 bits
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // filtre adaptatif
  ihdr[12] = 0; // pas d'entrelacement

  // Chaque ligne est prefixee de son type de filtre. 0 = aucun : l'image est
  // faite d'aplats, le gain d'un filtre serait negligeable.
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */
/* Dessin                                                                      */
/* -------------------------------------------------------------------------- */

/** Remplit les pixels dont `inside(x, y)` est vrai, anticrenele par 4x4 echantillons. */
function fill(size, data, inside, color, alpha = 1) {
  const S = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let covered = 0;
      for (let sy = 0; sy < S; sy++)
        for (let sx = 0; sx < S; sx++) if (inside(px + (sx + 0.5) / S, py + (sy + 0.5) / S)) covered++;
      if (!covered) continue;
      const srcA = (covered / (S * S)) * alpha;
      const o = (py * size + px) * 4;
      const dstA = data[o + 3] / 255;
      const outA = srcA + dstA * (1 - srcA);
      for (let c = 0; c < 3; c++) {
        data[o + c] = Math.round(((color[c] / 255) * srcA + (data[o + c] / 255) * dstA * (1 - srcA)) / outA * 255);
      }
      data[o + 3] = Math.round(outA * 255);
    }
  }
}

function roundRect(x, y, w, h, r) {
  return (px, py) => {
    if (px < x || px > x + w || py < y || py > y + h) return false;
    const cx = Math.min(Math.max(px, x + r), x + w - r);
    const cy = Math.min(Math.max(py, y + r), y + h - r);
    return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
  };
}

/**
 * Le motif, sur une grille de 64 (identique au favicon.svg) : un chrono, anneau
 * pale et arc plein aux trois quarts, bouton au sommet.
 */
function drawIcon(size, maskable) {
  const data = Buffer.alloc(size * size * 4);
  const u = size / 64;
  const k = maskable ? 0.8 : 1;
  const off = maskable ? size * 0.1 : 0;
  const map = (v) => (v - off) / (u * k); // pixel -> grille

  fill(size, data, maskable ? () => true : roundRect(0, 0, size, size, 14 * u), ACCENT);

  const cx = 32, cy = 35, rOut = 20, rIn = 14, rMid = 17;
  const ring = (px, py) => {
    const d = Math.hypot(map(px) - cx, map(py) - cy);
    return d <= rOut && d >= rIn;
  };
  // Angle depuis midi, sens horaire, en tours.
  const turn = (px, py) => {
    const a = Math.atan2(map(px) - cx, -(map(py) - cy));
    return (a < 0 ? a + 2 * Math.PI : a) / (2 * Math.PI);
  };
  const end = 0.75;
  const cap = (t) => (px, py) => {
    const ex = cx + rMid * Math.sin(2 * Math.PI * t);
    const ey = cy - rMid * Math.cos(2 * Math.PI * t);
    return Math.hypot(map(px) - ex, map(py) - ey) <= 3;
  };

  fill(size, data, ring, WHITE, 0.35);
  fill(size, data, (px, py) => (ring(px, py) && turn(px, py) <= end) || cap(0)(px, py) || cap(end)(px, py), WHITE);
  fill(size, data, (px, py) => roundRect(28, 7, 8, 6, 2)(map(px), map(py)), WHITE);
  return data;
}

mkdirSync(PUBLIC_DIR, { recursive: true });
for (const [file, size, maskable] of [
  ['pwa-192.png', 192, false],
  ['pwa-512.png', 512, false],
  ['pwa-512-maskable.png', 512, true],
  ['apple-touch-icon.png', 180, false],
]) {
  writeFileSync(join(PUBLIC_DIR, file), encodePng(drawIcon(size, maskable), size));
  console.log(`${file} (${size}x${size})`);
}
