// 預先算好娃娃的網格（改過 geo.js 或 doll.js 才需要重跑）：node src/bake.mjs → src/doll.bin
import { writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
import { build } from './doll.js'; import { MeshoptSimplifier as M } from '../vendor/meshopt_simplifier.js';
await M.ready; const T0 = performance.now(), say = (s) => console.log(s, Math.round(performance.now() - T0), 'ms'); const { list, dist } = build(); say('造型');
// 細格子：用來判斷哪些表面從任何角度都看不到
const h = 0.13, o = [-9, -0.6, -7.6], n = [139, 172, 118], V = new Uint8Array(n[0] * n[1] * n[2]);
for (const q of list) { const a = [0, 1, 2].map((c) => Math.max(0, Math.floor((q.lo[c] - o[c]) / h))), b = [0, 1, 2].map((c) => Math.min(n[c] - 1, Math.ceil((q.hi[c] - o[c]) / h))); for (let k = a[2]; k <= b[2]; k++) for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) { const c = i + n[0] * (j + n[1] * k); if (!V[c] && q.f(o[0] + i * h, o[1] + j * h, o[2] + k * h) < -0.02) V[c] = 1; } } say('格子');
const solid = (x, y, z) => { const i = Math.round((x - o[0]) / h), j = Math.round((y - o[1]) / h), k = Math.round((z - o[2]) / h); return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? 2 : V[i + n[0] * (j + n[1] * k)]; };
const DIR = Array.from({ length: 160 }, (_, i) => { const y = 1 - (2 * i + 1) / 160, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [r * Math.cos(a), y, r * Math.sin(a)]; });
function visible(p, m) { for (const lift of [0.12, 0.24]) { const x = p[0] + m[0] * lift, y = p[1] + m[1] * lift, z = p[2] + m[2] * lift; if (solid(x, y, z) === 1) continue; for (const d of DIR) { if (d[0] * m[0] + d[1] * m[1] + d[2] * m[2] < -0.1) continue; for (let t = 0.1; ; t += 0.11) { const s = solid(x + d[0] * t, y + d[1] * t, z + d[2] * t); if (s === 2) return true; if (s) break; } } } return false; }
// 棉花物理要用的格子與表面取樣點
function survey() { const o = [-8.6, -1.0, -6.6], n = [13, 16, 11], h = 1.55, at = (i, j, k) => i + n[0] * (j + n[1] * k), C = new Set(), got = new Set(), skin = [];
  for (const { mesh: { p } } of list) for (let i = 0; i < p.length; i += 9) { const g = [0, 1, 2].map((c) => Math.floor((p[i + c] - o[c]) / h)); if (g.every((v, c) => v >= 0 && v <= n[c] - 2)) C.add(at(...g)); }
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) if (dist(o[0] + (i + 0.5) * h, o[1] + (j + 0.5) * h, o[2] + (k + 0.5) * h) < 0) C.add(at(i, j, k));
  for (const { mesh: { p } } of list) for (let i = 0; i < p.length; i += 3) { const P = [...p.subarray(i, i + 3)], key = P.map((v) => Math.round(v / 1.35)).join(); if (!got.has(key)) { got.add(key); skin.push(...P.map((v) => Math.round(v * 1000))); } }
  return { o, n, h, cells: [...C], skin }; }
const chunks = [], head = [], planes = (A, W) => { // 差分＋拆位元組，壓得比較小
  const D = new Uint8Array(A.length * 4); let last = new Int32Array(W); for (let i = 0; i < A.length; i++) { const c = i % W, r = Math.floor(i / W), v = A[i] - last[c], z = (v << 1) ^ (v >> 31); last[c] = A[i]; const at = c * (A.length / W) + r; for (let b = 0; b < 4; b++) D[at + b * A.length] = z >>> (8 * b); } let top = 4; while (top > 1 && D.subarray((top - 1) * A.length, top * A.length).every((v) => !v)) top--; chunks.push(D.subarray(0, top * A.length)); return [A.length, W, top]; };
