/* Conteúdos para aprovação: prévia igual ao Instagram + comentários por slide */
(function () {
  let slideNow = 0;

  // sem arte ainda, a prévia mostra o texto de cada slide
  function textSlides(x) {
    const P = x.parts || {};
    if (x.format === "carrossel") return M.slidesOf(x).filter((s) => (s.texto || "").trim()).map((s, i) => `<div class="tx ${i === 0 ? "tx-cover" : ""}"><p>${U.nl2br(s.texto)}</p></div>`);
    if (x.format === "caixinha") return (P.qa || []).filter((q) => (q.pergunta || "").trim()).map((q) => `<div class="tx tx-qa"><span class="tx-q">${U.esc(q.pergunta)}</span><p>${U.nl2br(q.resposta || "")}</p></div>`);
    if (x.format === "post" && ((P.arte_titulo || P.arte_texto || "").trim())) return [`<div class="tx tx-cover"><p>${U.esc(P.arte_titulo || "")}</p>${P.arte_texto ? `<small>${U.nl2br(P.arte_texto)}</small>` : ""}</div>`];
    if (x.format === "pessoal" && (P.texto_imagem || "").trim()) return [`<div class="tx tx-photo"><p>${U.esc(P.texto_imagem)}</p></div>`];
    return [];
  }

  App.igMockup = (x, { media, caption, video } = {}) => {
    const p = App.p;
    media = media || x.media || [];
    caption = caption != null ? caption : x.caption || "";
    video = video != null ? video : x.video_link;
    const av = App.url(p.settings.avatar);
    const handle = p.instagram || p.client_name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const emb = video ? U.videoEmbed(video) : null;
    const vertical = !!(M.FORMATS[x.format] || {}).video;
    let stage = "";
    if (emb && (vertical || !media.length)) {
      stage = emb.type === "iframe" ? `<div class="ig-video"><iframe src="${U.esc(emb.src)}" allow="autoplay; encrypted-media" allowfullscreen loading="lazy"></iframe></div>`
        : emb.type === "video" ? `<div class="ig-video"><video src="${U.esc(emb.src)}" controls playsinline></video></div>`
        : `<div class="ig-video ig-video-link"><a class="btn btn-ghost" href="${U.esc(U.safeUrl(emb.src))}" target="_blank" rel="noopener">${U.icon("play")} Abrir vídeo</a></div>`;
    } else if (media.length || textSlides(x).length) {
      const slides = media.length ? media.map((m, i) => `<div class="ig-slide"><img src="${U.esc(App.url(m.path))}" alt="Slide ${i + 1}" draggable="false"></div>`) : textSlides(x).map((h) => `<div class="ig-slide ig-text">${h}</div>`);
      stage = `<div class="ig-media ${vertical ? "tall" : ""}" id="ig-media">${slides.join("")}</div>
        ${slides.length > 1 ? `<button class="ig-arrow l" data-action="ig-prev" aria-label="Anterior">${U.icon("back", 16)}</button><button class="ig-arrow r" data-action="ig-next" aria-label="Próximo">${U.icon("next", 16)}</button><div class="ig-count" id="ig-count">1/${slides.length}</div>` : ""}
        ${media.length ? "" : `<div class="ig-draft">Prévia do texto · arte ainda não enviada</div>`}`;
      media = media.length ? media : textSlides(x);
    } else {
      stage = `<div class="ig-empty">${U.icon("image", 28)}<span>Arte ainda não enviada</span></div>`;
    }
    const cap = String(caption || "");
    return `
      <div class="ig">
        <div class="ig-head"><div class="ig-av">${av ? `<img src="${U.esc(av)}" alt="">` : U.esc(U.initials(p.client_name))}</div><b>${U.esc(handle)}</b><span class="ig-dots">${U.icon("dots", 18)}</span></div>
        <div class="ig-stage">${stage}</div>
        <div class="ig-actions">${U.icon("heart", 22)}${U.icon("message", 22)}${U.icon("send", 22)}
          ${media.length > 1 && !(emb && vertical) ? `<div class="ig-pager" id="ig-pager">${media.map((_, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("")}</div>` : ""}
          <span class="ig-save">${U.icon("bookmark", 22)}</span></div>
        <div class="ig-caption"><b>${U.esc(handle)}</b> ${cap.length > 140 ? `<span class="cap-short">${U.esc(cap.slice(0, 140))}... <button class="link-btn" data-action="ig-more">mais</button></span><span class="cap-full" hidden>${U.nl2br(cap)}</span>` : U.nl2br(cap)}</div>
        <div class="ig-time">${U.fmtDate(x.date).toUpperCase()}</div>
      </div>`;
  };

  function thumb(x) {
    const m = (x.media || [])[0];
    const u = m && App.url(m.path);
    const tx = !u && !x.video_link ? textSlides(x)[0] : null;
    return `<div class="ap-thumb">${u ? `<img src="${U.esc(u)}" alt="">` : x.video_link ? `<span>${U.icon("play", 22)}</span>` : tx ? `<div class="ap-tx">${tx}</div>` : `<span class="ap-ph">${U.icon((M.FORMATS[x.format] || {}).video ? "play" : "image", 20)}<small>${U.esc(M.fmtLabel(x.format))}</small></span>`}${(x.media || []).length > 1 ? `<em>${U.icon("copy", 11)} ${(x.media || []).length}</em>` : ""}</div>`;
  }

  function apCard(x) {
    const cm = App.comments.filter((c) => c.post_id === x.id && !c.resolved).length;
    return `<a class="ap-card" href="#/p/${App.p.id}/aprovacao/${x.id}">
      ${thumb(x)}
      <div class="ap-info">
        <h4>${U.esc(x.title)}</h4>
        <div class="ap-foot"><span>${(M.FORMATS[x.format] || {}).label || ""}</span><span>·</span><span>${App.shortDate(x.date)}</span>${cm ? `<span class="cm-count">${U.icon("message", 12)} ${cm}</span>` : ""}</div>
      </div>
    </a>`;
  }

  function listHtml() {
    const admin = App.isAdmin();
    const toApprove = App.contents().filter((x) => x.status === "aprovacao");
    const fixing = App.contents().filter((x) => x.status === "ajuste");
    const approved = App.contents().filter((x) => x.status === "aprovado");
    const section = (title, arr, emptyTxt) => `<section class="sec"><div class="sec-h"><h2>${title} <span class="faint">${arr.length}</span></h2></div>${arr.length ? `<div class="ap-grid">${arr.map(apCard).join("")}</div>` : `<div class="list"><div class="list-empty">${emptyTxt}</div></div>`}</section>`;
    return `
      ${admin ? section("Ajustes pedidos", fixing, "Nenhum ajuste pedido.") : ""}
      ${section(admin ? "Esperando o cliente" : "Para aprovar", toApprove, admin ? "Nada esperando aprovação." : "Tudo aprovado por enquanto.")}
      ${!admin ? section("Em ajuste", fixing, "Nenhum ajuste em andamento.") : ""}
      ${section(admin ? "Aprovados, falta agendar" : "Aprovados", approved, "Nenhum por aqui.")}`;
  }

  function detailHtml(x) {
    const admin = App.isAdmin();
    const cms = App.comments.filter((c) => c.post_id === x.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
    const versions = x.versions || [];
    const canDecide = x.status === "aprovacao";
    return `
      <div class="ap-detail">
        <div class="ap-phone">${App.igMockup(x)}</div>
        <div class="ap-panel">
          <div class="meta">${App.statusBadge(x.status)}${App.lineChip(x.line)}</div>
          ${!(x.media || []).length && !x.video_link ? `<details class="ap-content" ${["carrossel", "caixinha", "post"].includes(x.format) ? "" : "open"}><summary>Ver o conteúdo escrito</summary>${App.readContent(x, { client: !App.isAdmin(), skip: ["caption"] })}</details>` : ""}
          ${canDecide && !admin ? `
            <div class="decide">
              <button class="btn btn-primary btn-lg" data-action="ap-approve" data-id="${x.id}">${U.icon("check", 15)} Aprovar</button>
              <button class="btn btn-lg" data-action="ap-adjust" data-id="${x.id}">Pedir ajuste</button>
            </div>
            <p class="muted small">${(x.media || []).length > 1 ? "Para comentar um slide específico, deixe ele na tela antes de pedir o ajuste." : "Se algo não estiver do seu jeito, peça o ajuste e explique o que mudar."}</p>` : ""}
          ${x.status === "aprovado" ? `<div class="approved-box">${U.icon("checkCircle", 18)}<div><b>Aprovado ${x.approved_at ? U.relTime(x.approved_at) : ""}</b><span>${admin ? "Falta agendar a publicação." : "O " + U.esc(App.firstName(App.adminName())) + " agenda a publicação."}</span></div></div>` : ""}
          ${x.status === "ajuste" ? `<div class="callout callout-red">${U.icon("refresh", 16)}<div><b>Ajuste pedido</b><span>${admin ? "Faça a alteração e reenvie pelo calendário." : "O " + U.esc(App.firstName(App.adminName())) + " está ajustando e reenvia para você aprovar."}</span></div></div>` : ""}
          ${admin ? `<div class="admin-row">
            <a class="btn" href="#/p/${App.p.id}/calendario/${x.id}">${U.icon("edit", 14)} Editar conteúdo</a>
            ${x.status === "aprovado" ? `<button class="btn btn-primary" data-action="ap-schedule" data-id="${x.id}">Marcar como agendado</button>` : ""}
            ${x.status === "agendado" ? `<button class="btn btn-primary" data-action="ap-published" data-id="${x.id}">Marcar como publicado</button>` : ""}
          </div>` : ""}

          <div class="thread">
            <h4>Comentários</h4>
            ${cms.length ? cms.map((c) => `
              <div class="cmt ${c.resolved ? "resolved" : ""}">
                <div class="avatar avatar-sm">${U.esc(U.initials(c.author_name))}</div>
                <div class="cmt-body">
                  <div class="cmt-top"><b>${U.esc(c.author_name || "")}</b>${c.slide ? `<span class="slide-tag">Slide ${c.slide}</span>` : ""}<span class="faint">${U.relTime(c.created_at)}</span>${c.resolved ? `<span class="ok-text">Resolvido</span>` : ""}</div>
                  <p>${U.nl2br(c.body)}</p>
                  <div class="cmt-tools">${c.author_id === App.me.id ? `<button class="link-btn small" data-action="cm-edit" data-id="${c.id}">Editar</button>` : ""}${admin && !c.resolved ? `<button class="link-btn small" data-action="cm-resolve" data-id="${c.id}">Marcar como resolvido</button>` : ""}</div>
                </div>
              </div>`).join("") : `<p class="muted small">Nenhum comentário.</p>`}
            <form class="cmt-form" id="f-cmt">
              <textarea name="body" rows="2" placeholder="Escreva um comentário"></textarea>
              <button class="btn btn-sm" type="submit">Enviar</button>
            </form>
          </div>

          ${versions.length ? `<div class="versions"><h4>Versões anteriores</h4>${versions.slice().reverse().map((v, i) => `<button class="version" data-action="ap-version" data-id="${x.id}" data-i="${versions.length - 1 - i}">${(v.media || [])[0] ? `<img src="${U.esc(App.url(v.media[0].path))}" alt="">` : `<span>${U.icon("file", 14)}</span>`}<div><b>Versão ${versions.length - i}</b><small>${U.relTime(v.at)}</small></div></button>`).join("")}</div>` : ""}
        </div>
      </div>`;
  }

  App.views.aprovacao = {
    render() {
      const id = App.route.rest && App.route.rest[0];
      const x = id && App.posts.find((p) => p.id === id);
      slideNow = 0;
      if (x) return { title: U.esc(x.title), crumb: x.title, sub: `${(M.FORMATS[x.format] || {}).label || ""} · publicação prevista para ${U.fmtDateLong(x.date)}`, html: detailHtml(x) };
      const n = App.contents().filter((p) => p.status === "aprovacao").length;
      return { sub: App.isAdmin() ? "Tudo que está com o cliente e o que voltou com ajuste." : n ? `${n} conteúdo${n > 1 ? "s" : ""} esperando sua aprovação. Veja como fica no Instagram e aprove com um toque.` : "Nada esperando aprovação.", actions: !App.isAdmin() && n > 1 ? `<button class="btn btn-primary" data-action="ap-all">${U.icon("check", 14)} Aprovar todos (${n})</button>` : "", html: listHtml() };
    },
    mount(root) {
      bindCarousel(root);
      const f = root.querySelector("#f-cmt");
      if (f) f.onsubmit = async (e) => {
        e.preventDefault();
        const body = f.body.value.trim(); if (!body) return;
        const x = App.posts.find((p) => p.id === App.route.rest[0]);
        const c = await App.run(() => App.B.addComment({ project_id: App.p.id, post_id: x.id, body, slide: (x.media || []).length > 1 ? slideNow + 1 : null, author_name: App.myName() }));
        App.comments.push(c); App.render();
      };
    }
  };

  function bindCarousel(root) {
    const box = root.querySelector("#ig-media");
    if (!box) return;
    const n = box.children.length;
    const upd = () => {
      slideNow = Math.round(box.scrollLeft / box.clientWidth);
      const pager = root.querySelector("#ig-pager"); if (pager) [...pager.children].forEach((d, i) => d.classList.toggle("on", i === slideNow));
      const cnt = root.querySelector("#ig-count"); if (cnt) cnt.textContent = `${slideNow + 1}/${n}`;
      const l = root.querySelector(".ig-arrow.l"), r = root.querySelector(".ig-arrow.r");
      if (l) l.style.visibility = slideNow === 0 ? "hidden" : "visible";
      if (r) r.style.visibility = slideNow === n - 1 ? "hidden" : "visible";
    };
    box.addEventListener("scroll", () => requestAnimationFrame(upd));
    upd();
  }
  App.bindCarousel = bindCarousel;

  const findPost = (id) => App.posts.find((p) => p.id === id);
  const replacePost = (saved) => { const i = App.posts.findIndex((p) => p.id === saved.id); if (i >= 0) App.posts[i] = saved; };

  Object.assign(App.actions, {
    "ig-prev": (el) => { const b = el.closest(".ig").querySelector("#ig-media"); b.scrollBy({ left: -b.clientWidth, behavior: "smooth" }); },
    "ig-next": (el) => { const b = el.closest(".ig").querySelector("#ig-media"); b.scrollBy({ left: b.clientWidth, behavior: "smooth" }); },
    "ig-more": (el) => { const c = el.closest(".ig-caption"); c.querySelector(".cap-short").hidden = true; c.querySelector(".cap-full").hidden = false; },
    "ap-approve": async (el) => {
      const saved = await App.run(() => App.B.postAction(el.dataset.id, "aprovar"));
      replacePost(saved);
      App.render();
      celebrate();
    },
    "ap-adjust": (el) => {
      const x = findPost(el.dataset.id);
      const multi = (x.media || []).length > 1;
      U.modal({
        title: "Pedir ajuste",
        body: `${multi ? `<label class="field"><span>Em qual parte?</span><select id="adj-slide"><option value="">No conteúdo todo</option>${x.media.map((_, i) => `<option value="${i + 1}" ${i === slideNow ? "selected" : ""}>Slide ${i + 1}</option>`).join("")}</select></label>` : ""}
               <label class="field"><span>O que você quer mudar?</span><textarea id="adj-body" rows="4" placeholder="Ex.: trocar a palavra X por Y, usar outra foto..."></textarea></label>`,
        actions: `<button class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary" id="adj-ok">Enviar pedido</button>`,
        onOpen: (w) => {
          w.querySelector("#adj-ok").onclick = async () => {
            const body = w.querySelector("#adj-body").value.trim();
            if (!body) return U.toast("Escreva o que precisa mudar.", "erro");
            const slide = multi ? parseInt(w.querySelector("#adj-slide").value || "0", 10) || null : null;
            const c = await App.run(() => App.B.addComment({ project_id: App.p.id, post_id: x.id, body, slide, author_name: App.myName() }));
            App.comments.push(c);
            const saved = await App.run(() => App.B.postAction(x.id, "ajuste"), { ok: "Pedido enviado. O ajuste já está com o " + App.firstName(App.adminName()) + "." });
            replacePost(saved);
            U.closeModal(); App.render();
          };
        }
      });
    },
    "ap-all": async () => {
      const list = App.contents().filter((x) => x.status === "aprovacao");
      if (!(await U.confirm(`Aprovar os ${list.length} conteúdos de uma vez? Confira cada um antes, se ainda não viu.`, { ok: `Aprovar ${list.length}` }))) return;
      for (const x of list) replacePost(await App.run(() => App.B.postAction(x.id, "aprovar")));
      App.render(); celebrate();
    },
    "ap-schedule": async (el) => { const s = await App.run(() => App.B.updatePost(el.dataset.id, { status: "agendado" }), { ok: "Marcado como agendado." }); replacePost(s); App.render(); },
    "ap-published": async (el) => {
      const link = await U.prompt("Publicado", { label: "Link da publicação (opcional)", placeholder: "https://instagram.com/p/..." });
      if (link === null) return;
      const s = await App.run(() => App.B.updatePost(el.dataset.id, { status: "publicado", published_link: link.trim() }), { ok: "Marcado como publicado." }); replacePost(s); App.render();
    },
    "cm-edit": async (el) => {
      const c = App.comments.find((x) => x.id === el.dataset.id);
      const v = await U.prompt("Editar comentário", { label: "Comentário", value: c.body, textarea: true });
      if (v == null || !v.trim()) return;
      Object.assign(c, await App.run(() => App.B.updateComment(c.id, { body: v.trim() }), { ok: "Comentário atualizado." }));
      App.render();
    },
    "cm-resolve": async (el) => { await App.run(() => App.B.resolveComment(el.dataset.id, true)); const c = App.comments.find((x) => x.id === el.dataset.id); if (c) c.resolved = true; App.render(); },
    "ap-version": (el) => {
      const x = findPost(el.dataset.id); const v = x.versions[+el.dataset.i];
      U.modal({ title: `Versão ${+el.dataset.i + 1} · ${U.relTime(v.at)}`, body: `<div class="ap-phone small">${App.igMockup(x, { media: v.media, caption: v.caption, video: v.video_link })}</div>`, onOpen: (w) => bindCarousel(w) });
    }
  });

  function celebrate() {
    const el = document.createElement("div");
    el.className = "celebrate";
    el.innerHTML = `<div class="cel-card"><div class="cel-check">${U.icon("check", 13)}</div>Aprovado. O ${U.esc(App.firstName(App.adminName()))} agenda a publicação.</div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("in"));
    setTimeout(() => { el.classList.remove("in"); setTimeout(() => el.remove(), 400); }, 1700);
  }
})();
