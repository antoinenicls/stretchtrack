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

/* -------------------------------------------------------------------------- */
/* Le motif                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Une silhouette en etirement lateral, sur une grille de 64 (memes traces que
 * favicon.svg) : jambes ecartees, buste et bras tendus en un seul arc
 * au-dessus de la tete. Lisible meme en 29 px dans les reglages d'iOS.
 *
 * Chaque trait est une ligne epaisse a bouts ronds ; les courbes sont des
 * Beziers quadratiques decoupees en petits segments.
 */
export const FIGURE = {
  stroke: 6,
  head: { cx: 26, cy: 24.5, r: 5.5 },
  // [depart, controle, arrivee] : meme ecriture que le « Q » du SVG. Une
  // droite est une courbe dont le controle est au milieu.
  curves: [
    // Buste et bras tendus d'un seul arc, des hanches jusqu'aux mains.
    [[37.5, 36.5], [47.5, 10.5], [17.5, 10.5]],
    [[37.5, 36.5], [32.5, 45], [27.5, 53.5]], // jambe gauche
    [[37.5, 36.5], [42, 45], [46.5, 53.5]], // jambe droite
  ],
};

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function quadPoints([p0, c, p2], n = 32) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1]]);
  }
  return pts;
}

const SEGMENTS = FIGURE.curves.flatMap((curve) => {
  const pts = quadPoints(curve);
  return pts.slice(1).map((p, i) => [pts[i][0], pts[i][1], p[0], p[1]]);
});

function inFigure(gx, gy) {
  const { head, stroke } = FIGURE;
  if (Math.hypot(gx - head.cx, gy - head.cy) <= head.r) return true;
  const half = stroke / 2;
  for (const [ax, ay, bx, by] of SEGMENTS) {
    if (gx < Math.min(ax, bx) - half || gx > Math.max(ax, bx) + half) continue;
    if (gy < Math.min(ay, by) - half || gy > Math.max(ay, by) + half) continue;
    if (distToSegment(gx, gy, ax, ay, bx, by) <= half) return true;
  }
  return false;
}

/**
 * `bleed` : fond carre plein, sans coins arrondis. Pour l'icone masquable, et
 * pour celle d'iOS : iOS arrondit lui-meme, et peint en NOIR les coins laisses
 * transparents.
 */
function drawIcon(size, maskable, bleed = maskable) {
  const data = Buffer.alloc(size * size * 4);
  const u = size / 64;
  // Version masquable : le motif tient dans les 80 % centraux (zone sure d'Android).
  const k = maskable ? 0.8 : 1;
  const off = maskable ? size * 0.1 : 0;
  const map = (v) => (v - off) / (u * k); // pixel -> grille

  fill(size, data, bleed ? () => true : roundRect(0, 0, size, size, 14 * u), ACCENT);
  fill(size, data, (px, py) => inFigure(map(px), map(py)), WHITE);
  return data;
}

/** favicon.svg, ecrit depuis les memes traces : les deux ne peuvent pas diverger. */
function faviconSvg() {
  const { head, stroke, curves } = FIGURE;
  const paths = curves
    .map(([p0, c, p2]) => `M${p0[0]} ${p0[1]}Q${c[0]} ${c[1]} ${p2[0]} ${p2[1]}`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#0A84FF"/>
  <!-- Silhouette en etirement lateral. Genere par scripts/generate-icons.mjs. -->
  <circle cx="${head.cx}" cy="${head.cy}" r="${head.r}" fill="#fff"/>
  <path d="${paths}" fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
}

mkdirSync(PUBLIC_DIR, { recursive: true });
writeFileSync(join(PUBLIC_DIR, 'favicon.svg'), faviconSvg());
console.log('favicon.svg');
for (const [file, size, maskable, bleed] of [
  ['pwa-192.png', 192, false],
  ['pwa-512.png', 512, false],
  ['pwa-512-maskable.png', 512, true],
  ['apple-touch-icon.png', 180, false, true],
]) {
  writeFileSync(join(PUBLIC_DIR, file), encodePng(drawIcon(size, maskable, bleed), size));
  console.log(`${file} (${size}x${size})`);
}