let v0 = 0, v1 = 0, t0 = 0, t1 = 0, t2 = 0;
for (const q of list) {
  const { p, n: N, ix, ao, seam, mark } = q.mesh, c = p.length / 3; v0 += c; t0 += ix.length / 3;
  // 1. 先簡化（誤差 < 0.006 cm，顧及法線、挑染邊界、車縫線）
  const at = new Float32Array(c * 5); for (let i = 0; i < c; i++) { at.set(N.subarray(i * 3, i * 3 + 3), i * 5); at[i * 5 + 3] = Math.max(-0.4, Math.min(0.4, mark[i])); at[i * 5 + 4] = Math.max(-0.4, Math.min(0.4, seam[i * 2])); }
  const sc = M.getScale(p, 3); let b = M.simplifyWithAttributes(ix, p, 3, at, 5, [0.06, 0.06, 0.06, 0.6, 0.6], null, Math.floor(ix.length * 0.25 / 3) * 3, 0.006 / sc, [])[0];
  // 2. 剔除任何角度都看不到的面（向外多留兩圈）
  let see = new Uint8Array(c); for (const i of new Set(b)) see[i] = visible(p.subarray(i * 3, i * 3 + 3), N.subarray(i * 3, i * 3 + 3)) ? 1 : 0; for (let r = 0; r < 2; r++) { const s2 = see.slice(); for (let i = 0; i < b.length; i += 3) if (see[b[i]] || see[b[i + 1]] || see[b[i + 2]]) s2[b[i]] = s2[b[i + 1]] = s2[b[i + 2]] = 1; see = s2; } b = b.filter((_, i) => { const k = i - i % 3; return see[b[k]] || see[b[k + 1]] || see[b[k + 2]]; }); if (!b.length) { console.log('完全看不到，移除', q.name); continue; }
  // 3. 重新編號
  const map = new Int32Array(c).fill(-1), keep = []; for (const i of b) if (map[i] < 0) { map[i] = keep.length; keep.push(i); } const nb = Uint32Array.from(b, (i) => map[i]), K = keep.length;
  const P = new Float32Array(K * 3), A = new Float32Array(K * 5); keep.forEach((i, j) => { P.set(p.subarray(i * 3, i * 3 + 3), j * 3); A.set(at.subarray(i * 5, i * 5 + 5), j * 5); });
  // 4. 毛層用的更精簡索引（共用頂點）
  const low = M.simplifyWithAttributes(nb, P, 3, A, 5, [0.03, 0.03, 0.03, 0.4, 0.3], null, Math.floor(nb.length * 0.45 / 3) * 3, 0.014 / M.getScale(P, 3), ['LockBorder'])[0]; v1 += K; t1 += nb.length / 3; t2 += low.length / 3 * q.fab.layers;
  const I = (F, w) => Int32Array.from({ length: K * w }, (_, i) => F(keep[Math.floor(i / w)], i % w)), oct = (i, a) => { let [x, y, z] = N.subarray(i * 3, i * 3 + 3); const s = Math.abs(x) + Math.abs(y) + Math.abs(z); x /= s; y /= s; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; return Math.round((a ? y : x) * 8191); };
  const { name, color, color2, thread, fab, decal, seamType, weave } = q; head.push({ name, color, color2, thread, fab, decal, seamType, weave, d: [planes(I((i, a) => Math.round(p[i * 3 + a] * 1800), 3), 3), planes(I(oct, 2), 2), planes(I((i) => Math.round(ao[i] * 255), 1), 1), q.seam ? planes(I((i, a) => Math.round(Math.max(-32, Math.min(32, seam[i * 2 + a])) * 1000), 2), 2) : null, q.mark ? planes(I((i) => Math.round(mark[i] * 4000), 1), 1) : null, planes(Int32Array.from(nb), 3), planes(Int32Array.from(low), 3)] });
}
const J = Buffer.from(JSON.stringify({ parts: head, body: survey() })), L = Buffer.alloc(4); L.writeUInt32LE(J.length); const raw = Buffer.concat([L, J, ...chunks]), gz = gzipSync(raw, { level: 9 }); writeFileSync(new URL('./doll.bin', import.meta.url), gz);
say('完成'); console.log(`頂點 ${v0} → ${v1}　布底面 ${t0} → ${t1}　毛層面總數 ${Math.round(t2)}　檔案 ${(gz.length / 1e6).toFixed(2)} MB`);
