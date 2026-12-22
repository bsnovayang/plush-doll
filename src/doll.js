// 娃娃的版型：每一片布一個距離場。px() 是參考圖的像素 → 公分
import { clamp, smooth, smin, smax, ell, chain, poly, chaikin, noise, nets } from './geo.js';
const S = 0.064, X = (x) => (x - 118) * S, Y = (y) => (348 - y) * S, px = (L) => L.map(([x, y]) => [X(x), Y(y)]);
export const COL = { skin: '#fae0d2', black: '#403e45', pink: '#e59ac8', hot: '#ea3877', magenta: '#ea2a8e', navy: '#46445e', purple: '#6d5cb4', white: '#f1ece8', grey: '#4b4d57', cup: '#8f2f86', lav: '#b9b2ea', yellow: '#e9b552', blue: '#5f78dc', red: '#d8263f', lash: '#3b2624' };
const h1 = ell([0, 13.6, -0.1], [5.0, 5.0, 4.6]), h2 = ell([0, 11.5, 0.5], [4.6, 3.55, 4.15]);
export const head = (x, y, z) => smin(h1(x, y, z), h2(x, y, z), 2.2);
/** 從正面找頭部外 off 公分處的 z */
export const onHead = (x, y, off) => { let z = 9; for (let i = 0; i < 60; i++) { const d = head(x, y, z) - off; if (d < 0.004) break; z -= d * 0.8; if (z < -3) break; } return z; };
const lump = (f, a, s = 0.55, o = 0) => (x, y, z) => { const d = f(x, y, z); return d > 1.2 || d < -1.2 ? d : d + a * noise(x * s + o, y * s, z * s); };
/** Catmull-Rom：折線 → 平滑曲線（每段 n 份） */
const curve = (P, n = 4) => P.flatMap((p, i) => { if (i === P.length - 1) return [p]; const a = P[Math.max(0, i - 1)], b = P[i + 1], c = P[Math.min(P.length - 1, i + 2)]; return Array.from({ length: n }, (_, k) => { const t = k / n; return p.map((v, q) => 0.5 * (2 * v + (b[q] - a[q]) * t + (2 * a[q] - 5 * v + 4 * b[q] - c[q]) * t * t + (3 * v - a[q] - 3 * b[q] + c[q]) * t ** 3)); }); });
/** 封閉外形：一般點走平滑曲線，第三個值是 1 的點保留尖角 */
const shape = (P, n = 6) => P.flatMap((p, i) => { const N = P.length, b = P[(i + 1) % N], tan = (k) => { const q = P[(k + N) % N], u = P[(k - 1 + N) % N], v = P[(k + 1) % N]; return q[2] ? null : [(v[0] - u[0]) / 2, (v[1] - u[1]) / 2]; }, c = [b[0] - p[0], b[1] - p[1]], L = Math.hypot(...c) || 1, lim = (t) => { if (!t) return c; const l = Math.hypot(...t) || 1, s = Math.min(1, L / l); return [t[0] * s, t[1] * s]; }, m0 = lim(tan(i)), m1 = lim(tan(i + 1)); return Array.from({ length: n }, (_, k) => { const t = k / n, t2 = t * t, t3 = t2 * t; return [0, 1].map((q) => (2 * t3 - 3 * t2 + 1) * p[q] + (t3 - 2 * t2 + t) * m0[q] + (-2 * t3 + 3 * t2) * b[q] + (t3 - t2) * m1[q]); }); });
/** 布料種類：len 毛長(cm)、dens 每公分纖維數、layers 層數、weave 織紋、gloss 光澤 */
export const FAB = {
  minky: { len: 0.13, dens: 27, layers: 22, weave: 0, sheen: 1 }, hair: { len: 0.11, dens: 28, layers: 18, weave: 0, sheen: 1.15 },
  neck: { len: 0.07, dens: 28, layers: 14, weave: 0, sheen: 1 }, boa: { len: 0.22, dens: 17, layers: 26, weave: 0, sheen: 1.1 }, twill: { len: 0.045, dens: 26, layers: 8, weave: 1, sheen: 0.7 }, button: { len: 0.004, dens: 20, layers: 2, weave: 0, sheen: 0.5 }, felt: { len: 0.06, dens: 24, layers: 9, weave: 0, sheen: 0.8 }, knit: { len: 0.04, dens: 26, layers: 7, weave: 2, sheen: 0.6 },
};
export function parts() {
  const L = [], add = (name, color, fab, f, lo, hi, h, o = {}) => L.push({ name, color: COL[color] ?? color, fab: FAB[fab], f, lo, hi, h, ...o, color2: COL[o.color2] });
  const side = (m, a, b) => (m < 0 ? [-b, -a] : [a, b]);
  add('head', 'skin', 'minky', lump(head, 0.04), [-5.6, 7, -5.4], [5.6, 19.3, 5.4], 0.18, { decal: 'face' });
  // 頭髮照實物側面照：薄布裁片。瀏海從臉前包到耳朵的縫線（z≈0），後面接一整片會散開的後髮
  // w＝沿著頭繞的弧長：後中心 0、耳朵縫線 7.7、臉前方更大
  const W = (x, z) => Math.atan2(Math.abs(x), -(z + 0.1)) * 4.9;
  const hang = (x, y, z) => { const t = Math.max(0, 12.2 - y), fl = 0.05 * t + 0.2 * Math.max(0, 8.8 - y) ** 1.2, a = 4.8 + fl, b = 4.4 + fl; return smin(head(x, y, z), smax((Math.hypot(x / a, (z + 0.1) / b) - 1) * (a * b) / Math.hypot(b * x / a, a * (z + 0.1) / b) * Math.hypot(x / a, (z + 0.1) / b), y - 12.2, 0.6), 0.8); }, drape = chain([[2.3, 7.35, -0.3, 1.3], [4.9, 5.95, 0.35, 1.68], [5.6, 5.4, 0.55, 1.68]]), over = (x, y, z) => { const q = hang(x, y, z); return y > 9.5 ? q : smin(q, drape(Math.abs(x), y, z) - 0.02, 0.9); };
  const short = (P) => shape(P).map(([w, y]) => [w, y < 9 ? 9 - (9 - y) * 0.78 : y]), TH = 0.13, OFF = 0.42;
  for (const [m, c] of [[-1, 'black'], [1, 'pink']]) {
    // 貼頭的底布，髮縫裡不會露出頭皮
    add('cap' + m, c, 'hair', (x, y, z) => smax(smax(head(x, y, z) - 0.2, z - (y > 13.4 ? 0.7 : -0.25), 0.1), 8.6 - y, 0.2) + (m * x < -0.3 ? 0.3 : 0), m < 0 ? [-5.9, 8, -5.4] : [-0.6, 8, -5.4], m < 0 ? [0.6, 19.6, 1.4] : [5.9, 19.6, 1.4], 0.2);
    const back = m > 0
      ? short([[7.62, 30, 1], [7.62, 13.8, 1], [7.4, 12], [7.95, 10.4], [9.1, 9.2], [11.0, 8.6, 1], [9.7, 8.1], [8.05, 9.1, 1], [8.55, 7.6], [8.1, 5.7], [6.75, 4.2, 1], [5.95, 4.5, 1], [6.75, 5.7], [7.3, 6.9], [7.05, 8.2, 1], [6.75, 6.5], [5.75, 4.45, 1], [4.8, 4.3, 1], [5.3, 6.2, 1], [4.45, 4.35, 1], [3.2, 4.4, 1], [3.15, 7.7, 1], [2.75, 6], [2.5, 4.8, 1], [1.3, 4.55, 1], [1.05, 7.2, 1], [0.7, 4.9, 1], [-1, 4.8, 1], [-1, 30, 1]])
      : short([[7.62, 30, 1], [7.62, 13.8, 1], [7.4, 11.6], [7.95, 9.7], [9.2, 8.4], [11.2, 7.5, 1], [10.1, 7.1], [8.9, 7.4], [7.9, 8.3, 1], [8.9, 7.0], [9.65, 5.9], [9.5, 4.8, 1], [8.55, 4.9, 1], [8.55, 5.9], [8.05, 6.9, 1], [8.0, 5.5, 1], [7.2, 5.6, 1], [7.05, 7.5, 1], [7.1, 6.4], [6.8, 5.5, 1], [5.5, 5.35, 1], [5.6, 6.6], [5.2, 7.8, 1], [4.8, 6.8], [4.4, 5.1, 1], [2.5, 5.2, 1], [2.2, 7.4, 1], [2.1, 6.3], [1.7, 5.2, 1], [-1, 5.1, 1], [-1, 30, 1]]);
    const marks = (m > 0
      ? [[[7.4, 9.7, 1], [7.85, 8], [7.6, 6.2], [5.95, 4.2, 1], [6.8, 3.8, 1], [8.6, 5.6], [9.2, 7.6], [8.3, 9.3]]]
      : [[[4.5, 15, 1], [4.2, 13], [4.55, 11], [5.6, 8.9], [6.9, 7.7], [7.9, 5.2, 1], [9.1, 5.6, 1], [8.2, 7.4], [6.5, 9.2], [5.45, 11.3], [5.45, 13.9, 1], [4.85, 12.1, 1]], [[2.5, 13.2, 1], [2.55, 10.8], [3.7, 8.6], [3.5, 7], [2.2, 4.8, 1], [3.1, 4.8, 1], [4.5, 7.1], [4.45, 8.8], [3.1, 10.9]]]).map((P) => poly(short(P))), g = poly(back);
    add('hairB' + m, c, 'hair', (x, y, z) => { const w = W(x, z), q = over(x, y, z) - OFF - 0.13 * Math.sin(w * 2.1 + y * 0.5) * smooth(10, 6, y); if (Math.abs(q) > 1.2) return Math.abs(q) - 0.3; const near = Math.min(1, Math.hypot(x, z + 0.1) / 4.9); return smax(smax(Math.abs(q) - TH, g(w, y) * near, 0.06), m * -x + 0.03, 0.06); }, m < 0 ? [-8.4, 4.4, -7] : [-0.3, 4.2, -7], m < 0 ? [0.3, 20.2, 4.8] : [8.4, 20.2, 4.8], 0.105, { mark: (x, y, z) => Math.min(...marks.map((k) => k(W(x, z), y))), color2: m > 0 ? 'black' : 'pink' });
    // 臉頰旁、塞在後髮底下的粉色短束
    const lg = poly(shape([[8.4, 11.8, 1], [9.5, 11.6, 1], [9.8, 9.6], [10.9, 8.0, 1], [9.6, 7.2, 1], [8.7, 8.6], [8.4, 10]])); add('lock' + m, 'pink', 'hair', (x, y, z) => { const q = over(x, y, z) - 0.12; return q > 1.2 ? q - 0.3 : smax(Math.abs(q) - 0.12, lg(W(x, z), y), 0.06); }, m < 0 ? [-6.2, 6.8, -0.6] : [2, 6.8, -0.6], m < 0 ? [-2, 11.4, 5] : [6.2, 11.4, 5], 0.1);
    // 耳機罩：髮縫裡看得到
    const cr = (x, y, z) => Math.hypot(y - 11.5, z - 0.1); add('cup' + m, m < 0 ? 'cup' : 'navy', 'felt', (x, y, z) => smax(Math.abs(head(x, y, z) - 0.14) - 0.12, Math.max(cr(x, y, z) - 2, 2 - m * x), 0.08), m < 0 ? [-5.8, 9.2, -2.4] : [3, 9.2, -2.4], m < 0 ? [-3, 13.8, 2.6] : [5.8, 13.8, 2.6], 0.1, { mark: (x, y, z) => Math.abs(cr(x, y, z) - 1.6) - 0.1, color2: 'lav' });
  }
  // 瀏海：正面版型往兩側延伸包住太陽穴，後緣停在耳朵縫線，往下微微張開
  const fringe = (name, c, P, marks, color2) => {
    const g = poly(px(P)), mk = marks.map((k) => poly(px(shape(k)))); add(name, c, 'hair', (x, y, z) => { const q = head(x, y, z) - OFF; if (Math.abs(q) > 1.2) return Math.abs(q) - 0.3; return smax(smax(Math.abs(q) - TH, g(x, y), 0.06), 0.02 + 0.2 * Math.max(0, 13.9 - y) - z, 0.06); }, c === 'black' ? [-6, 9.4, -0.3] : [-0.8, 9.2, -0.3], c === 'black' ? [0.9, 20.2, 5.8] : [6, 20.2, 5.8], 0.1, { mark: (x, y) => Math.min(...mk.map((k) => k(x, y))), color2 });
  };
  fringe('bangL', 'black', [[118, 15], [116, 78], [119, 108], [122, 132], [127, 146], [111, 146], [107, 139], [113, 168], [99, 149], [90, 133], [85, 115], [81, 101], [72, 107], [65, 119], [59, 135], [57, 155], [55, 179], [50, 163], [47, 152], [46, 173], [-30, 173], [-30, 15]],
    [[[95, 67, 1], [91.5, 82], [91.5, 98], [95, 119], [102, 139], [115, 173, 1], [96, 160, 1], [80, 130, 1], [80, 103, 1], [86, 84]], [[53, 98, 1], [46, 112], [42, 131], [39.5, 180, 1], [44, 180, 1], [45.7, 131], [49, 113]]], 'pink');
  fringe('bangR', 'pink', [[117.5, 15], [270, 15], [270, 187], [181, 187], [178, 172], [175, 152], [171, 134], [168, 154], [147, 149], [143, 124], [139, 148], [127, 146], [122, 132], [119, 108], [116, 78]],
    [[[160, 86, 1], [172, 98], [181, 112], [186.5, 130], [187.5, 194, 1], [180, 194, 1], [179.5, 132], [173, 107]]], 'black');
  const lock = (n, c, P0, k = 1.7) => { const P = curve(P0), q = (i, s) => Math[s < 0 ? 'min' : 'max'](...P.map((p) => p[i] + s * (p[3] + 0.35))); add(n, c, 'hair', chain(P, k, 0.05), [q(0, -1), q(1, -1), q(2, -1)], [q(0, 1), q(1, 1), q(2, 1)], 0.08); };
  lock('ahoge', 'pink', [[0.45, 18.8, 0.6, 0.3], [0.62, 20.0, 0.6, 0.34], [0.35, 20.8, 0.6, 0.25], [-0.35, 21.3, 0.6, 0.05]], 1.6);
  for (const m of [-1, 1]) {
    // 耳朵：從縫線長出來的薄布片，往前傾；正面粉紅、黑色月牙
    const [x0, x1] = side(m, 2, 6.7), et = 0.42, eu = (y, z) => (y - 17.15) * Math.cos(et) + (z - 0.25) * Math.sin(et), en = (y, z) => (z - 0.25) * Math.cos(et) - (y - 17.15) * Math.sin(et), er = (x, y, z, k) => Math.hypot((x - m * 4.35) / 1.85, eu(y, z) / 2.05) - k, cp = (x, y, z) => en(y, z) - 0.22 * (er(x, y, z, 0) ** 2);
    add('ear' + m, 'black', 'hair', (x, y, z) => smax(Math.abs(cp(x, y, z)) - 0.13, er(x, y, z, 1) * 1.9, 0.08), [x0, 14.8, -1.4], [x1, 19.8, 2.4], 0.1);
    add('earIn' + m, 'hot', 'minky', (x, y, z) => smax(Math.abs(cp(x, y, z) - 0.2) - 0.1, er(x, y, z, 0.95) * 1.9, 0.06), [x0, 14.9, -1.2], [x1, 19.7, 2.6], 0.09, { mark: (x, y, z) => Math.max(er(x, y, z, 0.83) * 1.9, (1 - Math.hypot((x - m * 3.9) / 1.35, (eu(y, z) + 0.35) / 1.55)) * 1.4), color2: 'black' });
    // 手臂是一整隻布手，下緣有一道縫線；外面套短袖
    const arm = chain([[m * 2.6, 7.3, -0.2, 0.85], [m * 5.0, 6.0, 0.4, 1.15], [m * 6.25, 4.75, 0.9, 1.22]]), D = [m * 0.76, -0.6, 0.25], al = (x, y, z) => (x - m * 4.75) * D[0] + (y - 6.1) * D[1] + (z - 0.3) * D[2], [a0, a1] = side(m, 0.6, 7.9);
    add('arm' + m, 'skin', 'minky', lump(arm, 0.04), [a0, 3.2, -1.8], [a1, 8.8, 2.6], 0.16, { seam: (x, y, z) => [(z - 0.35 - 0.14 * (m * x - 3)) + (al(x, y, z) < -0.6 ? 9 : 0), x + y], seamType: 1 });
    const sl = chain([[m * 2.3, 7.35, -0.3, 1.25], [m * 4.9, 5.95, 0.35, 1.62], [m * 5.9, 5.2, 0.65, 1.72]]), ring = (x, y, z) => Math.atan2(z - 0.35, (y - 6) * 0.8 + (x - m * 4.9) * m * 0.55);
    const sleeve = (x, y, z) => { const t = al(x, y, z), w = ring(x, y, z); return smax(sl(x, y, z) + 0.07 * Math.sin(w * 5 + 1.3) * smooth(-1.5, 0.4, t) + 0.06 * Math.sin(t * 5.5) * smooth(0.4, -1.4, t), t - 0.42, 0.2); };
    add('sleeve' + m, 'hot', 'twill', lump((x, y, z) => smax(sleeve(x, y, z), -smax(sl(x, y, z) + 0.3, 0.15 - al(x, y, z), 0.1), 0.08), 0.06, 0.9), [a0, 3, -2.4], [a1, 9.3, 3], 0.15, { seam: (x, y, z) => [al(x, y, z) - 0.08, ring(x, y, z) * 1.6], seamType: 2, thread: '#f9c6d8', mark: (x, y, z) => { const a = Math.abs(Math.atan2(z - 0.85, (y - 6) * 0.8 + (x - m * 4.9) * m * 0.55)) * 1.6, t = al(x, y, z); return Math.min(a - 0.3, Math.max(a - 0.62, Math.abs(t + 1.5) - 0.36)); }, color2: 'black' });
    // 腿與鞋：鞋底朝觀眾，外緣車縫，中間繡線
    const cx = m * 3.05, cy = 2.33, [b0, b1] = side(m, -0.4, 5.6), c = Math.cos(0.12 * m), s = Math.sin(0.12 * m), rr = (x, y) => { const u = (x - cx) * c - (y - cy) * s, v = (x - cx) * s + (y - cy) * c; return Math.hypot(u / 1.98, v / 2.33); };
    add('leg' + m, 'skin', 'minky', lump(chain([[m * 1.5, 1.95, 0.2, 1.6], [m * 2.85, 2.2, 4, 1.6]]), 0.04), [b0, 0.1, -1.7], [b1, 4.2, 4.6], 0.2);
    const sf = (x, y, z) => { const r = rr(x, y), zz = z - 0.08 * (y - cy); return smax(smax((r - 1) * 2.1, zz - 6.4 + 0.4 * r * r, 1.1), 3.1 - zz, 1.5); };
    add('shoe' + m, 'hot', 'minky', (x, y, z) => smax(sf(x, y, z), 5.0 - z, 0.12), [b0, -0.3, 4.6], [b1, 5.1, 7], 0.15, { decal: 'sole', seam: (x, y, z) => [z - 5.08, Math.atan2(y - cy, x - cx) * 2.1], seamType: 1 });
    // 深灰鞋面（鞋側有弧形車線）與紅鞋帶
    add('upper' + m, 'grey', 'minky', (x, y, z) => smax(sf(x, y, z) + 0.1, z - 5.06, 0.1), [b0, -0.2, 2.6], [b1, 5, 5.4], 0.15, { seam: (x, y, z) => [Math.hypot(z - 5.2, (y - 1.4) * 0.8) - 1.45, y * 2 + z], seamType: 1 });
    const top = (z) => { let y = 5.5; for (let i = 0; i < 40; i++) y -= sf(cx, y, z) * 0.7; return y; }, lace = []; for (let i = 0; i <= 16; i++) { const z = 3.45 + i * 0.085, k = (i / 4) % 2; lace.push([cx + 0.5 * (1 - 2 * Math.abs(1 - k)), top(z) - 0.1, z, 0.085]); }
    const L1 = chain(lace, 1, 0.03), L2 = chain(lace.map(([x, y, z, r]) => [2 * cx - x, y, z, r]), 1, 0.03); add('lace' + m, 'red', 'knit', (x, y, z) => Math.min(L1(x, y, z), L2(x, y, z)), [cx - 1.1, 3.4, 3.1], [cx + 1.1, 5.4, 5.2], 0.06);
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
  const sl0 = chain([[2.3, 7.35, -0.3, 1.25], [4.9, 5.95, 0.35, 1.62]]); add('cape', 'purple', 'twill', (x, y, z) => smax(smax(Math.abs(smin(torso(x, y, z) - 0.44, sl0(Math.abs(x), y, z), 0.8) - 0.2) - 0.11, Math.hypot(x / 3.9, (z + 0.5) / 3.6) * 3.6 - 3.6, 0.1), Math.max(6.25 - y, z - 1.1, 1.9 - Math.abs(x) - (z < 0 ? 9 : 0)), 0.1), [-4.4, 5.9, -4.4], [4.4, 9.4, 1.5], 0.11, { weave: 3 });
  add('snaps', 'navy', 'button', (x, y, z) => Math.min(...dot.map((f) => f(Math.abs(x), y, z))), [-1.4, 4.3, 1], [1.4, 5.8, 3.6], 0.05);
  // 髮夾（不織布）與耳麥
  const pin = (n, c, P, r, off) => { const D = px(P).flatMap((p, i, A) => (i ? [1, 2, 3, 4].map((t) => [A[i - 1][0] + (p[0] - A[i - 1][0]) * t / 4, A[i - 1][1] + (p[1] - A[i - 1][1]) * t / 4]) : [p])), Q = D.map(([x, y]) => [x, y, onHead(x, y, off), r]), k = (i, s) => Math[s < 0 ? 'min' : 'max'](...Q.map((p) => p[i])) + s * 0.6; add(n, c, 'felt', chain(Q, 1, 0.03), [k(0, -1), k(1, -1), k(2, -1)], [k(0, 1), k(1, 1), k(2, 1)], 0.08); };
  pin('clip', 'magenta', [[88, 110], [101, 102], [98, 110], [113, 102], [110, 110], [125, 102]], 0.2, 0.74); pin('clip2', 'magenta', [[89, 123], [100, 123.5], [112, 124], [124, 124]], 0.21, 0.74);
  pin('pinB', 'blue', [[182, 104], [179, 118], [175, 131]], 0.2, 0.78); pin('pinA', 'yellow', [[170, 106], [180, 117], [189, 128]], 0.2, 1.02);
  const bp = [[187, 184], [186, 194], [181, 198], [175, 201], [168, 203]].map(([x, y]) => [X(x), Y(y)]); add('boom', 'black', 'felt', chain(bp.map(([x, y]) => [x, y, onHead(x, y, 0.2), 0.13]), 1, 0.03), [2.2, 8.4, 0.5], [5.2, 11.2, 5.4], 0.07);
  const mic = [X(160), Y(205)], box = (x, y, k) => { const u = (x - mic[0]) * 0.96 + (y - mic[1]) * 0.28, v = (y - mic[1]) * 0.96 - (x - mic[0]) * 0.28, a = Math.abs(u) - 0.34 + k, b = Math.abs(v) - 0.2 + k; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.08; };
  add('mic', 'hot', 'felt', (x, y, z) => smax(Math.abs(head(x, y, z) - 0.28) - 0.15, box(x, y, 0), 0.08), [mic[0] - 1, mic[1] - 0.8, 2.6], [mic[0] + 1, mic[1] + 0.8, 5.4], 0.07, { mark: (x, y) => box(x, y, 0.15), color2: 'black' });
  // 側邊洗標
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
    const m = q.mesh = nets(q.f, q.lo, q.hi, q.h), n = m.p.length / 3; m.ao = new Float32Array(n); m.seam = new Float32Array(n * 2).fill(9); m.mark = new Float32Array(n).fill(9);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = m.p.subarray(i * 3, i * 3 + 3), [a, b, c] = m.n.subarray(i * 3, i * 3 + 3); let o = 0, w = 0; for (const [t, k] of [[0.45, 0.8], [0.9, 1], [1.7, 0.8], [3, 0.55]]) { const d = Math.min(dist(x + a * t, y + b * t, z + c * t), y + b * t + 0.25); o += clamp((t - d) / t, 0, 1.25) * k; w += k; } m.ao[i] = clamp(1.12 - 1.05 * o / w, 0.06, 1);
      if (q.mark) m.mark[i] = clamp(q.mark(x, y, z), -1, 1);
      if (q.seam) { const s = q.seam(x, y, z); m.seam[i * 2] = s[0]; m.seam[i * 2 + 1] = s[1]; }
    }
  }
  return { list, dist };
}
