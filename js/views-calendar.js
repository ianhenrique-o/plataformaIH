/* Calendário de conteúdo + ficha de cada conteúdo (gaveta lateral) */
(function () {
  let cursor = null;          // 1º dia do mês exibido
  let mode = window.innerWidth < 760 ? "lista" : "mes";
  let colorBy = "etapa";
  const chipColor = (x) => { if (colorBy === "etapa") return M.TONE_DOT[(M.STATUS[x.status] || {}).tone] || "#B5B5B5"; const l = App.lineOf(x.line); return l ? l.color : "#B5B5B5"; };

  const postsOfMonth = (y, m) => App.contents().filter((x) => { const d = U.parseDate(x.date); return d && d.getFullYear() === y && d.getMonth() === m; });

  function mixPanel(monthPosts) {
    const ls = App.p.strategy.lines || [];
    if (!ls.length || !monthPosts.length) return "";
    const total = monthPosts.length;
    const totalW = ls.reduce((a, l) => a + (+l.weight || 0), 0) || 100;
    const rows = ls.map((l) => {
      const n = monthPosts.filter((x) => x.line === l.id).length;
      const real = (n / total) * 100; const plan = ((+l.weight || 0) / totalW) * 100;
      return { l, n, real, plan, off: real - plan };
    });
    const worst = rows.slice().sort((a, b) => Math.abs(b.off) - Math.abs(a.off))[0];
    const unbalanced = worst && Math.abs(worst.off) >= 15;
    return `
      <section class="sec">
        <div class="sec-h"><h2>Mix do mês</h2><span class="small ${unbalanced ? "warn-text" : "muted"}">${unbalanced ? `${U.esc(worst.l.name)} está ${worst.off > 0 ? "acima" : "abaixo"} do planejado` : "Dentro do planejado na estratégia"}</span></div>
        <div class="tbl-wrap"><table class="tbl mix-tbl">
          <thead><tr><th>Linha</th><th>Realizado <span class="faint">· traço = planejado</span></th><th class="n">Conteúdos</th><th class="n">Real</th><th class="n">Plano</th></tr></thead>
          <tbody>${rows.map((r) => `<tr>
            <td><span class="line-chip" style="color:var(--ink)"><i style="background:${U.esc(r.l.color)}"></i>${U.esc(r.l.name)}</span></td>
            <td><div class="mix-track"><span class="mix-real" style="width:${r.real}%;background:${U.esc(r.l.color)}"></span><span class="mix-plan" style="left:${r.plan}%"></span></div></td>
            <td class="n">${r.n}</td><td class="n">${r.real.toFixed(0)}%</td><td class="n muted">${r.plan.toFixed(0)}%</td>
          </tr>`).join("")}</tbody>
        </table></div>
      </section>`;
  }

  function chip(x) {
    return `<a class="cal-chip st-${x.status} ${M.isLate(x) ? "late" : ""}" href="#/p/${App.p.id}/calendario/${x.id}" data-id="${x.id}" draggable="${App.isAdmin()}" style="--c:${U.esc(chipColor(x))}" title="${U.esc((M.FORMATS[x.format] || { label: "" }).label + " · " + x.title)}"><i></i><span class="cc-t">${U.esc(x.title)}</span></a>`;
  }
  function monthGrid(y, m) {
    const first = new Date(y, m, 1);
    const start = U.addDays(first, -first.getDay());
    const todayIso = U.todayIso();
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = U.addDays(start, i);
      if (i >= 35 && d.getMonth() !== m) break;
      const iso = U.iso(d);
      const items = App.contents().filter((x) => x.date === iso);
      cells.push(`<div class="cal-cell ${d.getMonth() !== m ? "out" : ""} ${iso === todayIso ? "today" : ""}" data-date="${iso}">
        <div class="cal-day"><span>${d.getDate()}</span>${App.isAdmin() ? `<button class="cal-add" data-action="post-new" data-date="${iso}" aria-label="Novo conteúdo em ${d.getDate()}">${U.icon("plus", 13)}</button>` : ""}</div>
        <div class="cal-items">${items.map(chip).join("")}</div>
      </div>`);
    }
    return `<div class="cal"><div class="cal-head">${U.DIAS_CURTO.map((d) => `<span>${d}</span>`).join("")}</div><div class="cal-body">${cells.join("")}</div></div>`;
  }

  function listView(y, m) {
    const items = postsOfMonth(y, m);
    if (!items.length) return App.empty("Nada planejado neste mês", App.isAdmin() ? "Crie o primeiro conteúdo do mês." : "Os conteúdos aparecem aqui assim que forem planejados.", App.isAdmin() ? `<button class="btn btn-primary" data-action="post-new">${U.icon("plus", 14)} Novo conteúdo</button>` : "");
    const byDay = {};
    items.forEach((x) => (byDay[x.date] = byDay[x.date] || []).push(x));
    return `<div>${Object.keys(byDay).sort().map((d) => `
      <div class="day-label ${d === U.todayIso() ? "today" : ""}">${U.fmtDateLong(d).replace(/^./, (c) => c.toUpperCase())}${d === U.todayIso() ? " · hoje" : ""}</div>
      <div class="list">${byDay[d].map((x) => `<a class="row" href="#/p/${App.p.id}/calendario/${x.id}"><div class="row-main"><span class="row-title">${U.esc(x.title)}</span></div><div class="row-end">${App.statusBadge(x.status)}</div></a>`).join("")}</div>`).join("")}</div>`;
  }

  App.views.calendario = {
    render() {
      if (!cursor) { const t = U.today(); cursor = new Date(t.getFullYear(), t.getMonth(), 1); }
      const y = cursor.getFullYear(), m = cursor.getMonth();
      const mp = postsOfMonth(y, m);
      const noDate = App.contents().filter((x) => !x.date);
      const counts = {};
      mp.forEach((x) => (counts[x.status] = (counts[x.status] || 0) + 1));
      return {
        sub: `${mp.length} conteúdo${mp.length === 1 ? "" : "s"} em ${U.MESES[m]}${["publicado", "aprovacao", "roteiro"].filter((k) => counts[k]).map((k) => `, ${counts[k]} ${M.STATUS[k].label.toLowerCase()}`).join("")}.`,
        actions: App.isAdmin() ? `<button class="btn btn-primary" data-action="post-new">${U.icon("plus", 14)} Novo conteúdo</button>` : "",
        html: `
          <div class="sec">
            <div class="cal-bar">
              <div class="month-nav">
                <button class="icon-btn" data-action="cal-prev" aria-label="Mês anterior">${U.icon("back", 16)}</button>
                <h2>${U.MESES[m].replace(/^./, (c) => c.toUpperCase())} ${y}</h2>
                <button class="icon-btn" data-action="cal-next" aria-label="Próximo mês">${U.icon("next", 16)}</button>
                <button class="btn btn-sm" data-action="cal-today" style="margin-left:6px">Hoje</button>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <div class="seg" title="Cor dos conteúdos">
                  <button class="${colorBy === "etapa" ? "on" : ""}" data-action="cal-color" data-v="etapa">Por etapa</button>
                  <button class="${colorBy === "linha" ? "on" : ""}" data-action="cal-color" data-v="linha">Por linha</button>
                </div>
                <div class="seg">
                  <button class="${mode === "mes" ? "on" : ""}" data-action="cal-mode" data-v="mes">Mês</button>
                  <button class="${mode === "lista" ? "on" : ""}" data-action="cal-mode" data-v="lista">Lista</button>
                </div>
              </div>
            </div>
            ${mode === "mes" ? monthGrid(y, m) : listView(y, m)}
            <div class="legend">${colorBy === "linha" ? (App.p.strategy.lines || []).map((l) => `<span class="line-chip"><i style="background:${U.esc(l.color)}"></i>${U.esc(l.name)}</span>`).join("") : `<div class="legend-tones">${M.STAGES.map((st) => [st.tone, st.label]).concat([["red", "Ajuste pedido"], ["gray", "Publicado"]]).map(([t, lb]) => `<span class="tone-${t}"><i class="dot"></i>${lb}</span>`).join("")}</div>`}</div>
          </div>
          ${mixPanel(mp)}
          ${noDate.length ? `<section class="sec"><div class="sec-h"><h2>Banco de ideias <span class="faint">${noDate.length}</span></h2></div><div class="list">${noDate.map((x) => App.postRow(x)).join("")}</div></section>` : ""}
        `
      };
    },
    mount(root) {
      if (App.isAdmin()) {
        let dragId = null;
        root.querySelectorAll(".cal-chip[draggable=true]").forEach((c) => {
          c.addEventListener("dragstart", (e) => { dragId = c.dataset.id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId); c.classList.add("dragging"); });
          c.addEventListener("dragend", () => { c.classList.remove("dragging"); root.querySelectorAll(".cal-cell.drop").forEach((k) => k.classList.remove("drop")); });
        });
        root.querySelectorAll(".cal-cell[data-date]").forEach((cell) => {
          cell.addEventListener("dragover", (e) => { if (!dragId) return; e.preventDefault(); cell.classList.add("drop"); });
          cell.addEventListener("dragleave", (e) => { if (!cell.contains(e.relatedTarget)) cell.classList.remove("drop"); });
          cell.addEventListener("drop", async (e) => {
            e.preventDefault(); cell.classList.remove("drop");
            const x = App.posts.find((p) => p.id === dragId); dragId = null;
            if (!x || x.date === cell.dataset.date) return;
            const saved = await App.run(() => App.B.updatePost(x.id, { date: cell.dataset.date }), { ok: `Movido para ${App.shortDate(cell.dataset.date)}.` });
            const i = App.posts.findIndex((p) => p.id === x.id); App.posts[i] = saved;
            App.render();
          });
        });
      }
      const id = App.route.rest && App.route.rest[0];
      if (id) { const x = App.posts.find((p) => p.id === id); if (x) openDrawer(x); }
    }
  };

  Object.assign(App.actions, {
    "cal-prev": () => { cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1); App.render(); },
    "cal-next": () => { cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1); App.render(); },
    "cal-today": () => { cursor = null; App.render(); },
    "cal-mode": (el) => { mode = el.dataset.v; App.render(); },
    "cal-color": (el) => { colorBy = el.dataset.v; App.render(); },
    "post-new": async (el) => {
      const date = (el && el.dataset.date) || null;
      const post = await App.run(() => App.B.createPost({ project_id: App.p.id, title: "Novo conteúdo", format: "reels", status: "ideia", date: date || U.todayIso(), line: ((App.p.strategy.lines || [])[0] || {}).id || null }));
      App.posts.push(post);
      App.posts.sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
      location.hash = `#/p/${App.p.id}/calendario/${post.id}`;
    }
  });

  // ---------------- gaveta do conteúdo ----------------
  let drawerPost = null, original = null;

  App.closeDrawer = async () => {
    const d = document.getElementById("drawer");
    if (!d || d.dataset.closing) return;
    d.dataset.closing = "1";
    if (d._flush) { try { await d._flush(); } catch (e) {} }
    const changed = d._changed;
    d.classList.remove("in");
    setTimeout(() => { d.remove(); document.body.classList.remove("no-scroll"); }, 220);
    drawerPost = null;
    const r = App.route;
    if (r.rest && r.rest.length) history.replaceState(null, "", `#/p/${App.p.id}/${r.section}`), (r.rest = []);
    if (changed && App.route.name === "project") App.render();
  };

  function mediaThumbs(x, editable) {
    const ms = x.media || [];
    return `<div class="media-strip">${ms.map((m, i) => `
      <div class="media-th">
        <img src="${U.esc(App.url(m.path))}" alt="Arte ${i + 1}">
        <span class="mt-n">${i + 1}</span>
        ${editable ? `<div class="mt-tools">${i > 0 ? `<button type="button" data-mv="${i}" data-dir="-1" aria-label="Mover para trás">${U.icon("back", 13)}</button>` : ""}${i < ms.length - 1 ? `<button type="button" data-mv="${i}" data-dir="1" aria-label="Mover para frente">${U.icon("next", 13)}</button>` : ""}<button type="button" data-rmm="${i}" aria-label="Remover">${U.icon("trash", 13)}</button></div>` : ""}
      </div>`).join("")}
      ${editable ? `<button type="button" class="media-add" id="media-add">${U.icon("upload", 20)}<span>Artes / slides</span></button>` : ""}
    </div>`;
  }

  function taskForm(x) {
    const opt = (v, l, cur) => `<option value="${U.esc(v)}" ${v === cur ? "selected" : ""}>${U.esc(l)}</option>`;
    return `
      <form id="f-post" class="stack">
        <input class="title-in" name="title" aria-label="Título" value="${U.esc(x.title)}" placeholder="Título da tarefa">
        <div class="grid-4">
          <label class="field"><span>Quem faz</span><select name="owner">${opt("admin", "Eu", x.owner)}${opt("client", "Cliente", x.owner)}</select></label>
          <label class="field"><span>Prazo</span><input name="date" type="date" value="${U.esc(x.date || "")}"></label>
          <label class="field"><span>Etapa</span><select name="status">${["ideia", "edicao", "aprovacao", "aprovado"].map((k) => opt(k, M.TASK_STATUS[k] + (k === "aprovacao" ? " (cliente)" : ""), x.status)).join("")}</select></label>
          <label class="field"><span>Tempo estimado (min)</span><input name="est_min" type="number" min="0" value="${x.est_min != null ? x.est_min : ""}" placeholder="${M.estOf(x, App.ws)}"></label>
        </div>
        <label class="field"><span>Detalhes</span><textarea name="notes" rows="6" placeholder="O que precisa ser feito, links, observações">${U.esc(x.notes || "")}</textarea></label>
        ${x.spent_min ? `<div class="muted small">${U.icon("clock", 13)} ${App.fmtMin(x.spent_min)} registrados no modo foco</div>` : ""}
      </form>`;
  }

  // ---------- campos de cada formato ----------
  const isVideo = (x) => !!(M.FORMATS[x.format] || {}).video;
  const ART_HINT = { carrossel: "os slides prontos, na ordem", caixinha: "a arte da pergunta", pessoal: "a foto escolhida", post: "a arte pronta", stories: "as telas prontas, na ordem" };
  function listRow(kind, item, i, n) {
    const tools = `<div class="ls-tools">${i > 0 ? `<button type="button" class="icon-btn" data-ls-mv="${i}" data-dir="-1" aria-label="Subir">${U.icon("back", 13)}</button>` : ""}${i < n - 1 ? `<button type="button" class="icon-btn" data-ls-mv="${i}" data-dir="1" aria-label="Descer">${U.icon("next", 13)}</button>` : ""}<button type="button" class="icon-btn" data-ls-rm="${i}" aria-label="Remover">${U.icon("trash", 13)}</button></div>`;
    if (kind === "slides") return `<div class="ls-row" data-row="${i}"><div class="ls-n">${i === 0 ? "Capa" : `Slide ${i + 1}`}</div><textarea data-f="texto" rows="${i === 0 ? 2 : 3}" placeholder="${i === 0 ? "Título da capa, que faz a pessoa passar para o lado" : "Texto deste slide"}">${U.esc(item.texto || "")}</textarea>${tools}</div>`;
    if (kind === "qa") return `<div class="ls-row ls-qa" data-row="${i}"><div class="ls-n">Pergunta ${i + 1}</div><div class="ls-col"><input data-f="pergunta" value="${U.esc(item.pergunta || "")}" placeholder="A pergunta, como o seguidor mandou"><textarea data-f="resposta" rows="3" placeholder="A resposta, curta e clara">${U.esc(item.resposta || "")}</textarea></div>${tools}</div>`;
    return `<div class="ls-row ls-scr" data-row="${i}"><div class="ls-n">Tela ${i + 1}</div><div class="ls-col"><select data-f="tipo">${M.SCREEN_TYPES.map((t) => `<option ${item.tipo === t ? "selected" : ""}>${t}</option>`).join("")}</select><textarea data-f="texto" rows="2" placeholder="O que aparece ou o que falar nesta tela">${U.esc(item.texto || "")}</textarea></div>${tools}</div>`;
  }
  const LIST_KEY = { slides: "slides", qa: "qa", screens: "telas" };
  const listOf = (x, t) => t === "slides" ? M.slidesOf(x) : ((x.parts || {})[LIST_KEY[t]] || []);
  const blank = (t) => (t === "qa" ? { pergunta: "", resposta: "" } : t === "screens" ? { tipo: "Vídeo falando", texto: "" } : { texto: "" });
  function listBlock(x, f) {
    let items = listOf(x, f.t);
    if (!items.length) items = f.t === "slides" ? [blank(f.t), blank(f.t), blank(f.t), blank(f.t), blank(f.t)] : f.t === "screens" ? [blank(f.t), blank(f.t), blank(f.t)] : [blank(f.t)];
    const add = f.t === "slides" ? "Adicionar slide" : f.t === "qa" ? "Adicionar pergunta" : "Adicionar tela";
    return `<div class="field"><span>${f.label}${f.hint ? ` <em>${f.hint}</em>` : ""}</span>
      <div class="ls" data-list="${f.t}">${items.map((it, i) => listRow(f.t, it, i, items.length)).join("")}</div>
      <button type="button" class="btn btn-ghost btn-sm ls-add" data-ls-add="${f.t}">${U.icon("plus", 14)} ${add}</button></div>`;
  }
  function structEditor(x) {
    const fields = M.structOf(x.format).map((f) => {
      if (f.t === "slides" || f.t === "qa" || f.t === "screens") return listBlock(x, f);
      const v = M.partOf(x, f.k);
      const attr = f.k === "script" || f.k === "caption" ? `name="${f.k}"` : `data-pk="${f.k}"`;
      const head = `<span>${f.label}${f.hint ? ` <em>${f.hint}</em>` : ""}</span>`;
      return f.t === "line"
        ? `<label class="field">${head}<input ${attr} value="${U.esc(v)}" placeholder="${U.esc(f.ph || "")}"></label>`
        : `<label class="field">${head}<textarea ${attr} rows="${f.rows || 4}" placeholder="${U.esc(f.ph || "")}">${U.esc(v)}</textarea></label>`;
    }).join("");
    const arts = ART_HINT[x.format] ? `<div class="field"><span>Artes para aprovação <em>${ART_HINT[x.format]}</em></span>${mediaThumbs(x, true)}</div>` : "";
    return `<div class="struct" data-format="${x.format}"><div class="struct-h">${App.formatTag ? App.formatTag(x.format) : ""}<span class="muted small">${STRUCT_SUB[x.format] || ""}</span></div>${fields}${arts}</div>`;
  }
  const STRUCT_SUB = { reels: "Gancho, roteiro, gravação, edição e legenda", react: "Vídeo original, roteiro da reação e legenda", carrossel: "Texto de cada slide, arte e legenda", caixinha: "Perguntas e respostas, arte e legenda", pessoal: "A foto, o texto e uma legenda forte", post: "Texto da arte e legenda", stories: "A sequência de telas e a chamada final" };
  // lê os campos do formato que está na tela e junta com o que já existia dos outros
  function readStruct(d, base) {
    const parts = { ...(base.parts || {}) };
    d.querySelectorAll("#struct-slot [data-pk]").forEach((el) => (parts[el.dataset.pk] = el.value));
    d.querySelectorAll("#struct-slot [data-list]").forEach((box) => {
      const key = LIST_KEY[box.dataset.list];
      parts[key] = [...box.querySelectorAll(".ls-row")].map((row) => { const o = {}; row.querySelectorAll("[data-f]").forEach((el) => (o[el.dataset.f] = el.value)); return o; });
    });
    return parts;
  }
  App.postStruct = { editor: structEditor, read: readStruct };

  // leitura do conteúdo, campo a campo, do jeito de cada formato
  App.readContent = (x, { client = false, skip = [] } = {}) => {
    const P = x.parts || {};
    const hideForClient = ["edicao", "design"];
    return M.structOf(x.format).map((f) => {
      if (skip.includes(f.k) || (client && hideForClient.includes(f.k))) return "";
      if (f.t === "slides") {
        const sl = M.slidesOf(x).filter((s) => (s.texto || "").trim());
        return sl.length ? `<div class="read-block"><h4>${f.label}</h4><ol class="rc-slides">${sl.map((s, i) => `<li><span>${i === 0 ? "Capa" : `Slide ${i + 1}`}</span><p>${U.nl2br(s.texto)}</p></li>`).join("")}</ol></div>` : "";
      }
      if (f.t === "qa") {
        const qa = (P.qa || []).filter((q) => (q.pergunta || q.resposta || "").trim());
        return qa.length ? `<div class="read-block"><h4>${f.label}</h4>${qa.map((q) => `<div class="rc-qa"><b>${U.esc(q.pergunta)}</b><p>${U.nl2br(q.resposta)}</p></div>`).join("")}</div>` : "";
      }
      if (f.t === "screens") {
        const ts = (P.telas || []).filter((t) => (t.texto || "").trim());
        return ts.length ? `<div class="read-block"><h4>${f.label}</h4><ol class="rc-slides">${ts.map((t, i) => `<li><span>Tela ${i + 1} · ${U.esc(t.tipo || "")}</span><p>${U.nl2br(t.texto)}</p></li>`).join("")}</ol></div>` : "";
      }
      const v = String(M.partOf(x, f.k) || "").trim();
      if (!v) return "";
      if (f.k === "react_url") return `<div class="read-block"><h4>${f.label}</h4><a class="link-row" href="${U.esc(U.safeUrl(v))}" target="_blank" rel="noopener">${U.icon("play", 14)} Abrir o vídeo original</a></div>`;
      if (f.k === "gancho") return `<div class="read-block rc-hook"><h4>${f.label}</h4><p>${U.esc(v)}</p></div>`;
      if (f.k === "script") return `<div class="read-block"><h4>${f.label}</h4><div class="script-read">${U.nl2br(v)}</div></div>`;
      return `<div class="read-block"><h4>${f.label}</h4><p>${U.nl2br(v)}</p></div>`;
    }).join("");
  };

  function adminForm(x) {
    if (M.isTask(x)) return App.demandForm(x);
    const ls = App.p.strategy.lines || [];
    const opt = (v, l, cur) => `<option value="${U.esc(v)}" ${v === cur ? "selected" : ""}>${U.esc(l)}</option>`;
    const cmts = App.comments.filter((c) => c.post_id === x.id && !c.resolved);
    return `
      <form id="f-post" class="stack">
        <input class="title-in" name="title" aria-label="Título" value="${U.esc(x.title)}" placeholder="Título do conteúdo">
        <div class="grid-4 post-meta">
          <label class="field"><span>Formato</span><select name="format">${Object.entries(M.FORMATS).map(([k, v]) => opt(k, v.label, x.format)).join("")}</select></label>
          <label class="field"><span>Data</span><input name="date" type="date" value="${U.esc(x.date || "")}"></label>
          <label class="field"><span>Linha editorial</span><select name="line"><option value="">Sem linha</option>${ls.map((l) => opt(l.id, l.name, x.line)).join("")}</select></label>
          <label class="field"><span>Etapa</span><select name="status">${M.STAGES.map((st) => `<optgroup label="${st.label}">${st.statuses.map((k) => opt(k, M.STATUS[k].label, x.status)).join("")}</optgroup>`).join("")}</select></label>
        </div>
        <div id="refbox-slot">${App.refBlock(x)}</div>
        ${cmts.length ? `<div class="callout callout-red">${U.icon("message", 16)}<div><b>${cmts.length} ajuste${cmts.length > 1 ? "s" : ""} pedido${cmts.length > 1 ? "s" : ""} pelo cliente</b>${cmts.map((c) => `<span>${c.slide ? `Slide ${c.slide}: ` : ""}${U.esc(c.body)}</span>`).join("")}</div><button class="btn btn-sm" type="button" data-dr="ai-adjust">${U.icon("sparkle", 14)} Aplicar com IA</button></div>` : ""}
        <div id="struct-slot">${structEditor(x)}</div>
        <div class="grid-2">
          <label class="field ${isVideo(x) ? "" : "is-hidden"}" data-video><span>Vídeo editado para aprovação <em>link do Drive</em></span><input name="video_link" value="${U.esc(x.video_link || "")}" placeholder="https://drive.google.com/..."></label>
          <label class="field ${isVideo(x) ? "" : "is-hidden"}" data-video><span>Vídeo bruto do cliente</span><input name="raw_link" value="${U.esc(x.raw_link || "")}" placeholder="Link enviado pelo cliente"></label>
          <label class="field"><span>Link da publicação</span><input name="published_link" value="${U.esc(x.published_link || "")}" placeholder="https://instagram.com/p/..."></label>
          <label class="field"><span>Observações</span><input name="notes" value="${U.esc(x.notes || "")}" placeholder="Visível para o cliente também"></label>
          <label class="field"><span>Tempo estimado (min)</span><input name="est_min" type="number" min="0" value="${x.est_min != null ? x.est_min : ""}" placeholder="${M.estOf(x, App.ws)}"></label>
          ${x.spent_min ? `<div class="field"><span>Tempo registrado</span><div class="muted" style="padding-top:8px">${App.fmtMin(x.spent_min)}</div></div>` : ""}
        </div>
        ${(x.versions || []).length ? `<div class="muted small">${U.icon("refresh", 14)} ${x.versions.length} versão${x.versions.length > 1 ? "ões" : ""} anterior${x.versions.length > 1 ? "es" : ""} guardada${x.versions.length > 1 ? "s" : ""}</div>` : ""}
      </form>`;
  }

  function clientTaskView(x) {
    let cta = "";
    if (x.owner === "client" && !M.isDone(x) && x.status !== "aprovacao") cta = `<button class="btn btn-primary btn-block btn-lg" data-dr="task-done">${U.icon("check", 15)} Marcar como feito</button>`;
    if (x.status === "aprovacao") cta = `<button class="btn btn-primary btn-block btn-lg" data-dr="task-approve">${U.icon("check", 15)} Aprovar</button>`;
    return `
      <div class="stack">
        <h2 class="drawer-title">${U.esc(x.title)}</h2>
        <div class="meta">${App.statusBadge(x.status, x)}<span class="muted small">Prazo: ${U.fmtDateLong(x.date)}</span></div>
        ${cta}
        ${x.notes ? `<div class="read-block"><h4>Detalhes</h4><p>${U.nl2br(x.notes)}</p></div>` : ""}
      </div>`;
  }

  function clientView(x) {
    if (M.isTask(x)) return App.demandClientView(x);
    const links = [["Vídeo bruto enviado", x.raw_link], ["Vídeo editado", x.video_link], ["Publicação", x.published_link]].filter((l) => l[1]);
    let cta = "";
    if (x.status === "roteiro") cta = `<a class="btn btn-primary btn-block btn-lg" href="#/p/${App.p.id}/roteiros/${x.id}">Abrir para gravar</a>`;
    if (x.status === "aprovacao") cta = `<a class="btn btn-primary btn-block btn-lg" href="#/p/${App.p.id}/aprovacao/${x.id}">Ver e aprovar</a>`;
    return `
      <div class="stack">
        <h2 class="drawer-title">${U.esc(x.title)}</h2>
        <div class="meta">${App.formatTag(x.format)} ${App.lineChip(x.line)} ${App.statusBadge(x.status)} <span class="muted small">${U.fmtDateLong(x.date)}</span></div>
        ${cta}
        ${x.status === "roteiro" && !(x.parts || {}).gravacao ? App.refClientBlock(x) : ""}
        ${App.readContent(x, { client: true })}
        ${(x.media || []).length ? `<div class="read-block"><h4>Artes</h4>${mediaThumbs(x, false)}</div>` : ""}
        ${x.notes ? `<div class="read-block"><h4>Observações</h4><p>${U.nl2br(x.notes)}</p></div>` : ""}
        ${links.length ? `<div class="read-block"><h4>Links</h4>${links.map(([l, u]) => `<a class="link-row" href="${U.esc(U.safeUrl(u))}" target="_blank" rel="noopener">${U.icon("link", 15)} ${l}</a>`).join("")}</div>` : ""}
      </div>`;
  }

  function openDrawer(x) {
    drawerPost = U.clone(x); original = U.clone(x);
    const admin = App.isAdmin();
    document.getElementById("drawer") && document.getElementById("drawer").remove();
    const d = document.createElement("div");
    d.id = "drawer"; d.className = "drawer-wrap";
    d.innerHTML = `
      <div class="drawer" role="dialog" aria-modal="true">
        <div class="drawer-head">
          <div class="dh-left">${M.isTask(x) ? `<span class="dh-type">${App.dtypeChip(x, true)}</span>` : ""}${App.statusBadge(x.status, x)} <span class="faint">·</span> ${App.turnTag(x) || `<span class="turn">Concluído</span>`} ${M.isLate(x) ? `<span class="late-tag">· atrasado</span>` : ""}</div>
          <div class="dh-right">
            ${admin ? `<button class="icon-btn" data-dr="dup" title="Duplicar" aria-label="Duplicar">${U.icon("copy", 16)}</button><button class="icon-btn" data-dr="del" title="Excluir" aria-label="Excluir">${U.icon("trash", 16)}</button>` : ""}
            <button class="icon-btn" data-dr="close" aria-label="Fechar">${U.icon("x", 16)}</button>
          </div>
        </div>
        <div class="drawer-body">${admin ? adminForm(drawerPost) : clientView(drawerPost)}</div>
        ${admin ? `<div class="drawer-foot">
          <span class="muted small df-note">${U.icon("check", 13)} Tudo salva sozinho</span>
          <div class="df-right">
            ${M.isTask(x) || !["ideia", "edicao"].includes(x.status) ? "" : `<button class="btn ${(M.FORMATS[x.format] || {}).record ? "" : "is-hidden"}" data-dr="to-record">Mandar para gravar</button>`}
            ${M.isTask(x) || ["aprovacao", "aprovado", "agendado", "publicado"].includes(x.status) ? "" : `<button class="btn" data-dr="to-approve">Enviar para aprovação</button>`}
            ${M.isTask(x) && !M.isDone(x) && x.status !== "aprovacao" ? `<button class="btn" data-dr="to-approve">Enviar para o cliente aprovar</button><button class="btn" data-dr="task-finish">${U.icon("check", 13)} Concluir</button>` : ""}
            ${App.resumeFocus && !M.isDone(x) && M.turn(x) === "admin" ? `<button class="btn" data-action="focus-start" data-id="${x.id}">${U.icon("play", 12)} Focar</button>` : ""}
            <button class="btn btn-primary" data-dr="close">Fechar</button>
          </div>
        </div>` : ""}
      </div>`;
    document.body.appendChild(d);
    document.body.classList.add("no-scroll");
    requestAnimationFrame(() => d.classList.add("in"));
    d.addEventListener("mousedown", (e) => { if (e.target === d) App.closeDrawer(); });

    // salvamento automático (Ian): cada alteração vai para o banco sem precisar clicar
    let timer = null;
    const collect = () => {
      const f = d.querySelector("#f-post"); if (!f) return null;
      if (M.isTask(x)) return App.demandCollect(d, drawerPost);
      const parts = readStruct(d, drawerPost); drawerPost.parts = parts;
      if (f.script) drawerPost.script = f.script.value;
      if (f.caption) drawerPost.caption = f.caption.value;
      return { title: f.title.value.trim() || "Sem título", format: f.format.value, date: f.date.value || null, line: f.line.value || null, status: f.status.value, script: drawerPost.script || "", caption: drawerPost.caption || "", parts, video_link: f.video_link.value.trim(), raw_link: f.raw_link.value.trim(), published_link: f.published_link.value.trim(), notes: f.notes.value, media: drawerPost.media || [], ref: drawerPost.ref || null, est_min: f.est_min.value === "" ? null : +f.est_min.value };
    };
    const silentSave = async () => {
      clearTimeout(timer); timer = null;
      const patch = collect(); if (!patch) return;
      const saved = await App.B.updatePost(x.id, patch);
      const i = App.posts.findIndex((p) => p.id === x.id); if (i >= 0) App.posts[i] = saved;
      const j = (App.allPosts || []).findIndex((p) => p.id === x.id); if (j >= 0) App.allPosts[j] = saved;
      d._changed = true;
    };
    const schedule = () => { clearTimeout(timer); App.saveState && App.saveState("Editando...", "busy"); timer = setTimeout(() => silentSave().catch((e) => U.toast(App.errMsg(e), "erro")), 700); };
    // redesenha os campos do formato com o que está no rascunho
    const redrawStruct = () => {
      const slot = d.querySelector("#struct-slot"); if (!slot) return;
      slot.innerHTML = structEditor(drawerPost);
      d.querySelectorAll("[data-video]").forEach((el) => el.classList.toggle("is-hidden", !isVideo(drawerPost)));
    };
    const syncDraft = () => {
      const f = d.querySelector("#f-post"); if (!f || M.isTask(x)) return;
      drawerPost.parts = readStruct(d, drawerPost);
      if (f.script) drawerPost.script = f.script.value;
      if (f.caption) drawerPost.caption = f.caption.value;
    };
    if (admin) {
      d._flush = () => (timer ? silentSave() : Promise.resolve());
      const f = d.querySelector("#f-post");
      if (f) { f.addEventListener("input", schedule); f.addEventListener("change", schedule); }
      if (f && M.isTask(x)) App.bindDemand(d, drawerPost, schedule);
      if (f && !M.isTask(x)) f.addEventListener("change", (e) => {
        if (e.target.name !== "format") return;
        syncDraft(); drawerPost.format = e.target.value; redrawStruct();
        const dr = d.querySelector(".df-right [data-dr=to-record]"); if (dr) dr.classList.toggle("is-hidden", !(M.FORMATS[drawerPost.format] || {}).record);
      });
    }
    if (!admin && M.isTask(x)) d.addEventListener("click", async (e) => {
      const cb = e.target.closest("[data-cl-check]"); if (!cb) return;
      cb.disabled = true;
      const saved = await App.run(() => App.B.postAction(x.id, "check", String(cb.dataset.clCheck)));
      const i = App.posts.findIndex((p) => p.id === x.id); if (i >= 0) App.posts[i] = saved;
      Object.assign(drawerPost, saved); d._changed = true;
      const ans = d.querySelector("#task-answer"); const keep = ans ? ans.value : null;
      d.querySelector(".drawer-body").innerHTML = App.demandClientView(saved);
      if (keep != null && d.querySelector("#task-answer")) d.querySelector("#task-answer").value = keep;
    });
    d.addEventListener("click", (e) => {
      const add = e.target.closest("[data-ls-add]"), mvb = e.target.closest("[data-ls-mv]"), rmb = e.target.closest("[data-ls-rm]");
      if (!add && !mvb && !rmb) return;
      syncDraft();
      const box = (add ? add.previousElementSibling : e.target.closest("[data-list]"));
      const t = box.dataset.list, key = LIST_KEY[t];
      const list = [...(drawerPost.parts[key] || [])];
      if (add) list.push(blank(t));
      if (mvb) { const i = +mvb.dataset.lsMv, j = i + +mvb.dataset.dir; [list[i], list[j]] = [list[j], list[i]]; }
      if (rmb) list.splice(+rmb.dataset.lsRm, 1);
      drawerPost.parts = { ...drawerPost.parts, [key]: list };
      redrawStruct(); schedule();
      if (add) { const rows = d.querySelectorAll(`[data-list=${t}] .ls-row`); const last = rows[rows.length - 1]; const inp = last && last.querySelector("textarea, input"); if (inp) inp.focus(); }
    });

    d.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-dr]");
      if (b) {
        const a = b.dataset.dr;
        if (a === "close") return App.closeDrawer();
        if (a === "save") return save();
        if (a === "task-finish") return save("aprovado");
        if (a === "task-adjust") {
          const body = await U.prompt("O que precisa mudar?", { ok: "Pedir ajuste", textarea: true, placeholder: "Explique o ajuste" });
          if (body == null) return;
          if (body.trim()) { const c = await App.run(() => App.B.addComment({ project_id: App.p.id, post_id: x.id, body: body.trim(), slide: null, author_name: App.myName() })); if (c && App.comments) App.comments.push(c); }
          const saved = await App.run(() => App.B.postAction(x.id, "ajuste"), { ok: "Pedido de ajuste enviado." });
          const i = App.posts.findIndex((p) => p.id === x.id); App.posts[i] = saved;
          App.closeDrawer(); App.render(); return;
        }
        if (a === "task-done" || a === "task-approve") {
          const ans = d.querySelector("#task-answer");
          const answer = ans ? ans.value.trim() : "";
          const saved = await App.run(() => App.B.postAction(x.id, a === "task-done" ? "concluir" : "aprovar", answer || null), { ok: a === "task-done" ? "Enviado. O Ian já vê no portal." : "Aprovado." });
          // banco ainda sem a versão nova da função: a resposta vai como comentário para não se perder
          if (answer && a === "task-done" && ((saved.parts || {}).resposta || "") !== answer) {
            const c = await App.B.addComment({ project_id: App.p.id, post_id: x.id, body: "Resposta: " + answer, slide: null, author_name: App.myName() }).catch(() => null);
            if (c && App.comments) App.comments.push(c);
          }
          const i = App.posts.findIndex((p) => p.id === x.id); App.posts[i] = saved;
          App.closeDrawer(); App.render(); return;
        }
        if (a === "ref-pick") {
          await App.loadRefs();
          const fmt = d.querySelector("#f-post [name=format]").value;
          const r = await App.pickRef(App.p, fmt);
          if (!r) return;
          drawerPost.ref = App.refSnapshot(r);
          const f = d.querySelector("#f-post");
          if (r.format !== fmt) f.format.value = r.format;
          d.querySelector("#refbox-slot").innerHTML = App.refBlock(drawerPost);
          await silentSave(); return;
        }
        if (a === "ref-clear") { drawerPost.ref = null; d.querySelector("#refbox-slot").innerHTML = App.refBlock(drawerPost); await silentSave(); return; }
        if (a === "ai-adjust") {
          syncDraft();
          const cm = App.comments.filter((c) => c.post_id === x.id && !c.resolved);
          b.disabled = true;
          try {
            const cur = { ...drawerPost, format: d.querySelector("#f-post").format.value };
            const o = await App.aiAdjust(cur, cm);
            if (o) {
              const patch = App.ai.apply(cur.format, o, cur);
              Object.assign(drawerPost, patch); redrawStruct(); await silentSave();
              U.toast(o.resumo ? `Ajustado: ${o.resumo}` : "Ajustes aplicados. Revise antes de reenviar.");
            }
          } catch (err) { U.toast("A IA falhou: " + err.message, "erro"); }
          b.disabled = false; return;
        }
        if (a === "ai-write") {
          await silentSave();
          const cur = App.posts.find((p) => p.id === x.id) || drawerPost;
          if (!App.ai.ready()) return App.ai.copyPrompt(App.p, cur);
          if (M.hasContent(cur) && !(await U.confirm("A IA vai reescrever o conteúdo deste card. Continuar?", { ok: "Escrever" }))) return;
          b.disabled = true; b.classList.add("busy"); const old = b.innerHTML; b.innerHTML = `${U.icon("sparkle", 14)} Escrevendo...`;
          try {
            const saved = await App.ai.fill(App.p, cur);
            const i = App.posts.findIndex((p) => p.id === x.id); if (i >= 0) App.posts[i] = saved;
            Object.assign(drawerPost, { ref: saved.ref, parts: saved.parts || {}, script: saved.script || "", caption: saved.caption || "", title: saved.title });
            const f = d.querySelector("#f-post");
            f.title.value = saved.title; redrawStruct();
            d.querySelector("#refbox-slot").innerHTML = App.refBlock(drawerPost);
            d._changed = true;
            U.toast("Conteúdo escrito pela IA. Revise antes de mandar.");
          } catch (err) { U.toast("A IA falhou: " + err.message, "erro"); b.disabled = false; b.classList.remove("busy"); b.innerHTML = old; }
          return;
        }
        if (a === "to-approve") return save("aprovacao");
        if (a === "to-record") return save("roteiro");
        if (a === "del") {
          if (!(await U.confirm(M.isTask(x) ? "Excluir esta demanda?" : "Excluir este conteúdo? Comentários dele também somem.", { ok: "Excluir", danger: true }))) return;
          await App.run(() => App.B.deletePost(x.id), { ok: M.isTask(x) ? "Demanda excluída." : "Conteúdo excluído." });
          App.posts = App.posts.filter((p) => p.id !== x.id);
          App.closeDrawer(); App.render(); return;
        }
        if (a === "dup") {
          const { id, created_at, updated_at, versions, recorded_at, approved_at, ...rest } = drawerPost;
          const copy = await App.run(() => App.B.createPost({ ...rest, title: rest.title + " (cópia)", status: "ideia", versions: [], raw_link: "", published_link: "" }), { ok: "Conteúdo duplicado." });
          App.posts.push(copy); App.closeDrawer(); App.render(); return;
        }
      }
      const mv = e.target.closest("[data-mv]");
      if (mv) { const i = +mv.dataset.mv, j = i + +mv.dataset.dir; const ms = drawerPost.media; [ms[i], ms[j]] = [ms[j], ms[i]]; refreshMedia(); return; }
      const rm = e.target.closest("[data-rmm]");
      if (rm) { drawerPost.media.splice(+rm.dataset.rmm, 1); refreshMedia(); return; }
      if (e.target.closest("#media-add")) {
        const files = await U.pickFiles({ accept: "image/*", multiple: true });
        if (!files.length) return;
        U.toast("Enviando artes...");
        for (const f of files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))) {
          const f2 = await U.compressImage(f, 2160, 0.9);
          try { const path = await App.B.upload(App.p.id, f2); drawerPost.media = [...(drawerPost.media || []), { path, type: "image" }]; } catch (err) { U.toast(App.errMsg(err), "erro"); }
        }
        Object.assign(App.urls, await App.B.fileUrls(drawerPost.media.map((m) => m.path)));
        refreshMedia();
      }
    });

    function refreshMedia() {
      const strip = d.querySelector(".media-strip");
      if (strip) strip.outerHTML = mediaThumbs(drawerPost, true);
      schedule();
    }

    async function save(nextStatus) {
      clearTimeout(timer); timer = null; d._flush = null;
      const f = d.querySelector("#f-post");
      if (M.isTask(x)) {
        const tp = App.demandCollect(d, drawerPost, nextStatus);
        if (original.status === "ajuste" && nextStatus === "aprovacao") {
          for (const c of (App.comments || []).filter((c) => c.post_id === x.id && !c.resolved)) { await App.B.resolveComment(c.id, true).catch(() => {}); c.resolved = true; }
        }
        const saved = await App.run(() => App.B.updatePost(x.id, tp), { ok: nextStatus === "aprovacao" ? "Enviado para o cliente aprovar." : nextStatus === "aprovado" ? "Demanda concluída." : "Salvo." });
        const i = App.posts.findIndex((p) => p.id === x.id); App.posts[i] = saved;
        App.closeDrawer(); App.render(); return;
      }
      const patch = { ...collect(), status: nextStatus || f.status.value };
      // guarda a versão anterior quando reenvia depois de um ajuste
      const changedCreative = JSON.stringify(original.media || []) !== JSON.stringify(patch.media) || (original.caption || "") !== patch.caption || (original.video_link || "") !== patch.video_link;
      if (original.status === "ajuste" && patch.status === "aprovacao" && changedCreative && ((original.media || []).length || original.video_link || original.caption)) {
        patch.versions = [...(original.versions || []), { at: new Date().toISOString(), media: original.media || [], caption: original.caption || "", video_link: original.video_link || "" }];
      }
      if (nextStatus === "roteiro" && !patch.script.trim() && !((patch.parts || {}).telas || []).some((t) => (t.texto || "").trim())) return U.toast(patch.format === "stories" ? "Preencha as telas antes de mandar para gravar." : "Escreva o roteiro antes de mandar para gravar.", "erro");
      if (patch.status === "aprovacao" && !patch.media.length && !patch.video_link && !patch.caption && !M.hasContent(patch)) {
        return U.toast("Escreva o conteúdo ou adicione as artes, o vídeo ou a legenda antes de enviar para aprovação.", "erro");
      }
      const saved = await App.run(() => App.B.updatePost(x.id, patch), { ok: nextStatus === "aprovacao" ? "Enviado para aprovação." : nextStatus === "roteiro" ? "Roteiro liberado para gravação." : "Salvo." });
      if (original.status === "ajuste" && patch.status === "aprovacao") {
        const open = App.comments.filter((c) => c.post_id === x.id && !c.resolved);
        for (const c of open) { await App.B.resolveComment(c.id, true).catch(() => {}); c.resolved = true; }
      }
      const i = App.posts.findIndex((p) => p.id === x.id); App.posts[i] = saved;
      App.posts.sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
      App.closeDrawer(); App.render();
    }
  }
  App.openDrawer = openDrawer;
})();
