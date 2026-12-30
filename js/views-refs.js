/* Estúdio: referência do dia com adaptação por cliente, trends da semana em coleções,
   formatos virais, áudios em alta e busca automática semanal com aprovação. */
(function () {
  const App = window.App;
  App.refs = null;
  // a demonstração publicada não pode se conectar a outros sites
  App.offline = () => !!(App.B && App.B.demo) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const S = { sweeping: false, tried: false, tab: {}, mode: {}, idea: {} };

  App.loadRefs = async (force) => {
    if (!App.refs || force) { try { App.refs = await App.B.listRefs(); } catch (e) { console.error(e); App.refs = App.refs || []; } }
    return App.refs;
  };
  const live = () => (App.refs || []).filter((r) => r.status !== "rascunho");
  const drafts = () => (App.refs || []).filter((r) => r.status === "rascunho");
  const weekOf = (r) => r.week || U.iso(M.monday(new Date(r.created_at)));
  App.refsFor = (p) => live().filter((r) => r.kind !== "audio" && (!(r.clients || []).length || r.clients.includes(p.id)));
  const active = () => App.projects.filter((p) => !p.archived);
  const eligible = (r) => active().filter((p) => !(r.clients || []).length || r.clients.includes(p.id));
  const short = (p) => App.firstName(p.client_name);

  // ---------- mídia ----------
  const igCode = (url) => { const m = String(url || "").match(/instagram\.com\/(?:[\w.]+\/)?(?:reel|reels|p|tv)\/([\w-]+)/i); return m ? m[1] : null; };
  const ttId = (url) => { const m = String(url || "").match(/tiktok\.com\/.*\/video\/(\d+)/i); return m ? m[1] : null; };
  const embedUrl = (url) => {
    const ig = igCode(url); if (ig) return `https://www.instagram.com/p/${ig}/embed`;
    const tt = ttId(url); if (tt) return `https://www.tiktok.com/embed/v2/${tt}`;
    return null;
  };
  const source = (url) => (/instagram\.com/i.test(url) ? "Instagram" : /tiktok\.com/i.test(url) ? "TikTok" : /youtu/i.test(url) ? "YouTube" : "site");
  const num = (n) => { if (n == null || n === "") return ""; n = +n; return n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(".", ",")} mi` : n >= 1e4 ? `${Math.round(n / 1e3)} mil` : n.toLocaleString("pt-BR"); };
  const origin = (r) => { const l = ((r.extra || {}).lang || "").toLowerCase(); return !l ? "" : l === "pt" ? "Brasil" : "Gringa"; };
  const TONES = { reels: ["#2b2f36", "#5b6470"], react: ["#3a2f45", "#7a5c8f"], carrossel: ["#33403a", "#6d8476"], caixinha: ["#46543d", "#7d8f6f"], pessoal: ["#4a3b2c", "#a8864e"], post: ["#3d3d3d", "#7a7a7a"], stories: ["#2c3a4a", "#5c7896"] };
  const ph = (r) => { const [a, b] = TONES[r.format] || TONES.post; return `<div class="vt-ph" style="background:linear-gradient(180deg,${a},${b})"><span>${U.esc(r.hook || r.title || M.fmtLabel(r.format))}</span>${(M.FORMATS[r.format] || {}).video ? `<i>${U.icon("play", 18)}</i>` : ""}</div>`; };
  const coverHtml = (r) => (r.cover ? `<img src="${U.esc(r.cover)}" alt="" loading="lazy">` : ph(r));
  const metrics = (r, cls = "") => {
    const m = [[r.views, "eye"], [r.likes, "heart"], [r.comments, "message"], [(r.extra || {}).shares, "send"]].filter(([v]) => v != null && v !== "" && +v > 0);
    return m.length ? `<div class="vt-metrics ${cls}">${m.map(([v, i]) => `<span>${U.icon(i, 13)} ${num(v)}</span>`).join("")}</div>` : "";
  };

  // cartão de vídeo (grade)
  function tile(r, { use = null } = {}) {
    const clients = use || [];
    return `
      <article class="vt">
        <a class="vt-cover" href="#/estudio/ref/${r.id}" aria-label="Abrir ${U.esc(r.title || "referência")}">
          ${coverHtml(r)}
          <span class="vt-fmt">${U.esc(M.fmtLabel(r.format))}</span>
          ${origin(r) ? `<span class="vt-origin">${origin(r)}</span>` : ""}
          ${r.day && r.day >= U.iso(M.monday(U.today())) ? `<span class="vt-day">${U.DIAS_CURTO[U.parseDate(r.day).getDay()]}</span>` : ""}
        </a>
        ${metrics(r)}
        ${r.handle ? `<div class="vt-handle">${U.esc(r.handle.startsWith("@") ? r.handle : "@" + r.handle)}</div>` : ""}
        <a class="vt-title" href="#/estudio/ref/${r.id}">${U.esc(r.title || "Sem título")}</a>
        ${clients.length ? `<div class="vt-use">${clients.map((p) => `<button class="use-btn" data-action="ref-use" data-id="${r.id}" data-pid="${p.id}"><span class="cdot" style="background:${App.clientColor(p)}"></span>Criar para ${U.esc(short(p))}</button>`).join("")}</div>` : ""}
      </article>`;
  }
  App.refTile = tile;

  // ---------- referência do dia ----------
  const dayIndex = (iso) => Math.floor(U.parseDate(iso).getTime() / 86400000);
  function refOfDay(iso) {
    const pinned = live().find((r) => r.day === iso && r.kind !== "audio");
    if (pinned) return pinned;
    const wk = U.iso(M.monday(U.parseDate(iso)));
    const pool = live().filter((r) => r.kind !== "audio" && !r.day);
    const week = pool.filter((r) => r.kind === "trend" && weekOf(r) === wk);
    const list = (week.length ? week : pool).slice().sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
    return list.length ? list[dayIndex(iso) % list.length] : null;
  }
  App.refOfDay = refOfDay;

  // ---------- busca automática semanal ----------
  const thisMonday = () => U.iso(M.monday(U.today()));
  const needsSweep = () => (App.ai.canSearch() || App.virais.ready()) && !S.sweeping && !S.tried && (!App.ws.last_sweep || App.ws.last_sweep.slice(0, 10) < thisMonday());
  App.studioSweep = async () => {
    if (S.sweeping) return;
    if (!App.ai.canSearch() && !App.virais.ready()) return U.toast("Ligue o Apify (grátis) em Configurações para buscar os virais sozinho.", "erro");
    S.sweeping = true; S.tried = true; rerender();
    let total = 0; const errs = [];
    if (App.virais.ready()) {
      try { total += await App.virais.run(); } catch (e) { errs.push("virais: " + e.message); }
    }
    if (App.ai.canSearch()) {
      try { total += await webSweep(App.virais.ready()); } catch (e) { errs.push("trends e áudios: " + e.message); }
    }
    App.ws = { ...App.ws, last_sweep: new Date().toISOString() };
    try { await App.B.saveWorkspace(App.ws); } catch (e) {}
    S.sweeping = false;
    if (errs.length) U.toast("A busca teve problema em " + errs.join(" · "), "erro");
    else U.toast(total ? `${total} novidades da semana esperando sua aprovação.` : "A busca não trouxe nada novo agora.");
    rerender();
  };
  async function webSweep(onlyAudios) {
    {
      const niches = (App.ws.niches || "").trim() || [...new Set(active().map((p) => p.profession).filter(Boolean))].join(", ") || "profissionais liberais da saúde";
      const today = U.fmtDateLong(U.todayIso());
      const system = [
        "Você é o pesquisador de tendências de um estrategista de Instagram que atende profissionais liberais no Brasil.",
        "Use a busca na web para achar o que está em alta AGORA no Instagram Reels e no TikTok no Brasil: formatos de vídeo, ganchos, trends de edição e áudios em alta.",
        "Só traga o que dá para adaptar com elegância para perfis profissionais destes nichos: " + niches + ".",
        "Nunca invente link, @, número de visualizações, curtidas ou comentários. Se a fonte não mostrar, deixe vazio ou null.",
        "Descreva gravação e edição de um jeito que dê para copiar o modelo sem assistir ao vídeo.",
        "Responda no fim com um único objeto JSON válido, sem texto depois."
      ].join("\n");
      const user = onlyAudios ? `Hoje é ${today}. Liste os áudios em alta nos Reels nesta semana, no Brasil e fora, que combinam com perfis profissionais destes nichos.

Devolva este JSON:
{"trends": [], "audios": [{"nome": "nome do áudio", "artista": "artista ou perfil", "url": "link, se encontrou", "como_usar": "que tipo de vídeo combina com ele", "fonte": "link da página onde você achou"}]}

Traga de 3 a 6 áudios.` : `Hoje é ${today}. Monte a coleção de trends desta semana.

Devolva este JSON:
{"trends": [{"titulo": "nome curto do modelo", "formato": "reels | react | carrossel | caixinha | pessoal | post | stories", "url": "link de um vídeo de exemplo, se encontrou", "handle": "@ do perfil do exemplo, se encontrou", "views": null, "likes": null, "comments": null, "gancho": "a frase ou o texto de tela que abre o vídeo", "gravacao": "como é gravado", "edicao": "como é editado", "por_que": "por que está funcionando e como adaptar para os nichos", "fonte": "link da página onde você achou"}],
 "audios": [{"nome": "nome do áudio", "artista": "artista ou perfil", "url": "link, se encontrou", "como_usar": "que tipo de vídeo combina com ele", "fonte": "link da página onde você achou"}]}

Traga de 5 a 8 trends e de 3 a 6 áudios.`;
      const text = await App.ai.call({ system, user, maxTokens: 8000, tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 8, user_location: { type: "approximate", country: "BR", timezone: "America/Bahia" } }] });
      const o = App.ai.json(text);
      const seen = new Set((App.refs || []).map((r) => (r.url || "").trim()).filter(Boolean));
      const wk = thisMonday();
      const items = [];
      (o.trends || []).slice(0, 8).forEach((t) => {
        const url = (t.url || "").trim();
        if (url && seen.has(url)) return;
        items.push({ kind: "trend", status: "rascunho", week: wk, url, format: M.FORMATS[t.formato] ? t.formato : "reels", title: (t.titulo || "").trim(), handle: (t.handle || "").trim(),
          views: +t.views || null, likes: +t.likes || null, comments: +t.comments || null, hook: (t.gancho || "").trim(), recording: t.gravacao || "", editing: t.edicao || "", why: t.por_que || "", source: (t.fonte || "").trim(), clients: [] });
      });
      (o.audios || []).slice(0, 6).forEach((a) => {
        const url = (a.url || "").trim();
        if (url && seen.has(url)) return;
        items.push({ kind: "audio", status: "rascunho", week: wk, url, format: "reels", title: (a.nome || "").trim(), handle: (a.artista || "").trim(), why: a.como_usar || "", source: (a.fonte || "").trim(), clients: [] });
      });
      for (const it of items) { const made = await App.B.createRef(it); App.refs = [made, ...App.refs]; }
      return items.length;
    }
  }
  const rerender = () => { if (App.route && App.route.name === "estudio") App.renderStudio(App.route.parts || []); };

  // ---------- virais reais do Instagram (Apify) ----------
  const splitList = (t) => String(t || "").split(/[\n,;]+/).map((x) => x.trim().replace(/^[#@]/, "")).filter(Boolean);
  App.virais = {
    ready: () => !App.offline() && !!(App.ws && (App.ws.apify_token || "").trim()),
    async apify(actor, input) {
      const url = `https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?token=${encodeURIComponent(App.ws.apify_token.trim())}&timeout=280&clean=true`;
      let res;
      try { res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }); }
      catch (e) { throw new Error("sem conexão com o Apify"); }
      if (!res.ok) {
        let msg = `erro ${res.status} no Apify`;
        try { const j = await res.json(); msg = (j.error && j.error.message) || msg; } catch (e) {}
        if (res.status === 401) msg = "token do Apify inválido, confira em Configurações";
        if (res.status === 402) msg = "os créditos do mês no Apify acabaram";
        throw new Error(msg);
      }
      const j = await res.json();
      return Array.isArray(j) ? j : [];
    },
    normalize(it, origin) {
      const views = +(it.videoPlayCount || it.igPlayCount || it.videoViewCount || it.playCount || 0);
      const isReel = it.productType === "clips" || it.type === "Video" || !!it.videoUrl || views > 0;
      if (!isReel || !it.url) return null;
      const tr = it.transcript || it.transcription || (it.transcripts && it.transcripts[0] && it.transcripts[0].text) || "";
      return {
        url: it.url, code: it.shortCode || igCode(it.url), owner: it.ownerUsername || "", caption: String(it.caption || "").slice(0, 900),
        views, likes: it.likesCount > 0 ? +it.likesCount : null, comments: it.commentsCount >= 0 ? +it.commentsCount : null, shares: it.sharesCount || it.reshareCount || null,
        cover: it.displayUrl || null, at: it.timestamp || null, duration: it.videoDuration || null,
        music: it.musicInfo ? [it.musicInfo.song_name, it.musicInfo.artist_name].filter(Boolean).join(" · ") : "",
        transcript: typeof tr === "string" ? tr.slice(0, 2500) : "", origin
      };
    },
    async run() {
      const ws = App.ws;
      const tags = splitList(ws.viral_tags), profiles = splitList(ws.viral_profiles);
      if (!tags.length && !profiles.length) throw new Error("coloque hashtags ou perfis de referência em Configurações");
      const jobs = [];
      if (tags.length) jobs.push(App.virais.apify("apify~instagram-hashtag-scraper", { hashtags: tags.slice(0, 12), resultsType: "reels", resultsLimit: 15 }).then((r) => r.map((x) => App.virais.normalize(x, "hashtag"))));
      if (profiles.length) jobs.push(App.virais.apify("apify~instagram-reel-scraper", { username: profiles.slice(0, 25), resultsLimit: 6, onlyPostsNewerThan: "10 days", skipPinnedPosts: true, includeTranscript: !!ws.viral_transcript }).then((r) => r.map((x) => App.virais.normalize(x, "perfil"))));
      const all = (await Promise.all(jobs)).flat().filter(Boolean);
      const since = Date.now() - 14 * 86400000, min = +ws.viral_min || 50000;
      const seen = new Set((App.refs || []).map((r) => igCode(r.url) || r.url));
      const pool = []; const codes = new Set();
      all.forEach((v) => {
        const key = v.code || v.url;
        if (seen.has(key) || codes.has(key)) return;
        if (v.at && new Date(v.at).getTime() < since) return;
        if (v.views < min) return;
        codes.add(key); pool.push(v);
      });
      pool.sort((a, b) => b.views - a.views);
      const top = pool.slice(0, 12);
      if (!top.length) return 0;
      // a IA lê legenda e transcrição e descreve o modelo de cada vídeo
      let info = [];
      if (App.ai.ready()) {
        try {
          const niches = (ws.niches || "").trim() || [...new Set(active().map((p) => p.profession).filter(Boolean))].join(", ");
          const user = `Estes Reels estão viralizando agora. Para cada um, descreva o modelo para o estrategista adaptar a perfis destes nichos: ${niches}.
Clientes: ${active().map((p) => `${p.client_name} (${p.profession || "sem profissão"})`).join("; ")}.

${top.map((v, i) => `#${i} @${v.owner} · ${v.views} plays · ${v.duration ? Math.round(v.duration) + "s" : ""}${v.music ? " · áudio: " + v.music : ""}
Legenda: ${v.caption.replace(/\s+/g, " ").slice(0, 400)}${v.transcript ? "\nFala: " + v.transcript.replace(/\s+/g, " ").slice(0, 700) : ""}`).join("\n\n")}

Devolva {"itens": [{"i": 0, "titulo": "nome curto do modelo em português", "formato": "reels | react | carrossel | caixinha | pessoal | post | stories", "gancho": "a frase de abertura (traduza se estiver em outra língua)", "gravacao": "como parece ter sido gravado", "edicao": "como parece ter sido editado", "por_que": "por que prende e como adaptar", "idioma": "pt | en | es | outro", "nota": 0 a 10 de quanto serve para os clientes, "clientes": ["nomes dos clientes para quem serve"]}]}
Se não der para saber como foi gravado ou editado, diga o que dá para inferir da legenda e da fala, sem inventar.`;
          info = (App.ai.json(await App.ai.call({ system: App.ai.system(), user, maxTokens: 6000 })).itens) || [];
        } catch (e) { console.error(e); U.toast("A IA não conseguiu descrever os virais: " + e.message, "erro"); }
      }
      const wk = thisMonday();
      let n = 0;
      for (const [i, v] of top.entries()) {
        const d = info.find((x) => +x.i === i) || {};
        const forClients = active().filter((p) => (d.clientes || []).some((c) => String(c).toLowerCase().includes(short(p).toLowerCase())));
        const made = await App.B.createRef({
          kind: "trend", status: "rascunho", week: wk, url: v.url, format: M.FORMATS[d.formato] ? d.formato : "reels",
          title: (d.titulo || v.caption.split("\n")[0] || `Reels de @${v.owner}`).slice(0, 90), handle: v.owner ? "@" + v.owner : "",
          views: v.views || null, likes: v.likes, comments: v.comments, cover: v.cover,
          hook: d.gancho || "", recording: d.gravacao || "", editing: d.edicao || "", why: d.por_que || "",
          source: v.origin === "perfil" ? "Perfil de referência" : "Hashtag", clients: forClients.length && forClients.length < active().length ? forClients.map((p) => p.id) : [],
          extra: { lang: d.idioma || "", score: d.nota != null ? +d.nota : null, shares: v.shares, duration: v.duration, music: v.music, transcript: v.transcript, caption: v.caption, posted_at: v.at }
        });
        App.refs = [made, ...App.refs]; n++;
      }
      return n;
    }
  };

  // um viral por dia: distribui as trends aprovadas da semana pelos dias sem referência fixada
  App.distributeWeek = async () => {
    const mon = M.monday(U.today());
    const days = Array.from({ length: 7 }, (_, i) => U.iso(U.addDays(mon, i)));
    const taken = new Set(live().filter((r) => r.day && days.includes(r.day)).map((r) => r.day));
    const free = days.filter((d) => !taken.has(d));
    const pool = live().filter((r) => r.kind === "trend" && !r.day && weekOf(r) === U.iso(mon))
      .sort((a, b) => (((b.extra || {}).score || 0) - ((a.extra || {}).score || 0)) || ((b.views || 0) - (a.views || 0)));
    for (let i = 0; i < Math.min(free.length, pool.length); i++) {
      const saved = await App.B.updateRef(pool[i].id, { day: free[i] });
      const k = App.refs.findIndex((x) => x.id === saved.id); if (k >= 0) App.refs[k] = saved;
    }
  };

  // ---------- adaptação por cliente ----------
  const snapshot = (r) => ({ id: r.id, url: r.url, title: r.title, format: r.format, hook: r.hook, recording: r.recording, editing: r.editing, why: r.why, transcript: ((r.extra || {}).transcript || "").slice(0, 1500) || undefined });
  App.refSnapshot = snapshot;
  const FIELDS = (fmt) => ({
    reels: [["titulo", "Título"], ["gancho", "Gancho adaptado"], ["roteiro", "Roteiro"], ["legenda", "Legenda adaptada"], ["gravacao", "Como gravar"], ["edicao", "Como editar"]],
    react: [["titulo", "Título"], ["gancho", "Gancho adaptado"], ["roteiro", "Roteiro da reação"], ["legenda", "Legenda adaptada"], ["gravacao", "Como gravar"], ["edicao", "Como editar"]],
    carrossel: [["titulo", "Título"], ["slides", "Texto dos slides"], ["legenda", "Legenda adaptada"], ["design", "Direção de arte"]],
    caixinha: [["titulo", "Título"], ["perguntas", "Perguntas e respostas"], ["legenda", "Legenda adaptada"], ["design", "Direção de arte"]],
    pessoal: [["titulo", "Título"], ["foto", "Foto ou momento"], ["texto_imagem", "Texto na imagem"], ["legenda", "Legenda adaptada"]],
    post: [["titulo", "Título"], ["arte_titulo", "Título da arte"], ["arte_texto", "Texto da arte"], ["legenda", "Legenda adaptada"], ["design", "Direção de arte"]],
    stories: [["titulo", "Título"], ["telas", "Sequência de telas"], ["cta", "Chamada final"]]
  }[fmt] || [["titulo", "Título"], ["legenda", "Legenda adaptada"]]);
  // listas viram texto para ler, copiar e editar, e voltam a ser lista ao salvar
  const toText = (k, v) => {
    if (!Array.isArray(v)) return v == null ? "" : String(v);
    if (k === "slides") return v.map((t, i) => `${i === 0 ? "Capa" : `Slide ${i + 1}`}: ${typeof t === "string" ? t : t.texto || ""}`).join("\n\n");
    if (k === "perguntas") return v.map((q) => `Pergunta: ${q.pergunta || ""}\nResposta: ${q.resposta || ""}`).join("\n\n");
    if (k === "telas") return v.map((t, i) => `Tela ${i + 1} (${t.tipo || "Tela"}): ${t.texto || ""}`).join("\n\n");
    return v.join("\n");
  };
  const fromText = (k, text) => {
    const blocks = String(text || "").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    if (k === "slides") return blocks.map((b) => b.replace(/^(capa|slide\s*\d+)\s*:\s*/i, ""));
    if (k === "perguntas") return blocks.map((b) => { const m = b.match(/pergunta\s*:\s*([\s\S]*?)\n\s*resposta\s*:\s*([\s\S]*)/i); return m ? { pergunta: m[1].trim(), resposta: m[2].trim() } : { pergunta: b, resposta: "" }; });
    if (k === "telas") return blocks.map((b) => { const m = b.match(/^tela\s*\d+\s*\(([^)]*)\)\s*:\s*([\s\S]*)/i); return m ? { tipo: m[1].trim(), texto: m[2].trim() } : { tipo: "Vídeo falando", texto: b }; });
    return text;
  };

  const modeKey = (r, p) => r.id + "|" + p.id;
  function modeBar(r, p, a) {
    const m = S.mode[modeKey(r, p)] || (a && a.idea ? "ideia" : "pos");
    return `
      <div class="ad-mode">
        <div class="seg seg-sm">
          <button class="${m === "pos" ? "on" : ""}" data-action="ad-mode" data-m="pos" data-id="${r.id}" data-pid="${p.id}">Pelo posicionamento</button>
          <button class="${m === "ideia" ? "on" : ""}" data-action="ad-mode" data-m="ideia" data-id="${r.id}" data-pid="${p.id}">Com a minha ideia</button>
        </div>
        ${m === "ideia" ? `<textarea class="ad-idea" id="ad-idea" rows="3" placeholder="Escreva a ideia que você quer fazer. A IA usa a estrutura deste viral a serviço dela.">${U.esc((a && a.idea) || S.idea[modeKey(r, p)] || "")}</textarea>` : ""}
      </div>`;
  }
  function genButton(r, p, a) {
    const ai = App.ai.ready();
    const m = S.mode[modeKey(r, p)] || (a && a.idea ? "ideia" : "pos");
    if (!ai) return `<button class="btn ${a ? "" : "btn-primary"}" data-action="ad-copy" data-id="${r.id}" data-pid="${p.id}">${U.icon("copy", 15)} Copiar pedido para a IA</button>`;
    const label = m === "ideia" ? (a ? "Refazer com a minha ideia" : "Adaptar com a minha ideia") : (a ? "Gerar novamente com essa referência" : `Adaptar para ${U.esc(short(p))}`);
    return `<button class="btn ${a ? "" : "btn-primary"}" data-action="ad-gen" data-id="${r.id}" data-pid="${p.id}">${U.icon(a ? "refresh" : "sparkle", 15)} ${label}</button>`;
  }
  function adaptPanel(r, p) {
    const a = (r.adapt || {})[p.id];
    const ai = App.ai.ready();
    if (!a) return `
      <div class="ad-empty">
        <b>Ainda sem adaptação para ${U.esc(short(p))}</b>
        <span>${ai ? `A IA escreve título, gancho, roteiro, legenda e o passo a passo de gravação e edição, com a estratégia e as regras de ${U.esc(short(p))}.` : "Conecte a IA em Configurações para adaptar com um toque, ou copie o pedido e cole no Claude."}</span>
        ${modeBar(r, p, null)}
        <div class="ad-actions">
          ${genButton(r, p, null)}
          <button class="btn" data-action="ad-send" data-id="${r.id}" data-pid="${p.id}">Mandar só o modelo para a semana</button>
        </div>
      </div>`;
    const sent = a.post_id && (App.allPosts || []).find((x) => x.id === a.post_id);
    return `
      <div class="ad">
        <div class="ad-label">Sua adaptação <span>${U.relTime(a.at)}${a.idea ? " · com a sua ideia" : ""}${a.demo ? " · exemplo da demonstração" : ""}</span></div>
        ${FIELDS(r.format).map(([k, l], i) => `
          <div class="ad-block ${i === 0 ? "ad-title" : ""}">
            ${i === 0 ? "" : `<div class="ad-h">${l}</div>`}
            <div class="ad-tools"><button class="icon-btn" data-action="ad-copyf" data-id="${r.id}" data-pid="${p.id}" data-k="${k}" aria-label="Copiar ${l}">${U.icon("copy", 14)}</button><button class="icon-btn" data-action="ad-edit" data-id="${r.id}" data-pid="${p.id}" data-k="${k}" aria-label="Editar ${l}">${U.icon("edit", 14)}</button></div>
            <div class="ad-text">${toText(k, a[k]) ? U.nl2br(toText(k, a[k])) : `<span class="faint">Vazio</span>`}</div>
          </div>`).join("")}
        ${modeBar(r, p, a)}
        <div class="ad-actions">
          ${genButton(r, p, a)}
          ${sent
            ? `<a class="btn" href="#/p/${p.id}/calendario/${sent.id}">${U.icon("check", 14)} Na semana: ${U.esc(M.fmtLabel(sent.format))} de ${U.fmtDate(sent.date)}</a>`
            : `<button class="btn btn-primary" data-action="ad-send" data-id="${r.id}" data-pid="${p.id}">${U.icon("send", 14)} Mandar para a semana de ${U.esc(short(p))}</button>`}
        </div>
      </div>`;
  }

  function refPage(r, { dayIso = null } = {}) {
    const clients = eligible(r);
    let pid = S.tab[r.id] || (clients[0] && clients[0].id);
    if (!clients.some((p) => p.id === pid) && clients[0]) pid = clients[0].id;
    const p = clients.find((x) => x.id === pid);
    const emb = embedUrl(r.url);
    return `
      <div class="rp">
        <div class="rp-media">
          <div class="rp-player">${emb && !r.cover ? `<iframe src="${U.esc(emb)}" loading="lazy" allowfullscreen title="Vídeo de referência"></iframe>` : coverHtml(r)}</div>
          ${metrics(r, "big")}
          ${r.url ? `<a class="rp-link" href="${U.esc(U.safeUrl(r.url))}" target="_blank" rel="noopener">Ver vídeo no ${source(r.url)} ${U.icon("link", 13)}</a>` : ""}
          ${r.cover && emb ? `<button class="link-btn small" data-action="rp-embed">Tocar aqui</button>` : ""}
        </div>
        <div class="rp-side">
          <div class="rp-head">
            <div class="rp-chips"><span class="pill">${U.esc(M.fmtLabel(r.format))}</span><span class="pill">${r.kind === "trend" ? `Viral · ${U.fmtDate(weekOf(r))}` : "Modelo do banco"}</span>${origin(r) ? `<span class="pill">${origin(r)}</span>` : ""}${r.handle ? `<span class="pill">${U.esc(r.handle.startsWith("@") ? r.handle : "@" + r.handle)}</span>` : ""}${(r.extra || {}).duration ? `<span class="pill">${Math.round(r.extra.duration)}s</span>` : ""}${(r.extra || {}).music ? `<span class="pill">${U.icon("music", 11)} ${U.esc(r.extra.music)}</span>` : ""}</div>
            <h2>${U.esc(r.title || "Sem título")}</h2>
            ${r.hook ? `<p class="rp-hook">“${U.esc(r.hook)}”</p>` : ""}
          </div>
          ${clients.length ? `
            <div class="rp-tabs" role="tablist">${clients.map((c) => `<button class="${c.id === pid ? "on" : ""}" data-action="rp-tab" data-id="${r.id}" data-pid="${c.id}"><span class="cdot" style="background:${App.clientColor(c)}"></span>${U.esc(c.client_name)}</button>`).join("")}</div>
            <div class="rp-adapt">${p ? adaptPanel(r, p) : ""}</div>` : `<div class="ad-empty"><b>Nenhum cliente ativo</b></div>`}
          <details class="rp-about" ${r.recording || r.editing || r.why ? "" : ""}>
            <summary>Sobre a referência</summary>
            ${[["Como foi gravado", r.recording], ["Como foi editado", r.editing], ["Por que funciona", r.why], ["Legenda original", (r.extra || {}).caption], ["Fala do vídeo", (r.extra || {}).transcript]].filter(([, v]) => v).map(([l, v]) => `<div class="rp-note"><h5>${l}</h5><p>${U.nl2br(v)}</p></div>`).join("") || `<p class="muted small">Sem notas ainda.</p>`}
            ${r.source ? `<a class="link-row" href="${U.esc(U.safeUrl(r.source))}" target="_blank" rel="noopener">${U.icon("link", 14)} Fonte</a>` : ""}
            <div class="rp-about-f">
              <button class="btn btn-sm" data-action="ref-open" data-id="${r.id}">${U.icon("edit", 13)} Editar referência</button>
              ${dayIso ? `<button class="btn btn-sm btn-ghost" data-action="day-pick" data-day="${dayIso}">Trocar a referência deste dia</button>` : ""}
            </div>
          </details>
        </div>
      </div>`;
  }

  // ---------- páginas ----------
  const sectionHead = (title, href, extra = "") => `<div class="sec-h"><h2>${title}</h2>${extra}${href ? `<a class="link-btn small" href="${href}">Ver todos</a>` : ""}</div>`;

  function collectionTile(wk, list) {
    const thumbs = list.slice(0, 4);
    const end = U.addDays(U.parseDate(wk), 6);
    return `
      <a class="coll" href="#/estudio/trends/${wk}">
        <div class="coll-grid">${thumbs.map((r) => `<span>${coverHtml(r)}</span>`).join("")}${Array.from({ length: Math.max(0, 4 - thumbs.length) }).map(() => `<span class="coll-empty"></span>`).join("")}</div>
        <div class="coll-b"><b>${wk === thisMonday() ? "Virais desta semana" : `Semana de ${U.fmtDate(wk)}`}</b><span>${list.length} referência${list.length === 1 ? "" : "s"} · ${U.parseDate(wk).getDate()} a ${end.getDate()} ${U.MES_CURTO[end.getMonth()]}</span></div>
      </a>`;
  }
  const byWeek = () => { const m = {}; live().filter((r) => r.kind === "trend").forEach((r) => (m[weekOf(r)] = m[weekOf(r)] || []).push(r)); return m; };

  function audioRow(a, { approve = false } = {}) {
    return `
      <div class="au">
        <span class="au-ic">${U.icon("music", 16)}</span>
        <div class="au-b"><b>${U.esc(a.title || "Áudio sem nome")}</b><span>${U.esc([a.handle, a.why].filter(Boolean).join(" · "))}</span></div>
        <div class="au-r">
          ${a.url ? `<a class="btn btn-sm" href="${U.esc(U.safeUrl(a.url))}" target="_blank" rel="noopener">${U.icon("play", 12)} Ouvir</a>` : ""}
          ${approve ? `<button class="btn btn-sm btn-primary" data-action="dr-ok" data-id="${a.id}">Aprovar</button><button class="icon-btn" data-action="dr-no" data-id="${a.id}" aria-label="Descartar">${U.icon("x", 15)}</button>` : `<button class="icon-btn" data-action="ref-open" data-id="${a.id}" aria-label="Editar">${U.icon("edit", 14)}</button>`}
        </div>
      </div>`;
  }

  function weekStrip(selIso) {
    const mon = M.monday(U.parseDate(selIso));
    return `<div class="dstrip">${Array.from({ length: 7 }, (_, i) => {
      const iso = U.iso(U.addDays(mon, i)), r = refOfDay(iso), d = U.parseDate(iso);
      return `<a class="dchip ${iso === selIso ? "on" : ""} ${iso === U.todayIso() ? "today" : ""}" href="#/estudio/dia/${iso}">
        <span class="dchip-c">${r ? coverHtml(r) : ""}</span>
        <b>${U.DIAS_CURTO[d.getDay()]}</b><small>${d.getDate()}</small>
      </a>`;
    }).join("")}</div>`;
  }

  function hub() {
    const today = U.todayIso();
    const r = refOfDay(today);
    const weeks = byWeek();
    const wkKeys = Object.keys(weeks).sort().reverse().slice(0, 3);
    const audios = live().filter((x) => x.kind === "audio" && weekOf(x) >= U.iso(U.addDays(M.monday(U.today()), -14))).slice(0, 5);
    const counts = Object.fromEntries(Object.keys(M.FORMATS).map((f) => [f, live().filter((x) => x.kind !== "audio" && x.format === f).length]));
    const nd = drafts().length;
    const last = App.ws.last_sweep;
    return {
      title: "Estúdio",
      sub: "Os vídeos que mais viralizaram na semana, um por dia, adaptados para cada cliente.",
      actions: `<button class="btn" data-action="sweep" ${S.sweeping ? "disabled" : ""}>${U.icon("refresh", 14)} ${S.sweeping ? "Buscando..." : "Buscar agora"}</button><button class="btn btn-primary" data-action="ref-new" data-kind="trend">${U.icon("plus", 14)} Adicionar</button>`,
      html: `
        ${S.sweeping ? `<div class="callout callout-sweep"><span class="spinner sm"></span><div><b>Buscando os virais da semana</b><span>${App.virais.ready() ? "Puxando os Reels que mais viralizaram nas suas hashtags e perfis de referência, no Brasil e fora. Leva de 1 a 4 minutos." : "A IA está pesquisando formatos e áudios em alta para os nichos dos seus clientes."}</span></div></div>` : ""}
        ${nd ? `<a class="callout callout-orange callout-link" href="#/estudio/aprovar">${U.icon("inbox", 16)}<div><b>${nd} novidade${nd > 1 ? "s" : ""} para aprovar</b><span>A busca da semana trouxe virais e áudios. O que você aprovar vira a referência de cada dia.</span></div>${U.icon("next", 16)}</a>` : ""}
        ${App.B.demo ? `<div class="callout">${U.icon("eye", 16)}<div><b>Demonstração</b><span>Os vídeos e os números do Estúdio aqui são exemplos. No portal instalado, entram os Reels que mais viralizaram na semana, puxados do Instagram com plays, curtidas e comentários reais.</span></div></div>` : ""}
        ${!App.virais.ready() && !App.B.demo ? `<div class="callout">${U.icon("flame", 16)}<div><b>Ligue os virais do Instagram</b><span>Com o Apify em Configurações, toda segunda o Estúdio puxa os Reels que mais viralizaram na semana, com plays, curtidas e comentários, e distribui um por dia.</span></div><a class="btn btn-sm" href="#/config">Configurar</a></div>` : ""}

        <a class="cria" href="estudio/"><div><b>Criar posts e vídeos</b><span>Carrosséis, caixinhas, salmos e Reels na identidade de cada cliente, prontos para editar.</span></div><i>Abrir a Criação ${U.icon("next", 14)}</i></a>
        ${weekStrip(today)}
        <a class="hero" href="#/estudio/dia/${today}">
          <div class="hero-media">${r ? coverHtml(r) : `<div class="vt-ph"><span>Sem referência</span></div>`}</div>
          <div class="hero-b">
            <span class="hero-k">${U.icon("bolt", 14)} Referência do dia · ${U.fmtDateLong(today)}</span>
            <h2>${r ? U.esc(r.title || "Sem título") : "Adicione referências para começar"}</h2>
            ${r && r.hook ? `<p>“${U.esc(r.hook)}”</p>` : ""}
            ${r ? metrics(r) : ""}
            <span class="hero-cta"><span class="cta-l">${active().length > 2 ? `Adaptar para os ${active().length} clientes` : `Adaptar para ${active().map((p) => U.esc(short(p))).join(" e ") || "seus clientes"}`}</span><span class="cta-s">Adaptar</span> ${U.icon("next", 14)}</span>
          </div>
        </a>

        <section class="st-sec">
          ${sectionHead(`${U.icon("flame", 16)} Virais da semana`, `#/estudio/trends/${thisMonday()}`, last ? `<span class="muted small sec-note">Última busca ${U.relTime(last)}</span>` : "")}
          ${(weeks[thisMonday()] || []).length ? `<div class="vt-row">${weeks[thisMonday()].slice().sort((a, b) => (a.day || "9").localeCompare(b.day || "9") || (b.views || 0) - (a.views || 0)).map((r) => tile(r)).join("")}</div>` : `<button class="ref-empty" data-action="ref-new" data-kind="trend">${U.icon("plus", 14)} Cole o link de um vídeo em alta</button>`}
          ${wkKeys.filter((k) => k !== thisMonday()).length ? `<div class="st-sub">Semanas anteriores: ${wkKeys.filter((k) => k !== thisMonday()).map((k) => `<a href="#/estudio/trends/${k}">${U.fmtDate(k)} (${weeks[k].length})</a>`).join(" · ")} · <a href="#/estudio/trends">todas</a></div>` : ""}
        </section>

        <section class="st-sec">
          ${sectionHead(`${U.icon("layers", 16)} Formatos virais`, null)}
          <div class="fmt-row">${Object.keys(M.FORMATS).map((f) => `
            <a class="fmt" href="#/estudio/formatos/${f}">
              <span class="fmt-ic" style="background:linear-gradient(160deg,${(TONES[f] || TONES.post)[0]},${(TONES[f] || TONES.post)[1]})">${U.icon((M.FORMATS[f] || {}).video ? "play" : "image", 16)}</span>
              <b>${M.fmtLabel(f)}</b><span>${counts[f]} modelo${counts[f] === 1 ? "" : "s"}</span>
            </a>`).join("")}</div>
        </section>

        <section class="st-sec">
          ${sectionHead(`${U.icon("music", 16)} Áudios em alta`, "#/estudio/audios")}
          ${audios.length ? `<div class="panel au-list">${audios.map((a) => audioRow(a)).join("")}</div>` : `<button class="ref-empty" data-action="ref-new" data-kind="audio">${U.icon("plus", 14)} Guardar um áudio em alta</button>`}
        </section>`
    };
  }

  function dayPage(iso) {
    const d = U.parseDate(iso);
    const prev = U.iso(U.addDays(d, -1)), next = U.iso(U.addDays(d, 1));
    const r = refOfDay(iso);
    return {
      title: "Referência do dia",
      sub: "Uma referência por dia, já adaptada para cada cliente.",
      crumb: "Referência do dia",
      html: `
        ${weekStrip(iso)}
        <div class="daynav">
          <a class="icon-btn" href="#/estudio/dia/${prev}" aria-label="Dia anterior">${U.icon("back", 16)}</a>
          <label class="daynav-t">${U.icon("calendar", 15)} <b>${d.getDate()} de ${U.MESES[d.getMonth()]} de ${d.getFullYear()}</b><input type="date" value="${iso}" data-action-change="day-go" aria-label="Escolher dia"></label>
          <a class="icon-btn" href="#/estudio/dia/${next}" aria-label="Próximo dia">${U.icon("next", 16)}</a>
          ${iso !== U.todayIso() ? `<a class="link-btn small" href="#/estudio/dia/${U.todayIso()}">Hoje</a>` : ""}
        </div>
        ${r ? refPage(r, { dayIso: iso }) : `<div class="empty-state">${U.icon("bolt", 22)}<b>Nenhuma referência ainda</b><span>Guarde trends ou modelos e o Estúdio escolhe uma por dia.</span><button class="btn btn-primary" data-action="ref-new" data-kind="trend">${U.icon("plus", 14)} Adicionar referência</button></div>`}`
    };
  }

  function trendsPage(wk) {
    const weeks = byWeek();
    if (wk) {
      const list = weeks[wk] || [];
      const end = U.addDays(U.parseDate(wk), 6);
      return {
        title: wk === thisMonday() ? "Virais desta semana" : `Virais da semana de ${U.fmtDate(wk)}`,
        sub: `${list.length} referência${list.length === 1 ? "" : "s"} · ${U.parseDate(wk).getDate()} a ${end.getDate()} de ${U.MESES[end.getMonth()]}`,
        crumb: U.fmtDate(wk), crumbs: [{ label: "Virais da semana", href: "#/estudio/trends" }],
        actions: `<button class="btn btn-primary" data-action="ref-new" data-kind="trend">${U.icon("plus", 14)} Adicionar trend</button>`,
        html: list.length ? `<div class="vt-grid">${list.map((r) => tile(r, { use: eligible(r) })).join("")}</div>` : `<div class="empty-state"><b>Coleção vazia</b></div>`
      };
    }
    const keys = Object.keys(weeks).sort().reverse();
    return {
      title: "Virais da semana", sub: "Uma coleção por semana. Toda segunda a busca automática começa uma nova.", crumb: "Virais da semana",
      actions: `<button class="btn btn-primary" data-action="ref-new" data-kind="trend">${U.icon("plus", 14)} Adicionar trend</button>`,
      html: keys.length ? `<div class="coll-grid-page">${keys.map((k) => collectionTile(k, weeks[k])).join("")}</div>` : `<div class="empty-state"><b>Nenhuma trend ainda</b><span>Cole o link de um vídeo em alta ou rode a busca automática.</span></div>`
    };
  }

  function formatsPage(f) {
    if (!f || !M.FORMATS[f]) {
      return { title: "Formatos virais", crumb: "Formatos virais", html: `<div class="fmt-row big">${Object.keys(M.FORMATS).map((k) => `<a class="fmt" href="#/estudio/formatos/${k}"><span class="fmt-ic" style="background:linear-gradient(160deg,${TONES[k][0]},${TONES[k][1]})">${U.icon(M.FORMATS[k].video ? "play" : "image", 16)}</span><b>${M.fmtLabel(k)}</b><span>${live().filter((x) => x.kind !== "audio" && x.format === k).length} modelos</span></a>`).join("")}</div>` };
    }
    const models = live().filter((x) => x.kind === "modelo" && x.format === f);
    const trends = live().filter((x) => x.kind === "trend" && x.format === f);
    return {
      title: M.fmtLabel(f), sub: "Modelos fixos e trends deste formato. Um toque cria o conteúdo no modelo.", crumb: M.fmtLabel(f), crumbs: [{ label: "Formatos virais", href: "#/estudio/formatos" }],
      actions: `<button class="btn btn-primary" data-action="ref-new" data-kind="modelo" data-format="${f}">${U.icon("plus", 14)} Novo modelo</button>`,
      html: `
        <section class="st-sec">${sectionHead("Modelos do banco", null)}
          ${models.length ? `<div class="vt-grid">${models.map((r) => tile(r, { use: eligible(r) })).join("")}</div>` : `<button class="ref-empty" data-action="ref-new" data-kind="modelo" data-format="${f}">${U.icon("plus", 14)} Guardar o primeiro modelo de ${M.fmtLabel(f)}</button>`}
        </section>
        ${trends.length ? `<section class="st-sec">${sectionHead("Virais deste formato", null)}<div class="vt-grid">${trends.map((r) => tile(r, { use: eligible(r) })).join("")}</div></section>` : ""}`
    };
  }

  function audiosPage() {
    const list = live().filter((x) => x.kind === "audio");
    return {
      title: "Áudios em alta", sub: "Áudios para usar nos Reels da semana.", crumb: "Áudios em alta",
      actions: `<button class="btn btn-primary" data-action="ref-new" data-kind="audio">${U.icon("plus", 14)} Novo áudio</button>`,
      html: list.length ? `<div class="panel au-list">${list.map((a) => audioRow(a)).join("")}</div>` : `<div class="empty-state">${U.icon("music", 22)}<b>Nenhum áudio guardado</b><span>A busca automática traz os áudios da semana, ou você guarda os que encontrar.</span></div>`
    };
  }

  function approvePage() {
    const list = drafts();
    const tr = list.filter((x) => x.kind !== "audio"), au = list.filter((x) => x.kind === "audio");
    return {
      title: "Para aprovar", sub: "O que a busca automática trouxe. Só entra no Estúdio o que você aprovar.", crumb: "Para aprovar",
      actions: list.length ? `<button class="btn" data-action="dr-none">Descartar tudo</button><button class="btn btn-primary" data-action="dr-all">Aprovar tudo</button>` : "",
      html: !list.length ? `<div class="empty-state">${U.icon("inbox", 22)}<b>Nada para aprovar</b><span>Toda segunda a busca traz novidades.</span><a class="btn" href="#/estudio">Voltar ao Estúdio</a></div>` : `
        ${tr.length ? `<section class="st-sec">${sectionHead(`Virais (${tr.length})`, null)}
          <div class="dr-list">${tr.map((r) => `
            <article class="dr">
              <a class="dr-c" href="#/estudio/ref/${r.id}">${coverHtml(r)}</a>
              <div class="dr-b">
                <div class="rp-chips"><span class="pill">${U.esc(M.fmtLabel(r.format))}</span>${r.handle ? `<span class="pill">${U.esc(r.handle)}</span>` : ""}</div>
                <b>${U.esc(r.title || "Sem título")}</b>
                ${r.hook ? `<p class="rp-hook">“${U.esc(r.hook)}”</p>` : ""}
                ${r.why ? `<p class="muted small">${U.esc(r.why)}</p>` : ""}
                <div class="dr-links">${r.url ? `<a href="${U.esc(U.safeUrl(r.url))}" target="_blank" rel="noopener">${U.icon("play", 12)} Exemplo</a>` : ""}${r.source ? `<a href="${U.esc(U.safeUrl(r.source))}" target="_blank" rel="noopener">${U.icon("link", 12)} Fonte</a>` : ""}</div>
              </div>
              <div class="dr-a">
                <button class="btn btn-sm btn-primary" data-action="dr-ok" data-id="${r.id}">Aprovar</button>
                <button class="btn btn-sm" data-action="ref-open" data-id="${r.id}">Editar</button>
                <button class="btn btn-sm btn-ghost" data-action="dr-no" data-id="${r.id}">Descartar</button>
              </div>
            </article>`).join("")}</div></section>` : ""}
        ${au.length ? `<section class="st-sec">${sectionHead(`Áudios (${au.length})`, null)}<div class="panel au-list">${au.map((a) => audioRow(a, { approve: true })).join("")}</div></section>` : ""}`
    };
  }

  App.renderStudio = async (parts = []) => {
    App.route = { name: "estudio", parts };
    if (!App.refs) { App.shell(`<div class="loading"><span class="spinner"></span></div>`, { title: "Estúdio", crumbs: [{ label: "Estúdio" }] }); await App.loadRefs(); if (App.route.name !== "estudio" || App.route.parts !== parts) return; }
    if (!App.allPosts) { try { App.allPosts = await App.B.listAllPosts(); } catch (e) {} }
    const [a, b] = parts;
    let out;
    if (!a) out = hub();
    else if (a === "dia") out = dayPage(b && /^\d{4}-\d{2}-\d{2}$/.test(b) ? b : U.todayIso());
    else if (a === "ref") {
      const r = (App.refs || []).find((x) => x.id === b);
      out = r ? { title: r.kind === "audio" ? "Áudio" : "Referência", crumb: r.title || "Referência", crumbs: r.status === "rascunho" ? [{ label: "Para aprovar", href: "#/estudio/aprovar" }] : r.kind === "trend" ? [{ label: "Virais da semana", href: "#/estudio/trends" }, { label: U.fmtDate(weekOf(r)), href: `#/estudio/trends/${weekOf(r)}` }] : [{ label: "Formatos virais", href: "#/estudio/formatos" }, { label: M.fmtLabel(r.format), href: `#/estudio/formatos/${r.format}` }],
        actions: r.status === "rascunho" ? `<button class="btn" data-action="dr-no" data-id="${r.id}">Descartar</button><button class="btn btn-primary" data-action="dr-ok" data-id="${r.id}">Aprovar</button>` : "",
        html: refPage(r) } : { title: "Referência não encontrada", html: `<div class="empty-state"><b>Essa referência foi excluída.</b><a class="btn" href="#/estudio">Voltar ao Estúdio</a></div>` };
    }
    else if (a === "trends") out = trendsPage(b);
    else if (a === "formatos") out = formatsPage(b);
    else if (a === "audios") out = audiosPage();
    else if (a === "aprovar") out = approvePage();
    else out = hub();
    const crumbs = [{ label: "Estúdio", href: "#/estudio" }, ...(out.crumbs || [])];
    if (a && out.crumb) crumbs.push({ label: out.crumb });
    App.shell(out.html, { title: out.title, sub: out.sub || "", actions: out.actions || "", crumbs: a ? crumbs : [{ label: "Estúdio" }] });
    const view = document.getElementById("view");
    const dateIn = view && view.querySelector("[data-action-change=day-go]");
    if (dateIn) dateIn.addEventListener("change", () => dateIn.value && App.go(`#/estudio/dia/${dateIn.value}`));
    if (!a && needsSweep()) App.studioSweep();
  };

  // ---------- dentro do cliente (aba Referências) ----------
  App.views.referencias = {
    render() {
      const p = App.p;
      if (!App.refs) { App.loadRefs().then(() => App.route.section === "referencias" && App.render()); return { html: `<div class="loading"><span class="spinner"></span></div>` }; }
      const mine = App.refsFor(p);
      const trends = mine.filter((r) => r.kind === "trend" && weekOf(r) === thisMonday());
      const models = mine.filter((r) => r.kind === "modelo");
      const agenda = [...new Set(M.scheduleOf(p, App.ws).map((s) => s.format))];
      const order = [...agenda, ...Object.keys(M.FORMATS).filter((f) => !agenda.includes(f))];
      const sections = order.filter((f) => models.some((r) => r.format === f) || agenda.includes(f)).map((f) => {
        const rs = models.filter((r) => r.format === f);
        return `<section class="st-sec">${sectionHead(M.fmtLabel(f), null, agenda.includes(f) ? `<span class="muted small sec-note">na agenda</span>` : "")}
          ${rs.length ? `<div class="vt-grid">${rs.map((r) => tile(r, { use: [p] })).join("")}</div>` : `<button class="ref-empty" data-action="ref-new" data-kind="modelo" data-format="${f}">${U.icon("plus", 14)} Guardar um modelo de ${M.fmtLabel(f)}</button>`}
        </section>`;
      }).join("");
      return {
        title: "Referências",
        sub: `Toque em "Criar" e o conteúdo entra na próxima demanda do formato${App.ai.ready() ? ", já escrito pela IA" : ""}.`,
        actions: `<a class="btn" href="#/estudio">${U.icon("bolt", 14)} Abrir o Estúdio</a>`,
        html: `
          ${trends.length ? `<section class="st-sec">${sectionHead("Virais desta semana", `#/estudio/trends/${thisMonday()}`)}<div class="vt-grid">${trends.map((r) => tile(r, { use: [p] })).join("")}</div></section>` : ""}
          ${sections}`
      };
    }
  };

  // ---------- criar / editar referência ----------
  const fileToDataUrl = (file) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file); });
  async function toCover(file) { const f = await U.compressImage(file, 540, 0.8); return fileToDataUrl(f); }

  function openRef(r, { isNew = false } = {}) {
    let cover = r.cover || null;
    const audio = r.kind === "audio";
    const sel = new Set(r.clients || []);
    const preview = () => cover ? `<img src="${U.esc(cover)}" alt="">` : embedUrl(r.url) ? `<iframe src="${U.esc(embedUrl(r.url))}" loading="lazy" allowfullscreen title="Prévia"></iframe>` : `<div class="refc-ph">${U.icon("image", 22)}<span>Cole um print aqui (Ctrl+V) ou envie a capa</span></div>`;
    const field = (name, label, value, ph, extra = "") => `<label class="field"><span>${label}</span><input name="${name}" value="${U.esc(value || "")}" placeholder="${ph}" ${extra}></label>`;
    U.modal({
      title: isNew ? (audio ? "Novo áudio" : "Nova referência") : (audio ? "Áudio" : "Editar referência"),
      wide: !audio,
      className: "ref-modal",
      body: audio ? `
        <form id="f-ref" class="stack">
          ${field("title", "Nome do áudio", r.title, "Ex.: piano suave que está em alta")}
          ${field("handle", "Artista ou perfil", r.handle, "@perfil ou artista")}
          ${field("url", "Link", r.url, "https://")}
          <label class="field"><span>Como usar</span><textarea name="why" rows="3" placeholder="Que tipo de vídeo combina com ele">${U.esc(r.why || "")}</textarea></label>
        </form>` : `
        <div class="ref-edit">
          <div class="ref-left">
            <div class="ref-prev" id="ref-prev">${preview()}</div>
            <div class="ref-actions">
              <button class="btn btn-sm" type="button" id="ref-cover">${U.icon("upload", 14)} Capa</button>
              ${cover ? `<button class="btn btn-sm btn-ghost" type="button" id="ref-cover-rm">Tirar capa</button>` : ""}
            </div>
          </div>
          <form id="f-ref" class="stack ref-right">
            ${field("url", "Link do vídeo", r.url, "https://www.instagram.com/reel/...")}
            <div class="grid-2">
              <label class="field"><span>Formato</span><select name="format">${Object.entries(M.FORMATS).map(([k, v]) => `<option value="${k}" ${r.format === k ? "selected" : ""}>${v.label}</option>`).join("")}</select></label>
              <label class="field"><span>Guardar em</span><select name="kind"><option value="trend" ${r.kind === "trend" ? "selected" : ""}>Virais da semana</option><option value="modelo" ${r.kind === "modelo" ? "selected" : ""}>Banco de modelos</option></select></label>
            </div>
            <div class="grid-2">
              ${field("title", "Nome do modelo", r.title, "Ex.: Resposta de caixinha em 3 frases")}
              ${field("handle", "Perfil do vídeo", r.handle, "@perfil")}
            </div>
            ${field("hook", "Gancho original", r.hook, "A primeira frase ou o texto da tela")}
            <div class="grid-3">
              ${field("views", "Visualizações", r.views != null ? r.views : "", "", `type="number" min="0"`)}
              ${field("likes", "Curtidas", r.likes != null ? r.likes : "", "", `type="number" min="0"`)}
              ${field("comments", "Comentários", r.comments != null ? r.comments : "", "", `type="number" min="0"`)}
            </div>
            <div class="grid-2">
              <label class="field"><span>Como foi gravado</span><textarea name="recording" rows="4" placeholder="Enquadramento, cenário, quem fala, duração">${U.esc(r.recording || "")}</textarea></label>
              <label class="field"><span>Como foi editado</span><textarea name="editing" rows="4" placeholder="Cortes, texto na tela, música, b-roll">${U.esc(r.editing || "")}</textarea></label>
            </div>
            <label class="field"><span>Por que funciona</span><textarea name="why" rows="2" placeholder="O que prende e o que dá para copiar">${U.esc(r.why || "")}</textarea></label>
            <div class="field"><span>Serve para</span>
              <div class="ref-clients">
                <label class="ck"><input type="checkbox" data-all ${sel.size ? "" : "checked"}><span>Todos os clientes</span></label>
                ${active().map((p) => `<label class="ck"><input type="checkbox" data-cl="${p.id}" ${sel.has(p.id) ? "checked" : ""}><span>${U.esc(p.client_name)}</span></label>`).join("")}
              </div>
            </div>
            <p class="muted small">A IA não assiste ao vídeo. Quanto melhor o gancho e as notas de gravação e edição, melhor a adaptação.</p>
          </form>
        </div>`,
      actions: isNew
        ? `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" id="ref-save">Salvar</button>`
        : `<button class="btn btn-ghost danger-text" id="ref-del">${U.icon("trash", 14)} Excluir</button><span class="grow"></span><span class="muted small">Salva sozinho</span><button class="btn btn-primary" data-close>Fechar</button>`,
      onOpen: (w) => {
        const f = w.querySelector("#f-ref");
        const all = w.querySelector("[data-all]");
        const cls = [...w.querySelectorAll("[data-cl]")];
        if (all) { all.onchange = () => { if (all.checked) cls.forEach((c) => (c.checked = false)); }; cls.forEach((c) => (c.onchange = () => { all.checked = !cls.some((x) => x.checked); })); }
        const n = (k) => (f[k] && f[k].value !== "" ? +f[k].value : null);
        const collect = () => audio
          ? { title: f.title.value.trim(), handle: f.handle.value.trim(), url: f.url.value.trim(), why: f.why.value }
          : { url: f.url.value.trim(), format: f.format.value, kind: f.kind.value, title: f.title.value.trim(), handle: f.handle.value.trim(), hook: f.hook.value.trim(),
              recording: f.recording.value, editing: f.editing.value, why: f.why.value, views: n("views"), likes: n("likes"), comments: n("comments"), cover,
              clients: cls.filter((c) => c.checked).map((c) => c.dataset.cl) };
        const persist = U.debounce(async () => {
          try { const saved = await App.B.updateRef(r.id, collect()); Object.assign(r, saved); const i = App.refs.findIndex((x) => x.id === r.id); if (i >= 0) App.refs[i] = saved; w._changed = true; } catch (e) { U.toast(App.errMsg(e), "erro"); }
        }, 700);
        if (!audio) {
          const setCover = async (file) => { cover = await toCover(file); w.querySelector("#ref-prev").innerHTML = preview(); if (!isNew) persist(); };
          w.querySelector("#ref-cover").onclick = async () => { const [file] = await U.pickFiles({ accept: "image/*" }); if (file) setCover(file); };
          const rm = w.querySelector("#ref-cover-rm"); if (rm) rm.onclick = () => { cover = null; w.querySelector("#ref-prev").innerHTML = preview(); rm.remove(); if (!isNew) persist(); };
          w.addEventListener("paste", (e) => { const it = [...((e.clipboardData || {}).items || [])].find((i) => i.type.startsWith("image/")); if (it) { e.preventDefault(); setCover(it.getAsFile()); } });
          f.url.addEventListener("change", () => { r.url = f.url.value.trim(); if (!cover) w.querySelector("#ref-prev").innerHTML = preview(); });
        }
        if (!isNew) { f.addEventListener("input", persist); f.addEventListener("change", persist); w._onClose = () => { if (w._changed) App.refreshRefsView(); }; }
        const save = w.querySelector("#ref-save");
        if (save) save.onclick = async () => {
          const data = { ...collect(), kind: audio ? "audio" : collect().kind, status: "ok" };
          if (!data.url && !data.title && !data.hook) return U.toast("Cole o link ou dê um nome.", "erro");
          if (data.kind !== "modelo") data.week = thisMonday();
          const made = await App.run(() => App.B.createRef(data), { ok: "Salvo no Estúdio." });
          if (!made) return;
          App.refs = [made, ...(App.refs || [])];
          U.closeModal();
          if (App.route.name === "estudio" && made.kind !== "audio") App.go(`#/estudio/ref/${made.id}`); else App.refreshRefsView();
        };
        const del = w.querySelector("#ref-del");
        if (del) del.onclick = async () => {
          if (!(await U.confirm("Excluir esta referência? Conteúdos que já usaram o modelo continuam com ele.", { ok: "Excluir", danger: true }))) return;
          await App.run(() => App.B.deleteRef(r.id), { ok: "Excluída." });
          App.refs = App.refs.filter((x) => x.id !== r.id);
          U.closeModal();
          if (App.route.name === "estudio" && (App.route.parts || [])[0] === "ref") App.go("#/estudio"); else App.refreshRefsView();
        };
      }
    });
  }
  App.refreshRefsView = () => { if (App.route.name === "estudio") App.renderStudio(App.route.parts || []); else if (App.p) App.render(); };

  // ---------- mandar para a semana do cliente ----------
  function nextAgendaDate(p, format) {
    const days = M.scheduleOf(p, App.ws).filter((s) => s.format === format).map((s) => s.d);
    for (let i = 1; i <= 14; i++) {
      const d = U.addDays(U.today(), i), dow = ((d.getDay() + 6) % 7) + 1;
      if (days.includes(dow)) return U.iso(d);
    }
    return U.iso(U.addDays(U.today(), 1));
  }
  const fromAdapt = (a, x) => App.ai.apply(x.format, a, x);

  App.useRef = async (refId, pid, { adapt = null, stay = false } = {}) => {
    const r = (App.refs || []).find((x) => x.id === refId);
    const p = App.projects.find((x) => x.id === pid) || (App.p && App.p.id === pid ? App.p : null);
    if (!r || !p) return null;
    const posts = await App.B.listPosts(p.id);
    const today = U.todayIso();
    const target = posts
      .filter((x) => !M.isTask(x) && x.format === r.format && x.status === "ideia" && !x.ref && !(x.script || "").trim() && (x.date || "") >= today)
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""))[0];
    let post;
    try {
      if (target) post = await App.B.updatePost(target.id, { ref: snapshot(r), title: r.title || target.title });
      else post = await App.B.createPost({ project_id: p.id, kind: "conteudo", owner: "admin", title: r.title || M.fmtLabel(r.format), format: r.format, date: nextAgendaDate(p, r.format), status: "ideia", ref: snapshot(r), script: "", caption: "", notes: "", video_link: "", raw_link: "", published_link: "", spent_min: 0 });
      if (adapt) post = await App.B.updatePost(post.id, fromAdapt(adapt, post));
    } catch (e) { U.toast(App.errMsg(e), "erro"); return null; }
    const where = `${M.fmtLabel(post.format)} de ${U.DIAS_CURTO[U.parseDate(post.date).getDay()].toLowerCase()}, ${U.fmtDate(post.date)}`;
    if (!adapt && App.ai.ready()) {
      U.toast(`Escrevendo ${where} com a IA...`);
      try { post = await App.ai.fill(p, post); U.toast(`Pronto: ${where} escrito no modelo.`); }
      catch (e) { U.toast(`Modelo anexado em ${where}, mas a IA falhou: ${e.message}`, "erro"); }
    } else U.toast(`${adapt ? "Adaptação mandada" : "Modelo anexado"} para ${where}.`);
    if (App.allPosts) { const i = App.allPosts.findIndex((x) => x.id === post.id); if (i >= 0) App.allPosts[i] = post; else App.allPosts.push(post); }
    if (stay) return post;
    U.closeModal();
    App.allPosts = null;
    if (App.p && App.p.id === p.id) App.posts = await App.B.listPosts(p.id);
    App.go(`#/p/${p.id}/calendario/${post.id}`);
    return post;
  };

  // ---------- IA ----------
  const list = (a) => (a || []).filter(Boolean).map((x) => `- ${typeof x === "string" ? x : x.name || x.text || ""}`).join("\n");
  App.ai = {
    // Anthropic (paga) quando tem a chave; senão o Groq, que é grátis e não pede cartão
    provider: () => (App.ws && (App.ws.ai_key || "").trim() ? "anthropic" : App.ws && (App.ws.groq_key || "").trim() ? "groq" : null),
    ready: () => !App.offline() && !!App.ai.provider(),
    canSearch: () => !App.offline() && App.ai.provider() === "anthropic",
    async groqModel() {
      if (App.ai._gm) return App.ai._gm;
      const pref = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "moonshotai/kimi-k2-instruct", "qwen/qwen3-32b", "openai/gpt-oss-20b", "llama-3.1-8b-instant"];
      try {
        const r = await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${App.ws.groq_key.trim()}` } });
        if (r.status === 401) throw new Error("chave do Groq inválida, confira em Configurações");
        const ids = ((await r.json()).data || []).map((m) => m.id);
        App.ai._gm = pref.find((m) => ids.includes(m)) || ids.find((m) => !/whisper|guard|tts|orpheus|distil/i.test(m)) || pref[1];
      } catch (e) { if (/inválida/.test(e.message)) throw e; App.ai._gm = pref[1]; }
      return App.ai._gm;
    },
    async callGroq({ system, user, maxTokens }) {
      const model = await App.ai.groqModel();
      let res;
      try {
        res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "content-type": "application/json", Authorization: `Bearer ${App.ws.groq_key.trim()}` },
          body: JSON.stringify({ model, temperature: 0.4, max_tokens: Math.min(maxTokens, 8000), response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] })
        });
      } catch (e) { throw new Error("sem conexão com a IA"); }
      if (!res.ok) {
        let msg = `erro ${res.status}`;
        try { const j = await res.json(); msg = (j.error && j.error.message) || msg; } catch (e) {}
        if (res.status === 401) msg = "chave do Groq inválida, confira em Configurações";
        if (res.status === 429) msg = "limite grátis do Groq atingido, tente em um minuto";
        if (res.status === 404 || /decommission|does not exist|not found/i.test(msg)) App.ai._gm = null;
        throw new Error(msg);
      }
      const j = await res.json();
      return ((j.choices || [])[0] || {}).message ? j.choices[0].message.content || "" : "";
    },
    // o que a IA devolve para cada formato
    spec(format) {
      const base = `"titulo": "título curto do conteúdo"`;
      const map = {
        reels: `"gancho": "a primeira frase, que prende nos 2 primeiros segundos", "roteiro": "o texto falado completo, começando pelo gancho, escrito como fala natural, com pelo menos 3 ganchos ao longo do vídeo", "gravacao": "como o cliente deve gravar, em até 5 linhas", "edicao": "como editar, em até 5 linhas", "legenda": "a legenda do post"`,
        react: `"gancho": "a frase de abertura antes de mostrar o vídeo original", "roteiro": "o que falar em cada pausa do vídeo original, marcando [pausa] onde parar", "gravacao": "como gravar a reação, em até 4 linhas", "edicao": "como montar a reação na edição, em até 4 linhas", "legenda": "a legenda do post"`,
        carrossel: `"slides": ["texto do slide 1, a capa", "texto do slide 2", "... de 6 a 9 slides, cada um continuando o anterior como uma linha do tempo"], "design": "direção de arte em até 3 linhas", "legenda": "a legenda do post"`,
        caixinha: `"perguntas": [{"pergunta": "a pergunta como um seguidor mandaria", "resposta": "a resposta curta e clara"}], "design": "como montar a arte, em até 2 linhas", "legenda": "a legenda do post"`,
        pessoal: `"foto": "que foto ou momento mostrar e como fotografar, sem nada posado", "texto_imagem": "texto curto na imagem, ou vazio", "legenda": "a legenda contada como história em primeira pessoa"`,
        post: `"arte_titulo": "título da arte", "arte_texto": "texto de apoio da arte", "design": "direção de arte em até 2 linhas", "legenda": "a legenda do post"`,
        stories: `"telas": [{"tipo": "Vídeo falando | Foto | Enquete | Caixinha | Link | Texto", "texto": "o que aparece ou o que falar nesta tela"}], "cta": "a chamada final"`
      };
      return `{${base}, ${map[format] || map.post}}`;
    },
    // transforma a resposta da IA nos campos do formato
    apply(format, o, x) {
      const parts = { ...((x && x.parts) || {}) };
      ["gancho", "gravacao", "edicao", "design", "foto", "texto_imagem", "arte_titulo", "arte_texto", "cta"].forEach((k) => { if (o[k] != null && o[k] !== "") parts[k] = String(o[k]); });
      if (o.react_url) parts.react_url = o.react_url;
      if (Array.isArray(o.slides) && o.slides.length) parts.slides = o.slides.map((t) => ({ texto: typeof t === "string" ? t : (t.texto || "") }));
      if (Array.isArray(o.perguntas) && o.perguntas.length) parts.qa = o.perguntas.map((q) => ({ pergunta: q.pergunta || "", resposta: q.resposta || "" }));
      if (Array.isArray(o.telas) && o.telas.length) parts.telas = o.telas.map((t) => ({ tipo: t.tipo || "Vídeo falando", texto: t.texto || "" }));
      const patch = { parts };
      if ((o.titulo || "").trim()) patch.title = o.titulo.trim();
      if (o.roteiro != null && (M.FORMATS[format] || {}).record) patch.script = String(o.roteiro).trim();
      if (o.legenda != null) patch.caption = String(o.legenda).trim();
      patch.ref = x && x.ref ? { ...x.ref, plan: { gancho: o.gancho || parts.gancho || "", gravacao: o.gravacao || parts.gravacao || parts.foto || "", edicao: o.edicao || parts.edicao || parts.design || "", at: o.at || new Date().toISOString() } } : (x ? x.ref : null);
      return patch;
    },
    // contexto da marca do cliente, usado em todos os pedidos
    brand(p) {
      const s = p.strategy || {}, per = s.persona || {}, v = s.voice || {};
      const answers = ((p.briefing || {}).answers) || {};
      const qs = (App.briefingQ ? App.briefingQ(p) : M.BRIEFING) || [];
      const brief = qs.map((q) => { const a = answers[q.key]; const t = Array.isArray(a) ? a.join(", ") : a; return t && String(t).trim() ? `${q.q}: ${String(t).trim()}` : ""; }).filter(Boolean).join("\n").slice(0, 3500);
      const lines = (s.lines || []).map((l) => `- ${l.name}${l.desc ? `: ${l.desc}` : ""}`).join("\n");
      return [
        `CLIENTE: ${p.client_name}${p.profession ? `, ${p.profession}` : ""}${p.instagram ? ` (${p.instagram})` : ""}`,
        s.positioning ? `POSICIONAMENTO: ${s.positioning}` : "",
        s.promise ? `PROMESSA: ${s.promise}` : "",
        per.about || per.name ? `PERSONA: ${[per.name, per.about].filter(Boolean).join(". ")}` : "",
        (per.pains || []).length ? `DORES DA PERSONA:\n${list(per.pains)}` : "",
        (per.desires || []).length ? `DESEJOS DA PERSONA:\n${list(per.desires)}` : "",
        lines ? `LINHAS EDITORIAIS:\n${lines}` : "",
        (v.use || []).length ? `TOM DE VOZ, USAR:\n${list(v.use)}` : "",
        (v.avoid || []).length ? `TOM DE VOZ, EVITAR:\n${list(v.avoid)}` : "",
        ((p.settings || {}).rules || "").trim() ? `REGRAS DESTE CLIENTE:\n${p.settings.rules.trim()}` : "",
        brief ? `BRIEFING:\n${brief}` : ""
      ].filter(Boolean).join("\n");
    },
    system(extra) {
      return [
        "Você trabalha com um estrategista de Instagram que atende profissionais liberais no Brasil.",
        "Use só o que estiver no contexto da marca. Não invente números, resultados, casos de pacientes ou clientes, nem depoimentos. Não prometa resultado de tratamento ou de processo e não use antes e depois.",
        "Regras de escrita do estrategista:\n" + ((App.ws.ai_rules || "").trim() || "(nenhuma)"),
        extra || "",
        "Responda somente com um objeto JSON válido, sem texto antes ou depois."
      ].filter(Boolean).join("\n\n");
    },
    prompt(p, x) {
      const ref = x.ref || null;
      const fmt = M.FORMATS[x.format] || {};
      const s = p.strategy || {};
      const line = (s.lines || []).find((l) => l.id === x.line);
      const system = [
        "Você escreve conteúdo de Instagram para profissionais liberais, adaptando referências que funcionaram para a marca de um cliente específico.",
        "O texto sai no nome do cliente, em primeira pessoa, em português do Brasil.",
        "Use só o que estiver no contexto da marca. Não invente números, resultados, casos de pacientes ou depoimentos. Não prometa resultado de tratamento e não use antes e depois.",
        "Copie a estrutura e o mecanismo da referência (o tipo de gancho, o ritmo, a forma), nunca as frases dela. Se a referência estiver em outra língua, recrie a ideia em português do Brasil, sem tradução ao pé da letra.",
        "Regras de escrita do estrategista:\n" + ((App.ws.ai_rules || "").trim() || "(nenhuma)"),
        "Responda somente com um objeto JSON válido, sem texto antes ou depois."
      ].join("\n\n");
      const user = [
        App.ai.brand(p),
        "",
        `CONTEÚDO A CRIAR: ${fmt.label || x.format}${line ? `, linha editorial "${line.name}"` : ""}. Título atual: "${x.title || ""}".`,
        x.idea ? `IDEIA QUE O ESTRATEGISTA QUER FAZER: ${x.idea}\nUse a estrutura da referência a serviço dessa ideia.` : "",
        ref ? [
          "REFERÊNCIA (modelo a seguir):",
          ref.title ? `Nome: ${ref.title}` : "",
          ref.hook ? `Gancho original: ${ref.hook}` : "",
          ref.recording ? `Como foi gravado: ${ref.recording}` : "",
          ref.editing ? `Como foi editado: ${ref.editing}` : "",
          ref.why ? `Por que funciona: ${ref.why}` : "",
          ref.transcript ? `Transcrição da fala do vídeo original: ${String(ref.transcript).slice(0, 1500)}` : "",
          ref.url ? `Link: ${ref.url}` : ""
        ].filter(Boolean).join("\n") : "Sem referência: crie do zero, seguindo a estratégia.",
        "",
        "Devolva este JSON:",
        App.ai.spec(x.format)
      ].filter((l) => l !== null && l !== undefined).join("\n");
      return { system, user };
    },
    async call({ system, user, maxTokens = 2500, tools = null }) {
      if (App.ai.provider() === "groq") {
        if (tools) throw new Error("a pesquisa na internet precisa da chave da Anthropic");
        return App.ai.callGroq({ system, user, maxTokens });
      }
      const messages = [{ role: "user", content: user }];
      for (let turn = 0; turn < 4; turn++) {
        let res;
        try {
          res = await fetch("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers: { "content-type": "application/json", "x-api-key": App.ws.ai_key.trim(), "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
            body: JSON.stringify({ model: (App.ws.ai_model || "").trim() || "claude-sonnet-5-5", max_tokens: maxTokens, system, messages, ...(tools ? { tools } : {}) })
          });
        } catch (e) { throw new Error("sem conexão com a IA"); }
        if (!res.ok) {
          let msg = `erro ${res.status}`;
          try { const j = await res.json(); msg = (j.error && j.error.message) || msg; } catch (e) {}
          if (res.status === 401) msg = "chave da IA inválida, confira em Configurações";
          if (res.status === 429) msg = "limite da IA atingido, tente em um minuto";
          throw new Error(msg);
        }
        const j = await res.json();
        if (j.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: j.content }); continue; }
        return (j.content || []).filter((c) => c.type === "text").map((c) => c.text || "").join("");
      }
      throw new Error("a IA demorou demais, tente de novo");
    },
    json(text) {
      const a = text.indexOf("{"), b = text.lastIndexOf("}");
      try { return JSON.parse(text.slice(a, b + 1)); } catch (e) { throw new Error("a IA respondeu fora do formato, tente de novo"); }
    },
    async generate(p, x) {
      const { system, user } = App.ai.prompt(p, x);
      return App.ai.json(await App.ai.call({ system, user }));
    },
    async fill(p, x) {
      const o = await App.ai.generate(p, x);
      return App.B.updatePost(x.id, App.ai.apply(x.format, { ...o, at: new Date().toISOString() }, x));
    },
    async copyPrompt(p, x) {
      const { system, user } = App.ai.prompt(p, x);
      const txt = system + "\n\n" + user;
      try { await navigator.clipboard.writeText(txt); U.toast("Pedido copiado. Cole no Claude e traga a resposta para o card."); }
      catch (e) { U.prompt("Copie o pedido", { value: txt, textarea: true, ok: "Fechar" }); }
    }
  };

  // ---------- escolher modelo dentro de um conteúdo ----------
  App.pickRef = (p, format, { title = null, all = false } = {}) => new Promise((resolve) => {
    const pool = all ? live().filter((r) => r.kind !== "audio") : App.refsFor(p);
    const rs = pool.filter((r) => r.format === format);
    const others = pool.filter((r) => r.format !== format);
    const row = (r) => `<button class="pick-row" data-pick="${r.id}"><span class="pick-c">${coverHtml(r)}</span><span><b>${U.esc(r.title || "Sem título")}</b><small>${U.esc(M.fmtLabel(r.format))}${r.kind === "trend" ? " · trend" : ""}${r.hook ? ` · ${U.esc(r.hook)}` : ""}</small></span></button>`;
    let done = false;
    U.modal({
      title: title || `Modelo para ${M.fmtLabel(format)}`,
      body: rs.length || others.length
        ? `<div class="pick-list">${rs.map(row).join("")}${others.length ? `${rs.length ? `<div class="field-label" style="margin-top:12px">Outros formatos</div>` : ""}${others.map(row).join("")}` : ""}</div>`
        : `<div class="empty-state">${U.icon("bookmark", 22)}<b>Nenhuma referência ainda</b><span>Guarde trends e modelos no Estúdio.</span><a class="btn" href="#/estudio" data-close>Abrir o Estúdio</a></div>`,
      actions: `<button class="btn" data-close>Cancelar</button>`,
      onOpen: (w) => {
        w.addEventListener("click", (e) => { const b = e.target.closest("[data-pick]"); if (!b) return; done = true; resolve(App.refs.find((r) => r.id === b.dataset.pick)); U.closeModal(); });
        w._onClose = () => { if (!done) resolve(null); };
      }
    });
  });

  // bloco "Modelo" no card do conteúdo (Ian)
  App.refBlock = (x) => {
    const r = x.ref, plan = r && r.plan;
    const ai = App.ai.ready();
    if (!r) return `
      <div class="refbox refbox-empty" id="refbox">
        <button class="btn btn-sm" type="button" data-dr="ref-pick">${U.icon("bookmark", 14)} Usar um modelo do Estúdio</button>
        <button class="btn btn-sm" type="button" data-dr="ai-write">${U.icon("sparkle", 14)} ${ai ? "Escrever com IA" : "Copiar pedido para a IA"}</button>
      </div>`;
    return `
      <div class="refbox" id="refbox">
        <div class="refbox-h">
          ${U.icon("bookmark", 15)}<div class="refbox-t"><small>Modelo</small><b>${U.esc(r.title || M.fmtLabel(r.format))}</b></div>
          ${r.id ? `<a class="btn btn-sm btn-ghost" href="#/estudio/ref/${r.id}">${U.icon("play", 12)} Ver referência</a>` : r.url ? `<a class="btn btn-sm btn-ghost" href="${U.esc(U.safeUrl(r.url))}" target="_blank" rel="noopener">${U.icon("play", 12)} Ver referência</a>` : ""}
          <button class="btn btn-sm btn-ghost" type="button" data-dr="ref-pick">Trocar</button>
          <button class="icon-btn" type="button" data-dr="ref-clear" aria-label="Tirar modelo">${U.icon("x", 14)}</button>
        </div>
        <div class="refbox-g">
          <div><h5>Como gravar</h5><p>${U.nl2br((plan && plan.gravacao) || r.recording || "Sem notas de gravação.")}</p></div>
          <div><h5>Como editar</h5><p>${U.nl2br((plan && plan.edicao) || r.editing || "Sem notas de edição.")}</p></div>
        </div>
        <div class="refbox-f">
          <button class="btn btn-sm ${plan ? "" : "btn-primary"}" type="button" data-dr="ai-write">${U.icon("sparkle", 14)} ${ai ? (plan ? "Reescrever com IA" : "Escrever com IA") : "Copiar pedido para a IA"}</button>
          ${plan ? `<span class="muted small">Escrito pela IA ${U.relTime(plan.at)}. Revise antes de mandar.</span>` : ""}
        </div>
      </div>`;
  };

  // bloco "Como gravar" para o cliente
  App.refClientBlock = (x) => {
    const r = x.ref; if (!r) return "";
    const plan = r.plan || {};
    const rec = plan.gravacao || r.recording;
    if (!rec && !r.url) return "";
    return `<div class="read-block refread"><h4>${U.icon("bookmark", 14)} Como gravar</h4>${rec ? `<p>${U.nl2br(rec)}</p>` : ""}${r.url ? `<a class="link-row" href="${U.esc(U.safeUrl(r.url))}" target="_blank" rel="noopener">${U.icon("play", 14)} Ver o vídeo de exemplo</a>` : ""}</div>`;
  };

  // ---------- ações ----------
  const findRef = (id) => (App.refs || []).find((x) => x.id === id);
  const saveRef = async (r, patch) => { const saved = await App.B.updateRef(r.id, patch); const i = App.refs.findIndex((x) => x.id === r.id); if (i >= 0) App.refs[i] = saved; return saved; };
  const busy = (el, on, label) => { if (!el) return; el.disabled = on; el.classList.toggle("busy", on); if (label) { if (on) { el.dataset.old = el.innerHTML; el.innerHTML = label; } else if (el.dataset.old) el.innerHTML = el.dataset.old; } };

  Object.assign(App.actions, {
    sweep: () => { S.tried = false; App.studioSweep(); },
    "ref-new": async (el) => {
      await App.loadRefs();
      openRef({ kind: el.dataset.kind || "modelo", format: el.dataset.format || "reels", clients: [] }, { isNew: true });
    },
    "ref-open": async (el) => { await App.loadRefs(); const r = findRef(el.dataset.id); if (r) openRef(r); },
    "ref-use": async (el) => {
      if (el.disabled) return;
      busy(el, true);
      try { await App.useRef(el.dataset.id, el.dataset.pid); } finally { busy(el, false); }
    },
    "rp-tab": (el) => { S.tab[el.dataset.id] = el.dataset.pid; rerender(); },
    "rp-embed": (el) => { const r = (App.route.parts || [])[0] === "ref" ? findRef(App.route.parts[1]) : App.refOfDay((App.route.parts || [])[1] || U.todayIso()); const pl = document.querySelector(".rp-player"); if (r && pl) pl.innerHTML = `<iframe src="${U.esc(embedUrl(r.url))}" allowfullscreen title="Vídeo"></iframe>`; el.remove(); },
    "ad-gen": async (el) => {
      const r = findRef(el.dataset.id), p = App.projects.find((x) => x.id === el.dataset.pid);
      if (!r || !p) return;
      const k = modeKey(r, p), ideaEl = document.getElementById("ad-idea");
      const mode = S.mode[k] || (((r.adapt || {})[p.id] || {}).idea ? "ideia" : "pos");
      const idea = mode === "ideia" && ideaEl ? ideaEl.value.trim() : "";
      if (ideaEl && !idea) return U.toast("Escreva a sua ideia primeiro.", "erro");
      busy(el, true, `${U.icon("sparkle", 15)} Adaptando para ${U.esc(short(p))}...`);
      try {
        const o = await App.ai.generate(p, { format: r.format, title: r.title, line: null, ref: snapshot(r), idea });
        const adapt = { ...(r.adapt || {}), [p.id]: { ...o, idea: idea || "", at: new Date().toISOString() } };
        await saveRef(r, { adapt });
        U.toast(`Adaptação para ${short(p)} pronta.`);
      } catch (e) { U.toast("A IA falhou: " + e.message, "erro"); }
      busy(el, false); rerender();
    },
    "ad-copy": (el) => {
      const r = findRef(el.dataset.id), p = App.projects.find((x) => x.id === el.dataset.pid);
      const ideaEl = document.getElementById("ad-idea");
      if (r && p) App.ai.copyPrompt(p, { format: r.format, title: r.title, line: null, ref: snapshot(r), idea: ideaEl ? ideaEl.value.trim() : "" });
    },
    "ad-mode": (el) => {
      const ideaEl = document.getElementById("ad-idea");
      const k = el.dataset.id + "|" + el.dataset.pid;
      if (ideaEl) S.idea[k] = ideaEl.value;
      S.mode[k] = el.dataset.m; rerender();
      if (el.dataset.m === "ideia") setTimeout(() => { const t = document.getElementById("ad-idea"); if (t) t.focus(); }, 30);
    },
    "ad-copyf": async (el) => {
      const r = findRef(el.dataset.id); const a = r && (r.adapt || {})[el.dataset.pid]; if (!a) return;
      try { await navigator.clipboard.writeText(toText(el.dataset.k, a[el.dataset.k])); U.toast("Copiado."); } catch (e) { U.toast("Não consegui copiar.", "erro"); }
    },
    "ad-edit": async (el) => {
      const r = findRef(el.dataset.id), pid = el.dataset.pid, k = el.dataset.k; const a = r && (r.adapt || {})[pid]; if (!a) return;
      const label = (FIELDS(r.format).find(([kk]) => kk === k) || [k, k])[1];
      const v = await U.prompt(label, { value: toText(k, a[k]), textarea: k !== "titulo", ok: "Salvar" });
      if (v == null) return;
      await saveRef(r, { adapt: { ...r.adapt, [pid]: { ...a, [k]: fromText(k, v) } } });
      rerender();
    },
    "ad-send": async (el) => {
      const r = findRef(el.dataset.id), pid = el.dataset.pid; if (!r) return;
      const a = (r.adapt || {})[pid];
      busy(el, true);
      const post = await App.useRef(r.id, pid, { adapt: a || null, stay: !!a });
      if (post && a) { await saveRef(findRef(r.id), { adapt: { ...findRef(r.id).adapt, [pid]: { ...a, post_id: post.id } } }); rerender(); }
      else busy(el, false);
    },
    "day-pick": async (el) => {
      const iso = el.dataset.day;
      const cur = refOfDay(iso);
      const r = await App.pickRef(null, cur ? cur.format : "reels", { title: `Referência de ${U.fmtDate(iso)}`, all: true });
      if (!r) return;
      for (const x of live().filter((x) => x.day === iso)) await saveRef(x, { day: null });
      await saveRef(r, { day: iso });
      rerender();
    },
    "dr-ok": async (el) => { const r = findRef(el.dataset.id); if (!r) return; await saveRef(r, { status: "ok" }); await App.distributeWeek(); U.toast("Aprovado."); if ((App.route.parts || [])[0] === "ref") App.go(r.kind === "audio" ? "#/estudio/audios" : `#/estudio/ref/${r.id}`); rerender(); },
    "dr-no": async (el) => { const r = findRef(el.dataset.id); if (!r) return; await App.B.deleteRef(r.id); App.refs = App.refs.filter((x) => x.id !== r.id); U.toast("Descartado."); if ((App.route.parts || [])[0] === "ref") return App.go("#/estudio/aprovar"); rerender(); },
    "dr-all": async () => { for (const r of drafts()) await saveRef(r, { status: "ok" }); await App.distributeWeek(); U.toast("Tudo aprovado. Um viral por dia já está distribuído na semana."); App.go("#/estudio"); },
    "dr-none": async () => {
      if (!(await U.confirm("Descartar tudo o que a busca trouxe?", { ok: "Descartar", danger: true }))) return;
      for (const r of drafts()) await App.B.deleteRef(r.id);
      App.refs = App.refs.filter((x) => x.status !== "rascunho"); App.go("#/estudio");
    }
  });
})();
