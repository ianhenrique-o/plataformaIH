/* Motor de arte. Cada slide é uma lista de elementos (texto, foto, caixa, adesivo) com posição própria.
   A miniatura, o editor e o PNG final usam o mesmo desenho, então o que aparece na tela é o que baixa. */
(function () {
  const A = {};
  // ---------- fontes ----------
  // As que começam com nome do Mac (Baskerville, Snell Roundhand, Lindsey Signature, SF) usam a original instalada; a segunda é a reserva.
  A.F = {
    sora: ["Sora", 'Sora, sans-serif'], montserrat: ["Montserrat", 'Montserrat, sans-serif'],
    baskerville: ["Baskerville", 'Baskerville, Baskervville, serif'], snell: ["Snell Roundhand", '"Snell Roundhand", "Pinyon Script", cursive'],
    lindsey: ["Assinatura", '"LindseySignature", "Lindsey Signature", "Mrs Saint Delafield", cursive'], sf: ["Fonte do iPhone", '-apple-system, "SF Pro Text", "SF Pro Display", BlinkMacSystemFont, Inter, sans-serif'],
    igserif: ["Instagram serifada", '"Noto Serif", serif'], igsans: ["Instagram negrito", '"Noto Sans", sans-serif'],
    inter: ["Inter", 'Inter, sans-serif'], playfair: ["Playfair Display", '"Playfair Display", Georgia, serif'], bodoni: ["Bodoni", '"Bodoni 72", "Bodoni Moda", serif'], anton: ["Anton, alta e cheia", 'Anton, Impact, sans-serif'], caveat: ["Escrita à mão", 'Caveat, "Bradley Hand", cursive'], figtree: ["Figtree", "Figtree, sans-serif"], archivo: ["Archivo", "Archivo, sans-serif"]
  };
  A.fam = (k) => (A.F[k] || A.F.montserrat)[1];
  A.ready = null;
  A.fonts = () => A.ready || (A.ready = Promise.all(['300 40px Sora', '400 40px Sora', '700 40px Sora', '300 40px Montserrat', '400 40px Montserrat', '700 40px Montserrat', '400 40px Baskervville', '700 40px Baskervville', 'italic 500 40px "Bodoni Moda"', '400 40px "Pinyon Script"', '400 40px "Mrs Saint Delafield"', '400 40px Inter', '700 40px Inter', '300 40px "Noto Serif"', '400 40px "Noto Serif"', '700 40px "Noto Sans"', '600 40px "Playfair Display"', 'italic 600 40px "Playfair Display"', '500 40px "Bodoni Moda"', '600 40px Figtree', '800 40px Archivo', '400 40px Anton', '700 40px Caveat', '400 40px "Playfair Display"', 'italic 400 40px "Playfair Display"'].map((f) => document.fonts.load(f, "Aãç").catch(() => null))));

  // ---------- imagens ----------
  const cache = new Map(), done = new Map();
  A.img = (src) => {
    if (!src) return Promise.resolve(null);
    if (!cache.has(src)) cache.set(src, (async () => {
      const load = (u, cors) => new Promise((ok) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => { done.set(src, i); ok(i); }; i.onerror = () => ok(null); i.src = u; });
      if (/^(data|blob):/.test(src)) return load(src);
      try { const r = await fetch(src); if (!r.ok) throw 0; return await load(URL.createObjectURL(await r.blob())); } catch (e) { return load(src, /^https?:/.test(src)); }
    })());
    return cache.get(src);
  };
  const url = (s) => (s && window.App && App.urlOf ? App.urlOf(s) : s), got = (s) => done.get(url(s)) || null;
  A.srcs2 = (s) => [s.bg && s.bg.src, ...((s.els || []).map((z) => z.src))].filter(Boolean);
  A.srcs = (s) => { const l = []; if (s.bg) { s.bg.src && l.push(s.bg.src); s.bg.tex && l.push(s.bg.tex); } (s.els || []).forEach((z) => { z.src && l.push(z.src); if (z.t === "pol") l.push("img/ian/poeira.jpg"); }); return l.map(url); };

  // ---------- texto marcado: *cor 1*  ~cor 2~  **negrito**  __negrito inclinado__  _manuscrita_ ----------
  const MK = /(\*\*|__|\*|~|_)/;
  const parse = (t) => {
    const st = { b: 0, i: 0, c1: 0, c2: 0, s: 0 }, out = [];
    String(t || "").replace(/\r/g, "").replace(/\\\*/g, "\u0001").split("\n").forEach((ln, li) => {
      if (li) out.push({ br: 1 });
      let open = false; const parts = ln.split(MK);
      parts.forEach((p, i) => {
        if (p === "**") { st.b ^= 1; return; } if (p === "__") { st.i ^= 1; return; } if (p === "*") { st.c1 ^= 1; return; } if (p === "~") { st.c2 ^= 1; return; }
        if (p === "_") { const a = parts[i - 1] || "", z = parts[i + 1] || ""; if (st.s || !/\w$/.test(a)) { st.s ^= 1; return; } if (/\w$/.test(a) && /^\w/.test(z)) { out.push({ w: "_", st: Object.assign({}, st), glue: open }); open = true; return; } st.s ^= 1; return; }
        if (!p) return;
        p.replace(/\u0001/g, "*").split(/\s+/).forEach((w, wi) => { if (w) out.push({ w, st: Object.assign({}, st), glue: wi === 0 && open }); });
        open = !/\s$/.test(p);
      });
    });
    return out;
  };
  A.strip = (t) => String(t || "").replace(/\\\*/g, "\u0001").replace(/\*\*|__|[*~]/g, "").replace(/\u0001/g, "*").replace(/(^|[^\p{L}\p{N}])_|_(?=[^\p{L}\p{N}]|$)/gu, "$1");
  const setFont = (ctx, e, st, k) => {
    const script = st.s, f = script ? e.f2 || "snell" : e.f || "montserrat", s = (script ? e.s2 || e.s * 1.9 : e.s) * k, w = script ? 400 : st.b || st.i ? e.wb || 700 : e.w8 || 400;
    ctx.font = `${(st.i || e.it) && !script ? "italic " : ""}${w} ${s}px ${A.fam(f)}`;
    if ("letterSpacing" in ctx) { ctx.letterSpacing = (script ? 0 : (e.tr || 0) * s).toFixed(2) + "px"; ctx.wordSpacing = (script ? 0 : (e.ws || 0) * s).toFixed(2) + "px"; }
    return s;
  };
  const wrap = (ctx, e, words, maxW, k) => {
    const N = { b: 0, i: 0, s: 0 }; setFont(ctx, e, N, k); const sp = ctx.measureText(" ").width, lines = [{ ws: [], w: 0 }]; let L = lines[0], over = false;
    words.forEach((wd) => {
      if (wd.br) { L = { ws: [], w: 0, para: 1 }; lines.push(L); return; }
      let w = 0; wd.parts.forEach((p) => { setFont(ctx, e, p.st, k); p.m = ctx.measureText(p.t).width; w += p.m; });
      if (w > maxW + 1) over = true;
      if (L.ws.length && L.w + sp + w > maxW + .5) { L = { ws: [], w: 0 }; lines.push(L); }
      const x = L.ws.length ? L.w + sp : 0; L.ws.push({ parts: wd.parts, x }); L.w = x + w;
    });
    return { lines, over, w: Math.max(...lines.map((l) => l.w)) };
  };
  const wordsOf = (e) => { const out = []; parse(e.text).forEach((t) => { if (t.br) return out.push(t); const p = { t: e.up && !t.st.s ? t.w.toLocaleUpperCase("pt-BR") : e.up && t.st.s ? t.w.toLocaleLowerCase("pt-BR") : t.w, st: t.st }; if (t.glue && out.length && !out[out.length - 1].br) out[out.length - 1].parts.push(p); else out.push({ parts: [p] }); }); return out; };
  const flow = (ctx, e) => {
    const words = wordsOf(e), W = e.w - (e.box ? 2 * (e.box.px || 0) : 0); let k = 1, r;
    for (;;) {
      r = wrap(ctx, e, words, W, k);
      if (e.bal !== false && r.lines.length > 1 && r.lines.length < 6 && !words.some((w) => w.br)) { let lo = W * .5, hi = W; const n = r.lines.length; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, q = wrap(ctx, e, words, m, k); if (q.lines.length <= n && !q.over) hi = m; else lo = m; } r = wrap(ctx, e, words, hi, k); }
      // nenhuma palavra sozinha na última linha
      if (e.bal === false && W < 5000) { const lone = (q) => { const l = q.lines[q.lines.length - 1]; return q.lines.length > 1 && !l.para && l.ws.length === 1; }; if (lone(r)) for (let m = .97; m > .78; m -= .03) { const q = wrap(ctx, e, words, W * m, k); if (q.lines.length > r.lines.length || q.over) break; if (!lone(q)) { r = q; break; } } }
      const gapN = r.lines.filter((l) => l.para && !l.ws.length).length, h = (r.lines.length - gapN) * e.lh * k + gapN * (e.pg || e.lh) * k;
      if (((!e.fit || h <= e.fit) && !r.over && (!e.max || r.lines.length <= e.max)) || k < .5) { r.h = h; r.k = k; return r; }
      k -= .03;
    }
  };

  // ---------- posição de cada elemento ----------
  const mctx = document.createElement("canvas").getContext("2d");
  A.layout = (s) => {
    const R = {}, by = {}; (s.els || []).forEach((e) => (by[e.id] = e));
    const get = (e, d) => {
      if (R[e.id]) return R[e.id]; if ((d || 0) > 12) return { x: 0, y: 0, w: 0, h: 0 };
      const r = (R[e.id] = { x: e.x || 0, y: e.y || 0, w: e.w || 100, h: e.h || 100, rot: e.rot || 0 });
      if (e.t === "txt") { r.f = flow(mctx, e); const b = e.box; r.h = r.f.h + (b ? 2 * (b.py || 0) : 0); if (b) { r.bw = r.f.w + 2 * (b.px || 0); } if (e.pe) r.y = e.y - r.h; }
      if (e.t === "fit3") { const L = String(e.text || "").split("\n"); let y = 0; r.L = L.map((t, i) => { const st = e.st[Math.min(i, e.st.length - 1)], q = Object.assign({ text: t, w: 9999, lh: 1 }, st, { s: 100 }); const m = flow(mctx, Object.assign({ t: "txt", bal: false }, q)); const sz = Math.min(st.max || 200, (100 * e.w) / (m.w || 1)); const o = { sz, y, st, t, w: (m.w * sz) / 100 }; y += sz * (st.k || .98); return o; }); r.h = y; if (e.pe) r.y = e.y - r.h; }
      if (e.t === "stk" && e.v) { const z = r.w / 890, q2 = flow(mctx, stkBody(e, r.w)), q1 = flow(mctx, stkHead(e, r.w)); r.q1 = q1; r.q2 = q2; if (e.v === "cartao") { r.hh = 150 * z; r.h = r.hh + q2.h + 44 * z + 128 * z; } else if (e.v === "limpo") { r.hh = 0; r.h = q2.h + 104 * z; } else { r.hh = Math.max(128 * z, q1.h + 76 * z); r.h = r.hh + q2.h + 124 * z; } }
      else if (e.t === "stk") { const q1 = flow(mctx, stkHead(e, r.w)), q2 = flow(mctx, stkBody(e, r.w)), z = r.w / 890; r.q1 = q1; r.q2 = q2; r.hh = Math.max(117 * z, q1.h + 74 * z); r.h = r.hh + Math.max(200 * z, q2.h + 116 * z); }
      if (e.t === "perf") { r.h = 79 * (e.k || 1); r.w = perfW(e); if (e.al === "c") r.x = e.x - r.w / 2; }
      if (e.after && by[e.after]) { const a = get(by[e.after], (d || 0) + 1); r.y = a.y + a.h + (e.gap || 0); }
      if (e.wrap) { const l = e.wrap.map((i) => by[i]).filter(Boolean).map((z) => get(z, (d || 0) + 1)); if (l.length) { const y0 = Math.min(...l.map((z) => z.y)), y1 = Math.max(...l.map((z) => z.y + z.h)), p = e.pad || 40; r.y = y0 - p; r.h = y1 - y0 + 2 * p; } }
      return r;
    };
    // bloco inteiro centralizado na altura, para texto de qualquer tamanho
    (s.els || []).forEach((e) => get(e));
    if (s.mid) { const l = s.mid.ids.map((i) => R[i]).filter(Boolean); if (l.length) { const y0 = Math.min(...l.map((z) => z.y)), y1 = Math.max(...l.map((z) => z.y + z.h)), dy = s.mid.base ? s.mid.base - y1 : Math.max(s.mid.min || -1e9, s.mid.at - (y1 - y0) / 2) - y0; l.forEach((z) => (z.y += dy)); (s.els || []).forEach((e) => { if (e.wrap) { delete R[e.id]; } }); (s.els || []).forEach((e) => { if (e.wrap) get(e); }); } }
    return R;
  };
  // o que o olho vê do elemento, sem a sobra da caixa de texto
  A.vis = (e, r) => { if (e.t !== "txt" || !r.f) return { x: r.x, y: r.y, w: r.w, h: r.h }; const w = Math.min(r.w, e.box && e.box.full ? r.w : r.bw || r.f.w), al = e.al || "l"; return { x: al === "c" ? r.x + (r.w - w) / 2 : al === "r" ? r.x + r.w - w : r.x, y: r.y, w, h: r.h }; };
  const stkHead = (e, w) => { const z = w / 890; if (e.v === "aba") return { t: "txt", text: e.head || "", w: w - 120 * z, f: e.f || "montserrat", w8: 800, s: 35 * z, lh: 44 * z, tr: .1, up: 1, bal: false }; return { t: "txt", text: e.head || "", w: w - 150 * z, f: "sf", w8: 600, s: 34 * z, lh: 39 * z, bal: false }; };
  const stkBody = (e, w) => { const z = w / 890; if (e.v === "cartao") return { t: "txt", text: e.text || "", w: w - 100 * z, f: "sf", w8: 600, s: 58 * z, lh: 70 * z, bal: false, tr: -.01 }; if (e.v === "limpo") return { t: "txt", text: e.text || "", w: w - 110 * z, f: "sf", w8: 500, s: 52 * z, lh: 66 * z, bal: false, tr: -.01 }; if (e.v === "aba") return { t: "txt", text: e.text || "", w: w - 130 * z, f: e.f || "montserrat", w8: 700, s: 60 * z, lh: 70 * z, tr: -.025 }; return { t: "txt", text: e.text || "", w: w - 84 * z, f: "sf", w8: 500, s: 47 * z, lh: 56 * z, bal: false, tr: -.008 }; };
  const perfFont = (k, n) => ({ nome: `600 ${23.3 * k}px ${A.fam("montserrat")}`, arr: `300 ${18.8 * k}px ${A.fam("montserrat")}`, a: `300 ${35 * k}px ${A.fam("montserrat")}`, b: `300 ${21.2 * k}px ${A.fam("montserrat")}` }[n]);
  const plain = (ctx) => { if ("letterSpacing" in ctx) { ctx.letterSpacing = "0px"; ctx.wordSpacing = "0px"; } };
  const perfW = (e) => { const k = e.k || 1; plain(mctx); mctx.font = perfFont(k, "nome"); let w = 92 * k + mctx.measureText(e.nome || "").width + 27 * k; if (e.d1) { mctx.font = perfFont(k, "a"); const a = mctx.measureText(e.d1).width; mctx.font = perfFont(k, "b"); w += 46 * k + Math.max(a, mctx.measureText(e.d2 || "").width); } return w; };

  // ---------- desenho ----------
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  const cover = (ctx, im, x, y, w, h, s) => { const z = Math.max(1, +s.z || 1), k = Math.max(w / im.naturalWidth, h / im.naturalHeight) * z, iw = im.naturalWidth * k, ih = im.naturalHeight * k; ctx.drawImage(im, x - (iw - w) * (s.fx == null ? .5 : s.fx), y - (ih - h) * (s.fy == null ? .3 : s.fy), iw, ih); };
  const grayC = new Map();
  const gray = (im, on) => { if (!on || !im) return im; if (!grayC.has(im)) { const c = document.createElement("canvas"), k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const l = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11, v = 255 * Math.pow(l / 255, 1.08); p[i] = p[i + 1] = p[i + 2] = v; } x.putImageData(d, 0, 0); c.naturalWidth = c.width; c.naturalHeight = c.height; grayC.set(im, c); } return grayC.get(im); };
  const fillOf = (ctx, c, x, y, w, h) => { if (!/^grad:/.test(c || "")) return c; const [a, b] = c.slice(5).split(","), g = ctx.createLinearGradient(x, y, x + w, y + h * .5); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const drawText = (ctx, e, f, x0, y0, W, al) => {
    let y = y0; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; const lh = e.lh * f.k, s = e.s * f.k;
    f.lines.forEach((ln) => {
      if (!ln.ws.length) { y += (e.pg || e.lh) * f.k; return; }
      const bx = al === "c" ? x0 + (W - ln.w) / 2 : al === "r" ? x0 + W - ln.w : x0, by = y + lh / 2 + s * (e.up ? .355 : .345);
      ln.ws.forEach((wd) => { let x = bx + wd.x; wd.parts.forEach((p) => { setFont(ctx, e, p.st, f.k); const c = p.st.c1 ? e.c1 || e.c : p.st.c2 ? e.c2 || e.c : p.st.b && e.cb ? e.cb : e.c; ctx.fillStyle = fillOf(ctx, c, x0, y0, W, f.h); ctx.fillText(p.t, x, by); if (e.ul) { ctx.fillRect(x - 1, by + s * .13, p.m + 2, Math.max(1.5, s * .055)); } x += p.m; }); });
      if (e.ul && ln.ws.length > 1) { ctx.fillStyle = e.c; ctx.fillRect(bx, by + s * .13, ln.w, Math.max(1.5, s * .055)); }
      y += lh;
    });
    plain(ctx);
  };
  // fundo do texto do Instagram: uma caixa por linha, com os degraus arredondados
  const steps = (ctx, rows, r) => {
    for (let n = 0; n < 4; n++) for (let i = 1; i < rows.length; i++) { const a = rows[i - 1], b = rows[i]; if (Math.abs(a.x - b.x) < r * 3) { const x = Math.min(a.x, b.x), z = Math.max(a.x + a.w, b.x + b.w); a.x = b.x = x; a.w = b.w = z - x; } }
    ctx.beginPath(); const n = rows.length, q = (i) => rows[i].x + rows[i].w; ctx.moveTo(rows[0].x + r, rows[0].y); ctx.arcTo(q(0), rows[0].y, q(0), rows[0].y + r, r);
    for (let i = 0; i < n - 1; i++) { const y = rows[i + 1].y, d = q(i + 1) - q(i); if (Math.abs(d) < .5) continue; const rr2 = Math.min(r, Math.abs(d) / 2), sg = Math.sign(d); ctx.arcTo(q(i), y, q(i) + sg * rr2, y, rr2); ctx.arcTo(q(i + 1), y, q(i + 1), y + rr2, rr2); }
    const L = rows[n - 1], b = L.y + L.h; ctx.arcTo(q(n - 1), b, q(n - 1) - r, b, r); ctx.arcTo(L.x, b, L.x, b - r, r);
    for (let i = n - 1; i > 0; i--) { const y = rows[i].y, d = rows[i - 1].x - rows[i].x; if (Math.abs(d) < .5) continue; const rr2 = Math.min(r, Math.abs(d) / 2), sg = Math.sign(d); ctx.arcTo(rows[i].x, y, rows[i].x + sg * rr2, y, rr2); ctx.arcTo(rows[i - 1].x, y, rows[i - 1].x, y - rr2, rr2); }
    ctx.arcTo(rows[0].x, rows[0].y, rows[0].x + r, rows[0].y, r); ctx.closePath(); ctx.fill();
  };
  const seal = (ctx, x, y, d) => { ctx.save(); ctx.translate(x + d / 2, y + d / 2); ctx.fillStyle = "#1F5FF0"; ctx.beginPath(); for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2, r = (d / 2) * (.93 + .07 * Math.cos(a * 12)); ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = d * .095; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(-d * .2, d * .02); ctx.lineTo(-d * .05, d * .16); ctx.lineTo(d * .2, -d * .13); ctx.stroke(); ctx.restore(); };
  const D = {
    txt: (ctx, e, r) => {
      const f = r.f, b = e.box, al = e.al || "l"; if (e.sd && !b) { ctx.shadowColor = `rgba(0,0,0,${e.sd})`; ctx.shadowBlur = Math.max(8, e.s * .28) * ctx.getTransform().a; ctx.shadowOffsetY = 2; }
      if (!b) return drawText(ctx, e, f, r.x, r.y, r.w, al);
      const px = b.px || 0, py = b.py || 0, cx = al === "c" ? r.x + r.w / 2 : 0; ctx.fillStyle = b.c || "#fff";
      if (b.m === "linha") { const lh = e.lh * f.k; let y = r.y + py; const rows = []; f.lines.forEach((l) => { if (l.ws.length) rows.push({ x: (al === "c" ? cx - l.w / 2 : al === "r" ? r.x + r.w - px - l.w : r.x + px) - px, w: l.w + 2 * px, y: y, h: lh }); y += l.ws.length ? lh : e.pg || lh; }); if (rows.length) { rows[0].y -= py; rows[0].h += py; rows[rows.length - 1].h += py; steps(ctx, rows, b.r || 10); } }
      else { const w = b.full ? r.w : f.w + 2 * px, x = b.full ? r.x : al === "c" ? cx - w / 2 : al === "r" ? r.x + r.w - w : r.x; rr(ctx, x, r.y, w, r.h, b.r || 0); ctx.fill(); }
      drawText(ctx, e, f, r.x + px, r.y + py, r.w - 2 * px, al);
    },
    fit3: (ctx, e, r) => { r.L.forEach((l) => { const q = Object.assign({ t: "txt", text: l.t, w: 9999, lh: l.sz, bal: false }, l.st, { s: l.sz, lh: l.sz }); const f = flow(mctx, q); drawText(ctx, q, f, r.x + (r.w - f.w) / 2, r.y + l.y, f.w, "l"); }); },
    box: (ctx, e, r) => { ctx.fillStyle = fillOf(ctx, e.c || "#fff", r.x, r.y, r.w, r.h); if (e.sh) { ctx.shadowColor = "rgba(0,0,0,.18)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14; } rr(ctx, r.x, r.y, r.w, r.h, e.r || 0); ctx.fill(); },
    img: (ctx, e, r) => {
      const im = gray(got(e.src), e.pb); ctx.save();
      if (e.sh) { ctx.save(); ctx.shadowColor = "rgba(0,0,0,.3)"; ctx.shadowBlur = 34; ctx.shadowOffsetY = 14; ctx.fillStyle = "#888"; rr(ctx, r.x, r.y, r.w, r.h, e.r || 0); ctx.fill(); ctx.restore(); }
      if (e.r) { rr(ctx, r.x, r.y, r.w, r.h, e.r); ctx.clip(); } else { ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); if (!e.livre) ctx.clip(); }
      if (im && (e.fd || e.fu)) { const q = document.createElement("canvas"), K = Math.min(2, Math.abs(ctx.getTransform().a) || 1); q.width = Math.ceil(r.w * K); q.height = Math.ceil(r.h * K); const x = q.getContext("2d"); x.scale(K, K); cover(x, im, 0, 0, r.w, r.h, e); x.globalCompositeOperation = "destination-in"; const g = x.createLinearGradient(0, 0, 0, r.h), a = (e.fu || 0) / r.h, b = 1 - (e.fd || 0) / r.h; for (let i = 0; i <= 6; i++) { const t = i / 6, v = t * t * (3 - 2 * t); if (e.fu) g.addColorStop(Math.min(1, a * t), `rgba(0,0,0,${v})`); if (e.fd) g.addColorStop(Math.min(1, b + (1 - b) * t), `rgba(0,0,0,${1 - v})`); } x.fillStyle = g; x.fillRect(0, 0, r.w, r.h); ctx.drawImage(q, r.x, r.y, r.w, r.h); }
      else if (im) { if (e.bl) ctx.globalCompositeOperation = e.bl; cover(ctx, im, r.x, r.y, r.w, r.h, e); } else { ctx.fillStyle = "rgba(125,125,125,.28)"; ctx.fillRect(r.x, r.y, r.w, r.h); }
      ctx.restore(); if (e.bd) { ctx.save(); ctx.strokeStyle = e.bc || "#fff"; ctx.lineWidth = e.bd; rr(ctx, r.x, r.y, r.w, r.h, e.r || 0); ctx.stroke(); ctx.restore(); }
    },
    pol: (ctx, e, r) => { // polaroide do Ian: moldura creme, foto com grão e poeira
      const k = r.w / 568, im = gray(got(e.src), e.pb), dust = got("img/ian/poeira.jpg"), px = r.x + 22 * k, py = r.y + 22 * k, pw = r.w - 44 * k, ph = r.h - 82 * k;
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.24)"; ctx.shadowBlur = 26 * k; ctx.shadowOffsetX = 9 * k; ctx.shadowOffsetY = 15 * k; ctx.fillStyle = e.c || "#F1EDE7"; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip(); if (im) cover(ctx, im, px, py, pw, ph, e); else { ctx.fillStyle = "#26231F"; ctx.fillRect(px, py, pw, ph); }
      if (dust) { ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = .62; ctx.drawImage(dust, px - 40, py - 30, pw * 1.5, ph * 1.12); ctx.globalAlpha = 1; } ctx.globalCompositeOperation = "soft-light"; ctx.fillStyle = "rgba(198,170,140,.22)"; ctx.fillRect(px, py, pw, ph); ctx.restore();
    },
    rab: (ctx, e, r) => { // três interrogações riscadas à mão
      ctx.save(); ctx.translate(r.x, r.y); ctx.scale(r.w / 300, r.h / 200); ctx.strokeStyle = e.c || "#1b1a18"; ctx.lineWidth = e.lw || 6; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.globalAlpha *= e.a || .3;
      [0, 100, 196].forEach((x, i) => { ctx.save(); ctx.translate(x, i * 6); ctx.rotate(-.06 + i * .07); ctx.beginPath(); ctx.moveTo(8, 58); ctx.bezierCurveTo(-6, 18, 34, -6, 62, 8); ctx.bezierCurveTo(98, 28, 74, 74, 46, 92); ctx.bezierCurveTo(28, 106, 32, 124, 38, 138); ctx.stroke(); ctx.beginPath(); ctx.arc(42, 172, 4, 0, 7); ctx.stroke(); ctx.restore(); }); ctx.restore();
    },
    stk: (ctx, e, r) => { // adesivo de pergunta do Instagram
      if (e.sh || e.v) { ctx.save(); ctx.shadowColor = "rgba(0,0,0,.26)"; ctx.shadowBlur = 46; ctx.shadowOffsetY = 16; ctx.fillStyle = "#fff"; const q = r.w / 890; ctx.beginPath(); ctx.roundRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6, e.v === "aba" ? [72 * q, 72 * q, 10 * q, 10 * q] : 38 * q); ctx.fill(); ctx.restore(); }
      if (e.v) {
        const z = r.w / 890, DK = e.ch || "#22262B", hd = stkHead(e, r.w), bd = stkBody(e, r.w), R = (e.v === "limpo" ? 46 : 38) * z; ctx.save();
        if (e.v === "aba") { ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, [66 * z, 66 * z, 10 * z, 10 * z]); } else rr(ctx, r.x, r.y, r.w, r.h, R); ctx.clip(); ctx.fillStyle = e.cf || "#fff"; ctx.fillRect(r.x, r.y, r.w, r.h);
        if (e.v === "aba") { ctx.fillStyle = DK; ctx.fillRect(r.x, r.y, r.w, r.hh); } if (e.v === "cartao") { ctx.fillStyle = DK; ctx.fillRect(r.x, r.y + r.h - 128 * z, r.w, 128 * z); } ctx.restore();
        if (e.v === "aba") { drawText(ctx, Object.assign(hd, { c: "#fff" }), r.q1, r.x + 60 * z, r.y + (r.hh - r.q1.h) / 2, hd.w, "c"); drawText(ctx, Object.assign(bd, { c: e.ct || "#111" }), r.q2, r.x + 65 * z, r.y + r.hh + 62 * z, bd.w, "c"); }
        else if (e.v === "limpo") drawText(ctx, Object.assign(bd, { c: e.ct || "#16181B" }), r.q2, r.x + 55 * z, r.y + 52 * z, bd.w, e.al || "l");
        else { ctx.fillStyle = "#D7DADE"; ctx.beginPath(); ctx.arc(r.x + 96 * z, r.y + 92 * z, 46 * z, 0, 7); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = "#F4F5F6"; ctx.beginPath(); ctx.arc(r.x + 96 * z, r.y + 80 * z, 18 * z, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(r.x + 96 * z, r.y + 134 * z, 34 * z, 30 * z, 0, 0, 7); ctx.fill(); ctx.restore();
          drawText(ctx, Object.assign(bd, { c: e.ct || "#1B1E22" }), r.q2, r.x + 50 * z, r.y + r.hh + 8 * z, bd.w, "l"); const y = r.y + r.h - 64 * z; plain(ctx); ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.font = `500 ${46 * z}px ${A.fam("sf")}`; ctx.fillText(e.head || "Responder", r.x + 50 * z, y + 2 * z); ctx.strokeStyle = "#fff"; ctx.lineWidth = 6 * z; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(r.x + r.w - 78 * z, y - 17 * z); ctx.lineTo(r.x + r.w - 60 * z, y); ctx.lineTo(r.x + r.w - 78 * z, y + 17 * z); ctx.stroke(); }
        return;
      }
      const z = r.w / 890, R = 29 * z; ctx.save(); rr(ctx, r.x, r.y, r.w, r.h, R); ctx.clip(); ctx.fillStyle = "#fff"; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.fillStyle = "#22262B"; ctx.fillRect(r.x, r.y, r.w, r.hh); ctx.restore();
      const h = stkHead(e, r.w), b = stkBody(e, r.w); drawText(ctx, Object.assign(h, { c: "#fff" }), r.q1, r.x + 75 * z, r.y + (r.hh - r.q1.h) / 2, h.w, "c"); drawText(ctx, Object.assign(b, { c: "#262A2F" }), r.q2, r.x + 42 * z, r.y + r.hh + (r.h - r.hh - r.q2.h) / 2, b.w, "c");
    },
    perf: (ctx, e, r) => {
      const k = e.k || 1, im = got(e.src), d = 79 * k, c = e.c || "#000"; let x = r.x + 92 * k; plain(ctx);
      ctx.save(); ctx.beginPath(); ctx.arc(r.x + d / 2, r.y + d / 2, d / 2, 0, 7); ctx.clip(); ctx.fillStyle = "#D2D6DC"; ctx.fillRect(r.x, r.y, d, d); if (im) cover(ctx, im, r.x, r.y, d, d, {}); ctx.restore();
      ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; ctx.fillStyle = c; ctx.font = perfFont(k, "nome"); ctx.fillText(e.nome || "", x, r.y + 40 * k); const w = ctx.measureText(e.nome || "").width; if (e.selo !== false) seal(ctx, x + w + 5 * k, r.y + 22 * k, 21 * k); ctx.font = perfFont(k, "arr"); ctx.fillText(e.arroba || "", x, r.y + 65 * k);
      if (e.d1) { x += w + 51 * k; ctx.fillStyle = "#346288"; ctx.fillRect(x, r.y + 23 * k, 1.3 * k, 43 * k); x += 20 * k; ctx.fillStyle = c === "#000" ? "#222" : c; ctx.font = perfFont(k, "a"); ctx.fillText(e.d1, x, r.y + 47 * k); ctx.font = perfFont(k, "b"); ctx.fillText(e.d2 || "", x, r.y + 66.5 * k); }
    }
  };
  A.H = (s, info) => s.H || (info && info.tall ? 1920 : 1350);
  A.paint = (ctx, W, H, s) => {
    const b = s.bg || {}; ctx.save(); ctx.fillStyle = b.c || "#fff"; ctx.fillRect(0, 0, W, H);
    const tx = got(b.tex); if (tx) ctx.drawImage(tx, 0, 0, W, Math.max(H, (W * tx.naturalHeight) / tx.naturalWidth));
    const im = gray(got(b.src), b.pb); if (im && b.blur) { const n = Math.max(10, Math.round(90 - 76 * b.blur)), q = document.createElement("canvas"); q.width = n; q.height = Math.round((n * H) / W); const x = q.getContext("2d"); x.imageSmoothingQuality = "high"; cover(x, im, 0, 0, q.width, q.height, b); const q2 = document.createElement("canvas"); q2.width = n * 4; q2.height = q.height * 4; const x2 = q2.getContext("2d"); x2.imageSmoothingQuality = "high"; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { x2.globalAlpha = 1 / ((i + 3) * 7 + j + 4); x2.drawImage(q, i * 1.6, j * 1.6, q2.width, q2.height); } ctx.drawImage(q2, -30, -30, W + 60, H + 60); } else if (im) cover(ctx, im, 0, b.y0 || 0, W, (b.y1 || H) - (b.y0 || 0), b); else if (b.src !== undefined && !tx) { ctx.fillStyle = "rgba(120,120,120,.25)"; ctx.fillRect(0, 0, W, H); }
    if (b.som) { const g = ctx.createLinearGradient(0, H * (b.som[1] || .5), 0, H); for (let i = 0; i <= 8; i++) { const t = i / 8; g.addColorStop(t, BR.rgba(b.som[0], (b.som[2] || .96) * t * t * (3 - 2 * t))); } ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (b.veu) { ctx.fillStyle = b.veu; ctx.fillRect(0, 0, W, H); }
    const R = A.layout(s);
    (s.els || []).forEach((e) => { const r = R[e.id]; if (!D[e.t] || e.hid) return; ctx.save(); ctx.globalAlpha = e.op == null ? 1 : e.op; if (r.rot) { ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.rotate((r.rot * Math.PI) / 180); ctx.translate(-r.x - r.w / 2, -r.y - r.h / 2); } D[e.t](ctx, e, r); ctx.restore(); });
    ctx.restore(); return R;
  };
  A.render = async (cv, s, b, info, width) => {
    const tick = (cv._t = (cv._t || 0) + 1); if (!s.els && window.KIT) s = KIT.norm(s, b && b._p, info);
    await Promise.all([A.fonts(), ...A.srcs(s).map(A.img)]); if (cv._t !== tick) return;
    const H = A.H(s, info), k = width / 1080; if (cv.width !== Math.round(width)) cv.width = Math.round(width); if (cv.height !== Math.round(H * k)) cv.height = Math.round(H * k);
    const ctx = cv.getContext("2d"); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.imageSmoothingQuality = "high"; cv._R = A.paint(ctx, 1080, H, s); cv.classList.add("on");
  };
  // qual elemento está embaixo do ponteiro
  A.hit = (s, R, x, y) => { const l = s.els || []; for (let i = l.length - 1; i >= 0; i--) { const e = l[i], r = R[e.id]; if (!r || e.hid) continue; let px = x, py = y; if (r.rot) { const a = (-r.rot * Math.PI) / 180, cx = r.x + r.w / 2, cy = r.y + r.h / 2, dx = x - cx, dy = y - cy; px = cx + dx * Math.cos(a) - dy * Math.sin(a); py = cy + dx * Math.sin(a) + dy * Math.cos(a); } const m = e.t === "txt" ? 8 : 0; if (px >= r.x - m && px <= r.x + r.w + m && py >= r.y - m && py <= r.y + r.h + m) return e; } return null; };

  // ---------- zip simples (sem compressão), para baixar todos os slides de uma vez ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc = (u) => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  A.zip = async (files) => {
    const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
    for (const f of files) {
      const u = new Uint8Array(await f.blob.arrayBuffer()), n = enc.encode(f.name), c = crc(u);
      const head = (sig, extra) => { const d = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let p = 0; const s = (v) => { d.setUint16(p, v, true); p += 2; }, l = (v) => { d.setUint32(p, v, true); p += 4; }; l(sig); if (extra) s(20); s(20); s(0x0800); s(0); s(0); s(33); l(c); l(u.length); l(u.length); s(n.length); s(0); if (extra) { s(0); s(0); s(0); l(0); l(off); } return new Uint8Array(d.buffer); };
      dir.push(head(0x02014b50, true), n); const h = head(0x04034b50); parts.push(h, n, u); off += h.length + n.length + u.length;
    }
    const dl = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dl, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...dir, new Uint8Array(e.buffer)], { type: "application/zip" });
  };
  window.A = A;
})();
