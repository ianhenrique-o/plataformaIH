/* Trabalhador do editor de vídeo: recorta a pessoa do fundo, tudo neste computador. */
importScripts("ort.js");
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL("./", self.location.href).href; ort.env.wasm.proxy = false;
let rvm = null, st = null;
const LUT = new Uint8Array(256); for (let i = 0; i < 256; i++) LUT[i] = Math.max(0, Math.min(255, ((i - 100) * 255) / 118));
async function get(files, prog) { const L = []; let n = 0; let cx = null; try { cx = await caches.open("estudio-modelos-1"); } catch (e) {} for (const [f] of files) { const u = new URL(f, self.location.href).href; let r = cx && (await cx.match(u).catch(() => null)); if (!r) { r = await fetch(u); if (r.ok && cx) { const k = r.clone(); cx.put(u, k).catch(() => {}); } } if (!r.ok) throw new Error("arquivo " + f + " " + r.status); const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; prog && prog(n); } } const o = new Uint8Array(n); let p = 0; for (const c of L) { o.set(c, p); p += c.length; } return o; }
const zero = () => [1, 2, 3, 4].map(() => new ort.Tensor("float32", new Float32Array(1), [1, 1, 1, 1]));
// guarda a máscara em pares valor/quantidade
function rle(a) { const o = []; let v = a[0], n = 0; for (let i = 0; i < a.length; i++) { if (a[i] === v && n < 65535) n++; else { o.push(v, n & 255, n >> 8); v = a[i]; n = 1; } } o.push(v, n & 255, n >> 8); return Uint8Array.from(o); }
self.onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.t === "recorte") {
      if (!rvm) rvm = await ort.InferenceSession.create(await get([["recorte.bin"]]));
      if (m.novo || !st) st = zero(); const { w, h, px } = m, N = w * h, x = new Float32Array(3 * N); for (let i = 0; i < N; i++) { x[i] = px[i * 4] / 255; x[N + i] = px[i * 4 + 1] / 255; x[2 * N + i] = px[i * 4 + 2] / 255; }
      const o = await rvm.run({ src: new ort.Tensor("float32", x, [1, 3, h, w]), r1i: st[0], r2i: st[1], r3i: st[2], r4i: st[3], downsample_ratio: new ort.Tensor("float32", Float32Array.from([m.ratio || 1]), [1]) }); st = [o.r1o, o.r2o, o.r3o, o.r4o];
      const a = new Uint8Array(N), p = o.pha.data; for (let i = 0; i < N; i++) a[i] = m.topo ? p[i] * 255 : LUT[(p[i] * 255) | 0];
      if (m.topo) { let top = -1, sx = 0, sn = 0; for (let y = 0; y < h && top < 0; y++) { let c = 0; for (let q = 0; q < w; q++) if (a[y * w + q] > 128) c++; if (c > w * .045) top = y; } if (top >= 0) for (let y = top + 3; y < Math.min(h, top + Math.round(h * .085)); y++) for (let q = 0; q < w; q++) if (a[y * w + q] > 128) { sx += q; sn++; } return postMessage({ id: m.id, ok: top < 0 ? null : [sx / sn / w, top / h] }); }
      const r = rle(a); return postMessage({ id: m.id, ok: r }, [r.buffer]);
    }
  } catch (e) { postMessage({ id: m.id, erro: String((e && e.message) || e) }); }
};
