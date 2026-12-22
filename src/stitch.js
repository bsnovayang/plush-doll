// 刺繡：一條一條畫出緞面繡線。色彩圖（含遮罩）＋資料圖（R=線的高度、G=線的方向）
import * as THREE from 'three';
const TW = 3.6; // 線寬（臉部座標 u，1u = 0.008cm）
function board(rect, res, map) { // map：cm → 畫布
  const w = Math.round((rect[2] - rect[0]) * res), h = Math.round((rect[3] - rect[1]) * res), mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); };
  const C = mk(), D = mk(); D.fillStyle = '#000'; D.fillRect(0, 0, w, h); for (const k of [C, D]) { k.setTransform(...map(res, rect, h)); k.lineCap = 'butt'; }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map((v) => Math.max(0, Math.min(255, v * k))).join()})`; };
  const thread = (x0, y0, x1, y1, col, w) => { const a = ((Math.atan2(y1 - y0, x1 - x0) / Math.PI) % 1 + 1) % 1, g = Math.round(a * 255); C.strokeStyle = shade(col, 0.93 + rnd() * 0.14); C.lineWidth = w * 1.15; C.beginPath(); C.moveTo(x0, y0); C.lineTo(x1, y1); C.stroke(); for (const [k, v] of [[1.1, 70], [0.78, 150], [0.5, 210], [0.24, 250]]) { D.strokeStyle = `rgb(${v},${g},0)`; D.lineWidth = w * k; D.beginPath(); D.moveTo(x0, y0); D.lineTo(x1, y1); D.stroke(); } };
  /** 填滿：d＝SVG 路徑，ang＝線方向（度），長的線會分段交錯 */
  const fill = (d, box, ang, col, w = TW, len = 64) => { const p = new Path2D(d), a = ang * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, R = Math.hypot(box[2] - box[0], box[3] - box[1]) / 2 + w; for (const k of [C, D]) { k.save(); k.clip(p); } C.fillStyle = shade(col, 0.8); C.fill(p); let i = 0; for (let t = -R; t < R; t += w, i++) { const ox = cx - dy * t, oy = cy + dx * t; for (let s = -R - (i % 3) * len / 3; s < R; s += len) thread(ox + dx * s, oy + dy * s, ox + dx * (s + len - w * 0.35), oy + dy * (s + len - w * 0.35), col, w); } for (const k of [C, D]) k.restore(); };
  /** 繩狀輪廓：沿路徑斜斜地一針一針橫跨 */
  const cord = (d, wid, col, w = TW * 0.8, slant = 0.45) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d); const L = e.getTotalLength(), n = Math.max(2, Math.ceil(L / w)); for (let i = 0; i <= n; i++) { const s = L * i / n, p = e.getPointAtLength(s), q = e.getPointAtLength(Math.min(L, s + 0.5)), o = e.getPointAtLength(Math.max(0, s - 0.5)), l = Math.hypot(q.x - o.x, q.y - o.y) || 1, tx = (q.x - o.x) / l, ty = (q.y - o.y) / l, r = wid / 2 * (0.94 + rnd() * 0.12), ax = -ty + tx * slant, ay = tx + ty * slant; thread(p.x - ax * r, p.y - ay * r, p.x + ax * r, p.y + ay * r, col, w); } };
  const done = () => { const T = (c, s) => { const t = new THREE.CanvasTexture(c.canvas); if (s) t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = s; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; }; return { c: T(C, true), d: T(D, false), rect: new THREE.Vector4(rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]) }; };
  return { fill, cord, done };
}
export function face() {
  // 座標直接用參考圖臉部放大圖的像素：x = u*.008-4.992、y = 13.952-v*.008
  const B = board([-4.6, 8.2, 4.6, 14.2], 200, (r, R, h) => { const s = r * 0.008; return [s, 0, 0, s, (-4.992 - R[0]) * r, (R[3] - 13.952) * r]; }), { fill, cord } = B;
  const M = (d, m) => (m ? d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${1215 - x},${y}`) : d), bx = (b, m) => (m ? [1215 - b[2], b[1], 1215 - b[0], b[3]] : b);
  for (const m of [0, 1]) {
    const s = m ? -1 : 1, F = (d, b, a, c, w, l) => fill(M(d, m), bx(b, m), a * s, c, w, l), K = (d, w, c, t, k) => cord(M(d, m), w, c, t, k);
    F('M162,250 L215,250 L226,350 L262,432 C205,408 160,345 162,250 Z', [160, 245, 265, 435], 84, '#eeeaf4');
    const iris = 'M207,248 L415,248 C420,345 388,437 312,437 C236,437 204,345 207,248 Z'; F(iris, [204, 248, 420, 438], 4, '#ea4a5e');
    F('M207,248 L415,248 C416,290 412,315 405,330 C380,312 350,306 312,306 C272,306 240,314 217,332 C208,305 206,280 207,248 Z', [204, 248, 418, 334], 0, '#94082f');
    F('M264,428 C262,385 285,352 316,352 C348,352 368,385 366,426 C335,436 292,436 264,428 Z', [260, 350, 370, 442], 88, '#ddd6ea');
    K('M262,300 C257,312 257,322 262,333', 5, '#7a1a30'); K('M354,300 C359,312 359,322 354,333', 5, '#7a1a30'); F('M279,315 C279,294 291,280 308,280 C325,280 337,294 337,315 C337,337 325,351 308,351 C291,351 279,337 279,315 Z', [279, 280, 337, 351], 90, '#43242a');
    K('M209,250 C206,345 238,435 312,435 C386,435 417,345 413,250', 11, '#4a2a30');
    const dx = m ? 605 : 0; fill(`M${214 + dx},284 C${212 + dx},266 ${232 + dx},257 ${252 + dx},257 C${272 + dx},257 ${283 + dx},264 ${281 + dx},277 C${278 + dx},292 ${258 + dx},302 ${240 + dx},302 C${225 + dx},302 ${215 + dx},296 ${214 + dx},284 Z`, [212 + dx, 255, 283 + dx, 303], 20, '#fbf8ff');
    // 上睫毛：粗緞面，內側往下的小尾巴、外側往下收
    F('M128,214 C190,192 330,206 440,214 L430,232 L464,304 L418,264 C340,252 250,250 196,254 C166,262 170,335 194,394 C158,352 136,300 146,246 L134,236 Z', [126, 194, 466, 396], 78, '#432b28', TW, 90);
    K('M250,166 C290,142 370,146 420,170', 8, '#8e2c3c');
    for (const [x, y] of [[232, 474], [260, 478], [286, 482]]) K(`M${x + 8},${y} L${x - 4},${y + 30}`, 7, '#f0788c');
  }
  fill('M526,532 C565,516 655,514 706,528 C692,558 652,574 610,573 C566,571 540,558 526,532 Z', [524, 514, 708, 575], 88, '#f3f0f4'); fill('M655,534 L704,530 C698,545 684,556 668,562 L656,552 Z', [654, 529, 706, 562], 88, '#4a2a30');
  cord('M522,532 C565,514 655,512 710,527', 11, '#4a2a30'); cord('M524,534 C542,560 568,573 610,574 C654,574 694,558 709,528', 10, '#4a2a30');
  return B.done();
}
export function sole() {
  const B = board([-5.3, 0, 5.3, 5.2], 150, (r, R) => [r, 0, 0, -r, -R[0] * r, R[3] * r]), w = 0.03, rot = (P, cx, cy, m) => { const a = -0.12, c = Math.cos(a), s = Math.sin(a); return P.map(([x, y]) => [cx + m * (x * c - y * s), cy + x * s + y * c]); };
  for (const m of [-1, 1]) for (const [cx, cy, P] of [[0.17, 0.55, [[-0.44, -0.66], [0.44, -0.66], [0.44, 0.66], [-0.44, 0.66]]], [0.45, -0.62, [[-0.37, -0.27], [0.37, -0.27], [0.37, 0.27], [-0.37, 0.27]]], [0.6, -1.38, [[-0.24, -0.4], [0.34, -0.36], [0.4, 0.16], [0, 0.36], [-0.4, 0.22]]]]) {
    const Q = rot(P, m * (3.05 + cx), 2.33 + cy, m), n = Q.length, k = cy > 0 ? 0.42 : 0.3; let d = ''; Q.forEach((p, i) => { const a = Q[(i + n - 1) % n], b = Q[(i + 1) % n], g = (q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.min(0.48, (cy > 0 ? 0.34 : 0.13) / l); return `${(p[0] + (q[0] - p[0]) * t).toFixed(3)},${(p[1] + (q[1] - p[1]) * t).toFixed(3)}`; }; d += `${i ? 'L' : 'M'}${g(a)} Q${p[0].toFixed(3)},${p[1].toFixed(3)} ${g(b)} `; }); B.cord(d + 'Z', 0.085, '#a81048', w, 0.6);
  }
  return B.done();
}
