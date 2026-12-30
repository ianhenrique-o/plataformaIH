/* Editor da arte: tudo que está no slide pode ser clicado, arrastado, reescrito, trocado ou apagado. */
(function () {
  const E = { sel: null, hist: [], redo: [] }, e = U.esc, ic = (n, s) => U.icon(n, s || 16);
  const $ = (q, r) => (r || document).querySelector(q), $$ = (q, r) => [...(r || document).querySelectorAll(q)];
  const PAL = { ian: ["#0B0B0B", "#15192B", "#C96735", "#3C6F1B", "#F1EDE7", "#FF7F5E", "#C6DEAB"], fathima: ["#121A33", "#4A80DC", "#1788D7", "#2668A5", "#4497EC", "#FFFFFF", "#F1EDE7", "#000000"], tissi: ["#46543D", "#C96735", "#D3A23A", "#F1EDE7", "#FFFFFF", "#20241C"] };
  const pal = () => { const p = App.cur(), b = BR.of(p); return PAL[KIT.key(p)] || [b.accent, b.second, b.dark, b.paper, "#FFFFFF", "#111111"]; };
  const X = () => App.X(), cur = () => App.curSlide(X()), by = (s, id) => (s.els || []).find((z) => z.id === id);
  const NAME = { txt: "Texto", fit3: "Título em 3 linhas", img: "Foto", pol: "Polaroide", box: "Forma", rab: "Rabisco", stk: "Caixinha de pergunta", perf: "Perfil" };
  E.margem = () => { const t = App.kindOf(X()) === "video"; return { x: 90, t: t ? 250 : 90, b: t ? 340 : 90 }; };
  E.G = []; const HH = (s) => A.H(s, { tall: App.kindOf(X()) === "video" });
  const AI = { l: "M4 3v18M8 7h11v3.5H8zM8 13.5h7V17H8z", c: "M12 3v4M12 10.5v3M12 17v4M6 7h12v3.5H6zM8 13.5h8V17H8z", r: "M20 3v18M5 7h11v3.5H5zM9 13.5h7V17H9z", t: "M3 4h18M7 8h3.5v11H7zM13.5 8H17v7h-3.5z", m: "M3 12h4M10.500 12h3M17 12h4M7 6h3.5v12H7zM13.500 8H17v8h-3.5z", b: "M3 20h18M7 5h3.5v11H7zM13.500 9H17v7h-3.5z" }, svg = (d) => `<svg class="ic" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const NM = { l: "Jogar para a esquerda, na margem", c: "Centralizar na largura", r: "Jogar para a direita, na margem", t: "Subir até a margem", m: "Centralizar na altura", b: "Descer até a margem" };
  // barra em cima da arte: alinhar, duplicar, apagar, adicionar
  E.bar = () => { const s = cur(), el = E.sel && by(s, E.sel); return `<div class="abar" role="toolbar" aria-label="Alinhar na arte"><small>${el ? NAME[el.t] : "Todos os textos"}</small>${["l", "c", "r"].map((k) => `<button data-pos="${k}" title="${NM[k]}" aria-label="${NM[k]}">${svg(AI[k])}</button>`).join("")}<i></i>${["t", "m", "b"].map((k) => `<button data-pos="${k}" title="${NM[k]}" aria-label="${NM[k]}">${svg(AI[k])}</button>`).join("")}<i></i>${el ? `<button data-act="el-dup" title="Duplicar" aria-label="Duplicar">${ic("copy", 17)}</button><button data-act="el-del" title="Apagar" aria-label="Apagar">${ic("trash", 17)}</button>` : `<button data-add="txt" class="tx" title="Adicionar texto">Texto</button><button data-add="img" class="tx" title="Adicionar foto">Foto</button>`}</div>`; };
  E.bara = () => { const b = $("#abar"); if (b) b.innerHTML = E.bar(); };
  // move um elemento, ou a caixa com tudo que está dentro dela
  const mover = (s, id, dx, dy) => { const R = A.layout(s), z = by(s, id); if (!z) return; if (!dy) { if (z.wrap) z.wrap.forEach((i) => { const w = by(s, i); if (w) w.x += dx; }); z.x += dx; return; } if (z.wrap) { const g2 = z.wrap.slice(); free(s, "-"); g2.forEach((i) => { const w = by(s, i); if (!w) return; w.x += dx; if (!(w.after && g2.includes(w.after))) { w.y = R[i].y + dy; delete w.after; delete w.pe; } }); z.x += dx; if (!z.wrap.length) z.y = R[id].y + dy; return; } free(s, id); z.y = R[id].y + dy; z.x += dx; delete z.after; delete z.gap; delete z.pe; };
  const lado = (s, id, k) => {
    const M = E.margem(), z = by(s, id), R = A.layout(s), r = R[id], cx = (s.els || []).find((q) => q.wrap && q.wrap.includes(id)), full = z.box && z.box.full;
    if (z.t === "txt" && !full) { let a = M.x, w = 1080 - 2 * M.x; if (cx) { const q = R[cx.id], p = cx.pad || 40; a = q.x + p; w = q.w - 2 * p; } z.al = k; z.w = Math.min(z.w, w); z.x = k === "l" ? a : k === "r" ? a + w - z.w : a + (w - z.w) / 2; return; }
    if (z.t === "perf") { z.al = k === "c" ? "c" : "l"; z.x = k === "c" ? 540 : k === "l" ? M.x : 1080 - M.x - r.w; return; }
    const v = A.vis(z, r), x = v.w > 1080 - 2 * M.x || k === "c" ? 540 - v.w / 2 : k === "l" ? M.x : 1080 - M.x - v.w; mover(s, id, x - v.x, 0); if (z.t === "stk" && z.v === "limpo") z.al = k;
  };
  E.pos = (k) => {
    set((s) => {
      const M = E.margem(), H = HH(s); if (E.sel) { if (/[lcr]/.test(k)) return lado(s, E.sel, k); const r = A.layout(s)[E.sel], y = k === "t" ? M.t : k === "b" ? H - M.b - r.h : (H - r.h) / 2; return mover(s, E.sel, 0, y - r.y || .001); }
      const dentro = new Set((s.els || []).flatMap((z) => z.wrap || [])), l = s.els.filter((z) => (/txt|fit3|stk/.test(z.t) && !/topo|cta|assinatura/.test(z.role || "") && !dentro.has(z.id)) || (z.t === "box" && z.wrap && z.wrap.length)); if (!l.length) return;
      if (/[lcr]/.test(k)) { l.forEach((z) => { lado(s, z.id, k); if (z.wrap) z.wrap.forEach((i) => by(s, i) && by(s, i).t === "txt" && lado(s, i, k)); }); return; }
      const R = A.layout(s), y0 = Math.min(...l.map((z) => R[z.id].y)), y1 = Math.max(...l.map((z) => R[z.id].y + R[z.id].h)), dy = (k === "t" ? M.t : k === "b" ? H - M.b - (y1 - y0) : (H - y1 + y0) / 2) - y0; free(s, "-"); const ids = new Set(l.flatMap((z) => [z.id, ...(z.wrap || [])])); s.els.forEach((z) => { if (!ids.has(z.id) || z.wrap || (z.after && ids.has(z.after))) return; z.y = R[z.id].y + dy; delete z.after; delete z.pe; });
    }, { panel: 1 });
  };
  E.reset = () => { E.sel = null; E.hist = []; E.redo = []; };

  // ---------- gravar com desfazer ----------
  let last = 0;
  const snap = (key) => { const now = Date.now(); if (key && key === E.key && now - last < 1200) { last = now; return; } E.key = key; last = now; E.hist.push(JSON.stringify(X().parts || {})); if (E.hist.length > 80) E.hist.shift(); E.redo = []; };
  const set = (fn, o) => { o = o || {}; if (!o.quiet) snap(o.key); App.setSlide((s) => { fn(s); KIT.sync(s); }); App.paintStage().then(E.over); App.paintFilm(App.S.sl); if (o.panel) E.panel(); App.refreshFino(); };
  E.set = set;
  E.undo = (back) => { const a = back ? E.redo : E.hist, b = back ? E.hist : E.redo; if (!a.length) return App.say(back ? "Nada para refazer." : "Nada para desfazer."); b.push(JSON.stringify(X().parts || {})); App.patch(X(), { parts: JSON.parse(a.pop()) }); E.key = null; App.render(); };

  const guias = () => { const s = cur(), H = HH(s); return E.G.map((q) => (q.x != null ? `<u class="gx ${q.f || ""}" style="left:${(q.x / 1080) * 100}%"></u>` : `<u class="gy ${q.f || ""}" style="top:${(q.y / H) * 100}%"></u>`)).join(""); };
  // ---------- contorno do que está selecionado ----------
  E.over = () => {
    const o = $("#ov"), cv = $("#cv"); if (!o || !cv || !cv._R) return; const s = cur(), r = E.sel && cv._R[E.sel], el = E.sel && by(s, E.sel); if (!r || !el) { o.innerHTML = ""; return; }
    const H = A.H(s, { tall: App.kindOf(X()) === "video" }); o.innerHTML = guias() + `<div class="bx" style="left:${(r.x / 1080) * 100}%;top:${(r.y / H) * 100}%;width:${(r.w / 1080) * 100}%;height:${(r.h / H) * 100}%;transform:rotate(${r.rot || 0}deg)">${el.wrap ? "" : `<i data-h="se"></i><i data-h="e"></i>`}${/img|pol|box|rab/.test(el.t) && !el.wrap ? `<i data-h="s"></i>` : ""}<i data-h="r"></i></div>`;
  };
  E.pick = (id, tab) => { E.sel = id; if (App.S.ptab !== "editar" && tab !== false) { App.S.ptab = "editar"; return App.render(); } E.over(); E.panel(); };

  // ---------- painel ----------
  const marks = `<div class="mk" aria-label="Destaques"><button data-mk="*" title="Cor de destaque">Cor</button><button data-mk="~" title="Segunda cor">Cor 2</button><button data-mk="**" title="Negrito"><b>Negrito</b></button><button data-mk="_" title="Letra manuscrita"><i>Manuscrita</i></button></div>`;
  const sw = (k, v, lab) => { const hx = /^#/.test(v || "") ? v.slice(0, 7) : /^rgba?/.test(v || "") ? "#" + v.match(/\d+/g).slice(0, 3).map((n) => (+n).toString(16).padStart(2, "0")).join("") : "#000000"; return `<div class="fl"><span>${lab}</span><div class="sws2">${pal().map((c) => `<button data-c="${k}" data-v="${c}" style="background:${c}" aria-label="${c}" aria-pressed="${hx.toLowerCase() === c.toLowerCase()}"></button>`).join("")}<label title="Outra cor"><input type="color" data-ci="${k}" value="${hx}"></label></div></div>`; };
  const rg = (k, v, a, z, st, lab, suf) => `<label class="rg"><span>${lab}</span><input type="range" data-r="${k}" min="${a}" max="${z}" step="${st}" value="${v}"><output>${Math.round(v * 100) / 100}${suf || ""}</output></label>`;
  const fotos = (now) => { const p = App.cur(), b = BR.of(p); return `<div class="fl"><span>Trocar a foto</span><div class="fotos">${b.photos.map((f) => `<button data-ef="${e(f)}" aria-pressed="${now === f}" aria-label="Usar esta foto"><img src="${e(App.urlOf(f))}" alt="" loading="lazy"></button>`).join("")}<button class="addf" data-act="el-up" aria-label="Enviar fotos">${ic("plus", 18)}</button></div></div>`; };
  const tools = (el) => `<div class="tl"><button data-act="el-up1" title="Trazer para a frente">Frente</button><button data-act="el-down" title="Mandar para trás">Trás</button><button data-act="el-dup">Duplicar</button><button data-act="el-del" class="del">Apagar</button></div>`;
  const one = (s, el) => {
    let h = `<div class="eh2"><button class="lnk" data-act="el-none">${ic("back", 13)} Todos os elementos</button><b>${NAME[el.t]}</b></div>`;
    if (el.t === "txt" || el.t === "fit3") {
      h += `<label class="fl"><span>${el.t === "fit3" ? "Uma linha por quebra" : "Texto"}</span><textarea data-k="text" id="el-text" rows="${Math.min(9, 3 + Math.floor((el.text || "").length / 60))}">${e(el.text || "")}</textarea></label>${el.t === "txt" ? marks : ""}<button class="btn wide sm" data-act="el-ia">${ic("sparkle", 15)} Reescrever só este texto</button>`;
      if (el.t === "txt") h += `<div class="two"><label class="fl"><span>Fonte</span><select data-k="f">${Object.entries(A.F).map(([k, f]) => `<option value="${k}" ${k === el.f ? "selected" : ""}>${f[0]}</option>`).join("")}</select></label><label class="fl"><span>Peso</span><select data-kn="w8">${[[300, "Leve"], [400, "Normal"], [500, "Médio"], [600, "Seminegrito"], [700, "Negrito"], [800, "Extra"]].map(([v, l]) => `<option value="${v}" ${v === (el.w8 || 400) ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
        ${rg("s", el.s, 14, 300, .5, "Tamanho")}
        <div class="fl"><span>Alinhar as linhas</span></div><div class="al" role="group" aria-label="Alinhar as linhas do texto">${[["l", "Esquerda"], ["c", "Centro"], ["r", "Direita"]].map(([v, l]) => `<button data-al="${v}" aria-pressed="${(el.al || "l") === v}">${l}</button>`).join("")}<button data-tg="up" aria-pressed="${!!el.up}">Maiúsculas</button></div>
        ${sw("c", el.c, "Cor do texto")}${sw("c1", el.c1 || el.c, "Cor de destaque")}
        <label class="ck"><input type="checkbox" data-bx ${el.box ? "checked" : ""}> Fundo atrás do texto</label>${el.box ? `${sw("box.c", el.box.c, "Cor do fundo")}<div class="al"><button data-bm="linha" aria-pressed="${el.box.m === "linha"}">Contorna as linhas</button><button data-bm="bloco" aria-pressed="${el.box.m !== "linha"}">Caixa reta</button></div>${rg("box.r", el.box.r || 0, 0, 40, 1, "Cantos")}${rg("box.px", el.box.px || 0, 0, 80, 1, "Margem")}` : ""}`;
    }
    if (el.t === "stk") h += `<label class="fl"><span>Convite do adesivo</span><input data-k="head" value="${e(el.head)}"></label><label class="fl"><span>Pergunta</span><textarea data-k="text" id="el-text" rows="3">${e(el.text)}</textarea></label>`;
    if (el.t === "perf") h += `<label class="fl"><span>Nome</span><input data-k="nome" value="${e(el.nome)}"></label><label class="fl"><span>Arroba</span><input data-k="arroba" value="${e(el.arroba)}"></label><div class="two"><label class="fl"><span>Série</span><input data-k="d1" value="${e(el.d1 || "")}" placeholder="Salmo"></label><label class="fl"><span>Complemento</span><input data-k="d2" value="${e(el.d2 || "")}" placeholder="da semana"></label></div>${rg("k", el.k || 1, .6, 2, .02, "Tamanho")}${sw("c", el.c || "#000000", "Cor")}`;
    if (el.t === "img" || el.t === "pol") h += `${fotos(el.src)}${rg("z", el.z || 1, 1, 3, .02, "Aproximar")}${rg("fx", el.fx == null ? .5 : el.fx, 0, 1, .01, "Horizontal")}${rg("fy", el.fy == null ? .3 : el.fy, 0, 1, .01, "Vertical")}<label class="ck"><input type="checkbox" data-tk="pb" ${el.pb ? "checked" : ""}> Preto e branco</label>${el.t === "img" ? rg("r", el.r || 0, 0, 200, 1, "Cantos") : ""}`;
    if (el.t === "box") h += `${sw("c", el.c, "Cor")}${rg("r", el.r || 0, 0, 120, 1, "Cantos")}${el.wrap ? rg("pad", el.pad || 40, 0, 120, 1, "Margem interna") : ""}`;
    if (el.t === "rab") h += `${sw("c", el.c || "#1b1a18", "Cor")}${rg("lw", el.lw || 4, 1, 16, .2, "Espessura")}${rg("a", el.a || .3, .05, 1, .05, "Força")}`;
    const fino = (el.t === "txt" ? rg("lh", el.lh, 14, 320, .5, "Entre linhas") + rg("tr", el.tr || 0, -.09, .3, .005, "Entre letras") + rg("w", el.w, 80, 1080, 2, "Largura") + rg("sd", el.sd || 0, 0, 1, .05, "Sombra") : "") + (/img/.test(el.t) ? rg("fd", el.fd || 0, 0, 800, 10, "Sumir embaixo") + rg("fu", el.fu || 0, 0, 800, 10, "Sumir em cima") + rg("bd", el.bd || 0, 0, 30, 1, "Moldura") : "");
    if (el.t === "stk") h += `<div class="fl"><span>Formato do adesivo</span></div><div class="al">${[["", "Instagram"], ["cartao", "Cartão"], ["aba", "Aba"], ["limpo", "Limpo"]].map(([v, l]) => `<button data-stv="${v}" aria-pressed="${(el.v || "") === v}">${l}</button>`).join("")}</div>${rg("w", el.w, 300, 1000, 2, "Tamanho")}`;
    return h + `<details class="mais" ${E.fino ? "open" : ""}><summary>Ajustes finos</summary>${fino}` + rg("op", el.op == null ? 1 : el.op, 0, 1, .02, "Opacidade") + (/perf|stk/.test(el.t) ? "" : rg("rot", el.rot || 0, -45, 45, .5, "Girar", "°")) + "</details>" + tools(el);
  };
  const all = (s) => {
    const bg = s.bg || {}, od = { titulo: 0, corpo: 1, antes: 2, cta: 3 }, rk = (z) => (z.t === "stk" ? 0 : od[z.role] == null ? 4 : od[z.role]), tx = (s.els || []).filter((z) => /txt|fit3|stk/.test(z.t)).sort((a, b) => rk(a) - rk(b)), ot = (s.els || []).filter((z) => !/txt|fit3|stk/.test(z.t)); const L = { titulo: "Título", corpo: "Texto", antes: "Apoio", cta: "Chamada", topo: "Cabeçalho", assinatura: "Assinatura" };
    return `${tx.map((z) => `${z.t === "stk" ? `<label class="fl qk"><span>Pergunta <button data-el="${z.id}">Ajustar</button></span><textarea data-q="${z.id}" rows="2">${e(z.text || "")}</textarea></label>` : `<label class="fl qk"><span>${L[z.role] || "Texto"} <button data-el="${z.id}">Ajustar</button></span><textarea data-q="${z.id}" rows="${Math.min(7, 1 + Math.ceil((z.text || "").length / 44))}">${e(z.text || "")}</textarea></label>`}`).join("")}
      ${marks}
      <button class="btn pri wide" data-act="ia-write">${ic("sparkle", 16)} ${tx.some((q) => q.role === "titulo" && (q.text || "").trim()) ? "Escrever outra versão completa" : "Escrever o conteúdo completo"}</button>
      ${bg.src !== undefined ? fotos(bg.src) + rg("bg.z", bg.z || 1, 1, 3, .02, "Aproximar") + rg("bg.fx", bg.fx == null ? .5 : bg.fx, 0, 1, .01, "Horizontal") + rg("bg.fy", bg.fy == null ? .3 : bg.fy, 0, 1, .01, "Vertical") + `<label class="ck"><input type="checkbox" data-tk="bg.pb" ${bg.pb ? "checked" : ""}> Preto e branco</label>` : sw("bg.c", bg.c, "Cor do fundo")}
      <div class="fl"><span>Outros elementos</span><div class="chips2">${ot.map((z) => `<button data-el="${z.id}">${NAME[z.t]}</button>`).join("")}</div></div>
      <div class="fl"><span>Adicionar</span><div class="chips2 ad">${[["txt", "Texto"], ["cx", "Texto com fundo"], ["img", "Foto"], ["pol", "Polaroide"], ["box", "Forma"], ["perf", "Perfil"], ["stk", "Caixinha"], ["rab", "Rabisco"]].map(([k, l]) => `<button data-add="${k}">${ic("plus", 12)} ${l}</button>`).join("")}</div></div>`;
  };
  E.html = () => { const s = cur(), el = E.sel && by(s, E.sel); return `<div class="edp">${el ? one(s, el) : all(s)}</div>`; };
  E.panel = () => { E.bara(); const p = $(".panel .pb"); if (p && App.S.ptab === "editar") { const y = $(".panel").scrollTop; p.innerHTML = E.html(); if (!E.sel) $(".panel").scrollTop = y; } };

  // ---------- mudanças vindas do painel ----------
  const put = (o, path, v) => { const [a, b] = path.split("."); if (b) o[a] = Object.assign({}, o[a], { [b]: v }); else o[a] = v; };
  const target = (s, k) => (k.startsWith("bg.") ? [s, k] : [by(s, E.sel), k]);
  const chg = (k, v, o) => set((s) => { const [t, kk] = target(s, k); if (!t) return; if (kk === "s" && t.t === "txt") { t.lh = +((t.lh / t.s) * v).toFixed(1); if (t.s2) t.s2 = +((t.s2 / t.s) * v).toFixed(1); delete t.fit; delete t.max; } if ((kk === "c" || kk === "box.c") && /^rgba/.test((kk === "c" ? t.c : (t.box || {}).c) || "")) { const a = (kk === "c" ? t.c : t.box.c).match(/[\d.]+\)$/)[0].slice(0, -1); v = BR.rgba(v, a); } put(t, kk, v); }, o);
  document.addEventListener("toggle", (ev) => { if (ev.target.matches && ev.target.matches(".mais")) E.fino = ev.target.open; }, true);
  document.addEventListener("input", (ev) => {
    const t = ev.target, d = t.dataset; if (!t.closest(".edp,#ov")) return; ev.stopImmediatePropagation();
    if (d.q) return set((s) => { by(s, d.q).text = t.value; }, { key: "q" + d.q });
    if (d.k && t.tagName !== "SELECT") return chg(d.k, t.value, { key: d.k + E.sel });
    if (d.r) { t.nextElementSibling.textContent = Math.round(t.value * 100) / 100 + (d.r === "rot" ? "°" : ""); return chg(d.r, +t.value, { key: d.r + E.sel }); }
    if (d.ci) return chg(d.ci, t.value, { key: d.ci + E.sel });
  }, true);
  document.addEventListener("change", (ev) => {
    const t = ev.target, d = t.dataset; if (!t.closest(".edp")) return; ev.stopImmediatePropagation();
    if (t.tagName === "SELECT") return chg(d.k || d.kn, d.kn ? +t.value : t.value, { panel: 1 });
    if (d.tk) return chg(d.tk, t.checked ? 1 : 0);
    if (d.bx != null) return set((s) => { const z = by(s, E.sel); if (t.checked) z.box = { m: "linha", c: "#FFFFFF", px: 18, py: 9, r: 10 }; else delete z.box; }, { panel: 1 });
  }, true);
  let lastTa = null;
  document.addEventListener("focusin", (ev) => { if (ev.target.matches && ev.target.matches(".edp textarea,#ov textarea")) lastTa = ev.target; });
  document.addEventListener("mousedown", (ev) => { if (ev.target.closest && ev.target.closest("[data-mk]")) ev.preventDefault(); });
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest && ev.target.closest("[data-el],[data-mk],[data-c],[data-ef],[data-al],[data-tg],[data-bm],[data-add],[data-pos],[data-stv]"); if (!t || !t.closest(".edp,#abar")) return; const d = t.dataset; ev.preventDefault(); ev.stopImmediatePropagation();
    if (d.pos) return E.pos(d.pos); if (d.stv != null) return set((s) => { by(s, E.sel).v = d.stv; }, { panel: 1 });
    if (d.el) return E.pick(d.el);
    if (d.mk) { const a = lastTa && lastTa.isConnected ? lastTa : $("#el-text"); if (!a) return; const i = a.selectionStart, j = a.selectionEnd; if (i === j) return App.say("Selecione no texto as palavras que quer destacar."); const v = a.value, m = d.mk, q = v.slice(i, j); const clean = q.split(m).join(""); a.value = q !== clean ? v.slice(0, i) + clean + v.slice(j) : v.slice(i - m.length, i) === m && v.slice(j, j + m.length) === m ? v.slice(0, i - m.length) + q + v.slice(j + m.length) : v.slice(0, i) + m + q + m + v.slice(j); a.focus(); return a.dispatchEvent(new Event("input", { bubbles: true })); }
    if (d.c) return chg(d.c, d.v, { panel: 1 });
    if (d.ef) return set((s) => { const z = by(s, E.sel); if (z) Object.assign(z, { src: d.ef }); else KIT.setFoto(s, d.ef); }, { panel: 1 });
    if (d.al) return chg("al", d.al, { panel: 1 });
    if (d.tg) return set((s) => { const z = by(s, E.sel); z[d.tg] = !z[d.tg]; }, { panel: 1 });
    if (d.bm) return chg("box.m", d.bm, { panel: 1 });
    if (d.add) return add(d.add);
  }, true);
  const add = (k, src) => {
    const p = App.cur(), b = BR.of(p), c = pal(), y = 560, fnt = { ian: "sora", fathima: "montserrat", tissi: "sora" }[KIT.key(p)] || "figtree"; let z;
    if (k === "txt") z = KIT.el("txt", { text: "Escreva aqui", x: 140, y, w: 800, f: fnt, w8: 700, s: 48, lh: 58, c: c[0], c1: c[1], al: "l", bal: false });
    if (k === "cx") z = KIT.el("txt", { text: "Escreva aqui", x: 140, y, w: 800, f: fnt, w8: 600, s: 40, lh: 52, c: "#141414", c1: c[1], al: "c", bal: false, box: { m: "linha", c: "#FFFFFF", px: 20, py: 9, r: 10 } });
    if (k === "img") z = KIT.el("img", { x: 190, y: 380, w: 700, h: 520, r: 24, src: b.photos[0] || "" });
    if (k === "pol") z = KIT.el("pol", { x: 270, y: 330, w: 540, h: 615, rot: 6, src: b.photos[0] || "" });
    if (k === "box") z = KIT.el("box", { x: 190, y, w: 700, h: 220, r: 26, c: c[1] });
    if (k === "perf") z = KIT.el("perf", { x: 540, y: 120, k: 1.2, al: "c", src: b.avatar, nome: p.client_name.replace(/^dra?\.?\s*/i, ""), arroba: p.instagram || "@perfil" });
    if (k === "stk") z = KIT.el("stk", { x: 95, y: 90, w: 890, head: "Mande a sua melhor pergunta 👇🏻", text: "a pergunta de quem segue" });
    if (k === "rab") z = KIT.el("rab", { x: 240, y: 300, w: 600, h: 420, lw: 4, a: .4 });
    set((s) => { s.els.push(z); }); E.pick(z.id);
  };
  // ações dos botões
  E.ACT = {
    "el-none": () => { E.sel = null; E.over(); E.panel(); }, undo: () => E.undo(), redo: () => E.undo(true),
    "el-del": () => { const id = E.sel; if (!id) return; E.sel = null; set((s) => { free(s, id); s.els = s.els.filter((z) => z.id !== id); s.els.forEach((z) => { if (z.wrap) z.wrap = z.wrap.filter((w) => w !== id); }); s.els = s.els.filter((z) => !z.wrap || z.wrap.length); if (s.mid) s.mid.ids = s.mid.ids.filter((w) => w !== id); }, { panel: 1 }); App.say("Elemento apagado.", () => E.undo()); },
    "el-dup": () => { let n; set((s) => { const z = by(s, E.sel), r = $("#cv")._R[z.id]; n = Object.assign(U.clone(z), { id: KIT.id(), x: (z.t === "perf" ? z.x : r.x) + 30, y: r.y + 30 }); ["after", "gap", "pe", "wrap"].forEach((k) => delete n[k]); if (z.wrap) n.h = r.h; s.els.splice(s.els.indexOf(z) + 1, 0, n); }); E.pick(n.id); },
    "el-up1": () => set((s) => { const i = s.els.findIndex((z) => z.id === E.sel); if (i < s.els.length - 1) s.els.splice(i + 1, 0, s.els.splice(i, 1)[0]); }), "el-down": () => set((s) => { const i = s.els.findIndex((z) => z.id === E.sel); if (i > 0) s.els.splice(i - 1, 0, s.els.splice(i, 1)[0]); }),
    "el-up": async () => { const l = await App.upload(App.cur()); if (l.length) { set((s) => { const z = by(s, E.sel); if (z) z.src = l[0]; else KIT.setFoto(s, l[0]); }); E.panel(); } },
    "el-ia": async () => { const s = cur(), z = by(s, E.sel); const r = await App.runAI("Reescrevendo este texto", (sg) => IA.trecho(App.cur(), X(), s, z, sg)); if (r && r.texto) set((q) => { by(q, z.id).text = String(r.texto); }, { panel: 1 }); }
  };
  // solta o elemento da corrente sem mexer nos vizinhos
  const free = (s, id) => { const R = A.layout(s); if (s.mid) { s.mid.ids.forEach((i) => { const z = by(s, i); if (z && !(z.after && s.mid.ids.includes(z.after))) { z.y = R[i].y; delete z.after; delete z.gap; delete z.pe; } }); delete s.mid; } s.els.forEach((z) => { if (z.after === id) { z.y = R[z.id].y; delete z.after; delete z.gap; } }); return R; };

  // ---------- arrastar, redimensionar, girar ----------
  let g = null;
  const pt = (ev) => { const r = $("#cv").getBoundingClientRect(); return [((ev.clientX - r.left) / r.width) * 1080, ((ev.clientY - r.top) / r.width) * 1080]; };
  document.addEventListener("pointerdown", (ev) => {
    const f = ev.target.closest && ev.target.closest(".frame"); if (!f || !$("#ov") || ev.target.tagName === "TEXTAREA" || ev.button) return; const s = cur(), cv = $("#cv"); if (!cv._R) return; const [x, y] = pt(ev), h = ev.target.dataset && ev.target.dataset.h; let el = h ? by(s, E.sel) : A.hit(s, cv._R, x, y);
    if (!h && E.sel && el && el.id !== E.sel) { const q = by(s, E.sel), r = q && cv._R[q.id]; if (q && r && q.t === "box" && el.t === "box") el = q; }
    if (!el) { if (E.sel) { E.sel = null; E.over(); E.panel(); } if (!(s.bg && s.bg.src)) return; }
    else if (el.id !== E.sel) { E.pick(el.id); }
    const id = el ? el.id : "bg", R = cv._R[id]; g = { h, x, y, id, o: U.clone(el || s.bg), R: R && Object.assign({}, R), on: 0 }; try { const q = $(".frame"); q.setPointerCapture(ev.pointerId); } catch (x) {} if (ev.pointerType !== "touch") ev.preventDefault(); if (document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName)) document.activeElement.blur();
  });
  document.addEventListener("pointermove", (ev) => {
    if (!g) return; const [x, y] = pt(ev), dx = x - g.x, dy = y - g.y; if (!g.on) { if (Math.hypot(dx, dy) < 7) return; g.on = 1; snap(); if (g.id !== "bg") App.setSlide((s) => { const z = by(s, g.id); if (z.wrap && !g.h) { g.grp = z.wrap.slice(); const R = A.layout(s); g.gy = {}; free(s, "-"); g.grp.forEach((i) => { const w = by(s, i); if (!w) return; g.gy[i] = [w.x, R[i].y, w.after && g.grp.includes(w.after)]; if (!g.gy[i][2]) { w.y = R[i].y; delete w.after; delete w.pe; } }); } else { const R = free(s, g.id); z.y = R[g.id].y; if (z.t !== "perf") z.x = R[g.id].x; delete z.after; delete z.gap; delete z.pe; } g.o = U.clone(z); }); }
    set((s) => {
      if (g.id === "bg") { s.bg.fx = Math.max(0, Math.min(1, (g.o.fx == null ? .5 : g.o.fx) - dx / 900)); s.bg.fy = Math.max(0, Math.min(1, (g.o.fy == null ? .3 : g.o.fy) - dy / 1100)); return; }
      const z = by(s, g.id), o = g.o, R = g.R; if (!z) return;
      if (g.h === "r") { const cx = R.x + R.w / 2, cy = R.y + R.h / 2; let a = (Math.atan2(y - cy, x - cx) * 180) / Math.PI + 90; if (a > 180) a -= 360; z.rot = Math.abs(a) < 3 ? 0 : Math.round(a * 2) / 2; return; }
      if (g.h === "e") { z.w = Math.max(60, o.w + dx); if (z.t === "txt") { delete z.max; } return; }
      if (g.h === "s") { z.h = Math.max(6, (o.h || R.h) + dy); return; }
      if (g.h === "se") { const k = Math.max(.15, (R.w + dx) / R.w); if (z.t === "txt") { z.w = o.w * k; z.s = +(o.s * k).toFixed(1); z.lh = +(o.lh * k).toFixed(1); if (o.s2) z.s2 = o.s2 * k; if (o.pg) z.pg = o.pg * k; if (o.fit) z.fit = o.fit * k * k; } else if (z.t === "perf") z.k = +((o.k || 1) * k).toFixed(3); else { z.w = o.w * k; if (o.h) z.h = o.h * k; if (z.t === "fit3") z.st = o.st.map((q) => Object.assign({}, q, { max: q.max * k })); } return; }
      // ímã: centro, margens e bordas dos vizinhos, medidos pelo que se vê
      const v = A.vis(z, R), M = E.margem(), H = HH(s), vx = v.x + dx, vy = v.y + dy, viz = g.viz || (g.viz = (() => { const Q = A.layout(s), fora = new Set([g.id, ...(g.grp || [])]); return s.els.filter((q) => !fora.has(q.id) && !(q.wrap || []).includes(g.id) && !/rab/.test(q.t)).map((q) => A.vis(q, Q[q.id])); })());
      const pega = (l, at) => { let m = null; l.forEach((q) => { const df = q.to - at; if (Math.abs(df) < 9 && (!m || Math.abs(df) < Math.abs(m.df) - .5)) m = Object.assign({ df }, q); }); return m; };
      const mx = pega([{ to: 540 - v.w / 2, x: 540 }, { to: M.x, x: M.x, f: "mg" }, { to: 1080 - M.x - v.w, x: 1080 - M.x, f: "mg" }, ...viz.flatMap((q) => [{ to: q.x, x: q.x }, { to: q.x + q.w - v.w, x: q.x + q.w }])], vx), my = pega([{ to: (H - v.h) / 2, y: H / 2 }, { to: M.t, y: M.t, f: "mg" }, { to: H - M.b - v.h, y: H - M.b, f: "mg" }, ...viz.flatMap((q) => [{ to: q.y, y: q.y }, { to: q.y + q.h - v.h, y: q.y + q.h }])], vy); E.G = [mx, my].filter(Boolean);
      const ex = dx + (mx ? mx.df : 0), ey = dy + (my ? my.df : 0);
      if (g.grp) { z.x = o.x + ex; g.grp.forEach((i) => { const w = by(s, i), q = g.gy[i]; if (!w) return; w.x = q[0] + ex; if (!q[2]) w.y = q[1] + ey; }); return; }
      z.x = Math.round(o.x + ex); z.y = Math.round(o.y + ey);
    }, { quiet: 1 });
  });
  const end = () => { const on = g && g.on; g = null; if (E.G.length) { E.G = []; E.over(); } if (on && E.sel) E.panel(); }; document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
  // dois cliques escrevem direto em cima da arte
  document.addEventListener("dblclick", (ev) => {
    if (!ev.target.closest(".frame") || !$("#ov")) return; const s = cur(), cv = $("#cv"), [x, y] = pt(ev), z = A.hit(s, cv._R, x, y); if (!z || !/txt|fit3|stk/.test(z.t)) return; E.sel = z.id; E.over(); const bx = $("#ov .bx"), k = cv.clientWidth / 1080, t = document.createElement("textarea"); t.value = z.text || ""; t.dataset.q = z.id; t.className = "inl2"; t.style.fontSize = Math.max(13, Math.min(34, (z.s || 44) * k * .92)) + "px"; t.style.minHeight = Math.max(60, cv._R[z.id].h * k) + "px"; t.setAttribute("aria-label", "Editar texto"); $("#ov").append(t); const r = cv._R[z.id], H = A.H(s, { tall: App.kindOf(X()) === "video" }); t.style.left = (r.x / 1080) * 100 + "%"; t.style.top = (r.y / H) * 100 + "%"; t.style.width = (r.w / 1080) * 100 + "%"; bx.style.visibility = "hidden"; t.focus(); t.select(); const over = E.over; E.over = () => {}; const close = () => { E.over = over; t.remove(); E.over(); E.panel(); }; t.onblur = close; t.onkeydown = (k2) => { k2.stopPropagation(); if (k2.key === "Escape") t.blur(); };
  });
  document.addEventListener("keydown", (ev) => {
    if (!$("#ov") || $(".over")) return; const inF = /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) && ev.target.type !== "range" && ev.target.type !== "checkbox";
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "z") { if (inF && !ev.target.closest(".edp,#ov")) return; ev.preventDefault(); return E.undo(ev.shiftKey); }
    if (inF || !E.sel) return; const st = ev.shiftKey ? 10 : 1, mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[ev.key];
    if (mv) { ev.preventDefault(); ev.stopImmediatePropagation(); return set((s) => { const z = by(s, E.sel); if (z.wrap) return; const R = free(s, z.id); z.y = R[z.id].y + mv[1]; z.x += mv[0]; delete z.after; delete z.gap; delete z.pe; }, { key: "mv" + E.sel }); }
    if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); return E.ACT["el-del"](); }
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "d") { ev.preventDefault(); return E.ACT["el-dup"](); }
    if (ev.key === "Escape") E.ACT["el-none"]();
  }, true);
  window.ED = E;
})();
