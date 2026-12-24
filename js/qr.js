// Kleiner QR-Encoder: Byte-Modus, Fehlerkorrektur M, Version 1 bis 10 (bis 213 Byte). Nach ISO/IEC 18004.
const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BL = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], GES = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
const JUST = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
function rest(d, n) {
  const g = Array(n - 1).fill(0).concat(1); let w = 1;
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { g[j] = mul(g[j], w); if (j + 1 < n) g[j] ^= g[j + 1]; } w = mul(w, 2); }
  const r = Array(n).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => r[i] ^= mul(c, f)); } return r;
}
export function qrMatrix(text) {
  const roh = [...new TextEncoder().encode(text)]; let v = 1; const platz = v => GES[v] - EC[v] * BL[v];
  while (v <= 10 && 4 + (v < 10 ? 8 : 16) + roh.length * 8 > platz(v) * 8) v++; if (v > 10) throw new Error("Text zu lang für den QR-Code");
  const bits = [], push = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
  push(4, 4); push(roh.length, v < 10 ? 8 : 16); roh.forEach(b => push(b, 8)); const cap = platz(v) * 8; push(0, Math.min(4, cap - bits.length)); push(0, (8 - bits.length % 8) % 8);
  for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) push(p, 8);
  const dat = []; for (let i = 0; i < bits.length; i += 8) dat.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  const nb = BL[v], kurz = nb - GES[v] % nb, len = Math.floor(GES[v] / nb), bl = []; for (let i = 0, k = 0; i < nb; i++) { const d = dat.slice(k, k + len - EC[v] + (i < kurz ? 0 : 1)); k += d.length; bl.push([d, rest(d, EC[v])]); }
  const cw = []; for (let i = 0; i <= len - EC[v]; i++) for (const [d] of bl) if (i < d.length) cw.push(d[i]); for (let i = 0; i < EC[v]; i++) for (const [, e] of bl) cw.push(e[i]);
  const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), fest = Array.from({ length: n }, () => Array(n).fill(false)), set = (x, y, d) => { m[y][x] = !!d; fest[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4); }
  const J = JUST[v]; J.forEach((x, i) => J.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === J.length - 1) || (i === J.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const format = k => { let r = k; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((k << 10) | r) ^ 0x5412, g = i => (b >>> i) & 1; // Stufe M = 00
    for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); }; format(0);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, (b >>> i) & 1); set(c, a, (b >>> i) & 1); } }
  let i = 0; for (let re = n - 1; re >= 1; re -= 2) { if (re === 6) re = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = re - j, y = ((re + 1) & 2) === 0 ? n - 1 - k : k; if (!fest[y][x] && i < cw.length * 8) { m[y][x] = !!((cw[i >>> 3] >>> (7 - (i & 7))) & 1); i++; } } }
  const M = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const maske = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fest[y][x] && M[k](x, y) === 0) m[y][x] = !m[y][x]; };
  const strafe = () => { let s = 0, dunkel = 0; for (const quer of [0, 1]) for (let a = 0; a < n; a++) { let z = ""; for (let b = 0; b < n; b++) z += (quer ? m[b][a] : m[a][b]) ? 1 : 0; for (const l of z.match(/0+|1+/g)) if (l.length >= 5) s += l.length - 2; for (let b = 0; b + 11 <= n; b++) { const t = z.slice(b, b + 11); if (t === "10111010000" || t === "00001011101") s += 40; } }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dunkel += m[y][x]; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) s += 3; } return s + Math.floor(Math.abs(dunkel * 20 - n * n * 10) / (n * n)) * 10; };
  let best = 0, min = Infinity; for (let k = 0; k < 8; k++) { maske(k); format(k); const s = strafe(); if (s < min) { min = s; best = k; } maske(k); } maske(best); format(best); return m;
}
export function qrSvg(text) { const m = qrMatrix(text), n = m.length + 8; let d = ""; m.forEach((z, y) => z.forEach((s, x) => { if (s) d += `M${x + 4} ${y + 4}h1v1h-1z`; })); return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="QR-Code"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${d}"/></svg>`; }
