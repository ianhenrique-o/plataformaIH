/* Utilidades gerais do portal */
(function () {
  const U = {};

  U.esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  U.nl2br = (s) => U.esc(s).replace(/\n/g, "<br>");
  U.uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36));
  U.clone = (o) => JSON.parse(JSON.stringify(o ?? null));

  // ---------- datas ----------
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  const DIAS_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  U.MESES = MESES; U.MES_CURTO = MES_CURTO; U.DIAS = DIAS; U.DIAS_CURTO = DIAS_CURTO;

  U.parseDate = (iso) => {
    if (!iso) return null;
    const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  U.iso = (d) => {
    const z = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };
  U.today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  U.todayIso = () => U.iso(U.today());
  U.addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  U.diffDays = (a, b) => Math.round((U.parseDate(U.iso(a)) - U.parseDate(U.iso(b))) / 86400000);
  U.fmtDate = (iso) => { const d = U.parseDate(iso); return d ? `${d.getDate()} ${MES_CURTO[d.getMonth()]}` : "Sem data"; };
  U.fmtDateLong = (iso) => { const d = U.parseDate(iso); return d ? `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}` : "Sem data"; };
  U.fmtMonth = (iso) => { const d = U.parseDate(iso); return d ? `${MESES[d.getMonth()]} de ${d.getFullYear()}` : ""; };
  U.fmtMonthShort = (iso) => { const d = U.parseDate(iso); return d ? `${MES_CURTO[d.getMonth()]}/${String(d.getFullYear()).slice(2)}` : ""; };
  U.relTime = (ts) => {
    if (!ts) return "";
    const s = (Date.now() - new Date(ts).getTime()) / 1000;
    if (s < 60) return "agora";
    if (s < 3600) return `há ${Math.floor(s / 60)} min`;
    if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
    const d = Math.floor(s / 86400);
    if (d === 1) return "ontem";
    if (d < 30) return `há ${d} dias`;
    const dt = new Date(ts);
    return `${dt.getDate()} ${MES_CURTO[dt.getMonth()]}`;
  };
  U.whenLabel = (iso) => {
    if (!iso) return "Sem data";
    const n = U.diffDays(U.parseDate(iso), U.today());
    if (n === 0) return "Hoje";
    if (n === 1) return "Amanhã";
    if (n === -1) return "Ontem";
    if (n > 1 && n < 7) return DIAS[U.parseDate(iso).getDay()].replace(/^./, (c) => c.toUpperCase());
    return U.fmtDate(iso);
  };

  U.num = (n) => (n == null || n === "" || isNaN(n) ? "–" : Number(n).toLocaleString("pt-BR"));
  U.pct = (a, b) => (!b ? null : ((a - b) / b) * 100);

  // ---------- links de vídeo ----------
  U.videoEmbed = (url) => {
    if (!url) return null;
    url = url.trim();
    let m = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/) || url.match(/drive\.google\.com\/open\?id=([^&#]+)/) || url.match(/drive\.google\.com\/uc\?.*id=([^&#]+)/);
    if (m) return { type: "iframe", src: `https://drive.google.com/file/d/${m[1]}/preview` };
    m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{6,})/);
    if (m) return { type: "iframe", src: `https://www.youtube.com/embed/${m[1]}` };
    m = url.match(/vimeo\.com\/(\d+)/);
    if (m) return { type: "iframe", src: `https://player.vimeo.com/video/${m[1]}` };
    if (/\.(mp4|webm|mov)(\?|$)/i.test(url) || url.startsWith("data:video")) return { type: "video", src: url };
    return { type: "link", src: url };
  };
  U.safeUrl = (url) => {
    if (!url) return "";
    url = String(url).trim();
    if (/^https?:\/\//i.test(url)) return url;
    if (/^[\w.-]+\.[a-z]{2,}/i.test(url)) return "https://" + url;
    return "";
  };

  // ---------- imagens ----------
  U.compressImage = (file, max = 1800, quality = 0.86) => new Promise((resolve) => {
    if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return resolve(file);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width: w, height: h } = img;
      if (w <= max && h <= max && file.size < 900000) return resolve(file);
      const r = Math.min(1, max / Math.max(w, h));
      w = Math.round(w * r); h = Math.round(h * r);
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      c.toBlob((b) => resolve(b ? new File([b], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file), "image/jpeg", quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });

  U.pickFiles = ({ accept = "image/*", multiple = false } = {}) => new Promise((resolve) => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = accept; inp.multiple = multiple;
    inp.style.display = "none";
    inp.onchange = () => { resolve([...inp.files]); inp.remove(); };
    document.body.appendChild(inp);
    inp.click();
  });

  // ---------- toast ----------
  U.toast = (msg, type = "ok") => {
    let box = document.getElementById("toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
    const t = document.createElement("div");
    t.className = "toast toast-" + type;
    t.innerHTML = `<span class="toast-dot"></span>${U.esc(msg)}`;
    box.appendChild(t);
    requestAnimationFrame(() => t.classList.add("in"));
    setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 300); }, type === "erro" ? 5200 : 2600);
  };

  // ---------- modal ----------
  U.modal = ({ title = "", body = "", wide = false, actions = "", onOpen, className = "" } = {}) => {
    U.closeModal();
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.id = "modal";
    wrap.innerHTML = `
      <div class="modal ${wide ? "modal-wide" : ""} ${className}" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h3>${title}</h3>
          <button class="icon-btn" data-action="close-modal" aria-label="Fechar">${U.icon("x")}</button>
        </div>
        <div class="modal-body">${body}</div>
        ${actions ? `<div class="modal-foot">${actions}</div>` : ""}
      </div>`;
    wrap.addEventListener("mousedown", (e) => { if (e.target === wrap) U.closeModal(); });
    wrap.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) U.closeModal(); });
    document.body.appendChild(wrap);
    document.body.classList.add("no-scroll");
    requestAnimationFrame(() => wrap.classList.add("in"));
    const first = wrap.querySelector("input:not([type=hidden]),textarea,select");
    if (first && window.innerWidth > 700) setTimeout(() => first.focus(), 60);
    onOpen && onOpen(wrap);
    return wrap;
  };
  U.closeModal = () => {
    const m = document.getElementById("modal");
    if (m) { const cb = m._onClose; m._onClose = null; m.remove(); if (cb) cb(); }
    if (!document.getElementById("drawer")) document.body.classList.remove("no-scroll");
  };
  U.confirm = (msg, { ok = "Confirmar", danger = false } = {}) => new Promise((resolve) => {
    U.modal({
      title: "Confirmar",
      body: `<p class="muted">${U.esc(msg)}</p>`,
      actions: `<button class="btn btn-ghost" data-c="0">Cancelar</button><button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-c="1">${U.esc(ok)}</button>`,
      onOpen: (w) => {
        w.querySelectorAll("[data-c]").forEach((b) => b.addEventListener("click", () => { U.closeModal(); resolve(b.dataset.c === "1"); }));
        w.querySelector("[data-action=close-modal]").addEventListener("click", () => resolve(false));
      }
    });
  });
  U.prompt = (title, { label = "", value = "", placeholder = "", ok = "Salvar", textarea = false } = {}) => new Promise((resolve) => {
    U.modal({
      title,
      body: `<label class="field"><span>${U.esc(label)}</span>${textarea ? `<textarea id="prompt-in" rows="4" placeholder="${U.esc(placeholder)}">${U.esc(value)}</textarea>` : `<input id="prompt-in" value="${U.esc(value)}" placeholder="${U.esc(placeholder)}">`}</label>`,
      actions: `<button class="btn btn-ghost" data-c="0">Cancelar</button><button class="btn btn-primary" data-c="1">${U.esc(ok)}</button>`,
      onOpen: (w) => {
        const inp = w.querySelector("#prompt-in");
        setTimeout(() => inp.focus(), 60);
        const done = (v) => { U.closeModal(); resolve(v); };
        w.querySelector("[data-c='0']").onclick = () => done(null);
        w.querySelector("[data-c='1']").onclick = () => done(inp.value);
        w.querySelector("[data-action=close-modal]").addEventListener("click", () => resolve(null));
        if (!textarea) inp.addEventListener("keydown", (e) => { if (e.key === "Enter") done(inp.value); });
      }
    });
  });

  // ---------- ícones (traço fino) ----------
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    briefing: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3"/><path d="M9 11h6M9 15h4"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    camera: '<path d="M15 10.5 20 7.5v9l-5-3"/><rect x="3" y="6" width="12" height="12" rx="2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>',
    chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="m7 15 4-4 3 3 5-6"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M9 20h6M10 17h4"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    back: '<path d="M15 5 8 12l7 7"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    message: '<path d="M20 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.6-7.5 10-7.5 10z"/>',
    send: '<path d="M21 3 10 14"/><path d="m21 3-7 18-4-7-7-4z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    whatsapp: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8c-1-.5-1.8-1.3-2.3-2.3l.8-1-1-2z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    mirror: '<path d="M12 3v18"/><path d="M8 7 4 12l4 5z"/><path d="m16 7 4 5-4 5z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    chevrons: '<path d="m8 9 4-4 4 4"/><path d="m8 15 4 4 4-4"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    alert: '<path d="M12 3.5 2.8 19.5h18.4L12 3.5Z"/><path d="M12 10v4.2M12 17h.01"/>',
    chevronRight: '<path d="m9 6 6 6-6 6"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.5 2 3 .5-3-1-5.5.5-8z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>'
  };
  U.icon = (name, size = 18, extra = "") =>
    `<svg class="ic ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ""}</svg>`;

  // rabisco à mão (detalhe da identidade)
  U.scribble = () => `<svg class="scribble" viewBox="0 0 220 14" preserveAspectRatio="none" aria-hidden="true"><path d="M2 9c30-6 62-7 96-4s70 4 120-3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`;

  U.initials = (name) => (name || "?").replace(/^(dra?\.?|dr\.?)\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  U.debounce = (fn, ms = 600) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  window.U = U;
})();
