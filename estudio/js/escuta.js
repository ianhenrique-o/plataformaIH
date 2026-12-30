/* Transcrição da fala no portal: só o som vai para o Groq (Whisper large v3, chave grátis de quem usa) e volta com o tempo de cada palavra. */
(function () {
  const SR = 16000, URLG = "https://api.groq.com/openai/v1/audio/transcriptions";
  const nor = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  const wav = (x) => { const b = new ArrayBuffer(44 + x.length * 2), v = new DataView(b), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); s(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, x.length * 2, true); for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true); return new Blob([b], { type: "audio/wav" }); };
  // blocos de até 10 minutos, separados no ponto mais silencioso
  const blocos = (x, max = 600) => { const o = []; let a = 0; while (a < x.length) { let b = Math.min(x.length, a + max * SR); if (b < x.length) { let m = 1e9, at = b; for (let p = b - 20 * SR; p < b - 1600; p += 400) { let s = 0; for (let i = 0; i < 1600; i += 4) s += Math.abs(x[p + i]); if (s < m) { m = s; at = p + 800; } } b = at; } o.push([a, b]); a = b; } return o; };
  // o tempo vem sem pontuação; o texto corrido traz a escrita certa
  const junta = (ws, texto) => { const t = String(texto || "").split(/\s+/).filter(Boolean); let j = 0; return ws.map((w) => { const n = nor(w.w); let q = w.w; for (let k = j; k < Math.min(t.length, j + 6); k++) if (nor(t[k]) === n) { q = t[k]; j = k + 1; break; } return Object.assign({}, w, { w: q }); }); };
  // encosta o começo e o fim de cada palavra na voz de verdade
  const encosta = (ws, env, h = .02, lim = 14) => ws.map((w, i) => {
    let a = w.a, b = w.b; const v = (t) => env[Math.max(0, Math.min(env.length - 1, Math.floor(t / h)))] || 0, ant = i ? ws[i - 1].b : 0, dep = i < ws.length - 1 ? ws[i + 1].a : env.length * h;
    const seg = []; let on = -1, q = 0; for (let t = a; t < b + h / 2; t += h) { if (v(t) >= lim && t < b) { if (on < 0) on = t; q = 0; } else if (on >= 0 && (++q * h > .1 || t >= b)) { seg.push([on, Math.min(b, t - (q - 1) * h)]); on = -1; q = 0; } } if (on >= 0) seg.push([on, b]);
    const dur = .12 + nor(w.w).length * .075, k = seg.findIndex((z) => z[1] - z[0] >= Math.min(.1, dur * .35)); if (k >= 0 && /[.?!]$/.test(w.w) && seg[k][0] - a > .6) b = Math.min(b, a + dur); else if (k >= 0) { a = seg[k][0]; b = seg[k][1]; for (let j = k + 1; j < seg.length && seg[j][0] - b < .3 && b - a < dur * .8; j++) b = seg[j][1]; }
    while (b + h < dep && v(b) >= lim && b < w.b + .3) b += h; while (a - h > ant && v(a - h) >= lim && a > w.a - .2) a -= h;
    return Object.assign({}, w, { a, b: Math.max(b, a + .06) });
  });
  const ESCUTA = { wav, blocos, junta, encosta };
  ESCUTA.ouve = async (x, env, key, prog) => {
    if (!key) throw new Error("Falta a chave grátis do Groq, que transcreve a sua fala. Cole a chave em Configurações, no portal, e volte aqui");
    const bl = blocos(x), out = []; prog && prog(0);
    for (let i = 0; i < bl.length; i++) {
      const [a, b] = bl[i], f = new FormData(); f.append("file", wav(x.subarray(a, b)), "fala.wav"); f.append("model", "whisper-large-v3"); f.append("language", "pt"); f.append("temperature", "0"); f.append("response_format", "verbose_json"); f.append("timestamp_granularities[]", "word"); f.append("timestamp_granularities[]", "segment");
      f.append("prompt", "Transcrição literal da gravação bruta, com repetições, hesitações e recomeços: é, eu, eu acho que, ã, deixa eu repetir.");
      let r; try { r = await fetch(URLG, { method: "POST", headers: { Authorization: "Bearer " + key }, body: f }); } catch (e) { throw new Error("Não consegui falar com o Groq para transcrever. Confira a internet e tente de novo"); }
      if (!r.ok) throw new Error(r.status === 401 ? "A chave do Groq não foi aceita. Confira em Configurações, no portal" : r.status === 429 ? "O limite grátis de transcrição do Groq acabou por agora. Tente de novo mais tarde" : `O Groq não conseguiu transcrever este áudio (erro ${r.status})`);
      const j = await r.json(), ws = (j.words || []).map((w) => ({ w: String(w.word || "").trim(), a: +w.start + a / SR, b: +w.end + a / SR })).filter((w) => w.w && isFinite(w.a) && isFinite(w.b)); out.push(...junta(ws, j.text)); prog && prog((i + 1) / bl.length);
    }
    return encosta(out, env);
  };
  window.ESCUTA = ESCUTA;
})();
