/* IA. Dentro do Claude usa a sua própria conta (sem API paga). No site usa a chave grátis do Groq, se houver.
   Sem nenhuma das duas, copia o pedido pronto para colar no Claude. */
(function () {
  const IA = { sample: null, mode: "off" };
  IA.init = async (ws) => {
    if (window.claude && window.claude.use) { try { IA.sample = await window.claude.use("sample"); } catch (e) {} }
    IA.key = ((ws && ws.groq_key) || "").trim(); let q = null; try { q = localStorage.getItem("estudio-ia"); } catch (e) {}
    IA.mode = IA.sample ? "claude" : IA.key && q !== "claude" ? "groq" : "off";
  };
  IA.groqModel = async () => {
    if (IA._gm) return IA._gm;
    const pref = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "qwen/qwen3-32b", "openai/gpt-oss-20b"];
    try { const ids = ((await (await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: "Bearer " + IA.key } })).json()).data || []).map((m) => m.id); IA._gm = pref.find((m) => ids.includes(m)) || pref[1]; } catch (e) { IA._gm = pref[1]; }
    return IA._gm;
  };
  const parse = (t) => { const a = t.indexOf("{"), b = t.lastIndexOf("}"); return JSON.parse(t.slice(a, b + 1)); };
  IA.ask = async (prompt, signal, tier) => {
    if (IA.mode === "claude") return IA.sample.json(prompt, { modelTier: tier || "default", signal, cache: false });
    if (IA.mode === "groq") {
      const faz = async () => fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", signal, headers: { "content-type": "application/json", Authorization: "Bearer " + IA.key }, body: JSON.stringify({ model: await IA.groqModel(), response_format: { type: "json_object" }, messages: [{ role: "user", content: prompt }] }) });
      let r = await faz(); if (r.status === 429) { const w = Math.min(65, +(r.headers.get("retry-after") || 20)); await new Promise((z) => setTimeout(z, w * 1000)); if (signal && signal.aborted) throw new Error("cancelado"); r = await faz(); } else if (r.status === 400) r = await faz();
      if ((r.status === 413 || r.status === 429) && IA.manual && IA.manual.pode()) return IA.manual(prompt, signal);
      if (!r.ok) throw new Error(r.status === 429 ? "o limite grátis do Groq acabou por agora, tente em alguns minutos" : r.status === 413 ? "o pedido passou do tamanho que o Groq grátis aceita" : r.status === 401 ? "a chave do Groq não foi aceita" : "erro " + r.status);
      return parse((await r.json()).choices[0].message.content);
    }
    if (IA.manual && !App.B.demo && IA.manual.pode()) return IA.manual(prompt, signal);
    throw Object.assign(new Error("off"), { off: true, prompt });
  };
  IA.why = (e) => ({ rate_limited: "o limite de uso chegou, tente daqui a pouco", not_granted: "o uso do Claude não foi autorizado nesta página" }[e && e.code] || (e && e.message) || "algo falhou");
  const past = (p) => { const l = App.S.posts.filter((x) => x.project_id === p.id && !M.isTask(x)).slice(-30).map((x) => "- " + x.title).join("\n"); return l ? `JÁ FEITO OU PLANEJADO (não repita o tema):\n${l}` : ""; };
  const wins = (p) => { const r = App.ranked(p).filter((r) => r.group === "repetir").slice(0, 4).map((r) => `- ${r.x.title} (${r.ratio.toFixed(1)} vezes o alcance normal do perfil)`).join("\n"); return r ? `O QUE MAIS FUNCIONOU NO PERFIL:\n${r}` : ""; };
  IA.brand = (p) => {
    const s = p.strategy || {}, m = (p.settings && p.settings.marca) || {}, ch = (p.settings && p.settings.checks) || {}, list = (a) => (a || []).filter(Boolean).map((v) => "- " + (typeof v === "string" ? v : v.name || v.text || "")).join("\n"), pe = s.persona || {}, vz = s.voice || {}, rs = (p.briefing || {}).answers || {}, br = (M.BRIEFING || []).flatMap((q) => q.questions || q).map((q) => { const a = rs[q.key], t = Array.isArray(a) ? a.join(", ") : a; return t && String(t).trim() ? `${q.q}: ${String(t).trim()}` : ""; }).filter(Boolean).join("\n").slice(0, 3000);
    return [CER.voz(p), "ESSÊNCIA CADASTRADA", `${p.client_name}, ${p.profession || ""}.`, ...Object.values(App.MARCA).flatMap((g) => Object.entries(g.campos)).map(([k, l]) => (m[k] ? `${l}: ${m[k]}` : "")), s.positioning && `Posicionamento: ${s.positioning}`, s.promise && `Promessa: ${s.promise}`, (pe.name || pe.about) && `Persona: ${[pe.name, pe.about].filter(Boolean).join(". ")}`, (pe.pains || []).length && `Dores da persona:\n${list(pe.pains)}`, (pe.desires || []).length && `Desejos da persona:\n${list(pe.desires)}`, (s.lines || []).length && `Linhas editoriais:\n${list(s.lines)}`, (vz.use || []).length && `Tom de voz, usar:\n${list(vz.use)}`, (vz.avoid || []).length && `Tom de voz, evitar:\n${list(vz.avoid)}`, br && `Respostas do briefing:\n${br}`, (s.differentials || []).length && `Diferenciais:\n${list(s.differentials)}`, (p.settings && p.settings.rules) ? `REGRAS PRÓPRIAS:\n${[].concat(p.settings.rules).join("\n")}` : "", (ch.avoid || []).length ? `Palavras proibidas: ${ch.avoid.join(", ")}` : "", (ch.coverWords || []).length ? `A capa ou o gancho precisa ter: ${ch.coverWords.join(", ")}` : ""].filter(Boolean).join("\n");
  };
  const BASE = "Você escreve para o Ian Henrique, que cuida do conteúdo de profissionais no Instagram. Português do Brasil, na voz de quem assina, em primeira pessoa. Responda somente com o JSON pedido.";
  const MARK = "Marcação permitida dentro dos textos: *trecho* sai na cor de destaque, ~trecho~ na segunda cor, **trecho** em negrito, _palavra_ em letra manuscrita. Use só onde o modelo pedir.";
  const LEG = "legenda: de 3 a 6 frases que continuam o assunto como conversa, acrescentam algo que não está na arte e terminam com uma chamada única. Sem hashtag, sem lista.";
  // o pedido muda com o cliente: cada modelo de arte tem o próprio jeito de receber texto
  IA.fmt = (p, x) => {
    const v = App.kindOf(x) === "video", kit = KIT.of(p), lim = ((p.settings || {}).checks || {}).maxSecs || 90;
    if (v) return `${CER.video}\nDevolva {"titulo":"nome curto do conteúdo","capa":"texto da capa do vídeo, até 7 palavras","blocos":[{"t":"trecho falado, 1 ou 2 frases completas","hook":true}],"gravacao":"como gravar, em 1 ou 2 frases","edicao":"o que mostrar na tela em cada parte, em até 4 frases","legenda":"..."} com 8 a 12 blocos, no máximo ${Math.round(lim * 2.3)} palavras somadas, hook true em 3 ou 4 blocos espalhados e no primeiro. ${LEG}`;
    const kd = x.format === "caixinha" ? "caixinha" : x.format === "carrossel" ? "carrossel" : "post", l = KIT.list(p, kd).filter(([, m]) => m.ia && (kd !== "post" || m.post)), cur = App.slidesOf(x)[0];
    if (kd === "carrossel") return `MODELOS DE SLIDE DISPONÍVEIS (escolha pelo que o slide precisa dizer, varie, comece pela capa e termine no encerramento):\n${l.map(([k, m]) => `- ${k}: ${m.ia}`).join("\n")}\n${MARK}\nSão 7 slides. Uma ideia por slide, cada um continua exatamente de onde o anterior parou.\nDevolva {"titulo":"nome curto do conteúdo","slides":[{"modelo":"${kit.padrao.capa}","titulo":"...","corpo":"...","antes":"só quando o modelo pedir"}],"legenda":"..."}. ${LEG}`;
    const one = l.find(([k]) => cur && k === cur.tpl) || l[0] || KIT.list(p, "post")[0];
    return `MODELO: ${one[0]}. ${one[1].ia}\n${MARK}\nDevolva {"titulo":"nome curto do conteúdo","slides":[{"modelo":"${one[0]}","titulo":"...","corpo":"...","antes":""}],"legenda":"..."} com 1 slide. ${/salmo/.test(one[0]) ? "legenda: abertura curta que acolhe, o contexto histórico do salmo em 2 ou 3 frases, o salmo completo na tradução Almeida antiga (domínio público) com a referência, a orientação de rezar no mesmo horário por 14 dias e o convite para enviar a alguém. Só use contexto histórico em que haja segurança." : LEG}`;
  };
  const why = (p) => [BASE, CER.escrita, CER.gancho, IA.brand(p), wins(p), past(p)].filter(Boolean).join("\n\n");
  IA.paths = (p, idea, fmt, sig) => IA.ask([why(p), `IDEIA BRUTA DO IAN: ${idea}`, fmt === "auto" ? "Escolha o melhor formato para cada caminho entre reels, carrossel, caixinha e post." : `Formato: ${fmt}.`, `Crie 3 caminhos bem diferentes entre si para essa ideia, com mecanismos diferentes. Nenhum que outro perfil da mesma área já teria postado. O gancho vem pronto, na voz de quem assina. Devolva {"caminhos":[{"format":"reels|carrossel|caixinha|post","titulo":"nome curto","gancho":"a primeira frase, pronta para usar","motivo":"em 1 frase, por que a pessoa certa para e quer o resto"}]}`].join("\n\n"), sig, "complex");
  // escreve e depois passa pelo diretor criativo, como nas skills
  IA.write = async (p, x, idea, sig, step) => {
    const ask = [why(p), "ESCREVA O CONTEÚDO COMPLETO.", `Título de trabalho: ${x.title}`, idea ? `Direção: ${idea}` : "", IA.fmt(p, x), IA.mode === "off" ? `Antes de responder, revise em silêncio com estes critérios e entregue só a versão final:\n${CER.revisor}` : ""].filter(Boolean).join("\n\n"), a = await IA.ask(ask, sig, "complex");
    if (!a || sig.aborted || IA.mode === "off") return a; step && step("O diretor criativo está revisando");
    try { const b = await IA.ask([BASE, CER.revisor, CER.escrita, IA.brand(p), IA.fmt(p, x), `TEXTO PARA REVISAR:\n${JSON.stringify(a)}`].join("\n\n"), sig, "default"); const n = (o) => (o.slides || o.blocos || []).length; return b && n(b) >= Math.max(1, n(a) - 2) ? Object.assign({}, a, b) : a; } catch (e) { if (sig.aborted) throw e; return a; }
  };
  IA.hooks = (p, x, sig) => IA.ask([why(p), `ROTEIRO:\n${App.blocosOf(x).map((b) => b.t).join("\n")}`, `Escreva 5 aberturas novas para este roteiro, cada uma com um mecanismo diferente (cena, contradição, consequência, afirmação forte, crença derrubada). A primeira frase prende em 2 segundos e a emenda com o segundo trecho fica natural. Devolva {"ganchos":["..."]}`].join("\n\n"), sig, "complex");
  IA.trecho = (p, x, s, z, sig) => IA.ask([BASE, CER.escrita, IA.brand(p), `CONTEXTO, todos os textos deste slide:\n${(s.els || []).filter((q) => q.text).map((q) => "- " + q.text).join("\n")}`, `Conteúdo: ${x.title}`, `Reescreva só este texto, com outra construção e mais força, mantendo a ideia, a função e no máximo ${Math.max(6, Math.round((z.text || "").split(/\s+/).length * 1.1))} palavras:\n${z.text}`, MARK, `Devolva {"texto":"..."}`].join("\n\n"), sig);
  IA.fix = (p, x, probs, sig) => { const v = App.kindOf(x) === "video"; return IA.ask([BASE, CER.escrita, IA.brand(p), MARK, `TEXTO ATUAL:\n${JSON.stringify(v ? { blocos: App.blocosOf(x) } : { slides: App.slidesOf(x).map((s) => ({ titulo: s.titulo, corpo: s.corpo })) })}`, `Corrija só estes pontos e mantenha todo o resto igual, inclusive as marcações:\n${probs.map((b) => "- " + b.bad).join("\n")}`, `Devolva ${v ? '{"blocos":[{"t":"...","hook":true}]}' : '{"slides":[{"titulo":"...","corpo":"..."}]} com a mesma quantidade de slides'}`].join("\n\n"), sig); };
  IA.estrategia = (p, k, txt, sig) => { const c = CER.estrategia[k]; const grade = M.scheduleOf(p, App.S.ws).map((g) => `dia ${g.d} (${M.WEEKDAYS_SHORT[g.d]}): ${g.format}`).join(", "); return IA.ask([k === "pautas" ? why(p) : ["Você trabalha para o Ian Henrique. Português do Brasil. Responda somente com o JSON pedido.", CER.escrita, IA.brand(p), wins(p)].filter(Boolean).join("\n\n"), c.s, k === "pautas" ? `GRADE DA SEMANA: ${grade}` : "", txt ? `INFORMADO PELO IAN:\n${txt}` : "O Ian não informou mais nada. Trabalhe com o que existe e diga as premissas.", k === "pautas" ? "" : `Devolva {"titulo":"nome curto do documento","secoes":[{"t":"título da seção","p":"texto da seção, parágrafos separados por linha em branco"}]}`].filter(Boolean).join("\n\n"), sig, "complex"); };
  window.IA = IA;
})();
