/* Briefing e informações: questionário guiado + ficha do cliente */
(function () {
  let wizard = null; // { step }
  const Q = () => (App.p && App.p.settings && App.p.settings.briefing_q && App.p.settings.briefing_q.length ? App.p.settings.briefing_q : (App.isAdmin() && App.ws && App.ws.briefing_q && App.ws.briefing_q.length ? App.ws.briefing_q : M.BRIEFING));
  App.briefingQ = Q;

  const answered = (b) => Q().filter((q) => q.type === "files" ? (b.files || []).length : String((b.answers || {})[q.key] || "").trim()).length;

  function fileTiles(files, removable) {
    if (!files || !files.length) return "";
    return `<div class="file-tiles">${files.map((f, i) => {
      const u = App.url(f.path);
      const isImg = (f.type || "").startsWith("image") || /^data:image/.test(f.path);
      return `<div class="file-tile">
        ${isImg && u ? `<a href="${U.esc(u)}" target="_blank" rel="noopener"><img src="${U.esc(u)}" alt="${U.esc(f.name)}"></a>` : `<a class="file-doc" href="${U.esc(u)}" target="_blank" rel="noopener">${U.icon("file", 22)}<span>${U.esc(f.name)}</span></a>`}
        ${removable ? `<button class="tile-x" data-action="bf-remove-file" data-i="${i}" aria-label="Remover">${U.icon("x", 14)}</button>` : ""}
      </div>`;
    }).join("")}</div>`;
  }

  function wizardHtml() {
    const p = App.p, b = p.briefing, qs = Q();
    const i = Math.min(wizard.step, qs.length);
    const top = (pct, label) => `<div class="wz-top"><span class="num">${label}</span><div class="wz-progress"><div style="width:${pct}%"></div></div><button class="link-btn small" data-action="bf-close">Sair</button></div>`;
    if (i === qs.length) {
      const n = answered(b);
      return `
        <div class="wizard">
          ${top(100, `${qs.length} de ${qs.length}`)}
          <div class="wz-card">
            <h2 class="wz-q">Pronto para enviar?</h2>
            <p class="muted">Você respondeu ${n} de ${qs.length} perguntas.${n < qs.length ? " Pode enviar assim mesmo e completar depois." : ""}</p>
            <div class="wz-nav">
              <button class="btn" data-action="bf-prev">${U.icon("back", 15)} Revisar</button>
              <button class="btn btn-primary btn-lg" data-action="bf-send">Enviar briefing</button>
            </div>
          </div>
        </div>`;
    }
    const q = qs[i];
    const v = (b.answers || {})[q.key] || "";
    let input = "";
    if (q.type === "text") input = `<input class="wz-input" id="wz-in" value="${U.esc(v)}" placeholder="${U.esc(q.hint || "Sua resposta")}">`;
    if (q.type === "textarea") input = `<textarea class="wz-input" id="wz-in" rows="5" placeholder="${U.esc(q.hint || "Sua resposta")}">${U.esc(v)}</textarea>`;
    if (q.type === "choice") input = `<div class="choices">${q.options.map((o) => `<button class="choice ${v === o ? "on" : ""}" data-action="bf-choice" data-v="${U.esc(o)}">${U.esc(o)}</button>`).join("")}</div>`;
    if (q.type === "files") input = `${fileTiles(b.files, true)}<button class="dropzone" data-action="bf-upload">${U.icon("upload", 20)}<b>Enviar arquivos</b><span>Logo, fotos profissionais e materiais. Pode escolher vários.</span></button>`;
    return `
      <div class="wizard">
        ${top((i / qs.length) * 100, `${i + 1} de ${qs.length}`)}
        <div class="wz-card">
          <div class="wz-group">${U.esc(q.group)}</div>
          <h2 class="wz-q">${U.esc(q.q)}</h2>
          ${input}
          <div class="wz-nav">
            <button class="btn" data-action="bf-prev" ${i === 0 ? "disabled" : ""}>${U.icon("back", 15)} Voltar</button>
            <span class="wz-saved" id="wz-saved"></span>
            <button class="btn btn-primary" data-action="bf-next">${i === qs.length - 1 ? "Revisar" : "Continuar"}</button>
          </div>
        </div>
        <p class="wz-hint">As respostas ficam salvas a cada passo.</p>
      </div>`;
  }

  function fichaHtml() {
    const p = App.p, b = p.briefing, admin = App.isAdmin();
    const sent = p.briefing_status === "enviado";
    const groups = [...new Set(Q().map((x) => x.group))];
    return `
      ${!sent && !admin ? `<div class="callout callout-orange">${U.icon("briefing", 18)}<div><b>Seu briefing ainda não foi enviado</b><span>São ${Q().length} perguntas rápidas e elas guiam todo o projeto.</span></div><button class="btn btn-primary" data-action="bf-start">Continuar</button></div>` : ""}
      ${!sent && admin ? `<div class="callout">${U.icon("clock", 18)}<div><b>O cliente ainda não enviou o briefing</b><span>Dá para preencher junto com ele numa call.</span></div><button class="btn" data-action="bf-start">Preencher agora</button></div>` : ""}
      ${groups.map((g) => `
        <section class="sec">
          <div class="sec-h"><h2>${U.esc(g)}</h2></div>
          <div class="list dl">
            ${Q().filter((q) => q.group === g).map((q) => {
              if (q.type === "files") return `<div class="dt">${U.esc(q.q)}</div><div>${(b.files || []).length ? fileTiles(b.files, false) : `<span class="faint">Sem arquivos</span>`}</div>`;
              const v = (b.answers || {})[q.key];
              return `<div class="dt">${U.esc(q.q)}</div><div class="dd-edit" data-bf-key="${U.esc(q.key)}" tabindex="0" title="Clique para editar">${v ? U.nl2br(v) : `<span class="faint">Sem resposta. Clique para escrever.</span>`}</div>`;
            }).join("")}
          </div>
        </section>`).join("")}`;
  }

  App.views.briefing = {
    render() {
      const p = App.p, admin = App.isAdmin();
      if (wizard && wizard.pid && wizard.pid !== p.id) wizard = null;
      if (!admin && App.briefingOpen(p) && answered(p.briefing) === 0 && !wizard) wizard = { step: 0 };
      if (wizard) { wizard.pid = p.id; return { title: "", html: wizardHtml() }; }
      const n = answered(p.briefing);
      return {
        sub: p.briefing_status === "enviado" ? "O que guia a estratégia e os conteúdos do projeto." : `${n} de ${Q().length} respostas preenchidas.`,
        actions: `${admin ? `<button class="btn" data-action="bf-copy">${U.icon("copy", 14)} <span class="hide-sm">Copiar</span></button>` : ""}<button class="btn" data-action="print">${U.icon("printer", 14)} <span class="hide-sm">PDF</span></button><button class="btn" data-action="bf-start">${U.icon("edit", 14)} Editar</button>`,
        html: fichaHtml()
      };
    },
    mount(root) {
      root.querySelectorAll("[data-bf-key]").forEach((cell) => {
        const open = () => {
          if (cell.querySelector("textarea")) return;
          const key = cell.dataset.bfKey;
          const cur = (App.p.briefing.answers || {})[key] || "";
          cell.innerHTML = `<textarea rows="${Math.min(10, Math.max(3, cur.split("\n").length + 1))}">${U.esc(cur)}</textarea>`;
          const ta = cell.querySelector("textarea"); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
          const commit = async () => {
            const v = ta.value;
            if (v !== cur) {
              App.p.briefing.answers = { ...(App.p.briefing.answers || {}), [key]: v };
              await App.B.submitBriefing(App.p.id, App.p.briefing, false).catch((e) => U.toast(App.errMsg(e), "erro"));
            }
            cell.innerHTML = v ? U.nl2br(v) : `<span class="faint">Sem resposta. Clique para escrever.</span>`;
          };
          ta.addEventListener("blur", commit, { once: true });
          ta.addEventListener("keydown", (e) => { if (e.key === "Escape") { ta.value = cur; ta.blur(); } });
        };
        cell.addEventListener("click", open);
        cell.addEventListener("keydown", (e) => { if (e.key === "Enter" && !cell.querySelector("textarea")) { e.preventDefault(); open(); } });
      });
      const inp = root.querySelector("#wz-in");
      if (inp) {
        if (window.innerWidth > 700) inp.focus();
        const save = U.debounce(() => store(), 900);
        inp.addEventListener("input", save);
        if (inp.tagName === "INPUT") inp.addEventListener("keydown", (e) => { if (e.key === "Enter") App.actions["bf-next"](); });
      }
    }
  };

  async function store(final = false) {
    const p = App.p;
    const inp = document.getElementById("wz-in");
    if (inp && wizard) {
      const q = Q()[wizard.step];
      if (q) p.briefing.answers = { ...(p.briefing.answers || {}), [q.key]: inp.value };
    }
    try {
      await App.B.submitBriefing(p.id, p.briefing, final);
      if (final) p.briefing_status = "enviado";
      const s = document.getElementById("wz-saved"); if (s) { s.textContent = "Salvo"; setTimeout(() => { if (s) s.textContent = ""; }, 1500); }
    } catch (e) { U.toast(App.errMsg(e), "erro"); throw e; }
  }

  Object.assign(App.actions, {
    "bf-start": () => { wizard = { step: 0 }; const qs = Q(); const a = App.p.briefing.answers || {}; const first = qs.findIndex((q) => q.type !== "files" && !String(a[q.key] || "").trim()); wizard.step = App.p.briefing_status === "enviado" || first < 0 ? 0 : first; App.render(); },
    "bf-close": async () => { await store().catch(() => {}); wizard = null; App.render(); },
    "bf-next": async () => { await store().catch(() => {}); wizard.step++; App.render(); window.scrollTo(0, 0); },
    "bf-prev": async () => { await store().catch(() => {}); wizard.step = Math.max(0, wizard.step - 1); App.render(); },
    "bf-choice": async (el) => {
      const q = Q()[wizard.step];
      App.p.briefing.answers = { ...(App.p.briefing.answers || {}), [q.key]: el.dataset.v };
      await store().catch(() => {});
      wizard.step++; App.render();
    },
    "bf-upload": async () => {
      const files = await U.pickFiles({ accept: "image/*,.pdf,.doc,.docx,.ppt,.pptx", multiple: true });
      if (!files.length) return;
      U.toast(`Enviando ${files.length} arquivo${files.length > 1 ? "s" : ""}...`);
      for (const f of files) {
        if (f.size > 50 * 1024 * 1024) { U.toast(`${f.name} passa de 50 MB.`, "erro"); continue; }
        const f2 = await U.compressImage(f);
        try {
          const path = await App.B.upload(App.p.id, f2);
          App.p.briefing.files = [...(App.p.briefing.files || []), { path, name: f.name, type: f.type }];
        } catch (e) { U.toast(App.errMsg(e), "erro"); }
      }
      await store().catch(() => {});
      await App.loadUrls();
      App.render();
    },
    "bf-remove-file": async (el) => {
      const i = +el.dataset.i;
      const f = App.p.briefing.files[i];
      App.p.briefing.files = App.p.briefing.files.filter((_, k) => k !== i);
      await store().catch(() => {});
      App.B.removeFile(f.path).catch(() => {});
      App.render();
    },
    "bf-send": async () => {
      await store(true);
      wizard = null;
      if (App.isAdmin()) {
        const ms = App.p.milestones.map((m) => (m.week === 1 && /briefing/i.test(m.title) ? { ...m, done: true } : m));
        await App.saveProject({ milestones: ms }).catch(() => {});
      }
      U.toast("Briefing enviado. Obrigado!");
      App.render();
    },
    "bf-copy": async () => {
      const b = App.p.briefing;
      const txt = `BRIEFING — ${App.p.client_name}\n\n` + Q().filter((q) => q.type !== "files").map((q) => `${q.q}\n${(b.answers || {})[q.key] || "(sem resposta)"}`).join("\n\n");
      try { await navigator.clipboard.writeText(txt); U.toast("Briefing copiado. É só colar onde quiser."); } catch (e) { U.toast("Não consegui copiar.", "erro"); }
    },
    print: () => window.print()
  });
})();
