// 棉花：把娃娃包在格子裡，格點用距離限制（壓縮軟、拉伸硬，像布包棉花）＋整體形狀記憶
import * as THREE from 'three';
export class Soft {
  constructor(list, dist, h = 1.55) {
    const o = this.o = [-8.6, -1.0, -6.6], n = this.n = [13, 16, 11]; this.h = h; const N = n[0] * n[1] * n[2], at = (i, j, k) => i + n[0] * (j + n[1] * k), used = new Uint8Array(N), cell = new Uint8Array(N);
    const mark = (i, j, k) => { if (i < 0 || j < 0 || k < 0 || i > n[0] - 2 || j > n[1] - 2 || k > n[2] - 2) return; cell[at(i, j, k)] = 1; };
    for (const q of list) for (let i = 0; i < q.mesh.p.length; i += 9) mark(...[0, 1, 2].map((c) => Math.floor((q.mesh.p[i + c] - o[c]) / h)));
    for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { if (dist(o[0] + (i + 0.5) * h, o[1] + (j + 0.5) * h, o[2] + (k + 0.5) * h) < 0) cell[at(i, j, k)] = 1; if (cell[at(i, j, k)]) for (let q = 0; q < 8; q++) used[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))] = 1; }
    this.map = new Int32Array(N).fill(-1); const R = []; for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) if (used[at(i, j, k)]) { this.map[at(i, j, k)] = R.length / 3; R.push(o[0] + i * h, o[1] + j * h, o[2] + k * h); }
    this.x0 = new Float32Array(R); this.count = R.length / 3; this.x = this.x0.slice(); this.p = this.x0.slice(); this.v = new Float32Array(R.length);
    const seen = new Set(), C = []; for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) if (cell[at(i, j, k)]) for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { const A = this.map[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], B = this.map[at(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))], key = A < B ? A * 65536 + B : B * 65536 + A; if (!seen.has(key)) { seen.add(key); C.push([A, B, Math.hypot(R[A * 3] - R[B * 3], R[A * 3 + 1] - R[B * 3 + 1], R[A * 3 + 2] - R[B * 3 + 2])]); } }
    for (let i = C.length - 1; i > 0; i--) { const j = (i * 7919) % (i + 1);[C[i], C[j]] = [C[j], C[i]]; }
    this.ca = Uint16Array.from(C, (c) => c[0]); this.cb = Uint16Array.from(C, (c) => c[1]); this.cl = Float32Array.from(C, (c) => c[2]);
    // 軸向的邊：用來防止格子翻面
    const AX = []; for (const [A, B] of C) for (let c = 0; c < 3; c++) if (Math.abs(R[B * 3 + c] - R[A * 3 + c]) > h * 0.9 && [0, 1, 2].every((q) => q === c || Math.abs(R[B * 3 + q] - R[A * 3 + q]) < 0.01)) AX.push(R[B * 3 + c] > R[A * 3 + c] ? [A, B, c] : [B, A, c]); this.ax = Uint16Array.from(AX.flat());
    // 表面取樣點：和地板碰撞
    const got = new Set(); this.sk = []; for (const q of list) for (let i = 0; i < q.mesh.p.length; i += 3) { const P = [...q.mesh.p.subarray(i, i + 3)], key = P.map((v) => Math.round(v / 1.35)).join(); if (got.has(key)) continue; got.add(key); const w = this.weights(P); if (w) this.sk.push(w); }
    // 屁股裡的沙包：著地時下半身較重，坐得穩
    this.gw = new Float32Array(this.count); let cz = 0.05; for (let it = 0; it < 40; it++) { let m = 0, z = 0; for (let i = 0; i < this.count; i++) { const w = this.gw[i] = Math.min(2.4, Math.max(0.25, 1.9 - this.x0[i * 3 + 1] * 0.12 + cz * this.x0[i * 3 + 2])); m += w; z += w * this.x0[i * 3 + 2]; } this.gz = z / m; cz += (1.5 - this.gz) * 0.06; if (it === 39) this.gw.forEach((v, i) => { this.gw[i] = v * this.count / m; }); } this.contact = 0; this.si = Uint16Array.from(this.sk.flatMap((k) => k.I)); this.sw = Float32Array.from(this.sk.flatMap((k) => k.W)); this.sq = Float32Array.from(this.sk, (k) => k.k); this.c0 = [0, 0, 0]; for (let i = 0; i < this.count; i++) for (let c = 0; c < 3; c++) this.c0[c] += this.x0[i * 3 + c] / this.count;
    this.q = new THREE.Quaternion(); this.R = new THREE.Matrix3(); this.t = this.c0.slice(); this.tex = new Float32Array(N * 4); this.soft = 0.5; this.grab = null; this.push = null; this.still = 0; this.speed = 99; this.asleep = false; this.plan();
  }
  weights(P) { const g = P.map((v, c) => (v - this.o[c]) / this.h), b = g.map(Math.floor), f = g.map((v, c) => v - b[c]), I = [], W = []; for (let q = 0; q < 8; q++) { const e = [q & 1, q >> 1 & 1, q >> 2], a = this.map[b[0] + e[0] + this.n[0] * (b[1] + e[1] + this.n[1] * (b[2] + e[2]))]; if (a === undefined || a < 0) return null; I.push(a); W.push(e.reduce((s, v, c) => s * (v ? f[c] : 1 - f[c]), 1)); } return { I, W, k: W.reduce((s, w) => s + w * w, 0) }; }
  /** 沒用到的格點由鄰居往外推 */
  plan() { const [a, b, c] = this.n, N = a * b * c, done = new Uint8Array(N); this.fill = []; for (let i = 0; i < N; i++) done[i] = this.map[i] >= 0 ? 1 : 0; for (let r = 0; r < 16; r++) { const add = []; for (let i = 0; i < N; i++) { if (done[i]) continue; const x = i % a, y = ((i / a) | 0) % b, z = (i / (a * b)) | 0, near = []; for (const [d, ok] of [[-1, x > 0], [1, x < a - 1], [-a, y > 0], [a, y < b - 1], [-a * b, z > 0], [a * b, z < c - 1]]) if (ok && done[i + d]) near.push(i + d); if (near.length) add.push([i, near]); } add.forEach((q) => { done[q[0]] = 1; this.fill.push(q); }); if (!add.length) break; } }
  wake() { this.asleep = false; this.still = 0; }
  reset(lift = 0, tilt = 0) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * (Math.random() - 0.4), tilt * (Math.random() - 0.5), tilt * (Math.random() - 0.5) * 1.6)), v = new THREE.Vector3(); for (let i = 0; i < this.count; i++) { v.fromArray(this.x0, i * 3); v.x -= this.c0[0]; v.y -= this.c0[1]; v.z -= this.c0[2]; v.applyQuaternion(q); this.x[i * 3] = v.x + this.c0[0]; this.x[i * 3 + 1] = v.y + this.c0[1] + lift; this.x[i * 3 + 2] = v.z + this.c0[2]; } this.v.fill(0); this.q.copy(q); this.wake(); }
  match(ks, kd, dt) {
    const { x, x0, v, c0, count: n } = this, c = [0, 0, 0], u = [0, 0, 0]; for (let i = 0; i < n * 3; i++) { c[i % 3] += x[i] / n; u[i % 3] += v[i] / n; }
    const A = new Float64Array(9); let lx = 0, ly = 0, lz = 0, xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
    for (let i = 0; i < n; i++) { const a = i * 3, p = x[a] - c[0], q = x[a + 1] - c[1], r = x[a + 2] - c[2], P = x0[a] - c0[0], Q = x0[a + 1] - c0[1], S = x0[a + 2] - c0[2]; A[0] += p * P; A[1] += q * P; A[2] += r * P; A[3] += p * Q; A[4] += q * Q; A[5] += r * Q; A[6] += p * S; A[7] += q * S; A[8] += r * S; const vx = v[a] - u[0], vy = v[a + 1] - u[1], vz = v[a + 2] - u[2]; lx += q * vz - r * vy; ly += r * vx - p * vz; lz += p * vy - q * vx; xx += q * q + r * r; yy += p * p + r * r; zz += p * p + q * q; xy -= p * q; xz -= p * r; yz -= q * r; }
    const w = new THREE.Vector3(), dq = new THREE.Quaternion(), e = this.R.elements;
    for (let it = 0; it < 5; it++) { this.R.setFromMatrix4(M4.makeRotationFromQuaternion(this.q)); let ox = 0, oy = 0, oz = 0, d = 0; for (let k = 0; k < 9; k += 3) { ox += e[k + 1] * A[k + 2] - e[k + 2] * A[k + 1]; oy += e[k + 2] * A[k] - e[k] * A[k + 2]; oz += e[k] * A[k + 1] - e[k + 1] * A[k]; d += e[k] * A[k] + e[k + 1] * A[k + 1] + e[k + 2] * A[k + 2]; } w.set(ox, oy, oz).multiplyScalar(1 / (Math.abs(d) + 1e-9)); const a = w.length(); if (a < 1e-7) break; this.q.premultiply(dq.setFromAxisAngle(w.divideScalar(a), a)).normalize(); }
    this.R.setFromMatrix4(M4.makeRotationFromQuaternion(this.q)); this.t = c;
    const o = new THREE.Vector3(lx, ly, lz).applyMatrix3(new THREE.Matrix3().set(xx, xy, xz, xy, yy, yz, xz, yz, zz).invert()), kk = Math.min(1, kd * dt);
    for (let i = 0; i < n; i++) { const a = i * 3, P = x0[a] - c0[0], Q = x0[a + 1] - c0[1], S = x0[a + 2] - c0[2], p = x[a] - c[0], q = x[a + 1] - c[1], r = x[a + 2] - c[2];
      v[a] += (u[0] + o.y * r - o.z * q - v[a]) * kk; v[a + 1] += (u[1] + o.z * p - o.x * r - v[a + 1]) * kk; v[a + 2] += (u[2] + o.x * q - o.y * p - v[a + 2]) * kk;
      v[a] += (e[0] * P + e[3] * Q + e[6] * S - p) * ks * dt; v[a + 1] += (e[1] * P + e[4] * Q + e[7] * S - q) * ks * dt; v[a + 2] += (e[2] * P + e[5] * Q + e[8] * S - r) * ks * dt; }
  }
  step(dt = 1 / 60) {
    if (this.asleep) return false; const { x, p, v, count: n, ca, cb, cl } = this, SUB = 6, h = dt / SUB, s = this.soft, squish = Math.pow(10, -0.3 + 1.5 * s), pull = squish * 0.12;
    for (let k = 0; k < SUB; k++) {
      this.match(700 + 3600 * (1 - s) ** 2, 8, h); const air = Math.exp(-(0.5 + (this.contact > 0.5 && this.speed < 9 ? 7 : 0)) * h);
      for (let i = 0; i < n * 3; i += 3) { v[i + 1] -= 620 * h * (1 + (this.gw[i / 3] - 1) * this.contact); for (let c = 0; c < 3; c++) { v[i + c] *= air; p[i + c] = x[i + c]; x[i + c] += v[i + c] * h; } }
      if (this.grab) for (const [i, w, a, b, c] of this.grab.nodes) { const g = this.grab.to, f = w * 0.22; x[i * 3] += (g.x + a - x[i * 3]) * f; x[i * 3 + 1] += (g.y + b - x[i * 3 + 1]) * f; x[i * 3 + 2] += (g.z + c - x[i * 3 + 2]) * f; }
      if (this.push) for (const [i, w] of this.push.nodes) { const f = w * this.push.k * h; x[i * 3] += this.push.d.x * f; x[i * 3 + 1] += this.push.d.y * f; x[i * 3 + 2] += this.push.d.z * f; }
      for (let i = 0; i < cl.length; i++) { const a = ca[i] * 3, b = cb[i] * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, C = l - cl[i], f = C / (2 + (C > 0 ? pull : squish)) / l; x[a] += dx * f; x[a + 1] += dy * f; x[a + 2] += dz * f; x[b] -= dx * f; x[b + 1] -= dy * f; x[b + 2] -= dz * f; }
      { const { ax } = this, e = this.R.elements, lim = this.h * 0.32; for (let i = 0; i < ax.length; i += 3) { const a = ax[i] * 3, b = ax[i + 1] * 3, c = ax[i + 2] * 3, d = (x[b] - x[a]) * e[c] + (x[b + 1] - x[a + 1]) * e[c + 1] + (x[b + 2] - x[a + 2]) * e[c + 2]; if (d < lim) { const f = (lim - d) * 0.4; for (let q = 0; q < 3; q++) { x[a + q] -= e[c + q] * f; x[b + q] += e[c + q] * f; } } } }
      if (this.lid) for (let i = 0; i < n * 3; i += 3) if (x[i + 1] > this.lid) { x[i + 1] = this.lid; x[i] -= (x[i] - p[i]) * 0.7; x[i + 2] -= (x[i + 2] - p[i + 2]) * 0.7; }
      let hit = 0; const { si, sw, sq } = this;
      for (let m = 0, o = 0; m < sq.length; m++, o += 8) {
        let y = 0; for (let q = 0; q < 8; q++) y += x[si[o + q] * 3 + 1] * sw[o + q]; if (y >= 0.02) continue; hit++;
        const l = (0.02 - y) / sq[m]; let mx = 0, mz = 0; for (let q = 0; q < 8; q++) { const a = si[o + q] * 3; mx += (x[a] - p[a]) * sw[o + q]; mz += (x[a + 2] - p[a + 2]) * sw[o + q]; }
        const g = Math.hypot(mx, mz), fr = (g < (0.02 - y) * 0.9 ? 1 : (0.02 - y) * 0.7 / g) / sq[m]; for (let q = 0; q < 8; q++) { const a = si[o + q] * 3, w = sw[o + q]; x[a + 1] += l * w; x[a] -= mx * fr * w; x[a + 2] -= mz * fr * w; }
      }
      this.contact += ((hit > 6 && !this.grab ? 1 : 0) - this.contact) * 0.05;
      for (let i = 0; i < n * 3; i++) { v[i] = (x[i] - p[i]) / h; if (v[i] > 260) v[i] = 260; else if (v[i] < -260) v[i] = -260; }
      for (let i = 0; i < n * 3; i += 3) { if (Math.abs(x[i]) > 30) v[i] -= Math.sign(x[i]) * 12; if (Math.abs(x[i + 2]) > 26) v[i + 2] -= Math.sign(x[i + 2]) * 12; }
    }
    let e = 0; for (let i = 0; i < n * 3; i++) e += v[i] * v[i]; this.speed = Math.sqrt(e / n); this.still = this.speed < 1.8 && !this.grab && !this.push && !this.lid ? this.still + 1 : 0; if (this.still > 30) { this.asleep = true; v.fill(0); } return true;
  }
  /** 相對於剛體姿勢的位移，給著色器內插 */
  field() { const { x, x0, c0, t, map, tex } = this, e = this.R.elements; this.R.setFromMatrix4(M4.makeRotationFromQuaternion(this.q)); for (let k = 0; k < map.length; k++) { const i = map[k] * 3; if (i < 0) continue; const a = x[i] - t[0], b = x[i + 1] - t[1], c = x[i + 2] - t[2]; tex[k * 4] = e[0] * a + e[1] * b + e[2] * c + c0[0] - x0[i]; tex[k * 4 + 1] = e[3] * a + e[4] * b + e[5] * c + c0[1] - x0[i + 1]; tex[k * 4 + 2] = e[6] * a + e[7] * b + e[8] * c + c0[2] - x0[i + 2]; } for (const [i, near] of this.fill) for (let c = 0; c < 3; c++) { let s = 0; for (const j of near) s += tex[j * 4 + c]; tex[i * 4 + c] = s / near.length; } return tex; }
  /** 原始座標 → 目前世界座標（簡單三線性） */
  world(P) { const w = this.weights(P), o = new THREE.Vector3(); if (!w) return null; w.I.forEach((i, q) => { o.x += this.x[i * 3] * w.W[q]; o.y += this.x[i * 3 + 1] * w.W[q]; o.z += this.x[i * 3 + 2] * w.W[q]; }); return o; }
  near(P, r) { const L = []; for (let i = 0; i < this.count; i++) { const d = Math.hypot(this.x0[i * 3] - P[0], this.x0[i * 3 + 1] - P[1], this.x0[i * 3 + 2] - P[2]); if (d < r) L.push([i, (1 - (d / r) ** 2) ** 2]); } return L; }
}
const M4 = new THREE.Matrix4();
