/* Demandas: tudo o que não é conteúdo (briefing, referências, design, tráfego, pedidos ao cliente...) */
(function () {
  const esc = (v) => U.esc(v == null ? "" : v);
  const types = () => M.demandTypes(App.ws);

  App.dtypeChip = (x, small) => {
    const t = M.dtypeOf(x, App.ws);
    return `<span class="dtag tone-${t.tone || "slate"} ${small ? "sm" : ""}">${U.icon(t.icon || "list", small ? 11 : 13)}${esc(t.label)}</span>`;
  };

  // ---------- formulário do Ian, dentro da gaveta ----------
  const checkRow = (c, i) => `
    <div class="ck-row ${c.ok ? "ok" : ""}" data-ci="${i}">
      <button type="button" class="ck-box" data-ck-tg="${i}" aria-label="${c.ok ? "Desmarcar" : "Marcar"}">${c.ok ? U.icon("check", 12) : ""}</button>
      <input data-ck-t value="${esc(c.t)}" placeholder="Etapa ou item">
      <button type="button" class="icon-btn" data-ck-rm="${i}" aria-label="Remover">${U.icon("x", 13)}</button>
    </div>`;
  const linkRow = (l, i) => `
    <div class="lk-row" data-li="${i}">
      <input data-lk="label" value="${esc(l.label)}" placeholder="Nome (ex.: Pasta do Drive)">
      <input data-lk="url" value="${esc(l.url)}" placeholder="https://">
      ${l.url ? `<a class="icon-btn" href="${esc(U.safeUrl(l.url))}" target="_blank" rel="noopener" aria-label="Abrir">${U.icon("link", 13)}</a>` : `<span></span>`}
      <button type="button" class="icon-btn" data-lk-rm="${i}" aria-label="Remover">${U.icon("x", 13)}</button>
    </div>`;
  const progress = (x) => { const p = M.checkProgress(x); return p.total ? `<span class="ck-prog"><i style="width:${Math.round((p.done / p.total) * 100)}%"></i></span><span class="muted small num">${p.done} de ${p.total}</span>` : ""; };

  App.demandForm = (x) => {
    const P = x.parts || {};
    const t = M.dtypeOf(x, App.ws);
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`;
    const list = types();
    const typeOpts = list.map((d) => opt(d.k, d.label, t.k)).join("") + (list.some((d) => d.k === t.k) ? "" : opt(t.k, t.label, t.k));
    const checks = P.checklist || [];
    const links = P.links || [];
    return `
      <form id="f-post" class="stack demand-form">
        <input class="title-in" name="title" aria-label="Título" value="${esc(x.title)}" placeholder="${esc(t.ph || "O que precisa ser feito")}">
        ${(() => { const cm = (App.comments || []).filter((c) => c.post_id === x.id && !c.resolved); return cm.length ? `<div class="callout callout-red">${U.icon("message", 16)}<div><b>${x.status === "ajuste" ? "Ajuste pedido pelo cliente" : "Mensagem do cliente"}</b>${cm.map((c) => `<span>${U.nl2br(c.body)}</span>`).join("")}</div></div>` : ""; })()}
        <div class="grid-3">
          <label class="field"><span>Tipo</span><select name="dtype">${typeOpts}</select></label>
          <label class="field"><span>Quem faz</span><select name="owner">${opt("admin", "Eu", x.owner)}${opt("client", "Cliente", x.owner)}</select></label>
          <label class="field"><span>Prazo</span><input name="date" type="date" value="${esc(x.date || "")}"></label>
          <label class="field"><span>Etapa</span><select name="status">${["ideia", "edicao", "ajuste", "aprovacao", "aprovado"].map((k) => opt(k, M.TASK_STATUS[k] + (k === "aprovacao" ? " (com o cliente)" : ""), x.status)).join("")}</select></label>
          <label class="field"><span>Prioridade</span><select name="prio">${Object.entries(M.PRIOS).map(([k, l]) => opt(k, l, P.prio || "normal")).join("")}</select></label>
          <label class="field"><span>Tempo estimado (min)</span><input name="est_min" type="number" min="0" value="${x.est_min != null ? x.est_min : ""}" placeholder="${M.estOf(x, App.ws)}"></label>
        </div>
        <label class="ck opt"><input type="checkbox" name="approve" ${P.approve ? "checked" : ""}><span>Precisa da aprovação do cliente no fim</span></label>
        <label class="field"><span>Descrição <em>o cliente também vê</em></span><textarea name="notes" rows="4" placeholder="O que precisa ser feito, contexto, combinados">${esc(x.notes || "")}</textarea></label>
        <div class="field">
          <span>Checklist ${progress(x)}</span>
          <div class="ck-list" id="ck-list">${checks.map(checkRow).join("")}</div>
          <div class="row-actions"><button type="button" class="btn btn-ghost btn-sm" data-ck-add>${U.icon("plus", 14)} Adicionar item</button>${(t.check || []).length ? `<button type="button" class="btn btn-ghost btn-sm" data-ck-tpl>${U.icon("list", 14)} Usar o checklist de ${esc(t.label.toLowerCase())}</button>` : ""}</div>
        </div>
        <div class="field">
          <span>Links e arquivos <em>Drive, Canva, Figma, documentos</em></span>
          <div class="lk-list" id="lk-list">${links.map(linkRow).join("")}</div>
          <button type="button" class="btn btn-ghost btn-sm" data-lk-add style="align-self:flex-start">${U.icon("plus", 14)} Adicionar link</button>
        </div>
        <label class="field"><span>Entrega <em>o que ficou pronto, aparece para o cliente</em></span><textarea name="entrega" rows="3" placeholder="Ex.: Bio nova aplicada e 6 capas de destaque no Drive">${esc(P.entrega || "")}</textarea></label>
        ${P.resposta ? `<div class="read-block resp"><h4>Resposta do cliente</h4><p>${linkify(P.resposta)}</p></div>` : ""}
        ${x.spent_min ? `<div class="muted small">${U.icon("clock", 13)} ${App.fmtMin(x.spent_min)} registrados no modo foco</div>` : ""}
      </form>`;
  };

  function linkify(s) {
    return U.esc(s).replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g, "<br>");
  }

  const readChecks = (d) => [...d.querySelectorAll("#ck-list .ck-row")].map((r) => ({ t: r.querySelector("[data-ck-t]").value, ok: r.classList.contains("ok") }));
  const readLinks = (d) => [...d.querySelectorAll("#lk-list .lk-row")].map((r) => ({ label: r.querySelector("[data-lk=label]").value, url: r.querySelector("[data-lk=url]").value.trim() }));

  App.demandCollect = (d, draft, nextStatus) => {
    const f = d.querySelector("#f-post");
    const t = types().find((x) => x.k === f.dtype.value) || M.dtypeOf(draft, App.ws);
    const parts = {
      ...(draft.parts || {}), ...M.dtypeSnap(t),
      prio: f.prio.value, approve: f.approve.checked, entrega: f.entrega.value,
      checklist: readChecks(d), links: readLinks(d).filter((l) => l.url || l.label)
    };
    draft.parts = parts;
    return { title: f.title.value.trim() || t.label, owner: f.owner.value, date: f.date.value || null, status: nextStatus || f.status.value, notes: f.notes.value, est_min: f.est_min.value === "" ? null : +f.est_min.value, parts };
  };

  // eventos da gaveta (checklist, links, troca de tipo)
  App.bindDemand = (d, draft, schedule) => {
    const f = d.querySelector("#f-post"); if (!f) return;
    const redrawChecks = (list) => { d.querySelector("#ck-list").innerHTML = list.map(checkRow).join(""); };
    const redrawLinks = (list) => { d.querySelector("#lk-list").innerHTML = list.map(linkRow).join(""); };
    f.addEventListener("click", (e) => {
      const tg = e.target.closest("[data-ck-tg]"), rm = e.target.closest("[data-ck-rm]"), add = e.target.closest("[data-ck-add]"), tpl = e.target.closest("[data-ck-tpl]");
      const la = e.target.closest("[data-lk-add]"), lr = e.target.closest("[data-lk-rm]");
      if (tg) { const row = tg.closest(".ck-row"); row.classList.toggle("ok"); tg.innerHTML = row.classList.contains("ok") ? U.icon("check", 12) : ""; schedule(); updateProg(); return; }
      if (rm) { const l = readChecks(d); l.splice(+rm.dataset.ckRm, 1); redrawChecks(l); schedule(); updateProg(); return; }
      if (add) { const l = readChecks(d); l.push({ t: "", ok: false }); redrawChecks(l); updateProg(); const ins = d.querySelectorAll("#ck-list [data-ck-t]"); ins[ins.length - 1].focus(); return; }
      if (tpl) {
        const t = types().find((x) => x.k === f.dtype.value); if (!t) return;
        const l = readChecks(d).filter((c) => c.t.trim()); const have = new Set(l.map((c) => c.t.trim().toLowerCase()));
        (t.check || []).forEach((c) => { if (!have.has(c.toLowerCase())) l.push({ t: c, ok: false }); });
        redrawChecks(l); schedule(); updateProg(); return;
      }
      if (la) { const l = readLinks(d); l.push({ label: "", url: "" }); redrawLinks(l); const ins = d.querySelectorAll("#lk-list [data-lk=label]"); ins[ins.length - 1].focus(); return; }
      if (lr) { const l = readLinks(d); l.splice(+lr.dataset.lkRm, 1); redrawLinks(l); schedule(); return; }
    });
    f.addEventListener("input", (e) => { if (e.target.matches("[data-ck-t]")) updateProg(); });
    f.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.matches("[data-ck-t]")) { e.preventDefault(); const l = readChecks(d); const i = +e.target.closest(".ck-row").dataset.ci; l.splice(i + 1, 0, { t: "", ok: false }); redrawChecks(l); d.querySelectorAll("#ck-list [data-ck-t]")[i + 1].focus(); }
    });
    f.addEventListener("change", (e) => {
      if (e.target.name !== "dtype") return;
      const t = types().find((x) => x.k === e.target.value); if (!t) return;
      if (t.owner) f.owner.value = t.owner;
      f.approve.checked = !!t.approve;
      if (!readChecks(d).some((c) => c.t.trim()) && (t.check || []).length) { redrawChecks(t.check.map((c) => ({ t: c, ok: false }))); updateProg(); }
      const tplBtn = d.querySelector("[data-ck-tpl]"); if (tplBtn) tplBtn.remove();
      d.querySelector(".dh-type") && (d.querySelector(".dh-type").outerHTML = `<span class="dh-type">${App.dtypeChip({ parts: M.dtypeSnap(t) }, true)}</span>`);
    });
    function updateProg() {
      const head = d.querySelector(".demand-form .field > span .ck-prog"); const l = readChecks(d).filter((c) => c.t.trim());
      const span = d.querySelector("#ck-list").previousElementSibling;
      const done = l.filter((c) => c.ok).length;
      span.innerHTML = `Checklist ${l.length ? `<span class="ck-prog"><i style="width:${Math.round((done / l.length) * 100)}%"></i></span><span class="muted small num">${done} de ${l.length}</span>` : ""}`;
      void head;
    }
  };

  // ---------- o que o cliente vê ----------
  App.demandClientView = (x) => {
    const P = x.parts || {};
    const checks = M.checkOf(x);
    const mine = x.owner === "client" && !M.isDone(x) && x.status !== "aprovacao";
    let cta = "";
    if (x.status === "aprovacao") cta = `<div class="row-actions"><button class="btn btn-primary btn-lg" data-dr="task-approve">${U.icon("check", 15)} Aprovar</button><button class="btn btn-lg" data-dr="task-adjust">Pedir ajuste</button></div>`;
    else if (mine) cta = `
      <div class="field"><span>Sua resposta <em>um texto ou um link (Drive, WhatsApp, fotos)</em></span><textarea id="task-answer" rows="3" placeholder="Escreva aqui ou cole um link">${esc(P.resposta || "")}</textarea></div>
      <button class="btn btn-primary btn-block btn-lg" data-dr="task-done">${U.icon("check", 15)} Enviar e marcar como feito</button>`;
    return `
      <div class="stack">
        <h2 class="drawer-title">${esc(x.title)}</h2>
        <div class="meta">${App.statusBadge(x.status, x)}<span class="muted small">${x.owner === "client" ? "Com você" : "Com o " + esc(App.firstName(App.adminName()))} · prazo ${U.fmtDateLong(x.date)}</span></div>
        ${x.notes ? `<div class="read-block"><h4>Descrição</h4><p>${U.nl2br(x.notes)}</p></div>` : ""}
        ${checks.length ? `<div class="read-block"><h4>Checklist <span class="muted small">${M.checkProgress(x).done} de ${checks.length}</span></h4><div class="ck-read">${(P.checklist || []).map((c, i) => (c.t || "").trim() ? `<button type="button" class="ck-item ${c.ok ? "ok" : ""}" ${mine ? `data-cl-check="${i}"` : "disabled"}><i>${c.ok ? U.icon("check", 11) : ""}</i>${esc(c.t)}</button>` : "").join("")}</div></div>` : ""}
        ${(P.links || []).length ? `<div class="read-block"><h4>Links e arquivos</h4>${P.links.map((l) => `<a class="link-row" href="${esc(U.safeUrl(l.url))}" target="_blank" rel="noopener">${U.icon("link", 15)} ${esc(l.label || l.url)}</a>`).join("")}</div>` : ""}
        ${P.entrega ? `<div class="read-block"><h4>Entrega</h4><p>${U.nl2br(P.entrega)}</p></div>` : ""}
        ${P.resposta && !mine ? `<div class="read-block"><h4>Sua resposta</h4><p>${linkify(P.resposta)}</p></div>` : ""}
        ${cta}
      </div>`;
  };

  // ---------- criar: escolher conteúdo ou demanda ----------
  App.newItem = ({ project, date, preset, choose } = {}) => {
    const projects = App.projects.filter((p) => !p.archived);
    let p = project || (choose ? null : App.p) || projects[0];
    if (!p) return U.toast("Crie um cliente primeiro.", "erro");
    const fmtBtns = Object.entries(M.FORMATS).map(([k, v]) => `<button type="button" class="pick" data-pk="c:${k}">${U.icon((v.video ? "play" : "image"), 15)}<span>${esc(v.label)}</span></button>`).join("");
    const dBtns = types().map((t) => `<button type="button" class="pick tone-${t.tone}" data-pk="d:${t.k}"><i>${U.icon(t.icon || "list", 15)}</i><span>${esc(t.label)}</span></button>`).join("");
    U.modal({
      title: "Nova demanda",
      wide: true,
      body: `
        <div class="stack new-item">
          ${!choose ? "" : `<label class="field"><span>Cliente</span><select id="ni-proj">${projects.map((x) => `<option value="${x.id}">${esc(x.client_name)}</option>`).join("")}</select></label>`}
          <div><div class="pick-h">Conteúdo</div><div class="pick-grid">${fmtBtns}</div></div>
          <div><div class="pick-h">Outras demandas <a href="#/config/tipos" data-close class="muted small">Editar tipos</a></div><div class="pick-grid">${dBtns}</div></div>
          <div class="grid-3 ni-fields">
            <label class="field col-2"><span>Título</span><input id="ni-title" placeholder="Escolha o tipo acima"></label>
            <label class="field"><span>Prazo</span><input id="ni-date" type="date" value="${date || U.iso(U.addDays(U.today(), 2))}"></label>
          </div>
        </div>`,
      actions: `<button class="btn" data-action="close-modal">Cancelar</button><button class="btn btn-primary" id="ni-ok" disabled>Criar e abrir</button>`,
      onOpen: (m) => {
        let pick = null;
        const sel = (key) => {
          pick = key;
          m.querySelectorAll(".pick").forEach((b) => b.classList.toggle("on", b.dataset.pk === key));
          const [kind, k] = key.split(":");
          const ti = m.querySelector("#ni-title");
          ti.placeholder = kind === "c" ? "Ex.: Reels sobre a primeira consulta" : ((types().find((t) => t.k === k) || {}).ph || "O que precisa ser feito");
          m.querySelector("#ni-ok").disabled = false; ti.focus();
        };
        m.querySelectorAll(".pick").forEach((b) => (b.onclick = () => sel(b.dataset.pk)));
        if (preset) sel(preset);
        m.querySelector("#ni-title").addEventListener("keydown", (e) => { if (e.key === "Enter" && pick) m.querySelector("#ni-ok").click(); });
        m.querySelector("#ni-ok").onclick = async () => {
          if (!pick) return;
          const ps = m.querySelector("#ni-proj"); if (ps) p = App.projects.find((x) => x.id === ps.value) || p;
          const [kind, k] = pick.split(":");
          const title = m.querySelector("#ni-title").value.trim();
          const dt = m.querySelector("#ni-date").value || date || U.iso(U.today());
          let data;
          if (kind === "c") data = { project_id: p.id, kind: "conteudo", format: k, owner: "admin", title: title || M.fmtLabel(k), date: dt, status: "ideia", line: (((p.strategy || {}).lines || [])[0] || {}).id || null };
          else {
            const t = types().find((x) => x.k === k);
            data = { project_id: p.id, kind: "tarefa", format: "post", owner: t.owner || "admin", title: title || t.label, date: dt, status: "ideia", parts: { ...M.dtypeSnap(t), prio: "normal", approve: !!t.approve, checklist: (t.check || []).map((c) => ({ t: c, ok: false })), links: [] } };
          }
          const post = await App.run(() => App.B.createPost(data));
          if (App.p && App.p.id === p.id) App.posts.push(post);
          if (App.allPosts) App.allPosts.push(post);
          U.closeModal();
          location.hash = `#/p/${p.id}/${kind === "c" ? "calendario" : "demandas"}/${post.id}`;
        };
      }
    });
  };
  App.actions["item-new"] = (el) => {
    const p = App.p; const w = el && +el.dataset.w;
    const date = p && w ? U.iso(U.addDays(App.weekStart(p, w), 4)) : null;
    App.newItem({ project: p, date: date && date >= U.iso(U.today()) ? date : null });
  };
  App.actions["demand-global"] = () => App.newItem({ choose: true });
  App.actions["demand-new"] = (el) => App.newItem({ project: App.p, preset: el && el.dataset.preset });

  // ---------- página Demandas do cliente ----------
  let filt = "abertas", tfilt = "";
  App.views.demandas = {
    render() {
      const p = App.p, admin = App.isAdmin();
      const all = App.posts.filter(M.isTask);
      const groups = {
        abertas: all.filter((x) => !M.isDone(x)),
        cliente: all.filter((x) => M.turn(x) === "client"),
        concluidas: all.filter(M.isDone),
        todas: all
      };
      if (!admin && filt === "abertas" && !groups.abertas.length) filt = "todas";
      let list = groups[filt] || all;
      const usedTypes = [...new Map(all.map((x) => { const t = M.dtypeOf(x, App.ws); return [t.k, t]; })).values()];
      if (tfilt) list = list.filter((x) => M.dtypeOf(x, App.ws).k === tfilt);
      list = [...list].sort((a, b) => (M.isDone(a) - M.isDone(b)) || (a.date || "9").localeCompare(b.date || "9"));
      const prioRank = { urgente: 0, alta: 1 };
      const row = (x) => {
        const pr = M.checkProgress(x); const late = !M.isDone(x) && M.isLate(x);
        return `<a class="drow ${M.isDone(x) ? "done" : ""}" href="#/p/${p.id}/demandas/${x.id}">
          ${App.dtypeChip(x, true)}
          <span class="drow-t"><b>${esc(x.title)}</b>${x.notes ? `<span class="muted small">${esc(x.notes.split("\n")[0].slice(0, 90))}</span>` : ""}</span>
          <span class="drow-m">${App.tagHtml(x)}${pr.total ? `<span class="muted small num">${U.icon("check", 12)} ${pr.done}/${pr.total}</span>` : ""}<span class="muted small ${late ? "late" : ""}">${x.date ? App.shortDate(x.date) : "Sem prazo"}</span>${App.statusBadge(x.status, x)}</span>
        </a>`;
      };
      void prioRank;
      const seg = [["abertas", "Abertas"], ["cliente", admin ? "Com o cliente" : "Com você"], ["concluidas", "Concluídas"], ["todas", "Todas"]]
        .map(([k, l]) => `<button class="${filt === k ? "on" : ""}" data-action="dm-filter" data-f="${k}">${l} <b>${groups[k].length}</b></button>`).join("");
      const chips = usedTypes.length > 1 ? `<div class="chips">${[`<button class="chip ${!tfilt ? "on" : ""}" data-action="dm-type" data-t="">Todos os tipos</button>`, ...usedTypes.map((t) => `<button class="chip ${tfilt === t.k ? "on" : ""}" data-action="dm-type" data-t="${esc(t.k)}">${U.icon(t.icon, 12)} ${esc(t.label)}</button>`)].join("")}</div>` : "";
      const quick = admin ? `<div class="dm-quick">${types().slice(0, 6).map((t) => `<button class="pick sm tone-${t.tone}" data-action="demand-new" data-preset="d:${esc(t.k)}"><i>${U.icon(t.icon, 13)}</i><span>${esc(t.label)}</span></button>`).join("")}<button class="pick sm" data-action="demand-new">${U.icon("plus", 13)}<span>Outra</span></button></div>` : "";
      return {
        title: "Demandas",
        sub: admin ? "Briefing, referências, design, tráfego e tudo o que não é post." : "O que está sendo feito no seu projeto além dos conteúdos, e o que depende de você.",
        actions: admin ? `<button class="btn btn-primary" data-action="demand-new">${U.icon("plus", 14)} Nova demanda</button>` : "",
        html: `
          ${quick}
          <div class="dm-bar"><div class="seg">${seg}</div>${chips}</div>
          ${list.length ? `<div class="dlist">${list.map(row).join("")}</div>` : App.empty(filt === "concluidas" ? "Nada concluído ainda" : "Nenhuma demanda aqui", admin ? "Crie briefings, referências, pedidos ao cliente e qualquer outra entrega fora do calendário." : "Quando houver algo para você, aparece aqui.")}
        `
      };
    },
    mount() {
      const id = App.route.rest && App.route.rest[0];
      if (id) { const x = App.posts.find((y) => y.id === id); if (x) App.openDrawer(x); }
    }
  };
  App.actions["dm-filter"] = (el) => { filt = el.dataset.f; App.render(); };
  App.actions["dm-type"] = (el) => { tfilt = el.dataset.t; App.render(); };

  // ---------- Configurações: tipos de demanda ----------
  App.dtypesBlock = (ws) => {
    const list = U.clone(M.demandTypes(ws));
    return { html: `<div id="dt-list"></div><div class="row-actions"><button class="btn" type="button" id="dt-add">${U.icon("plus", 14)} Novo tipo</button><button class="btn btn-ghost" type="button" id="dt-reset">Voltar ao padrão</button></div>`, list };
  };
  App.bindDtypes = (root, initial) => {
    let list = initial;
    const box = root.querySelector("#dt-list");
    const row = (t, i) => `
      <div class="dt-row tone-${t.tone}" data-i="${i}">
        <div class="dt-top">
          <button type="button" class="dt-ico" data-dt-ico="${i}" aria-label="Trocar ícone">${U.icon(t.icon || "list", 16)}</button>
          <input data-k="label" value="${esc(t.label)}" placeholder="Nome do tipo" aria-label="Nome do tipo">
          <select data-k="tone" aria-label="Cor">${M.DTYPE_TONES.map((c) => `<option value="${c}" ${t.tone === c ? "selected" : ""}>${{ slate: "Cinza", blue: "Azul", violet: "Roxo", green: "Verde", amber: "Âmbar", red: "Vermelho" }[c]}</option>`).join("")}</select>
          <select data-k="owner" aria-label="Quem faz">${[["admin", "Eu faço"], ["client", "Cliente faz"]].map(([v, l]) => `<option value="${v}" ${t.owner === v ? "selected" : ""}>${l}</option>`).join("")}</select>
          <label class="ck opt sm"><input type="checkbox" data-k="approve" ${t.approve ? "checked" : ""}><span>Cliente aprova</span></label>
          <button class="icon-btn" type="button" data-dt-up="${i}" ${i === 0 ? "disabled" : ""} aria-label="Subir">${U.icon("arrowUp", 14)}</button>
          <button class="icon-btn" type="button" data-dt-rm="${i}" aria-label="Remover">${U.icon("trash", 14)}</button>
        </div>
        <div class="dt-icons" hidden>${M.DTYPE_ICONS.map((n) => `<button type="button" data-dt-set="${n}" class="${t.icon === n ? "on" : ""}">${U.icon(n, 15)}</button>`).join("")}</div>
        <textarea data-k="check" rows="${Math.min(6, Math.max(2, (t.check || []).length))}" placeholder="Checklist padrão, um item por linha (opcional)">${esc((t.check || []).join("\n"))}</textarea>
      </div>`;
    const draw = () => (box.innerHTML = list.map(row).join(""));
    const sync = () => box.querySelectorAll(".dt-row").forEach((r) => {
      const t = list[+r.dataset.i];
      r.querySelectorAll("[data-k]").forEach((el) => {
        const k = el.dataset.k;
        t[k] = k === "approve" ? el.checked : k === "check" ? el.value.split("\n").map((s) => s.trim()).filter(Boolean) : el.value;
      });
    });
    draw();
    box.addEventListener("click", (e) => {
      const ico = e.target.closest("[data-dt-ico]"), set = e.target.closest("[data-dt-set]"), up = e.target.closest("[data-dt-up]"), rm = e.target.closest("[data-dt-rm]");
      if (ico) { const pane = ico.closest(".dt-row").querySelector(".dt-icons"); pane.hidden = !pane.hidden; return; }
      if (set) { sync(); const i = +set.closest(".dt-row").dataset.i; list[i].icon = set.dataset.dtSet; draw(); return; }
      if (up) { sync(); const i = +up.dataset.dtUp; [list[i - 1], list[i]] = [list[i], list[i - 1]]; draw(); return; }
      if (rm) { sync(); list.splice(+rm.dataset.dtRm, 1); draw(); return; }
    });
    box.addEventListener("change", (e) => { if (e.target.dataset.k === "tone") { sync(); draw(); } });
    root.querySelector("#dt-add").onclick = () => { sync(); list.push({ k: "t_" + U.uid().slice(0, 8), label: "Novo tipo", icon: "list", tone: "slate", owner: "admin", approve: false, check: [] }); draw(); const ins = box.querySelectorAll("[data-k=label]"); ins[ins.length - 1].select(); };
    root.querySelector("#dt-reset").onclick = () => { list = U.clone(M.DEMAND_TYPES); draw(); };
    return () => { sync(); return list.filter((t) => (t.label || "").trim()).map((t) => ({ ...t, label: t.label.trim(), ph: t.ph || "" })); };
  };
})();
