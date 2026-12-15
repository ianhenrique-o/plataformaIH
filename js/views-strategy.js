/* Estratégia da marca: manual visual + edição pelo Ian */
(function () {
  let editing = false;
  const lines = (arr) => (arr || []).filter((x) => String(x).trim());
  const toList = (txt) => String(txt || "").split("\n").map((s) => s.trim()).filter(Boolean);

  function manual() {
    const p = App.p, s = p.strategy;
    const has = s.positioning || (s.lines || []).length;
    if (!has) {
      return App.empty("A estratégia ainda está sendo construída", App.isAdmin() ? "Preencha posicionamento, persona e linhas editoriais. O cliente vê tudo aqui como um documento." : `Quando o ${U.esc(App.firstName(App.adminName()))} finalizar, o manual da sua marca aparece aqui.`, App.isAdmin() ? `<button class="btn btn-primary" data-action="st-edit">${U.icon("edit", 14)} Montar estratégia</button>` : "");
    }
    const totalW = (s.lines || []).reduce((a, l) => a + (+l.weight || 0), 0) || 1;
    const sec = (title, body) => `<section class="doc-sec"><h2>${title}</h2>${body}</section>`;
    return `
      <article class="doc">
        ${sec("Posicionamento", `
          <p class="lead-text">${U.esc(s.positioning || "")}</p>
          ${s.promise ? `<div class="kv"><span class="k">Promessa</span><span>${U.esc(s.promise)}</span></div>` : ""}`)}

        ${lines(s.differentials).length ? sec("Diferenciais", `<ul class="checks">${lines(s.differentials).map((d) => `<li>${U.icon("check", 15)}<span>${U.esc(d)}</span></li>`).join("")}</ul>`) : ""}

        ${s.persona && (s.persona.name || s.persona.about) ? sec("Para quem falamos", `
          <div class="persona-head"><div class="avatar avatar-lg">${U.esc((s.persona.name || "P").trim().charAt(0).toUpperCase())}</div><div><b>${U.esc(s.persona.name || "Persona")}</b><p>${U.nl2br(s.persona.about || "")}</p></div></div>
          <div class="persona-cols">
            ${[["O que vive hoje", s.persona.pains], ["O que quer conquistar", s.persona.desires], ["O que trava a decisão", s.persona.objections]].map(([t, arr]) => `
              <div class="pcol"><h4>${t}</h4><ul>${lines(arr).map((x) => `<li>${U.esc(x)}</li>`).join("") || "<li class='faint'>Sem itens</li>"}</ul></div>`).join("")}
          </div>`) : ""}

        ${(s.lines || []).length ? sec("Linhas editoriais", `
          <div class="tbl-wrap"><table class="tbl tbl-cards">
            <thead><tr><th>Linha</th><th class="hide-m">O que entra</th><th class="n">Peso no mês</th></tr></thead>
            <tbody>${s.lines.map((l) => `<tr>
              <td><span class="line-chip" style="color:var(--ink);font-size:13.5px;font-weight:500"><i style="background:${U.esc(l.color)}"></i>${U.esc(l.name)}</span></td>
              <td class="muted full">${U.esc(l.desc || "")}</td>
              <td class="n"><div class="wbar"><span><i style="width:${((+l.weight || 0) / totalW) * 100}%;background:${U.esc(l.color)}"></i></span><b class="num" style="font-weight:500">${+l.weight || 0}%</b></div></td>
            </tr>`).join("")}</tbody>
          </table></div>`) : ""}

        ${lines(s.voice.use).length || lines(s.voice.avoid).length ? sec("Tom de voz", `
          <div class="voice">
            <div><h4>Usamos</h4><div class="chips">${lines(s.voice.use).map((x) => `<span class="chip">${U.esc(x)}</span>`).join("")}</div></div>
            <div><h4>Evitamos</h4><div class="chips">${lines(s.voice.avoid).map((x) => `<span class="chip chip-strike">${U.esc(x)}</span>`).join("")}</div></div>
          </div>`) : ""}

        ${s.bio || lines(s.highlights).length ? sec("Perfil no Instagram", `
          <div class="ig-profile">
            <div class="igp-top">
              <div class="avatar avatar-xl" style="border-radius:50%">${App.url(p.settings.avatar) ? `<img src="${U.esc(App.url(p.settings.avatar))}" alt="">` : U.esc(U.initials(p.client_name))}</div>
              <div><b>${U.esc(p.instagram ? p.instagram : p.client_name)}</b><div class="igp-name">${U.esc(p.client_name)}</div></div>
            </div>
            <div class="igp-bio">${U.nl2br(s.bio || "")}</div>
            <div class="igp-hl">${lines(s.highlights).map((h) => `<div class="hl"><span></span><small>${U.esc(h)}</small></div>`).join("")}</div>
          </div>`) : ""}
      </article>`;
  }

  function editor() {
    const s = App.p.strategy;
    const ta = (name, label, val, rows = 3, hint = "") => `<label class="field"><span>${label}${hint ? ` <em>${hint}</em>` : ""}</span><textarea name="${name}" rows="${rows}">${U.esc(val || "")}</textarea></label>`;
    return `
      <form id="f-strategy" class="st-form">
        <section>
          <h3>Posicionamento</h3>
          ${ta("positioning", "Frase de posicionamento", s.positioning, 2)}
          ${ta("promise", "Promessa", s.promise, 2)}
          ${ta("differentials", "Diferenciais", lines(s.differentials).join("\n"), 4, "um por linha")}
        </section>
        <section>
          <h3>Persona</h3>
          <label class="field"><span>Nome e idade</span><input name="p_name" value="${U.esc(s.persona.name)}" placeholder="Ex.: Juliana, 37 anos"></label>
          ${ta("p_about", "Quem é", s.persona.about, 3)}
          <div class="grid-3">
            ${ta("p_pains", "O que ela vive", lines(s.persona.pains).join("\n"), 5, "um por linha")}
            ${ta("p_desires", "O que ela quer", lines(s.persona.desires).join("\n"), 5, "um por linha")}
            ${ta("p_objections", "O que trava a decisão", lines(s.persona.objections).join("\n"), 5, "um por linha")}
          </div>
        </section>
        <section>
          <h3>Linhas editoriais <span class="muted small" id="w-sum" style="font-weight:400;margin-left:6px"></span></h3>
          <div id="lines-ed"></div>
          <button class="btn" type="button" id="add-line" style="align-self:flex-start">${U.icon("plus", 14)} Adicionar linha</button>
        </section>
        <section>
          <h3>Tom de voz e perfil</h3>
          <div class="grid-2">
            ${ta("v_use", "Palavras e expressões que usamos", lines(s.voice.use).join("\n"), 4, "uma por linha")}
            ${ta("v_avoid", "Palavras e expressões que evitamos", lines(s.voice.avoid).join("\n"), 4, "uma por linha")}
          </div>
          ${ta("bio", "Bio sugerida", s.bio, 4)}
          ${ta("highlights", "Destaques", lines(s.highlights).join("\n"), 3, "um por linha")}
        </section>
      </form>`;
  }

  let draftLines = [];
  function renderLines() {
    const box = document.getElementById("lines-ed"); if (!box) return;
    box.innerHTML = draftLines.map((l, i) => `
      <div class="line-ed" data-i="${i}">
        <div class="swatches">${M.LINE_COLORS.map((c) => `<button type="button" class="sw ${l.color === c ? "on" : ""}" style="background:${c}" data-color="${c}" aria-label="Cor"></button>`).join("")}</div>
        <input data-k="name" value="${U.esc(l.name)}" placeholder="Nome da linha">
        <input data-k="weight" type="number" min="0" max="100" value="${+l.weight || 0}" class="w-in" aria-label="Peso em %"><span class="pct">%</span>
        <input data-k="desc" value="${U.esc(l.desc || "")}" placeholder="O que entra nessa linha" class="desc-in">
        <button type="button" class="icon-btn" data-rm="${i}" aria-label="Remover">${U.icon("trash", 16)}</button>
      </div>`).join("") || `<p class="muted small">Nenhuma linha ainda.</p>`;
    const sum = draftLines.reduce((a, l) => a + (+l.weight || 0), 0);
    const ws = document.getElementById("w-sum"); if (ws) { ws.textContent = `Soma dos pesos: ${sum}%`; ws.className = "small " + (sum === 100 ? "muted" : "warn-text"); }
  }

  App.views.estrategia = {
    render() {
      const admin = App.isAdmin();
      if (!admin) editing = false;
      const actions = editing
        ? `<span class="muted small">Salva sozinho enquanto você edita</span><button class="btn btn-primary" data-action="st-save">Concluir edição</button>`
        : `<button class="btn" data-action="print">${U.icon("printer", 14)} <span class="hide-sm">PDF</span></button>${admin ? `<button class="btn" data-action="ai-strategy">${U.icon("sparkle", 14)} Montar com IA</button><button class="btn" data-action="st-edit">${U.icon("edit", 14)} Editar</button>` : ""}`;
      const up = App.p.strategy.updated_at;
      return { html: editing ? editor() : manual(), actions, sub: editing ? "Editando. O cliente vê a versão salva." : `Manual da marca de ${U.esc(App.p.client_name)}${up ? ` · atualizado ${U.relTime(up)}` : ""}.` };
    },
    mount(root) {
      if (!editing) return;
      const fs = root.querySelector("#f-strategy");
      fs.addEventListener("input", () => App.stAutosave());
      fs.addEventListener("click", (e) => { if (e.target.closest("[data-color],[data-rm],#add-line")) App.stAutosave(); });
      draftLines = U.clone(App.p.strategy.lines || []);
      renderLines();
      const box = root.querySelector("#lines-ed");
      box.addEventListener("input", (e) => {
        const row = e.target.closest(".line-ed"); if (!row) return;
        draftLines[+row.dataset.i][e.target.dataset.k] = e.target.dataset.k === "weight" ? +e.target.value : e.target.value;
        if (e.target.dataset.k === "weight") { const sum = draftLines.reduce((a, l) => a + (+l.weight || 0), 0); const ws = document.getElementById("w-sum"); ws.textContent = `Soma dos pesos: ${sum}%`; ws.className = "small " + (sum === 100 ? "muted" : "warn-text"); }
      });
      box.addEventListener("click", (e) => {
        const sw = e.target.closest("[data-color]");
        if (sw) { draftLines[+sw.closest(".line-ed").dataset.i].color = sw.dataset.color; renderLines(); return; }
        const rm = e.target.closest("[data-rm]");
        if (rm) { draftLines.splice(+rm.dataset.rm, 1); renderLines(); }
      });
      root.querySelector("#add-line").onclick = () => {
        draftLines.push({ id: U.uid(), name: "", desc: "", weight: 0, color: M.LINE_COLORS[draftLines.length % M.LINE_COLORS.length] });
        renderLines();
        const ins = box.querySelectorAll("[data-k=name]"); ins[ins.length - 1].focus();
      };
    }
  };

  Object.assign(App.actions, {
    "st-edit": () => { editing = true; App.render(); },
    "st-cancel": () => { editing = false; App.render(); },
    "st-save": async () => {
      clearTimeout(stTimer);
      const strategy = collectStrategy();
      await App.saveProject({ strategy }, "Estratégia salva.");
      editing = false; App.render();
    }
  });

  let stTimer = null;
  function collectStrategy() {
      const f = document.getElementById("f-strategy");
      const v = (n) => f[n].value.trim();
      return {
        positioning: v("positioning"), promise: v("promise"), differentials: toList(v("differentials")),
        persona: { name: v("p_name"), about: v("p_about"), pains: toList(v("p_pains")), desires: toList(v("p_desires")), objections: toList(v("p_objections")) },
        lines: draftLines.filter((l) => l.name.trim()).map((l) => ({ ...l, name: l.name.trim(), weight: +l.weight || 0 })),
        voice: { use: toList(v("v_use")), avoid: toList(v("v_avoid")) },
        bio: f.bio.value, highlights: toList(v("highlights")), updated_at: new Date().toISOString()
      };
  }
  App.stAutosave = () => {
    clearTimeout(stTimer);
    App.saveState && App.saveState("Editando...", "busy");
    stTimer = setTimeout(async () => {
      if (!document.getElementById("f-strategy")) return;
      const strategy = collectStrategy();
      try { await App.B.updateProject(App.p.id, { strategy }); App.p.strategy = Object.assign(App.p.strategy, strategy); } catch (e) { U.toast(App.errMsg(e), "erro"); }
    }, 900);
  };
})();
