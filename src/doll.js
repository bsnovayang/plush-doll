// 娃娃的版型：每一片布一個距離場。px() 是參考圖的像素 → 公分
import { clamp, smooth, smin, smax, ell, chain, poly, chaikin, noise, nets } from './geo.js';
const S = 0.064, X = (x) => (x - 118) * S, Y = (y) => (348 - y) * S, px = (L) => L.map(([x, y]) => [X(x), Y(y)]);
export const COL = { skin: '#fae0d2', black: '#474450', pink: '#ea97cd', hot: '#ea3877', magenta: '#ea2a8e', navy: '#46445e', purple: '#6d5cb4', white: '#f1ece8', yellow: '#e9b552', blue: '#5f78dc', lash: '#3b2624' };
const h1 = ell([0, 13.6, -0.1], [5.0, 5.0, 4.6]), h2 = ell([0, 11.5, 0.5], [4.6, 3.55, 4.15]);
export const head = (x, y, z) => smin(h1(x, y, z), h2(x, y, z), 2.2);
/** 從正面找頭部外 off 公分處的 z */
export const onHead = (x, y, off) => { let z = 9; for (let i = 0; i < 60; i++) { const d = head(x, y, z) - off; if (d < 0.004) break; z -= d * 0.8; if (z < -3) break; } return z; };
const lump = (f, a, s = 0.55, o = 0) => (x, y, z) => { const d = f(x, y, z); return d > 1.2 || d < -1.2 ? d : d + a * noise(x * s + o, y * s, z * s); };
/** Catmull-Rom：折線 → 平滑曲線（每段 n 份） */
const curve = (P, n = 4) => P.flatMap((p, i) => { if (i === P.length - 1) return [p]; const a = P[Math.max(0, i - 1)], b = P[i + 1], c = P[Math.min(P.length - 1, i + 2)]; return Array.from({ length: n }, (_, k) => { const t = k / n; return p.map((v, q) => 0.5 * (2 * v + (b[q] - a[q]) * t + (2 * a[q] - 5 * v + 4 * b[q] - c[q]) * t * t + (3 * v - a[q] - 3 * b[q] + c[q]) * t ** 3)); }); });
/** 布料種類：len 毛長(cm)、dens 每公分纖維數、layers 層數、weave 織紋、gloss 光澤 */
export const FAB = {
  minky: { len: 0.13, dens: 27, layers: 22, weave: 0, sheen: 1 }, hair: { len: 0.11, dens: 28, layers: 18, weave: 0, sheen: 1.15 },
  neck: { len: 0.07, dens: 28, layers: 14, weave: 0, sheen: 1 }, boa: { len: 0.22, dens: 17, layers: 26, weave: 0, sheen: 1.1 }, twill: { len: 0.045, dens: 26, layers: 8, weave: 1, sheen: 0.7 }, button: { len: 0.004, dens: 20, layers: 2, weave: 0, sheen: 0.5 }, felt: { len: 0.06, dens: 24, layers: 9, weave: 0, sheen: 0.8 }, knit: { len: 0.04, dens: 26, layers: 7, weave: 2, sheen: 0.6 },
};
export function parts() {
  const L = [], add = (name, color, fab, f, lo, hi, h, o = {}) => L.push({ name, color: COL[color] ?? color, fab: FAB[fab], f, lo, hi, h, ...o });
  const side = (m, a, b) => (m < 0 ? [-b, -a] : [a, b]);
  add('head', 'skin', 'minky', lump(head, 0.04), [-5.6, 7, -5.4], [5.6, 19.3, 5.4], 0.18, { decal: 'face' });
  // 後髮：左黑右粉，中線就是車縫線
  const capH = (x, y, z) => smin(smax(head(x, y, z) - 0.56, Math.min(z - 0.9, 17.2 - y), 0.35), ell([0, 10.4, -2.7], [4.7, 4.4, 1.9])(x, y, z), 0.8), mid = (x, y, z) => [x + 0.05, y + z];
  add('backL', 'black', 'hair', lump((x, y, z) => smax(capH(x, y, z), x + 0.06, 0.16), 0.05), [-6.2, 5.4, -5.9], [0.4, 20, 5.8], 0.2, { seam: mid, seamType: 1 });
  add('backR', 'pink', 'hair', lump((x, y, z) => smax(capH(x, y, z), -0.06 - x, 0.16), 0.05), [-0.5, 5.4, -5.9], [6.2, 20, 5.8], 0.2, { seam: mid, seamType: 1 });
  // 瀏海：平面裁片貼在頭上，邊緣有車縫
  const flat = (name, c, P, off, h = 0.105, th = 0.24) => {
    const Q = chaikin(px(P), 1), g = poly(Q), xs = Q.map((p) => p[0]), ys = Q.map((p) => p[1]);
    add(name, c, 'hair', (x, y, z) => { const q = head(x, y, z) - off; if (q > 1.5) return q - 0.3; if (z < -1) return 0.3 - z; const e = g(x, y); return smax(smax(Math.abs(q) - th + 0.1 * smooth(-0.45, 0, e), e * 0.9, 0.13), 0.1 - z, 0.2); },
      [Math.min(...xs) - 0.4, Math.min(...ys) - 0.4, -0.5], [Math.max(...xs) + 0.4, Math.max(...ys) + 0.4, 6.4], h, { seam: (x, y) => [g(x, y) + 0.12, x * 0.7 + y], seamType: 1 });
  };
  flat('streakL', 'pink', [[95, 68], [98, 84], [98, 100], [102, 122], [108, 140], [113, 166], [106, 160], [98, 148], [90, 133], [85, 115], [81, 100], [87, 82]], 0.6);
  flat('bangL', 'black', [[118, 45], [116, 78], [119, 108], [122, 132], [127, 146], [112, 146], [107, 139], [113, 168], [102, 139], [96, 120], [92, 98], [92, 84], [95, 67], [86, 84], [80, 102], [72, 108], [65, 120], [59, 135], [57, 155], [55, 178], [50, 162], [47, 154], [44, 170], [38, 158], [33, 130], [35, 100], [50, 75], [72, 53], [95, 45]], 0.74);
  flat('bangR', 'pink', [[117, 45], [140, 47], [160, 56], [182, 76], [198, 103], [201, 132], [199, 180], [190, 184], [181, 182], [177, 170], [173, 152], [170, 134], [167, 153], [147, 149], [143, 124], [139, 148], [127, 146], [122, 132], [119, 108], [116, 78]], 0.8);
  flat('sideR', 'black', [[174, 110], [179, 109], [183, 114], [187, 130], [188, 186], [180, 186], [180, 132], [176, 118]], 1.16, 0.11, 0.16);
  // 垂下的髮束
  const lock = (n, c, P0, k = 1.7) => { const P = curve(P0), q = (i, s) => Math[s < 0 ? 'min' : 'max'](...P.map((p) => p[i] + s * (p[3] + 0.35))); add(n, c, 'hair', chain(P, k, 0.05), [q(0, -1), q(1, -1), q(2, -1)], [q(0, 1), q(1, 1), q(2, 1)], n === 'ahoge' ? 0.08 : 0.14); };
  lock('lockL', 'pink', [[-5.0, 11.8, 1.5, 0.7], [-4.85, 9.8, 2.1, 0.88], [-4.15, 8.1, 2.5, 0.76], [-3.75, 7.5, 2.6, 0.45]]); lock('lockR', 'pink', [[5.0, 11.8, 1.5, 0.7], [4.75, 9.8, 2.1, 0.88], [4.0, 8.1, 2.5, 0.76], [3.6, 7.5, 2.6, 0.45]]);
  lock('lockL2', 'black', [[-5.2, 12.8, -0.4, 0.9], [-5.95, 10, -0.5, 0.95], [-6.6, 7.9, -0.3, 0.75], [-6.85, 6.2, -0.1, 0.3]]); lock('lockL3', 'pink', [[-4.9, 11.2, -1.8, 0.9], [-5.6, 8.6, -1.8, 0.85], [-5.6, 6.9, -1.6, 0.55]]);
  lock('lockR2', 'pink', [[5.2, 12.8, -0.8, 0.9], [5.9, 9.8, -0.9, 1.0], [6.0, 7.4, -0.8, 0.85], [6.0, 6.7, -0.7, 0.6]]); lock('lockR3', 'black', [[5.4, 12, -2, 0.7], [6.7, 9, -1.8, 0.55], [7.2, 6.6, -1.4, 0.18]]); lock('lockR4', 'black', [[5.2, 11.4, 0.5, 0.6], [5.4, 9, 0.5, 0.55], [5.3, 7.1, 0.6, 0.36]]);
  lock('ahoge', 'pink', [[0.45, 18.8, 0.6, 0.3], [0.62, 20.0, 0.6, 0.34], [0.35, 20.8, 0.6, 0.25], [-0.35, 21.3, 0.6, 0.05]], 1.2);
  for (const m of [-1, 1]) {
    // 耳朵：黑底、粉紅滾邊、黑色月牙
    const e0 = ell([m * 4.35, 17.3, -0.05], [1.85, 1.95, 0.85]), e1 = ell([m * 4.35, 17.3, 0.52], [1.62, 1.72, 0.42]), e2 = ell([m * 4.38, 17.28, 0.74], [1.44, 1.54, 0.34]), e3 = ell([m * 3.95, 17.0, 0.74], [1.36, 1.46, 2]), [x0, x1] = side(m, 2, 6.7);
    add('ear' + m, 'black', 'hair', e0, [x0, 15, -1.3], [x1, 19.7, 1.2], 0.16); add('earIn' + m, 'hot', 'minky', e1, [x0, 15.2, -0.1], [x1, 19.4, 1.4], 0.12); add('earMid' + m, 'black', 'hair', (x, y, z) => smax(e2(x, y, z), -e3(x, y, z), 0.12), [x0, 15.4, 0.1], [x1, 19.2, 1.5], 0.1);
    // 手臂是一整隻布手，下緣有一道縫線；外面套短袖
    const arm = chain([[m * 2.6, 7.3, -0.2, 0.85], [m * 5.0, 6.0, 0.4, 1.15], [m * 6.25, 4.75, 0.9, 1.22]]), D = [m * 0.76, -0.6, 0.25], al = (x, y, z) => (x - m * 4.75) * D[0] + (y - 6.1) * D[1] + (z - 0.3) * D[2], [a0, a1] = side(m, 0.6, 7.9);
    add('arm' + m, 'skin', 'minky', lump(arm, 0.04), [a0, 3.2, -1.8], [a1, 8.8, 2.6], 0.16, { seam: (x, y, z) => [(z - 0.35 - 0.14 * (m * x - 3)) + (al(x, y, z) < -0.6 ? 9 : 0), x + y], seamType: 1 });
    const sl = chain([[m * 2.3, 7.35, -0.3, 1.25], [m * 4.9, 5.95, 0.35, 1.62], [m * 5.9, 5.2, 0.65, 1.72]]), ring = (x, y, z) => Math.atan2(z - 0.35, (y - 6) * 0.8 + (x - m * 4.9) * m * 0.55);
    const sleeve = (x, y, z) => { const t = al(x, y, z), w = ring(x, y, z); return smax(sl(x, y, z) + 0.07 * Math.sin(w * 5 + 1.3) * smooth(-1.5, 0.4, t) + 0.06 * Math.sin(t * 5.5) * smooth(0.4, -1.4, t), t - 0.42, 0.2); };
    add('sleeve' + m, 'hot', 'twill', lump((x, y, z) => smax(sleeve(x, y, z), -smax(sl(x, y, z) + 0.3, 0.15 - al(x, y, z), 0.1), 0.08), 0.06, 0.9), [a0, 3, -2.4], [a1, 9.3, 3], 0.15, { seam: (x, y, z) => [al(x, y, z) - 0.08, ring(x, y, z) * 1.6], seamType: 2, thread: '#f9c6d8' });
    add('band' + m, 'navy', 'knit', (x, y, z) => smax(Math.abs(sleeve(x, y, z)) - 0.13, Math.abs(al(x, y, z) + 0.6) - 0.2, 0.06), [a0, 3, -2.2], [a1, 9.2, 2.8], 0.085);
    // 腿與鞋：鞋底朝觀眾，外緣車縫，中間繡線
    const cx = m * 3.05, cy = 2.33, [b0, b1] = side(m, -0.4, 5.6), c = Math.cos(0.12 * m), s = Math.sin(0.12 * m), rr = (x, y) => { const u = (x - cx) * c - (y - cy) * s, v = (x - cx) * s + (y - cy) * c; return Math.hypot(u / 1.98, v / 2.33); };
    add('leg' + m, 'skin', 'minky', lump(chain([[m * 1.5, 1.95, 0.2, 1.6], [m * 2.85, 2.2, 4, 1.6]]), 0.04), [b0, 0.1, -1.7], [b1, 4.2, 4.6], 0.2);
    add('shoe' + m, 'hot', 'minky', lump((x, y, z) => { const r = rr(x, y), zz = z - 0.08 * (y - cy); return smax(smax((r - 1) * 2.1, zz - 6.4 + 0.4 * r * r, 1.1), 3.1 - zz, 1.5); }, 0.035), [b0, -0.3, 2.6], [b1, 5.1, 7], 0.17, { decal: 'sole', seam: (x, y, z) => [(rr(x, y) - 0.97) * 2.1 + (z < 4.9 ? 9 : 0), Math.atan2(y - cy, x - cx) * 2.1], seamType: 1 });
  }
  // 身體、素面黑上衣、短裙、紗裙
  const torso = (x, y, z) => smax(ell([0, 4.9, -0.4], [2.75, 4.4, 2.35])(x, y, z), 0.12 - y, 0.5);
  add('torso', 'skin', 'neck', torso, [-3.2, 0, -3.1], [3.2, 9.6, 2.4], 0.2);
  const neck = (x) => 6.95 - 0.12 * Math.cos(x * 1.6);
  add('top', 'black', 'knit', (x, y, z) => Math.min(smax(smax(torso(x, y, z) - 0.17, y - neck(x), 0.12), 2.4 - y, 0.2), smax(torso(x, y, z) - 0.13, Math.max(Math.abs(Math.abs(x) - 1.5) - 0.13, 6.5 - y), 0.05)), [-3.4, 2, -3.2], [3.4, 9.7, 2.6], 0.12, { seam: (x, y) => [Math.abs(x) < 1.35 ? y - neck(x) + 0.2 : 9, x], seamType: 2, thread: '#4a4850' });
  add('skirt', 'navy', 'twill', (x, y, z) => { const a = Math.atan2(z, x), w = smooth(3.6, 1, y); return smax(ell([0, 1.7, 0], [3.5, 2.5, 2.95])(x, y, z) + 0.1 * w * Math.sin(a * 11), 0.08 - y, 0.35); }, [-4, -0.1, -3.4], [4, 4.6, 3.4], 0.17);
  add('tulle', '#f6cdd9', 'knit', (x, y, z) => { const a = Math.atan2(z + 0.4, x), r = Math.hypot(x / 5.0, (z + 0.4) / 3.5); return smax(Math.abs(y - 4.25 + r * r * 1.9 + 0.2 * r * Math.sin(a * 17) + 0.1 * r * Math.sin(a * 7)) * 0.75 - 0.13, Math.max((r - 1) * 3.4, z - 0.7), 0.08); }, [-5.5, 1.6, -4.4], [5.5, 4.9, 3.5], 0.115);
  const open = (y) => 0.72 + 0.44 * Math.max(0, y - 5.2) + 0.1 * Math.max(0, 5.2 - y), hem = (x) => 4.0 + 0.1 * Math.sin(x * 2.4), jk = (x, y, z) => { const o = 0.44 + 0.3 * smooth(6, 4, y) + 0.07 * Math.sin(Math.atan2(z, x) * 9) * smooth(6.5, 4.2, y), t = torso(x, y, z); return smax(smax(smax(t - o, Math.min(z - 0.1, open(y) - Math.abs(x)), 0.22), hem(x) - y, 0.2), -smax(t - o + 0.32, y - 4.6, 0.1), 0.08); };
  add('jacket', 'hot', 'twill', lump(jk, 0.07, 0.8), [-4.2, 3.4, -4], [4.2, 9.6, 3.4], 0.12, { seam: (x, y, z) => { const a = z > 0 ? Math.abs(x) - open(y) - 0.38 : 9, b = y - hem(x) - 0.3; return a < b ? [a, b] : [b, (Math.atan2(Math.abs(x), z) - 0.52) * 2.9]; }, seamType: 2, thread: '#f9c6d8' });
  // 紫色格紋內襯翻領＋暗扣
  add('lining', 'purple', 'twill', (x, y, z) => { const e = Math.abs(x) - open(y) + 0.1; return smax(smax(Math.abs(torso(x, y, z) - 0.42 - 0.12 * smooth(6, 8, y)) - 0.13, Math.abs(e) - 0.42, 0.1), Math.max(5.45 - y, y - 8.6, 0.3 - z), 0.1); }, [-3.2, 5, 0], [3.2, 9, 3], 0.1, { weave: 3 });
  add('collar', 'purple', 'twill', (x, y, z) => chain([[1.95, 7.3, 1.75, 0.34], [2.2, 8.0, 0.7, 0.5], [1.6, 8.5, -1.0, 0.55], [0, 8.6, -1.8, 0.55]], 1)(Math.abs(x), y, z), [-3, 6.6, -2.7], [3, 9.4, 2.5], 0.14, { weave: 3 });
  const snap = [4.75, 5.4].flatMap((y) => { const x = open(y) + 0.2; let z = 5; for (let i = 0; i < 60; i++) z -= jk(x, y, z) * 0.7; return [[x, y, z]]; }), dot = snap.map(([x, y, z]) => ell([x, y, z + 0.06], [0.12, 0.12, 0.09]));
  add('snaps', 'navy', 'button', (x, y, z) => Math.min(...dot.map((f) => f(Math.abs(x), y, z))), [-1.4, 4.3, 1], [1.4, 5.8, 3.6], 0.05);
  // 髮夾（不織布）與耳麥
  const pin = (n, c, P, r, off) => { const D = px(P).flatMap((p, i, A) => (i ? [1, 2, 3, 4].map((t) => [A[i - 1][0] + (p[0] - A[i - 1][0]) * t / 4, A[i - 1][1] + (p[1] - A[i - 1][1]) * t / 4]) : [p])), Q = D.map(([x, y]) => [x, y, onHead(x, y, off), r]), k = (i, s) => Math[s < 0 ? 'min' : 'max'](...Q.map((p) => p[i])) + s * 0.6; add(n, c, 'felt', chain(Q, 1, 0.03), [k(0, -1), k(1, -1), k(2, -1)], [k(0, 1), k(1, 1), k(2, 1)], 0.08); };
  pin('clip', 'magenta', [[88, 110], [101, 102], [98, 110], [113, 102], [110, 110], [125, 102]], 0.21, 1.12); pin('clip2', 'magenta', [[89, 123], [100, 123.5], [112, 124], [124, 124]], 0.22, 1.1);
  pin('pinB', 'blue', [[182, 104], [179, 118], [175, 131]], 0.2, 1.24); pin('pinA', 'yellow', [[170, 106], [180, 117], [189, 128]], 0.2, 1.46); pin('streak2', 'pink', [[52, 100], [46, 113], [42, 130], [41, 157]], 0.1, 1.06);
  const bp = curve(px([[191, 186], [184, 196], [174, 201], [163, 204]]), 4); add('boom', 'black', 'felt', chain(bp.map(([x, y]) => [x, y, onHead(Math.min(x, 4.5), y, 0.34 - 0.9 * smooth(3.9, 4.4, x)), 0.12]), 1, 0.03), [2.2, 8.4, 0.5], [5.4, 11, 5.4], 0.07);
  const mic = [X(160), Y(205)], mz = onHead(...mic, 0.42); add('mic', 'hot', 'felt', ell([...mic, mz], [0.48, 0.3, 0.3]), [mic[0] - 0.7, mic[1] - 0.6, mz - 0.6], [mic[0] + 0.7, mic[1] + 0.6, mz + 0.6], 0.07); add('micIn', 'black', 'felt', ell([mic[0] + 0.02, mic[1], mz + 0.25], [0.32, 0.16, 0.16]), [mic[0] - 0.6, mic[1] - 0.5, mz - 0.2], [mic[0] + 0.6, mic[1] + 0.5, mz + 0.6], 0.05);
  add('tag', 'white', 'knit', (x, y, z) => smax(smax(Math.abs(x - 3.7) - 0.75, Math.abs(y - 1.2) - 0.5, 0.05), Math.abs(z + 1.3 - 0.1 * Math.sin(x * 2.4)) - 0.06, 0.05), [2.6, 0.4, -1.8], [4.7, 2, -0.8], 0.07);
  return L;
}
/** 建出所有網格；同時回傳全身的粗略距離場（烘焙遮蔽、棉花格子用） */
export function build() {
  const list = parts(), G = { o: [-9, -1.5, -7.5], h: 0.5, n: [37, 49, 32] }, U = new Float32Array(G.n[0] * G.n[1] * G.n[2]).fill(50);
  const box = (q, x, y, z) => Math.hypot(Math.max(q.lo[0] - x, 0, x - q.hi[0]), Math.max(q.lo[1] - y, 0, y - q.hi[1]), Math.max(q.lo[2] - z, 0, z - q.hi[2]));
  for (let k = 0, c = 0; k < G.n[2]; k++) for (let j = 0; j < G.n[1]; j++) for (let i = 0; i < G.n[0]; i++, c++) { const x = G.o[0] + i * G.h, y = G.o[1] + j * G.h, z = G.o[2] + k * G.h; let m = 50; for (const q of list) { const b = box(q, x, y, z); if (b < m && b < 5) m = Math.min(m, b > 1.5 ? b : q.f(x, y, z)); } U[c] = m; }
  const dist = (x, y, z) => { const a = clamp((x - G.o[0]) / G.h, 0, G.n[0] - 1.001), b = clamp((y - G.o[1]) / G.h, 0, G.n[1] - 1.001), c = clamp((z - G.o[2]) / G.h, 0, G.n[2] - 1.001), i = a | 0, j = b | 0, k = c | 0, u = a - i, v = b - j, w = c - k; let s = 0; for (let q = 0; q < 8; q++) s += U[i + (q & 1) + G.n[0] * (j + (q >> 1 & 1) + G.n[1] * (k + (q >> 2)))] * (q & 1 ? u : 1 - u) * (q >> 1 & 1 ? v : 1 - v) * (q >> 2 ? w : 1 - w); return s; };
  for (const q of list) {
    const m = q.mesh = nets(q.f, q.lo, q.hi, q.h), n = m.p.length / 3; m.ao = new Float32Array(n); m.seam = new Float32Array(n * 2).fill(9);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = m.p.subarray(i * 3, i * 3 + 3), [a, b, c] = m.n.subarray(i * 3, i * 3 + 3); let o = 0, w = 0; for (const [t, k] of [[0.45, 0.8], [0.9, 1], [1.7, 0.8], [3, 0.55]]) { const d = Math.min(dist(x + a * t, y + b * t, z + c * t), y + b * t + 0.25); o += clamp((t - d) / t, 0, 1.25) * k; w += k; } m.ao[i] = clamp(1.12 - 1.05 * o / w, 0.06, 1);
      if (q.seam) { const s = q.seam(x, y, z); m.seam[i * 2] = s[0]; m.seam[i * 2 + 1] = s[1]; }
    }
  }
  return { list, dist };
}
