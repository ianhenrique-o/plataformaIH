/* Comando de voz: o Ian fala, o portal transcreve, a IA organiza e ele confirma */
(function () {
  const App = window.App;
  const esc = (v) => U.esc(v == null ? "" : v);
  const DRAFT = "portal-voz-rascunho";
  const MAX_SEC = 15 * 60;
  const WD = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  const saveDraft = (d) => { try { d ? localStorage.setItem(DRAFT, JSON.stringify({ ...d, at: Date.now() })) : localStorage.removeItem(DRAFT); } catch (e) {} };
  const loadDraft = () => { try { const d = JSON.parse(localStorage.getItem(DRAFT) || "null"); return d && Date.now() - d.at < 7 * 864e5 ? d : null; } catch (e) { return null; } };
  const clients = () => App.projects.filter((p) => !p.archived);
  const pname = (id) => { const p = App.projects.find((x) => x.id === id); return p ? p.client_name : "Cliente"; };
  const groqKey = () => ((App.ws && App.ws.groq_key) || "").trim();
  const openaiKey = () => ((App.ws && App.ws.openai_key) || "").trim();
  const hasOpenAI = () => !!(groqKey() || openaiKey()); // quem transcreve: Groq (grátis) ou OpenAI
  const canRecord = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

  // ---------- tela ----------
  let st = null; // estado da sessão aberta
  App.actions.voice = () => App.openVoice();
  App.openVoice = () => {
    if (!App.isAdmin()) return;
    closeVoice();
    const draft = loadDraft();
    const cur = App.p && !App.p.archived ? App.p.id : "";
    st = { step: "idle", client: cur, text: "", plan: null, rec: null, sr: null, blob: null, sec: 0 };
    const wrap = document.createElement("div");
    wrap.className = "voice-wrap"; wrap.id = "voice";
    wrap.innerHTML = `<div class="voice" role="dialog" aria-modal="true" aria-label="Comando de voz"></div>`;
    document.body.appendChild(wrap); document.body.classList.add("no-scroll");
    requestAnimationFrame(() => wrap.classList.add("in"));
    wrap.addEventListener("click", onClick);
    if (draft && draft.text) { st.text = draft.text; st.client = draft.client || cur; st.restored = true; st.step = "text"; }
    draw();
  };
  function closeVoice() {
    stopAll(true);
    const w = document.getElementById("voice"); if (w) w.remove();
    if (!document.getElementById("drawer") && !document.getElementById("modal")) document.body.classList.remove("no-scroll");
    st = null;
  }
  const box = () => document.querySelector("#voice .voice");

  function head(title, sub) {
    return `<div class="vo-head"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ""}</div><button class="icon-btn" data-vo="close" aria-label="Fechar">${U.icon("x")}</button></div>`;
  }
  function clientSel() {
    return `<label class="vo-client">${U.icon("users", 14)}<select data-vo-client><option value="">Vou dizer o cliente no áudio</option>${clients().map((p) => `<option value="${p.id}" ${st.client === p.id ? "selected" : ""}>${esc(p.client_name)}</option>`).join("")}</select></label>`;
  }

  function draw() {
    const b = box(); if (!b || !st) return;
    const s = st.step;
    if (s === "idle" || s === "rec") {
      const live = s === "rec";
      b.innerHTML = `
        ${head(live ? "Gravando" : "O que precisa ser feito?", live ? "Fale naturalmente. Pode citar vários clientes e várias tarefas." : "Fale como se estivesse me contando depois de uma reunião. Eu organizo nas demandas certas.")}
        ${live ? "" : clientSel()}
        ${!live && App.offline() ? `<div class="callout callout-amber">${U.icon("alert", 16)}<div><b>Você está na demonstração</b><span>Aqui dentro do Claude o microfone e a IA ficam bloqueados. Eles funcionam no seu portal: <a href="https://ianhenrique-o.github.io/plataformaIH/" target="_blank" rel="noopener">ianhenrique-o.github.io/plataformaIH</a>. A chave do Groq também tem que ser colada lá.</span></div></div>` : ""}
        <div class="vo-mic-area">
          <button class="vo-mic ${live ? "live" : ""}" data-vo="${live ? "stop" : "start"}" aria-label="${live ? "Parar e organizar" : "Começar a gravar"}">
            <span class="vo-ring"></span><span class="vo-ring r2"></span>
            ${live ? `<i class="vo-stop"></i>` : U.icon("mic", 34)}
          </button>
          <div class="vo-time num" id="vo-time">${live ? fmt(st.sec) : ""}</div>
          <div class="vo-bars" id="vo-bars">${live ? Array.from({ length: 28 }, () => "<i></i>").join("") : ""}</div>
          <div class="vo-live" id="vo-live">${live && st.sr ? esc(st.text) : ""}</div>
          <p class="muted small vo-hint">${live ? "Toque no quadrado para terminar." : canRecord() ? "Toque no microfone para começar." : "Este navegador não grava áudio. Use a opção de escrever."}</p>
        </div>
        ${live ? `<div class="vo-foot"><button class="btn btn-ghost" data-vo="cancel">Descartar</button><button class="btn btn-primary" data-vo="stop">${U.icon("check", 14)} Terminar e organizar</button></div>`
          : `<div class="vo-foot"><button class="btn btn-ghost" data-vo="type">${U.icon("edit", 14)} Prefiro escrever</button>${App.ai.ready() || App.B.demo ? "" : `<a class="muted small" href="#/config" data-vo="close">Ligue a chave grátis do Groq em Configurações</a>`}</div>`}`;
      return;
    }
    if (s === "busy") {
      b.innerHTML = `${head(st.busyTitle || "Organizando", "")}<div class="vo-busy"><span class="spinner"></span><p>${esc(st.busyText || "")}</p></div>`;
      return;
    }
    if (s === "text") {
      b.innerHTML = `
        ${head(st.restored ? "Seu último áudio ficou guardado" : "Confira o que você falou", st.restored ? "Ele ainda não tinha sido organizado. Continue de onde parou." : "Corrija alguma palavra se precisar e mande organizar.")}
        ${clientSel()}
        <textarea class="vo-text" id="vo-text" rows="8" placeholder="Ex.: Reunião com a Dra. Fáthima agora. Ela quer um carrossel sobre birra no mercado para a semana que vem, pediu para mudar a bio, e eu fiquei de mandar as referências da minissérie até sexta.">${esc(st.text)}</textarea>
        ${st.err ? `<div class="callout callout-red">${U.icon("alert", 16)}<div>${esc(st.err)}</div></div>` : ""}
        <div class="vo-foot">
          <button class="btn btn-ghost" data-vo="again">${U.icon("mic", 14)} Gravar de novo</button>
          <button class="btn btn-ghost" data-vo="note">Só guardar como anotação</button>
          <button class="btn btn-primary" data-vo="plan">${U.icon("sparkle", 14)} Organizar</button>
        </div>`;
      const ta = b.querySelector("#vo-text"); ta.addEventListener("input", () => { st.text = ta.value; saveDraft({ text: st.text, client: st.client }); });
      return;
    }
    if (s === "review") {
      const acts = st.plan.acoes;
      const n = acts.filter((a) => a.on).length;
      b.innerHTML = `
        ${head("Confira antes de aplicar", esc(st.plan.resumo || ""))}
        <div class="vo-acts">${acts.map(actCard).join("") || `<p class="muted">Não encontrei nenhuma tarefa no que você falou.</p>`}</div>
        ${(st.plan.duvidas || []).length ? `<div class="callout callout-amber">${U.icon("alert", 16)}<div><b>Não deu para entender</b>${st.plan.duvidas.map((d) => `<span>${esc(d)}</span>`).join("")}</div></div>` : ""}
        <details class="vo-said"><summary>O que você falou</summary><p>${U.nl2br(st.text)}</p></details>
        <div class="vo-foot">
          <button class="btn btn-ghost" data-vo="back">${U.icon("edit", 14)} Corrigir o texto</button>
          <button class="btn btn-primary" data-vo="apply" ${n ? "" : "disabled"}>${U.icon("check", 14)} Aplicar ${n} ${n === 1 ? "mudança" : "mudanças"}</button>
        </div>`;
      bindReview(b);
      return;
    }
    if (s === "done") {
      b.innerHTML = `
        ${head("Pronto", "")}
        <div class="vo-done">${U.icon("checkCircle", 30)}<p><b>${st.doneN} ${st.doneN === 1 ? "mudança aplicada" : "mudanças aplicadas"}.</b></p>${st.doneFail ? `<p class="muted small">${st.doneFail} não deram certo e ficaram guardadas como anotação para você não perder.</p>` : ""}</div>
        <div class="vo-links">${st.doneLinks.map((l) => `<a href="${l.href}" data-vo="close-go">${App.dtypeChip ? "" : ""}${esc(l.label)} <span class="muted small">${esc(l.who)}</span>${U.icon("chevronRight", 14)}</a>`).join("")}</div>
        <div class="vo-foot"><button class="btn btn-ghost" data-vo="new">${U.icon("mic", 14)} Outro áudio</button><button class="btn btn-primary" data-vo="close">Fechar</button></div>`;
    }
  }

  function actCard(a, i) {
    const p = App.projects.find((x) => x.id === a.cliente_id);
    const pick = `<label class="vo-ck"><input type="checkbox" data-act-on="${i}" ${a.on ? "checked" : ""}></label>`;
    if (a.tipo === "criar") {
      const isC = a.categoria === "conteudo";
      const t = isC ? null : (M.demandTypes(App.ws).find((d) => d.k === a.demanda_tipo) || M.dtypeOf({}, App.ws));
      const kindHtml = isC ? `<span class="dtag tone-blue sm">${U.icon("image", 11)}${esc(M.fmtLabel(a.formato))}</span>` : `<span class="dtag tone-${t.tone} sm">${U.icon(t.icon, 11)}${esc(t.label)}</span>`;
      return `<div class="vo-act ${a.on ? "" : "off"}" data-i="${i}">${pick}<div class="vo-act-b">
        <div class="vo-act-h"><b>Criar</b>${kindHtml}${a.prioridade === "urgente" || a.prioridade === "alta" ? `<span class="tag tone-${a.prioridade === "urgente" ? "red" : "amber"}">${M.PRIOS[a.prioridade]}</span>` : ""}${a.quem_faz === "cliente" ? `<span class="tag tone-amber">Cliente faz</span>` : ""}</div>
        <input class="vo-in" data-f="titulo" value="${esc(a.titulo)}" aria-label="Título">
        <div class="vo-row">
          <select data-f="cliente_id" aria-label="Cliente">${clients().map((c) => `<option value="${c.id}" ${c.id === a.cliente_id ? "selected" : ""}>${esc(c.client_name)}</option>`).join("")}${p ? "" : `<option value="" selected>Escolha o cliente</option>`}</select>
          <input type="date" data-f="prazo" value="${esc(a.prazo || "")}" aria-label="Prazo">
        </div>
        ${a.descricao ? `<p class="muted small">${esc(a.descricao)}</p>` : ""}
        ${(a.checklist || []).length ? `<p class="muted small">${U.icon("check", 11)} ${a.checklist.map(esc).join(" · ")}</p>` : ""}
      </div></div>`;
    }
    if (a.tipo === "atualizar") {
      const x = (App.allPosts || []).find((y) => y.id === a.item_id);
      const bits = [];
      if (a.etapa) bits.push(`vai para <b>${esc(x && M.isTask(x) ? (M.TASK_STATUS[a.etapa] || a.etapa) : ((M.STATUS[a.etapa] || {}).label || a.etapa))}</b>`);
      if (a.prazo) bits.push(`prazo <b>${esc(U.fmtDate ? U.fmtDate(a.prazo) : a.prazo)}</b>`);
      if (a.titulo) bits.push(`título "${esc(a.titulo)}"`);
      if (a.prioridade) bits.push(`prioridade ${esc((M.PRIOS[a.prioridade] || a.prioridade).toLowerCase())}`);
      if (a.quem_faz) bits.push(a.quem_faz === "cliente" ? "cliente faz" : "você faz");
      if ((a.marcar_feitos || []).length) bits.push(`marca como feito: ${a.marcar_feitos.map(esc).join(", ")}`);
      if ((a.adicionar_checklist || []).length) bits.push(`novos itens: ${a.adicionar_checklist.map(esc).join(", ")}`);
      if (a.adicionar_nota) bits.push(`anotação: "${esc(a.adicionar_nota)}"`);
      return `<div class="vo-act ${a.on ? "" : "off"} ${x ? "" : "bad"}" data-i="${i}">${pick}<div class="vo-act-b">
        <div class="vo-act-h"><b>Atualizar</b>${x ? (M.isTask(x) ? App.dtypeChip(x, true) : `<span class="dtag tone-blue sm">${U.icon("image", 11)}${esc(M.fmtLabel(x.format))}</span>`) : ""}<span class="muted small">${esc(pname(x ? x.project_id : a.cliente_id))}</span></div>
        <div class="vo-t">${x ? esc(x.title) : "Item não encontrado"}${x && x.date ? ` <span class="muted small">· ${esc(App.shortDate(x.date))}</span>` : ""}</div>
        <p class="small">${bits.join(" · ") || "sem mudança"}</p>
      </div></div>`;
    }
    if (a.tipo === "registro") {
      return `<div class="vo-act ${a.on ? "" : "off"}" data-i="${i}">${pick}<div class="vo-act-b">
        <div class="vo-act-h"><b>Registrar</b><span class="dtag tone-slate sm">${U.icon("message", 11)}Ata da reunião</span><span class="muted small">${esc(pname(a.cliente_id))}</span></div>
        <input class="vo-in" data-f="titulo" value="${esc(a.titulo)}" aria-label="Título">
        <p class="muted small">${U.nl2br(a.resumo || "")}</p>
      </div></div>`;
    }
    return "";
  }
  function bindReview(b) {
    b.querySelectorAll("[data-act-on]").forEach((c) => c.addEventListener("change", () => { st.plan.acoes[+c.dataset.actOn].on = c.checked; draw(); }));
    b.querySelectorAll(".vo-act [data-f]").forEach((el) => el.addEventListener("change", () => { const a = st.plan.acoes[+el.closest(".vo-act").dataset.i]; a[el.dataset.f] = el.value; }));
  }

  // ---------- cliques ----------
  async function onClick(e) {
    if (e.target.id === "voice" && st && st.step !== "rec") return closeVoice();
    const sel = e.target.closest("[data-vo-client]");
    if (sel) { sel.onchange = () => { st.client = sel.value; saveDraft(st.text ? { text: st.text, client: st.client } : null); }; return; }
    const el = e.target.closest("[data-vo]"); if (!el || !st) return;
    const a = el.dataset.vo;
    if (a === "close") return closeVoice();
    if (a === "close-go") return closeVoice();
    if (a === "start") return start();
    if (a === "stop") return stop();
    if (a === "cancel") { stopAll(true); st.step = "idle"; st.text = ""; return draw(); }
    if (a === "type") { st.step = "text"; draw(); setTimeout(() => box().querySelector("#vo-text").focus(), 30); return; }
    if (a === "again") { st.step = "idle"; st.err = null; st.restored = false; return draw(); }
    if (a === "back") { st.step = "text"; return draw(); }
    if (a === "note") return saveAsNote();
    if (a === "plan") return plan();
    if (a === "apply") return apply();
    if (a === "new") { saveDraft(null); st = Object.assign(st, { step: "idle", text: "", plan: null, err: null, restored: false }); return draw(); }
  }

  // ---------- gravação ----------
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  async function start() {
    st.err = null; st.text = "";
    // sem chave da OpenAI, usa o reconhecimento do próprio navegador quando ele existe
    const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const useSR = !hasOpenAI() && SR && !(iOS && App.isStandalone());
    try {
      if (useSR) startSR();
      else {
        if (!canRecord()) throw new Error("Este navegador não grava áudio.");
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/aac"].find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || "";
        const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        const chunks = [];
        mr.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
        mr.start(1000);
        st.rec = { stream, mr, chunks, mime: mr.mimeType || mime || "audio/webm" };
        meter(stream);
      }
    } catch (err) {
      st.err = App.offline() ? "Na demonstração dentro do Claude o microfone fica bloqueado. Abra o seu portal em ianhenrique-o.github.io/plataformaIH para gravar." : /denied|NotAllowed|Permission/i.test(String(err && (err.name || err.message))) ? "O microfone foi bloqueado. Libere o microfone para o portal nas configurações do celular ou do navegador e tente de novo." : (err.message || "Não consegui ligar o microfone.");
      st.step = "text"; return draw();
    }
    st.step = "rec"; st.sec = 0; draw();
    if (navigator.vibrate) navigator.vibrate(15);
    st.tick = setInterval(() => {
      if (!st) return;
      st.sec++; const t = document.getElementById("vo-time"); if (t) t.textContent = fmt(st.sec);
      if (st.sec >= MAX_SEC) stop();
    }, 1000);
  }
  function startSR() {
    const r = new SR(); r.lang = "pt-BR"; r.continuous = true; r.interimResults = true;
    let finalTxt = "";
    r.onresult = (ev) => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) { const t = ev.results[i][0].transcript; if (ev.results[i].isFinal) finalTxt += t + " "; else interim += t; }
      st.text = (finalTxt + interim).trim();
      const l = document.getElementById("vo-live"); if (l) l.textContent = st.text;
    };
    r.onend = () => { if (st && st.sr === r && st.step === "rec") { try { r.start(); } catch (e) {} } };
    r.onerror = (ev) => { if (ev.error === "not-allowed" && st) { st.err = "O microfone foi bloqueado."; st.sr = null; st.step = "text"; draw(); } };
    r.start(); st.sr = r;
    navigator.mediaDevices && navigator.mediaDevices.getUserMedia && navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => { if (st && st.step === "rec") { st.meterStream = s; meter(s); } else s.getTracks().forEach((t) => t.stop()); }).catch(() => {});
  }
  function meter(stream) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = new AC(); const src = ctx.createMediaStreamSource(stream); const an = ctx.createAnalyser(); an.fftSize = 64; src.connect(an);
      const data = new Uint8Array(an.frequencyBinCount);
      st.ctx = ctx;
      const loop = () => {
        if (!st || st.step !== "rec") return;
        an.getByteFrequencyData(data);
        const bars = document.querySelectorAll("#vo-bars i");
        bars.forEach((b, i) => { const v = data[(i * 2) % data.length] / 255; b.style.transform = `scaleY(${Math.max(0.12, v)})`; });
        st.raf = requestAnimationFrame(loop);
      };
      loop();
    } catch (e) {}
  }
  function stopAll(discard) {
    if (!st) return;
    clearInterval(st.tick); cancelAnimationFrame(st.raf);
    if (st.sr) { const r = st.sr; st.sr = null; try { r.stop(); } catch (e) {} }
    if (st.rec) { try { if (st.rec.mr.state !== "inactive") st.rec.mr.stop(); } catch (e) {} st.rec.stream.getTracks().forEach((t) => t.stop()); if (discard) st.rec = null; }
    if (st.meterStream) { st.meterStream.getTracks().forEach((t) => t.stop()); st.meterStream = null; }
    if (st.ctx) { try { st.ctx.close(); } catch (e) {} st.ctx = null; }
  }
  async function stop() {
    if (!st || st.step !== "rec") return;
    const usedSR = !!st.sr;
    const rec = st.rec;
    if (rec) await new Promise((res) => { rec.mr.onstop = res; stopAll(false); setTimeout(res, 1500); });
    else stopAll(false);
    if (navigator.vibrate) navigator.vibrate(15);
    if (usedSR) {
      saveDraft({ text: st.text, client: st.client });
      if (!st.text.trim()) { st.err = "Não captei nada. Tente de novo mais perto do microfone, ou escreva."; st.step = "text"; return draw(); }
      return plan();
    }
    const blob = new Blob(rec.chunks, { type: rec.mime.split(";")[0] || "audio/webm" });
    st.rec = null; st.blob = blob;
    if (!hasOpenAI()) {
      st.err = "Para transcrever o áudio, cole a chave grátis do Groq em Configurações, na parte de IA. Enquanto isso, escreva aqui o que você falou.";
      st.step = "text"; return draw();
    }
    st.step = "busy"; st.busyTitle = "Transcrevendo"; st.busyText = `${fmt(st.sec)} de áudio`; draw();
    try {
      st.text = await transcribe(blob);
      saveDraft({ text: st.text, client: st.client });
      if (!st.text.trim()) throw new Error("Não captei nada no áudio.");
      return await plan();
    } catch (err) {
      st.err = `Não consegui transcrever: ${err.message}. O áudio continua aqui, toque em Organizar depois de escrever, ou grave de novo.`;
      st.step = "text"; draw();
    }
  }
  async function transcribe(blob) {
    if (App.offline()) throw new Error("na demonstração o portal não acessa a internet");
    const ext = /mp4|aac|m4a/.test(blob.type) ? "m4a" : /ogg/.test(blob.type) ? "ogg" : "webm";
    const fd = new FormData();
    fd.append("file", blob, `audio.${ext}`);
    const groq = !!groqKey();
    fd.append("model", groq ? "whisper-large-v3-turbo" : "gpt-4o-mini-transcribe");
    fd.append("language", "pt");
    fd.append("prompt", `Estrategista de Instagram falando das demandas dos clientes: ${clients().map((p) => p.client_name).join(", ")}. Termos: Reels, carrossel, caixinha de perguntas, Stories, briefing, bio, destaques, tráfego, criativos.`);
    let res;
    const url = groq ? "https://api.groq.com/openai/v1/audio/transcriptions" : "https://api.openai.com/v1/audio/transcriptions";
    try { res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${groq ? groqKey() : openaiKey()}` }, body: fd }); }
    catch (e) { throw new Error("sem conexão"); }
    if (!res.ok) {
      let m = `erro ${res.status}`; try { const j = await res.json(); m = (j.error && j.error.message) || m; } catch (e) {}
      if (res.status === 401) m = `chave ${groq ? "do Groq" : "da OpenAI"} inválida, confira em Configurações`;
      if (res.status === 429) m = groq ? "limite grátis do Groq atingido, tente em alguns minutos" : "sem crédito ou limite da OpenAI atingido";
      throw new Error(m);
    }
    const j = await res.json();
    return (j.text || "").trim();
  }

  // ---------- IA organiza ----------
  function context() {
    const today = U.today();
    const days = Array.from({ length: 21 }, (_, i) => { const d = U.addDays(today, i); return `${WD[d.getDay()]} ${U.iso(d)}${i === 0 ? " (hoje)" : i === 1 ? " (amanhã)" : ""}`; }).join("\n");
    const lim = U.iso(U.addDays(today, -21)), lim2 = U.iso(U.addDays(today, 45));
    const cl = clients().map((p) => {
      const items = (App.allPosts || []).filter((x) => x.project_id === p.id && (!M.isDone(x) || (x.date && x.date >= U.iso(U.addDays(today, -7)))) && (!x.date || (x.date >= lim && x.date <= lim2)))
        .sort((a, b) => (a.date || "9").localeCompare(b.date || "9")).slice(0, 60)
        .map((x) => {
          const P = x.parts || {};
          const kind = M.isTask(x) ? `demanda/${(M.dtypeOf(x, App.ws) || {}).k}` : `conteudo/${x.format}`;
          const ck = M.isTask(x) && (P.checklist || []).length ? ` | checklist: ${(P.checklist || []).map((c) => (c.ok ? "[x] " : "[ ] ") + c.t).join("; ")}` : "";
          return `  - id=${x.id} | ${kind} | ${x.date || "sem data"} (${x.date ? WD[U.parseDate(x.date).getDay()] : ""}) | etapa=${x.status} | ${x.owner === "client" ? "cliente faz | " : ""}"${x.title}"${ck}`;
        }).join("\n");
      return `CLIENTE id=${p.id} | ${p.client_name}${p.niche ? " | " + p.niche : ""} | posta: ${M.scheduleText(M.scheduleOf(p, App.ws))}\n${items || "  (nada em aberto)"}`;
    }).join("\n\n");
    const types = M.demandTypes(App.ws).map((t) => `${t.k} = ${t.label}${t.owner === "client" ? " (o cliente faz)" : ""}`).join("; ");
    const fmts = Object.entries(M.FORMATS).map(([k, v]) => `${k} = ${v.label}`).join("; ");
    return { days, cl, types, fmts };
  }
  function promptFor(text) {
    const c = context();
    const system = [
      "Você é o assistente de operação do Ian, estrategista de Instagram que atende profissionais liberais. Ele fala de forma natural, às vezes logo depois de uma reunião com um cliente, e você transforma o que ele falou em ações no portal de projetos dele.",
      "Objetivo: nenhuma demanda pode passar batida. Cada coisa que precisa ser feita vira uma ação separada, com título claro e curto, começando por um verbo ou pelo nome da entrega.",
      "Regras:",
      "1. Antes de criar, procure na lista do cliente um item que já existe para aquilo (mesmo formato, mesmo assunto ou mesma data). Se existir, atualize em vez de criar outro.",
      "2. Conteúdo de Instagram (Reels, carrossel, post, Stories, caixinha) é categoria conteudo, com o formato certo. Todo o resto é categoria demanda, com o tipo de demanda que mais combina.",
      "3. Coisas que o cliente precisa fazer ou enviar (fotos, acesso, aprovação de algo fora do portal, depoimento) são demanda do tipo pedido, com quem_faz cliente.",
      "4. Datas: converta dias falados para AAAA-MM-DD usando a tabela de dias. 'Semana que vem' sem dia = sexta da semana que vem. Sem prazo falado: demanda = 3 dias úteis a partir de hoje; conteúdo = o próximo dia de postagem livre daquele formato na agenda do cliente.",
      "5. Se ele contar o que aconteceu numa reunião, crie também uma ação registro com um resumo objetivo das decisões e combinados, em tópicos curtos.",
      "6. Etapas de conteúdo: ideia, roteiro (pronto para gravar), edicao (em produção), gravado, aprovacao (enviar ao cliente), ajuste, aprovado, agendado, publicado. Etapas de demanda: ideia (a fazer), edicao (fazendo), aprovacao (com o cliente para aprovar), aprovado (concluída).",
      "7. Prioridade só quando ele indicar urgência ou importância. Checklist só quando ele citar partes da tarefa.",
      "8. Não invente tarefa que ele não falou. Se algo ficou ambíguo (cliente, data ou o que fazer), coloque em duvidas em vez de chutar.",
      "9. Use só ids que aparecem na lista. Escreva títulos em português do Brasil, sem travessão.",
      "Responda somente com um objeto JSON válido, sem texto antes ou depois."
    ].join("\n");
    const user = [
      `HOJE E OS PRÓXIMOS DIAS:\n${c.days}`,
      `TIPOS DE DEMANDA: ${c.types}`,
      `FORMATOS DE CONTEÚDO: ${c.fmts}`,
      st && st.client ? `CLIENTE SELECIONADO NA TELA (use quando ele não disser outro): ${pname(st.client)} id=${st.client}` : "CLIENTE: ele vai dizer no áudio. Se só houver um cliente citado, todas as ações são dele.",
      `CLIENTES E O QUE ESTÁ EM ABERTO:\n${c.cl}`,
      `O QUE O IAN FALOU:\n"""${text}"""`,
      `Devolva este JSON:
{
  "resumo": "uma frase dizendo o que vai mudar",
  "acoes": [
    { "tipo": "criar", "cliente_id": "...", "categoria": "demanda", "demanda_tipo": "chave do tipo", "titulo": "...", "prazo": "AAAA-MM-DD", "quem_faz": "ian ou cliente", "prioridade": "normal", "descricao": "contexto curto, se ele deu", "checklist": [] , "aprovacao": false },
    { "tipo": "criar", "cliente_id": "...", "categoria": "conteudo", "formato": "chave do formato", "titulo": "tema do conteúdo", "prazo": "AAAA-MM-DD", "etapa": "ideia", "descricao": "ideia ou orientação que ele falou" },
    { "tipo": "atualizar", "item_id": "...", "etapa": "opcional", "prazo": "opcional", "titulo": "opcional", "prioridade": "opcional", "quem_faz": "opcional", "adicionar_nota": "opcional", "marcar_feitos": ["texto de itens do checklist já feitos"], "adicionar_checklist": [] },
    { "tipo": "registro", "cliente_id": "...", "titulo": "Reunião com ... em DD/MM", "resumo": "decisões e combinados em tópicos" }
  ],
  "duvidas": []
}
Inclua só os campos que se aplicam.`
    ].join("\n\n");
    return { system, user };
  }
  async function plan() {
    const ta = box() && box().querySelector("#vo-text"); if (ta) st.text = ta.value;
    if (!st.text.trim()) { st.err = "Escreva ou grave o que precisa ser feito."; st.step = "text"; return draw(); }
    saveDraft({ text: st.text, client: st.client });
    let system, user;
    try { ({ system, user } = promptFor(st.text)); } catch (err) { console.error(err); st.err = "Não consegui montar o pedido para a IA. Seu texto está guardado."; st.step = "text"; return draw(); }
    if (!App.ai.ready()) { st.step = "text"; draw(); App.ai.offline("A IA leria o que você falou e transformaria em demandas e conteúdos nos clientes certos, para você só confirmar.", system, user); return; }
    st.step = "busy"; st.busyTitle = "Organizando"; st.busyText = "Separando as tarefas, os clientes e os prazos"; st.err = null; draw();
    try {
      const o = App.ai.json(await App.ai.call({ system, user, maxTokens: 4000 }));
      st.plan = normalize(o);
      st.step = "review"; draw();
    } catch (err) {
      st.err = `A IA não conseguiu organizar: ${err.message}. Seu texto está guardado.`; st.step = "text"; draw();
    }
  }
  function normalize(o) {
    const ids = new Set(clients().map((p) => p.id));
    const fallback = st.client || (clients().length === 1 ? clients()[0].id : "");
    const acoes = (Array.isArray(o.acoes) ? o.acoes : []).map((a) => {
      a = { ...a, on: true };
      if (a.tipo !== "atualizar" && !ids.has(a.cliente_id)) a.cliente_id = fallback;
      if (a.tipo === "atualizar") { const x = (App.allPosts || []).find((y) => y.id === a.item_id); if (!x) a.on = false; else a.cliente_id = x.project_id; }
      if (a.tipo === "criar" && a.categoria === "conteudo" && !M.FORMATS[a.formato]) a.formato = "post";
      if (a.tipo === "criar" && a.categoria !== "conteudo" && !M.demandTypes(App.ws).some((d) => d.k === a.demanda_tipo)) a.demanda_tipo = "outro";
      if (a.prazo && !/^\d{4}-\d{2}-\d{2}$/.test(a.prazo)) a.prazo = "";
      if (a.tipo !== "atualizar" && !a.cliente_id) a.on = false;
      return a;
    }).filter((a) => ["criar", "atualizar", "registro"].includes(a.tipo));
    return { resumo: o.resumo || "", acoes, duvidas: Array.isArray(o.duvidas) ? o.duvidas.filter(Boolean) : [] };
  }

  // ---------- aplicar ----------
  const STATUS_OK = new Set(Object.keys(M.STATUS));
  async function apply() {
    const acts = st.plan.acoes.filter((a) => a.on);
    st.step = "busy"; st.busyTitle = "Aplicando"; st.busyText = `${acts.length} ${acts.length === 1 ? "mudança" : "mudanças"}`; draw();
    let okN = 0; const fails = []; const links = [];
    for (const a of acts) {
      try {
        const saved = await applyOne(a);
        okN++;
        upsertLocal(saved);
        const p = App.projects.find((x) => x.id === saved.project_id);
        links.push({ href: `#/p/${saved.project_id}/${M.isTask(saved) ? "demandas" : "calendario"}/${saved.id}`, label: saved.title, who: p ? App.firstName(p.client_name) : "" });
      } catch (err) { console.error(err); fails.push(a); }
    }
    if (fails.length) {
      const pid = (fails.find((a) => a.cliente_id) || {}).cliente_id || st.client || (clients()[0] || {}).id;
      if (pid) await noteFor(pid, "Anotação por voz que não entrou sozinha", fails.map(describe).join("\n") + "\n\nO que você falou:\n" + st.text).catch(() => {});
    }
    saveDraft(null);
    st.step = "done"; st.doneN = okN; st.doneFail = fails.length; st.doneLinks = links.slice(0, 8); draw();
    if (App.render) App.render();
  }
  function describe(a) { return `${a.tipo}: ${a.titulo || a.item_id || ""}`; }
  function upsertLocal(saved) {
    if (App.allPosts) { const i = App.allPosts.findIndex((y) => y.id === saved.id); if (i >= 0) App.allPosts[i] = saved; else App.allPosts.push(saved); }
    if (App.p && App.p.id === saved.project_id && App.posts) { const i = App.posts.findIndex((y) => y.id === saved.id); if (i >= 0) App.posts[i] = saved; else App.posts.push(saved); }
  }
  const prio = (v) => (M.PRIOS[v] ? v : "normal");
  async function applyOne(a) {
    const today = U.iso(U.today());
    if (a.tipo === "criar" && a.categoria === "conteudo") {
      const p = App.projects.find((x) => x.id === a.cliente_id);
      return App.B.createPost({ project_id: a.cliente_id, kind: "conteudo", format: a.formato, owner: "admin", title: (a.titulo || M.fmtLabel(a.formato)).trim(), date: a.prazo || today, status: STATUS_OK.has(a.etapa) ? a.etapa : "ideia", notes: a.descricao || "", line: (((p && p.strategy) || {}).lines || [])[0] ? p.strategy.lines[0].id : null });
    }
    if (a.tipo === "criar") {
      const t = M.demandTypes(App.ws).find((d) => d.k === a.demanda_tipo) || M.demandTypes(App.ws).find((d) => d.k === "outro") || M.DEMAND_TYPES[M.DEMAND_TYPES.length - 1];
      const owner = a.quem_faz === "cliente" ? "client" : a.quem_faz === "ian" ? "admin" : (t.owner || "admin");
      const check = (a.checklist && a.checklist.length ? a.checklist : (t.check || [])).map((c) => ({ t: String(c), ok: false }));
      return App.B.createPost({ project_id: a.cliente_id, kind: "tarefa", format: "post", owner, title: (a.titulo || t.label).trim(), date: a.prazo || U.iso(U.addDays(U.today(), 3)), status: "ideia", notes: a.descricao || "",
        parts: { ...M.dtypeSnap(t), prio: prio(a.prioridade), approve: a.aprovacao != null ? !!a.aprovacao : !!t.approve, checklist: check, links: [], origem: "voz" } });
    }
    if (a.tipo === "registro") return noteFor(a.cliente_id, a.titulo || "Reunião", a.resumo || "", true);
    if (a.tipo === "atualizar") {
      const cur = (App.allPosts || []).find((y) => y.id === a.item_id);
      if (!cur) throw new Error("item não encontrado");
      const full = (App.p && App.p.id === cur.project_id && (App.posts || []).find((y) => y.id === cur.id)) || cur;
      const patch = {};
      if (a.etapa && STATUS_OK.has(a.etapa)) patch.status = a.etapa;
      if (a.prazo) patch.date = a.prazo;
      if (a.titulo) patch.title = a.titulo;
      if (a.quem_faz) patch.owner = a.quem_faz === "cliente" ? "client" : "admin";
      if (a.adicionar_nota) patch.notes = ((full.notes || "").trim() ? full.notes.trim() + "\n\n" : "") + `${U.fmtDate ? U.fmtDate(today) : today}: ${a.adicionar_nota}`;
      if (M.isTask(cur) && (a.prioridade || (a.marcar_feitos || []).length || (a.adicionar_checklist || []).length)) {
        const P = { ...(cur.parts || {}) };
        if (a.prioridade) P.prio = prio(a.prioridade);
        let list = (P.checklist || []).map((c) => ({ ...c }));
        const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        (a.marcar_feitos || []).forEach((m) => { const n = norm(m); const it = list.find((c) => norm(c.t) === n) || list.find((c) => norm(c.t).includes(n) || n.includes(norm(c.t))); if (it) it.ok = true; });
        (a.adicionar_checklist || []).forEach((t) => list.push({ t: String(t), ok: false }));
        P.checklist = list; patch.parts = P;
      }
      if (!Object.keys(patch).length) return cur;
      return App.B.updatePost(cur.id, patch);
    }
    throw new Error("ação desconhecida");
  }
  async function noteFor(pid, title, body, done) {
    const t = M.demandTypes(App.ws).find((d) => d.k === "briefing") || M.DEMAND_TYPES[0];
    const o = M.demandTypes(App.ws).find((d) => d.k === "outro") || M.DEMAND_TYPES[M.DEMAND_TYPES.length - 1];
    const ty = done ? t : o;
    const saved = await App.B.createPost({ project_id: pid, kind: "tarefa", format: "post", owner: "admin", title, date: U.iso(U.today()), status: done ? "aprovado" : "ideia", notes: body,
      parts: { ...M.dtypeSnap(ty), prio: "normal", approve: false, checklist: [], links: [], origem: "voz" } });
    return saved;
  }
  async function saveAsNote() {
    const ta = box().querySelector("#vo-text"); st.text = ta ? ta.value : st.text;
    if (!st.text.trim()) return U.toast("Não há nada para guardar.", "erro");
    const pid = st.client || (clients()[0] || {}).id;
    if (!pid) return U.toast("Crie um cliente primeiro.", "erro");
    const saved = await App.run(() => noteFor(pid, "Anotação por voz", st.text), { ok: `Guardado nas demandas de ${App.firstName(pname(pid))}.` });
    upsertLocal(saved); saveDraft(null); closeVoice(); if (App.render) App.render();
  }

  // atalho: tecla M fora de campos de texto abre o microfone
  document.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() !== "m" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest && e.target.closest("input,textarea,select,[contenteditable]")) return;
    if (!App.me || !App.isAdmin() || document.getElementById("voice") || document.getElementById("modal")) return;
    e.preventDefault(); App.openVoice();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && st && st.step !== "rec" && st.step !== "busy") closeVoice(); });
})();
