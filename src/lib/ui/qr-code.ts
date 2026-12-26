/**
 * QR Code drawn in the browser, so the address never goes to another site. Fixed on version 6 with medium
 * correction (41 x 41, up to 106 bytes), enough for one address of the panel.
 */
const size = 41, dataPerBlock = 27, checkPerBlock = 16, blocks = 4;
export const qrMaxBytes = dataPerBlock * blocks - 2;
const exp = new Uint8Array(512), log = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { exp[i] = exp[i + 255] = x; log[x] = i; x = x & 128 ? x << 1 ^ 0x11d : x << 1; }
const times = (a: number, b: number) => a && b ? exp[log[a] + log[b]] : 0;
function correction(data: number[]) {
  let poly = [1];
  for (let i = 0; i < checkPerBlock; i++) poly = [...poly, 0].map((v, k) => v ^ (k ? times(poly[k - 1], exp[i]) : 0));
  const rest = [...data, ...Array<number>(checkPerBlock).fill(0)];
  for (let i = 0; i < data.length; i++) { const lead = rest[i]; if (lead) for (let k = 0; k < poly.length; k++) rest[i + k] ^= times(poly[k], lead); }
  return rest.slice(data.length);
}
const masks: ((x: number, y: number) => boolean)[] = [(x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
function penalty(m: boolean[][]) {
  let score = 0, dark = 0;
  const lines = [...m, ...m.map((_, x) => m.map(row => row[x]))];
  for (const line of lines) {
    for (let i = 0, run = 1; i < size; i++, run++) if (line[i] !== line[i + 1]) { if (run >= 5) score += run - 2; run = 0; }
    const text = line.map(Number).join('');
    for (const p of ['00001011101', '10111010000']) for (let at = text.indexOf(p); at >= 0; at = text.indexOf(p, at + 1)) score += 40;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { if (m[y][x]) dark++; if (y && x && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) score += 3; }
  return score + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
}
export function qrCode(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > qrMaxBytes) throw Error('Endereço longo demais para o QR Code.');
  const bits = [0, 1, 0, 0, ...[bytes.length, ...bytes].flatMap(b => Array.from({ length: 8 }, (_, i) => b >> 7 - i & 1)), 0, 0, 0, 0];
  const data = Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  for (let i = 0; data.length < dataPerBlock * blocks; i++) data.push(i % 2 ? 0x11 : 0xec);
  const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * dataPerBlock, (i + 1) * dataPerBlock)), checks = parts.map(correction);
  const stream = [...Array.from({ length: dataPerBlock }, (_, i) => parts.map(p => p[i])), ...Array.from({ length: checkPerBlock }, (_, i) => checks.map(p => p[i]))].flat();

  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false)), fixed = grid.map(r => [...r]);
  const set = (x: number, y: number, on: boolean) => { if (x >= 0 && y >= 0 && x < size && y < size) { grid[y][x] = on; fixed[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(34 + x, 34 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  const format = (mask: number, put: (x: number, y: number, on: boolean) => void) => {
    let rest = mask; for (let i = 0; i < 10; i++) rest = rest << 1 ^ (rest >> 9) * 0x537;
    const value = (mask << 10 | rest) ^ 0x5412, bit = (i: number) => (value >> i & 1) === 1;
    for (let i = 0; i <= 5; i++) put(8, i, bit(i));
    put(8, 7, bit(6)); put(8, 8, bit(7)); put(7, 8, bit(8));
    for (let i = 9; i < 15; i++) put(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) put(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) put(8, size - 15 + i, bit(i));
    put(8, size - 8, true);
  };
  format(0, set);
  let n = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = (right + 1 & 2) === 0 ? size - 1 - v : v;
      if (!fixed[y][x]) { grid[y][x] = (stream[n >> 3] >> 7 - (n & 7) & 1) === 1; n++; }
    }
  }
  const drawn = masks.map((mask, k) => { const m = grid.map((row, y) => row.map((on, x) => fixed[y][x] ? on : on !== mask(x, y))); format(k, (x, y, on) => { m[y][x] = on; }); return m; });
  return drawn.reduce((best, m) => penalty(m) < penalty(best) ? m : best);
}
export const qrPath = (m: boolean[][]) => m.flatMap((row, y) => row.flatMap((on, x) => on ? [`M${x} ${y}h1v1h-1z`] : [])).join('');
