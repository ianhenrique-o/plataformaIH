/* Estratégia: as skills de negócio, oferta, anúncio e pauta trabalhando com o que já se sabe do cliente. */
(function () {
  const e = U.esc, ic = (n, s) => U.icon(n, s || 16), $ = (q) => document.querySelector(q);
  const docs = (p) => ((p.settings || {}).estudos || []), put = (p, l) => App.patchProj(p, { settings: Object.assign({}, p.settings, { estudos: l }) });
  const E = {};
  E.html = () => {
    const p = App.cur(), l = docs(p), d = l.find((z) => z.id === App.S.doc);
    if (d) return `<div class="page docp"><div class="ph"><button class="round" data-es="volta" aria-label="Voltar">${ic("back", 17)}</button><input class="et" id="doc-t" value="${e(d.titulo)}" aria-label="Nome do documento"><span class="save" role="status">Salvo</span><button class="btn r" data-es="copiar">${ic("copy", 15)} Copiar tudo</button><button class="round" data-es="apagar" aria-label="Apagar">${ic("trash", 16)}</button></div><article class="doc">${d.secoes.map((s, i) => `<section><input data-dt="${i}" value="${e(s.t)}" aria-label="Título da seção"><textarea data-dp="${i}" rows="3" aria-label="Texto da seção">${e(s.p)}</textarea></section>`).join("")}</article></div>`;
    return `<div class="page"><div class="ph"><h1>Estratégia para ${e(App.short(p))}</h1></div>
      <div class="ests">${Object.entries(CER.estrategia).filter(([k]) => k).map(([k, c]) => `<button data-es="abre" data-k="${k}"><b>${c.nome}</b><span>${c.sub}</span></button>`).join("")}</div>
      ${l.length ? `<h2 class="sub">Guardados</h2><div class="dl">${l.map((z) => `<button data-es="doc" data-id="${z.id}"><b>${e(z.titulo)}</b><small>${e((CER.estrategia[z.k] || {}).nome || "")}, ${U.fmtDate(z.em)}</small></button>`).join("")}</div>` : ""}</div>`;
  };
  document.addEventListener("click", async (ev) => {
    const t = ev.target.closest && ev.target.closest("[data-es]"); if (!t) return; const p = App.cur(), a = t.dataset.es, l = docs(p), d = l.find((z) => z.id === App.S.doc);
    if (a === "abre") { const c = CER.estrategia[t.dataset.k]; App.openOver(`<h2>${c.nome}</h2><p>${c.sub}. Já uso a essência, as regras e os resultados de ${e(App.short(p))}.</p><form id="est" data-k="${t.dataset.k}"><label class="fl"><span>${c.pede}</span><textarea name="t" rows="6" autofocus placeholder="Pode deixar em branco"></textarea></label><div class="oa"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn pri">${ic("sparkle", 15)} Começar</button></div></form>`); }
    if (a === "doc") { App.S.doc = t.dataset.id; App.render(true); } if (a === "volta") { App.S.doc = null; App.render(true); }
    if (a === "copiar") { try { await navigator.clipboard.writeText(d.titulo + "\n\n" + d.secoes.map((s) => s.t + "\n" + s.p).join("\n\n")); App.say("Copiado."); } catch (x) { App.say("Não consegui copiar por aqui."); } }
    if (a === "apagar") { App.S.doc = null; put(p, l.filter((z) => z !== d)); App.render(true); App.say("Documento apagado.", () => { put(p, l); App.render(); }); }
    if (a === "criar") { const c = App.S.pautas[+t.dataset.i], x = await App.create({ project_id: p.id, format: c.format, title: c.titulo, date: c.date, notes: `${c.gancho}\n${c.motivo}` }); t.disabled = true; t.textContent = "Na agenda"; t.dataset.x = x.id; }
    if (a === "todas") { const n = [...document.querySelectorAll('[data-es="criar"]:not(:disabled)')]; for (const b of n) { const c = App.S.pautas[+b.dataset.i]; await App.create({ project_id: p.id, format: c.format, title: c.titulo, date: c.date, notes: `${c.gancho}\n${c.motivo}` }); } App.closeOver(); App.S.week = 1; App.go("agenda"); App.say("Pautas na agenda da próxima semana."); }
  });
  document.addEventListener("submit", async (ev) => {
    if (ev.target.id !== "est") return; ev.preventDefault(); ev.stopImmediatePropagation(); const p = App.cur(), k = ev.target.dataset.k, txt = ev.target.t.value.trim(), c = CER.estrategia[k];
    const r = await App.runAI(k === "pautas" ? "Montando as pautas da semana" : "Pensando em " + c.nome.toLowerCase(), (sg) => IA.estrategia(p, k, txt, sg)); if (!r) return;
    if (k === "pautas") { const mon = U.addDays(M.monday(U.today()), 7); App.S.pautas = (r.pautas || []).map((z) => ({ format: M.FORMATS[z.format] ? z.format : "reels", titulo: String(z.titulo || "Nova pauta"), gancho: String(z.gancho || ""), motivo: String(z.motivo || ""), date: U.iso(U.addDays(mon, Math.max(0, Math.min(6, (+z.dia || 1) - 1)))) })); if (!App.S.pautas.length) return App.say("A resposta veio vazia. Tente de novo."); return App.openOver(`<h2>Pautas da próxima semana</h2><div class="pts">${App.S.pautas.map((z, i) => `<div><em>${e(U.whenLabel(z.date))}, ${e(M.fmtLabel(z.format))}</em><b>${e(z.gancho)}</b><span>${e(z.motivo)}</span><button class="btn" data-es="criar" data-i="${i}">Colocar na agenda</button></div>`).join("")}</div><div class="oa"><button class="btn" data-act="close">Fechar</button><button class="btn pri" data-es="todas">Colocar todas</button></div>`, "wide"); }
    const d = { id: "d" + Date.now().toString(36), k, em: U.todayIso(), titulo: String(r.titulo || c.nome), secoes: (r.secoes || []).map((s) => ({ t: String(s.t || ""), p: String(s.p || "") })) }; if (!d.secoes.length) return App.say("A resposta veio vazia. Tente de novo."); put(p, [d, ...docs(p)]); App.S.doc = d.id; App.render(true);
  }, true);
  document.addEventListener("input", (ev) => { const t = ev.target, q = t.dataset || {}; if (t.id !== "doc-t" && q.dt == null && q.dp == null) return; const p = App.cur(), l = U.clone(docs(p)), d = l.find((z) => z.id === App.S.doc); if (!d) return; if (t.id === "doc-t") d.titulo = t.value; else if (q.dt != null) d.secoes[q.dt].t = t.value; else { d.secoes[q.dp].p = t.value; t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; } put(p, l); });
  window.ESTR = E;
})();
