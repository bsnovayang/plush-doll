// 讀回 bake.mjs 預先算好的網格
export async function load(b64) {
  const bin = atob(b64), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const raw = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), len = new DataView(raw.buffer).getUint32(0, true), { parts, body } = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + len))); let at = 4 + len;
  const take = ([n, w, top]) => { const o = new Int32Array(n), rows = n / w; for (let c = 0; c < w; c++) { let v = 0; for (let r = 0; r < rows; r++) { const k = at + c * rows + r; let z = 0; for (let b = 0; b < top; b++) z |= raw[k + b * n] << (8 * b); v += (z >>> 1) ^ -(z & 1); o[r * w + c] = v; } } at += n * top; return o; };
  const list = parts.map(({ d, ...q }) => { const p = Float32Array.from(take(d[0]), (v) => v / 1800), K = p.length / 3, oc = take(d[1]), n = new Float32Array(K * 3); for (let i = 0; i < K; i++) { let x = oc[i * 2] / 8191, y = oc[i * 2 + 1] / 8191; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; const l = Math.hypot(x, y, z); n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l; }
    return { ...q, mesh: { p, n, ao: Float32Array.from(take(d[2]), (v) => v / 255), seam: d[3] ? Float32Array.from(take(d[3]), (v) => v / 1000) : new Float32Array(K * 2).fill(9), mark: d[4] ? Float32Array.from(take(d[4]), (v) => v / 4000) : new Float32Array(K).fill(9), ix: Uint32Array.from(take(d[5])), low: Uint32Array.from(take(d[6])) } }; });
  return { list, body };
}
