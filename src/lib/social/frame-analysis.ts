/** Pure comparison of small gray pictures: the same scene, and a platform stamp that jumps between corners. */
export type Gray = { width: number; height: number; data: Uint8Array };

function shrink(g: Gray, width: number, height: number): Float64Array {
  const out = new Float64Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const x0 = Math.floor(x * g.width / width), x1 = Math.max(x0 + 1, Math.floor((x + 1) * g.width / width));
    const y0 = Math.floor(y * g.height / height), y1 = Math.max(y0 + 1, Math.floor((y + 1) * g.height / height));
    let sum = 0;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) sum += g.data[j * g.width + i];
    out[y * width + x] = sum / ((x1 - x0) * (y1 - y0));
  }
  return out;
}
export const HASH_BITS = 256;
/** Which side of each neighbouring pair is lighter. Null when the picture is too plain to say anything. */
export function pictureHash(g: Gray): Uint8Array | null {
  const cells = shrink(g, 17, 16), mean = cells.reduce((a, b) => a + b, 0) / cells.length;
  if (Math.sqrt(cells.reduce((a, b) => a + (b - mean) ** 2, 0) / cells.length) < 12) return null;
  const bits = new Uint8Array(HASH_BITS);
  let flat = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = cells[y * 17 + x + 1] - cells[y * 17 + x];
    if (Math.abs(d) < 1) flat++;
    bits[y * 16 + x] = d > 0 ? 1 : 0;
  }
  return flat > HASH_BITS / 2 ? null : bits;
}
export const hashDistance = (a: Uint8Array, b: Uint8Array) => a.reduce((n, bit, i) => n + (bit === b[i] ? 0 : 1), 0);
/** Unrelated pictures differ in about half of the 256 bits; compression changes only a few. */
export const SAME_PICTURE = 44;
export function coverInFrames(cover: Gray, frames: Gray[]): boolean | null {
  const wanted = pictureHash(cover);
  if (!wanted) return null;
  return frames.some(f => { const h = pictureHash(f); return h !== null && hashDistance(wanted, h) <= SAME_PICTURE; });
}

type Zone = { x: number; y: number; width: number; height: number };
function edges(g: Gray, z: Zone): Float64Array {
  const out = new Float64Array(z.width * z.height);
  for (let y = 0; y < z.height; y++) for (let x = 0; x < z.width; x++) {
    const px = Math.min(g.width - 2, Math.max(1, z.x + x)), py = Math.min(g.height - 2, Math.max(1, z.y + y)), i = py * g.width + px;
    out[y * z.width + x] = Math.abs(g.data[i + 1] - g.data[i - 1]) + Math.abs(g.data[i + g.width] - g.data[i - g.width]);
  }
  return out;
}
/** What stays still over three samples in a row: a stamp does, the moving scene fades. */
function steady(frames: Gray[], z: Zone): Float64Array[] {
  const all = frames.map(f => edges(f, z));
  return all.slice(2).map((_, i) => all[i].map((v, p) => Math.min(v, all[i + 1][p], all[i + 2][p])));
}
function correlation(a: Float64Array, aw: number, ah: number, b: Float64Array, bw: number, dx: number, dy: number) {
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) {
    const u = a[y * aw + x], v = b[(y + dy) * bw + x + dx];
    sa += u; sb += v; saa += u * u; sbb += v * v; sab += u * v;
  }
  const n = aw * ah, va = saa - sa * sa / n, vb = sbb - sb * sb / n;
  return va < n * 60 || vb < n * 60 ? 0 : (sab - sa * sb / n) / Math.sqrt(va * vb);
}
/** The box around what stands out in a zone, so the search compares the stamp and not the empty space. */
function stamp(map: Float64Array, z: Zone) {
  const peak = Math.max(...map);
  if (peak < 60) return null;
  let x0 = z.width, x1 = -1, y0 = z.height, y1 = -1;
  for (let y = 0; y < z.height; y++) for (let x = 0; x < z.width; x++) if (map[y * z.width + x] > peak * 0.45) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const width = x1 - x0 + 1, height = y1 - y0 + 1;
  if (width < 12 || height < 5 || width > z.width * 0.95 && height > z.height * 0.95) return null;
  const data = new Float64Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = map[(y + y0) * z.width + x + x0];
  return { data, width, height };
}
/**
 * TikTok stamps its downloads with a logo and the user name that jump from one side to the other.
 * The same still drawing in one corner region, and later in the opposite one, is that stamp.
 * Finding nothing is NOT proof of a clean video; it only means this one pattern was not seen.
 */
export function jumpingStamp(frames: Gray[]): boolean {
  if (frames.length < 8) return false;
  const { width: w, height: h } = frames[0], zw = Math.floor(w * 0.42), zh = Math.floor(h * 0.26);
  const top = [{ x: 0, y: 0 }, { x: w - zw, y: 0 }], bottom = [{ x: w - zw, y: h - zh }, { x: 0, y: h - zh }];
  for (let side = 0; side < 2; side++) {
    const a: Zone = { ...top[side], width: zw, height: zh }, b: Zone = { ...bottom[side], width: zw, height: zh };
    const above = steady(frames, a), below = steady(frames, b);
    const hits = new Set<number>();
    for (let i = 0; i < above.length; i += 2) {
      const s = stamp(above[i], a);
      if (!s) continue;
      for (let j = 0; j < below.length; j += 2) {
        if (Math.abs(i - j) < 3) continue;
        // Present here and there at the same time is part of the scene (a border, a fixed caption).
        const best = (map: Float64Array) => { let top = 0; for (let dy = 0; dy + s.height <= zh; dy++) for (let dx = 0; dx + s.width <= zw; dx++) { const c = correlation(s.data, s.width, s.height, map, zw, dx, dy); if (c > top) top = c; } return top; };
        if (best(below[j]) > 0.72 && best(below[i]) < 0.5) { hits.add(i); break; }
      }
      if (hits.size >= 2) return true;
    }
  }
  return false;
}
