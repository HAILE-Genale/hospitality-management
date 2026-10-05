#!/usr/bin/env node
/**
 * PWA Icon Generator — zero dependencies
 * Generates PNG icons for the Hospitality Management PWA.
 * Run: node scripts/generate-icons.mjs
 */
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, '..', 'public', 'icons');

if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });

function crc32(buf) {
  let c, table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c;
  }
  c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeData = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeData));
  return Buffer.concat([len, typeData, crc]);
}

function createPNG(width, height, drawFn) {
  const IHDR = Buffer.alloc(13);
  IHDR.writeUInt32BE(width, 0);
  IHDR.writeUInt32BE(height, 4);
  IHDR[8] = 8; // bit depth
  IHDR[9] = 6; // RGBA
  IHDR[10] = 0; IHDR[11] = 0; IHDR[12] = 0;

  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = drawFn(x, y, width, height);
      const off = y * (1 + width * 4) + 1 + x * 4;
      raw[off] = r; raw[off + 1] = g; raw[off + 2] = b; raw[off + 3] = a;
    }
  }

  const compressed = zlib.deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', IHDR),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexToRGB(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function drawIcon(x, y, w, h, padding = 0) {
  const GOLD = hexToRGB('#D4AF37');
  const BG = hexToRGB('#080C17');
  const cx = w / 2, cy = h / 2;
  const outerR = w / 2 - padding;
  const innerR = outerR * 0.82;

  const dx = x - cx, dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx);

  if (dist > outerR) return [0, 0, 0, 0];
  if (dist < innerR) return [...GOLD, 255];

  // Ring between inner and outer with anti-aliased edges
  const ringAlpha = Math.min(1, Math.max(0,
    Math.min(dist - innerR, outerR - dist) * 2
  ));
  return [...GOLD, Math.round(ringAlpha * 255)];
}

function drawMaskable(x, y, w, h) {
  const GOLD = hexToRGB('#D4AF37');
  const cx = w / 2, cy = h / 2;
  const r = Math.min(w, h) / 2;
  const dx = x - cx, dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist > r) return [0, 0, 0, 0];
  if (dist < r * 0.35) return [...GOLD, 255];

  const alpha = Math.min(1, Math.max(0, Math.min(dist - r * 0.35, r - dist) * 2));
  return [...GOLD, Math.round(alpha * 255)];
}

// HH monogram overlay
function drawHHOverlay(x, y, w, h) {
  const GOLD = hexToRGB('#D4AF37');
  const DARK = hexToRGB('#080C17');
  const cx = w / 2, cy = h / 2;
  const outerR = w / 2;
  const innerR = outerR * 0.82;

  const dx = x - cx, dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist > outerR) return [0, 0, 0, 0];
  if (dist < innerR) {
    // Inside circle — draw HH monogram
    const nx = (x - (cx - innerR * 0.7)) / (innerR * 1.4);
    const ny = (y - (cy - innerR * 0.55)) / (innerR * 1.1);

    // H letter left
    const hLeft1 = Math.abs(nx - 0.15) < 0.05 && ny > -0.35 && ny < 0.35;
    const hLeft2 = Math.abs(nx - 0.15) < 0.12 && Math.abs(ny) < 0.04;
    // H letter right
    const hRight1 = Math.abs(nx - 0.42) < 0.05 && ny > -0.35 && ny < 0.35;
    const hRight2 = Math.abs(nx - 0.42) < 0.12 && Math.abs(ny) < 0.04;
    // H letter left 2
    const h2Left1 = Math.abs(nx - 0.58) < 0.05 && ny > -0.35 && ny < 0.35;
    const h2Left2 = Math.abs(nx - 0.58) < 0.12 && Math.abs(ny) < 0.04;
    // H letter right 2
    const h2Right1 = Math.abs(nx - 0.85) < 0.05 && ny > -0.35 && ny < 0.35;
    const h2Right2 = Math.abs(nx - 0.85) < 0.12 && Math.abs(ny) < 0.04;

    const isH = hLeft1 || hLeft2 || hRight1 || hRight2 ||
                h2Left1 || h2Left2 || h2Right1 || h2Right2;

    if (isH) return [...GOLD, 255];

    // Anti-alias the letter edges
    const nearH = [
      Math.abs(nx - 0.15) - 0.05, Math.abs(nx - 0.42) - 0.05,
      Math.abs(nx - 0.58) - 0.05, Math.abs(nx - 0.85) - 0.05
    ].some(d => d > 0 && d < 0.02) && ny > -0.37 && ny < 0.37;

    const nearCrossbar = Math.abs(Math.abs(ny) - 0.04) < 0.02 &&
      ((nx > 0.1 && nx < 0.5) || (nx > 0.53 && nx < 0.9));

    if (nearH || nearCrossbar) return [...GOLD, 180];
  }

  // Ring area
  const ringAlpha = Math.min(1, Math.max(0, Math.min(dist - innerR, outerR - dist) * 2));
  return [...GOLD, Math.round(ringAlpha * 255)];
}

const sizes = [
  { name: 'icon-192.png', size: 192, maskable: false },
  { name: 'icon-512.png', size: 512, maskable: false },
  { name: 'icon-maskable-192.png', size: 192, maskable: true },
  { name: 'icon-maskable-512.png', size: 512, maskable: true },
  { name: 'icon-144.png', size: 144, maskable: false },
  { name: 'icon-96.png', size: 96, maskable: false },
  { name: 'icon-72.png', size: 72, maskable: false },
  { name: 'icon-48.png', size: 48, maskable: false },
];

for (const { name, size, maskable } of sizes) {
  const padding = maskable ? Math.round(size * 0.1) : 0;
  const draw = (x, y, w, h) => drawHHOverlay(x, y, w, h);
  const png = createPNG(size, size, (x, y, w, h) => {
    if (maskable) {
      const cx = w / 2, cy = h / 2;
      const maxR = Math.min(w, h) / 2;
      const dx = x - cx, dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > maxR) return [0, 0, 0, 0];
      return drawHHOverlay(x, y, w, h);
    }
    return drawHHOverlay(x, y, w, h);
  });
  const outPath = join(OUT_DIR, name);
  writeFileSync(outPath, png);
  console.log(`  Created ${name} (${size}x${size})`);
}

console.log('\nAll icons generated successfully!');
