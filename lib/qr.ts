"use client";

import { useEffect, useRef } from "react";

/* ═══ QR (model) — a tiny dependency-free generator for byte-mode codes at
   error-correction level L, versions 1–4. Enough for a ~50-char payment URL;
   anything longer throws so the UI falls back to a copyable link.

   Not fast, not clever — it follows the ISO 18004 tables directly: mask 0 only
   (allowed by spec; scanners accept any of the eight), which keeps this file
   about 150 lines instead of 500. ═══ */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

const gmul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

function rsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gmul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGenerator(ecLen);
  const res = new Uint8Array(ecLen);
  for (const byte of data) {
    const factor = byte ^ res[0];
    res.copyWithin(0, 1);
    res[ecLen - 1] = 0;
    for (let i = 0; i < ecLen; i++) res[i] ^= gmul(gen[i + 1], factor);
  }
  return res;
}

/* version → total codewords and EC-per-block for level L, single block */
type Version = { size: number; data: number; ec: number };
/* Level L, single block: (total codewords, EC codewords) per ISO 18004. */
const VERSIONS: Version[] = [
  { size: 21, data: 19, ec: 7 },   // v1-L: 26 total
  { size: 25, data: 34, ec: 10 },  // v2-L: 44 total
  { size: 29, data: 55, ec: 15 },  // v3-L: 70 total
  { size: 33, data: 80, ec: 20 },  // v4-L: 100 total
];

export function qrMatrix(text: string): boolean[][] | null {
  const bytes = new TextEncoder().encode(text);
  const v = VERSIONS.find((x) => capacity(x) >= bytes.length);
  if (!v) return null;
  const dataCap = capacity(v);

  /* bit stream: mode(0100) + length + payload + terminator + pad */
  const bits: number[] = [];
  const push = (val: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  push(0b0100, 4);
  push(bytes.length, 8);
  for (const b of bytes) push(b, 8);
  push(0, Math.min(4, dataCap * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const data = new Uint8Array(dataCap);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i * 8 + j];
    data[i] = byte;
  }
  for (let i = bits.length / 8; i < dataCap; i++) data[i] = (i - bits.length / 8) % 2 === 0 ? 0xec : 0x11;

  const ec = rsEncode(data, v.ec);
  const all = new Uint8Array([...data, ...ec]);

  /* build matrix with finder/alignment/timing patterns */
  const n = v.size;
  const mods: number[][] = Array.from({ length: n }, () => Array(n).fill(-1));
  const setFn = (r: number, c: number, val: number) => { if (r >= 0 && r < n && c >= 0 && c < n) mods[r][c] = val; };

  const finder = (r: number, c: number) => {
    /* 7x7 eye + white separator ring. The separator's cell on the far timing
       lane (col 7 of row-6 crossings, row 7 of col-6 crossings) is white and
       legitimately belongs to the finder zone; everything beyond is skipped
       so we never paint over timing modules. */
    for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
      const rr = r + dr, cc = c + dc;
      const inEye = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const onTimingLane = rr === 6 || cc === 6;
      if (!inEye && onTimingLane) continue;
      const inRing = inEye && (dr === 0 || dr === 6 || dc === 0 || dc === 6);
      const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      setFn(rr, cc, inEye ? ((inRing || inCore) ? 1 : 0) : 0);
    }
  };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
  for (let i = 0; i < n; i++) {
    if (i !== 6) {
      if (mods[6][i] === -1) mods[6][i] = i % 2 === 0 ? 1 : 0;
      if (mods[i][6] === -1) mods[i][6] = i % 2 === 0 ? 1 : 0;
    }
  }
  const centers = n === 21 ? [] : n === 25 ? [18] : n === 29 ? [22] : [26];
  for (const ap of centers) {
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      setFn(ap + dr, ap + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0);
    }
  }
  setFn(n - 8, 8, 1); // dark module
  /* Reserve the format-info strips around the finders so the data fill skips
     them; the real bits are written last. */
  for (let i = 0; i <= 8; i++) {
    if (i === 6) continue;
    const cells: [number, number][] = [[8, i], [i, 8], [8, n - 1 - i], [n - 1 - i, 8]];
    for (const [r, c] of cells) if (r >= 0 && r < n && c >= 0 && c < n && mods[r][c] === -1) mods[r][c] = 0;
  }

  /* zigzag fill (mask 0 applied inline: (row+col)%2===0 flips) */
  let bitIdx = 0;
  const getBit = (i: number) => (all[i >> 3] >> (7 - (i & 7))) & 1;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < n; vert++) {
      for (let j = 0; j < 2; j++) {
        const col = right - j;
        const upward = ((right + 1) & 2) === 0;
        const row = upward ? n - 1 - vert : vert;
        if (mods[row][col] !== -1) continue;
        const raw = bitIdx < all.length * 8 ? getBit(bitIdx++) : 0;
        mods[row][col] = (row + col) % 2 === 0 ? raw ^ 1 : raw;
      }
    }
  }

  /* Format bits for EC level L (01) + mask 0 (000), masked with 0x5412:
     0b111011111000100 — straight from the spec table. */
  const fmt = 0b111011111000100;
  const bitAt = (i: number) => (fmt >> i) & 1;
  for (let i = 0; i < 6; i++) mods[8][i] = bitAt(i);
  mods[8][7] = bitAt(6);
  mods[8][8] = bitAt(7);
  mods[7][8] = bitAt(8);
  for (let i = 9; i < 15; i++) mods[14 - i][8] = bitAt(i);
  for (let i = 0; i < 8; i++) mods[8][n - 1 - i] = bitAt(i);
  for (let i = 8; i < 15; i++) mods[n - 15 + i][8] = bitAt(i);

  return mods.map((row) => row.map((m) => m === 1));
}

function capacity(v: Version): number {
  return v.data - 2; /* mode nibble + 8-bit length byte */
}

/** Render into a canvas element (crisp integer scale). Returns false when the
 * text is too long for our mini-generator — caller shows a fallback. */
export function drawQr(canvas: HTMLCanvasElement, text: string, scale = 6): boolean {
  const m = qrMatrix(text);
  if (!m) return false;
  const quiet = 4;
  const size = (m.length + quiet * 2) * scale;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#000000";
  for (let r = 0; r < m.length; r++) for (let c = 0; c < m.length; c++) {
    if (m[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
  }
  return true;
}

/** Hook-ish helper for React pages that just want the SVG markup. */
export function useQrSvg(text: string | null): string | null {
  if (!text) return null;
  const m = qrMatrix(text);
  if (!m) return null;
  const quiet = 4;
  const n = m.length + quiet * 2;
  let path = "";
  for (let r = 0; r < m.length; r++) for (let c = 0; c < m.length; c++) {
    if (m[r][c]) path += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  }
  return `<svg viewBox="0 0 ${n} ${n}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}
