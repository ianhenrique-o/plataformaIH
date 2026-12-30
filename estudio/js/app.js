/* Estúdio: a plataforma de produção de conteúdo do Ian. Usa o mesmo banco do portal. */
(function () {
  const App = (window.App = { S: { projects: [], posts: [], space: null, view: "inicio", id: null, week: 0, mode: "semana", tab: "carrossel", urls: {}, ws: null } });
  const S = App.S, e = U.esc, $ = (q, r) => (r || document).querySelector(q), $$ = (q, r) => [...(r || document).querySelectorAll(q)];
  const ic = (n, s) => U.icon(n, s || 18);
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (x) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (x) {} } };

  // ---------- leitura dos conteúdos ----------
  App.MARCA = {
    essencia: { nome: "Quem é", campos: { quem: "Quem é", diferencial: "O que faz diferente", acredita: "No que acredita" } },
    publico: { nome: "Para quem fala", campos: { publico: "Quem é a pessoa", vive: "O que ela está vivendo", quer: "O que ela quer sentir", duvida: "O que ela sempre pergunta" } },
    voz: { nome: "Como fala", campos: { fala: "O jeito de falar", evita: "O que nunca diz", historias: "Histórias que pode contar" } },
    negocio: { nome: "O que vende", campos: { oferta: "Oferta principal", momento: "Foco do trimestre" } }
  };
  const PH = { quem: "Profissão, experiência, trajetória", diferencial: "Aquilo que ninguém da área faz igual", acredita: "A frase que resume a visão", publico: "Idade e momento de vida", vive: "A cena de quando essa pessoa procura ajuda", quer: "O desejo por trás do pedido", duvida: "As dúvidas antes de fechar", fala: "Tom, ritmo, expressões", evita: "Palavras e temas proibidos", historias: "Casos e bastidores, sem expor ninguém", oferta: "O que a pessoa contrata", momento: "O que precisa acontecer agora" };

  App.kindOf = (x) => ((M.FORMATS[x.format] || {}).video ? "video" : "art");
  App.projOf = (x) => S.projects.find((p) => p.id === x.project_id);
  App.cur = () => S.projects.find((p) => p.id === S.space) || S.projects[0];
  App.short = (p) => p.client_name.split(/\s+/).slice(0, /^dra?\.?$/i.test(p.client_name.split(/\s+/)[0]) ? 2 : 1).join(" ");
  App.urlOf = (path) => S.urls[path] || (App.B && !App.B.demo && /^img\//.test(path || "") ? "" : path);
  App.info = (x, i, n) => ({ i: i || 0, n: n || 1, tall: App.kindOf(x) === "video", handle: App.projOf(x).instagram || App.projOf(x).client_name });
  const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  App.blocosOf = (x) => {
    const b = (x.parts || {}).blocos, sc = String(x.script || "");
    if (Array.isArray(b) && b.length && b.map((z) => z.t).join("\n") === sc) return b;
    const old = Object.fromEntries((b || []).map((z) => [z.t, z.hook]));
    return sc.split(/\n+/).map((t) => t.trim()).filter(Boolean).map((t, i) => ({ t, hook: old[t] != null ? old[t] : i === 0 }));
  };
  App.slidesOf = (x) => {
    const P = x.parts || {}; let l = M.slidesOf(x);
    if (!P.slides || !P.slides.length) {
      if (x.format === "caixinha" && (P.qa || []).length) l = P.qa.map((q) => ({ tpl: "pergunta", titulo: q.pergunta || "", corpo: q.resposta || "" }));
      else if (P.arte_titulo || P.arte_texto || P.texto_imagem) l = [{ titulo: P.arte_titulo || P.texto_imagem || "", corpo: P.arte_texto || "" }];
    }
    const p = App.projOf(x), ph = BR.of(p).photos;
    const mexeu = (s, i) => { const lim = (t) => A.strip(t).replace(/\s+/g, " ").trim(), q = x.format === "caixinha" && (P.qa || [])[i]; if (q) return lim(q.pergunta) !== lim(s.titulo) || lim(q.resposta) !== lim(s.corpo) ? [q.pergunta, q.resposta] : null; if (x.format === "carrossel" && s.texto != null && lim(s.texto) !== lim((s.titulo || "") + " " + (s.corpo || ""))) { const [a, ...z] = String(s.texto).split("\n"); return [a, z.join("\n").trim()]; } return null; };
    return l.map((s, i) => { if (s.els) { const m = mexeu(s, i); return m ? KIT.make(p, s.tpl, { titulo: m[0] || "", corpo: m[1] || "", antes: s.antes, foto: KIT.foto(s) }) : s; } if (s.titulo == null && s.corpo == null) { const [a, ...z] = String(s.texto || "").split("\n"); s = Object.assign({}, s, { titulo: a || "", corpo: z.join("\n").trim() }); } return KIT.norm(Object.assign({}, s, { foto: s.foto || (s.tpl && KIT.of(p)[s.tpl] ? "" : ph.length ? ph[(hash(x.id) + i) % ph.length] : "") }), p, { i, n: l.length }); });
  };
  App.capaOf = (x) => {
    if (App.kindOf(x) === "art") return App.slidesOf(x)[0] || null;
    const p = App.projOf(x), ph = BR.of(p).photos, c = (x.parts || {}).capa; if (c && c.els) return c;
    if (!c && !App.blocosOf(x).length) return null;
    return KIT.norm({ titulo: (c && c.titulo) || x.title, corpo: "", tpl: (c && c.tpl) || "", foto: (c && c.foto) || (ph.length ? ph[hash(x.id) % ph.length] : "") }, p, { tall: 1 });
  };
  // grava os slides também nos campos que o portal do cliente já lê
  const slidesPatch = (x, sl) => {
    const parts = Object.assign({}, x.parts, { slides: sl.map((s) => Object.assign({}, s, { texto: [A.strip(s.titulo).replace(/\n+/g, " "), A.strip(s.corpo)].filter(Boolean).join("\n") })) }), f = sl[0] || {};
    if (x.format === "caixinha") parts.qa = sl.map((s) => ({ pergunta: A.strip(s.titulo), resposta: A.strip(s.corpo) }));
    if (x.format === "post") { parts.arte_titulo = A.strip(f.titulo); parts.arte_texto = A.strip(f.corpo); }
    if (x.format === "pessoal") parts.texto_imagem = A.strip(f.titulo);
    return { parts };
  };
  const blocosPatch = (x, bl) => ({ script: bl.map((b) => b.t).join("\n"), parts: Object.assign({}, x.parts, { blocos: bl, gancho: (bl[0] || {}).t || "" }) });

  // ---------- números ----------
  const med = (a) => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : 0; };
  App.ranked = (p) => {
    const from = U.iso(U.addDays(U.today(), -45)), l = S.posts.filter((x) => x.project_id === p.id && (x.parts || {}).numeros && +x.parts.numeros.views > 0 && (x.date || "") >= from);
    const eng = (n) => ((+n.likes || 0) + (+n.comments || 0) + 2 * (+n.saves || 0) + 2 * (+n.shares || 0)) / +n.views;
    const mv = med(l.map((x) => +x.parts.numeros.views)), me = med(l.map((x) => eng(x.parts.numeros)));
    return l.map((x) => { const n = x.parts.numeros, ratio = +n.views / (mv || 1), er = eng(n), lift = er / (me || 1); return { x, n, ratio, er, lift, group: ratio >= 1.2 ? "repetir" : lift >= 1.12 ? "abertura" : ratio < .8 && lift < 1 ? "deixar" : "media" }; }).sort((a, b) => b.ratio - a.ratio);
  };

  // ---------- salvar ----------
  const pend = new Map(); let timer;
  const mark = (t, c) => { $$(".save").forEach((s) => { s.textContent = t; s.classList.toggle("err", !!c); }); };
  const flush = async () => {
    clearTimeout(timer); const jobs = [...pend]; pend.clear(); if (!jobs.length) return;
    try { for (const [k, v] of jobs) { if (v.t === "post") await App.B.updatePost(k, v.p); else await App.B.updateProject(k, v.p); } mark(App.B.demo && !App.B.persistent ? "Memória do navegador cheia" : "Salvo", App.B.demo && !App.B.persistent); }
    catch (err) { jobs.forEach(([k, v]) => pend.has(k) || pend.set(k, v)); mark("Sem conexão, tentando de novo", 1); timer = setTimeout(flush, 4000); }
  };
  const queue = (t, id, p) => { const o = pend.get(id) || { t, p: {} }; Object.assign(o.p, p); pend.set(id, o); mark("Salvando"); clearTimeout(timer); timer = setTimeout(flush, 450); };
  App.patch = (x, p) => { Object.assign(x, p); queue("post", x.id, p); };
  App.patchProj = (p, o) => { Object.assign(p, o); queue("proj", p.id, o); };
  const setBrand = (p, o) => App.patchProj(p, { settings: Object.assign({}, p.settings, { brand: Object.assign({}, (p.settings || {}).brand, o) }) });
  const setSet = (p, k, o) => App.patchProj(p, { settings: Object.assign({}, p.settings, { [k]: Object.assign({}, (p.settings || {})[k], o) }) });
  addEventListener("pagehide", flush); document.addEventListener("visibilitychange", () => document.hidden && flush());
  const loadUrls = async () => {
    const all = new Set(); S.projects.forEach((p) => { const b = BR.of(p); [b.hero, b.avatar, ...b.photos].forEach((f) => f && all.add(f)); });
    S.posts.forEach((x) => { const P = x.parts || {}; [...(P.slides || []), P.capa].forEach((s) => { if (!s) return; s.foto && all.add(s.foto); A.srcs2(s).forEach((f) => all.add(f)); }); });
    const need = [...all].filter((f) => !/^(img\/|data:|https?:|blob:)/.test(f)); S.urlsAt = Date.now(); if (need.length) Object.assign(S.urls, await App.B.fileUrls(need));
  };
  const upload = async (p) => {
    const files = await U.pickFiles({ multiple: true }); const out = [];
    for (const f of files) { const c = await U.compressImage(f, App.B.demo ? 900 : 1600, App.B.demo ? .74 : .86); const path = await App.B.upload(p.id, c); out.push(path); }
    if (out.length) { const u = await App.B.fileUrls(out); Object.assign(S.urls, u); setBrand(p, { photos: [...BR.of(p).photos, ...out] }); }
    return out;
  };
  const create = async (o) => {
    const base = { kind: "conteudo", owner: "admin", format: "reels", title: "Novo conteúdo", status: "ideia", date: null, script: "", caption: "", notes: "", parts: {}, media: [] };
    const x = await App.B.createPost(Object.assign(base, o)); S.posts.push(x); return x;
  };

  // ---------- navegação ----------
  const NAV = [["inicio", "Início", "home"], ["agenda", "Agenda", "calendar"], ["criar", "Criar", "edit"], ["estrategia", "Estratégia", "target"], ["resultados", "Resultados", "chart"], ["marca", "Marca", "heart"]];
  App.go = (view, id) => { flush(); closeOver(); $$(".toast").forEach((t) => t.remove()); S.view = view; S.id = id || null; const h = view === "peca" ? "peca-" + id : view === "corte" ? "corte-" + id : view; if (location.hash.slice(1) !== h) history.pushState(null, "", "#" + h); App.render(true); };
  const fromHash = () => { const h = location.hash.slice(1); const mm = h.match(/^(peca|corte)-(.+)$/); if (mm) { const x = S.posts.find((z) => z.id === mm[2]); if (x) { S.view = mm[1]; S.id = x.id; S.space = x.project_id; return; } } S.view = NAV.some((n) => n[0] === h) ? h : "inicio"; S.id = null; };
  App.space = (id) => { S.space = id; S.doc = null; S.hi = 0; store.set("estudio-espaco", id); BR.apply(BR.of(App.cur())); if (/peca|corte/.test(S.view)) App.go("criar"); else App.render(true); };
  const av = (p, c) => { const b = BR.of(p), u = b.avatar && App.urlOf(b.avatar); return `<span class="av ${c || ""}" style="--c:${e(b.accent)};--g:${e(b.ground)}">${u ? `<img src="${e(u)}" alt="">` : e(U.initials(p.client_name))}</span>`; };

  const top = () => {
    const p = App.cur();
    return `<header class="top">
      <button class="logo" data-go="inicio" aria-label="Início"><b>Ian Henrique</b><span>Estúdio de conteúdo</span></button>
      <nav class="nav" aria-label="Principal">${NAV.map(([k, l, i]) => `<button data-go="${k}" ${S.view === k || (k === "criar" && /peca|corte/.test(S.view)) ? 'aria-current="page"' : ""}>${ic(i, 19)}<span>${l}</span></button>`).join("")}</nav>
      <div class="who">${App.B.demo ? "" : `<a class="vp" href="../" aria-label="Voltar para o portal">${ic("back", 14)}<span>Portal</span></a>`}<button class="round" data-act="theme" aria-label="Trocar entre claro e escuro">${ic(isDark() ? "sun" : "moon", 17)}</button>
      <button class="sw" data-act="switch" aria-haspopup="true">${av(p)}<span>${e(App.short(p))}</span>${ic("chevrons", 14)}</button></div>
    </header>`;
  };
  const isDark = () => document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);

  // capa de um conteúdo em qualquer lugar da plataforma
  const thumb = (x, c) => {
    const s = App.capaOf(x), tall = App.kindOf(x) === "video";
    const ar = s && !tall ? ` style="aspect-ratio:1080/${A.H(s)}"` : "";
    return s && (A.strip(s.titulo) || (s.els || []).length)
      ? `<span class="cv ${tall ? "tall" : ""} ${c || ""}"${ar}><canvas data-cv="${e(x.id)}" role="img" aria-label="${e("Capa de " + x.title)}"></canvas>${tall ? `<i class="pl">${ic("play", 13)}</i>` : ""}</span>`
      : `<span class="cv blank ${tall ? "tall" : ""} ${c || ""}"><em>${e(M.fmtLabel(x.format))}</em><b>${e(x.title)}</b></span>`;
  };
  const DOT = (x) => `<span class="st st-${M.stageOf(x).key}">${e(x.status === "ideia" ? (App.capaOf(x) ? "Rascunho" : "Ideia") : x.status === "edicao" ? "Produzindo" : M.statusLabel(x))}</span>`;
  const NEXT = (x) => ({ ideia: "Escrever", roteiro: "Gravar", gravado: "Editar", edicao: "Finalizar", ajuste: "Ajustar", aprovacao: "Cobrar aprovação", aprovado: "Agendar" }[x.status] || "Abrir");
  const mine = (p) => S.posts.filter((x) => x.project_id === p.id);
  const content = (p) => mine(p).filter((x) => !M.isTask(x));
  const byDate = (a, b) => (a.date || "9").localeCompare(b.date || "9");
  const monday = (n) => U.addDays(M.monday(U.today()), (n || 0) * 7);

  // ---------- INÍCIO ----------
  const V = {};
  const nextFor = (p, n) => { const t = U.todayIso(), l = content(p).filter((x) => x.date && x.date >= t && x.status !== "publicado").sort(byDate); return l.slice(0, n); };
  V.inicio = () => {
    const p = App.cur(), h = new Date().getHours(), hi = h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite", t = U.todayIso(), eu = KIT.key(p) === "ian";
    const com = (l) => l.filter((x) => App.capaOf(x)), nx = com(nextFor(p, 9)), l = (nx.length ? nx : com(content(p)).sort((a, z) => byDate(z, a))).slice(0, 5), i = Math.min(S.hi || 0, Math.max(0, l.length - 1)), x = l[i], y = l.length > 1 ? l[(i + 1) % l.length] : null;
    const dias = [...Array(7)].map((_, n) => U.addDays(monday(), n));
    return `<section class="home">
      <div class="hs"><h1>${hi}, Ian</h1>
        <form class="idea ${S.draft ? "on" : ""}" id="idea"><textarea id="idea-t" rows="1" aria-label="Sua ideia" placeholder="${eu ? "O que vamos criar para você?" : `O que vamos criar para ${/^dra/i.test(p.client_name) ? "a " : ""}${e(App.short(p))}?`}"></textarea><span class="ib"><button type="button" class="hm" id="mic" data-act="mic" hidden aria-label="Falar a ideia">${ic("mic", 20)}</button><button class="hm" aria-label="Criar">${ic("next", 22)}</button></span>
        <div class="chips" role="radiogroup" aria-label="Formato">${[["auto", "Me sugira"], ["reels", "Reels"], ["carrossel", "Carrossel"], ["caixinha", "Caixinha"], ["post", "Post"]].map(([k, n]) => `<button type="button" role="radio" class="chip" data-fmt="${k}" aria-checked="${(S.fmt || "auto") === k}">${n}</button>`).join("")}</div></form></div>
      ${x ? `<div class="hv"><div class="ha">${y ? `<button class="hb" data-hi="${(i + 1) % l.length}" aria-label="Ver o próximo">${thumb(y)}</button>` : ""}<button class="hf" data-open="${x.id}" aria-label="${e("Abrir " + x.title)}">${thumb(x)}</button></div><p><b>${e(x.title)}</b><span>${x.date ? e(U.whenLabel(x.date)) : "Sem data"}</span></p></div>` : `<div class="hv"><button class="btn pri" data-new="">Criar o primeiro conteúdo</button></div>`}
      <nav class="hw" aria-label="Esta semana">${dias.map((d) => { const iso = U.iso(d), n = content(p).filter((z) => z.date === iso); return `<button data-go="agenda" class="${iso === t ? "hoje" : ""}" aria-label="${e(U.fmtDateLong(iso))}, ${n.length} ${n.length === 1 ? "conteúdo" : "conteúdos"}"><span>${U.DIAS_CURTO[d.getDay()]}</span><i>${n.map((z) => `<u class="${M.isDone(z) ? "ok" : ""}"></u>`).join("")}</i></button>`; }).join("")}</nav>
    </section>`;
  };
  const demandas = (p) => { const tk = mine(p).filter((x) => M.isTask(x) && !M.isDone(x)).sort(byDate); return `<section class="dem"><h2>Demandas</h2><div>${tk.map((x) => `<label class="tk ${x.parts && x.parts.prio === "alta" ? "hot" : ""}"><input type="checkbox" data-done="${x.id}"><span>${e(x.title)}</span></label>`).join("")}<form class="nt" data-task="${p.id}"><input aria-label="Nova demanda" placeholder="Anotar uma demanda"></form></div></section>`; };

  // ---------- AGENDA ----------
  V.agenda = () => {
    const p = App.cur(), a = monday(S.week), days = [...Array(7)].map((_, i) => U.addDays(a, i)), z = days[6];
    const label = a.getMonth() === z.getMonth() ? `${a.getDate()} a ${z.getDate()} de ${U.MESES[z.getMonth()]}` : `${a.getDate()} de ${U.MESES[a.getMonth()]} a ${z.getDate()} de ${U.MESES[z.getMonth()]}`;
    const loose = content(p).filter((x) => !x.date);
    let body;
    if (S.mode === "semana") body = `<div class="week">${days.map((d) => day(p, d)).join("")}</div>`;
    else body = month(p);
    const mt = U.addDays(monday(), S.week * 7 + 3);
    return `<div class="page"><div class="ph"><h1>Agenda</h1><div class="seg" role="tablist">${[["semana", "Semana"], ["mes", "Mês"]].map(([k, l]) => `<button role="tab" aria-selected="${S.mode === k}" data-mode="${k}">${l}</button>`).join("")}</div>
      <div class="wk"><button class="round" data-week="-1" aria-label="Anterior">${ic("back", 16)}</button><b>${S.mode === "mes" ? U.MESES[mt.getMonth()] + " de " + mt.getFullYear() : label}</b><button class="round" data-week="1" aria-label="Próxima">${ic("next", 16)}</button>${S.week ? `<button class="lnk" data-week="0">Voltar para hoje</button>` : ""}</div></div>
      ${body}
      ${`<section class="tray" data-drop=""><h2>Ideias sem data</h2><div class="strip">${loose.map((x) => `<button class="pc" draggable="true" data-drag="${x.id}" data-open="${x.id}">${thumb(x)}</button>`).join("")}<button class="pc add" data-new="" aria-label="Guardar uma ideia"><span class="cv blank">${ic("plus", 22)}</span></button></div></section>`}${demandas(p)}</div>`;
  };
  const day = (p, d) => {
    const iso = U.iso(d), l = content(p).filter((x) => x.date === iso);
    return `<div class="day ${iso === U.todayIso() ? "hoje" : ""}" data-drop="${iso}" data-proj="${p.id}"><div class="dh"><span>${U.DIAS_CURTO[d.getDay()]}</span><b>${d.getDate()}</b></div>
      ${l.map((x) => `<button class="pc ${x.status === "publicado" ? "pub" : ""}" draggable="true" data-drag="${x.id}" data-open="${x.id}">${thumb(x)}<span class="pm"><b>${e(x.title)}</b>${DOT(x)}</span></button>`).join("")}
      <button class="plus" data-new="${iso}" data-proj="${p.id}" aria-label="Criar para ${U.fmtDateLong(iso)}">${ic("plus", 16)}</button></div>`;
  };
  const month = (p) => {
    const ref = U.addDays(monday(), S.week * 7 + 3), first = M.monday(new Date(ref.getFullYear(), ref.getMonth(), 1)), n = Math.ceil((U.diffDays(new Date(ref.getFullYear(), ref.getMonth() + 1, 0), first) + 1) / 7) * 7;
    return `<div class="month">${["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((x) => `<span class="mdh">${x}</span>`).join("")}${[...Array(n)].map((_, i) => { const d = U.addDays(first, i), iso = U.iso(d), l = content(p).filter((x) => x.date === iso); return `<div class="md ${d.getMonth() !== ref.getMonth() ? "off" : ""} ${iso === U.todayIso() ? "hoje" : ""}" data-drop="${iso}" data-proj="${p.id}"><b>${d.getDate()}</b><div>${l.map((x) => `<button draggable="true" data-drag="${x.id}" data-open="${x.id}" aria-label="${e(x.title)}">${thumb(x)}</button>`).join("")}</div></div>`; }).join("")}</div>`;
  };

  // ---------- CRIAR (galeria) ----------
  const TABS = [["carrossel", "Carrosséis", ["carrossel"]], ["reels", "Reels", ["reels", "react", "stories"]], ["post", "Posts e caixinhas", ["post", "pessoal", "caixinha"]], ["modelos", "Modelos", []]];
  const todos = (p) => Object.entries(KIT.of(p)).filter(([, m]) => m && m.f), grupo = (m) => m.g || "Deste perfil";
  const galeria = (p, l, attr) => KIT.GRUPOS.map((g) => { const q = l.filter(([, m]) => grupo(m) === g); return q.length ? `<section class="mgr"><h2>${g}</h2><div class="mgl">${q.map(([k, m]) => `<button ${attr}="${k}"><canvas data-ex="${k}" style="aspect-ratio:1080/${m.tall ? 1920 : m.H || KIT.of(p).H}"></canvas><small>${e(m.nome)}</small></button>`).join("")}</div></section>` : ""; }).join("");
  V.criar = () => {
    const p = App.cur(), tb = TABS.find((t) => t[0] === S.tab) || TABS[0]; if (tb[0] === "modelos") return `<div class="page"><div class="ph"><h1>Criar para ${e(App.short(p))}</h1><div class="seg" role="tablist">${TABS.map(([k, n]) => `<button role="tab" aria-selected="${k === tb[0]}" data-tab="${k}">${n}</button>`).join("")}</div></div>${galeria(p, todos(p), "data-de")}</div>`;
    const l = content(p).filter((x) => tb[2].includes(x.format)), open = l.filter((x) => x.status !== "publicado").sort(byDate), pub = l.filter((x) => x.status === "publicado").sort((a, z) => byDate(z, a));
    const card = (x) => `<button class="big" data-open="${x.id}">${thumb(x)}<b>${e(x.title)}</b><span class="pm">${DOT(x)}<small>${x.date ? e(U.whenLabel(x.date)) : "Sem data"}</small></span></button>`;
    return `<div class="page"><div class="ph"><h1>Criar para ${e(App.short(p))}</h1><div class="seg" role="tablist">${TABS.map(([k, n]) => `<button role="tab" aria-selected="${k === tb[0]}" data-tab="${k}">${n}</button>`).join("")}</div>${KIT.key(p) === "ian" && tb[0] === "reels" ? `<button class="btn r" data-act="bruto">${ic("play", 15)} Editar um vídeo gravado</button>` : ""}<button class="btn pri ${KIT.key(p) === "ian" && tb[0] === "reels" ? "" : "r"}" data-new="" data-f="${tb[2][0]}">${ic("plus", 16)} Novo</button></div>
      <div class="gal ${tb[0]}">${open.map(card).join("") || `<p class="none">Nada em andamento aqui. Toque em Novo para começar.</p>`}</div>
      ${pub.length ? `<h2 class="sub">Já publicados</h2><div class="gal small ${tb[0]}">${pub.map(card).join("")}</div>` : ""}</div>`;
  };

  // ---------- PEÇA (editor) ----------
  const X = () => S.posts.find((x) => x.id === S.id);
  V.peca = () => {
    const x = X(); if (!x) { S.view = "criar"; return V.criar(); }
    const vid = App.kindOf(x) === "video"; if (S.ptabFor !== x.id) { S.ptabFor = x.id; S.ptab = vid ? "fino" : "editar"; S.sl = 0; ED.reset(); }
    return `<div class="ed ${vid ? "vid" : "art"}">
      <div class="eh"><button class="round" data-go="criar" aria-label="Voltar">${ic("back", 17)}</button><input class="et" id="e-title" value="${e(x.title)}" aria-label="Nome do conteúdo">
        <span class="save" role="status">Salvo</span>
        <label class="pick"><span class="sr">Formato</span><select id="e-format">${Object.entries(M.FORMATS).map(([k, f]) => `<option value="${k}" ${k === x.format ? "selected" : ""}>${f.label}</option>`).join("")}</select></label>
        <label class="pick"><span class="sr">Data</span><input type="date" id="e-date" value="${e(x.date || "")}"></label>
        <label class="pick"><span class="sr">Etapa</span><select id="e-status">${Object.entries(M.STATUS).map(([k, s]) => `<option value="${k}" ${k === x.status ? "selected" : ""}>${k === "edicao" ? "Produzindo" : k === "ideia" ? "Ideia" : s.label}</option>`).join("")}</select></label>
        ${velha(x) ? `<button class="btn" data-act="manda">${ic("refresh", 15)} Atualizar para o cliente</button>` : ""}${vid ? `<button class="btn" data-act="tele">${ic("play", 15)} Teleprompter</button>` : ""}<button class="btn" data-act="baixar">${ic("arrowDown", 16)} Baixar${vid ? " capa" : ""}</button>
        <button class="round" data-act="apagar" aria-label="Apagar conteúdo">${ic("trash", 16)}</button></div>
      ${vid ? edVid(x) : edArt(x)}</div>`;
  };
  // arte que o cliente vê na aprovação do portal
  const sinal = (x) => hash(JSON.stringify(App.kindOf(x) === "video" ? (App.capaOf(x) || {}).els : App.slidesOf(x).map((s) => [s.bg, s.els])));
  const velha = (x) => /aprovacao|ajuste/.test(x.status) && (x.media || []).length && x.media[0].est && x.media[0].est !== sinal(x);
  const manda = async (x) => {
    if (App.B.demo || (x.media || []).some((m) => !m.est)) return {}; const l = App.kindOf(x) === "video" ? [App.capaOf(x)].filter(Boolean) : App.slidesOf(x); if (!l.length) return {}; const arte = App.kindOf(x) === "video" ? { parts: Object.assign({}, x.parts, { capa: l[0] }) } : slidesPatch(x, l); Object.assign(x, arte);
    const velhos = x.status !== "ajuste" ? (x.media || []).map((m) => m.path) : [], sg = sinal(x), media = []; for (let i = 0; i < l.length; i++) { const c = document.createElement("canvas"); await A.render(c, l[i], null, App.info(x, i, l.length), 1080); const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", .92)); media.push({ path: await App.B.upload(x.project_id, new File([b], `slide-${i + 1}.jpg`, { type: "image/jpeg" })), type: "image", est: sg }); }
    const o = Object.assign({}, arte, { media }); if (velhos.length && App.B.apaga) App.B.apaga(velhos).catch(() => {}); if (x.status === "ajuste" && (x.media || []).length) o.versions = [...(x.versions || []), { at: new Date().toISOString(), media: x.media, caption: x.caption || "", video_link: x.video_link || "" }]; return o;
  };
  const probs = (x) => FINO.check(x, App.projOf(x));
  const tabs = (l, x) => { const n = probs(x).bad.length; return `<div class="pt" role="tablist">${l.map(([k, t]) => `<button role="tab" data-ptab="${k}" aria-selected="${S.ptab === k}">${t}${k === "fino" ? `<i class="cnt ${n ? "" : "zero"}">${n || "ok"}</i>` : ""}</button>`).join("")}</div>`; };
  const pFino = (x) => { const r = probs(x); return `<div class="fino">${r.bad.length ? `<ul class="bad">${r.bad.map((b) => `<li>${b.at != null ? `<button data-at="${b.at}">${e(b.bad)}</button>` : e(b.bad)}</li>`).join("")}</ul><button class="btn pri wide" data-act="ia-fix">${ic("sparkle", 16)} Corrigir só esses pontos</button>` : `<p class="allok">Passou no pente fino.</p>`}<ul class="good">${r.ok.map((o) => `<li>${ic("check", 15)}${e(o)}</li>`).join("")}</ul></div>`; };
  const pLeg = (x) => `<label class="fl"><span>Legenda</span><textarea id="e-caption" rows="13" placeholder="A legenda do post">${e(x.caption || "")}</textarea></label><button class="btn wide" data-act="copy-leg">${ic("copy", 15)} Copiar legenda</button>`;
  const kindM = (x) => (App.kindOf(x) === "video" ? "video" : x.format === "caixinha" ? "caixinha" : x.format === "carrossel" ? "carrossel" : "post");
  const modelos = (x) => { const p = App.projOf(x), s = curSlide(x), l = KIT.list(p, kindM(x)); return `<button class="btn wide" data-act="galeria">${ic("image", 16)} Ver em tamanho grande</button>${KIT.GRUPOS.map((g) => { const q = l.filter(([, m]) => grupo(m) === g); return q.length ? `<h3 class="mh3">${g}</h3><div class="tpls">${q.map(([k, m]) => `<button data-tpl="${k}" aria-pressed="${s.tpl === k}" aria-label="${e(m.nome)}"><canvas data-tp="${k}"></canvas><small>${e(m.nome)}</small></button>`).join("")}</div>` : ""; }).join("")}<p class="hint">Trocar o modelo mantém os textos e a foto.</p>`; };
  const vazio = (x) => { const p = App.projOf(x), kit = KIT.of(p), ph = BR.of(p).photos; return KIT.make(p, x.format === "caixinha" ? "caixinha" : x.format === "post" && kit.salmo ? "salmo" : kit.padrao.capa, { titulo: "", corpo: "", foto: ph[0] || "" }); };
  const frame = (x, s) => { const H = A.H(s, { tall: App.kindOf(x) === "video" }); return `<div class="frame" style="aspect-ratio:1080/${H};--ar:${1080 / H}"><canvas id="cv" tabindex="0" aria-label="Arte, clique em qualquer elemento para editar"></canvas><div id="ov"></div></div>`; };
  const ur = () => `<div class="ur"><button class="round" data-act="undo" aria-label="Desfazer" title="Desfazer">${ic("undo", 16)}</button><button class="round" data-act="redo" aria-label="Refazer" title="Refazer">${ic("redo", 16)}</button></div>`;
  const edArt = (x) => {
    let sl = App.slidesOf(x); if (!sl.length || sl.some((q, i) => !((x.parts || {}).slides || [])[i] || !x.parts.slides[i].els || q !== x.parts.slides[i])) { if (!sl.length) sl = [vazio(x)]; Object.assign(x, slidesPatch(x, sl)); }
    S.sl = Math.min(S.sl, sl.length - 1); const s = sl[S.sl], many = x.format === "carrossel" || sl.length > 1;
    const body = S.ptab === "modelos" ? modelos(x) : S.ptab === "legenda" ? pLeg(x) : S.ptab === "fino" ? pFino(x) : ED.html();
    return `<div class="stage"><div id="abar">${ED.bar()}</div>${frame(x, s)}${ur()}${many ? `<button class="round sn p" data-act="prev" aria-label="Slide anterior" ${S.sl ? "" : "disabled"}>${ic("back", 18)}</button><button class="round sn n" data-act="next" aria-label="Próximo slide" ${S.sl < sl.length - 1 ? "" : "disabled"}>${ic("next", 18)}</button>` : ""}</div>
      ${many ? `<div class="film">${sl.map((q, i) => `<button data-sl="${i}" draggable="true" aria-current="${i === S.sl}" aria-label="Slide ${i + 1}" style="aspect-ratio:1080/${A.H(q)}"><canvas data-fs="${i}"></canvas><i>${i + 1}</i></button>`).join("")}<button class="fadd" data-act="add-slide" aria-label="Adicionar slide">${ic("plus", 18)}</button><button class="round fdel" data-act="dup-slide" aria-label="Duplicar slide ${S.sl + 1}">${ic("copy", 15)}</button>${sl.length > 1 ? `<button class="round fdel" data-act="del-slide" aria-label="Apagar slide ${S.sl + 1}">${ic("trash", 15)}</button>` : ""}</div>` : ""}
      <aside class="panel">${tabs([["editar", "Editar"], ["modelos", "Modelos"], ["legenda", "Legenda"], ["fino", "Pente fino"]], x)}<div class="pb">${body}</div></aside>`;
  };
  const ritmo = (x) => {
    const bl = App.blocosOf(x), lim = (((App.projOf(x).settings || {}).checks) || {}).maxSecs || 90, tot = bl.reduce((s, b) => s + FINO.secs(b.t), 0), span = Math.max(tot, lim * 1.08);
    return `<div class="rt"><b>${tot} segundos</b><span>${bl.filter((b) => b.hook).length} ganchos marcados, limite de ${lim} segundos</span></div><div class="rb" style="--lim:${(lim / span) * 100}%">${bl.map((b, i) => `<button data-at="${i}" class="${b.hook ? "hk" : ""}" style="width:${(FINO.secs(b.t) / span) * 100}%" aria-label="Trecho ${i + 1}, ${FINO.secs(b.t)} segundos"></button>`).join("")}</div>`;
  };
  const edVid = (x) => {
    const p = App.projOf(x), P = x.parts || {}, bl = App.blocosOf(x); let s = App.capaOf(x), at = 0; if (!s) s = KIT.norm({ titulo: x.title, foto: BR.of(p).photos[0] || "" }, p, { tall: 1 }); if (!P.capa || !P.capa.els) x.parts = Object.assign({}, x.parts, { capa: s });
    const list = bl.length ? bl : [{ t: "", hook: true }];
    const body = S.ptab === "editar" ? ED.html() : S.ptab === "modelos" ? modelos(x) : S.ptab === "legenda" ? pLeg(x)
      : S.ptab === "gravar" ? `<label class="fl"><span>Como gravar</span><textarea data-part="gravacao" rows="6" placeholder="Enquadramento, luz, roupa, tom de voz">${e(P.gravacao || "")}</textarea></label><label class="fl"><span>Como editar</span><textarea data-part="edicao" rows="6" placeholder="Cortes, texto na tela, imagens de preenchimento">${e(P.edicao || "")}</textarea></label>` : pFino(x);
    return `<div class="phone">${S.ptab === "editar" ? `<div id="abar">${ED.bar()}</div>` : ""}${frame(x, s)}${ur()}${KIT.key(p) === "ian" && CORTE.ok ? `<button class="btn pri wide" data-act="corte">${ic("play", 15)} Editar o vídeo gravado</button>` : ""}</div>
      <div class="script"><div id="ritmo">${ritmo(x)}</div><div class="bls">${list.map((b, i) => { const t0 = at; at += FINO.secs(b.t); return `<div class="bl ${b.hook ? "hk" : ""}" data-b="${i}"><button class="hkb" data-hook="${i}" aria-pressed="${!!b.hook}" title="Marcar como gancho">${b.hook ? "Gancho" : `${Math.floor(t0 / 60)}:${String(t0 % 60).padStart(2, "0")}`}</button><textarea data-bl="${i}" rows="1" aria-label="Trecho ${i + 1}" placeholder="${i ? "Continue a fala" : "A primeira frase, que faz a pessoa parar"}">${e(b.t)}</textarea></div>`; }).join("")}</div>
        <div class="sb"><button class="btn" data-act="add-bl">${ic("plus", 15)} Trecho</button><button class="btn" data-act="ia-hooks">${ic("sparkle", 16)} 5 aberturas novas</button><button class="btn" data-act="ia-write">${ic("sparkle", 16)} ${bl.length ? "Escrever outra versão" : "Escrever o roteiro"}</button></div></div>
      <aside class="panel">${tabs([["fino", "Pente fino"], ["editar", "Capa"], ["modelos", "Modelos"], ["gravar", "Gravação"], ["legenda", "Legenda"]], x)}<div class="pb">${body}</div></aside>`;
  };

  // ---------- RESULTADOS ----------
  const k = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " mi" : n >= 1e4 ? Math.round(n / 1e3) + " mil" : U.num(Math.round(n)));
  const vez = (r) => r.toFixed(1).replace(".", ",");
  V.resultados = () => {
    const p = App.cur(), r = App.ranked(p), g = (n) => r.filter((z) => z.group === n), falta = content(p).filter((x) => x.status === "publicado" && !(x.parts || {}).numeros).sort((a, z) => byDate(z, a));
    if (r.length < 3) return `<div class="page"><div class="ph"><h1>Resultados</h1></div><div class="emptyr"><h2>Faltam números para comparar</h2><p>Coloque as visualizações de pelo menos 3 posts publicados e a leitura aparece aqui.</p><button class="btn pri" data-act="nums">Colocar números</button></div></div>`;
    const best = r[0], sum = (f) => r.reduce((s, z) => s + (+z.n[f] || 0), 0), views = sum("views"), ab = g("abertura")[0], ex = r.some((z) => z.n.exemplo);
    const col = (t, sub, l, act, lab) => `<section class="rc"><h2>${t}</h2><p>${sub}</p>${l.map((z) => `<div class="rr"><button data-open="${z.x.id}" aria-label="${e("Abrir " + z.x.title)}">${thumb(z.x)}</button><div><b>${e(z.x.title)}</b><span>${k(+z.n.views)} visualizações</span><span>${z.group === "abertura" ? `${vez(z.lift)} vezes a interação normal` : `${vez(z.ratio)} vezes o normal`}</span>${lab ? `<button class="lnk" data-like="${z.x.id}" data-w="${act}">${lab}</button>` : ""}</div></div>`).join("") || `<p class="none">Nenhum post aqui agora.</p>`}</section>`;
    return `<div class="page res"><div class="ph"><h1>Resultados</h1>${ex ? `<small class="exm">Números de exemplo</small>` : ""}<button class="btn r" data-act="nums">${ic("edit", 15)} Colocar números${falta.length ? ` (${falta.length} sem)` : ""}</button></div>
      <section class="find"><button data-open="${best.x.id}" aria-label="${e("Abrir " + best.x.title)}">${thumb(best.x)}</button><div><h2>“${e(best.x.title)}” teve ${vez(best.ratio)} vezes o alcance de um post normal do perfil.</h2><p>${ab ? `“${e(ab.x.title)}” prendeu quem viu, só que pouca gente chegou nele. Vale fazer de novo com outra abertura.` : "Vale criar o próximo com o mesmo tipo de abertura."}</p><div class="fa"><button class="btn pri" data-like="${best.x.id}" data-w="repetir">Criar outro nessa linha</button>${ab ? `<button class="btn" data-like="${ab.x.id}" data-w="abertura">Refazer a abertura</button>` : ""}</div>
      <dl><div><dt>Visualizações</dt><dd>${k(views)}</dd></div><div><dt>Um post normal</dt><dd>${k(med(r.map((z) => +z.n.views)))}</dd></div><div><dt>Salvos</dt><dd>${k(sum("saves"))}</dd></div><div><dt>Envios</dt><dd>${k(sum("shares"))}</dd></div></dl></div></section>
      <div class="rcs">${col("Repetir", "Chegou em mais gente que o normal", g("repetir"), "repetir", "Criar outro nessa linha")}${col("Mudar a abertura", "Quem viu gostou, mas pouca gente viu", g("abertura"), "abertura", "Refazer a abertura")}${col("Deixar de lado", "Pouco alcance e pouca reação", g("deixar"), "", "")}</div></div>`;
  };

  // ---------- MARCA ----------
  V.marca = () => {
    const p = App.cur(), b = BR.of(p), m = (p.settings || {}).marca || {}, ks = Object.values(App.MARCA).flatMap((g) => Object.keys(g.campos)), done = ks.filter((z) => (m[z] || "").trim()).length, tb = S.mtab || "essencia", ch = (p.settings || {}).checks || {};
    const body = tb === "essencia" ? `<div class="mg">${Object.values(App.MARCA).map((g) => `<fieldset><legend>${g.nome}</legend>${Object.entries(g.campos).map(([z, l]) => `<label class="mf ${(m[z] || "").trim() ? "" : "vazio"}"><span>${l}</span><textarea data-marca="${z}" rows="1" placeholder="${PH[z]}">${e(m[z] || "")}</textarea></label>`).join("")}</fieldset>`).join("")}</div>`
      : tb === "visual" ? `<div class="mv"><div><div class="fl"><span>Cores</span><div class="cores">${[["accent", "Principal"], ["second", "Destaque"], ["ground", "Fundo"], ["paper", "Papel"], ["dark", "Escura"]].map(([z, l]) => `<label><input type="color" data-cor="${z}" value="${e(b[z])}"><small>${l}</small></label>`).join("")}</div></div>
          ${KIT.key(p) === "novo" ? `<div class="two"><label class="fl"><span>Fonte dos títulos</span><select data-br="display">${Object.keys(BR.FONTS).map((f) => `<option ${f === b.display ? "selected" : ""}>${f}</option>`).join("")}</select></label><label class="fl"><span>Fonte dos textos</span><select data-br="body">${Object.keys(BR.FONTS).map((f) => `<option ${f === b.body ? "selected" : ""}>${f}</option>`).join("")}</select></label></div>` : `<p class="hint">As artes seguem os modelos medidos nos posts deste perfil. Estas cores pintam a plataforma.</p>`}
          <div class="fl"><span>Fotos</span><div class="fotos lg">${b.photos.map((f) => `<div class="fo"><img src="${e(App.urlOf(f))}" alt=""><button data-hero="${e(f)}" aria-pressed="${b.hero === f}">${b.hero === f ? "Na abertura" : "Usar na abertura"}</button><button data-delfoto="${e(f)}" aria-label="Tirar foto">${ic("x", 13)}</button></div>`).join("")}<button class="addf" data-act="up-marca" aria-label="Enviar fotos">${ic("plus", 20)}</button></div></div></div>
          <div class="prev" aria-label="Como fica">${KIT.list(p, "carrossel").slice(0, 6).map(([k]) => `<canvas data-pv="${k}" style="aspect-ratio:1080/${KIT.of(p).H}"></canvas>`).join("")}</div></div>`
      : `<div class="mr"><label class="fl"><span>Regras de escrita</span><textarea id="m-rules" rows="10" placeholder="Uma regra por linha">${e((p.settings || {}).rules || "")}</textarea></label><div><label class="fl"><span>Palavras que a capa precisa ter</span><input data-chk="coverWords" value="${e((ch.coverWords || []).join(", "))}" placeholder="filho, mãe"></label><label class="fl"><span>Palavras proibidas</span><input data-chk="avoid" value="${e((ch.avoid || []).join(", "))}" placeholder="milagre, garantido"></label><label class="fl"><span>Tempo máximo do vídeo, em segundos</span><input type="number" min="15" max="180" data-chk="maxSecs" value="${ch.maxSecs || 90}"></label><p class="hint">O pente fino confere cada texto com essas regras enquanto você escreve.</p></div></div>`;
    const hero = b.hero && App.urlOf(b.hero);
    return `<div class="page marca"><div class="mh ${hero ? "" : "nophoto"}">${hero ? `<img src="${e(hero)}" alt="" style="object-position:${e(b.heroPos || "50% 30%")}">` : ""}<div><h1>${e(p.client_name)}</h1><p>${e(p.profession || "")}</p><p class="mq">${e(m.acredita || "Escreva aqui embaixo no que esta marca acredita.")}</p></div></div>
      <div class="ph"><div class="seg" role="tablist">${[["essencia", "Essência"], ["visual", "Visual"], ["regras", "Regras"]].map(([z, l]) => `<button role="tab" data-mtab="${z}" aria-selected="${tb === z}">${l}</button>`).join("")}</div><small id="mcount">${done} de ${ks.length} respostas guardadas</small><span class="save" role="status">Salvo</span></div>${body}</div>`;
  };

  V.estrategia = () => ESTR.html();
  V.corte = () => { const x = X(); return x ? CORTE.html(x) : V.criar(); };

  // ---------- desenhar canvases ----------
  const DPR = () => Math.min(2, devicePixelRatio || 1);
  const io = new IntersectionObserver((l) => l.forEach((n) => { if (!n.isIntersecting) return; io.unobserve(n.target); const cv = n.target, x = S.posts.find((z) => z.id === cv.dataset.cv), s = x && App.capaOf(x); if (s) A.render(cv, s, null, App.info(x), Math.max(120, cv.clientWidth * DPR())); }), { rootMargin: "300px" });
  const curSlide = (x) => (App.kindOf(x) === "video" ? App.capaOf(x) : App.slidesOf(x)[S.sl]) || KIT.norm({ titulo: "", corpo: "" }, App.projOf(x), { tall: App.kindOf(x) === "video" });
  const paintStage = async () => { const x = X(), cv = $("#cv"); if (!x || !cv) return; await A.render(cv, curSlide(x), null, App.info(x), Math.max(360, cv.clientWidth * DPR())); };
  const paintFilm = (only) => { const x = X(); if (!x) return; const sl = App.slidesOf(x); $$("[data-fs]").forEach((c) => { const i = +c.dataset.fs; if (only == null || only === i) sl[i] && A.render(c, sl[i], null, {}, 84 * DPR()); }); };
  const keep = (s) => ({ titulo: s.titulo, corpo: s.corpo, antes: /^(Exemplo:|E para mais|Mande a sua|Responder$|Faça sua|Compare$|deixa eu te contar|\d+$|Antes$|Depois$)/.test(s.antes || "") ? "" : s.antes, foto: KIT.foto(s) });
  const paintTpl = () => { const x = X(); if (!x) return; const p = App.projOf(x), s = curSlide(x), d = keep(s); if (!d.foto) d.foto = BR.of(p).photos[0]; $$("[data-tp]").forEach((c) => A.render(c, KIT.make(p, c.dataset.tp, d), null, {}, Math.max(120, c.clientWidth) * DPR())); };
  const io2 = new IntersectionObserver((l) => l.forEach((n) => { if (!n.isIntersecting) return; io2.unobserve(n.target); const c = n.target, p = App.cur(), m = KIT.of(p)[c.dataset.ex], ph = BR.of(p).photos; if (m) A.render(c, KIT.make(p, c.dataset.ex, Object.assign(KIT.ex(p, m), { foto: m.foto && !(KIT.key(p) === "ian" && /^(capa|fecho)$/.test(c.dataset.ex)) ? ph[hash(c.dataset.ex) % Math.min(3, ph.length || 1)] || "" : "" })), null, {}, Math.max(200, c.clientWidth) * DPR()); }), { rootMargin: "400px" });
  const paintPrev = () => { const p = App.cur(), b = BR.of(p), l = KIT.list(p, "carrossel"); $$("[data-pv]").forEach((c, i) => { const [k, m] = l[i % l.length]; A.render(c, KIT.make(p, k, { titulo: "O título deste modelo aparece *assim*", corpo: "O texto de apoio acompanha o título com um trecho em **negrito**", foto: b.photos[i % (b.photos.length || 1)] || "" }), null, {}, Math.max(200, c.clientWidth * DPR())); }); };
  const grow = (t) => { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; };

  App.render = (topo) => {
    const y = scrollY, f = document.activeElement && document.activeElement.id;
    document.body.dataset.view = S.view; $("#app").innerHTML = top() + `<main id="main">${V[S.view]()}</main>`;
    $$("canvas[data-cv]").forEach((c) => io.observe(c));
    if (S.view === "peca") { paintStage().then(() => ED.over()); paintFilm(); paintTpl(); }
    if (S.view === "corte") CORTE.mount(X());
    if (S.view === "marca") paintPrev(); $$("[data-ex]").forEach((c) => io2.observe(c));
    $$(".bl textarea,.mf textarea,.doc textarea").forEach(grow); if ($("#mic")) $("#mic").hidden = !App.mic;
    if ($("#idea-t")) $("#idea-t").value = S.draft || "";
    const hj = topo && innerWidth < 1241 && $(".week .hoje"); if (hj) hj.parentNode.scrollLeft = hj.offsetLeft - hj.parentNode.offsetLeft - 8; const cur = $(".film [aria-current=true]"); if (cur) cur.scrollIntoView({ block: "nearest", inline: "nearest" });
    scrollTo(0, topo ? 0 : y); if (!topo && f && $("#" + f)) $("#" + f).focus({ preventScroll: true });
  };
  const refreshFino = () => { const x = X(); if (!x) return; const n = probs(x).bad.length, c = $(".cnt"); if (c) { c.textContent = n || "ok"; c.classList.toggle("zero", !n); } if (S.ptab === "fino" && $(".panel .pb")) $(".panel .pb").innerHTML = pFino(x); if ($("#ritmo")) $("#ritmo").innerHTML = ritmo(x); };

  // ---------- janelas ----------
  let over = null, back = null;
  const closeOver = () => { if (over) { over.remove(); over = null; if (back && back.isConnected) back.focus(); } if (App.abort) { App.abort.abort(); App.abort = null; } };
  const openOver = (html, cls) => { const b = document.activeElement; closeOver(); back = b; over = document.createElement("div"); over.className = "over " + (cls || ""); over.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; over.addEventListener("mousedown", (ev) => { if (ev.target === over) closeOver(); }); document.body.append(over); const f = $("[autofocus]", over) || $("button,input,textarea", over); if (f) f.focus(); return over; };
  const say = App.say = (msg, undo) => { $$(".toast").forEach((t) => t.remove()); const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.append(msg); if (undo) { const b = document.createElement("button"); b.textContent = "Desfazer"; b.onclick = () => { t.remove(); undo(); }; t.append(b); } document.body.append(t); setTimeout(() => t.remove(), undo ? 7000 : 3600); };
  const noAI = (ex) => { openOver(`<h2>Pedido pronto para o Claude</h2><p>A escrita automática está desligada aqui. Copie este pedido, cole numa conversa do Claude e traga o texto de volta.</p><textarea readonly rows="9">${e(ex.prompt)}</textarea><div class="oa"><button class="btn" data-act="close">Fechar</button><button class="btn pri" data-act="copy-ped" autofocus>${ic("copy", 15)} Copiar pedido</button></div>`); };
  const working = (t) => openOver(`<div class="work"><i></i><h2>${t}</h2><p>Costuma levar de um a dois minutos. Pode deixar a página aberta.</p><button class="btn" data-act="close">Cancelar</button></div>`, "mini");
  // sem IA ligada: o pedido vai para o Claude e a resposta volta colada aqui
  IA.manual = (prompt, signal) => new Promise((ok, no) => {
    const sh = $(".sheet", over), antes = sh.innerHTML; over.classList.remove("mini");
    sh.innerHTML = `<h2>Escreva com o seu Claude</h2><ol class="pas"><li><span>Copie o pedido, que já leva as regras deste cliente.</span><button class="btn pri" id="m-cp">${ic("copy", 15)} Copiar pedido</button></li><li><span>Cole numa conversa do Claude e copie a resposta inteira.</span><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">Abrir o Claude</a></li><li><span>Cole a resposta aqui.</span><textarea id="m-rs" rows="6" aria-label="Resposta do Claude"></textarea><p class="err" id="m-er" role="alert"></p></li></ol><div class="oa"><button class="btn" data-act="close">Cancelar</button><button class="btn pri" id="m-ok">Usar a resposta</button></div>`;
    $("#m-cp").onclick = async (ev) => { const b = ev.currentTarget; try { await navigator.clipboard.writeText(prompt); b.textContent = "Pedido copiado"; } catch (x) { const t = $("#m-rs"); t.value = prompt; t.select(); $("#m-er").textContent = "Copie o texto selecionado e depois apague."; } };
    $("#m-ok").onclick = () => { const t = $("#m-rs").value; try { const a = t.indexOf("{"), z = t.lastIndexOf("}"); const o = JSON.parse(t.slice(a, z + 1)); sh.innerHTML = antes; ok(o); } catch (x) { $("#m-er").textContent = "A resposta está incompleta. Copie tudo, da primeira à última chave."; } };
    signal.addEventListener("abort", () => no(new Error("cancelado")));
  });
  IA.manual.pode = () => !!over;
  const runAI = async (msg, fn) => {
    working(msg); const ac = (App.abort = new AbortController());
    try { const r = await fn(ac.signal); if (ac.signal.aborted) return null; App.abort = null; closeOver(); return r; }
    catch (ex) { if (ac.signal.aborted) return null; App.abort = null; closeOver(); if (ex.off) noAI(ex); else say("Não consegui escrever agora, " + IA.why(ex) + "."); return null; }
  };
  const applyAI = (x, o) => {
    const b = BR.of(App.projOf(x)), p = { caption: String(o.legenda || x.caption || "") };
    if (o.titulo && /^(novo conteúdo|reels|carrossel|post|caixinha.*)$/i.test(x.title)) p.title = String(o.titulo);
    const pr = App.projOf(x), kit = KIT.of(pr), ph = b.photos;
    if (App.kindOf(x) === "video") { const bl = (o.blocos || []).map((z) => ({ t: String(z.t || "").replace(/\s+/g, " ").trim(), hook: !!z.hook })).filter((z) => z.t); if (!bl.length) throw new Error("vazio"); Object.assign(p, blocosPatch(x, bl)); if (o.gravacao) p.parts.gravacao = String(o.gravacao); if (o.edicao) p.parts.edicao = String(o.edicao); if (o.capa || !p.parts.capa) p.parts.capa = KIT.norm({ titulo: String(o.capa || p.title || x.title), tpl: (p.parts.capa || {}).tpl, foto: (p.parts.capa && KIT.foto(p.parts.capa)) || ph[hash(x.id) % (ph.length || 1)] || "" }, pr, { tall: 1 }); }
    else {
      const old = App.slidesOf(x), l = o.slides || []; if (!l.length) throw new Error("vazio"); let fi = hash(x.id);
      Object.assign(p, slidesPatch(x, l.map((z, i) => { const d = { titulo: String(z.titulo || ""), corpo: String(z.corpo || ""), antes: z.antes ? String(z.antes) : "" }, m = kit[z.modelo] && !kit[z.modelo].tall ? z.modelo : x.format === "caixinha" ? "caixinha" : x.format === "carrossel" ? (i === 0 ? kit.padrao.capa : i === l.length - 1 ? kit.padrao.fim : kit.padrao.meio[(i - 1) % kit.padrao.meio.length]) : (old[i] && kit[old[i].tpl] ? old[i].tpl : kit.salmo ? "salmo" : kit.padrao.capa); if (kit[m].foto) d.foto = (old[i] && KIT.foto(old[i])) || ph[(kit[m].pb ? 0 : fi++) % (ph.length || 1)] || ""; if (KIT.key(pr) === "ian" && /capa$|fecho/.test(m) && !(old[i] && KIT.foto(old[i]))) d.foto = ""; return KIT.make(pr, m, d); })));
    }
    App.patch(x, p);
  };
  const writeFull = async (x, idea) => { const o = await runAI("Escrevendo na voz de " + e(App.short(App.projOf(x))), (sg) => IA.write(App.projOf(x), x, idea || x.notes, sg, (t) => { const h = $(".work h2", over); if (h) h.textContent = t; })); if (o) { const keep = U.clone({ title: x.title, script: x.script, caption: x.caption, parts: x.parts }); try { applyAI(x, o); App.render(); say("Texto novo no lugar.", () => { App.patch(x, keep); App.render(); }); } catch (ex) { say("A resposta veio incompleta. Tente de novo."); } } };
  const newDlg = (o) => {
    const f = o.f || "reels";
    openOver(`<h2>Novo conteúdo para ${e(App.short(S.projects.find((p) => p.id === o.proj) || App.cur()))}</h2><form id="new"><input type="hidden" name="proj" value="${e(o.proj || App.cur().id)}"><div class="fmts">${["reels", "react", "carrossel", "caixinha", "pessoal", "post"].map((z) => `<label><input type="radio" name="f" value="${z}" ${z === f ? "checked" : ""}><span>${ic(M.FORMATS[z].video ? "play" : z === "carrossel" ? "layers" : z === "caixinha" ? "message" : "image", 18)}${M.fmtLabel(z)}</span></label>`).join("")}</div><label class="fl"><span>Sobre o que é</span><input name="t" autofocus placeholder="O tema em poucas palavras"></label><label class="fl"><span>Data</span><input type="date" name="d" value="${e(o.d || "")}"></label><div class="oa"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn pri">Criar</button></div></form>`);
  };
  const like = async (x, how) => {
    const p = App.projOf(x), v = App.kindOf(x) === "video";
    if (how === "abertura") { const parts = U.clone(x.parts || {}); delete parts.numeros; const n = await create({ project_id: p.id, format: x.format, title: x.title + ", nova abertura", script: x.script, caption: x.caption, parts, notes: `Mesmo conteúdo de "${x.title}", com outra abertura.` }); App.go("peca", n.id); say("Cópia criada. Agora troque a primeira frase."); return; }
    const hook = v ? (App.blocosOf(x)[0] || {}).t || A.strip((App.capaOf(x) || {}).titulo) : A.strip((App.capaOf(x) || {}).titulo);
    S.draft = `Na linha de "${x.title}", que foi muito bem. O gancho era: ${hook}`; S.fmt = x.format === "react" ? "reels" : x.format; App.go("inicio"); setTimeout(() => { const t = $("#idea-t"); if (t) { t.value = S.draft; t.focus(); } setFmt(S.fmt); }, 0);
  };
  const setFmt = (f) => { S.fmt = f; $$("[data-fmt]").forEach((b) => b.setAttribute("aria-checked", b.dataset.fmt === f)); };
  const paths = async (idea, fmt) => {
    const p = App.cur(); const r = await runAI("Procurando 3 caminhos para essa ideia", (sg) => IA.paths(p, idea, fmt, sg)); if (!r) return;
    const l = (r.caminhos || []).slice(0, 3).map((c) => ({ format: M.FORMATS[c.format] ? c.format : fmt === "auto" ? "reels" : fmt, titulo: String(c.titulo || ""), gancho: String(c.gancho || ""), motivo: String(c.motivo || ""), idea })); if (!l.length) return say("A resposta veio vazia. Tente de novo.");
    S.paths = l; openOver(`<h2>Três caminhos para a sua ideia</h2><div class="paths">${l.map((c, i) => `<button data-path="${i}"><em>${e(M.fmtLabel(c.format))}</em><b>${e(c.gancho)}</b><span>${e(c.motivo)}</span><i>Escrever este</i></button>`).join("")}</div><div class="oa"><button class="btn" data-act="save-paths">Guardar os 3 como ideias</button><button class="btn" data-act="close">Fechar</button></div>`, "wide");
  };

  // ---------- baixar ----------
  const blobOf = (x, s, i, n) => new Promise(async (ok, no) => { const c = document.createElement("canvas"); await A.render(c, s, null, App.info(x, i, n), 1080); c.toBlob((b) => (b ? ok(b) : no(new Error("imagem"))), "image/png"); });
  const slug = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, " ").trim().slice(0, 60) || "conteudo";
  const save = async (name, blob) => { if (App.dl) { await App.dl.save({ filename: name, data: blob }); return; } const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); };
  const baixar = async () => {
    const x = X(), sl = App.kindOf(x) === "video" ? [curSlide(x)] : App.slidesOf(x); if (!sl.length) return say("Ainda não tem nada para baixar.");
    try { const bl = []; for (let i = 0; i < sl.length; i++) bl.push({ name: `${slug(x.title)} ${String(i + 1).padStart(2, "0")}.png`, blob: await blobOf(x, sl[i], i, sl.length) }); if (bl.length === 1) await save(`${slug(x.title)}.png`, bl[0].blob); else await save(`${slug(x.title)}.zip`, await A.zip(bl)); say(bl.length > 1 ? `${bl.length} slides prontos, no tamanho em que você posta.` : "Imagem pronta."); }
    catch (ex) { if (ex && ex.code === "declined") return; say("Não consegui baixar por aqui. Tente abrir a página no computador."); }
  };

  // ---------- teleprompter ----------
  const tele = () => {
    const x = X(), t = M.speechText(x); if (!t.trim()) return say("Escreva o roteiro primeiro."); let on = false, sp = 46, last = 0, raf;
    const o = openOver(`<div class="tp"><div class="tx">${App.blocosOf(x).map((b) => `<p>${e(b.t)}</p>`).join("")}</div><div class="tc"><button class="btn pri" id="tp-go">Começar</button><label>Velocidade <input type="range" id="tp-sp" min="18" max="110" value="46"></label><label class="ck"><input type="checkbox" id="tp-m"> Espelhar</label><button class="btn" data-act="close">Fechar</button></div></div>`, "full"), box = $(".tx", o); let y = 0;
    const step = (n) => { if (!o.isConnected) return cancelAnimationFrame(raf); if (on) { y += ((n - last) / 1000) * sp; box.scrollTop = y; } last = n; raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step);
    $("#tp-go", o).onclick = (ev) => { on = !on; y = box.scrollTop; ev.target.textContent = on ? "Pausar" : "Continuar"; }; $("#tp-sp", o).oninput = (ev) => { sp = +ev.target.value; }; $("#tp-m", o).onchange = (ev) => box.classList.toggle("mir", ev.target.checked);
  };

  // ---------- ações ----------
  const editSlides = (fn) => { const x = X(), sl = U.clone(App.slidesOf(x)); if (!sl.length) sl.push(vazio(x)); fn(sl, x); App.patch(x, slidesPatch(x, sl)); };
  const setSlide = (fn) => { const x = X(); if (App.kindOf(x) === "video") { const c = U.clone(curSlide(x)); fn(c); App.patch(x, { parts: Object.assign({}, x.parts, { capa: c }) }); } else editSlides((sl) => fn(sl[S.sl])); };
  const editBl = (fn) => { const x = X(), bl = U.clone(App.blocosOf(x)); if (!bl.length) bl.push({ t: "", hook: true }); const r = fn(bl) || bl; App.patch(x, blocosPatch(x, r.filter((b) => b.t.trim() || r.length === 1))); };
  const ACT = {
    close: closeOver, "sem-pacote": () => abre(), manda: async (b) => { const x = X(); b.disabled = true; say("Preparando a arte para o cliente."); try { App.patch(x, Object.assign(await manda(x), { status: "aprovacao" })); App.render(); say("Arte nova na aprovação do portal."); } catch (er) { b.disabled = false; say("Não consegui enviar a arte. Tente de novo."); } }, theme: () => { const t = isDark() ? "light" : "dark"; document.documentElement.dataset.theme = t; store.set("estudio-tema", t); },
    switch: (b) => { openOver(`<div class="sws">${S.projects.filter((p) => !p.archived).map((p) => { const c = BR.of(p), h = c.hero && App.urlOf(c.hero); return `<button data-space="${p.id}" aria-current="${p.id === App.cur().id}" style="--a:${e(c.accent)};--g:${e(c.ground)};--t:${e(BR.on(c.accent, "#FFFFFF", c.dark))}">${h ? `<img src="${e(h)}" alt="" style="object-position:${e(c.heroPos)}">` : `<canvas data-sw="${p.id}"></canvas>`}<span><b>${e(p.client_name)}</b><small>${e(p.profession || "")}</small></span></button>`; }).join("")}</div>${!App.B.demo && IA.key ? `<label class="fl iam"><span>Escrita da IA</span><select id="ia-modo"><option value="groq" ${IA.mode === "groq" ? "selected" : ""}>Automática, pelo Groq</option><option value="claude" ${IA.mode === "off" ? "selected" : ""}>Pelo meu Claude, copiando e colando</option></select></label>` : ""}<div class="oa"><button class="btn" data-act="novo-perfil">${ic("plus", 15)} Novo cliente</button><button class="btn" data-act="close">Fechar</button></div>`, "wide"); $$("[data-sw]").forEach((c) => { const p = S.projects.find((z) => z.id === c.dataset.sw), m = ((p.settings || {}).marca || {}); A.render(c, KIT.make(p, "texto", { titulo: m.acredita || p.client_name, corpo: "" }), null, {}, 700); }); },
    "novo-perfil": () => openOver(`<h2>Novo cliente</h2><form id="perfil"><label class="fl"><span>Nome</span><input name="n" required autofocus placeholder="Dra. Ana Lima"></label><label class="fl"><span>Profissão</span><input name="p" placeholder="Dentista"></label><label class="fl"><span>Cor da marca</span><input type="color" name="c" value="#2F6F73"></label><p class="hint">Fundo, papel e tons escuros nascem dessa cor. Depois você troca tudo em Marca.</p><div class="oa"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn pri">Criar cliente</button></div></form>`),
    mic: async () => { if (!App.mic) return; const b = $("#mic"); if (App.micOn) return App.mic.stop(); try { await App.mic.start(); } catch (ex) { b.classList.remove("on"); App.micOn = false; if (ex && ex.code === "not_granted") { App.mic = null; b.hidden = true; } else say("Não consegui ligar o microfone."); } },
    prev: () => { S.sl = Math.max(0, S.sl - 1); ED.sel = null; App.render(); }, next: () => { S.sl++; ED.sel = null; App.render(); },
    "add-slide": () => { editSlides((sl, x) => { const p = App.projOf(x), kit = KIT.of(p); sl.splice(S.sl + 1, 0, KIT.make(p, x.format === "caixinha" ? "caixinha" : kit.padrao.meio[S.sl % kit.padrao.meio.length], { titulo: "Escreva a ideia deste slide", corpo: "Texto de apoio em uma ou duas frases", foto: BR.of(p).photos[0] || "" })); }); S.sl++; S.ptab = "editar"; ED.sel = null; App.render(); },
    "dup-slide": () => { editSlides((sl) => sl.splice(S.sl + 1, 0, U.clone(sl[S.sl]))); S.sl++; App.render(); say("Slide duplicado."); },
    galeria: () => { const x = X(), p = App.projOf(x), l = KIT.list(p, kindM(x)), s = curSlide(x), kit = KIT.of(p); openOver(`<div class="gt"><h2>Escolha o modelo</h2><button class="round" data-act="close" aria-label="Fechar">${ic("x", 16)}</button></div>${KIT.GRUPOS.map((g) => { const q = l.filter(([, m]) => grupo(m) === g); return q.length ? `<h3 class="mh3">${g}</h3><div class="mgl">${q.map(([k, m]) => `<button data-tpl="${k}" aria-pressed="${s.tpl === k}"><canvas data-tp="${k}" style="aspect-ratio:1080/${m.tall ? 1920 : m.H || kit.H}"></canvas><small>${e(m.nome)}</small></button>`).join("")}</div>` : ""; }).join("")}`, "wide gal2"); paintTpl(); },
    corte: () => App.go("corte", S.id),
    bruto: () => { const l = content(App.cur()).filter((x) => x.format === "reels" && x.status !== "publicado").sort(byDate); openOver(`<h2>De qual conteúdo é esta gravação?</h2><p>Com o roteiro ligado, eu acerto mais nos cortes e na legenda.</p><div class="dl">${l.map((x) => `<button data-corte="${x.id}"><b>${e(x.title)}</b><small>${App.blocosOf(x).length ? "Com roteiro" : "Sem roteiro"}</small></button>`).join("")}<button data-corte=""><b>É um vídeo sem roteiro</b></button></div><div class="oa"><button class="btn" data-act="close">Fechar</button></div>`); },
    "del-slide": () => { const x = X(), keep = U.clone(x.parts), at = S.sl; editSlides((sl) => sl.splice(S.sl, 1)); S.sl = Math.max(0, S.sl - 1); App.render(); say("Slide apagado.", () => { App.patch(x, { parts: keep }); S.sl = at; App.render(); }); },
    "add-bl": () => { const x = X(), bl = U.clone(App.blocosOf(x)); bl.push({ t: "Novo trecho", hook: false }); App.patch(x, blocosPatch(x, bl)); App.render(); const t = $$(".bl textarea").pop(); t.focus(); t.select(); },
    "ia-write": () => writeFull(X()), "ia-hooks": async () => { const x = X(); if (!App.blocosOf(x).length) return say("Escreva o roteiro primeiro."); const r = await runAI("Escrevendo 5 aberturas", (sg) => IA.hooks(App.projOf(x), x, sg)); if (!r) return; S.hooks = (r.ganchos || []).map(String).slice(0, 5); openOver(`<h2>Escolha a abertura</h2><div class="hks">${[(App.blocosOf(x)[0] || {}).t, ...S.hooks].map((h, i) => `<button data-hookp="${i - 1}"><small>${i ? "" : "Atual"}</small>${e(h)}</button>`).join("")}</div><div class="oa"><button class="btn" data-act="close">Manter a atual</button></div>`, "wide"); },
    "ia-fix": async () => { const x = X(), pb = probs(x).bad, o = await runAI("Corrigindo só o que o pente fino achou", (sg) => IA.fix(App.projOf(x), x, pb, sg)); if (!o) return; const keep = U.clone({ script: x.script, caption: x.caption, parts: x.parts }); try { const n = App.slidesOf(x).length; if (App.kindOf(x) === "art") { if ((o.slides || []).length !== n) throw 0; const sl = U.clone(App.slidesOf(x)); sl.forEach((q, i) => { const m = KIT.make(App.projOf(x), q.tpl, { titulo: String(o.slides[i].titulo || q.titulo), corpo: String(o.slides[i].corpo || q.corpo), antes: q.antes, foto: KIT.foto(q) }); ["titulo", "corpo"].forEach((k) => { const a = q.els.filter((z) => z.role === k), b2 = m.els.filter((z) => z.role === k); a.forEach((z, j) => { if (b2[j]) z.text = b2[j].text; }); }); KIT.sync(q); }); App.patch(x, slidesPatch(x, sl)); App.render(); say("Corrigido.", () => { App.patch(x, keep); App.render(); }); return; } if (App.kindOf(x) === "art" && (o.slides || []).length !== n && !pb.some((b) => /ideal fica entre/.test(b.bad))) throw 0; applyAI(x, o); App.render(); say("Corrigido.", () => { App.patch(x, keep); App.render(); }); } catch (ex) { say("A resposta veio incompleta e o seu texto ficou como estava."); } },
    "up-marca": async () => { const p = App.cur(), l = await upload(p); if (l.length && !BR.of(p).hero) setBrand(p, { hero: l[0] }); if (l.length) { BR.apply(BR.of(p)); App.render(); } },
    baixar, tele, "copy-leg": async () => { try { await navigator.clipboard.writeText(X().caption || ""); say("Legenda copiada."); } catch (ex) { say("Selecione o texto e copie manualmente."); } },
    "copy-ped": async () => { const t = $("textarea", over); try { await navigator.clipboard.writeText(t.value); closeOver(); say("Pedido copiado."); } catch (ex) { t.select(); } },
    apagar: async () => { const x = X(), keep = U.clone(x); pend.delete(x.id); await App.B.deletePost(x.id); S.posts = S.posts.filter((z) => z.id !== x.id); App.go("criar"); say("Conteúdo apagado.", async () => { delete keep.id; await create(keep); App.render(); }); },
    "save-paths": async () => { const p = App.cur(); for (const c of S.paths) await create({ project_id: p.id, format: c.format, title: c.titulo || c.gancho, notes: `${c.gancho}\n${c.motivo}` }); closeOver(); S.week = 0; App.go("agenda"); say("As 3 ideias estão na bandeja, é só arrastar para um dia."); },
    nums: () => { const l = content(App.cur()).filter((x) => x.status === "publicado").sort((a, z) => byDate(z, a)).slice(0, 14); if (!l.length) return say("Marque um conteúdo como publicado primeiro."); openOver(`<h2>Números dos publicados</h2><form id="nums"><div class="nt2"><div class="nh"><span>Conteúdo</span>${["Visualizações", "Curtidas", "Comentários", "Salvos", "Envios"].map((z) => `<span>${z}</span>`).join("")}</div>${l.map((x) => { const n = (x.parts || {}).numeros || {}; return `<div class="nr" data-nx="${x.id}"><b>${e(x.title)}<small>${U.fmtDate(x.date)}</small></b>${[["views", "Visualizações"], ["likes", "Curtidas"], ["comments", "Comentários"], ["saves", "Salvos"], ["shares", "Envios"]].map(([z, lb]) => `<input inputmode="numeric" name="${z}" aria-label="${lb}" placeholder="${lb}" value="${n[z] != null ? n[z] : ""}">`).join("")}</div>`; }).join("")}</div><div class="oa"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn pri">Salvar números</button></div></form>`, "wide"); }
  };
  Object.assign(ACT, ED.ACT); Object.assign(App, { X, ACT, curSlide, setSlide, paintStage, paintFilm, refreshFino, upload, runAI, openOver, closeOver, create, save, slug, blocosPatch, slidesPatch, queueFlush: flush });
  document.addEventListener("click", async (ev) => {
    const t = ev.target.closest("[data-act],[data-go],[data-open],[data-space],[data-new],[data-mode],[data-week],[data-tab],[data-ptab],[data-mtab],[data-sl],[data-tpl],[data-foto],[data-at],[data-hook],[data-like],[data-path],[data-corte],[data-hookp],[data-hero],[data-delfoto],[data-fmt],[data-hi],[data-de]"); if (!t) return; const d = t.dataset;
    if (d.act) return ACT[d.act] && ACT[d.act](t);
    if (d.go) return App.go(d.go);
    if (d.corte != null) { let id = d.corte; closeOver(); if (!id) id = (await create({ project_id: App.cur().id, format: "reels", title: "Vídeo novo", date: null })).id; return App.go("corte", id); }
    if (d.open) { const x = S.posts.find((z) => z.id === d.open); if (x.project_id !== S.space) { S.space = x.project_id; store.set("estudio-espaco", S.space); BR.apply(BR.of(App.cur())); } return App.go("peca", x.id); }
    if (d.hi != null) { S.hi = +d.hi; return App.render(); }
    if (d.de) { const p = App.cur(), m = KIT.of(p)[d.de], ph = BR.of(p).photos, f = m.tall ? "reels" : m.qa ? "caixinha" : m.post ? "post" : "carrossel", dd = Object.assign(KIT.ex(p, m), { foto: m.foto && !(KIT.key(p) === "ian" && /^(capa|fecho)$/.test(d.de)) ? ph[0] || "" : "" }), s = KIT.make(p, d.de, dd), x = await create({ project_id: p.id, format: f, title: m.nome, date: null, parts: m.tall ? { capa: s } : { slides: [s] } }); App.go("peca", x.id); if (m.tall) { S.ptab = "editar"; App.render(); } return say("Modelo aberto com um texto de exemplo. Agora é só trocar."); }
    if (d.space) { closeOver(); return App.space(d.space); }
    if (d.new != null) return newDlg({ d: d.new, proj: d.proj, f: d.f });
    if (d.mode) { S.mode = d.mode; return App.render(); }
    if (d.week != null) { S.week = d.week === "0" ? 0 : S.week + +d.week * (S.mode === "mes" ? 4 : 1); return App.render(); }
    if (d.tab) { S.tab = d.tab; return App.render(); }
    if (d.ptab) { S.ptab = d.ptab; return App.render(); }
    if (d.mtab) { S.mtab = d.mtab; return App.render(); }
    if (d.sl != null) { S.sl = +d.sl; ED.sel = null; return App.render(); }
    if (d.tpl) { closeOver(); const x = X(), p = App.projOf(x), s = curSlide(x), dd = keep(s); if (!dd.foto && KIT.of(p)[d.tpl].foto) dd.foto = BR.of(p).photos[0] || ""; ED.hist.push(JSON.stringify(x.parts || {})); ED.sel = null; setSlide((q) => { const n = KIT.make(p, d.tpl, dd); Object.keys(q).forEach((k) => delete q[k]); Object.assign(q, n); }); return App.render(); }
    if (d.at != null) { if (App.kindOf(X()) === "video") { const b = $(`[data-bl="${d.at}"]`); if (b) { b.scrollIntoView({ block: "center", behavior: "smooth" }); b.focus({ preventScroll: true }); } } else { S.sl = +d.at; S.ptab = "editar"; ED.sel = null; App.render(); } return; }
    if (d.hook != null) { editBl((bl) => { if (bl[d.hook]) bl[d.hook].hook = !bl[d.hook].hook; }); return App.render(); }
    if (d.like) return like(S.posts.find((z) => z.id === d.like), d.w);
    if (d.path != null) { const c = S.paths[+d.path], p = App.cur(); closeOver(); const x = await create({ project_id: p.id, format: c.format, title: c.titulo || "Novo conteúdo", notes: `${c.gancho}\n${c.motivo}\n${S.draft || ""}` }); S.draft = ""; App.go("peca", x.id); return writeFull(x, `Comece por este gancho: ${c.gancho}. ${c.motivo}. Ideia original do Ian: ${c.idea || ""}`); }
    if (d.hookp != null) { const i = +d.hookp; if (i >= 0) editBl((bl) => { bl[0].t = S.hooks[i]; bl[0].hook = true; }); closeOver(); return App.render(); }
    if (d.hero) { setBrand(App.cur(), { hero: d.hero, heroPos: "50% 30%" }); return App.render(); }
    if (d.delfoto) { const p = App.cur(), b = BR.of(p); setBrand(p, { photos: b.photos.filter((f) => f !== d.delfoto), hero: b.hero === d.delfoto ? "" : b.hero }); return App.render(); }
    if (d.fmt) return setFmt(d.fmt);
  });
  document.addEventListener("input", (ev) => {
    const t = ev.target, d = t.dataset, x = X();
    if (t.id === "idea-t") { S.draft = t.value; $("#idea").classList.toggle("on", !!t.value.trim()); return; }
    if (t.id === "e-title") return App.patch(x, { title: t.value || "Sem nome" });
    if (t.id === "e-caption") return App.patch(x, { caption: t.value });
    if (d.part) return App.patch(x, { parts: Object.assign({}, x.parts, { [d.part]: t.value }) });
    if (d.bl != null) { grow(t); const all = $$(".bl").map((r) => ({ t: $("textarea", r).value.replace(/\n/g, " "), hook: r.classList.contains("hk") })); App.patch(x, blocosPatch(x, all.filter((b) => b.t.trim()))); return refreshFino(); }
    const p = App.cur();
    if (d.marca) { grow(t); t.parentNode.classList.toggle("vazio", !t.value.trim()); setSet(p, "marca", { [d.marca]: t.value }); const all = $$("[data-marca]"); $("#mcount").textContent = `${all.filter((n) => n.value.trim()).length} de ${all.length} respostas guardadas`; if (d.marca === "acredita") $(".mq").textContent = t.value; return; }
    if (d.cor) { setBrand(p, { [d.cor]: t.value }); BR.apply(BR.of(p)); return paintPrev(); }
    if (t.id === "m-rules") return App.patchProj(p, { settings: Object.assign({}, p.settings, { rules: t.value }) });
    if (d.chk) return setSet(p, "checks", { [d.chk]: d.chk === "maxSecs" ? Math.max(15, +t.value || 90) : t.value.split(",").map((w) => w.trim()).filter(Boolean) });
  });
  document.addEventListener("change", async (ev) => {
    const t = ev.target, x = X(), p = App.cur();
    if (t.id === "e-format") { App.patch(x, { format: t.value }); S.ptabFor = null; return App.render(); }
    if (t.id === "e-date") return App.patch(x, { date: t.value || null });
    if (t.id === "e-status" && t.value === "aprovacao" && !App.B.demo) { const was = x.status; t.disabled = true; say("Preparando a arte para o cliente."); try { const o = await manda(x); App.patch(x, Object.assign(o, { status: "aprovacao" })); say("O cliente já vê este conteúdo, com a arte, na aprovação do portal."); } catch (er) { console.error(er); t.value = was; say("Não consegui enviar a arte. Confira a internet e tente de novo."); } t.disabled = false; return; }
    if (t.id === "pacote") { const f = t.files[0]; if (!f) return; const m = $("#pc-e"); m.className = "hint"; try { await COFRE.instala(f, (z) => { m.textContent = z; }); await abre(); say("Pacote instalado."); } catch (er) { console.error(er); m.className = "err"; m.textContent = /pacote do Est/.test(er.message) ? er.message : "Não consegui guardar tudo. Confira a internet e escolha o arquivo de novo."; t.value = ""; } return; }
    if (t.id === "ia-modo") { store.set("estudio-ia", t.value); return IA.init(S.ws); }
    if (t.id === "e-status") { App.patch(x, Object.assign({ status: t.value }, t.value === "aprovado" ? { approved_at: new Date().toISOString() } : {})); return say(t.value === "aprovacao" ? "O cliente já vê este conteúdo para aprovar." : "Etapa atualizada."); }
    if (t.dataset.done) { const k2 = S.posts.find((z) => z.id === t.dataset.done), was = k2.status; App.patch(k2, { status: "aprovado" }); setTimeout(() => App.render(), 350); return say("Feito.", () => { App.patch(k2, { status: was }); App.render(); }); }
    if (t.dataset.br) { setBrand(p, { [t.dataset.br]: t.value }); BR.apply(BR.of(p)); return paintPrev(); }
    if (t.dataset.brk) { setBrand(p, { [t.dataset.brk]: t.checked }); return paintPrev(); }
  });
  document.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const f = ev.target;
    if (f.id === "idea") { const v = $("#idea-t").value.trim(); if (!v) { $("#idea-t").focus(); return; } S.draft = v; return paths(v, S.fmt || "auto"); }
    if (f.dataset.task) { const i = $("input", f), v = i.value.trim(); if (!v) return; await create({ project_id: f.dataset.task, kind: "tarefa", format: "post", title: v, date: U.todayIso(), parts: { dtype: "outro", prio: "normal", checklist: [] } }); App.render(); return $(`[data-task="${f.dataset.task}"] input`).focus(); }
    if (f.id === "new") { const x = await create({ project_id: f.proj.value, format: f.f.value, title: f.t.value.trim() || M.fmtLabel(f.f.value), date: f.d.value || null }); closeOver(); if (x.project_id !== S.space) { S.space = x.project_id; BR.apply(BR.of(App.cur())); } return App.go("peca", x.id); }
    if (f.id === "perfil") { const p = await App.B.createProject({ client_name: f.n.value.trim(), profession: f.p.value.trim(), start_date: U.todayIso(), settings: { brand: BR.fromAccent(f.c.value), schedule: M.DEFAULT_SCHEDULE(), gen: [] } }); S.projects.push(p); S.mtab = "essencia"; S.space = p.id; store.set("estudio-espaco", p.id); BR.apply(BR.of(p)); return App.go("marca"); }
    if (f.id === "nums") { $$("[data-nx]", f).forEach((r) => { const x = S.posts.find((z) => z.id === r.dataset.nx), o = {}; $$("input", r).forEach((i) => { const n = i.value.replace(/\D/g, ""); if (n) o[i.name] = +n; }); const was = (x.parts || {}).numeros || {}; if (JSON.stringify(o) !== JSON.stringify(Object.fromEntries(Object.entries(was).filter(([z]) => z !== "exemplo")))) App.patch(x, { parts: Object.assign({}, x.parts, { numeros: Object.keys(o).length ? o : null }) }); }); closeOver(); App.render(); return say("Números salvos."); }
    if (f.id === "login") { const b = $("button", f); b.disabled = true; try { await App.B.signIn(f.em.value.trim(), f.pw.value); start(); } catch (ex) { b.disabled = false; $("#lg-e").textContent = "E-mail ou senha não conferem."; } }
  });
  // arrastar: conteúdos entre os dias, slides na fita, foto dentro do quadro
  let drag = null;
  document.addEventListener("dragstart", (ev) => { const t = ev.target.closest && ev.target.closest("[data-drag],[data-sl]"); if (!t) return; drag = t.dataset.drag ? { x: t.dataset.drag } : { s: +t.dataset.sl }; ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", ""); t.classList.add("drag"); });
  document.addEventListener("dragover", (ev) => { const t = drag && ev.target.closest(drag.x ? "[data-drop]" : "[data-sl]"); $$(".over-d").forEach((n) => n !== t && n.classList.remove("over-d")); if (t) { ev.preventDefault(); t.classList.add("over-d"); } });
  document.addEventListener("dragend", () => { drag = null; $$(".drag,.over-d").forEach((n) => n.classList.remove("drag", "over-d")); });
  document.addEventListener("drop", (ev) => {
    if (!drag) return; const t = ev.target.closest(drag.x ? "[data-drop]" : "[data-sl]"); if (!t) return; ev.preventDefault();
    if (drag.x) { const x = S.posts.find((z) => z.id === drag.x), was = x.date; if (t.dataset.proj && t.dataset.proj !== x.project_id) say("Cada conteúdo fica no perfil do próprio cliente."); else if ((x.date || "") !== t.dataset.drop) { App.patch(x, { date: t.dataset.drop || null }); App.render(); say(t.dataset.drop ? `Movido para ${U.fmtDateLong(t.dataset.drop)}.` : "Voltou para as ideias.", () => { App.patch(x, { date: was }); App.render(); }); } }
    else { const to = +t.dataset.sl; editSlides((sl) => { const [m] = sl.splice(drag.s, 1); sl.splice(to, 0, m); }); S.sl = to; App.render(); } drag = null;
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { if ($("#modal")) return; return closeOver(); }
    if (ev.key === "Tab" && over) { const l = $$("button:not([disabled]),input,textarea,select", over).filter((n) => n.offsetParent); if (!l.length) return; if (ev.shiftKey && document.activeElement === l[0]) { ev.preventDefault(); l[l.length - 1].focus(); } else if (!ev.shiftKey && document.activeElement === l[l.length - 1]) { ev.preventDefault(); l[0].focus(); } }
    if (ev.target.id === "idea-t" && ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); $("#idea").requestSubmit(); }
    if (S.view === "peca" && !over && !ED.sel && !/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) && App.kindOf(X()) === "art") { if (ev.key === "ArrowLeft" && S.sl) ACT.prev(); if (ev.key === "ArrowRight" && S.sl < App.slidesOf(X()).length - 1) ACT.next(); }
    if (ev.target.dataset && ev.target.dataset.bl != null) {
      const i = +ev.target.dataset.bl, t = ev.target;
      if (ev.key === "Enter") { ev.preventDefault(); const a = t.value.slice(0, t.selectionStart).trim(), z = t.value.slice(t.selectionStart).trim(); if (!a) return; const x = X(), bl = U.clone(App.blocosOf(x)); if (!bl[i]) return; bl[i].t = a; bl.splice(i + 1, 0, { t: z || "…", hook: false }); App.patch(x, blocosPatch(x, bl)); App.render(); const n = $(`[data-bl="${i + 1}"]`); n.focus(); z ? n.setSelectionRange(0, 0) : n.select(); }
      if (ev.key === "Backspace" && i && t.selectionStart === 0 && t.selectionEnd === 0) { ev.preventDefault(); const x = X(), bl = U.clone(App.blocosOf(x)), n = bl[i - 1].t.length; bl[i - 1].t = (bl[i - 1].t + " " + t.value).trim(); bl.splice(i, 1); App.patch(x, blocosPatch(x, bl)); App.render(); const q = $(`[data-bl="${i - 1}"]`); q.focus(); q.setSelectionRange(n, n); }
    }
  });
  addEventListener("popstate", () => { fromHash(); BR.apply(BR.of(App.cur())); App.render(true); });
  let rs; addEventListener("resize", () => { clearTimeout(rs); rs = setTimeout(() => { if (S.view === "peca") paintStage(); $$(".bl textarea,.mf textarea").forEach(grow); }, 200); });

  // ---------- capacidades do lugar onde a página está aberta ----------
  const caps = async () => {
    const use = window.claude && window.claude.use;
    await IA.init(S.ws);
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!use && SR) { let rec = null; App.mic = { start: async () => { const base = ($("#idea-t") || {}).value || ""; rec = new SR(); rec.lang = "pt-BR"; rec.continuous = true; rec.interimResults = true; const on = (v) => { App.micOn = v; const b = $("#mic"); if (b) b.classList.toggle("on", v); }; rec.onresult = (ev) => { const i = $("#idea-t"), t = (base + " " + [...ev.results].map((z) => z[0].transcript).join("")).trim(); if (i) { i.value = t; S.draft = t; $("#idea").classList.toggle("on", !!t); } }; rec.onend = () => on(false); rec.onerror = (ev) => { on(false); if (/not-allowed|service/.test(ev.error)) say("O navegador bloqueou o microfone."); }; rec.start(); on(true); }, stop: () => rec && rec.stop() }; if ($("#mic")) $("#mic").hidden = false; }
    if (!use) return;
    window.claude.use("downloads").then((d) => { App.dl = d; }).catch(() => {});
    window.claude.use("dictation").then((d) => {
      if (!d) return; let base = ""; const put = (t) => { const i = $("#idea-t"); if (i) { i.value = t; S.draft = t; $("#idea").classList.toggle("on", !!t); } };
      d.onPartial(({ text }) => put((base + " " + text).trim())); d.onFinal(({ text }) => { base = (base + " " + text).trim(); put(base); });
      d.onState(({ state }) => { App.micOn = state === "listening"; const b = $("#mic"); if (b) b.classList.toggle("on", App.micOn); });
      App.mic = { start: () => { base = ($("#idea-t") || {}).value || ""; return d.start(); }, stop: () => d.stop() }; if ($("#mic")) $("#mic").hidden = false;
    }).catch(() => {});
  };
  const start = async () => {
    const me = await App.B.me(); if (!me) return login();
    if (me.role !== "admin") { location.href = "../"; return; }
    S.me = me; [S.projects, S.posts, S.ws] = await Promise.all([App.B.listProjects(), App.B.listAllFull ? App.B.listAllFull() : App.B.listAllPosts(), App.B.getWorkspace()]);
    try { await COFRE.abre(); } catch (er) { console.error(er); throw er; }
    if (COFRE.falta) { BR.apply(BR.PRESETS.ian); $("#app").innerHTML = COFRE.tela(); return; }
    await abre();
  };
  const abre = async () => {
    if (!S.projects.length) { S.projects = []; $("#app").innerHTML = `<main class="login"><h1>Vamos começar</h1><p>Crie o primeiro cliente no portal e volte aqui.</p></main>`; return; }
    const sv = store.get("estudio-espaco"); S.space = S.projects.some((p) => p.id === sv) ? sv : (S.projects.find((p) => /f[áa]thima/i.test(p.client_name)) || S.projects[0]).id;
    fromHash(); await loadUrls(); BR.apply(BR.of(App.cur())); App.render(true); caps();
  };
  // volta do portal: traz o que mudou por lá
  let ult = Date.now(); const recarrega = async () => {
    if (!S.me || App.B.demo || pend.size || over || S.view === "corte" || Date.now() - ult < 15000 || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName) || !$(".top")) return; ult = Date.now();
    try { const [a, b, w] = await Promise.all([App.B.listProjects(), App.B.listAllFull(), App.B.getWorkspace()]); if (pend.size || over) return; S.projects = a; S.posts = b; S.ws = w; await loadUrls(); if (!S.projects.some((p) => p.id === S.space)) S.space = S.projects[0].id; if (S.view !== "peca") App.render(); } catch (er) { console.error(er); }
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) recarrega(); });
  const login = () => { BR.apply(BR.PRESETS.ian); $("#app").innerHTML = `<main class="login"><h1>Ian Henrique</h1><p>Entre com a mesma conta do portal.</p><form id="login"><label class="fl"><span>E-mail</span><input name="em" type="email" autocomplete="email" required></label><label class="fl"><span>Senha</span><input name="pw" type="password" autocomplete="current-password" required></label><p id="lg-e" class="err" role="alert"></p><button class="btn pri wide">Entrar</button></form></main>`; };
  App.boot = async () => {
    const t = store.get("estudio-tema") || store.get("portal-theme"); if (t && !document.documentElement.dataset.theme) document.documentElement.dataset.theme = t;
    const c = window.PORTAL_CONFIG || {}; App.B = c.SUPABASE_URL && window.supabase ? SupabaseBackend.create(c) : window.DemoBackend ? DemoBackend.create() : null;
    if (!App.B) { $("#app").innerHTML = `<main class="login"><h1>Não consegui abrir</h1><p>Confira a conexão e recarregue a página.</p></main>`; return; }
    new MutationObserver(() => { if (!S.projects.length) return; BR.apply(BR.of(App.cur())); if (!over && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName)) App.render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    try { if (!(await App.B.session())) return login(); await start(); } catch (ex) { console.error(ex); $("#app").innerHTML = `<main class="login"><h1>Não consegui abrir</h1><p>Confira a conexão e recarregue a página.</p></main>`; }
  };
  App.boot();
})();
