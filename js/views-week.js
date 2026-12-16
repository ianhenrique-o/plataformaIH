/* Semanas: quadro da semana com 5 etapas, troca de semana e resumo de sexta */
(function () {
  const selWeek = {}; // semana escolhida por projeto

  // ---------- semanas ----------
  // A semana 1 começa na segunda-feira da semana de início do projeto.
  // Toda segunda a contagem avança sozinha.
  App.anchor = (p) => M.monday(U.parseDate(p.start_date));
  App.weekOf = (p, iso) => {
    if (!iso) return null;
    const n = U.diffDays(U.parseDate(iso), App.anchor(p));
    return Math.max(1, Math.floor(n / 7) + 1);
  };
  App.weekStart = (p, w) => U.addDays(App.anchor(p), (w - 1) * 7);
  App.weekEnd = (p, w) => U.addDays(App.anchor(p), w * 7 - 1);
  App.currentWeek = (p) => Math.max(1, App.week(p) || 1);
  App.contents = () => App.posts.filter((x) => !M.isTask(x));

  // itens de uma semana; na semana atual entram também os atrasados das anteriores
  App.weekItems = (p, w, posts = App.posts) => {
    const cur = App.currentWeek(p);
    return posts.filter((x) => {
      const wk = App.weekOf(p, x.date);
      if (wk == null) return false;
      if (wk === w) return true;
      return w === cur && wk < cur && !M.isDone(x);
    }).sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  };

  App.itemHref = (x) => {
    const pid = x.project_id;
    if (!App.isAdmin()) {
      if (x.status === "roteiro") return `#/p/${pid}/roteiros/${x.id}`;
      if (x.status === "aprovacao" && !M.isTask(x)) return `#/p/${pid}/aprovacao/${x.id}`;
    }
    return `#/p/${pid}/${M.isTask(x) ? "demandas" : "calendario"}/${x.id}`;
  };

  const fmtMin = (m) => { m = Math.round(m || 0); if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h}h${String(r).padStart(2, "0")}` : `${h}h`; };
  App.fmtMin = fmtMin;
  App.tagHtml = (x) => M.tags(x).map((t) => `<span class="st tone-${t.tone}"><i></i>${t.label}</span>`).join("");

  function card(p, x, w) {
    const wk = App.weekOf(p, x.date);
    const carried = wk < w;
    const late = !M.isDone(x) && M.isLate(x);
    const turn = M.turn(x);
    const mine = turn && (turn === "admin") === App.isAdmin();
    let kind = M.isTask(x) ? "" : U.esc(M.fmtLabel(x.format));
    if (!M.isTask(x) && x.title.trim().toLowerCase() === M.fmtLabel(x.format).toLowerCase()) kind = "";
    const pr = M.isTask(x) ? M.checkProgress(x) : { total: 0 };
    return `
      <a class="wcard ${M.isDone(x) ? "done" : ""} ${mine ? "mine" : ""}" href="${App.itemHref(x)}" data-id="${x.id}" ${App.isAdmin() ? `draggable="true"` : `draggable="false"`}>
        <b class="wtitle">${U.esc(x.title)}</b>
        ${App.isAdmin() ? `<button class="wedit" data-action="card-rename" data-id="${x.id}" title="Renomear" aria-label="Renomear">${U.icon("edit", 13)}</button>` : ""}
        ${M.isTask(x) ? `<span class="wtype">${App.dtypeChip(x, true)}</span>` : ""}
        <span class="wmeta">${kind ? `${kind}<span class="sep">·</span>` : ""}${pr.total ? `${pr.done}/${pr.total}<span class="sep">·</span>` : ""}<span class="${late ? "late" : ""}">${App.shortDate(x.date)}</span>${App.isAdmin() && !M.isDone(x) && M.turn(x) === "admin" ? `<span class="sep">·</span>${fmtMin(M.estOf(x, App.ws))}` : ""}</span>
        ${M.tags(x).length || carried ? `<span class="wtags">${App.tagHtml(x)}${carried ? `<span class="st tone-red"><i></i>Veio da S${wk}</span>` : ""}</span>` : ""}
      </a>`;
  }

  App.views.visao = {
    render() {
      const p = App.p, admin = App.isAdmin();
      const cur = App.currentWeek(p);
      const w = Math.max(1, selWeek[p.id] || cur);
      const allItems = App.weekItems(p, w);
      const hasTasks = allItems.some(M.isTask);
      const bf = hasTasks ? boardFilt : "tudo";
      const items = bf === "conteudo" ? allItems.filter((x) => !M.isTask(x)) : bf === "demandas" ? allItems.filter(M.isTask) : allItems;
      const done = items.filter(M.isDone).length;
      const wStart = App.weekStart(p, w), wEnd = App.weekEnd(p, w);
      const report = ((p.settings.reports || {})[w]);
      const range = `${wStart.getDate()} ${wStart.getMonth() !== wEnd.getMonth() ? U.MES_CURTO[wStart.getMonth()] + " " : ""}a ${wEnd.getDate()} ${U.MES_CURTO[wEnd.getMonth()]}`;
      const missing = admin && M.slotsForWeek(p, App.ws, wStart).some((s) => !(p.settings.gen || []).includes(s.key));
      const briefingOpen = !["enviado", "dispensado"].includes(p.briefing_status);

      const col = (st) => {
        const list = items.filter((x) => st.statuses.includes(x.status));
        return `<div class="wcol tone-${st.tone} ${list.length ? "" : "is-empty"}" data-stage="${st.key}">
          <div class="wcol-h"><span class="dot"></span><b>${st.label}</b><em>${list.length || ""}</em></div>
          <div class="wcol-body">
            ${list.map((x) => card(p, x, w)).join("")}
            ${admin && st.key === "demanda" ? `
              ${missing ? `<button class="wadd" data-action="week-fill" data-w="${w}">${U.icon("calendar", 14)} Puxar conteúdos da agenda</button>` : ""}
              <button class="wadd" data-action="item-new" data-w="${w}">${U.icon("plus", 14)} Adicionar</button>` : ""}
          </div>
        </div>`;
      };

      return {
        title: admin ? U.esc(p.client_name) : "Sua semana",
        sub: admin ? U.esc(M.scheduleText(M.scheduleOf(p, App.ws)) || "Sem agenda de postagem") : "",
        actions: admin
          ? `<button class="btn" data-action="ai-plan" data-w="${w}">${U.icon("sparkle", 14)} Planejar com IA</button><button class="btn" data-action="week-report" data-w="${w}">${U.icon("send", 14)} Resumo da semana</button><button class="icon-btn" data-action="project-settings" title="Configurações do cliente" aria-label="Configurações do cliente">${U.icon("settings", 16)}</button>`
          : "",
        html: `
          ${briefingOpen ? (admin
            ? (App.week(p) <= 2 ? `<div class="callout">${U.icon("briefing", 16)}<div><b>Briefing ainda não enviado</b></div><a class="btn btn-sm" href="#/p/${p.id}/briefing">Ver</a><button class="btn btn-sm btn-ghost" data-action="briefing-skip">Não precisa</button></div>` : "")
            : `<div class="callout callout-orange">${U.icon("briefing", 16)}<div><b>Responda o briefing</b><span>Leva uns 10 minutos e guia todo o projeto.</span></div><a class="btn btn-primary" href="#/p/${p.id}/briefing">Começar</a></div>`) : ""}
          <div class="wnav">
            <button class="icon-btn" data-action="week-sel" data-w="${w - 1}" ${w <= 1 ? "disabled" : ""} aria-label="Semana anterior">${U.icon("back", 16)}</button>
            <div class="wnav-t"><b>Semana ${w}</b><span>${range}</span></div>
            <button class="icon-btn" data-action="week-sel" data-w="${w + 1}" aria-label="Próxima semana">${U.icon("next", 16)}</button>
            ${w !== cur ? `<button class="link-btn small" data-action="week-sel" data-w="${cur}">${w < cur ? "Ir para esta semana" : "Voltar para esta semana"}</button>` : `<span class="wnav-now">Esta semana</span>`}
            ${hasTasks ? `<div class="seg wfilt">${[["tudo", "Tudo"], ["conteudo", "Conteúdos"], ["demandas", "Demandas"]].map(([k, l]) => `<button class="${bf === k ? "on" : ""}" data-action="board-filt" data-f="${k}">${l}</button>`).join("")}</div>` : ""}
            <span class="wnav-count">${items.length ? `${done} de ${items.length} prontos` : ""}</span>
          </div>
          <div class="wboard">${M.STAGES.map(col).join("")}</div>
          ${report && (report.published || admin) ? `
            <section class="panel panel-pad report-card">
              <div class="sec-h"><h2>Resumo da semana ${w}</h2><span class="muted small">${report.published ? `Enviado ${U.relTime(report.at)}` : "Rascunho, o cliente ainda não vê"}</span></div>
              <div class="report-text">${U.nl2br(report.text)}</div>
            </section>` : ""}`
      };
    }
  };

  App.views.visao.mount = (root) => {
    if (!App.isAdmin()) return;
    let dragId = null;
    root.querySelectorAll(".wcard[draggable=true]").forEach((c) => {
      c.addEventListener("dragstart", (e) => { dragId = c.dataset.id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId); c.classList.add("dragging"); });
      c.addEventListener("dragend", () => { c.classList.remove("dragging"); root.querySelectorAll(".wcol").forEach((k) => k.classList.remove("drop")); });
    });
    root.querySelectorAll(".wcol").forEach((col) => {
      col.addEventListener("dragover", (e) => { if (!dragId) return; e.preventDefault(); col.classList.add("drop"); });
      col.addEventListener("dragleave", (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove("drop"); });
      col.addEventListener("drop", async (e) => {
        e.preventDefault(); col.classList.remove("drop");
        const x = App.posts.find((p) => p.id === dragId); dragId = null; if (!x) return;
        const stage = col.dataset.stage;
        if (M.stageOf(x).key === stage) return;
        let status, extra = {};
        if (stage === "demanda") status = "ideia";
        else if (stage === "producao") { status = x.status === "roteiro" ? "gravado" : "edicao"; if (x.status === "roteiro") extra.recorded_at = new Date().toISOString(); }
        else if (stage === "gravacao") {
          if (M.isTask(x)) { U.toast("Tarefa não passa pela gravação.", "erro"); return; }
          if (!(M.FORMATS[x.format] || {}).record) { U.toast(`${M.fmtLabel(x.format)} não tem gravação.`, "erro"); return; }
          status = "roteiro";
        }
        else if (stage === "aprovacao") {
          status = "aprovacao";
          if (!M.isTask(x) && !(x.media || []).length && !x.video_link && !x.caption && !M.hasContent(x)) { U.toast("Adicione as artes, o vídeo ou a legenda antes de mandar para aprovação.", "erro"); return; }
        } else status = x.status === "publicado" ? "publicado" : "aprovado";
        const saved = await App.run(() => App.B.updatePost(x.id, { status, ...extra }), { ok: `Movido para ${M.STAGES.find((s) => s.key === stage).label}.` });
        const i = App.posts.findIndex((p) => p.id === x.id); App.posts[i] = saved;
        App.render();
      });
    });
  };

  // ---------- ações ----------
  let boardFilt = "tudo";
  Object.assign(App.actions, {
    "board-filt": (el) => { boardFilt = el.dataset.f; App.render(); },
    "week-sel": (el) => { const w = +el.dataset.w; if (w < 1) return; selWeek[App.p.id] = w; App.render(); },
    "week-fill": async (el) => {
      const p = App.p, w = +el.dataset.w;
      const n = await App.fillWeeks(p, [App.weekStart(p, w)]);
      App.posts = await App.B.listPosts(p.id);
      U.toast(n ? `${n} conteúdo${n > 1 ? "s" : ""} da agenda criado${n > 1 ? "s" : ""}.` : "A agenda desta semana já está no quadro.");
      App.render();
    },
    "briefing-skip": async () => {
      await App.saveProject({ briefing_status: "dispensado" }, "Ok, o briefing não aparece mais como pendente.");
      App.render();
    },
    "card-rename": (el) => {
      const card = el.closest(".wcard"), t = card.querySelector(".wtitle");
      const x = App.posts.find((p) => p.id === el.dataset.id); if (!x) return;
      card.setAttribute("draggable", "false"); card.classList.add("editing");
      t.contentEditable = "true"; t.focus();
      const r = document.createRange(); r.selectNodeContents(t); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
      card.addEventListener("click", stop, true);
      const done = async (keep) => {
        t.contentEditable = "false"; card.classList.remove("editing"); card.setAttribute("draggable", "true");
        setTimeout(() => card.removeEventListener("click", stop, true), 0);
        const v = t.textContent.trim();
        if (!keep || !v || v === x.title) { t.textContent = x.title; return; }
        const saved = await App.run(() => App.B.updatePost(x.id, { title: v }));
        Object.assign(x, saved);
      };
      t.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); t.blur(); } if (e.key === "Escape") { t.textContent = x.title; t.blur(); } });
      t.addEventListener("blur", () => done(true), { once: true });
    },
    "item-new": (el) => {
      const p = App.p, w = +el.dataset.w || App.currentWeek(p);
      const due = U.iso(U.addDays(App.weekStart(p, w), 4));
      U.modal({
        title: `Novo item na semana ${w}`,
        body: `
          <div class="stack">
            <div class="seg" id="ni-kind"><button class="on" data-k="conteudo" type="button">Conteúdo</button><button data-k="tarefa" type="button">Tarefa</button></div>
            <label class="field"><span>Título</span><input id="ni-title" placeholder="Ex.: Reels sobre manchas de sol"></label>
            <div class="grid-2">
              <label class="field" id="ni-format-f"><span>Formato</span><select id="ni-format">${Object.entries(M.FORMATS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></label>
              <label class="field" id="ni-owner-f" hidden><span>Quem faz</span><select id="ni-owner"><option value="admin">Eu</option><option value="client">Cliente</option></select></label>
              <label class="field"><span>Data</span><input id="ni-date" type="date" value="${due}"></label>
            </div>
          </div>`,
        actions: `<button class="btn" data-action="close-modal">Cancelar</button><button class="btn btn-primary" id="ni-ok">Criar</button>`,
        onOpen: (m) => {
          let kind = "conteudo";
          m.querySelectorAll("#ni-kind button").forEach((b) => b.onclick = () => {
            kind = b.dataset.k; m.querySelectorAll("#ni-kind button").forEach((x) => x.classList.toggle("on", x === b));
            m.querySelector("#ni-format-f").hidden = kind === "tarefa"; m.querySelector("#ni-owner-f").hidden = kind !== "tarefa";
          });
          m.querySelector("#ni-ok").onclick = async () => {
            const title = m.querySelector("#ni-title").value.trim() || (kind === "tarefa" ? "Nova tarefa" : "Novo conteúdo");
            const data = { project_id: p.id, kind, title, date: m.querySelector("#ni-date").value || due, status: "ideia" };
            if (kind === "tarefa") Object.assign(data, { owner: m.querySelector("#ni-owner").value, format: "post" });
            else Object.assign(data, { format: m.querySelector("#ni-format").value, owner: "admin", line: ((p.strategy.lines || [])[0] || {}).id || null });
            const post = await App.run(() => App.B.createPost(data));
            App.posts.push(post);
            U.closeModal();
            location.hash = `#/p/${p.id}/calendario/${post.id}`;
          };
        }
      });
    },
    "week-report": (el) => {
      const p = App.p, w = +el.dataset.w || App.currentWeek(p);
      const prev = (p.settings.reports || {})[w];
      const text = prev ? prev.text : App.buildWeekReport(p, w);
      U.modal({
        title: `Resumo da semana ${w}`,
        wide: true,
        body: `<p class="muted small" style="margin-bottom:10px">Montado com os dados da semana. Edite o que quiser antes de enviar.</p><textarea id="wr-text" rows="16">${U.esc(text)}</textarea>`,
        actions: `${prev ? `<button class="btn" id="wr-redo">Remontar</button>` : ""}<button class="btn" id="wr-ai">${U.icon("sparkle", 14)} Reescrever com IA</button><button class="btn" id="wr-copy">${U.icon("copy", 14)} Copiar para o WhatsApp</button><button class="btn btn-primary" id="wr-pub">Publicar no portal</button>`,
        onOpen: (m) => {
          const ta = m.querySelector("#wr-text");
          const save = async (published) => {
            const reports = { ...(p.settings.reports || {}), [w]: { text: ta.value, at: new Date().toISOString(), published } };
            await App.saveProject({ settings: { ...p.settings, reports } }, published ? "Resumo publicado. O cliente já vê no portal." : null);
          };
          m.querySelector("#wr-copy").onclick = async () => {
            try { await navigator.clipboard.writeText(ta.value); U.toast("Resumo copiado."); } catch (e) { ta.select(); document.execCommand("copy"); U.toast("Resumo copiado."); }
            await save(!!(prev && prev.published));
          };
          m.querySelector("#wr-pub").onclick = async () => { await save(true); U.closeModal(); App.render(); };
          const redo = m.querySelector("#wr-redo"); if (redo) redo.onclick = () => (ta.value = App.buildWeekReport(p, w));
          m.querySelector("#wr-ai").onclick = async (ev) => {
            const b = ev.currentTarget; b.disabled = true;
            try { const o = await App.aiWeekReport(p, w, ta.value); if (o && o.texto) ta.value = o.texto; } catch (e) { U.toast("A IA falhou: " + e.message, "erro"); }
            b.disabled = false;
          };
        }
      });
    }
  });

  // ---------- resumo de sexta ----------
  App.buildWeekReport = (p, w) => {
    const items = App.weekItems(p, w);
    const pub = items.filter((x) => x.status === "publicado" && !M.isTask(x));
    const ready = items.filter((x) => ["aprovado", "agendado"].includes(x.status) && !M.isTask(x));
    const prod = items.filter((x) => M.stageOf(x).key === "producao" && !M.isTask(x) && x.status !== "roteiro");
    const toRecord = App.posts.filter((x) => x.status === "roteiro");
    const toApprove = App.posts.filter((x) => x.status === "aprovacao" && !M.isTask(x));
    const clientTasks = App.posts.filter((x) => M.isTask(x) && x.owner === "client" && !M.isDone(x));
    const tasksDone = items.filter((x) => M.isTask(x) && M.isDone(x) && x.owner === "admin");
    const next = App.posts.filter((x) => App.weekOf(p, x.date) === w + 1);
    const list = (arr) => arr.map((x) => `• ${x.title}`).join("\n");
    const name = App.firstName(p.client_name);
    const parts = [`Oi, ${name}! Resumo da semana ${w} do seu projeto.`];
    if (pub.length) parts.push(`Publicado\n${list(pub)}`);
    if (ready.length) parts.push(`Pronto para publicar\n${list(ready)}`);
    if (tasksDone.length) parts.push(`Entregue\n${list(tasksDone)}`);
    if (prod.length) parts.push(`Em produção\n${list(prod)}`);
    const you = [];
    if (toRecord.length) you.push(`• Gravar ${toRecord.length} roteiro${toRecord.length > 1 ? "s" : ""}`);
    if (toApprove.length) you.push(`• Aprovar ${toApprove.length} conteúdo${toApprove.length > 1 ? "s" : ""}`);
    clientTasks.forEach((x) => you.push(`• ${x.title}`));
    if (you.length) parts.push(`O que depende de você\n${you.join("\n")}`);
    if (next.length) parts.push(`Na próxima semana\n• ${next.filter((x) => !M.isTask(x)).length} conteúdos planejados${next.some(M.isTask) ? `\n${list(next.filter(M.isTask))}` : ""}`);
    parts.push(`Está tudo no portal: ${location.origin + location.pathname}`);
    return parts.join("\n\n");
  };
})();
