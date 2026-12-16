/* Regras do projeto: etapas, formatos, perguntas do briefing, modelos */
(function () {
  const M = {};

  M.STATUS = {
    ideia:     { label: "Demanda",        turn: "admin",  tone: "slate"  },
    roteiro:   { label: "Para gravar",    turn: "client", tone: "amber"  },
    gravado:   { label: "Gravado",        turn: "admin",  tone: "blue"   },
    edicao:    { label: "Em produção",    turn: "admin",  tone: "blue"   },
    aprovacao: { label: "Para aprovar",   turn: "client", tone: "violet" },
    ajuste:    { label: "Ajuste pedido",  turn: "admin",  tone: "red"    },
    aprovado:  { label: "Aprovado",       turn: "admin",  tone: "green"  },
    agendado:  { label: "Agendado",       turn: null,     tone: "green"  },
    publicado: { label: "Publicado",      turn: null,     tone: "gray"   }
  };

  // Etapas do fluxo (agrupam os status e dão a cor de cada fase)
  M.PHASES = [
    { key: "gravar",   label: "Para gravar",          tone: "amber",  owner: "client", statuses: ["roteiro"],             section: "roteiros" },
    { key: "producao", label: "Em produção",          tone: "blue",   owner: "admin",  statuses: ["gravado", "edicao"],   section: "calendario" },
    { key: "aprovar",  label: "Para aprovar",         tone: "violet", owner: "client", statuses: ["aprovacao"],           section: "aprovacao" },
    { key: "ajuste",   label: "Ajustes",              tone: "red",    owner: "admin",  statuses: ["ajuste"],              section: "aprovacao" },
    { key: "pronto",   label: "Pronto para publicar", tone: "green",  owner: "admin",  statuses: ["aprovado", "agendado"], section: "aprovacao" }
  ];
  M.TONE_DOT = { slate: "#9CA3AF", amber: "#D9922B", blue: "#4B7BE5", violet: "#8B6CE0", red: "#E0614F", green: "#5E8A4B", gray: "#B5B5B5" };
  M.phaseOf = (status) => M.PHASES.find((ph) => ph.statuses.includes(status)) || null;
  M.STATUS_ORDER = Object.keys(M.STATUS);

  M.FORMATS = {
    reels:     { label: "Reels",                 record: true,  video: true  },
    react:     { label: "Reels reagindo",        record: true,  video: true  },
    carrossel: { label: "Carrossel",             record: false },
    caixinha:  { label: "Caixinha de perguntas", record: false },
    pessoal:   { label: "Post pessoal",          record: false },
    post:      { label: "Post",                  record: false },
    stories:   { label: "Stories",               record: true,  video: true  }
  };
  M.fmtLabel = (f) => (M.FORMATS[f] || { label: f || "" }).label;

  // Estrutura de cada formato: o que se preenche em cada tipo de post.
  // k "script" e "caption" são campos do próprio post; o resto fica em post.parts.
  const CAP = (o) => Object.assign({ k: "caption", t: "text", rows: 5, label: "Legenda" }, o || {});
  const REC = { k: "gravacao", t: "text", rows: 3, label: "Como gravar", hint: "o cliente vê antes de gravar", ph: "Enquadramento, cenário, roupa, duração" };
  const EDT = { k: "edicao", t: "text", rows: 3, label: "Como editar", ph: "Cortes, texto na tela, áudio, b-roll" };
  M.STRUCT = {
    reels: [
      { k: "gancho", t: "line", label: "Gancho", ph: "A primeira frase, que prende nos 2 primeiros segundos" },
      { k: "script", t: "text", rows: 9, label: "Roteiro", hint: "o cliente lê no modo gravação", ph: "Escreva como a pessoa vai falar, do gancho ao fim." },
      REC, EDT, CAP()
    ],
    react: [
      { k: "react_url", t: "line", label: "Vídeo que vai reagir", ph: "Link do vídeo original" },
      { k: "gancho", t: "line", label: "Gancho", ph: "A frase de abertura, antes de mostrar o vídeo" },
      { k: "script", t: "text", rows: 8, label: "Roteiro da reação", hint: "marque as pausas com [pausa]", ph: "O que falar em cada pausa do vídeo original." },
      REC, EDT, CAP()
    ],
    carrossel: [
      { k: "slides", t: "slides", label: "Texto dos slides", hint: "o slide 1 é a capa" },
      { k: "design", t: "text", rows: 2, label: "Direção de arte", ph: "Fotos, cores, elementos de cada slide" },
      CAP()
    ],
    caixinha: [
      { k: "qa", t: "qa", label: "Perguntas da caixinha" },
      { k: "design", t: "text", rows: 2, label: "Direção de arte", ph: "Foto de fundo, posição da pergunta" },
      CAP()
    ],
    pessoal: [
      { k: "foto", t: "text", rows: 3, label: "Foto ou momento", ph: "O que mostrar e como fotografar. Nada posado." },
      { k: "texto_imagem", t: "line", label: "Texto na imagem", hint: "opcional" },
      CAP({ rows: 8, hint: "num post pessoal, a força está aqui", ph: "Conte como história, em primeira pessoa." })
    ],
    post: [
      { k: "arte_titulo", t: "line", label: "Título da arte" },
      { k: "arte_texto", t: "text", rows: 3, label: "Texto de apoio da arte" },
      { k: "design", t: "text", rows: 2, label: "Direção de arte", ph: "Foto, cores, elementos" },
      CAP()
    ],
    stories: [
      { k: "telas", t: "screens", label: "Sequência de telas" },
      { k: "cta", t: "line", label: "Chamada final", ph: "O que a pessoa deve fazer no fim" }
    ]
  };
  M.structOf = (f) => M.STRUCT[f] || M.STRUCT.post;
  M.SCREEN_TYPES = ["Vídeo falando", "Foto", "Enquete", "Caixinha", "Link", "Texto"];
  // valor de um campo, de onde quer que ele esteja guardado
  M.partOf = (x, k) => (k === "script" || k === "caption" ? x[k] || "" : ((x.parts || {})[k] != null ? x.parts[k] : ""));
  // slides do carrossel: aceita o formato novo ou um roteiro antigo "SLIDE 1: ..."
  M.slidesOf = (x) => {
    const s = (x.parts || {}).slides;
    if (Array.isArray(s) && s.length) return s;
    const t = String(x.script || "").trim();
    if (!t) return [];
    const parts = t.split(/\n?\s*slide\s*\d+\s*[:\-–.]\s*/i).map((z) => z.trim()).filter(Boolean);
    return (parts.length > 1 ? parts : t.split(/\n{2,}/)).map((texto) => ({ texto }));
  };
  // texto corrido do conteúdo, para a IA e para leitura rápida
  M.contentText = (x) => {
    const P = x.parts || {};
    const out = [];
    M.structOf(x.format).forEach((f) => {
      if (f.t === "slides") M.slidesOf(x).forEach((s, i) => s.texto && out.push(`SLIDE ${i + 1}: ${s.texto}`));
      else if (f.t === "qa") (P.qa || []).forEach((q, i) => (q.pergunta || q.resposta) && out.push(`PERGUNTA ${i + 1}: ${q.pergunta || ""}\nRESPOSTA: ${q.resposta || ""}`));
      else if (f.t === "screens") (P.telas || []).forEach((s, i) => s.texto && out.push(`TELA ${i + 1} (${s.tipo || "Tela"}): ${s.texto}`));
      else { const v = M.partOf(x, f.k); if (String(v).trim()) out.push(`${f.label.toUpperCase()}: ${v}`); }
    });
    return out.join("\n\n");
  };
  // o que se lê no teleprompter
  M.speechText = (x) => x.format === "stories"
    ? ((x.parts || {}).telas || []).filter((t) => (t.texto || "").trim()).map((t, i) => `Tela ${i + 1}${t.tipo ? ` (${t.tipo.toLowerCase()})` : ""}. ${t.texto}`).join("\n\n") || x.script || ""
    : [x.script || ""].join("");
  M.hasContent = (x) => !!M.contentText(x).replace(/LEGENDA:[\s\S]*/, "").trim();

  // Agenda de postagem: dia da semana (1 = segunda ... 7 = domingo) e formato
  M.WEEKDAYS = ["", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
  M.WEEKDAYS_SHORT = ["", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  M.DEFAULT_RULES = [
    "Escreva como uma fala natural entre duas pessoas, com frases completas e longas o bastante para soar como conversa.",
    "Clareza acima de tudo. O gancho tem que prender nos 2 primeiros segundos e ser entendido na hora.",
    "Sem travessão e sem dois pontos no meio da frase.",
    "Analogia ou metáfora só quando encaixar de verdade no assunto.",
    "Nada genérico. Se a frase serviria para qualquer profissional, reescreva com algo específico deste cliente.",
    "Frases concretas e tangíveis, sem repetir a palavra \"não\" a cada linha.",
    "Em vídeo, pelo menos 3 ganchos ao longo do roteiro: o primeiro faz a pessoa querer assistir, os outros seguram a atenção até o fim."
  ].join("\n");
  M.FATHIMA_RULES = [
    "Registro de uma fonoaudióloga com mais de 24 anos de experiência: leve, acolhedor e seguro, sem palavras informais demais.",
    "Nunca soar como cartilha ou conteúdo de instituto.",
    "A escrita nunca pode soar como acusação à mãe, e o gancho não pode fazer a mãe sentir vergonha de curtir o post.",
    "Quanto mais tangível e com identificação para as mães, melhor. Use \"seu filho\" quando fizer sentido.",
    "A mãe precisa se reconhecer já nas primeiras palavras. Partir de cenas do dia a dia que ela vê e mostrar o que acontece por trás delas que ela nem imagina.",
    "Temas de desenvolvimento infantil como um todo, sem ficar preso só à fonoaudiologia."
  ].join("\n");
  M.DEFAULT_SCHEDULE = () => [{ d: 1, format: "reels" }, { d: 3, format: "carrossel" }, { d: 5, format: "reels" }];
  M.FATHIMA_SCHEDULE = () => [{ d: 1, format: "reels" }, { d: 2, format: "caixinha" }, { d: 3, format: "carrossel" }, { d: 4, format: "post" }, { d: 5, format: "reels" }];
  M.TISSI_SCHEDULE = () => [{ d: 2, format: "reels" }, { d: 4, format: "reels" }];
  M.scheduleOf = (p, ws) => {
    const s = p && p.settings && p.settings.schedule;
    if (Array.isArray(s)) return s;
    return (ws && Array.isArray(ws.schedule) && ws.schedule) || M.DEFAULT_SCHEDULE();
  };
  M.scheduleText = (list) => (list || []).slice().sort((a, b) => a.d - b.d).map((s) => `${M.WEEKDAYS_SHORT[s.d]} ${M.fmtLabel(s.format)}`).join(" · ");
  // segunda-feira da semana de uma data
  M.monday = (date) => { const x = new Date(date.getFullYear(), date.getMonth(), date.getDate()); return U.addDays(x, -((x.getDay() + 6) % 7)); };
  // conteúdos da agenda para a semana que começa na segunda "mon"
  M.slotsForWeek = (p, ws, mon) => M.scheduleOf(p, ws).filter((s) => M.FORMATS[s.format] && s.d >= 1 && s.d <= 7).map((s) => {
    const date = U.iso(U.addDays(mon, s.d - 1));
    return { key: `${date}|${s.format}`, date, format: s.format, title: (s.title || "").trim() || M.fmtLabel(s.format) };
  });

  M.LINE_COLORS = ["#46543D", "#1F2C46", "#C46A2B", "#A8864E", "#7A4E6B", "#3E6E73"];

  M.isTask = (x) => x && x.kind === "tarefa";

  // Demandas que não são conteúdo (briefing, referências, design, tráfego...). Ian edita a lista em Configurações.
  M.DEMAND_TYPES = [
    { k: "briefing", label: "Briefing e reunião", icon: "message", tone: "blue", owner: "admin", approve: false, ph: "Ex.: Reunião de alinhamento do mês", check: ["Combinar data e horário", "Preparar a pauta", "Fazer a reunião", "Registrar as decisões no portal"] },
    { k: "referencias", label: "Referências", icon: "bookmark", tone: "violet", owner: "admin", approve: true, ph: "Ex.: Referências de perfis para o novo feed", check: ["Separar perfis e posts de referência", "Anotar o que aproveitar de cada um", "Mostrar ao cliente"] },
    { k: "estrategia", label: "Estratégia", icon: "compass", tone: "green", owner: "admin", approve: true, ph: "Ex.: Revisão do posicionamento", check: ["Analisar o perfil e os concorrentes", "Definir o caminho", "Atualizar a estratégia da marca no portal"] },
    { k: "design", label: "Design e identidade", icon: "image", tone: "violet", owner: "admin", approve: true, ph: "Ex.: Novo modelo de capa do carrossel", check: ["Moodboard", "Primeira versão", "Ajustes", "Arquivos finais entregues"] },
    { k: "perfil", label: "Perfil do Instagram", icon: "user", tone: "amber", owner: "admin", approve: true, ph: "Ex.: Bio e destaques novos", check: ["Bio", "Capas dos destaques", "Foto de perfil", "Link da bio"] },
    { k: "anuncio", label: "Anúncios e tráfego", icon: "target", tone: "red", owner: "admin", approve: true, ph: "Ex.: Campanha de consultas de janeiro", check: ["Briefing da campanha", "Criativos", "Textos dos anúncios", "Configurar a campanha", "Acompanhar os primeiros dias"] },
    { k: "pagina", label: "Página e site", icon: "link", tone: "blue", owner: "admin", approve: true, ph: "Ex.: Página de vendas do workshop", check: ["Estrutura das seções", "Texto", "Montagem", "Teste no celular", "Publicar"] },
    { k: "captacao", label: "Gravação e fotos", icon: "camera", tone: "amber", owner: "admin", approve: false, ph: "Ex.: Sessão de gravação do mês", check: ["Roteiros da sessão", "Local e horário", "Lista de cenas", "Sessão feita", "Material salvo"] },
    { k: "relatorio", label: "Relatório e análise", icon: "chart", tone: "green", owner: "admin", approve: false, ph: "Ex.: Análise do mês", check: ["Coletar os números", "Analisar", "Escrever os próximos passos", "Enviar ao cliente"] },
    { k: "pedido", label: "Pedido ao cliente", icon: "inbox", tone: "amber", owner: "client", approve: false, ph: "Ex.: Enviar fotos do consultório", check: [] },
    { k: "outro", label: "Outra demanda", icon: "list", tone: "slate", owner: "admin", approve: false, ph: "O que precisa ser feito", check: [] }
  ];
  M.DTYPE_ICONS = ["message", "bookmark", "compass", "image", "user", "target", "link", "camera", "chart", "inbox", "list", "briefing", "calendar", "file", "flag", "heart", "send", "sparkle", "trophy", "phone", "bolt", "layers", "users", "clock"];
  M.DTYPE_TONES = ["slate", "blue", "violet", "green", "amber", "red"];
  M.demandTypes = (ws) => (ws && Array.isArray(ws.demand_types) && ws.demand_types.length ? ws.demand_types : M.DEMAND_TYPES);
  // o tipo fica copiado no item, para o cliente (que não lê as configurações) ver o nome certo
  M.dtypeOf = (x, ws) => {
    const P = (x && x.parts) || {};
    const t = M.demandTypes(ws).find((d) => d.k === P.dtype);
    if (t) return t;
    if (P.dtype_label) return { k: P.dtype || "outro", label: P.dtype_label, icon: P.dtype_icon || "list", tone: P.dtype_tone || "slate" };
    return { k: "outro", label: "Demanda", icon: "list", tone: "slate" };
  };
  M.dtypeSnap = (t) => ({ dtype: t.k, dtype_label: t.label, dtype_icon: t.icon, dtype_tone: t.tone });
  // tipo de demanda pelo nome da tarefa (modelo de início de projeto)
  M.guessType = (t, ws) => {
    const list = M.demandTypes(ws), by = (k) => list.find((d) => d.k === k);
    if (t.type && list.find((d) => d.k === t.type)) return list.find((d) => d.k === t.type);
    const s = (t.title || "").toLowerCase();
    const rules = [[/call|reuni|imers|briefing|alinhament/, "briefing"], [/relat|anális|analis|resultado/, "relatorio"], [/bio|destaque|foto de perfil/, "perfil"], [/manual|estrat|posicion|plano|pauta/, "estrategia"], [/refer/, "referencias"], [/an[uú]ncio|tr[aá]fego|campanha/, "anuncio"], [/p[aá]gina|site|link/, "pagina"], [/logo|identidade|design|arte/, "design"], [/grava|sess|foto/, "captacao"]];
    if (t.owner === "client" && by("pedido")) return by("pedido");
    for (const [re, k] of rules) if (re.test(s) && by(k)) return by(k);
    return by("outro") || list[list.length - 1];
  };
  M.PRIOS = { baixa: "Baixa", normal: "Normal", alta: "Alta", urgente: "Urgente" };
  M.checkOf = (x) => ((x && x.parts && x.parts.checklist) || []).filter((c) => (c.t || "").trim());
  M.checkProgress = (x) => { const c = M.checkOf(x); return { done: c.filter((i) => i.ok).length, total: c.length }; };
  M.turn = (post) => {
    if (M.isTask(post)) {
      if (["aprovado", "agendado", "publicado"].includes(post.status)) return null;
      if (post.status === "aprovacao") return "client";
      return post.owner === "client" ? "client" : "admin";
    }
    return (M.STATUS[post.status] || {}).turn || null;
  };

  // As 5 etapas do quadro da semana
  M.STAGES = [
    { key: "demanda",   label: "Demandas",    tone: "slate",  statuses: ["ideia"] },
    { key: "producao",  label: "Em produção", tone: "blue",   statuses: ["edicao", "gravado", "ajuste"] },
    { key: "gravacao",  label: "Gravação",    tone: "amber",  statuses: ["roteiro"] },
    { key: "aprovacao", label: "Aprovação",   tone: "violet", statuses: ["aprovacao"] },
    { key: "pronto",    label: "Pronto",      tone: "green",  statuses: ["aprovado", "agendado", "publicado"] }
  ];
  M.stageOf = (x) => M.STAGES.find((s) => s.statuses.includes(x.status)) || M.STAGES[0];
  M.isDone = (x) => M.stageOf(x).key === "pronto";

  // Rótulo e etiqueta de cada item
  M.TASK_STATUS = { ideia: "A fazer", edicao: "Fazendo", ajuste: "Ajuste pedido", aprovacao: "Para aprovar", aprovado: "Concluído", agendado: "Concluído", publicado: "Concluído" };
  M.statusLabel = (x) => (M.isTask(x) ? M.TASK_STATUS[x.status] || "A fazer" : (M.STATUS[x.status] || {}).label || x.status);
  M.tags = (x) => {
    const t = [];
    if (!M.isTask(x)) {
      if (x.status === "gravado") t.push({ tone: "blue", label: "Gravado" });
      if (x.status === "ajuste") t.push({ tone: "red", label: "Ajuste" });
      if (x.status === "agendado") t.push({ tone: "green", label: "Agendado" });
      if (x.status === "publicado") t.push({ tone: "gray", label: "Publicado" });
    } else if (!M.isDone(x)) {
      const pr = (x.parts || {}).prio;
      if (pr === "urgente") t.push({ tone: "red", label: "Urgente" });
      else if (pr === "alta") t.push({ tone: "amber", label: "Prioridade alta" });
      if (x.owner === "client") t.push({ tone: "amber", label: "Cliente faz" });
      if (x.status === "ajuste") t.push({ tone: "red", label: "Ajuste" });
    }
    return t;
  };

  // O que o Ian faz agora em cada item (usado na tela Hoje e no trabalho em lote)
  M.ACTIONS = {
    roteiro: "Escrever roteiro", arte: "Criar arte", edicao: "Editar vídeo", ajuste: "Fazer ajuste", agendar: "Agendar", tarefa: "Demandas"
  };
  M.actionOf = (x) => {
    if (M.isTask(x)) return "tarefa";
    if (x.status === "ideia") return (M.FORMATS[x.format] || {}).record ? "roteiro" : "arte";
    if (["gravado", "edicao"].includes(x.status)) return (M.FORMATS[x.format] || {}).record ? "edicao" : "arte";
    if (x.status === "ajuste") return "ajuste";
    if (x.status === "aprovado") return "agendar";
    return null;
  };

  // Configurações padrão do Ian (horas, tempos e modelo de 12 semanas)
  M.DEFAULT_WORKSPACE = () => ({
    weekly_hours: 25,
    durations: { roteiro: 25, arte: 40, edicao: 50, ajuste: 15, agendar: 5, tarefa: 30 },
    schedule: M.DEFAULT_SCHEDULE(),
    ai_key: "",
    ai_model: "claude-sonnet-5-5",
    ai_rules: M.DEFAULT_RULES,
    apify_token: "",
    viral_tags: "maternidade, desenvolvimentoinfantil, fonoaudiologia, maedeprimeiraviagem, nutricao, saudeintestinal, parentingtips, speechtherapy, guthealth",
    viral_profiles: "",
    viral_min: 50000,
    viral_transcript: false,
    tasks: [
      { week: 1, title: "Call de imersão", owner: "admin", est: 60 },
      { week: 1, title: "Prints do perfil antes", owner: "admin", est: 10 },
      { week: 1, title: "Enviar logo e fotos profissionais", owner: "client", est: 0 },
      { week: 2, title: "Manual da marca", owner: "admin", est: 180 },
      { week: 2, title: "Bio e destaques", owner: "admin", est: 45 },
      { week: 2, title: "Pauta do primeiro mês", owner: "admin", est: 60 },
      { week: 4, title: "Relatório do 1º mês", owner: "admin", est: 45 },
      { week: 8, title: "Relatório do 2º mês", owner: "admin", est: 45 },
      { week: 10, title: "Plano dos próximos 90 dias", owner: "admin", est: 60 },
      { week: 12, title: "Relatório final do projeto", owner: "admin", est: 60 }
    ]
  });

  M.estOf = (x, ws) => {
    if (x.est_min != null && x.est_min !== "") return +x.est_min;
    const a = M.actionOf(x); const d = (ws && ws.durations) || M.DEFAULT_WORKSPACE().durations;
    return a ? d[a] || 0 : 0;
  };

  // Tarefas de cliente novo (os conteúdos vêm da agenda de postagem, semana a semana)
  M.buildFromTemplate = (project, ws) => {
    const items = [];
    const start = M.monday(U.parseDate(project.start_date));
    const day = (w, off) => U.iso(U.addDays(start, (w - 1) * 7 + Math.min(6, off)));
    const deadline = (w) => day(w, 4);
    const weeks = project.weeks || 12;
    (ws.tasks || []).forEach((t) => {
      if (t.week > weeks) return;
      const dt = M.guessType(t, ws);
      items.push({ project_id: project.id, kind: "tarefa", owner: t.owner || "admin", title: t.title, date: deadline(t.week), status: "ideia", est_min: t.owner === "client" ? 0 : +t.est || null, format: "post", parts: { ...M.dtypeSnap(dt), prio: "normal", approve: !!dt.approve && t.owner !== "client", checklist: [], links: [] } });
    });
    return items;
  };

  M.isLate = (post) => {
    if (!post.date || ["aprovado", "agendado", "publicado"].includes(post.status)) return false;
    return U.parseDate(post.date) < U.today();
  };

  M.DEFAULT_MILESTONES = () => [
    { id: U.uid(), week: 1,  title: "Briefing respondido", done: false },
    { id: U.uid(), week: 2,  title: "Estratégia da marca entregue", done: false },
    { id: U.uid(), week: 3,  title: "Primeiras publicações no ar", done: false },
    { id: U.uid(), week: 4,  title: "Relatório do 1º mês", done: false },
    { id: U.uid(), week: 8,  title: "Relatório do 2º mês", done: false },
    { id: U.uid(), week: 11, title: "Conversa sobre os próximos passos", done: false },
    { id: U.uid(), week: 12, title: "Relatório final do projeto", done: false }
  ];

  M.DEFAULT_CHECKLIST = [
    "Luz de frente para você (janela ou ring light)",
    "Celular na vertical, na altura dos olhos",
    "Fundo arrumado e sem distrações",
    "Roupa definida para este conteúdo",
    "Ambiente silencioso",
    "Lente da câmera limpa"
  ];

  M.EMPTY_STRATEGY = () => ({
    positioning: "",
    promise: "",
    differentials: [],
    persona: { name: "", about: "", pains: [], desires: [], objections: [] },
    lines: [],
    voice: { use: [], avoid: [] },
    bio: "",
    highlights: []
  });

  M.METRICS = [
    { key: "seguidores",        label: "Seguidores",                 chart: true  },
    { key: "alcance",           label: "Contas alcançadas",          chart: true  },
    { key: "visualizacoes",     label: "Visualizações",              chart: false },
    { key: "interacoes",        label: "Interações",                 chart: false },
    { key: "salvamentos",       label: "Salvamentos",                chart: false },
    { key: "compartilhamentos", label: "Compartilhamentos",          chart: false },
    { key: "mensagens",         label: "Conversas no direct",        chart: true  },
    { key: "clientes",          label: "Clientes vindos do perfil",  chart: true  }
  ];

  // Perguntas do briefing (o cliente responde uma por tela)
  M.BRIEFING = [
    { group: "Sobre você", key: "nome", type: "text", q: "Como você quer ser chamado no seu perfil?", hint: "Ex.: Dra. Ana Lima, Ana Lima Nutri" },
    { group: "Sobre você", key: "profissao", type: "text", q: "Qual é a sua profissão e a sua especialidade?", hint: "Ex.: Dentista, especialista em harmonização orofacial" },
    { group: "Sobre você", key: "local", type: "text", q: "Onde você atende e em qual formato?", hint: "Cidade, consultório, online, domiciliar..." },
    { group: "Sobre você", key: "tempo", type: "text", q: "Há quanto tempo você atua na área?" },
    { group: "Sobre você", key: "diferenciais", type: "textarea", q: "O que faz o seu atendimento ser diferente do de outros profissionais?", hint: "Formação, método, cuidado, experiência, resultados. Escreva do seu jeito." },
    { group: "Seu negócio", key: "servicos", type: "textarea", q: "Quais serviços ou produtos você oferece hoje e quanto custam?", hint: "Pode ser por faixa de valor." },
    { group: "Seu negócio", key: "foco", type: "text", q: "Qual serviço você mais quer vender nos próximos 3 meses?" },
    { group: "Seu negócio", key: "origem", type: "textarea", q: "Hoje, como os clientes chegam até você?", hint: "Indicação, Instagram, Google, convênio..." },
    { group: "Seu negócio", key: "meta", type: "textarea", q: "O que precisa acontecer nesses 3 meses para você dizer que valeu muito a pena?" },
    { group: "Seu cliente ideal", key: "cliente", type: "textarea", q: "Quem é o cliente que você mais gosta de atender?", hint: "Idade, momento de vida, profissão, o que for importante." },
    { group: "Seu cliente ideal", key: "dores", type: "textarea", q: "O que esse cliente está vivendo quando decide te procurar?" },
    { group: "Seu cliente ideal", key: "desejos", type: "textarea", q: "O que ele quer conquistar com a sua ajuda?" },
    { group: "Seu cliente ideal", key: "objecoes", type: "textarea", q: "Quais perguntas ou dúvidas ele sempre faz antes de fechar?" },
    { group: "Sua marca", key: "percepcao", type: "text", q: "Em três palavras, como você quer ser percebido?", hint: "Ex.: segura, acolhedora, referência" },
    { group: "Sua marca", key: "evitar", type: "textarea", q: "O que você não quer de jeito nenhum no seu perfil?" },
    { group: "Sua marca", key: "referencias", type: "textarea", q: "Quais perfis você admira? Pode colar os links.", hint: "De qualquer área." },
    { group: "Sua marca", key: "historias", type: "textarea", q: "Conte casos ou histórias marcantes da sua carreira que podem virar conteúdo.", hint: "Sem expor dados de clientes." },
    { group: "Gravação", key: "camera", type: "choice", q: "Como você se sente gravando vídeos?", options: ["Travo bastante", "Consigo, mas fico desconfortável", "Me sinto bem", "Amo gravar"] },
    { group: "Gravação", key: "agenda", type: "text", q: "Quais dias e horários ficam melhores para você gravar?" },
    { group: "Gravação", key: "lugar", type: "text", q: "Onde você costuma gravar?", hint: "Consultório, casa, estúdio..." },
    { group: "Links e materiais", key: "links", type: "textarea", q: "Cole aqui os seus links: Instagram, site, WhatsApp de agendamento.", hint: "Não envie senhas por aqui." },
    { group: "Links e materiais", key: "arquivos", type: "files", q: "Envie sua logo e fotos profissionais que você gosta.", hint: "Imagens até 50 MB cada." }
  ];

  window.M = M;
})();
