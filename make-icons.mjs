// Generates the PWA icons. Run after changing the mark:
//
//   node make-icons.mjs
//
// No dependencies — it rasterises the tree and writes PNGs with zlib, so the
// icons stay reproducible instead of being binaries nobody can regenerate.
// The geometry is the same mark as the favicon in index.html.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const INK = [0x16, 0x23, 0x3c];      // --ink, background
const CREAM = [0xed, 0xe7, 0xd8];    // --paper, trunk and branches
const MARIGOLD = [0xc8, 0x89, 0x2a]; // --marigold, the four nodes
const MADDER = [0xa8, 0x32, 0x3c];   // --madder, the topmost node

// In a 100x100 space, matching the favicon path in index.html.
const TRUNK = [50, 21, 50, 87];
const BRANCHES = [
  [50, 41, 25, 54], [50, 41, 75, 54],
  [50, 66, 31, 79], [50, 66, 69, 79],
];
const NODES = [[25, 54], [75, 54], [31, 79], [69, 79]];
const CROWN = [50, 21];
const STROKE = 6.5, NODE_R = 9.5, CROWN_R = 9.5;

const SS = 4; // supersampling factor, for antialiased edges

// distance from point to line segment
function distSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx, cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function render(size, inset) {
  const S = size * SS;
  const buf = Buffer.alloc(S * S * 3);

  // scale the 100-unit artwork, shrinking it for maskable safe zones
  const k = (S / 100) * inset;
  const off = (S - 100 * k) / 2;
  const X = u => off + u * k;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = x + 0.5, py = y + 0.5;
      let c = INK;

      for (const [x1, y1, x2, y2] of [TRUNK, ...BRANCHES]) {
        if (distSeg(px, py, X(x1), X(y1), X(x2), X(y2)) <= (STROKE / 2) * k) { c = CREAM; break; }
      }
      for (const [cx, cy] of NODES) {
        if (Math.hypot(px - X(cx), py - X(cy)) <= NODE_R * k) { c = MARIGOLD; break; }
      }
      if (Math.hypot(px - X(CROWN[0]), py - X(CROWN[1])) <= CROWN_R * k) c = MADDER;

      const i = (y * S + x) * 3;
      buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
    }
  }

  // box-downsample the supersampled buffer
  const out = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * S + (x * SS + sx)) * 3;
          r += buf[i]; g += buf[i + 1]; b += buf[i + 2];
        }
      }
      const n = SS * SS, o = (y * size + x) * 3;
      out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n);
    }
  }
  return out;
}

// --- minimal PNG writer ---
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 2;   // colour type: truecolour
  // 10,11,12 = compression, filter, interlace — all 0

  // each scanline gets a leading filter byte (0 = none)
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    rgb.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// inset 1.0 fills the tile; 0.72 keeps the mark inside Android's maskable
// safe zone, which crops to a circle of 80% diameter.
const ICONS = [
  ["icon-192.png", 192, 1.0],
  ["icon-512.png", 512, 1.0],
  ["icon-maskable.png", 512, 0.72],
  ["apple-touch-icon.png", 180, 1.0],
];

for (const [name, size, inset] of ICONS) {
  const data = png(size, render(size, inset));
  writeFileSync(name, data);
  console.log("  " + name.padEnd(22) + size + "x" + size + "  " + data.length + " bytes");
}
