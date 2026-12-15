/* Mural de vitórias: mensagens, elogios e clientes que chegaram pelo perfil */
(function () {
  let pendingImg = null;

  App.views.vitorias = {
    render() {
      const admin = App.isAdmin();
      const ws = App.wins;
      return {
        sub: admin ? "O que o cliente registra aqui vira prova social para você." : "Recebeu uma mensagem bonita, um cliente novo ou um elogio? Registre aqui.",
        html: `
          <form class="composer" id="f-win">
            <textarea name="body" rows="2" placeholder="${admin ? "Registre uma conquista do projeto" : "Conte o que aconteceu"}"></textarea>
            <div class="composer-foot">
              <div id="win-prev" class="win-prev"></div>
              <button type="button" class="btn btn-sm" data-action="win-img">${U.icon("image", 14)} Imagem</button>
              <button type="submit" class="btn btn-sm btn-primary">Publicar</button>
            </div>
          </form>
          ${ws.length ? `<div class="feed">${ws.map((w) => {
            const u = App.url(w.image_path);
            const mine = w.author_id === App.me.id;
            return `<article class="win">
              <div class="avatar avatar-sm">${U.esc(U.initials(w.author_name))}</div>
              <div class="win-body">
                <div class="win-top"><b>${U.esc(w.author_name || "")}</b><span class="faint">${U.relTime(w.created_at)}</span>
                  <span class="win-tools">${admin && w.body ? `<button class="icon-btn" data-action="win-copy" data-id="${w.id}" title="Copiar texto" aria-label="Copiar texto">${U.icon("copy", 14)}</button>` : ""}${admin || mine ? `<button class="icon-btn" data-action="win-edit" data-id="${w.id}" title="Editar" aria-label="Editar">${U.icon("edit", 14)}</button><button class="icon-btn" data-action="win-del" data-id="${w.id}" title="Excluir" aria-label="Excluir">${U.icon("trash", 14)}</button>` : ""}</span>
                </div>
                ${w.body ? `<p>${U.nl2br(w.body)}</p>` : ""}
                ${u ? `<a href="${U.esc(u)}" target="_blank" rel="noopener"><img src="${U.esc(u)}" alt=""></a>` : ""}
              </div>
            </article>`;
          }).join("")}</div>` : App.empty("Nenhuma vitória registrada", "A primeira costuma aparecer nas primeiras semanas do projeto.")}`
      };
    },
    mount(root) {
      pendingImg = null;
      const f = root.querySelector("#f-win");
      f.onsubmit = async (e) => {
        e.preventDefault();
        const body = f.body.value.trim();
        if (!body && !pendingImg) return U.toast("Escreva algo ou envie uma imagem.", "erro");
        const btn = f.querySelector("button[type=submit]"); btn.disabled = true;
        try {
          let image_path = null;
          if (pendingImg) { image_path = await App.B.upload(App.p.id, pendingImg); Object.assign(App.urls, await App.B.fileUrls([image_path])); }
          const w = await App.B.addWin({ project_id: App.p.id, body, image_path, author_name: App.myName() });
          App.wins.unshift(w);
          U.toast("Publicado no mural.");
          App.render();
        } catch (err) { U.toast(App.errMsg(err), "erro"); btn.disabled = false; }
      };
    }
  };

  Object.assign(App.actions, {
    "win-img": async () => {
      const [file] = await U.pickFiles({ accept: "image/*" }); if (!file) return;
      pendingImg = await U.compressImage(file, 1400);
      const prev = document.getElementById("win-prev");
      prev.innerHTML = `<img src="${URL.createObjectURL(pendingImg)}" alt=""><button type="button" class="tile-x" id="win-x" aria-label="Remover">${U.icon("x", 12)}</button>`;
      prev.querySelector("#win-x").onclick = () => { pendingImg = null; prev.innerHTML = ""; };
    },
    "win-edit": async (el) => {
      const w = App.wins.find((x) => x.id === el.dataset.id);
      const v = await U.prompt("Editar vitória", { label: "Texto", value: w.body || "", textarea: true });
      if (v == null) return;
      Object.assign(w, await App.run(() => App.B.updateWin(w.id, { body: v.trim() }), { ok: "Vitória atualizada." }));
      App.render();
    },
    "win-del": async (el) => {
      if (!(await U.confirm("Tirar esta vitória do mural?", { ok: "Excluir", danger: true }))) return;
      await App.run(() => App.B.deleteWin(el.dataset.id));
      App.wins = App.wins.filter((w) => w.id !== el.dataset.id); App.render();
    },
    "win-copy": async (el) => {
      const w = App.wins.find((x) => x.id === el.dataset.id);
      try { await navigator.clipboard.writeText(w.body); U.toast("Texto copiado."); } catch (e) { U.toast("Não consegui copiar.", "erro"); }
    }
  });
})();
