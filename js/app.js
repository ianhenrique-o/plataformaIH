/* Núcleo do portal: entrada, login, navegação, painel e visão geral */
(function () {
  const cfg = window.PORTAL_CONFIG || {};
  const App = (window.App = {
    B: null,
    me: null,
    projects: [],
    allPosts: [],
    p: null,          // projeto aberto
    posts: [], comments: [], results: [], wins: [],
    urls: {},
    route: { name: "home" },
    actions: {},
    views: {},
    cfg
  });

  App.theme = () => document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  App.themeBtn = () => `<button class="icon-btn theme-btn" data-action="theme" title="${App.theme() === "dark" ? "Modo claro" : "Modo escuro"}" aria-label="Alternar modo claro e escuro">${U.icon(App.theme() === "dark" ? "sun" : "moon", 16)}</button>`;
  const CLIENT_COLORS = ["#4B7BE5", "#D9922B", "#8B6CE0", "#5E8A4B", "#E0614F", "#3E9AA5", "#B5568A", "#8A7A4B"];
  App.clientColor = (p) => { const i = Math.max(0, App.projects.slice().sort((a, b) => (a.created_at || "").localeCompare(b.created_at || "")).findIndex((x) => x.id === p.id)); return CLIENT_COLORS[i % CLIENT_COLORS.length]; };
  App.normPhone = (v) => { const d = String(v || "").replace(/\D/g, ""); if (!d) return ""; return d.length <= 11 ? "55" + d : d; };
  App.isAdmin = () => App.me && App.me.role === "admin";
  App.adminName = () => cfg.ADMIN_NAME || "Ian Henrique";
  App.firstName = (n) => (n || "").replace(/^(dra?\.?|dr\.?)\s+/i, "").split(" ")[0] || "";
  App.other = () => (App.isAdmin() ? "o cliente" : App.firstName(App.adminName()) ? "o " + App.firstName(App.adminName()) : "a equipe");
  App.myName = () => App.me && (App.me.name || (App.me.role === "admin" ? App.adminName() : (App.p && App.p.client_name) || App.me.email));
  App.url = (path) => (path ? App.urls[path] || (path.startsWith("data:") ? path : "") : "");

  // ---------------- erros amigáveis ----------------
  App.errMsg = (e) => {
    const m = (e && (e.message || e.error_description || e.msg)) || String(e || "");
    if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
    if (/Email not confirmed/i.test(m)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
    if (/Database error saving new user|EMAIL_NAO_CADASTRADO/i.test(m)) return "Esse e-mail ainda não foi liberado. Peça para o " + App.firstName(App.adminName()) + " cadastrar você no projeto.";
    if (/already registered|already been registered/i.test(m)) return "Esse e-mail já tem acesso. Use a aba Entrar.";
    if (/Password should be at least/i.test(m)) return "A senha precisa ter pelo menos 6 caracteres.";
    if (/rate limit/i.test(m)) return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Sem conexão com o servidor. Confira sua internet.";
    if (/duplicate key.*client_email/i.test(m)) return "Esse e-mail já está em outro projeto.";
    if (/duplicate key.*results/i.test(m)) return "Já existe um relatório para esse mês.";
    if (/Payload too large|exceeded the maximum/i.test(m)) return "Arquivo grande demais (limite de 50 MB).";
    return m || "Algo deu errado. Tente de novo.";
  };
  App.run = async (fn, { ok, fail } = {}) => {
    try { const r = await fn(); if (ok) U.toast(ok); return r; }
    catch (e) { console.error(e); U.toast(fail || App.errMsg(e), "erro"); throw e; }
  };

  // ---------------- início ----------------
  async function boot() {
    const root = document.getElementById("root");
    const configured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY;
    App.recovering = /type=recovery/.test(location.hash);
    if (configured) {
      try {
        if (!window.supabase) await loadScript("js/vendor/supabase.js?v=2.45.4");
        App.B = SupabaseBackend.create(cfg);
      } catch (e) {
        root.innerHTML = `<div class="center-screen"><div class="auth-card"><h2>Sem conexão</h2><p class="muted">Não consegui carregar o portal. Confira sua internet e recarregue a página.</p></div></div>`;
        return;
      }
    } else {
      App.B = DemoBackend.create();
    }

    // indicador de salvamento: toda escrita no banco aparece no topo
    let saveTimer = null, pending = 0;
    const setSave = (txt, cls) => { const el = document.getElementById("save-state"); if (el) { el.textContent = txt; el.className = "save-state " + (cls || ""); } };
    App.saveState = setSave;
    Object.keys(App.B).forEach((k) => {
      if (!/^(update|create|save|submit|add|delete|post|resolve|remove|upload)/.test(k) || typeof App.B[k] !== "function") return;
      const fn = App.B[k].bind(App.B);
      App.B[k] = async (...args) => {
        pending++; clearTimeout(saveTimer); setSave("Salvando...", "busy");
        App.writeSeq = (App.writeSeq || 0) + 1;
        try { const r = await fn(...args); pending--; App.writeSeq++; if (App.saveCache) App.saveCache(); if (!pending) { setSave(App.B.demo && !App.B.persistent ? "Salvo só nesta sessão" : "Salvo", "ok"); saveTimer = setTimeout(() => setSave("", ""), 2500); } return r; }
        catch (e) { pending--; setSave("Não salvou", "err"); throw e; }
      };
    });

    App.B.onAuth(async (ev) => {
      if (ev === "PASSWORD_RECOVERY") { App.recovering = true; renderNewPassword(); return; }
      if (ev === "SIGNED_IN" && !App.me && !App.recovering) await afterLogin();
      if (ev === "SIGNED_OUT") { App.me = null; renderLogin(); }
    });

    window.addEventListener("hashchange", () => App.me && !/access_token|type=recovery/.test(location.hash) && navigate());
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K") && App.me) { e.preventDefault(); App.openPalette(); return; } if (e.key === "Escape") { if (document.getElementById("modal")) U.closeModal(); else App.closeDrawer && App.closeDrawer(); } });

    const s = await App.B.session();
    if (App.recovering) { renderNewPassword(); return; }
    App.uid = s && s.user ? s.user.id : null;
    if (s) await afterLogin(); else renderLogin();
  }

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }

  function onClick(e) {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const fn = App.actions[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el, e); }
  }

  // ---------------- cache: abre na hora com o que já estava no aparelho e atualiza por trás ----------------
  const CACHE_V = 3;
  const cacheKey = () => (App.uid && !App.B.demo ? "portal-cache-" + App.uid : null);
  function cacheRead() {
    const k = cacheKey(); if (!k) return null;
    try { const c = JSON.parse(localStorage.getItem(k) || "null"); return c && c.v === CACHE_V ? c : null; } catch (e) { return null; }
  }
  let saveCacheT = null;
  App.saveCache = () => {
    clearTimeout(saveCacheT);
    saveCacheT = setTimeout(() => {
      const k = cacheKey(); if (!k || !App.me) return;
      if (App.p && App.posts) { App.projCache = App.projCache || {}; App.projCache[App.p.id] = { p: App.p, posts: App.posts, comments: App.comments || [], results: App.results || [], wins: App.wins || [], at: Date.now() }; }
      const proj = { ...(App.projCache || {}) };
      const ids = Object.keys(proj).sort((a, b) => (proj[b].at || 0) - (proj[a].at || 0)).slice(0, 6);
      const keep = {}; ids.forEach((id) => (keep[id] = proj[id]));
      const urls = {}; const fresh = Date.now() - 5 * 3600e3;
      if ((App.urlsAt || 0) > fresh) Object.assign(urls, App.urls);
      const data = { v: CACHE_V, at: Date.now(), me: App.me, projects: App.projects, allPosts: App.allPosts || null, ws: App.wsLoaded ? App.ws : null, refs: App.refs || null, proj: keep, urls, urlsAt: App.urlsAt || 0 };
      try { localStorage.setItem(k, JSON.stringify(data)); }
      catch (e) { try { data.proj = {}; data.refs = null; localStorage.setItem(k, JSON.stringify(data)); } catch (e2) {} }
    }, 400);
  };
  App.clearCache = () => { try { Object.keys(localStorage).filter((k) => k.startsWith("portal-cache-")).forEach((k) => localStorage.removeItem(k)); if (window.caches) caches.delete("estudio-fotos"); } catch (e) {} };

  // re-renderiza sem atrapalhar quem está digitando ou com algo aberto
  const busyUI = () => !!document.querySelector("#drawer, #modal, #voice, .palette") || (document.activeElement && document.activeElement.matches && document.activeElement.matches("input, textarea, select, [contenteditable]"));
  App.safeRender = () => {
    if (!App.me) return;
    if (busyUI()) { App._dirty = true; return; }
    App._dirty = false;
    const y = window.scrollY;
    if (App.route && App.route.name === "project" && App.p) render(); else navigate(true);
    window.scrollTo(0, y);
  };
  setInterval(() => { if (App._dirty && !busyUI()) App.safeRender(); }, 1500);

  // se alguma escrita aconteceu enquanto buscava, os dados que chegaram já estão velhos: descarta e busca de novo
  class Stale extends Error {}
  async function loadAll(guard) {
    const admin = App.me && App.me.role === "admin";
    const seq = App.writeSeq || 0;
    const [projects, allPosts, ws, refs] = await Promise.all([
      App.B.listProjects(),
      admin ? App.B.listAllPosts() : null,
      admin ? App.B.getWorkspace().catch(() => null) : null,
      admin && App.B.listRefs ? App.B.listRefs().catch(() => App.refs || []) : null
    ]);
    if (guard && (App.writeSeq || 0) !== seq) throw new Stale();
    App.projects = projects;
    if (admin) {
      App.allPosts = allPosts;
      App.ws = Object.assign(M.DEFAULT_WORKSPACE(), ws || {});
      if (!Array.isArray(App.ws.schedule)) App.ws.schedule = M.DEFAULT_SCHEDULE();
      App.wsLoaded = true;
      App.refs = refs || [];
    } else App.ws = M.DEFAULT_WORKSPACE();
  }

  let revalidating = null, lastRev = 0;
  App.revalidate = (force) => {
    if (revalidating) return revalidating;
    if (!force && Date.now() - lastRev < 15000) return Promise.resolve();
    revalidating = (async () => {
      try {
        const [me] = await Promise.all([App.B.me(), loadAll(true)]);
        if (!me) { App.clearCache(); return; }
        App.me = me;
        if (App.isAdmin()) await ensureSchedule();
        if (App.p) await loadProject(App.p.id, true);
        lastRev = Date.now();
        App.saveCache();
        App.safeRender();
      } catch (e) { if (e instanceof Stale) setTimeout(() => App.revalidate(true), 300); else console.error(e); }
      finally { revalidating = null; }
    })();
    return revalidating;
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && App.me) App.revalidate(); });

  let afterLoginRunning = false;
  async function afterLogin() {
    if (afterLoginRunning) return;
    afterLoginRunning = true;
    try {
      if (!App.uid) { try { const s0 = await App.B.session(); App.uid = s0 && s0.user ? s0.user.id : null; } catch (e) {} }
      const c = cacheRead();
      if (c && c.me) {
        // abre na hora com os dados do aparelho
        App.me = c.me; App.projects = c.projects || []; App.allPosts = c.allPosts || [];
        App.ws = Object.assign(M.DEFAULT_WORKSPACE(), c.ws || {}); App.wsLoaded = !!c.ws;
        if (!Array.isArray(App.ws.schedule)) App.ws.schedule = M.DEFAULT_SCHEDULE();
        App.refs = c.refs || null; App.projCache = c.proj || {};
        if (c.urls && (c.urlsAt || 0) > Date.now() - 5 * 3600e3) { Object.assign(App.urls, c.urls); App.urlsAt = c.urlsAt; }
        navigate();
        App.revalidate(true);
        return;
      }
      App.me = await App.B.me();
      if (!App.me) {
        document.getElementById("root").innerHTML = `<div class="center-screen"><div class="auth-card"><h2>Acesso não encontrado</h2><p class="lead">Sua conta existe, mas ainda não está ligada a um projeto. Fale com o ${U.esc(App.firstName(App.adminName()))}.</p><button class="btn" data-action="logout">Sair</button></div></div>`;
        return;
      }
      await loadAll();
      navigate();
      lastRev = Date.now();
      // completa a agenda da semana e salva o cache depois que a tela já abriu
      (async () => { try { if (App.isAdmin()) { await ensureSchedule(); App.safeRender(); } App.saveCache(); } catch (e) { console.error(e); } })();
    } catch (e) {
      console.error(e);
      U.toast(App.errMsg(e), "erro");
      renderLogin();
    } finally { afterLoginRunning = false; }
  }

  async function refreshProjects() {
    const wsBefore = App.wsLoaded ? App.ws : null;
    await loadAll();
    if (wsBefore && App.isAdmin()) App.ws = Object.assign(App.ws, wsBefore);
    if (App.isAdmin()) await ensureSchedule();
    App.saveCache();
  }
  App.refreshProjects = refreshProjects;

  // Cria sozinho os conteúdos da agenda de postagem de cada cliente
  // (semana atual e a próxima). Cada dia da agenda é criado uma vez só:
  // se você apagar ou mudar o item, ele não volta.
  App.fillWeeks = async (p, mondays) => {
    const anchor = M.monday(U.parseDate(p.start_date));
    const settings = p.settings || {};
    const gen = new Set(settings.gen || []);
    const items = [];
    mondays.forEach((mon) => {
      if (mon < anchor) return;
      M.slotsForWeek(p, App.ws, mon).forEach((sl) => {
        if (gen.has(sl.key)) return;
        gen.add(sl.key);
        items.push({ project_id: p.id, kind: "conteudo", owner: "admin", title: sl.title, format: sl.format, date: sl.date, status: "ideia", line: (((p.strategy || {}).lines || [])[0] || {}).id || null });
      });
    });
    if (!items.length) return 0;
    await App.B.createPosts(items);
    const limit = U.iso(U.addDays(U.today(), -35));
    const next = { ...settings, gen: [...gen].filter((k) => k.slice(0, 10) >= limit) };
    await App.B.updateProject(p.id, { settings: next });
    p.settings = next;
    if (App.p && App.p.id === p.id && App.p !== p) App.p.settings = { ...App.p.settings, gen: next.gen };
    return items.length;
  };
  async function ensureSchedule() {
    const mon = M.monday(U.today());
    let created = 0;
    for (const p of App.projects.filter((x) => !x.archived)) {
      try { created += await App.fillWeeks(p, [mon, U.addDays(mon, 7)]); } catch (e) { console.error(e); }
    }
    if (created) App.allPosts = await App.B.listAllPosts();
  }
  App.ensureSchedule = ensureSchedule;

  // ---------------- login ----------------
  function authShell(inner) {
    document.getElementById("root").innerHTML = `
      <div class="auth">
        <div class="auth-top" style="display:flex;align-items:center"><div class="brand"><div class="logo">IH</div>Ian Henrique <span>Marketing</span></div>${App.themeBtn()}</div>
        <div class="auth-main">${inner}</div>
        <div class="auth-foot">Portal do projeto</div>
      </div>`;
  }

  function renderLogin(tab = "entrar", msg = "") {
    if (App.B.demo) {
      authShell(`
        <div class="auth-card">
          <h2>Demonstração</h2>
          <p class="lead">Tudo o que você mexer fica salvo só neste navegador. Com o Supabase ligado, esta tela vira o login.</p>
          <button class="btn btn-primary btn-block btn-lg" data-action="demo-enter" data-role="admin">Entrar como Ian</button>
          <button class="btn btn-block btn-lg" data-action="demo-enter" data-role="client">Entrar como cliente</button>
          <button class="link-btn small" style="align-self:center" data-action="demo-reset">Reiniciar dados</button>
        </div>`);
      return;
    }
    authShell(`
      <div class="auth-card">
        <h2>${tab === "entrar" ? "Entrar no portal" : "Criar acesso"}</h2>
        <p class="lead">${tab === "entrar" ? "Acompanhe seu projeto de marca." : `Use o e-mail que você passou para o ${U.esc(App.firstName(App.adminName()))}.`}</p>
        <div class="tabs">
          <button class="tab ${tab === "entrar" ? "on" : ""}" data-action="auth-tab" data-tab="entrar">Entrar</button>
          <button class="tab ${tab === "primeiro" ? "on" : ""}" data-action="auth-tab" data-tab="primeiro">Primeiro acesso</button>
        </div>
        ${tab === "entrar" ? `
          <form id="f-login" class="stack">
            <label class="field"><span>E-mail</span><input name="email" type="email" autocomplete="email" required></label>
            <label class="field"><span>Senha</span><input name="password" type="password" autocomplete="current-password" required></label>
            ${msg ? `<p class="form-msg">${U.esc(msg)}</p>` : ""}
            <button class="btn btn-primary btn-block btn-lg" type="submit">Entrar</button>
          </form>
          <button class="link-btn small" style="align-self:center" data-action="forgot">Esqueci minha senha</button>
        ` : `
          <form id="f-signup" class="stack">
            <label class="field"><span>E-mail</span><input name="email" type="email" autocomplete="email" required></label>
            <label class="field"><span>Crie uma senha</span><input name="password" type="password" minlength="6" autocomplete="new-password" required></label>
            <label class="field"><span>Repita a senha</span><input name="password2" type="password" minlength="6" autocomplete="new-password" required></label>
            ${msg ? `<p class="form-msg">${U.esc(msg)}</p>` : ""}
            <button class="btn btn-primary btn-block btn-lg" type="submit">Criar acesso</button>
          </form>`}
      </div>`);

    const fl = document.getElementById("f-login");
    if (fl) fl.onsubmit = async (e) => {
      e.preventDefault();
      const b = fl.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Entrando...";
      try { await App.B.signIn(fl.email.value.trim(), fl.password.value); await afterLogin(); }
      catch (err) { renderLogin("entrar", App.errMsg(err)); }
    };
    const fs = document.getElementById("f-signup");
    if (fs) fs.onsubmit = async (e) => {
      e.preventDefault();
      if (fs.password.value !== fs.password2.value) return renderLogin("primeiro", "As senhas não são iguais.");
      const b = fs.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Criando...";
      try {
        const r = await App.B.signUp(fs.email.value.trim(), fs.password.value);
        if (r.needsConfirm) {
          authShell(`<div class="auth-card"><h2>Confirme seu e-mail</h2><p class="lead">Enviamos um link para <b>${U.esc(fs.email.value)}</b>. Clique nele e depois entre com sua senha.</p><button class="btn btn-block" data-action="auth-tab" data-tab="entrar">Voltar para o login</button></div>`);
        } else await afterLogin();
      } catch (err) { renderLogin("primeiro", App.errMsg(err)); }
    };
  }

  function renderNewPassword() {
    authShell(`
      <div class="auth-card">
        <h2>Crie uma nova senha</h2>
        <form id="f-newpass" class="stack">
          <label class="field"><span>Nova senha</span><input name="password" type="password" minlength="6" required></label>
          <button class="btn btn-primary btn-block btn-lg" type="submit">Salvar senha</button>
        </form>
      </div>`);
    const f = document.getElementById("f-newpass");
    f.onsubmit = async (e) => {
      e.preventDefault();
      try { await App.B.updatePassword(f.password.value); App.recovering = false; U.toast("Senha atualizada."); history.replaceState(null, "", location.pathname); await afterLogin(); }
      catch (err) { U.toast(App.errMsg(err), "erro"); }
    };
  }

  Object.assign(App.actions, {
    "auth-tab": (el) => renderLogin(el.dataset.tab),
    "demo-enter": async (el) => { await App.B.enterAs(el.dataset.role); },
    "demo-reset": () => { App.B.reset(); U.toast("Demonstração reiniciada."); },
    forgot: async () => {
      const email = await U.prompt("Recuperar senha", { label: "Seu e-mail", placeholder: "voce@email.com", ok: "Enviar link" });
      if (!email) return;
      await App.run(() => App.B.resetPassword(email.trim()), { ok: "Se o e-mail estiver cadastrado, o link chega em instantes." });
    },
    logout: async () => {
      await App.B.signOut();
      App.clearCache();
      App.me = null; App.p = null; App.projCache = {};
      history.replaceState(null, "", location.pathname);
      renderLogin();
    },
    "switch-role": async () => {
      const role = App.isAdmin() ? "client" : "admin";
      App.me = null; App.p = null;
      await App.B.enterAs(role);
      history.replaceState(null, "", location.pathname + "#/");
    }
  });

  // ---------------- navegação ----------------
  const SECTIONS = [
    { key: "visao", label: "Visão geral", icon: "home", group: "" },
    { key: "briefing", label: "Briefing e informações", icon: "briefing", group: "Planejamento" },
    { key: "estrategia", label: "Estratégia da marca", icon: "compass", group: "Planejamento" },
    { key: "calendario", label: "Calendário de conteúdo", icon: "calendar", group: "Produção" },
    { key: "roteiros", label: "Roteiros para gravação", icon: "camera", group: "Produção" },
    { key: "aprovacao", label: "Conteúdos para aprovação", icon: "checkCircle", group: "Produção" },
    { key: "demandas", label: "Demandas", icon: "list", group: "Produção" },
    { key: "referencias", label: "Referências", icon: "bookmark", group: "Produção", admin: true },
    { key: "resultados", label: "Resultados mensais", icon: "chart", group: "Acompanhamento" },
    { key: "vitorias", label: "Mural de vitórias", icon: "trophy", group: "Acompanhamento" }
  ];
  App.SECTIONS = SECTIONS;

  App.go = (hash) => { if (location.hash === hash) navigate(); else location.hash = hash; };

  async function navigate(quiet) {
    if (!App.me) return;
    const h = location.hash.replace(/^#\/?/, "");
    const parts = h.split("/").filter(Boolean);
    if (!App.isAdmin()) {
      const pid = App.me.project_id || (App.projects[0] && App.projects[0].id);
      if (!pid) return renderNoProject();
      const section = parts[0] === "p" ? parts[2] || "visao" : "visao";
      return openProject(pid, section, parts.slice(3));
    }
    if (parts[0] === "p" && parts[1]) return openProject(parts[1], parts[2] || "visao", parts.slice(3));
    App.p = null;
    if (!quiet) App.revalidate();
    if (parts[0] === "clientes") return renderDashboard();
    if (parts[0] === "config") return App.renderConfig();
    if (parts[0] === "estudio") return App.renderStudio(parts.slice(1));
    if (parts[0] === "refs") return App.go("#/estudio");
    App.renderToday();
  }
  App.navigate = navigate;

  function renderNoProject() {
    document.getElementById("root").innerHTML = `<div class="center-screen"><div class="auth-card"><h2>Projeto não encontrado</h2><p class="muted">Seu acesso ainda não está ligado a um projeto.</p><button class="btn" data-action="logout">Sair</button></div></div>`;
  }

  async function openProject(pid, section, rest) {
    if (!SECTIONS.some((s) => s.key === section && (!s.admin || App.isAdmin()))) section = "visao";
    const changed = !App.p || App.p.id !== pid;
    App.route = { name: "project", pid, section, rest };
    if (changed && App.projCache && App.projCache[pid]) {
      applyProject(App.projCache[pid]);
      render(); window.scrollTo(0, 0);
      loadProject(pid, true).then(() => { if (App.p && App.p.id === pid) App.safeRender(); }).catch((e) => console.error(e));
      return;
    }
    if (changed) {
      shell(`<div class="loading"><span class="spinner"></span></div>`);
      try { await loadProject(pid); }
      catch (e) { console.error(e); U.toast(App.errMsg(e), "erro"); if (App.isAdmin()) App.go("#/"); return; }
      if (!App.p) { U.toast("Projeto não encontrado.", "erro"); if (App.isAdmin()) App.go("#/clientes"); return; }
    }
    render();
    window.scrollTo(0, 0);
  }

  async function loadProject(pid, bg) {
    const seq = App.writeSeq || 0;
    const [p, posts, comments, results, wins] = await Promise.all([
      App.B.getProject(pid), App.B.listPosts(pid), App.B.listComments(pid), App.B.listResults(pid), App.B.listWins(pid)
    ]);
    if (bg && (App.writeSeq || 0) !== seq) return; // escreveram durante a busca: fica com o que está na tela
    if (bg && (!App.p || App.p.id !== pid)) { if (p) { App.projCache = App.projCache || {}; App.projCache[pid] = { p, posts, comments, results, wins, at: Date.now() }; } return; }
    if (p) { App.projCache = App.projCache || {}; App.projCache[pid] = { p: U.clone(p), posts, comments, results, wins, at: Date.now() }; }
    applyProject({ p, posts, comments, results, wins });
    if (!p) return;
    const urlsP = App.loadUrls().then(() => { App.urlsAt = App.urlsAt || Date.now(); App.saveCache(); });
    if (bg) await urlsP; else urlsP.then(() => App.safeRender()).catch(() => {});
    App.saveCache();
  }
  function applyProject({ p, posts, comments, results, wins }) {
    p = p ? U.clone(p) : p;
    App.p = p;
    if (!p) return;
    p.strategy = Object.assign(M.EMPTY_STRATEGY(), p.strategy || {});
    p.strategy.persona = Object.assign(M.EMPTY_STRATEGY().persona, p.strategy.persona || {});
    p.strategy.voice = Object.assign({ use: [], avoid: [] }, p.strategy.voice || {});
    p.briefing = Object.assign({ answers: {}, files: [] }, p.briefing || {});
    p.settings = Object.assign({ checklist: M.DEFAULT_CHECKLIST }, p.settings || {});
    p.milestones = p.milestones && p.milestones.length ? p.milestones : M.DEFAULT_MILESTONES();
    App.posts = U.clone(posts || []); App.comments = U.clone(comments || []); App.results = U.clone(results || []); App.wins = U.clone(wins || []);
  }
  App.reloadProject = async () => { if (App.p) { await loadProject(App.p.id); render(); } };

  App.loadUrls = async () => {
    const p = App.p; if (!p) return;
    const paths = [p.settings.avatar, p.settings.before, p.settings.after, ...(p.briefing.files || []).map((f) => f.path)];
    App.posts.forEach((x) => (x.media || []).forEach((m) => paths.push(m.path)));
    App.posts.forEach((x) => (x.versions || []).forEach((v) => (v.media || []).forEach((m) => paths.push(m.path))));
    App.wins.forEach((w) => paths.push(w.image_path));
    Object.assign(App.urls, await App.B.fileUrls(paths.filter(Boolean)));
  };

  // ---------------- cálculo da jornada ----------------
  App.briefingOpen = (p) => !["enviado", "dispensado"].includes(p.briefing_status);
  // semana do projeto contada de segunda a domingo; vira sozinha toda segunda
  App.week = (p) => {
    const days = U.diffDays(U.today(), M.monday(U.parseDate(p.start_date)));
    if (days < 0) return 0;
    return Math.floor(days / 7) + 1;
  };
  App.daysToStart = (p) => -U.diffDays(U.today(), U.parseDate(p.start_date));

  // pendências: o que está com quem
  App.pending = (p, posts) => {
    const mine = []; const theirs = [];
    const admin = App.isAdmin();
    const push = (item, turn) => { if (!turn) return; ((turn === "admin") === admin ? mine : theirs).push(item); };
    if (App.briefingOpen(p)) push({ kind: "briefing", title: "Responder o briefing", sub: "Leva uns 10 minutos", section: "briefing" }, "client");
    posts.forEach((x) => {
      const t = M.turn(x);
      if (!t) return;
      const st = M.STATUS[x.status];
      let title = x.title; let sub = st.label;
      if (x.status === "roteiro") sub = "Gravar";
      if (x.status === "aprovacao") sub = "Aprovar";
      if (x.status === "ideia") sub = "Escrever roteiro ou arte";
      if (x.status === "gravado") sub = "Editar o vídeo";
      if (x.status === "edicao") sub = "Finalizar e enviar para aprovação";
      if (x.status === "ajuste") sub = "Fazer o ajuste pedido";
      if (x.status === "aprovado") sub = "Agendar publicação";
      const section = x.status === "roteiro" ? "roteiros" : ["aprovacao", "ajuste", "aprovado"].includes(x.status) ? "aprovacao" : "calendario";
      push({ kind: "post", post: x, title, sub, section, late: M.isLate(x) }, t);
    });
    const byDate = (a, b) => ((a.post && a.post.date) || "0").localeCompare((b.post && b.post.date) || "0");
    return { mine: mine.sort(byDate), theirs: theirs.sort(byDate) };
  };

  // ---------------- casca (menu lateral) ----------------
  function navCounts() {
    const c = {};
    const admin = App.isAdmin();
    if (!admin && App.briefingOpen(App.p)) c.briefing = 1;
    const n = (f) => App.posts.filter((x) => !M.isTask(x) && f(x)).length;
    if (admin) { c.aprovacao = n((x) => x.status === "ajuste"); c.demandas = App.posts.filter((x) => M.isTask(x) && x.status === "ajuste").length || 0; }
    else {
      c.roteiros = n((x) => x.status === "roteiro"); c.aprovacao = n((x) => x.status === "aprovacao");
      const tasks = App.posts.filter((x) => M.isTask(x) && M.turn(x) === "client").length;
      if (tasks) c.demandas = tasks;
    }
    return c;
  }

  function switcher() {
    const p = App.p, admin = App.isAdmin();
    if (!p) return "";
    const av = App.url(p.settings.avatar);
    const inner = `<div class="avatar">${av ? `<img src="${U.esc(av)}" alt="">` : U.esc(U.initials(p.client_name))}</div>
      <div class="sw-name"><b>${U.esc(p.client_name)}</b><small>${U.esc(p.profession || "Projeto")}</small></div>`;
    if (!admin) return `<div class="switch"><div class="switch-btn switch-static">${inner}</div></div>`;
    const others = App.projects.filter((x) => !x.archived);
    return `<div class="switch">
      <button class="switch-btn" data-action="ws-menu" aria-haspopup="true">${inner}${U.icon("chevrons", 15)}</button>
      <div class="menu" id="ws-menu" hidden>
        ${others.map((x) => `<a href="#/p/${x.id}/visao" class="${x.id === p.id ? "on" : ""}"><div class="avatar avatar-sm">${U.esc(U.initials(x.client_name))}</div>${U.esc(x.client_name)}</a>`).join("")}
        <div class="sep"></div>
        <a href="#/">${U.icon("home", 15)} Hoje</a>
        <a href="#/clientes">${U.icon("users", 15)} Todos os clientes</a>
        <button data-action="new-project">${U.icon("plus", 15)} Novo cliente</button>
      </div>
    </div>`;
  }

  // ---------------- instalar como app ----------------
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; });
  window.addEventListener("appinstalled", () => { installEvt = null; U.toast("Portal instalado. Ele já está na sua tela inicial."); });
  App.isStandalone = () => { try { return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch (e) { return false; } };
  App.actions["install-app"] = async () => {
    if (installEvt && !App.B.demo) {
      installEvt.prompt();
      try { await installEvt.userChoice; } catch (e) {}
      installEvt = null; return;
    }
    const ua = navigator.userAgent || "";
    const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document), android = /Android/i.test(ua);
    const step = (icon, title, text, on) => `<div class="inst ${on ? "on" : ""}"><span class="inst-ic">${U.icon(icon, 18)}</span><div><b>${title}</b><p>${text}</p></div></div>`;
    const url = App.B.demo ? "" : location.origin + location.pathname;
    U.modal({
      title: "Instalar no celular",
      body: `
        <div class="stack">
          <p class="muted">O portal vira um app na tela inicial, abre em tela cheia e fica pronto com um toque. Seus clientes podem instalar do mesmo jeito.</p>
          ${App.B.demo ? `<div class="callout">${U.icon("eye", 16)}<div><b>A demonstração não instala</b><span>Ela roda dentro do Claude. Quando o portal estiver no seu endereço do GitHub Pages, é só abrir esse endereço no celular e seguir os passos abaixo.</span></div></div>` : ""}
          ${url ? `<div class="inst-url"><code>${U.esc(url)}</code><button class="btn btn-sm" id="inst-copy">${U.icon("copy", 13)} Copiar endereço</button></div>` : ""}
          ${step("phone", "iPhone", "Abra o endereço no Safari, toque em Compartilhar (o quadrado com a seta para cima) e depois em Adicionar à Tela de Início.", ios)}
          ${step("phone", "Android", "Abra o endereço no Chrome, toque no menu de três pontos e depois em Instalar app (ou Adicionar à tela inicial).", android)}
          ${step("home", "Computador", "No Chrome ou no Edge, clique no ícone de instalar que aparece no fim da barra de endereço.", !ios && !android)}
        </div>`,
      actions: `<button class="btn btn-primary" data-close>Entendi</button>`,
      onOpen: (w) => { const c = w.querySelector("#inst-copy"); if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(url); U.toast("Endereço copiado."); } catch (e) {} }; }
    });
  };

  // ---------------- busca rápida (Ctrl K) ----------------
  const norm = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function paletteItems() {
    const admin = App.isAdmin(), out = [];
    const add = (label, sub, opt) => out.push({ label, sub, ...opt });
    if (admin) {
      add("Hoje", "Página", { href: "#/", icon: "home", base: true });
      add("Estúdio", "Virais, formatos e áudios", { href: "#/estudio", icon: "bolt", base: true });
      add("Criação", "Posts, caixinhas e vídeos", { href: "estudio/", icon: "edit", base: true });
      add("Referência do dia", "Estúdio", { href: "#/estudio/dia/" + U.todayIso(), icon: "bolt", base: true });
      add("Virais da semana", "Estúdio", { href: "#/estudio/trends", icon: "flame", base: true });
      add("Formatos virais", "Estúdio", { href: "#/estudio/formatos", icon: "layers" });
      add("Áudios em alta", "Estúdio", { href: "#/estudio/audios", icon: "music" });
      add("Para aprovar", "Estúdio", { href: "#/estudio/aprovar", icon: "inbox" });
      add("Clientes", "Página", { href: "#/clientes", icon: "users", base: true });
      add("Configurações", "Página", { href: "#/config", icon: "settings" });
      add("Novo cliente", "Ação", { action: "new-project", icon: "plus", base: true });
      add("Nova referência no Estúdio", "Ação", { action: "ref-new", data: { kind: "trend" }, icon: "plus" });
      App.projects.filter((p) => !p.archived).forEach((p) => {
        add(p.client_name, p.profession || "Cliente", { href: `#/p/${p.id}/visao`, dot: App.clientColor(p), base: true });
        SECTIONS.filter((s) => s.key !== "visao").forEach((s) => add(`${p.client_name} · ${s.label}`, "Cliente", { href: `#/p/${p.id}/${s.key}`, dot: App.clientColor(p) }));
      });
    } else if (App.p) {
      SECTIONS.filter((s) => !s.admin).forEach((s) => add(s.label, "Página", { href: `#/p/${App.p.id}/${s.key}`, icon: s.icon, base: true }));
    }
    const posts = admin ? (App.allPosts || []) : (App.posts || []);
    posts.filter((x) => x.title).forEach((x) => {
      const p = App.projects.find((q) => q.id === x.project_id) || App.p; if (!p) return;
      add(x.title, `${admin ? App.firstName(p.client_name) + " · " : ""}${M.isTask(x) ? M.dtypeOf(x, App.ws).label : M.fmtLabel(x.format)}${x.date ? " · " + U.fmtDate(x.date) : ""} · ${M.statusLabel ? M.statusLabel(x) : x.status}`, { href: `#/p/${p.id}/${M.isTask(x) ? "demandas" : "calendario"}/${x.id}`, dot: App.clientColor(p) });
    });
    if (admin) (App.refs || []).forEach((r) => add(r.title || "Referência sem título", `Estúdio · ${r.kind === "audio" ? "Áudio" : M.fmtLabel(r.format)}${r.status === "rascunho" ? " · para aprovar" : ""}`, { href: r.kind === "audio" ? "#/estudio/audios" : `#/estudio/ref/${r.id}`, icon: r.kind === "audio" ? "music" : "play" }));
    return out;
  }
  App.openPalette = () => {
    if (document.getElementById("kbar")) return;
    const all = paletteItems();
    let sel = 0, shown = [];
    const wrap = document.createElement("div");
    wrap.id = "kbar"; wrap.className = "kbar-wrap";
    wrap.innerHTML = `<div class="kbar" role="dialog" aria-label="Buscar"><div class="kbar-in">${U.icon("search", 17)}<input id="kbar-q" placeholder="Buscar cliente, conteúdo, referência ou ação" autocomplete="off"><kbd>Esc</kbd></div><div class="kbar-list" id="kbar-list"></div></div>`;
    document.body.appendChild(wrap);
    const input = wrap.querySelector("#kbar-q"), listEl = wrap.querySelector("#kbar-list");
    const close = () => wrap.remove();
    const draw = () => {
      const q = norm(input.value).split(/\s+/).filter(Boolean);
      shown = (q.length ? all.filter((it) => { const h = norm(it.label + " " + it.sub); return q.every((t) => h.includes(t)); }) : all.filter((it) => it.base)).slice(0, 40);
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      listEl.innerHTML = shown.length ? shown.map((it, i) => `<button class="kbar-it ${i === sel ? "on" : ""}" data-i="${i}">${it.dot ? `<span class="cdot" style="background:${it.dot}"></span>` : `<span class="kbar-ic">${U.icon(it.icon || "next", 15)}</span>`}<span class="kbar-t">${U.esc(it.label)}</span><span class="kbar-s">${U.esc(it.sub)}</span></button>`).join("") : `<div class="kbar-empty">Nada encontrado.</div>`;
      const on = listEl.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
    };
    const go = (it) => {
      close(); if (!it) return;
      if (it.href && it.href[0] !== "#") location.href = it.href; else if (it.href) App.go(it.href);
      else if (it.action && App.actions[it.action]) { const fake = document.createElement("button"); Object.entries(it.data || {}).forEach(([k, v]) => (fake.dataset[k] = v)); App.actions[it.action](fake); }
    };
    input.addEventListener("input", () => { sel = 0; draw(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); draw(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      else if (e.key === "Enter") { e.preventDefault(); go(shown[sel]); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    });
    listEl.addEventListener("click", (e) => { const b = e.target.closest(".kbar-it"); if (b) go(shown[+b.dataset.i]); });
    wrap.addEventListener("mousedown", (e) => { if (e.target === wrap) close(); });
    draw(); input.focus();
  };
  App.actions.palette = () => App.openPalette();

  // barra inferior no celular
  function tabbar() {
    const r = App.route || {};
    const t = (href, icon, label, on) => `<a href="${href}" class="${on ? "on" : ""}">${U.icon(icon, 20)}<span>${label}</span></a>`;
    const menu = `<button data-action="open-side">${U.icon("menu", 20)}<span>Menu</span></button>`;
    if (App.isAdmin()) return `<nav class="tabbar">${t("#/", "home", "Hoje", r.name === "today")}${t("#/estudio", "bolt", "Estúdio", r.name === "estudio")}<button class="tab-mic" data-action="voice" aria-label="Falar uma demanda">${U.icon("mic", 22)}</button>${t("#/clientes", "users", "Clientes", r.name === "home" || r.name === "project")}${menu}</nav>`;
    const pid = App.p && App.p.id;
    if (!pid) return "";
    return `<nav class="tabbar">${t(`#/p/${pid}/visao`, "home", "Semana", r.section === "visao")}${t(`#/p/${pid}/roteiros`, "camera", "Gravar", r.section === "roteiros")}${t(`#/p/${pid}/aprovacao`, "checkCircle", "Aprovar", r.section === "aprovacao")}${menu}</nav>`;
  }

  function shell(content, { title = "", sub = "", actions = "", crumbs = [] } = {}) {
    const p = App.p;
    const admin = App.isAdmin();
    const counts = p ? navCounts() : {};
    const sec = App.route.section;
    let lastGroup = null;
    const nav = p ? SECTIONS.filter((s) => !s.admin || admin).map((s) => {
      const head = s.group !== lastGroup && s.group ? `<div class="nav-label">${s.group}</div>` : "";
      lastGroup = s.group;
      return `${head}<a href="#/p/${p.id}/${s.key}" class="nav-item ${sec === s.key ? "on" : ""}">${U.icon(s.icon, 16)}<span>${s.label}</span>${counts[s.key] ? `<b class="count">${counts[s.key]}</b>` : ""}</a>`;
    }).join("") : `
      <a href="#/" class="nav-item ${App.route.name === "today" ? "on" : ""}">${U.icon("home", 16)}<span>Hoje</span>${App.todayCount ? `<b class="count">${App.todayCount}</b>` : ""}</a>
      <a href="#/estudio" class="nav-item ${App.route.name === "estudio" ? "on" : ""}">${U.icon("bolt", 16)}<span>Estúdio</span>${App.refs && App.refs.some((r) => r.status === "rascunho") ? `<b class="count">${App.refs.filter((r) => r.status === "rascunho").length}</b>` : ""}</a>
      <a href="estudio/" class="nav-item">${U.icon("edit", 16)}<span>Criação</span></a>
      <a href="#/clientes" class="nav-item ${App.route.name === "home" ? "on" : ""}">${U.icon("users", 16)}<span>Clientes</span></a>
      <a href="#/config" class="nav-item ${App.route.name === "config" ? "on" : ""}">${U.icon("settings", 16)}<span>Configurações</span></a>`;
    const crumbHtml = crumbs.map((c, i) => (i === crumbs.length - 1 ? `<b>${U.esc(c.label)}</b>` : `<a href="${c.href}">${U.esc(c.label)}</a><span class="sl">/</span>`)).join("");
    document.getElementById("root").innerHTML = `
      <div class="app">
        <aside class="side" id="side">
          <div class="side-top">
            <div class="brand"><div class="logo">IH</div>Ian Henrique</div>
            ${App.themeBtn()}
            <button class="icon-btn only-mobile" data-action="close-side" aria-label="Fechar menu">${U.icon("x", 16)}</button>
          </div>
          ${switcher()}
          <nav class="nav">${nav}</nav>
          <div class="side-foot">
            ${App.isStandalone() ? "" : `<button class="side-install" data-action="install-app">${U.icon("phone", 15)} Instalar no celular</button>`}
            ${App.B.demo ? `<button class="demo-switch" data-action="switch-role">${U.icon("refresh", 14)} Ver como ${admin ? "cliente" : "Ian"}</button>` : ""}
            ${!admin && cfg.WHATSAPP ? `<a class="btn btn-block" target="_blank" rel="noopener" href="https://wa.me/${U.esc(cfg.WHATSAPP)}">${U.icon("whatsapp", 15)} Falar com o ${U.esc(App.firstName(App.adminName()))}</a>` : ""}
            <div class="me">
              <div class="avatar avatar-sm">${U.esc(U.initials(App.myName()))}</div>
              <div class="me-info"><div class="me-name">${U.esc(App.myName())}</div><div class="me-role">${admin ? "Estrategista" : "Cliente"}</div></div>
              <button class="icon-btn" data-action="logout" title="Sair" aria-label="Sair">${U.icon("logout", 16)}</button>
            </div>
          </div>
        </aside>
        <div class="side-scrim" data-action="close-side"></div>
        <main class="main">
          <header class="top">
            <button class="icon-btn only-mobile" data-action="open-side" aria-label="Abrir menu">${U.icon("menu", 18)}</button>
            <div class="crumbs">${crumbHtml}</div>
            <button class="kbar-btn" data-action="palette" aria-label="Buscar">${U.icon("search", 15)}<span>Buscar</span><kbd>Ctrl K</kbd></button>
            <span class="save-state" id="save-state"></span>
            ${App.B.demo ? `<span class="demo-note">${App.B.persistent ? "Demonstração" : "Demonstração · este navegador não guarda dados"} · vendo como ${admin ? "Ian" : "cliente"}</span>` : ""}
          </header>
          <div class="page" id="view">
            ${title ? `<div class="ph"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${actions ? `<div class="ph-actions">${actions}</div>` : ""}</div>` : ""}
            ${content}
          </div>
        </main>
        ${tabbar()}
        ${admin ? `<button class="mic-fab" data-action="voice" title="Falar uma demanda (tecla M)" aria-label="Falar uma demanda">${U.icon("mic", 22)}</button>` : ""}
      </div>`;
  }
  App.shell = shell;

  Object.assign(App.actions, {
    "open-side": () => document.getElementById("side").classList.add("open"),
    "close-side": () => document.getElementById("side").classList.remove("open"),
    "close-modal": () => U.closeModal(),
    theme: (el) => {
      const t = App.theme() === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", t);
      try { localStorage.setItem("portal-theme", t); } catch (e) {}
      document.querySelectorAll(".theme-btn").forEach((b) => (b.outerHTML = App.themeBtn()));
    },
    "ws-menu": (el) => {
      const m = document.getElementById("ws-menu"); if (!m) return;
      m.hidden = !m.hidden;
      if (!m.hidden) setTimeout(() => document.addEventListener("click", function off(e) { if (!e.target.closest(".switch")) { m.hidden = true; document.removeEventListener("click", off); } }), 0);
    }
  });

  function render() {
    const sec = App.route.section;
    const v = App.views[sec] || App.views.visao;
    const meta = SECTIONS.find((s) => s.key === sec);
    const out = v.render();
    const html = typeof out === "string" ? out : out.html;
    const crumbs = [];
    if (App.isAdmin()) crumbs.push({ label: "Clientes", href: "#/clientes" }, { label: App.p.client_name, href: `#/p/${App.p.id}/visao` });
    if (out.crumb) crumbs.push({ label: meta.label, href: `#/p/${App.p.id}/${sec}` }, { label: out.crumb });
    else if (sec !== "visao" || !App.isAdmin()) crumbs.push({ label: meta.label });
    shell(html, { title: out.title != null ? out.title : meta.label, sub: out.sub || "", actions: out.actions || "", crumbs });
    v.mount && v.mount(document.getElementById("view"));
    App.resumeFocus && App.resumeFocus();
  }
  App.render = render;

  // ---------------- componentes ----------------
  App.statusBadge = (s, x) => { const st = M.STATUS[s] || { label: s, tone: "slate" }; return `<span class="st tone-${st.tone}"><i></i>${x && M.isTask(x) ? M.statusLabel(x) : st.label}</span>`; };
  App.lineOf = (id) => (App.p && App.p.strategy.lines || []).find((l) => l.id === id);
  App.lineChip = (id) => { const l = App.lineOf(id); return l ? `<span class="line-chip"><i style="background:${U.esc(l.color)}"></i>${U.esc(l.name)}</span>` : ""; };
  App.turnTag = (post) => {
    const t = M.turn(post);
    if (!t) return "";
    const mine = (t === "admin") === App.isAdmin();
    return `<span class="turn ${mine ? "turn-me" : ""}">${mine ? "Sua vez" : "Com " + App.other()}</span>`;
  };
  App.formatTag = (f) => `<span class="tag">${U.esc((M.FORMATS[f] || { label: f }).label)}</span>`;
  App.shortDate = (iso) => { if (!iso) return "Sem data"; const d = U.parseDate(iso); return `${U.DIAS_CURTO[d.getDay()]}, ${d.getDate()} ${U.MES_CURTO[d.getMonth()]}`; };

  App.postRow = (x, { section, showTurn = true } = {}) => `
    <a class="row" href="#/p/${App.p.id}/${section || "calendario"}/${x.id}">
      <span class="row-date ${M.isLate(x) ? "late" : ""}">${App.shortDate(x.date)}</span>
      <div class="row-main"><span class="row-title">${U.esc(x.title)}</span></div>
      <div class="row-end">${App.statusBadge(x.status)}</div>
    </a>`;

  App.empty = (title, text, action = "") => `
    <div class="empty"><h4>${title}</h4><p>${text}</p>${action}</div>`;

  App.saveProject = async (patch, okMsg) => {
    const p = await App.run(() => App.B.updateProject(App.p.id, patch), { ok: okMsg });
    Object.assign(App.p, patch);
    const i = App.projects.findIndex((x) => x.id === App.p.id);
    if (i >= 0) App.projects[i] = Object.assign(App.projects[i], patch);
    return p;
  };

  App.weekLabel = (p) => {
    const week = App.week(p);
    if (week === 0) return `Começa em ${App.daysToStart(p)} dia${App.daysToStart(p) === 1 ? "" : "s"}`;
    return `Semana ${week}`;
  };

  // ---------------- painel do Ian (todos os clientes) ----------------
  let showArchived = false;
  function renderDashboard() {
    App.route = { name: "home" };
    const list = App.projects.filter((p) => !!p.archived === showArchived);
    const all = App.allPosts || [];
    let tMine = 0, tLate = 0;
    const rows = list.map((p) => {
      const posts = all.filter((x) => x.project_id === p.id);
      const pend = App.pending(p, posts);
      const late = posts.filter(M.isLate).length;
      tMine += pend.mine.length; tLate += late;
      const next = posts.filter((x) => x.date && x.date >= U.todayIso() && x.status !== "publicado").sort((a, b) => a.date.localeCompare(b.date))[0];
      const av = App.url((p.settings || {}).avatar);
      const cw = App.currentWeek(p);
      const wItems = App.weekItems(p, cw, posts);
      const wDone = wItems.filter(M.isDone).length;
      const spent = posts.filter((x) => App.weekOf(p, x.date) === cw).reduce((a, x) => a + (+x.spent_min || 0), 0);
      return `
        <tr class="link" data-href="#/p/${p.id}/visao">
          <td><div class="cell-client"><span class="cdot" style="background:${App.clientColor(p)}"></span><div class="avatar avatar-lg">${av ? `<img src="${U.esc(av)}" alt="">` : U.esc(U.initials(p.client_name))}</div><div><b>${U.esc(p.client_name)}</b><small>${U.esc(p.profession || "")}</small></div></div></td>
          <td class="hide-m muted small">${U.esc(M.scheduleText(M.scheduleOf(p, App.ws)))}</td>
          <td><div class="prog"><div class="prog-bar green"><span style="width:${wItems.length ? (wDone / wItems.length) * 100 : 0}%"></span></div><small>${App.weekLabel(p)} · ${wItems.length ? `${wDone} de ${wItems.length} prontos` : "nada planejado"}</small></div></td>
          <td class="n">${pend.mine.length ? `<span>${pend.mine.length}</span>` : `<span class="zero">0</span>`}${late ? ` <span class="late-tag">· ${late} atrasado${late > 1 ? "s" : ""}</span>` : ""}</td>
          <td class="n hide-m">${spent ? App.fmtMin(spent) : `<span class="zero">0</span>`}</td>
        </tr>`;
    });

    const paths = list.map((p) => (p.settings || {}).avatar).filter(Boolean);
    const needUrls = paths.some((x) => !App.urls[x] && !x.startsWith("data:"));

    shell(`
      <div class="dash-tools">
        <div class="seg">
          <button class="${!showArchived ? "on" : ""}" data-action="dash-archived" data-v="0">Ativos <b>${App.projects.filter((p) => !p.archived).length}</b></button>
          <button class="${showArchived ? "on" : ""}" data-action="dash-archived" data-v="1">Arquivados <b>${App.projects.filter((p) => p.archived).length}</b></button>
        </div>
      </div>
      ${rows.length ? `
        <div class="tbl-wrap"><table class="tbl tbl-cards">
          <thead><tr><th>Cliente</th><th class="hide-m">Agenda</th><th>Esta semana</th><th class="n">Com você</th><th class="n hide-m">Horas na semana</th></tr></thead>
          <tbody>${rows.join("")}</tbody>
        </table></div>` : App.empty(showArchived ? "Nenhum projeto arquivado" : "Nenhum cliente ainda", showArchived ? "Projetos arquivados aparecem aqui." : "Crie o primeiro projeto e envie o acesso para o cliente.", showArchived ? "" : `<button class="btn btn-primary" data-action="new-project">${U.icon("plus", 15)} Novo cliente</button>`)}
    `, {
      title: "Clientes",
      sub: tMine ? `${tMine} ${tMine === 1 ? "item espera" : "itens esperam"} por você${tLate ? `, ${tLate} com data vencida` : ""}.` : "Nada esperando por você agora.",
      actions: `<button class="btn btn-primary" data-action="new-project">${U.icon("plus", 15)} Novo cliente</button>`,
      crumbs: [{ label: "Clientes" }]
    });
    document.querySelectorAll("tr[data-href]").forEach((tr) => tr.addEventListener("click", () => (location.hash = tr.dataset.href)));

    if (needUrls) App.B.fileUrls(paths).then((u) => { Object.assign(App.urls, u); if (App.route.name === "home") renderDashboard(); });
  }

  App.actions["dash-archived"] = (el) => { showArchived = el.dataset.v === "1"; renderDashboard(); };

  // ---------------- agenda de postagem (editor) ----------------
  const schRow = (s, i) => `
    <div class="sch-row" data-i="${i}">
      <select data-k="d" aria-label="Dia">${[1, 2, 3, 4, 5, 6, 7].map((d) => `<option value="${d}" ${+s.d === d ? "selected" : ""}>${M.WEEKDAYS[d]}</option>`).join("")}</select>
      <select data-k="format" aria-label="Formato">${Object.entries(M.FORMATS).map(([k, v]) => `<option value="${k}" ${s.format === k ? "selected" : ""}>${v.label}</option>`).join("")}</select>
      <button class="icon-btn" type="button" data-sch-rm="${i}" aria-label="Remover">${U.icon("trash", 15)}</button>
    </div>`;
  App.scheduleBlock = (list, hint) => `
    <div class="sch">
      <div class="sch-list">${list.map(schRow).join("")}</div>
      <button class="btn btn-ghost btn-sm sch-add" type="button">${U.icon("plus", 14)} Adicionar dia</button>
      ${hint ? `<p class="muted small">${hint}</p>` : ""}
    </div>`;
  App.bindSchedule = (root, initial) => {
    let list = U.clone(initial || []);
    const box = root.querySelector(".sch-list");
    const sync = () => box.querySelectorAll(".sch-row").forEach((r) => { const it = list[+r.dataset.i]; it.d = +r.querySelector("[data-k=d]").value; it.format = r.querySelector("[data-k=format]").value; });
    const draw = () => (box.innerHTML = list.map(schRow).join(""));
    box.addEventListener("click", (e) => { const b = e.target.closest("[data-sch-rm]"); if (!b) return; sync(); list.splice(+b.dataset.schRm, 1); draw(); });
    root.querySelector(".sch-add").onclick = () => {
      sync();
      const used = new Set(list.map((x) => x.d));
      const d = [1, 2, 3, 4, 5, 6, 7].find((x) => !used.has(x)) || 1;
      list.push({ d, format: "reels" }); list.sort((a, b) => a.d - b.d); draw();
    };
    return () => { sync(); return list.slice().sort((a, b) => a.d - b.d).map((x) => ({ d: x.d, format: x.format })); };
  };

  // ---------------- criar / editar projeto ----------------
  function projectForm(p = {}) {
    return `
      <form id="f-project" class="grid-2">
        <label class="field col-2"><span>Nome do cliente (como aparece no portal)</span><input name="client_name" required value="${U.esc(p.client_name || "")}" placeholder="Ex.: Dra. Ana Lima"></label>
        <label class="field"><span>Profissão</span><input name="profession" value="${U.esc(p.profession || "")}" placeholder="Ex.: Nutricionista"></label>
        <label class="field"><span>@ do Instagram</span><input name="instagram" value="${U.esc(p.instagram || "")}" placeholder="sem o @"></label>
        <label class="field col-2"><span>WhatsApp do cliente <em>para lembretes, com DDD</em></span><input name="phone" inputmode="tel" value="${U.esc((p.settings || {}).phone || "")}" placeholder="77 99999-9999"></label>
        <label class="field col-2"><span>E-mail do cliente (é com ele que o cliente cria o acesso)</span><input name="client_email" type="email" value="${U.esc(p.client_email || "")}" placeholder="cliente@email.com"></label>
        ${p.id ? `<label class="field col-2"><span>Regras de conteúdo deste cliente <em>a IA segue sempre</em></span><textarea name="rules" rows="4" placeholder="Tom, palavras que não pode usar, cuidados do conselho de classe">${U.esc((p.settings || {}).rules || "")}</textarea></label>` : ""}
        <label class="field col-2"><span>Início do projeto <em>a semana 1 começa na segunda dessa data</em></span><input name="start_date" type="date" required value="${U.esc(p.start_date || U.todayIso())}"></label>
        ${p.id ? "" : `<div class="col-2"><div class="field-label">Agenda de postagem</div>${App.scheduleBlock(M.scheduleOf(null, App.ws), "Toda semana esses conteúdos entram sozinhos em Demandas.")}</div>
        <label class="ck col-2"><input type="checkbox" name="template" checked><span>Criar as tarefas de início de projeto (call de imersão, manual da marca, relatórios)</span></label>`}
      </form>`;
  }
  const readProjectForm = (f) => ({
    client_name: f.client_name.value.trim(),
    profession: f.profession.value.trim(),
    instagram: f.instagram.value.trim().replace(/^@/, ""),
    client_email: f.client_email.value.trim().toLowerCase() || null,
    start_date: f.start_date.value
  });

  App.actions["new-project"] = () => {
    U.modal({
      title: "Novo cliente",
      body: projectForm(),
      actions: `<button class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary" id="btn-create">Criar projeto</button>`,
      onOpen: (w) => {
        const getSchedule = App.bindSchedule(w, M.scheduleOf(null, App.ws));
        w.querySelector("#btn-create").onclick = async () => {
          const f = w.querySelector("#f-project");
          if (!f.reportValidity()) return;
          const data = { ...readProjectForm(f), milestones: M.DEFAULT_MILESTONES(), strategy: M.EMPTY_STRATEGY(), briefing: { answers: {}, files: [] }, settings: { checklist: M.DEFAULT_CHECKLIST, schedule: getSchedule(), phone: App.normPhone(f.phone.value), ...(App.ws && App.ws.briefing_q && App.ws.briefing_q.length ? { briefing_q: App.ws.briefing_q } : {}) } };
          const useTpl = f.template && f.template.checked;
          const p = await App.run(() => App.B.createProject(data));
          if (useTpl) await App.run(() => App.B.createPosts(M.buildFromTemplate(p, App.ws)));
          await refreshProjects();
          U.closeModal();
          location.hash = `#/p/${p.id}/visao`;
          setTimeout(() => App.actions["invite"](), 400);
        };
      }
    });
  };

  App.inviteText = (p) => {
    const link = location.origin + location.pathname;
    return `Oi, ${App.firstName(p.client_name)}! Seu portal do projeto está pronto. Lá você acompanha estratégia, calendário, roteiros, aprovações e resultados.\n\n1. Acesse: ${link}\n2. Clique em "Primeiro acesso"\n3. Use o e-mail ${p.client_email || "(cadastre o e-mail no projeto)"} e crie sua senha.\n\nComece pelo briefing, leva uns 10 minutos.`;
  };

  App.actions["invite"] = () => {
    const p = App.p; if (!p) return;
    const txt = App.inviteText(p);
    U.modal({
      title: "Mandar acesso para o cliente",
      body: `<p class="muted">Copie a mensagem e envie pelo WhatsApp. O cliente só consegue criar o acesso com o e-mail cadastrado no projeto.</p><textarea class="invite-text" rows="9" readonly>${U.esc(txt)}</textarea>`,
      actions: `<button class="btn btn-ghost" data-action="close-modal">Fechar</button><button class="btn btn-primary" id="btn-copy">${U.icon("copy")} Copiar mensagem</button>`,
      onOpen: (w) => {
        w.querySelector("#btn-copy").onclick = async () => {
          try { await navigator.clipboard.writeText(txt); U.toast("Mensagem copiada."); }
          catch (e) { const t = w.querySelector("textarea"); t.select(); document.execCommand("copy"); U.toast("Mensagem copiada."); }
        };
      }
    });
  };

  App.actions["project-settings"] = async () => {
    const p = App.p;
    let members = [];
    try { members = await App.B.projectMembers(p.id); } catch (e) {}
    const av = App.url(p.settings.avatar);
    U.modal({
      title: `Configurações · ${U.esc(p.client_name)}`,
      wide: true,
      body: `
        <div class="settings-grid">
          <div>
            <div class="avatar-edit">
              <div class="avatar avatar-xl" id="av-prev">${av ? `<img src="${U.esc(av)}" alt="">` : U.esc(U.initials(p.client_name))}</div>
              <button class="btn btn-ghost btn-sm" type="button" id="btn-av">${U.icon("upload", 15)} Foto ou logo</button>
            </div>
            ${projectForm(p)}
            <div class="access-box">
              <b>Acesso do cliente</b>
              ${members.length ? members.map((m) => `<div class="ok-line">${U.icon("checkCircle", 15)} ${U.esc(m.email)} já criou o acesso</div>`).join("") : `<div class="muted small">O cliente ainda não criou o acesso.</div>`}
              <button class="link-btn small" type="button" data-action="invite">Ver mensagem de convite</button>
            </div>
          </div>
          <div>
            <div class="field-label">Agenda de postagem</div>
            ${App.scheduleBlock(M.scheduleOf(p, App.ws), "Mudanças valem a partir dos dias que ainda não entraram no quadro. O que já está no quadro você muda direto nele.")}
            <div class="danger-zone">
              <button class="btn btn-ghost btn-sm" type="button" id="btn-archive">${U.icon("archive", 15)} ${p.archived ? "Reativar projeto" : "Arquivar projeto"}</button>
              <button class="btn btn-ghost btn-sm danger-text" type="button" id="btn-del">${U.icon("trash", 15)} Excluir projeto</button>
            </div>
          </div>
        </div>`,
      actions: `<button class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary" id="btn-save">Salvar</button>`,
      onOpen: (w) => {
        let newAvatar = null;
        const getSchedule = App.bindSchedule(w, M.scheduleOf(p, App.ws));
        w.querySelector("#btn-av").onclick = async () => {
          const [file] = await U.pickFiles({ accept: "image/*" }); if (!file) return;
          const f2 = await U.compressImage(file, 600);
          newAvatar = await App.run(() => App.B.upload(p.id, f2));
          const u = (await App.B.fileUrls([newAvatar]))[newAvatar]; App.urls[newAvatar] = u;
          w.querySelector("#av-prev").innerHTML = `<img src="${U.esc(u)}" alt="">`;
        };
        w.querySelector("#btn-save").onclick = async () => {
          const f = w.querySelector("#f-project"); if (!f.reportValidity()) return;
          const patch = readProjectForm(f);
          patch.settings = { ...p.settings, phone: App.normPhone(f.phone.value), schedule: getSchedule(), rules: f.rules ? f.rules.value : (p.settings.rules || "") };
          if (newAvatar) patch.settings.avatar = newAvatar;
          await App.saveProject(patch, "Cliente atualizado.");
          const mon = M.monday(U.today());
          const n = await App.fillWeeks(App.p, [mon, U.addDays(mon, 7)]);
          if (n) App.posts = await App.B.listPosts(p.id);
          U.closeModal(); render();
        };
        w.querySelector("#btn-archive").onclick = async () => {
          await App.saveProject({ archived: !p.archived }, p.archived ? "Projeto reativado." : "Projeto arquivado.");
          U.closeModal(); render();
        };
        w.querySelector("#btn-del").onclick = async () => {
          U.closeModal();
          const name = await U.prompt("Excluir projeto", { label: `Isso apaga tudo do projeto de ${p.client_name} e não tem volta. Para confirmar, digite EXCLUIR.`, ok: "Excluir para sempre" });
          if ((name || "").trim().toUpperCase() !== "EXCLUIR") return;
          await App.run(() => App.B.deleteProject(p.id), { ok: "Projeto excluído." });
          await refreshProjects(); App.p = null; App.go("#/clientes");
        };
      }
    });
  };

  App.lanes = (posts) => M.PHASES.map((ph) => ({
    ...ph,
    mine: (ph.owner === "admin") === App.isAdmin(),
    items: posts.filter((x) => !M.isTask(x) && ph.statuses.includes(x.status))
  }));

  window.addEventListener("DOMContentLoaded", boot);
})();
