/* Tela Hoje (todos os clientes), modo foco e configurações do Ian */
(function () {
  let groupBy = "cliente";
  const closed = new Set((() => { try { return JSON.parse(localStorage.getItem("portal-closed") || "[]"); } catch (e) { return []; } })());
  const saveClosed = () => { try { localStorage.setItem("portal-closed", JSON.stringify([...closed])); } catch (e) {} };

  const projOf = (id) => App.projects.find((p) => p.id === id);
  const endOfWeek = () => { const t = U.today(); return U.addDays(t, (7 - t.getDay()) % 7); }; // até domingo

  function myQueue() {
    const ws = App.ws;
    const active = new Set(App.projects.filter((p) => !p.archived).map((p) => p.id));
    return (App.allPosts || []).filter((x) => active.has(x.project_id) && M.turn(x) === "admin" && !M.isDone(x) && (M.actionOf(x) || M.isTask(x)))
      .map((x) => ({ x, p: projOf(x.project_id), est: M.estOf(x, ws) }))
      .sort((a, b) => (a.x.date || "9").localeCompare(b.x.date || "9"));
  }

  function waitingClients() {
    const active = new Set(App.projects.filter((p) => !p.archived).map((p) => p.id));
    const limit = Date.now() - 48 * 3600 * 1000;
    return (App.allPosts || []).filter((x) => active.has(x.project_id) && M.turn(x) === "client" && x.updated_at && new Date(x.updated_at).getTime() < limit)
      .map((x) => ({ x, p: projOf(x.project_id), days: Math.floor((Date.now() - new Date(x.updated_at).getTime()) / 86400000) }))
      .sort((a, b) => b.days - a.days);
  }

  const actionLabel = (x) => (M.isTask(x) ? M.dtypeOf(x, App.ws).label : M.ACTIONS[M.actionOf(x)] || "");

  function row(it, inClient) {
    const { x, p, est } = it;
    const late = M.isLate(x);
    return `
      <div class="row trow">
        <span class="row-date ${late ? "late" : ""}">${App.shortDate(x.date)}</span>
        <a class="row-main" href="#/p/${x.project_id}/${M.isTask(x) ? "demandas" : "calendario"}/${x.id}">
          <span class="row-title">${U.esc(x.title)}</span>
          <span class="row-sub">${inClient ? "" : `<i class="cdot" style="background:${App.clientColor(p)}"></i>${U.esc(p.client_name)} · `}${actionLabel(x)}${M.isLate(x) && inClient ? " · atrasada" : ""}</span>
        </a>
        <div class="row-end">
          <span class="muted small num">${App.fmtMin(est)}</span>
          <button class="btn btn-sm" data-action="focus-start" data-id="${x.id}">${U.icon("play", 12)} Focar</button>
        </div>
      </div>`;
  }

  App.renderToday = () => {
    App.route = { name: "today" };
    const q = myQueue();
    const t = U.todayIso(), eow = U.iso(endOfWeek());
    const late = q.filter((i) => i.x.date && i.x.date < t);
    const today = q.filter((i) => i.x.date === t);
    const week = q.filter((i) => i.x.date && i.x.date > t && i.x.date <= eow);
    const later = q.filter((i) => !i.x.date || i.x.date > eow);
    const weekLoad = [...late, ...today, ...week].reduce((a, i) => a + i.est, 0);
    const cap = (+App.ws.weekly_hours || 25) * 60;
    const pct = Math.min(100, (weekLoad / cap) * 100);
    const tone = weekLoad > cap ? "red" : weekLoad > cap * 0.85 ? "amber" : "green";
    const todayMin = [...late, ...today].reduce((a, i) => a + i.est, 0);
    App.todayCount = late.length + today.length;
    const waiting = waitingClients();
    const d = U.today();

    const section = (title, items, tone2) => items.length ? `
      <section class="sec">
        <div class="sec-h"><h2>${title} <span class="faint">${items.length} · ${App.fmtMin(items.reduce((a, i) => a + i.est, 0))}</span></h2></div>
        <div class="list ${tone2 || ""}">${items.map(row).join("")}</div>
      </section>` : "";

    const waitRow = (w, inClient) => `
          <div class="row trow">
            <span class="row-date late">${w.days} dias</span>
            <a class="row-main" href="#/p/${w.x.project_id}/${M.isTask(w.x) ? "demandas" : "calendario"}/${w.x.id}"><span class="row-title">${U.esc(w.x.title)}</span><span class="row-sub">${inClient ? "" : `<i class="cdot" style="background:${App.clientColor(w.p)}"></i>${U.esc(w.p.client_name)} · `}${w.x.status === "roteiro" ? "esperando gravação" : w.x.status === "aprovacao" ? "esperando aprovação" : `${M.dtypeOf(w.x, App.ws).label.toLowerCase()} com o cliente`}</span></a>
            <div class="row-end"><button class="btn btn-sm" data-action="nudge" data-id="${w.x.id}">${U.icon("whatsapp", 13)} Lembrar</button></div>
          </div>`;

    let body;
    if (groupBy === "cliente") {
      const blocks = App.projects.filter((p) => !p.archived).map((p) => {
        const mine = q.filter((i) => i.p.id === p.id);
        const due = mine.filter((i) => i.x.date && i.x.date <= eow);
        const after = mine.length - due.length;
        const lateN = due.filter((i) => i.x.date < t).length;
        const wait = waiting.filter((w) => w.p.id === p.id);
        const cw = App.currentWeek(p);
        const wItems = App.weekItems(p, cw, (App.allPosts || []).filter((x) => x.project_id === p.id));
        const wDone = wItems.filter(M.isDone).length;
        const mins = due.reduce((a, i) => a + i.est, 0);
        return { p, due, after, lateN, wait, wDone, wTotal: wItems.length, mins, score: lateN * 100 + due.length * 10 + wait.length };
      }).sort((a, b) => b.score - a.score || a.p.client_name.localeCompare(b.p.client_name));
      body = blocks.map((b) => {
        const av = App.url((b.p.settings || {}).avatar);
        const empty = !b.due.length && !b.wait.length;
        const isClosed = closed.has(b.p.id) || (empty && !closed.has("open:" + b.p.id));
        return `
          <section class="cblock ${isClosed ? "closed" : ""} ${empty ? "quiet" : ""}" style="--cc:${App.clientColor(b.p)}">
            <button class="cblock-h" data-action="cblock-toggle" data-id="${b.p.id}" data-empty="${empty ? 1 : 0}" aria-expanded="${!isClosed}">
              <div class="avatar avatar-lg">${av ? `<img src="${U.esc(av)}" alt="">` : U.esc(U.initials(b.p.client_name))}</div>
              <div class="cblock-name"><b>${U.esc(b.p.client_name)}</b><small>${b.wTotal ? `${b.wDone} de ${b.wTotal} prontos nesta semana` : "Nada planejado nesta semana"}</small></div>
              <div class="cblock-stats">
                ${b.lateN ? `<span class="st tone-red"><i></i>${b.lateN} atrasada${b.lateN > 1 ? "s" : ""}</span>` : ""}
                ${b.wait.length ? `<span class="st tone-amber"><i></i>${b.wait.length} parado${b.wait.length > 1 ? "s" : ""} com o cliente</span>` : ""}
                <span class="muted small num">${b.due.length ? `${b.due.length} tarefa${b.due.length > 1 ? "s" : ""} · ${App.fmtMin(b.mins)}` : "Em dia"}</span>
              </div>
              ${U.icon("next", 16, "cblock-chev")}
            </button>
            <div class="cblock-body">
              ${b.due.length ? `<div class="list">${b.due.map((i) => row(i, true)).join("")}</div>` : `<p class="muted small">Nada seu com prazo até domingo.</p>`}
              ${b.wait.length ? `<div class="cblock-sub">Esperando o cliente</div><div class="list">${b.wait.map((w) => waitRow(w, true)).join("")}</div>` : ""}
              <div class="cblock-foot">${b.after ? `<span class="muted small">Mais ${b.after} nas próximas semanas</span>` : "<span></span>"}<a class="btn btn-sm" href="#/p/${b.p.id}/visao">Abrir projeto ${U.icon("next", 13)}</a></div>
            </div>
          </section>`;
      }).join("");
      if (!blocks.length) body = App.empty("Nenhum cliente ativo", "Cadastre um cliente em Clientes para começar.");
    } else if (groupBy === "prazo") {
      body = section("Atrasadas", late, "list-late") + section("Hoje", today) + section("Até domingo", week) + section("Depois", later.slice(0, 5)) + (later.length > 5 ? `<p class="muted small" style="margin-top:-14px">E mais ${later.length - 5} nas próximas semanas, nas páginas de cada cliente.</p>` : "");
    } else {
      const groups = {};
      [...late, ...today, ...week].forEach((i) => { const k = M.isTask(i.x) ? "tarefa" : M.actionOf(i.x); (groups[k] = groups[k] || []).push(i); });
      body = Object.keys(M.ACTIONS).filter((k) => groups[k]).map((k) => section(`${M.ACTIONS[k]}`, groups[k])).join("");
      if (body) body = `<p class="muted small" style="margin-top:-12px">Tarefas até domingo agrupadas por tipo. Fazer as do mesmo tipo em sequência rende mais.</p>` + body;
    }
    if (!q.length && groupBy !== "cliente") body = App.empty("Nada esperando por você", "Quando houver tarefa sua em algum cliente, ela aparece aqui.");

    // novidades dos clientes nos últimos 4 dias
    const since = Date.now() - 4 * 86400000;
    const ev = [];
    (App.allPosts || []).forEach((x) => {
      const p = App.projects.find((q) => q.id === x.project_id); if (!p || p.archived) return;
      const add = (at, verb, tone) => { if (at && new Date(at).getTime() > since) ev.push({ at, verb, tone, p, x }); };
      add(x.approved_at, "aprovou", "green");
      add(x.recorded_at, "gravou", "amber");
      if (x.status === "ajuste") add(x.updated_at, "pediu ajuste em", "red");
    });
    ev.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const viral = App.refOfDay ? App.refOfDay(t) : null;
    const top = (ev.length || viral) ? `
      <div class="today-top">
        <section class="panel news">
          <div class="news-h"><b>Novidades dos clientes</b><span class="muted small">últimos 4 dias</span></div>
          ${ev.length ? ev.slice(0, 6).map((e) => `<a class="news-row" href="#/p/${e.p.id}/${M.isTask(e.x) ? "demandas" : "calendario"}/${e.x.id}"><span class="cdot" style="background:${App.clientColor(e.p)}"></span><span class="news-t"><b>${U.esc(App.firstName(e.p.client_name))}</b> ${e.verb} <span class="tone-${e.tone} news-x">${U.esc(e.x.title)}</span></span><span class="faint small">${U.relTime(e.at)}</span></a>`).join("") : `<p class="muted small news-empty">Nada novo. Quando um cliente aprovar, gravar ou pedir ajuste, aparece aqui.</p>`}
        </section>
        ${viral ? `<a class="panel vday" href="#/estudio/dia/${t}">
          <span class="vday-c">${viral.cover ? `<img src="${U.esc(viral.cover)}" alt="">` : `<span class="vday-ph">${U.icon("play", 16)}</span>`}</span>
          <span class="vday-b"><small>${U.icon("bolt", 12)} Viral do dia</small><b>${U.esc(viral.title || "Referência do dia")}</b><span>Adaptar para os clientes ${U.icon("next", 12)}</span></span>
        </a>` : ""}
      </div>` : "";

    App.shell(`
      ${top}
      <div class="load tone-${tone}">
        <div class="load-top"><b>Carga da semana</b><span class="num muted">${App.fmtMin(weekLoad)} de ${App.ws.weekly_hours || 25}h${weekLoad > cap ? ` · passou ${App.fmtMin(weekLoad - cap)}` : ""}</span></div>
        <div class="load-bar"><span style="width:${pct}%"></span></div>
      </div>
      <div class="dash-tools">
        <div class="seg">
          <button class="${groupBy === "cliente" ? "on" : ""}" data-action="today-group" data-v="cliente">Por cliente</button>
          <button class="${groupBy === "prazo" ? "on" : ""}" data-action="today-group" data-v="prazo">Por prazo</button>
          <button class="${groupBy === "tipo" ? "on" : ""}" data-action="today-group" data-v="tipo">Por tipo</button>
        </div>
      </div>
      ${body}
      ${waiting.length && groupBy !== "cliente" ? `
      <section class="sec">
        <div class="sec-h"><h2>Parado com clientes <span class="faint">${waiting.length}</span></h2><span class="muted small">Há mais de 2 dias sem resposta</span></div>
        <div class="list">${waiting.map((w) => waitRow(w)).join("")}</div>
      </section>` : ""}
    `, {
      title: "Hoje",
      actions: `<button class="btn btn-primary" data-action="demand-global">${U.icon("plus", 14)} Nova demanda</button>`,
      sub: `${U.DIAS[d.getDay()].replace(/^./, (c) => c.toUpperCase())}, ${d.getDate()} de ${U.MESES[d.getMonth()]} · ${late.length + today.length} tarefa${late.length + today.length === 1 ? "" : "s"} para hoje, ${App.fmtMin(todayMin)}`,
      crumbs: [{ label: "Hoje" }]
    });
    resumeFocus();
  };

  Object.assign(App.actions, {
    "today-group": (el) => { groupBy = el.dataset.v; App.renderToday(); },
    "cblock-toggle": (el) => {
      const id = el.dataset.id, sec = el.closest(".cblock");
      const nowClosed = !sec.classList.contains("closed");
      sec.classList.toggle("closed", nowClosed); el.setAttribute("aria-expanded", String(!nowClosed));
      if (el.dataset.empty === "1") { nowClosed ? closed.delete("open:" + id) : closed.add("open:" + id); }
      else { nowClosed ? closed.add(id) : closed.delete(id); }
      saveClosed();
    },
    nudge: async (el) => {
      const x = (App.allPosts || []).find((y) => y.id === el.dataset.id) || App.posts.find((y) => y.id === el.dataset.id);
      const p = projOf(x.project_id);
      const what = x.status === "roteiro" ? `gravar o roteiro "${x.title}"` : x.status === "aprovacao" ? `aprovar "${x.title}"` : `"${x.title}"`;
      const msg = `Oi, ${App.firstName(p.client_name)}! Passando para lembrar de ${what}. Está tudo no portal: ${location.origin + location.pathname}`;
      const phone = (p.settings || {}).phone;
      if (phone) window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
      else { try { await navigator.clipboard.writeText(msg); } catch (e) {} U.toast("Mensagem copiada. Cadastre o WhatsApp do cliente nas configurações do projeto para abrir direto."); }
    }
  });

  // ---------- modo foco ----------
  const FKEY = "portal-focus";
  const readFocus = () => { try { return JSON.parse(localStorage.getItem(FKEY) || "null"); } catch (e) { return null; } };
  const writeFocus = (f) => { try { f ? localStorage.setItem(FKEY, JSON.stringify(f)) : localStorage.removeItem(FKEY); } catch (e) {} };
  let tick = null;

  const findItem = (id) => (App.allPosts || []).find((y) => y.id === id) || (App.posts || []).find((y) => y.id === id);

  function elapsed(f) { return (f.acc || 0) + (f.running ? Date.now() - f.start : 0); }
  const clock = (ms) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return `${h ? h + ":" : ""}${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`; };

  function showFocus(f) {
    const x = findItem(f.id); if (!x) { writeFocus(null); return; }
    const p = projOf(x.project_id) || App.p;
    document.getElementById("focus") && document.getElementById("focus").remove();
    const el = document.createElement("div");
    el.id = "focus"; el.className = "focus";
    const est = M.estOf(x, App.ws);
    const a = M.actionOf(x);
    el.innerHTML = `
      <div class="focus-card">
        <div class="focus-top"><span class="row-sub"><i class="cdot" style="background:${App.clientColor(p)}"></i>${U.esc(p.client_name)} · ${actionLabel(x)}</span><button class="icon-btn" data-f="min" title="Minimizar" aria-label="Minimizar">${U.icon("arrowDown", 16)}</button></div>
        <h2>${U.esc(x.title)}</h2>
        <div class="focus-clock num" id="f-clock">${clock(elapsed(f))}</div>
        <div class="muted small">Estimado: ${App.fmtMin(est)}${x.spent_min ? ` · já registrado: ${App.fmtMin(x.spent_min)}` : ""}</div>
        <div class="focus-actions">
          <button class="btn" data-f="toggle">${f.running ? "Pausar" : "Continuar"}</button>
          <a class="btn" href="#/p/${x.project_id}/${M.isTask(x) ? "demandas" : "calendario"}/${x.id}" data-f="open">Abrir item</a>
          <button class="btn btn-primary" data-f="done">Concluir</button>
        </div>
        <div class="focus-next" hidden>
          <div class="field-label">Tempo salvo. Para onde vai agora?</div>
          <div class="focus-actions">
            ${M.isTask(x) ? `<button class="btn btn-primary" data-next="aprovado">Marcar como concluída</button>` : ""}
            ${!M.isTask(x) && a === "roteiro" ? `<button class="btn btn-primary" data-next="roteiro">Mandar para gravar</button>` : ""}
            ${!M.isTask(x) && ["arte", "edicao", "ajuste"].includes(a) ? `<button class="btn btn-primary" data-next="aprovacao">Enviar para aprovação</button>` : ""}
            ${!M.isTask(x) && a === "agendar" ? `<button class="btn btn-primary" data-next="agendado">Marcar como agendado</button>` : ""}
            <button class="btn" data-next="">Deixar como está</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(el);
    if (f.min) el.classList.add("mini");
    clearInterval(tick);
    tick = setInterval(() => { const c = document.getElementById("f-clock"); if (!c) return clearInterval(tick); const cur = readFocus(); if (cur) c.textContent = clock(elapsed(cur)); }, 1000);

    el.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-f],[data-next]");
      if (!b) { if (el.classList.contains("mini")) { el.classList.remove("mini"); const cur = readFocus(); cur.min = false; writeFocus(cur); } return; }
      const cur = readFocus();
      if (b.dataset.f === "toggle") {
        if (cur.running) { cur.acc = elapsed(cur); cur.running = false; } else { cur.start = Date.now(); cur.running = true; }
        writeFocus(cur); showFocus(cur); return;
      }
      if (b.dataset.f === "min") { e.stopPropagation(); cur.min = true; writeFocus(cur); el.classList.add("mini"); return; }
      if (b.dataset.f === "open") { cur.min = true; writeFocus(cur); el.classList.add("mini"); return; }
      if (b.dataset.f === "done") {
        const mins = Math.max(1, Math.round(elapsed(cur) / 60000));
        const spent = (+x.spent_min || 0) + mins;
        await App.run(() => App.B.updatePost(x.id, { spent_min: spent }), { ok: `${App.fmtMin(mins)} registrados.` });
        x.spent_min = spent;
        writeFocus(null); clearInterval(tick);
        el.querySelector(".focus-actions").hidden = true;
        el.querySelector(".focus-next").hidden = false;
        return;
      }
      if (b.dataset.next !== undefined) {
        const st = b.dataset.next;
        if (st) {
          const saved = await App.run(() => App.B.updatePost(x.id, { status: st }), { ok: "Etapa atualizada." });
          Object.assign(x, saved);
          const i = (App.posts || []).findIndex((y) => y.id === x.id); if (i >= 0) App.posts[i] = saved;
        }
        el.remove();
        if (App.route.name === "today") App.renderToday(); else if (App.p) App.render();
      }
    });
  }

  function resumeFocus() { const f = readFocus(); if (f && !document.getElementById("focus")) showFocus(f); }
  App.resumeFocus = resumeFocus;

  App.actions["focus-start"] = (el) => {
    const cur = readFocus();
    if (cur && cur.id !== el.dataset.id) { U.toast("Conclua ou pause a tarefa em foco antes de começar outra.", "erro"); resumeFocus(); return; }
    const f = cur || { id: el.dataset.id, start: Date.now(), acc: 0, running: true };
    writeFocus(f); showFocus(f);
  };

  // ---------- configurações ----------
  App.renderConfig = () => {
    App.route = { name: "config" };
    const ws = App.ws;
    const dur = ws.durations || {};
    const taskRows = (list) => list.map((t, i) => `
      <div class="tpl-row" data-i="${i}">
        <input type="number" min="1" max="52" value="${t.week}" data-k="week" aria-label="Semana">
        <input value="${U.esc(t.title)}" data-k="title" aria-label="Tarefa">
        <select data-k="owner" aria-label="Quem faz"><option value="admin" ${t.owner !== "client" ? "selected" : ""}>Eu</option><option value="client" ${t.owner === "client" ? "selected" : ""}>Cliente</option></select>
        <input type="number" min="0" value="${t.est || 0}" data-k="est" aria-label="Minutos">
        <button class="icon-btn" type="button" data-rm="${i}" aria-label="Remover">${U.icon("trash", 15)}</button>
      </div>`).join("");
    let tasks = U.clone(ws.tasks || []);
    const dtBlock = App.dtypesBlock(ws);
    let bq = U.clone(ws.briefing_q && ws.briefing_q.length ? ws.briefing_q : M.BRIEFING);
    const TYPES = { text: "Resposta curta", textarea: "Resposta longa", choice: "Escolha", files: "Arquivos" };
    const qRows = (list) => list.map((q, i) => `
      <div class="bq-row" data-i="${i}">
        <div class="bq-top">
          <span class="bq-n">${i + 1}</span>
          <input value="${U.esc(q.group || "")}" data-k="group" placeholder="Grupo" class="bq-group" aria-label="Grupo">
          <select data-k="type" aria-label="Tipo">${Object.entries(TYPES).map(([k, l]) => `<option value="${k}" ${q.type === k ? "selected" : ""}>${l}</option>`).join("")}</select>
          <button class="icon-btn" type="button" data-up="${i}" aria-label="Subir" ${i === 0 ? "disabled" : ""}>${U.icon("arrowUp", 14)}</button>
          <button class="icon-btn" type="button" data-down="${i}" aria-label="Descer" ${i === list.length - 1 ? "disabled" : ""}>${U.icon("arrowDown", 14)}</button>
          <button class="icon-btn" type="button" data-rmq="${i}" aria-label="Remover">${U.icon("trash", 14)}</button>
        </div>
        <input value="${U.esc(q.q || "")}" data-k="q" placeholder="Pergunta" aria-label="Pergunta">
        <input value="${U.esc(q.hint || "")}" data-k="hint" placeholder="Dica para o cliente (opcional)" aria-label="Dica">
        ${q.type === "choice" ? `<input value="${U.esc((q.options || []).join(", "))}" data-k="options" placeholder="Opções separadas por vírgula" aria-label="Opções">` : ""}
      </div>`).join("");
    App.shell(`
      <form id="f-ws" class="st-form">
        ${App.B.demo ? `<div class="callout">${U.icon("eye", 16)}<div><b>Demonstração</b><span>Esta página publicada não pode se conectar a outros sites, então a IA e o Apify não rodam aqui. No portal instalado, as duas funcionam com as chaves abaixo.</span></div></div>` : ""}
        <section id="ws-viral">
          <h3>Virais do Instagram <span class="muted small" style="font-weight:400">${(ws.apify_token || "").trim() ? "ligado" : "puxa os Reels que mais viralizaram na semana, no Brasil e fora"}</span></h3>
          <div class="grid-2">
            <label class="field"><span>Token do Apify <em>apify.com, em Settings, API &amp; Integrations</em></span><input type="password" name="apify_token" autocomplete="off" value="${U.esc(ws.apify_token || "")}" placeholder="apify_api_..."></label>
            <label class="field"><span>Mínimo de plays para entrar</span><input type="number" min="0" step="1000" name="viral_min" value="${+ws.viral_min || 50000}"></label>
          </div>
          <label class="field"><span>Hashtags para garimpar <em>do Brasil e de fora, separadas por vírgula</em></span><textarea name="viral_tags" rows="2">${U.esc(ws.viral_tags || "")}</textarea></label>
          <label class="field"><span>Perfis de referência <em>@ de quem você acompanha, separados por vírgula</em></span><textarea name="viral_profiles" rows="2" placeholder="@perfil1, @perfil2">${U.esc(ws.viral_profiles || "")}</textarea></label>
          <label class="ck"><input type="checkbox" name="viral_transcript" ${ws.viral_transcript ? "checked" : ""}><span>Transcrever a fala dos vídeos dos perfis de referência (a IA adapta melhor; o Apify cobra à parte por minuto de áudio)</span></label>
          <p class="muted small">O plano gratuito do Apify dá US$ 5 de uso por mês, e o coletor oficial cobra cerca de US$ 2,60 a cada mil Reels. Uma busca por semana usa uns 150 a 200 Reels.</p>
        </section>
        <section id="ws-ai">
          ${App.B.demo ? `<div class="callout callout-amber">${U.icon("alert", 16)}<div><b>Esta é a demonstração</b><span>Chaves coladas aqui ficam só neste navegador e não chegam ao seu portal. Cole a chave do Groq em ianhenrique-o.github.io/plataformaIH, em Configurações.</span></div></div>` : ""}
          <h3>IA e microfone <span class="muted small" style="font-weight:400">${App.ai.ready() ? (App.ai.provider() === "groq" ? "ligada pelo Groq, grátis" : "ligada pela Anthropic") : "desligada; cole a chave grátis do Groq"}</span></h3>
          <div class="grid-2">
            <label class="field"><span>Chave do Groq <em>grátis e sem cartão, em console.groq.com, API Keys. Liga o microfone e a IA do portal</em></span><input type="password" name="groq_key" autocomplete="off" value="${U.esc(ws.groq_key || "")}" placeholder="gsk_..."></label>
            <details class="rp-about"><summary>Chaves pagas (opcional)</summary>
              <div class="stack" style="margin-top:10px">
                <label class="field"><span>Chave da API da Anthropic <em>texto mais refinado e pesquisa de virais na internet, console.anthropic.com</em></span><input type="password" name="ai_key" autocomplete="off" value="${U.esc(ws.ai_key || "")}" placeholder="sk-ant-..."></label>
                <label class="field"><span>Chave da OpenAI <em>transcrição alternativa, platform.openai.com</em></span><input type="password" name="openai_key" autocomplete="off" value="${U.esc(ws.openai_key || "")}" placeholder="sk-..."></label>
              </div>
            </details>
            <label class="field"><span>Modelo</span><input name="ai_model" value="${U.esc(ws.ai_model || "claude-sonnet-5-5")}"></label>
          </div>
          <label class="field"><span>Nichos para a busca de trends <em>toda segunda, ao abrir o Estúdio</em></span><input name="niches" value="${U.esc(ws.niches || "")}" placeholder="${U.esc([...new Set(App.projects.filter((p) => !p.archived).map((p) => p.profession).filter(Boolean))].join(", ") || "Ex.: fonoaudiologia infantil, nutrição")}"></label>
          ${ws.last_sweep ? `<p class="muted small">Última busca de trends: ${U.relTime(ws.last_sweep)}.</p>` : ""}
          <label class="field"><span>Suas regras de escrita <em>valem para todos os clientes</em></span><textarea name="ai_rules" rows="6">${U.esc(ws.ai_rules || "")}</textarea></label>
          <p class="muted small">A chave fica guardada só na sua conta e nenhum cliente vê. A Anthropic cobra por uso, direto no seu cartão: o texto de cada adaptação e, na busca semanal, US$ 10 a cada mil pesquisas na web (cerca de 8 por semana).</p>
        </section>
        <section id="ws-dtypes">
          <h3>Tipos de demanda <span class="muted small" style="font-weight:400">o que aparece em "Nova demanda", além dos formatos de conteúdo</span></h3>
          ${dtBlock.html}
          <p class="muted small">Cada tipo pode ter ícone, cor, quem faz, se o cliente aprova e um checklist que já vem pronto ao criar. Demandas que já existem guardam o nome do tipo.</p>
        </section>
        <section>
          <h3>Capacidade</h3>
          <div class="grid-4"><label class="field"><span>Horas de produção por semana</span><input type="number" min="1" max="80" name="weekly_hours" value="${ws.weekly_hours || 25}"></label></div>
        </section>
        <section>
          <h3>Tempo de cada tipo de tarefa <span class="muted small" style="font-weight:400">em minutos, usado na carga da semana</span></h3>
          <div class="grid-3">${Object.entries(M.ACTIONS).map(([k, l]) => `<label class="field"><span>${l}</span><input type="number" min="0" name="d_${k}" value="${dur[k] != null ? dur[k] : ""}"></label>`).join("")}</div>
        </section>
        <section id="ws-sch">
          <h3>Agenda padrão de postagem <span class="muted small" style="font-weight:400">vem marcada em todo cliente novo; cada cliente pode ter a sua</span></h3>
          ${App.scheduleBlock(M.scheduleOf(null, ws))}
        </section>
        <section>
          <h3>Tarefas de início de projeto <span class="muted small" style="font-weight:400">semana do projeto em que cada uma vence</span></h3>
          <div class="tpl-head"><span>Semana</span><span>Tarefa</span><span>Quem faz</span><span>Minutos</span><span></span></div>
          <div id="tpl-list">${taskRows(tasks)}</div>
          <button class="btn" type="button" id="tpl-add" style="align-self:flex-start">${U.icon("plus", 14)} Adicionar tarefa</button>
          <p class="muted small">O modelo vale para os próximos clientes criados. Projetos que já existem não mudam.</p>
        </section>
        <section>
          <h3>Perguntas do briefing <span class="muted small" style="font-weight:400">o cliente responde uma por tela</span></h3>
          <div id="bq-list">${qRows(bq)}</div>
          <button class="btn" type="button" id="bq-add" style="align-self:flex-start">${U.icon("plus", 14)} Adicionar pergunta</button>
          <label class="ck"><input type="checkbox" name="bq_apply" checked><span>Usar estas perguntas também nos clientes que ainda não enviaram o briefing</span></label>
        </section>
      </form>`, {
      title: "Configurações",
      sub: "Capacidade, tempos e o que todo cliente novo já recebe pronto.",
      actions: `<button class="btn btn-primary" data-action="ws-save">Salvar</button>`,
      crumbs: [{ label: "Configurações" }]
    });
    const getSchedule = App.bindSchedule(document.getElementById("ws-sch"), M.scheduleOf(null, ws));
    const getDtypes = App.bindDtypes(document.getElementById("ws-dtypes"), dtBlock.list);
    if (location.hash.includes("tipos")) setTimeout(() => document.getElementById("ws-dtypes").scrollIntoView({ block: "start" }), 50);
    const list = document.getElementById("tpl-list");
    const sync = () => list.querySelectorAll(".tpl-row").forEach((r) => { const t = tasks[+r.dataset.i]; r.querySelectorAll("[data-k]").forEach((inp) => { t[inp.dataset.k] = inp.dataset.k === "title" || inp.dataset.k === "owner" ? inp.value : +inp.value; }); });
    list.addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (!b) return; sync(); tasks.splice(+b.dataset.rm, 1); list.innerHTML = taskRows(tasks); });
    document.getElementById("tpl-add").onclick = () => { sync(); tasks.push({ week: 1, title: "Nova tarefa", owner: "admin", est: 30 }); list.innerHTML = taskRows(tasks); };
    const bqList = document.getElementById("bq-list");
    const syncQ = () => bqList.querySelectorAll(".bq-row").forEach((r) => {
      const q = bq[+r.dataset.i];
      r.querySelectorAll("[data-k]").forEach((inp) => { const k = inp.dataset.k; q[k] = k === "options" ? inp.value.split(",").map((o) => o.trim()).filter(Boolean) : inp.value; });
    });
    bqList.addEventListener("change", (e) => { if (e.target.dataset.k === "type") { syncQ(); if (bq[+e.target.closest(".bq-row").dataset.i].type === "choice" && !bq[+e.target.closest(".bq-row").dataset.i].options) bq[+e.target.closest(".bq-row").dataset.i].options = []; bqList.innerHTML = qRows(bq); } });
    bqList.addEventListener("click", (e) => {
      const up = e.target.closest("[data-up]"), dn = e.target.closest("[data-down]"), rm = e.target.closest("[data-rmq]");
      if (!up && !dn && !rm) return;
      syncQ();
      if (up) { const i = +up.dataset.up; [bq[i - 1], bq[i]] = [bq[i], bq[i - 1]]; }
      if (dn) { const i = +dn.dataset.down; [bq[i + 1], bq[i]] = [bq[i], bq[i + 1]]; }
      if (rm) bq.splice(+rm.dataset.rmq, 1);
      bqList.innerHTML = qRows(bq);
    });
    document.getElementById("bq-add").onclick = () => { syncQ(); bq.push({ group: (bq[bq.length - 1] || {}).group || "Outros", key: "q_" + U.uid().slice(0, 8), type: "textarea", q: "Nova pergunta", hint: "" }); bqList.innerHTML = qRows(bq); };

    App.actions["ws-save"] = async () => {
      sync(); syncQ();
      const f = document.getElementById("f-ws");
      const data = {
        ...App.ws,
        ai_key: f.ai_key.value.trim(),
        openai_key: f.openai_key.value.trim(),
        groq_key: f.groq_key.value.trim(),
        ai_model: f.ai_model.value.trim() || "claude-sonnet-5-5",
        ai_rules: f.ai_rules.value,
        niches: f.niches.value.trim(),
        apify_token: f.apify_token.value.trim(),
        viral_min: +f.viral_min.value || 0,
        viral_tags: f.viral_tags.value,
        viral_profiles: f.viral_profiles.value,
        viral_transcript: f.viral_transcript.checked,
        weekly_hours: +f.weekly_hours.value || 25,
        durations: Object.fromEntries(Object.keys(M.ACTIONS).map((k) => [k, +f["d_" + k].value || 0])),
        schedule: getSchedule(),
        demand_types: getDtypes(),
        tasks: tasks.filter((t) => t.title.trim()).sort((a, b) => a.week - b.week),
        briefing_q: bq.filter((q) => (q.q || "").trim()).map((q) => ({ ...q, key: q.key || "q_" + U.uid().slice(0, 8) }))
      };
      await App.run(() => App.B.saveWorkspace(data), { ok: "Configurações salvas." });
      App.ws = data;
      if (f.bq_apply && f.bq_apply.checked) {
        for (const p of App.projects.filter((x) => x.briefing_status !== "enviado")) {
          const settings = { ...(p.settings || {}), briefing_q: data.briefing_q };
          await App.B.updateProject(p.id, { settings }).catch(() => {}); p.settings = settings;
        }
      }
    };
  };
})();
