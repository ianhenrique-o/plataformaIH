/* Roteiros para gravação + modo teleprompter */
(function () {
  const words = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;
  const speakTime = (t) => { const s = Math.round((words(t) / 150) * 60); return s < 60 ? `${s}s de fala` : `${Math.floor(s / 60)}min${s % 60 ? " " + (s % 60) + "s" : ""} de fala`; };
  const checked = new Set();

  function rowFor(x, { done = false } = {}) {
    return `
      <a class="row" href="#/p/${App.p.id}/roteiros/${x.id}">
        <span class="row-date ${!done && M.isLate(x) ? "late" : ""}">${App.shortDate(x.date)}</span>
        <div class="row-main"><span class="row-title">${U.esc(x.title)}</span><span class="row-sub">${done ? `Gravado ${U.relTime(x.recorded_at)}${x.raw_link ? " · vídeo enviado" : ""}` : U.esc(String(M.speechText(x) || "Sem roteiro").replace(/\s+/g, " ").slice(0, 110))}</span></div>
        <div class="row-end"><span class="muted small num">${M.speechText(x) ? speakTime(M.speechText(x)) : ""}</span>${done ? App.statusBadge(x.status) : `<span class="btn btn-sm btn-primary">Gravar</span>`}</div>
      </a>`;
  }

  function checklistHtml() {
    return `<div class="checklist">${(App.p.settings.checklist || []).map((c, i) => `<label class="ck"><input type="checkbox" data-ck="${i}" ${checked.has(i) ? "checked" : ""}><span>${U.esc(c)}</span></label>`).join("")}</div>`;
  }

  function listHtml() {
    const toRecord = App.contents().filter((x) => x.status === "roteiro");
    const recorded = App.contents().filter((x) => x.recorded_at && ["gravado", "edicao", "aprovacao", "ajuste", "aprovado", "agendado"].includes(x.status)).sort((a, b) => (b.recorded_at || "").localeCompare(a.recorded_at || "")).slice(0, 6);
    const drafts = App.isAdmin() ? App.contents().filter((x) => x.status === "ideia" && M.FORMATS[x.format] && M.FORMATS[x.format].record) : [];
    return `
      <section class="sec">
        <div class="sec-h"><h2>Para gravar <span class="faint">${toRecord.length}</span></h2></div>
        ${toRecord.length ? `<div class="list">${toRecord.map((x) => rowFor(x)).join("")}</div>` : App.empty("Nada para gravar agora", App.isAdmin() ? "Libere roteiros pelo calendário com Mandar para gravar." : "Quando houver roteiro novo, ele aparece aqui.")}
      </section>
      <section class="sec">
        <div class="sec-h"><h2>Antes de gravar</h2>${App.isAdmin() ? `<button class="link-btn small" data-action="ck-edit">Editar lista</button>` : ""}</div>
        <div class="panel panel-pad">${checklistHtml()}</div>
      </section>
      ${drafts.length ? `<section class="sec"><div class="sec-h"><h2>Em preparação <span class="faint">só você vê</span></h2></div><div class="list">${drafts.map((x) => App.postRow(x)).join("")}</div></section>` : ""}
      ${recorded.length ? `<section class="sec"><div class="sec-h"><h2>Gravados recentemente</h2></div><div class="list">${recorded.map((x) => rowFor(x, { done: true })).join("")}</div></section>` : ""}`;
  }

  function detailHtml(x) {
    return `
      <div class="script-layout">
        <div>
          ${(x.parts || {}).gancho ? `<div class="sc-hook">${U.icon("bolt", 14)} <span>${U.esc(x.parts.gancho)}</span></div>` : ""}
          ${x.format === "react" && (x.parts || {}).react_url ? `<a class="link-row" href="${U.esc(U.safeUrl(x.parts.react_url))}" target="_blank" rel="noopener">${U.icon("play", 14)} Abrir o vídeo que você vai reagir</a>` : ""}
          <div class="script-read big">${M.speechText(x) ? U.nl2br(M.speechText(x)) : `<span class="faint">Roteiro ainda não escrito.</span>`}</div>
          ${(x.parts || {}).cta ? `<div class="script-note">${U.icon("flag", 14)} Chamada final: ${U.esc(x.parts.cta)}</div>` : ""}
          ${x.notes ? `<div class="script-note">${U.icon("flag", 14)} ${U.esc(x.notes)}</div>` : ""}
        </div>
        <aside class="script-side">
          <button class="btn btn-primary btn-block btn-lg" data-action="tp-open" data-id="${x.id}">${U.icon("play", 15)} Modo gravação</button>
          <p class="muted small">Abre o roteiro em teleprompter. Apoie o celular, aperte play e leia olhando para a câmera.</p>
          ${x.status === "roteiro" ? `<button class="btn btn-block" data-action="sc-done" data-id="${x.id}">${U.icon("check", 14)} Já gravei</button>` : `<div class="ok-line">${U.icon("checkCircle", 15)} ${x.recorded_at ? "Gravado " + U.relTime(x.recorded_at) : M.STATUS[x.status].label}</div>`}
          ${App.isAdmin() ? `<a class="btn btn-block" href="#/p/${App.p.id}/calendario/${x.id}">${U.icon("edit", 14)} Editar roteiro</a>` : ""}
          ${(x.parts || {}).gravacao ? `<div class="read-block refread"><h4>${U.icon("camera", 14)} Como gravar</h4><p>${U.nl2br(x.parts.gravacao)}</p>${x.ref && x.ref.url ? `<a class="link-row" href="${U.esc(U.safeUrl(x.ref.url))}" target="_blank" rel="noopener">${U.icon("play", 14)} Ver o vídeo de exemplo</a>` : ""}</div>` : App.refClientBlock(x)}
          <div class="panel panel-pad"><div class="field-label" style="margin-bottom:4px">Antes de gravar</div>${checklistHtml()}</div>
        </aside>
      </div>`;
  }

  App.views.roteiros = {
    render() {
      const id = App.route.rest && App.route.rest[0];
      const x = id && App.posts.find((p) => p.id === id);
      if (x) return { title: U.esc(x.title), crumb: x.title, sub: `${(M.FORMATS[x.format] || {}).label || ""} · ${U.fmtDateLong(x.date)} · ${speakTime(M.speechText(x))}`, html: detailHtml(x) };
      const toRecord = App.contents().filter((p) => p.status === "roteiro");
      const total = toRecord.reduce((a, p) => a + words(M.speechText(p)), 0);
      return { sub: toRecord.length ? `${toRecord.length} roteiro${toRecord.length > 1 ? "s" : ""}, cerca de ${Math.max(1, Math.round(total / 150))} min de fala no total.` : "Tudo gravado por enquanto.", actions: toRecord.length > 1 ? `<button class="btn btn-primary" data-action="rec-day">${U.icon("play", 13)} Dia de gravação</button>` : "", html: listHtml() };
    },
    mount(root) {
      root.querySelectorAll("[data-ck]").forEach((c) => c.addEventListener("change", () => { const i = +c.dataset.ck; c.checked ? checked.add(i) : checked.delete(i); }));
    }
  };

  Object.assign(App.actions, {
    "ck-edit": async () => {
      const v = await U.prompt("Checklist de gravação", { label: "Um item por linha", value: (App.p.settings.checklist || []).join("\n"), textarea: true });
      if (v == null) return;
      await App.saveProject({ settings: { ...App.p.settings, checklist: v.split("\n").map((s) => s.trim()).filter(Boolean) } }, "Checklist atualizado.");
      App.render();
    },
    "sc-done": (el) => {
      const x = App.posts.find((p) => p.id === el.dataset.id);
      U.modal({
        title: "Vídeo gravado",
        body: `<p class="muted">Ótimo! Se o vídeo estiver no Google Drive, cole o link aqui. Se mandou por WhatsApp, pode deixar em branco.</p>
               <label class="field"><span>Link do vídeo bruto (opcional)</span><input id="raw-in" placeholder="https://drive.google.com/..." value="${U.esc(x.raw_link || "")}"></label>`,
        actions: `<button class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary" id="raw-ok">${U.icon("check")} Confirmar</button>`,
        onOpen: (w) => {
          w.querySelector("#raw-ok").onclick = async () => {
            const link = w.querySelector("#raw-in").value.trim();
            const saved = await App.run(() => App.B.postAction(x.id, "gravado", link), { ok: "Marcado como gravado. Agora o vídeo segue para edição." });
            Object.assign(x, saved);
            U.closeModal();
            App.go(`#/p/${App.p.id}/roteiros`);
          };
        }
      });
    },
    "tp-open": (el) => openPrompter(App.posts.find((p) => p.id === el.dataset.id)),
    "rec-day": () => {
      const list = App.contents().filter((x) => x.status === "roteiro" && M.speechText(x)).sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
      if (!list.length) return U.toast("Nenhum roteiro para gravar agora.");
      U.modal({
        title: "Dia de gravação",
        body: `<p class="muted" style="margin-bottom:12px">${list.length} roteiro${list.length > 1 ? "s" : ""} em sequência no teleprompter, cerca de ${Math.max(1, Math.round(list.reduce((a, x) => a + words(M.speechText(x)), 0) / 150))} min de fala. Antes de começar:</p>
               <div class="checklist" style="grid-template-columns:1fr">${(App.p.settings.checklist || []).map((c, i) => `<label class="ck"><input type="checkbox"><span>${U.esc(c)}</span></label>`).join("")}</div>`,
        actions: `<button class="btn" data-action="close-modal">Agora não</button><button class="btn btn-primary" id="rd-go">${U.icon("play", 13)} Começar</button>`,
        onOpen: (m) => {
          m.querySelector("#rd-go").onclick = () => {
            U.closeModal();
            const run = (i) => openPrompter(list[i], { index: i, total: list.length, onNext: () => (i + 1 < list.length ? run(i + 1) : finish()) });
            run(0);
          };
        }
      });
      const finish = () => U.modal({
        title: "Quais você gravou?",
        body: `<div class="stack">${list.map((x) => `<label class="ck"><input type="checkbox" data-rec="${x.id}" checked><span>${U.esc(x.title)}</span></label>`).join("")}
               <label class="field"><span>Link da pasta com os vídeos (opcional)</span><input id="rd-link" placeholder="https://drive.google.com/..."></label></div>`,
        actions: `<button class="btn" data-action="close-modal">Depois</button><button class="btn btn-primary" id="rd-ok">${U.icon("check", 14)} Confirmar</button>`,
        onOpen: (m) => {
          m.querySelector("#rd-ok").onclick = async () => {
            const link = m.querySelector("#rd-link").value.trim();
            const ids = [...m.querySelectorAll("[data-rec]:checked")].map((c) => c.dataset.rec);
            for (const id of ids) { const saved = await App.run(() => App.B.postAction(id, "gravado", link)); const i = App.posts.findIndex((p) => p.id === id); if (i >= 0) App.posts[i] = saved; }
            U.closeModal(); U.toast(`${ids.length} vídeo${ids.length === 1 ? "" : "s"} marcado${ids.length === 1 ? "" : "s"} como gravado${ids.length === 1 ? "" : "s"}.`); App.render();
          };
        }
      });
    }
  });

  // ---------------- teleprompter ----------------
  const prefs = (() => { try { return JSON.parse(localStorage.getItem("tp-prefs") || "{}"); } catch (e) { return {}; } })();
  const savePrefs = () => { try { localStorage.setItem("tp-prefs", JSON.stringify(prefs)); } catch (e) {} };

  function openPrompter(x, opts = {}) {
    if (!x) return;
    let speed = prefs.speed || 40;     // px por segundo
    let size = prefs.size || (window.innerWidth < 700 ? 34 : 52);
    let mirror = !!prefs.mirror;
    let playing = false, raf = null, last = 0, pos = 0, wake = null;

    const ov = document.createElement("div");
    ov.className = "tp";
    ov.innerHTML = `
      <div class="tp-top">
        <span class="tp-title">${opts.total ? `<b>Roteiro ${opts.index + 1} de ${opts.total}</b> · ` : ""}${U.esc(x.title)}</span>
        <button class="tp-btn" data-tp="close" aria-label="Fechar">${U.icon("x", 22)}</button>
      </div>
      <div class="tp-viewport" data-tp="toggle">
        <div class="tp-guide"></div>
        <div class="tp-text" style="font-size:${size}px">${U.nl2br(M.speechText(x) || "Roteiro vazio.")}</div>
      </div>
      <div class="tp-count" hidden></div>
      <div class="tp-bar">
        <div class="tp-group"><button class="tp-btn" data-tp="slower" aria-label="Mais devagar">–</button><span class="tp-val" id="tp-speed"></span><button class="tp-btn" data-tp="faster" aria-label="Mais rápido">+</button></div>
        <button class="tp-play" data-tp="play" aria-label="Iniciar">${U.icon("play", 22)}</button>
        <div class="tp-group"><button class="tp-btn" data-tp="smaller" aria-label="Diminuir letra">A–</button><button class="tp-btn" data-tp="bigger" aria-label="Aumentar letra">A+</button><button class="tp-btn ${mirror ? "on" : ""}" data-tp="mirror" aria-label="Espelhar">${U.icon("mirror", 18)}</button><button class="tp-btn" data-tp="restart" aria-label="Voltar ao início">${U.icon("refresh", 18)}</button>${opts.total ? `<button class="tp-btn tp-next" data-tp="next">${opts.index + 1 < opts.total ? "Próximo roteiro" : "Terminar"}</button>` : ""}</div>
      </div>`;
    document.body.appendChild(ov);
    document.body.classList.add("no-scroll", "tp-open");
    const vp = ov.querySelector(".tp-viewport");
    const text = ov.querySelector(".tp-text");
    const setSpeedLabel = () => (ov.querySelector("#tp-speed").textContent = `Velocidade ${Math.round(speed / 10)}`);
    const applyMirror = () => { text.style.transform = `translateY(${-pos}px)` + (mirror ? " scaleX(-1)" : ""); };
    const pad = () => vp.clientHeight * 0.38;
    text.style.paddingTop = pad() + "px";
    text.style.paddingBottom = vp.clientHeight * 0.7 + "px";
    setSpeedLabel(); applyMirror();

    const tick = (t) => {
      if (!playing) return;
      if (last) pos += (speed * (t - last)) / 1000;
      last = t;
      const max = text.scrollHeight - vp.clientHeight * 0.45;
      if (pos >= max) { pos = max; stop(); }
      applyMirror();
      raf = requestAnimationFrame(tick);
    };
    const playBtn = ov.querySelector("[data-tp=play]");
    const start = async () => {
      if (playing) return;
      if (pos === 0) {
        const c = ov.querySelector(".tp-count"); c.hidden = false;
        for (const n of [3, 2, 1]) { c.textContent = n; await new Promise((r) => setTimeout(r, 700)); if (!document.body.contains(ov)) return; }
        c.hidden = true;
      }
      playing = true; last = 0; raf = requestAnimationFrame(tick);
      playBtn.innerHTML = U.icon("pause", 22); ov.classList.add("playing");
      try { wake = await navigator.wakeLock.request("screen"); } catch (e) {}
    };
    const stop = () => { playing = false; cancelAnimationFrame(raf); playBtn.innerHTML = U.icon("play", 26); ov.classList.remove("playing"); try { wake && wake.release(); } catch (e) {} };
    const close = () => { stop(); ov.remove(); document.body.classList.remove("no-scroll", "tp-open"); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => {
      if (e.key === " ") { e.preventDefault(); playing ? stop() : start(); }
      if (e.key === "Escape") close();
      if (e.key === "ArrowUp") { pos = Math.max(0, pos - 80); applyMirror(); }
      if (e.key === "ArrowDown") { pos += 80; applyMirror(); }
    };
    document.addEventListener("keydown", onKey);

    // arrastar para ajustar posição
    let dragY = null;
    vp.addEventListener("pointerdown", (e) => { dragY = e.clientY; vp.dataset.moved = ""; });
    vp.addEventListener("pointermove", (e) => { if (dragY == null) return; const dy = e.clientY - dragY; if (Math.abs(dy) > 4) { vp.dataset.moved = "1"; pos = Math.max(0, pos - dy); dragY = e.clientY; applyMirror(); } });
    vp.addEventListener("pointerup", () => { dragY = null; });

    ov.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tp]"); if (!b) return;
      const a = b.dataset.tp;
      if (a === "toggle") { if (vp.dataset.moved) { vp.dataset.moved = ""; return; } playing ? stop() : start(); }
      if (a === "play") playing ? stop() : start();
      if (a === "close") close();
      if (a === "faster") { speed = Math.min(200, speed + 10); prefs.speed = speed; savePrefs(); setSpeedLabel(); }
      if (a === "slower") { speed = Math.max(10, speed - 10); prefs.speed = speed; savePrefs(); setSpeedLabel(); }
      if (a === "bigger") { size = Math.min(90, size + 4); prefs.size = size; savePrefs(); text.style.fontSize = size + "px"; }
      if (a === "smaller") { size = Math.max(20, size - 4); prefs.size = size; savePrefs(); text.style.fontSize = size + "px"; }
      if (a === "mirror") { mirror = !mirror; prefs.mirror = mirror; savePrefs(); b.classList.toggle("on", mirror); applyMirror(); }
      if (a === "restart") { stop(); pos = 0; applyMirror(); }
      if (a === "next") { close(); opts.onNext && opts.onNext(); }
    });
  }
})();
