// 距離場工具與網格化（單位：公分，y 向上、z 朝觀眾）
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ell = ([cx, cy, cz], [a, b, c]) => (x, y, z) => { const p = x - cx, q = y - cy, r = z - cz, k0 = Math.hypot(p / a, q / b, r / c), k1 = Math.hypot(p / (a * a), q / (b * b), r / (c * c)); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
/** 漸變粗細的膠囊串 [x,y,z,r]；flat＝z 方向壓扁倍率 */
export function chain(pts, flat = 1, k = 0.25) {
  const s = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], d = [b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * flat]; s.push([a, d, d[0] ** 2 + d[1] ** 2 + d[2] ** 2, b[3] - a[3]]); }
  return (x, y, z) => { let m = 1e9; for (const [a, d, l, dr] of s) { const px = x - a[0], py = y - a[1], pz = (z - a[2]) * flat, t = clamp((px * d[0] + py * d[1] + pz * d[2]) / l), e = Math.hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - a[3] - dr * t; m = m > 1e8 ? e : smin(m, e, k); } return m / (flat > 1 ? flat ** 0.5 : 1); };
}
/** 多邊形的有號距離 */
export function poly(P) {
  const n = P.length; return (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = n - 1; i < n; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by); const c1 = y >= P[i][1], c2 = y < P[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * Math.sqrt(d); };
}
/** 折線邊角修圓 */
export function chaikin(P, n = 2) { for (let k = 0; k < n; k++) { const Q = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; Q.push([a[0] * 0.8 + b[0] * 0.2, a[1] * 0.8 + b[1] * 0.2], [a[0] * 0.2 + b[0] * 0.8, a[1] * 0.2 + b[1] * 0.8]); }); P = Q; } return P; }
const h3 = (i, j, k) => { let n = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k); let s = 0; for (let q = 0; q < 8; q++) s += h3(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)) * (q & 1 ? u : 1 - u) * (q >> 1 & 1 ? v : 1 - v) * (q >> 2 ? w : 1 - w); return s * 2 - 1; }

/** Surface nets：box 內 field=0 的表面，法線取距離場梯度 */
export function nets(field, lo, hi, h) {
  const [nx, ny, nz] = lo.map((l, k) => Math.ceil((hi[k] - l) / h) + 1), F = new Float32Array(nx * ny * nz).fill(1e3), B = 5, at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = field(lo[0] + (i + 2) * h, lo[1] + (j + 2) * h, lo[2] + (k + 2) * h), far = Math.abs(c) > B * h * 1.35;
    for (let c3 = k; c3 < Math.min(k + B, nz); c3++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) F[at(a, b, c3)] = far ? c : field(lo[0] + a * h, lo[1] + b * h, lo[2] + c3 * h);
  }
  const id = new Int32Array(F.length).fill(-1), p = [], ix = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0; for (let q = 0; q < 8; q++) { v[q] = F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (v[q] < 0) s++; } if (!s || s === 8) continue;
    let c = 0, x = 0, y = 0, z = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); c++; }
    id[at(i, j, k)] = p.length / 3; p.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? ix.push(a, b, c, a, c, d) : ix.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const f = F[at(i, j, k)] < 0;
    if (f !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], f);
    if (f !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], f);
    if (f !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], f); }
  const n = new Float32Array(p.length), e = h * 0.8;
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], a = field(x + e, y, z) - field(x - e, y, z), b = field(x, y + e, z) - field(x, y - e, z), c = field(x, y, z + e) - field(x, y, z - e), l = Math.hypot(a, b, c) || 1; n[i] = a / l; n[i + 1] = b / l; n[i + 2] = c / l; }
  return { p: new Float32Array(p), n, ix: new Uint32Array(ix) };
}
