/* Copiloto: a IA automatizando o trabalho repetitivo.
   Planejar a semana, montar a estratégia pelo briefing, aplicar ajustes do cliente,
   escrever o resumo da semana e ler os resultados do mês. */
(function () {
  const App = window.App;
  const short = (p) => App.firstName(p.client_name);

  // sem chave (ou na demonstração), mostra o que a IA faria e oferece copiar o pedido
  App.ai.offline = (what, system, user) => {
    U.modal({
      title: "A IA está desligada aqui",
      body: `
        <div class="stack">
          <p>${what}</p>
          <p class="muted small">${App.B.demo ? "Na demonstração, a página não pode se conectar a outros sites, então a IA não roda. No seu portal instalado, com a chave em Configurações, ela faz isso em segundos." : "Cole a sua chave da API da Anthropic em Configurações para ligar. Enquanto isso, copie o pedido e cole no Claude."}</p>
          <details class="rp-about"><summary>Ver o pedido que a IA recebe</summary><pre class="ai-prompt">${U.esc(system + "\n\n" + user)}</pre></details>
        </div>`,
      actions: `<button class="btn" data-close>Fechar</button><button class="btn btn-primary" id="ai-copy">${U.icon("copy", 14)} Copiar pedido</button>`,
      onOpen: (w) => { w.querySelector("#ai-copy").onclick = async () => { try { await navigator.clipboard.writeText(system + "\n\n" + user); U.toast("Pedido copiado."); } catch (e) { U.toast("Não consegui copiar.", "erro"); } }; }
    });
  };
  const run = async (what, system, user, maxTokens = 4000) => {
    if (!App.ai.ready()) { App.ai.offline(what, system, user); return null; }
    return App.ai.json(await App.ai.call({ system, user, maxTokens }));
  };

  // ---------- 1. planejar a semana ----------
  const recentTitles = (p) => (App.posts || []).filter((x) => !M.isTask(x) && x.title && x.date && x.date >= U.iso(U.addDays(U.today(), -45))).map((x) => `- ${x.title}`).slice(-40).join("\n");
  function planPrompt(p, items, virais, focus) {
    const s = p.strategy || {};
    const user = [
      App.ai.brand(p),
      "",
      `SEMANA A PLANEJAR (${items.length} conteúdos):`,
      items.map((x) => `- id ${x.id} · ${M.fmtLabel(x.format)} · ${U.DIAS[U.parseDate(x.date).getDay()]}, ${U.fmtDate(x.date)}${x.title && x.title !== M.fmtLabel(x.format) ? ` · título atual: ${x.title}` : ""}`).join("\n"),
      (s.lines || []).length ? `Distribua as linhas editoriais respeitando os pesos: ${(s.lines || []).map((l) => `${l.name} ${l.weight || 0}%`).join(", ")}.` : "",
      focus ? `FOCO DESTA SEMANA (pedido do estrategista): ${focus}` : "",
      virais.length ? `VIRAIS DA SEMANA (use como referência quando o formato combinar, no máximo um por conteúdo):\n${virais.map((r) => `- ref ${r.id} · ${M.fmtLabel(r.format)} · ${r.title}${r.hook ? ` · gancho: ${r.hook}` : ""}${r.why ? ` · ${r.why.slice(0, 160)}` : ""}`).join("\n")}` : "",
      recentTitles(p) ? `JÁ POSTADO OU PLANEJADO NAS ÚLTIMAS SEMANAS (não repita o tema):\n${recentTitles(p)}` : "",
      "",
      `Devolva {"itens": [{"id": "id do conteúdo", "titulo": "título curto e claro", "gancho": "a primeira frase do conteúdo", "ideia": "em 2 frases, do que o conteúdo trata e por que a persona vai se identificar", "linha": "nome exato da linha editorial", "ref": "id da referência viral usada, ou vazio"}]}`
    ].filter((l) => l !== "").join("\n");
    return { system: App.ai.system("Você planeja a semana de conteúdo de um cliente. Pense com a cabeça de hoje: assuntos atuais e cenas reais do dia a dia da persona, com clareza acima de tudo."), user };
  }

  App.actions["ai-plan"] = async (el) => {
    const p = App.p, w = +el.dataset.w || App.currentWeek(p);
    const items = App.weekItems(p, w).filter((x) => !M.isTask(x) && x.status === "ideia" && !(x.script || "").trim());
    if (!items.length) return U.toast("Nenhuma demanda vazia nesta semana para planejar.", "erro");
    await App.loadRefs();
    const wk = U.iso(App.weekStart(p, w));
    U.modal({
      title: `Planejar a semana ${w} de ${U.esc(short(p))}`,
      body: `
        <div class="stack">
          <p class="muted">A IA define tema, gancho e linha editorial das ${items.length} demandas vazias da semana, usando a estratégia${App.refsFor(p).some((r) => r.kind === "trend") ? " e os virais aprovados" : ""}. Você revisa antes de aplicar.</p>
          <label class="field"><span>Algum foco para esta semana? <em>opcional</em></span><textarea id="pl-focus" rows="2" placeholder="Ex.: aquecer as inscrições do workshop, falar de volta às aulas"></textarea></label>
          <label class="ck"><input type="checkbox" id="pl-virais" checked><span>Usar os virais aprovados como referência</span></label>
          <label class="ck"><input type="checkbox" id="pl-write"><span>Já escrever roteiro e legenda de cada um (demora mais)</span></label>
        </div>`,
      actions: `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" id="pl-go">${U.icon("sparkle", 14)} Planejar</button>`,
      onOpen: (m) => {
        m.querySelector("#pl-go").onclick = async (ev) => {
          const focus = m.querySelector("#pl-focus").value.trim();
          const useV = m.querySelector("#pl-virais").checked, write = m.querySelector("#pl-write").checked;
          const virais = useV ? App.refsFor(p).filter((r) => r.kind === "trend" && (r.week || "") >= U.iso(U.addDays(U.parseDate(wk), -7))).slice(0, 12) : [];
          const { system, user } = planPrompt(p, items, virais, focus);
          const b = ev.currentTarget; b.disabled = true; b.innerHTML = `${U.icon("sparkle", 14)} Planejando...`;
          let o;
          try { o = await run(`Planejar as ${items.length} demandas da semana ${w} de ${p.client_name}: tema, gancho, ideia e linha editorial de cada uma.`, system, user, 5000); }
          catch (e) { U.toast("A IA falhou: " + e.message, "erro"); b.disabled = false; b.innerHTML = `${U.icon("sparkle", 14)} Planejar`; return; }
          if (!o) return;
          showPlan(p, items, o.itens || [], write);
        };
      }
    });
  };

  function showPlan(p, items, plan, write) {
    const lines = (p.strategy || {}).lines || [];
    const rows = items.map((x) => ({ x, it: plan.find((i) => String(i.id) === String(x.id)) })).filter((r) => r.it);
    if (!rows.length) return U.toast("A IA não devolveu um plano válido. Tente de novo.", "erro");
    U.modal({
      title: "Plano da semana",
      wide: true,
      body: `
        <p class="muted small" style="margin-bottom:10px">Desmarque o que não quiser e edite à vontade. Nada muda no quadro antes de você aplicar.</p>
        <div class="plan-list">${rows.map(({ x, it }, i) => {
          const ref = it.ref && (App.refs || []).find((r) => r.id === it.ref);
          return `
          <div class="plan-row" data-i="${i}">
            <label class="ck"><input type="checkbox" checked data-on></label>
            <div class="plan-b">
              <div class="plan-meta">${U.esc(M.fmtLabel(x.format))} · ${U.DIAS_CURTO[U.parseDate(x.date).getDay()]}, ${U.fmtDate(x.date)}${it.linha ? ` · ${U.esc(it.linha)}` : ""}${ref ? ` · modelo: ${U.esc(ref.title)}` : ""}</div>
              <input data-k="titulo" value="${U.esc(it.titulo || "")}" aria-label="Título">
              <input data-k="gancho" value="${U.esc(it.gancho || "")}" aria-label="Gancho" class="plan-hook">
              <textarea data-k="ideia" rows="2" aria-label="Ideia">${U.esc(it.ideia || "")}</textarea>
            </div>
          </div>`;
        }).join("")}</div>`,
      actions: `<button class="btn" data-close>Descartar</button><button class="btn btn-primary" id="pl-apply">Aplicar no quadro</button>`,
      onOpen: (m) => {
        m.querySelector("#pl-apply").onclick = async (ev) => {
          const b = ev.currentTarget; b.disabled = true;
          const chosen = [...m.querySelectorAll(".plan-row")].filter((r) => r.querySelector("[data-on]").checked);
          let done = 0;
          for (const row of chosen) {
            const { x, it } = rows[+row.dataset.i];
            const v = (k) => row.querySelector(`[data-k=${k}]`).value.trim();
            const line = lines.find((l) => l.name.toLowerCase() === String(it.linha || "").toLowerCase());
            const ref = it.ref && (App.refs || []).find((r) => r.id === it.ref);
            const patch = { title: v("titulo") || x.title, notes: [`Ideia: ${v("ideia")}`, `Gancho: ${v("gancho")}`].filter((t) => !t.endsWith(": ")).join("\n") + (x.notes ? `\n\n${x.notes}` : "") };
            if (line) patch.line = line.id;
            if (ref) patch.ref = App.refSnapshot(ref);
            let saved = await App.B.updatePost(x.id, patch);
            if (write) {
              b.innerHTML = `Escrevendo ${++done} de ${chosen.length}...`;
              try { saved = await App.ai.fill(p, { ...saved, idea: v("ideia") }); } catch (e) { U.toast(`Roteiro de ${saved.title} falhou: ${e.message}`, "erro"); }
            }
          }
          App.posts = await App.B.listPosts(p.id);
          U.closeModal(); App.render();
          U.toast(`Semana planejada: ${chosen.length} conteúdo${chosen.length > 1 ? "s" : ""}${write ? " com roteiro e legenda" : ""}.`);
        };
      }
    });
  }

  // ---------- 2. estratégia a partir do briefing ----------
  App.actions["ai-strategy"] = async (el) => {
    const p = App.p;
    const answered = Object.values((p.briefing || {}).answers || {}).filter((a) => (Array.isArray(a) ? a.length : String(a || "").trim())).length;
    if (answered < 3) return U.toast("O briefing ainda está quase vazio. A IA precisa das respostas para montar a estratégia.", "erro");
    const user = `${App.ai.brand(p)}

Monte a estratégia de marca deste cliente para o Instagram a partir do briefing.
Devolva {"positioning": "posicionamento em 2 ou 3 frases", "promise": "a promessa da marca em 1 frase", "differentials": ["3 a 5 diferenciais concretos"], "persona": {"name": "nome fictício da persona", "about": "quem ela é em 3 frases", "pains": ["4 a 6 dores"], "desires": ["4 a 6 desejos"], "objections": ["3 a 5 objeções"]}, "lines": [{"name": "nome da linha editorial", "desc": "o que entra nela", "weight": porcentagem}], "voice": {"use": ["5 a 7 características do tom"], "avoid": ["4 a 6 coisas a evitar"]}, "bio": "bio do Instagram em até 150 caracteres, com quebras de linha", "highlights": ["4 a 6 destaques"]}
As linhas editoriais são 3 a 5 e os pesos somam 100.`;
    el.disabled = true; const old = el.innerHTML; el.innerHTML = `${U.icon("sparkle", 14)} Montando...`;
    let o;
    try { o = await run(`Montar a estratégia de ${p.client_name} (posicionamento, persona, linhas editoriais, tom de voz e bio) a partir das respostas do briefing.`, App.ai.system("Você é estrategista de marca pessoal para Instagram."), user, 4000); }
    catch (e) { U.toast("A IA falhou: " + e.message, "erro"); }
    el.disabled = false; el.innerHTML = old;
    if (!o) return;
    const lc = M.LINE_COLORS;
    const strategy = {
      positioning: o.positioning || "", promise: o.promise || "", differentials: o.differentials || [],
      persona: { name: (o.persona || {}).name || "", about: (o.persona || {}).about || "", pains: (o.persona || {}).pains || [], desires: (o.persona || {}).desires || [], objections: (o.persona || {}).objections || [] },
      lines: (o.lines || []).map((l, i) => ({ id: U.uid(), name: l.name || "", desc: l.desc || "", weight: +l.weight || 0, color: lc[i % lc.length] })),
      voice: { use: (o.voice || {}).use || [], avoid: (o.voice || {}).avoid || [] },
      bio: o.bio || "", highlights: o.highlights || [], updated_at: new Date().toISOString()
    };
    const li = (a) => (a || []).map((x) => `<li>${U.esc(x)}</li>`).join("");
    U.modal({
      title: "Estratégia sugerida pela IA",
      wide: true,
      body: `
        <div class="ai-strat">
          <h4>Posicionamento</h4><p>${U.esc(strategy.positioning)}</p>
          ${strategy.promise ? `<h4>Promessa</h4><p>${U.esc(strategy.promise)}</p>` : ""}
          <h4>Persona: ${U.esc(strategy.persona.name)}</h4><p>${U.esc(strategy.persona.about)}</p>
          <div class="grid-2"><div><h5>Dores</h5><ul>${li(strategy.persona.pains)}</ul></div><div><h5>Desejos</h5><ul>${li(strategy.persona.desires)}</ul></div></div>
          <h4>Linhas editoriais</h4><ul>${strategy.lines.map((l) => `<li><b>${U.esc(l.name)}</b> ${l.weight}%${l.desc ? ` · ${U.esc(l.desc)}` : ""}</li>`).join("")}</ul>
          <div class="grid-2"><div><h5>Tom: usar</h5><ul>${li(strategy.voice.use)}</ul></div><div><h5>Tom: evitar</h5><ul>${li(strategy.voice.avoid)}</ul></div></div>
          <h4>Bio</h4><p>${U.nl2br(strategy.bio)}</p>
        </div>`,
      actions: `<button class="btn" data-close>Descartar</button><button class="btn btn-primary" id="st-use">Usar esta estratégia</button>`,
      onOpen: (m) => {
        m.querySelector("#st-use").onclick = async () => {
          const has = (p.strategy || {}).positioning || ((p.strategy || {}).lines || []).length;
          if (has && !(await U.confirm("Isso substitui a estratégia atual. Você ainda pode editar tudo depois. Continuar?", { ok: "Substituir" }))) return;
          await App.saveProject({ strategy }, "Estratégia aplicada. Revise e ajuste o que quiser.");
          U.closeModal(); App.render();
        };
      }
    });
  };

  // ---------- 3. aplicar ajustes pedidos pelo cliente ----------
  App.aiAdjust = async (x, comments) => {
    const p = App.p;
    const spec = App.ai.spec(x.format).replace(/^\{/, '{"resumo": "em 1 frase, o que você mudou", ');
    const user = `${App.ai.brand(p)}

CONTEÚDO: ${M.fmtLabel(x.format)} · ${x.title}
COMO ESTÁ AGORA:
${M.contentText(x) || "(vazio)"}

AJUSTES PEDIDOS PELO CLIENTE:
${comments.map((c) => `- ${c.slide ? `(slide ${c.slide}) ` : ""}${c.body || ""}`).join("\n")}

Aplique os ajustes mudando só o necessário e mantendo o resto igual. Devolva o conteúdo inteiro neste JSON:
${spec}`;
    return run(`Reescrever "${x.title}" aplicando os ${comments.length} ajustes que o cliente pediu.`, App.ai.system("Você revisa conteúdo de Instagram aplicando pedidos de ajuste do cliente."), user, 3500);
  };

  // ---------- 4. resumo da semana ----------
  App.aiWeekReport = async (p, w, draft) => {
    const user = `${App.ai.brand(p)}

Reescreva este resumo da semana ${w} para mandar no WhatsApp do cliente, na voz do estrategista Ian: próximo, claro e profissional, sem exagero e sem emoji em excesso. Mantenha todos os fatos e pendências, sem inventar nada.

RESUMO COM OS DADOS:
${draft}

Devolva {"texto": "mensagem pronta"}`;
    return run(`Transformar o resumo da semana ${w} de ${p.client_name} numa mensagem pronta para o WhatsApp.`, App.ai.system(), user, 2000);
  };

  // ---------- 5. leitura do mês ----------
  App.aiMonth = async (p, metrics, month, prev) => {
    const label = (k) => (M.METRICS.find((m) => m.key === k) || { label: k }).label;
    const fmt = (o) => Object.entries(o || {}).map(([k, v]) => `${label(k)}: ${v}`).join(", ") || "sem dados";
    const pubs = (App.posts || []).filter((x) => !M.isTask(x) && x.status === "publicado" && (x.date || "").slice(0, 7) === month).map((x) => `- ${M.fmtLabel(x.format)}: ${x.title}`).join("\n");
    const user = `${App.ai.brand(p)}

MÊS: ${month}
MÉTRICAS DO MÊS: ${fmt(metrics)}
MÊS ANTERIOR: ${prev ? fmt(prev.metrics) : "sem registro"}
PUBLICADO NO MÊS:
${pubs || "(nada registrado como publicado)"}

Escreva a leitura do mês para o cliente: o que aconteceu e por quê, comparando com o mês anterior, sem inventar causa que os dados não sustentam. Depois, 3 ajustes concretos para o próximo mês.
Devolva {"leitura": "3 a 5 frases", "ajustes": ["ajuste 1", "ajuste 2", "ajuste 3"]}`;
    return run(`Escrever a leitura do mês ${month} de ${p.client_name} e sugerir 3 ajustes para o próximo mês.`, App.ai.system(), user, 2000);
  };

})();
