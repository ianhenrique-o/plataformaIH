/* Pente fino: confere o texto com as regras do Ian, sem IA e na hora. */
(function () {
  const STOP = new Set("para como mais quando porque pela pelo esse essa isso este esta você voce dele dela seus suas também tambem muito cada todo toda sobre ainda depois antes onde entre então entao mesmo mesma está estao estão foram seria fazer nosso nossa minha aquela aquele algum alguma".split(" "));
  const words = (t) => A.strip(t).split(/\s+/).filter(Boolean);
  const F = {};
  F.secs = (t) => Math.round(words(t).length / 2.55); // cerca de 153 palavras por minuto
  F.repeats = (t) => {
    const w = words(t).map((x) => x.toLowerCase().replace(/[^\p{L}]/gu, "")), hit = {};
    w.forEach((x, i) => { if (x.length < 5 || STOP.has(x)) return; let c = 0; for (let j = Math.max(0, i - 9); j <= i; j++) if (w[j] === x) c++; if (c >= 3) hit[x] = c; });
    return Object.keys(hit);
  };
  const common = (label, t, out, at) => {
    if (/[—–]/.test(t)) out.push({ at, bad: `${label} tem travessão` });
    if (/[a-zà-ú]\s*:\s+[a-zà-ú]/i.test(t.replace(/lembre-se:/gi, ""))) out.push({ at, bad: `${label} tem dois pontos no meio da frase` });
    if (/\bnão (é|se trata|foi)\b[^.!?]{2,60}[,.]\s*(é|e sim|mas sim)\b/i.test(t)) out.push({ at, bad: `${label} usa o molde "não é isso, é aquilo"` });
    F.repeats(t).forEach((r) => out.push({ at, bad: `${label} repete "${r}" 3 vezes muito perto` }));
  };
  F.check = (x, p) => {
    const bad = [], ok = [], kind = App.kindOf(x), rules = (p.settings && p.settings.checks) || {};
    if (kind === "video") {
      const bl = App.blocosOf(x), full = bl.map((b) => b.t).join(" "), s = F.secs(full), hooks = bl.filter((b) => b.hook).length, lim = rules.maxSecs || 90;
      if (!full.trim()) return { bad: [{ bad: "O roteiro ainda está vazio" }], ok };
      hooks >= 3 ? ok.push(`${hooks} ganchos ao longo do vídeo`) : bad.push({ bad: `Só ${hooks} gancho${hooks === 1 ? "" : "s"} marcado${hooks === 1 ? "" : "s"}, o mínimo é 3` });
      s <= lim ? ok.push(`${s} segundos de fala, dentro do limite de ${lim}`) : bad.push({ bad: `${s} segundos de fala, passa do limite de ${lim}` });
      let run = 0, worst = 0; bl.forEach((b) => { if (b.hook) run = 0; else { run += F.secs(b.t); worst = Math.max(worst, run); } });
      if (worst > 30 && hooks) bad.push({ bad: `Tem um trecho de ${worst} segundos sem nenhum gancho` });
      bl.forEach((b, i) => common(`Trecho ${i + 1}`, b.t, bad, i));
    } else {
      const sl = App.slidesOf(x), cap = sl[0] || {}, t = A.strip(cap.titulo);
      if (!sl.some((s) => (s.titulo || s.corpo || "").trim())) return { bad: [{ bad: "Ainda não tem texto" }], ok };
      if (x.format === "carrossel") {
        words(t).length <= 12 ? ok.push(`Capa com ${words(t).length} palavras`) : bad.push({ at: 0, bad: `Capa com ${words(t).length} palavras, o limite é 12` });
        sl.length >= 6 && sl.length <= 9 ? ok.push(`${sl.length} slides`) : bad.push({ bad: `${sl.length} slides, o ideal fica entre 6 e 9` });
        sl.forEach((s, i) => { if (i && i < sl.length - 1 && !(s.corpo || "").trim()) bad.push({ at: i, bad: `Slide ${i + 1} está sem texto de apoio` }); });
      }
      (rules.coverWords || []).forEach((w) => { if (x.format === "carrossel") new RegExp(w, "i").test(t) ? ok.push(`Capa fala em "${w}"`) : bad.push({ at: 0, bad: `Capa sem a palavra "${w}"` }); });
      sl.forEach((s, i) => { common(sl.length > 1 ? `Slide ${i + 1}` : "O texto", `${s.titulo || ""}. ${s.corpo || ""}`, bad, i); if (words(s.corpo).length > (/longo|caixinha|oracao/.test(s.tpl || "") ? 110 : 48)) bad.push({ at: i, bad: `Slide ${i + 1} tem texto demais (${words(s.corpo).length} palavras)` }); });
    }
    (rules.avoid || []).forEach((w) => { if (w && new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "iu").test(M.contentText(x) + " " + App.slidesOf(x).map((s) => s.titulo + " " + s.corpo).join(" "))) bad.push({ bad: `Usa "${w}", que está na lista do que evitar` }); });
    if (!bad.some((b) => /travessão|dois pontos/.test(b.bad))) ok.push("Pontuação limpa");
    return { bad, ok };
  };
  window.FINO = F;
})();
