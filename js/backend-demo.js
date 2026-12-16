/* Modo demonstração: dados guardados só neste navegador */
(function () {
  const KEY = "portal-demo-v8";
  const ts = (n) => new Date(Date.now() + n * 86400000).toISOString();

  const avatar = (txt, bg) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="${bg}"/><text x="100" y="124" text-anchor="middle" font-family="Helvetica, Arial" font-weight="600" font-size="70" fill="#fff">${txt}</text></svg>`);

  function seed() {
    if (window.__PORTAL_SEED) return window.__PORTAL_SEED();
    const ian = { id: "u-ian", email: "ian@demo.com", name: "Ian Henrique", role: "admin", project_id: null };
    const fat = { id: "u-fat", email: "fathima@demo.com", name: "Fáthima Oliveira", role: "client", project_id: "p-fat" };
    const mon = M.monday(U.today());
    const start = U.iso(mon);
    const base = (o) => Object.assign({
      client_email: null, start_date: start, weeks: 12, archived: false, created_at: ts(-1),
      milestones: [], briefing_status: "pendente", briefing: { answers: {}, files: [] }, strategy: M.EMPTY_STRATEGY()
    }, o);
    const projects = [
      base({ id: "p-fat", client_name: "Dra. Fáthima Oliveira", profession: "Fonoaudióloga", client_email: "fathima@demo.com", created_at: ts(-1),
        settings: { avatar: avatar("FO", "#46543D"), checklist: M.DEFAULT_CHECKLIST, schedule: M.FATHIMA_SCHEDULE(), rules: M.FATHIMA_RULES, gen: [] } }),
      base({ id: "p-tis", client_name: "Tissiana Ramos", profession: "Nutricionista", created_at: ts(-2),
        settings: { avatar: avatar("TR", "#A8864E"), checklist: M.DEFAULT_CHECKLIST, schedule: M.TISSI_SCHEDULE(), gen: [] } }),
      // clientes fictícios, só para ver o portal com quatro clientes
      base({ id: "p-raf", client_name: "Dr. Rafael Menezes", profession: "Dentista", start_date: U.iso(U.addDays(mon, -21)), created_at: ts(-22), briefing_status: "enviado",
        settings: { avatar: avatar("RM", "#3E5C76"), checklist: M.DEFAULT_CHECKLIST, schedule: M.DEFAULT_SCHEDULE(), gen: [] } }),
      base({ id: "p-jul", client_name: "Dra. Juliana Prado", profession: "Advogada de família", start_date: U.iso(U.addDays(mon, -49)), created_at: ts(-50), briefing_status: "enviado",
        settings: { avatar: avatar("JP", "#8A5A44"), checklist: M.DEFAULT_CHECKLIST, schedule: [{ d: 2, format: "reels" }, { d: 4, format: "carrossel" }, { d: 6, format: "pessoal" }], gen: [] } })
    ];
    // conteúdos desta semana e da próxima, já em etapas diferentes para mostrar o fluxo
    const today = U.todayIso();
    const posts = [];
    projects.forEach((p) => {
      [mon, U.addDays(mon, 7)].forEach((m, wi) => {
        M.slotsForWeek(p, null, m).forEach((sl, i) => {
          let status = "ideia";
          if (wi === 0) {
            if (sl.date < today) status = i === 0 ? "publicado" : "aprovado";
            else if (sl.date === today) status = M.FORMATS[sl.format].record ? "roteiro" : "edicao";
            else if (M.FORMATS[sl.format].record) status = "roteiro";
          }
          const fict = p.id === "p-raf" || p.id === "p-jul";
          // como está de verdade: a Dra. posta no dia (Reels ontem, caixinha hoje); o Reels de hoje da Tissi está pronto para postar
          if (wi === 0 && p.id === "p-fat" && sl.date <= today) status = "publicado";
          if (wi === 0 && p.id === "p-tis" && sl.date < today) status = "publicado";
          if (wi === 0 && p.id === "p-tis" && sl.date === today) status = "aprovado";
          if (status === "roteiro") status = "edicao"; // nada vai para gravar sem roteiro
          if (fict && wi === 0 && sl.date > today) status = i % 2 ? "aprovacao" : "edicao";
          posts.push({ id: U.uid(), project_id: p.id, kind: "conteudo", owner: "admin", title: sl.title, format: sl.format, date: sl.date, status,
            media: [], versions: [], script: "", caption: "", notes: "", video_link: "", raw_link: "", published_link: "", spent_min: 0,
            recorded_at: null, approved_at: null, created_at: ts(-1), updated_at: ts(-1) });
          p.settings.gen.push(sl.key);
        });
      });
    });
    // atividade dos clientes fictícios, para aparecer em "Novidades dos clientes"
    const pr = posts.filter((x) => x.project_id === "p-raf"), pj = posts.filter((x) => x.project_id === "p-jul");
    const named = (x, t) => { x.title = t; return x; };
    if (pr[0]) Object.assign(named(pr[0], "Clareamento caseiro: o que ninguém conta"), { status: "aprovado", approved_at: ts(-0.2), updated_at: ts(-0.2) });
    if (pr[1]) Object.assign(named(pr[1], "3 hábitos que mancham os dentes"), { status: "ajuste", updated_at: ts(-0.1), caption: "Três hábitos do dia a dia que deixam os dentes amarelados.",
      parts: { slides: [{ texto: "3 hábitos que mancham seus dentes sem você perceber" }, { texto: "Café sem água depois. Um copo de água logo em seguida já ajuda." }, { texto: "Escovar logo depois de comer fruta ácida. Espere uns 30 minutos." }, { texto: "Pular o fio dental. A mancha começa onde a escova não chega." }, { texto: "Tratamento de clareamento a partir de R$ 800. Agende sua avaliação." }] } });
    if (pr[2]) Object.assign(named(pr[2], "Um dia no consultório"), { status: "gravado", recorded_at: ts(-0.6), updated_at: ts(-0.6) });
    if (pj[0]) Object.assign(named(pj[0], "Guarda compartilhada em 60 segundos"), { status: "aprovado", approved_at: ts(-1.3), updated_at: ts(-1.3) });
    if (pj[1]) named(pj[1], "Pensão: 4 dúvidas que eu mais escuto");
    // a adaptação de exemplo vira o Reels de segunda que vem da Fáthima, pronto para gravar
    const nextReels = posts.find((x) => x.project_id === "p-fat" && x.format === "reels" && x.date >= U.iso(U.addDays(mon, 7)));
    if (nextReels) Object.assign(nextReels, { status: "roteiro", title: "O que eu queria que toda mãe ouvisse no primeiro ano",
      script: "Ninguém me contou isso quando eu comecei a atender crianças, e hoje eu conto para toda mãe que chega no meu consultório.\nA fala do seu filho começa muito antes da primeira palavra. Ela começa quando ele olha para o seu rosto enquanto você conversa com ele, e quando ele aponta para alguma coisa e espera você olhar junto.\nEsses momentos simples do dia, na hora do banho, da troca de fralda ou do almoço, são a base de tudo o que vem depois.\nEntão, quando alguém disser que você precisa esperar ele falar para pensar na comunicação, lembre que ela já está acontecendo agora, todos os dias, dentro da sua casa.\nSe esse vídeo fez sentido para você, salve para lembrar disso amanhã.",
      caption: "A comunicação do seu filho começa muito antes da primeira palavra. Ela aparece no olhar, no apontar e nas trocas simples do dia a dia, como o banho e as refeições.\n\nSalve este vídeo e compartilhe com uma mãe que está vivendo essa fase.",
      parts: { gancho: "Ninguém me contou isso quando eu comecei a atender crianças.", gravacao: "Câmera fixa na altura do peito, com luz de janela de frente. Comece de costas e vire para a câmera exatamente na primeira frase. Uma tomada só, falando com calma, entre 30 e 40 segundos.", edicao: "Gancho em texto grande no topo nos 3 primeiros segundos. Cortes secos, sem respiros. Música suave e baixa." } });
    // demandas que não são conteúdo
    const T = (k) => M.DEMAND_TYPES.find((t) => t.k === k);
    const dd = (n) => U.iso(U.addDays(U.today(), n));
    const demand = (pid, k, title, o = {}) => {
      const t = T(k);
      const checklist = (o.check || t.check).map((c, i) => ({ t: c, ok: i < (o.done || 0) }));
      posts.push({ id: U.uid(), project_id: pid, kind: "tarefa", format: "post", owner: o.owner || t.owner, title, date: o.date, status: o.status || "ideia", est_min: o.est || null,
        notes: o.notes || "", media: [], versions: [], script: "", caption: "", video_link: "", raw_link: "", published_link: "", spent_min: 0, recorded_at: null, approved_at: null,
        parts: { ...M.dtypeSnap(t), prio: o.prio || "normal", approve: o.approve != null ? o.approve : t.approve, checklist, links: o.links || [], entrega: o.entrega || "" },
        created_at: ts(-2), updated_at: ts(o.ago || -1) });
    };
    demand("p-fat", "referencias", "Referências para a minissérie", { status: "edicao", date: dd(2), done: 1, est: 60, notes: "Vídeos no estilo conversa, com câmera parada e luz natural, para a série A infância vista pelos olhos da criança.", links: [{ label: "Pasta de referências", url: "https://drive.google.com" }] });
    demand("p-fat", "pedido", "Enviar fotos do consultório e da equipe", { date: dd(3), check: [], notes: "Fotos na horizontal e na vertical, com luz do dia. Podem ser do celular." });
    demand("p-fat", "pagina", "Página de vendas do workshop", { status: "aprovacao", date: dd(1), done: 4, est: 180, entrega: "Página montada e testada no celular. Falta só a sua aprovação para publicar.", links: [{ label: "Prévia da página", url: "https://example.com" }] });
    demand("p-tis", "briefing", "Briefing da campanha de janeiro", { date: dd(0), prio: "alta", est: 45, notes: "Alinhar oferta, público e orçamento da campanha de consultas." });
    demand("p-tis", "relatorio", "Relatório de dezembro", { date: dd(8), est: 45 });
    demand("p-raf", "perfil", "Bio e destaques novos", { status: "aprovacao", date: dd(1), done: 4, entrega: "Bio nova e 5 capas de destaque prontas." });
    demand("p-jul", "anuncio", "Campanha de consultas de janeiro", { status: "edicao", date: dd(4), done: 2, prio: "urgente", est: 120 });
    const comments = pr[1] ? [{ id: U.uid(), project_id: "p-raf", post_id: pr[1].id, author_id: null, author_name: "Rafael Menezes", slide: 2, body: "Troca \"tratamento\" por \"acompanhamento\" e tira o preço do último slide.", resolved: false, created_at: ts(-0.1) }] : [];

    // referências de exemplo (ilustrativas, sem link)
    const cover = (txt, a, b) => {
      const words = txt.split(" "), lines = []; let cur = "";
      words.forEach((w) => { if ((cur + " " + w).trim().length > 16) { lines.push(cur.trim()); cur = w; } else cur += " " + w; });
      if (cur.trim()) lines.push(cur.trim());
      const t = lines.slice(0, 5).map((l, i) => `<text x="135" y="${200 + i * 34 - lines.length * 12}" text-anchor="middle" font-family="Helvetica, Arial" font-weight="700" font-size="25" fill="#fff">${l.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`).join("");
      return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="270" height="480"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="270" height="480" fill="url(#g)"/><circle cx="135" cy="390" r="26" fill="rgba(255,255,255,.18)"/><path d="M128 377v26l21-13z" fill="#fff"/>${t}</svg>`);
    };
    const wk = U.iso(mon);
    const R = (o) => Object.assign({ id: U.uid(), created_at: ts(-1), kind: "modelo", week: null, url: "", views: null, likes: null, comments: null, handle: "", status: "ok", source: "", adapt: {}, day: null, clients: [], why: "", hook: "", recording: "", editing: "", cover: null }, o);
    const refs = [
      R({ kind: "trend", week: wk, format: "reels", title: "Fala de costas que vira para a câmera", hook: "Ninguém me contou isso quando eu comecei",
        recording: "Câmera fixa na altura do peito, luz de janela de frente. Começa de costas e vira exatamente no gancho. Uma tomada só, de 20 a 30 segundos.",
        editing: "Gancho em texto grande no topo nos 3 primeiros segundos. Corte seco a cada frase, sem respiros. Música baixa por baixo da fala.",
        why: "O giro prende o olho no primeiro segundo e o gancho de confissão abre curiosidade.", cover: cover("Ninguém me contou isso quando eu comecei", "#2b2f36", "#5b6470") }),
      R({ kind: "trend", week: wk, format: "react", title: "Reagindo a vídeo viral da área", hook: "Esse vídeo viralizou, mas tem um ponto que me preocupa",
        recording: "Vídeo original em cima e você embaixo, no recurso de remix. Pausa o vídeo nos momentos em que vai comentar e fala olhando para a câmera.",
        editing: "Corte seco nas pausas. Zoom leve quando aponta o ponto principal. Texto curto na tela só com a ideia central.",
        why: "Pega carona num assunto que já está circulando e posiciona como quem explica com calma.", cover: cover("Esse vídeo viralizou, mas tem um ponto que me preocupa", "#3a2f45", "#7a5c8f") }),
      R({ kind: "trend", week: wk, format: "carrossel", title: "Carrossel com print da pergunta do direct", hook: "A pergunta que mais chega no meu direct",
        recording: "Sem gravação. O primeiro slide é a pergunta, estilizada como print de conversa.",
        editing: "Slide 1 com o print. Slides 2 a 5 com a resposta em frases curtas, uma ideia por slide. Último slide convida a mandar a própria dúvida.",
        cover: cover("A pergunta que mais chega no meu direct", "#33403a", "#6d8476") }),
      R({ kind: "trend", week: wk, format: "pessoal", title: "Um dia comigo em 5 cenas", hook: "O que ninguém vê antes do primeiro atendimento",
        recording: "Cinco cenas curtas do dia, de 2 a 3 segundos cada, gravadas na vertical: chegada, café, preparo da sala, um detalhe do trabalho e o fim do dia.",
        editing: "Cortes no ritmo da música, texto pequeno com o horário em cada cena, uma frase pessoal no final.", cover: cover("O que ninguém vê antes do primeiro atendimento", "#4a3b2c", "#a8864e") }),
      R({ format: "caixinha", title: "Resposta de caixinha em 3 frases", hook: "Me perguntaram e eu respondo", clients: ["p-fat"],
        recording: "Foto de rosto em fundo neutro ou vídeo curto, com a pergunta da caixinha colada no topo.",
        editing: "Pergunta em caixa branca no topo. Resposta em até 3 frases embaixo, letra grande e com bom contraste.", cover: cover("Me perguntaram e eu respondo", "#46543d", "#7d8f6f") }),
      R({ format: "reels", title: "Mito ou verdade com plaquinha", hook: "Mito ou verdade? A resposta surpreende muita gente",
        recording: "Plano médio, você segura duas plaquinhas (mito e verdade). Uma afirmação por vez, levanta a plaquinha e explica em uma frase.",
        editing: "Afirmação em texto na tela antes de cada resposta. Som curto de virada a cada plaquinha, em volume baixo.", cover: cover("Mito ou verdade? A resposta surpreende muita gente", "#2c3a4a", "#5c7896") }),
      R({ format: "carrossel", title: "Erro comum e o que fazer no lugar", hook: "3 erros que parecem certos",
        recording: "Sem gravação. Fotos da cliente em ambiente de trabalho no primeiro e no último slide.",
        editing: "Capa com foto e título curto. Um erro por slide, sempre com o que fazer no lugar. Último slide com pergunta para comentar.", cover: cover("3 erros que parecem certos", "#3d3d3d", "#7a7a7a") }),
      R({ format: "pessoal", title: "Bastidor com legenda de história", hook: "Foi aqui que tudo começou",
        recording: "Foto espontânea no consultório ou num lugar com história. Nada posado.",
        editing: "Foto sem texto. A força está na legenda, contada como história em primeira pessoa.", cover: cover("Foi aqui que tudo começou", "#5a4636", "#b89574") })
    ];
    // adaptação de exemplo já pronta para a Fáthima (na demonstração a IA não está ligada)
    refs[0].adapt = { "p-fat": {
      titulo: "O que eu queria que toda mãe ouvisse no primeiro ano",
      gancho: "Ninguém me contou isso quando eu comecei a atender crianças, e hoje eu conto para toda mãe que chega no meu consultório.",
      roteiro: "Ninguém me contou isso quando eu comecei a atender crianças, e hoje eu conto para toda mãe que chega no meu consultório.\nA fala do seu filho começa muito antes da primeira palavra. Ela começa quando ele olha para o seu rosto enquanto você conversa com ele, e quando ele aponta para alguma coisa e espera você olhar junto.\nEsses momentos simples do dia, na hora do banho, da troca de fralda ou do almoço, são a base de tudo o que vem depois.\nEntão, quando alguém disser que você precisa esperar ele falar para pensar na comunicação, lembre que ela já está acontecendo agora, todos os dias, dentro da sua casa.\nSe esse vídeo fez sentido para você, salve para lembrar disso amanhã.",
      legenda: "A comunicação do seu filho começa muito antes da primeira palavra. Ela aparece no olhar, no apontar e nas trocas simples do dia a dia, como o banho e as refeições.\n\nSalve este vídeo e compartilhe com uma mãe que está vivendo essa fase.",
      gravacao: "Câmera fixa na altura do peito, com luz de janela de frente. A Dra começa de costas e vira para a câmera exatamente na primeira frase. Uma tomada só, falando com calma, entre 30 e 40 segundos.",
      edicao: "Gancho em texto grande no topo nos 3 primeiros segundos, com boa margem para a interface do Instagram. Cortes secos, sem respiros. Música suave e baixa por baixo da fala.",
      at: ts(-0.1) } };
    // o que a busca automática da semana traria (exemplos)
    refs.push(
      R({ kind: "trend", status: "rascunho", week: wk, format: "reels", title: "Três perguntas em sequência rápida", hook: "Responda rápido, sem pensar muito",
        recording: "Plano fechado no rosto. Três perguntas curtas em texto na tela e a resposta falada em uma frase cada.", editing: "Corte a cada resposta, contagem 1, 2, 3 no canto, ritmo rápido.",
        why: "Ritmo rápido segura até o fim. Para saúde, funciona com perguntas que as mães fazem no consultório.", cover: cover("Responda rápido, sem pensar muito", "#2b2f36", "#5b6470") }),
      R({ kind: "trend", status: "rascunho", week: wk, format: "carrossel", title: "Antes de procurar ajuda, observe isto", hook: "4 sinais para observar com calma",
        recording: "Sem gravação. Capa com foto e título; um sinal por slide.", editing: "Slides com muito respiro, uma frase grande e uma explicação curta.",
        why: "Carrossel salvável. Funciona para fono e nutrição sem prometer resultado.", cover: cover("4 sinais para observar com calma", "#33403a", "#6d8476") })
    );
    const A = (o) => R(Object.assign({ kind: "audio", week: wk, format: "reels" }, o));
    refs.push(
      A({ title: "Piano suave em alta (exemplo)", handle: "Áudio original", why: "Bastidores, rotina e vídeos com texto na tela." }),
      A({ title: "Batida leve de virada (exemplo)", handle: "Áudio original", why: "Antes e depois de rotina e transições de cena." }),
      A({ title: "Voz falando \"pode isso?\" (exemplo)", handle: "Áudio viral", why: "Mito ou verdade e respostas curtas de caixinha." }),
      A({ status: "rascunho", title: "Violão acústico tranquilo (exemplo)", handle: "Áudio original", why: "Post pessoal e dia a dia no consultório." })
    );
    // mais virais de exemplo, para completar um por dia na semana
    refs.push(
      R({ kind: "trend", week: wk, format: "reels", title: "Bastidor em POV com texto na tela", hook: "POV: você descobre o que acontece antes da consulta", cover: cover("POV: você descobre o que acontece antes da consulta", "#2c3a4a", "#5c7896"),
        recording: "Câmera na mão, em primeira pessoa, andando pelo ambiente de trabalho. Sem fala.", editing: "Texto na tela em 3 frases curtas, uma por corte, com áudio em alta por baixo.", why: "Formato gringo que funciona sem falar e mostra o trabalho por dentro.", extra: { lang: "en" } }),
      R({ kind: "trend", week: wk, format: "carrossel", title: "Lista de 5 coisas que eu nunca faria", hook: "5 coisas que eu nunca faria como profissional", cover: cover("5 coisas que eu nunca faria", "#3d3d3d", "#7a7a7a"),
        recording: "Sem gravação. Capa com foto de rosto e o título grande.", editing: "Um item por slide, frase curta e explicação de uma linha. Último slide pede para salvar.", why: "Gera autoridade pela negação e muito salvamento.", extra: { lang: "es" } }),
      R({ kind: "trend", week: wk, format: "react", title: "Reagindo a conselho errado da internet", hook: "Vi esse conselho viralizando e preciso comentar", cover: cover("Vi esse conselho viralizando e preciso comentar", "#3a2f45", "#7a5c8f"),
        recording: "Remix com o vídeo original pequeno no canto e você em tela cheia, olhando para a câmera.", editing: "Pausas no vídeo original, legenda curta só nas frases-chave, zoom leve na correção.", why: "Corrige com calma e posiciona como referência no assunto.", extra: { lang: "pt" } })
    );
    // números de exemplo da demonstração e um viral por dia
    const exM = [[1240000, 98000, 2100], [612000, 41000, 980], [388000, 27500, 640], [905000, 66000, 1500], [455000, 31000, 720], [1810000, 140000, 3300], [520000, 36000, 810]];
    const live = refs.filter((r) => r.kind === "trend" && r.status === "ok");
    live.forEach((r, i) => { const m = exM[i % exM.length]; r.views = m[0]; r.likes = m[1]; r.comments = m[2]; r.extra = Object.assign({ lang: "pt" }, r.extra, { demo: true }); });
    const todayIdx = (U.today().getDay() + 6) % 7;
    const order = [refs[0], ...live.filter((r) => r !== refs[0])];
    order.forEach((r, i) => { r.day = U.iso(U.addDays(mon, (todayIdx + i) % 7)); });
    return { users: [ian, fat], projects, posts, comments, results: [], wins: [], refs, workspace: M.DEFAULT_WORKSPACE(), role: null };
  }

  function create() {
    let db;
    try { db = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { db = null; }
    if (!db || !db.projects) db = seed();
    let persistent = true;
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); persistent = true; } catch (e) { persistent = false; } };
    try { localStorage.setItem(KEY + "-t", "1"); localStorage.removeItem(KEY + "-t"); } catch (e) { persistent = false; }
    const wait = (v) => new Promise((r) => setTimeout(() => r(U.clone(v)), 80));
    const me = () => db.users.find((u) => u.role === db.role) || null;
    const listeners = [];

    const B = {
      demo: true,
      get persistent() { return persistent; },
      reset() { try { localStorage.removeItem(KEY); } catch (e) {} db = seed(); },
      async enterAs(role) { db.role = role; save(); listeners.forEach((cb) => cb("SIGNED_IN", { demo: true })); },
      async session() { return db.role ? { demo: true } : null; },
      onAuth(cb) { listeners.push(cb); },
      async signIn() { throw new Error("No modo demonstração, use os botões para entrar como Ian ou como cliente."); },
      async signUp() { throw new Error("No modo demonstração não é preciso criar conta."); },
      async signOut() { db.role = null; save(); },
      async resetPassword() {}, async updatePassword() {},
      async me() { return wait(me()); },
      async updateMyName(name) { const u = me(); if (u) u.name = name; save(); },

      async listProjects() {
        const u = me();
        const list = u.role === "admin" ? db.projects : db.projects.filter((p) => p.id === u.project_id);
        return wait([...list].sort((a, b) => b.created_at.localeCompare(a.created_at)));
      },
      async getProject(id) { return wait(db.projects.find((p) => p.id === id) || null); },
      async createProject(data) {
        const p = { id: U.uid(), created_at: new Date().toISOString(), archived: false, weeks: 12, briefing: {}, briefing_status: "pendente", strategy: {}, settings: {}, milestones: [], ...data };
        db.projects.push(p); save(); return wait(p);
      },
      async updateProject(id, patch) { const p = db.projects.find((x) => x.id === id); Object.assign(p, U.clone(patch)); save(); return wait(p); },
      async deleteProject(id) { db.projects = db.projects.filter((p) => p.id !== id); db.posts = db.posts.filter((p) => p.project_id !== id); save(); },
      async projectMembers(id) { return wait(db.users.filter((u) => u.project_id === id)); },
      async submitBriefing(pid, data, final) { const p = db.projects.find((x) => x.id === pid); p.briefing = U.clone(data); if (final) p.briefing_status = "enviado"; save(); },

      async listPosts(pid) { return wait(db.posts.filter((p) => p.project_id === pid).sort((a, b) => (a.date || "9").localeCompare(b.date || "9"))); },
      async listAllPosts() { return wait(db.posts); },
      async createPosts(list) { const out = list.map((d) => ({ id: U.uid(), media: [], versions: [], spent_min: 0, kind: "conteudo", owner: "admin", created_at: new Date().toISOString(), updated_at: new Date().toISOString(), status: "ideia", ...d })); db.posts.push(...out); save(); return wait(out); },
      async listRefs() { return wait((db.refs || []).slice().sort((a, b) => b.created_at.localeCompare(a.created_at))); },
      async createRef(r) { const x = Object.assign({ id: U.uid(), created_at: new Date().toISOString(), kind: "modelo", week: null, url: "", format: "reels", title: "", hook: "", recording: "", editing: "", why: "", views: null, likes: null, comments: null, handle: "", status: "ok", source: "", adapt: {}, day: null, extra: {}, cover: null, clients: [] }, U.clone(r)); (db.refs = db.refs || []).push(x); save(); return wait(x); },
      async updateRef(id, patch) { const x = db.refs.find((r) => r.id === id); Object.assign(x, U.clone(patch)); save(); return wait(x); },
      async deleteRef(id) { db.refs = db.refs.filter((r) => r.id !== id); save(); },
      async getWorkspace() { return wait(db.workspace || null); },
      async saveWorkspace(data) { db.workspace = U.clone(data); save(); },
      async createPost(data) { const p = { id: U.uid(), media: [], versions: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString(), status: "ideia", ...data }; db.posts.push(p); save(); return wait(p); },
      async updatePost(id, patch) { const p = db.posts.find((x) => x.id === id); Object.assign(p, U.clone(patch), { updated_at: new Date().toISOString() }); save(); return wait(p); },
      async deletePost(id) { db.posts = db.posts.filter((p) => p.id !== id); db.comments = db.comments.filter((c) => c.post_id !== id); save(); },
      async postAction(id, action, link) {
        const p = db.posts.find((x) => x.id === id);
        if (action === "gravado") Object.assign(p, { status: "gravado", raw_link: link || p.raw_link, recorded_at: new Date().toISOString() });
        if (action === "aprovar") Object.assign(p, { status: "aprovado", approved_at: new Date().toISOString() });
        if (action === "ajuste") Object.assign(p, { status: "ajuste" });
        if (action === "concluir") Object.assign(p, { status: "aprovado", parts: { ...(p.parts || {}), ...(link ? { resposta: link } : {}) } });
        if (action === "check" && p.kind === "tarefa") {
          const c = U.clone((p.parts || {}).checklist || []); const i = +link;
          if (c[i]) c[i].ok = !c[i].ok;
          p.parts = { ...(p.parts || {}), checklist: c };
        }
        p.updated_at = new Date().toISOString(); save(); return wait(p);
      },

      async listComments(pid) { return wait(db.comments.filter((c) => c.project_id === pid)); },
      async addComment(c) { const x = { id: U.uid(), author_id: me().id, created_at: new Date().toISOString(), resolved: false, ...c }; db.comments.push(x); save(); return wait(x); },
      async resolveComment(id, resolved = true) { const c = db.comments.find((x) => x.id === id); if (c) c.resolved = resolved; save(); },
      async updateComment(id, patch) { const c = db.comments.find((x) => x.id === id); Object.assign(c, U.clone(patch)); save(); return wait(c); },
      async deleteComment(id) { db.comments = db.comments.filter((c) => c.id !== id); save(); },

      async listResults(pid) { return wait(db.results.filter((r) => r.project_id === pid).sort((a, b) => a.month.localeCompare(b.month))); },
      async saveResult(r) {
        if (r.id) { const x = db.results.find((y) => y.id === r.id); Object.assign(x, U.clone(r)); save(); return wait(x); }
        if (db.results.some((y) => y.project_id === r.project_id && y.month === r.month)) throw new Error("Já existe um relatório para esse mês.");
        const x = { id: U.uid(), created_at: new Date().toISOString(), ...r }; db.results.push(x); save(); return wait(x);
      },
      async deleteResult(id) { db.results = db.results.filter((r) => r.id !== id); save(); },

      async listWins(pid) { return wait(db.wins.filter((w) => w.project_id === pid).sort((a, b) => b.created_at.localeCompare(a.created_at))); },
      async addWin(w) { const x = { id: U.uid(), author_id: me().id, created_at: new Date().toISOString(), ...w }; db.wins.push(x); save(); return wait(x); },
      async updateWin(id, patch) { const w = db.wins.find((x) => x.id === id); Object.assign(w, U.clone(patch)); save(); return wait(w); },
      async deleteWin(id) { db.wins = db.wins.filter((w) => w.id !== id); save(); },

      async upload(pid, file) {
        return new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result);
          r.onerror = () => reject(new Error("Não consegui ler o arquivo."));
          r.readAsDataURL(file);
        });
      },
      async fileUrls(paths) { const o = {}; paths.forEach((p) => { if (p) o[p] = p; }); return o; },
      async removeFile() {}
    };
    return B;
  }

  window.DemoBackend = { create };
})();
