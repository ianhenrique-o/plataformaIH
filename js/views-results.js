/* Resultados mensais: evolução, antes e depois, relatório do mês */
(function () {
  const val = (r, k) => { const v = (r.metrics || {})[k]; return v === "" || v == null ? null : Number(v); };

  let chartKey = "seguidores";

  function chart(key, rs) {
    const pts = rs.map((r) => ({ m: r.month, v: val(r, key) })).filter((p) => p.v != null);
    if (pts.length < 2) return `<p class="muted small" style="padding:40px 0;text-align:center">O gráfico aparece a partir do segundo mês.</p>`;
    const W = 640, H = 190, pl = 4, pr = 4, pt = 14, pb = 24;
    const max = Math.max(...pts.map((p) => p.v)), lo = Math.min(...pts.map((p) => p.v));
    const min = Math.max(0, lo - (max - lo) * 0.6);
    const x = (i) => pl + (i * (W - pl - pr)) / (pts.length - 1);
    const y = (v) => pt + (H - pt - pb) * (1 - (v - min) / (max - min || 1));
    const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
    const area = `${line} L${x(pts.length - 1).toFixed(1)},${H - pb} L${x(0).toFixed(1)},${H - pb} Z`;
    const grid = [0, 0.5, 1].map((t) => { const yy = pt + (H - pt - pb) * t; return `<line x1="0" x2="${W}" y1="${yy}" y2="${yy}"/>`; }).join("");
    return `
      <svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Evolução">
        <g class="chart-grid">${grid}</g>
        <path d="${area}" class="chart-area"/><path d="${line}" class="chart-line"/>
        ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="${i === pts.length - 1 ? 3.5 : 2.5}" class="${i === pts.length - 1 ? "chart-dot last" : "chart-dot"}"><title>${U.fmtMonthShort(p.m)}: ${U.num(p.v)}</title></circle>`).join("")}
        ${pts.map((p, i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle"}" class="chart-lbl">${U.fmtMonthShort(p.m)}</text>`).join("")}
      </svg>`;
  }

  App.views.resultados = {
    render() {
      const p = App.p, rs = App.results, admin = App.isAdmin();
      const first = rs[0], last = rs[rs.length - 1];
      const before = App.url(p.settings.before), after = App.url(p.settings.after);
      const chartable = M.METRICS.filter((m) => m.chart);
      const cur = chartable.find((m) => m.key === chartKey) || chartable[0];
      const lastV = last ? val(last, cur.key) : null, firstV = first ? val(first, cur.key) : null;
      const d = rs.length > 1 && firstV ? U.pct(lastV, firstV) : null;
      const diff = (k) => { if (!first || !last || rs.length < 2) return null; const a = val(first, k), b = val(last, k); return a == null || b == null ? null : b - a; };
      const totalClients = rs.reduce((acc, r) => acc + (val(r, "clientes") || 0), 0);
      const fmtDiff = (n) => (n == null ? "–" : `${n >= 0 ? "+" : ""}${U.num(n)}`);
      const months = rs.slice(-6);

      return {
        sub: rs.length ? `${rs.length} relatório${rs.length > 1 ? "s" : ""} desde o início do projeto.` : "O primeiro relatório sai no fim do primeiro mês.",
        actions: `<button class="btn" data-action="print">${U.icon("printer", 14)} <span class="hide-sm">PDF</span></button>${admin ? `<button class="btn btn-primary" data-action="rs-new">${U.icon("plus", 14)} Lançar mês</button>` : ""}`,
        html: !rs.length ? App.empty("Nenhum relatório ainda", admin ? "Lance os números do mês para o cliente acompanhar a evolução." : "Seu primeiro relatório aparece aqui.", admin ? `<button class="btn btn-primary" data-action="rs-new">${U.icon("plus", 14)} Lançar mês</button>` : "") : `
          <div class="res-top">
            <div class="panel chart-panel">
              <div class="chart-head">
                <div><div class="lbl">${cur.label}</div><div class="big">${U.num(lastV)}</div>${d != null ? `<span class="delta ${d >= 0 ? "up" : "down"}">${d >= 0 ? "+" : ""}${d.toFixed(0)}% desde o início</span>` : ""}</div>
                <div class="seg">${chartable.map((m) => `<button class="${m.key === cur.key ? "on" : ""}" data-action="rs-chart" data-k="${m.key}">${m.label.replace("Contas alcançadas", "Alcance").replace("Conversas no direct", "Conversas").replace("Clientes vindos do perfil", "Clientes")}</button>`).join("")}</div>
              </div>
              ${chart(cur.key, rs)}
            </div>
            <div class="panel panel-pad">
              <div class="field-label" style="margin-bottom:10px">Desde o início</div>
              <div class="summary-list">
                <div><span>Novos seguidores</span><b>${fmtDiff(diff("seguidores"))}</b></div>
                <div><span>Alcance mensal</span><b>${fmtDiff(diff("alcance"))}</b></div>
                <div><span>Conversas por mês</span><b>${fmtDiff(diff("mensagens"))}</b></div>
                <div><span>Clientes vindos do perfil</span><b>${U.num(totalClients)}</b></div>
              </div>
            </div>
          </div>

          <section class="sec">
            <div class="sec-h"><h2>Números por mês</h2></div>
            <div class="tbl-wrap"><table class="tbl">
              <thead><tr><th>Métrica</th>${months.map((r) => `<th class="n">${U.fmtMonthShort(r.month)}</th>`).join("")}<th class="n">Variação</th></tr></thead>
              <tbody>${M.METRICS.map((m) => {
                const vals = months.map((r) => val(r, m.key));
                if (vals.every((v) => v == null)) return "";
                const a = vals[vals.length - 2], b = vals[vals.length - 1];
                const dd = a && b != null ? U.pct(b, a) : null;
                return `<tr><td>${m.label}</td>${vals.map((v) => `<td class="n">${U.num(v)}</td>`).join("")}<td class="n">${dd != null ? `<span class="delta ${dd >= 0 ? "up" : "down"}">${dd >= 0 ? "+" : ""}${dd.toFixed(0)}%</span>` : `<span class="faint">–</span>`}</td></tr>`;
              }).join("")}</tbody>
            </table></div>
          </section>

          ${rs.slice().reverse().map((r) => `
            <section class="sec report">
              <div class="sec-h"><h2>${U.fmtMonth(r.month).replace(/^./, (c) => c.toUpperCase())}</h2>${admin ? `<div style="display:flex"><button class="icon-btn" data-action="rs-edit" data-id="${r.id}" aria-label="Editar">${U.icon("edit", 15)}</button><button class="icon-btn" data-action="rs-del" data-id="${r.id}" aria-label="Excluir">${U.icon("trash", 15)}</button></div>` : ""}</div>
              <div class="panel panel-pad report-cols">
                <div><h4>Leitura do mês</h4><p>${r.summary ? U.nl2br(r.summary) : `<span class="faint">Sem comentário.</span>`}</p></div>
                <div><h4>Ajustes para o mês seguinte</h4>${(r.adjustments || []).filter(Boolean).length ? `<ol>${r.adjustments.filter(Boolean).map((a) => `<li>${U.esc(a)}</li>`).join("")}</ol>` : `<p class="faint">Sem ajustes.</p>`}</div>
              </div>
            </section>`).join("")}

          ${before || after || admin ? `
          <section class="sec">
            <div class="sec-h"><h2>Antes e depois do perfil</h2></div>
            <div class="ba">
              <figure>${before ? `<img src="${U.esc(before)}" alt="Perfil antes">` : `<div class="ba-empty">${admin ? `<button class="btn btn-sm" data-action="ba-up" data-k="before">${U.icon("upload", 14)} Print de antes</button>` : "Sem imagem"}</div>`}<figcaption>Antes${admin && before ? ` · <button class="link-btn small" data-action="ba-up" data-k="before">trocar</button>` : ""}</figcaption></figure>
              <figure>${after ? `<img src="${U.esc(after)}" alt="Perfil agora">` : `<div class="ba-empty">${admin ? `<button class="btn btn-sm" data-action="ba-up" data-k="after">${U.icon("upload", 14)} Print de agora</button>` : "Sem imagem"}</div>`}<figcaption>Agora${admin && after ? ` · <button class="link-btn small" data-action="ba-up" data-k="after">trocar</button>` : ""}</figcaption></figure>
            </div>
          </section>` : ""}`
      };
    }
  };
  App.actions["rs-chart"] = (el) => { chartKey = el.dataset.k; App.render(); };

  function resultForm(r) {
    const m = r ? r.month.slice(0, 7) : (() => { const t = U.today(); const d = new Date(t.getFullYear(), t.getMonth() - (t.getDate() < 15 ? 1 : 0), 1); return U.iso(d).slice(0, 7); })();
    const adj = (r && r.adjustments) || [];
    return `
      <form id="f-res" class="stack">
        <label class="field"><span>Mês</span><input type="month" name="month" value="${m}" required></label>
        <div class="grid-4">${M.METRICS.map((x) => `<label class="field"><span>${x.label}</span><input type="number" min="0" name="m_${x.key}" value="${r && (r.metrics || {})[x.key] != null ? r.metrics[x.key] : ""}"></label>`).join("")}</div>
        <div class="row-between"><span class="field-label">Leitura do mês</span><button class="btn btn-sm" type="button" id="res-ai">${U.icon("sparkle", 14)} Escrever com IA</button></div>
        <label class="field"><span>O que aconteceu e por quê</span><textarea name="summary" rows="4">${U.esc((r && r.summary) || "")}</textarea></label>
        <div class="field"><span>Ajustes para o próximo mês</span>${[0, 1, 2].map((i) => `<input name="adj${i}" value="${U.esc(adj[i] || "")}" placeholder="Ajuste ${i + 1}">`).join("")}</div>
      </form>`;
  }

  function openForm(r) {
    U.modal({
      title: r ? "Editar relatório" : "Lançar resultados do mês", wide: true, body: resultForm(r),
      actions: `<button class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary" id="res-ok">Salvar relatório</button>`,
      onOpen: (w) => {
        w.querySelector("#res-ai").onclick = async (ev) => {
          const f = w.querySelector("#f-res"), b = ev.currentTarget;
          const metrics = {}; M.METRICS.forEach((x) => { const v = f["m_" + x.key].value; if (v !== "") metrics[x.key] = Number(v); });
          if (!Object.keys(metrics).length) return U.toast("Preencha as métricas do mês primeiro.", "erro");
          const month = f.month.value;
          const prev = (App.results || []).filter((x) => x.month.slice(0, 7) < month).slice(-1)[0];
          b.disabled = true;
          try { const o = await App.aiMonth(App.p, metrics, month, prev); if (o) { f.summary.value = o.leitura || f.summary.value; (o.ajustes || []).slice(0, 3).forEach((a, i) => (f["adj" + i].value = a)); } } catch (e) { U.toast("A IA falhou: " + e.message, "erro"); }
          b.disabled = false;
        };
        w.querySelector("#res-ok").onclick = async () => {
          const f = w.querySelector("#f-res"); if (!f.reportValidity()) return;
          const metrics = {}; M.METRICS.forEach((x) => { const v = f["m_" + x.key].value; if (v !== "") metrics[x.key] = Number(v); });
          const data = { project_id: App.p.id, month: f.month.value + "-01", metrics, summary: f.summary.value.trim(), adjustments: [0, 1, 2].map((i) => f["adj" + i].value.trim()).filter(Boolean) };
          if (r) data.id = r.id;
          const saved = await App.run(() => App.B.saveResult(data), { ok: "Relatório salvo." });
          App.results = App.results.filter((x) => x.id !== saved.id).concat(saved).sort((a, b) => a.month.localeCompare(b.month));
          U.closeModal(); App.render();
        };
      }
    });
  }

  Object.assign(App.actions, {
    "rs-new": () => openForm(null),
    "rs-edit": (el) => openForm(App.results.find((r) => r.id === el.dataset.id)),
    "rs-del": async (el) => {
      if (!(await U.confirm("Excluir este relatório?", { ok: "Excluir", danger: true }))) return;
      await App.run(() => App.B.deleteResult(el.dataset.id), { ok: "Relatório excluído." });
      App.results = App.results.filter((r) => r.id !== el.dataset.id); App.render();
    },
    "ba-up": async (el) => {
      const [file] = await U.pickFiles({ accept: "image/*" }); if (!file) return;
      const f2 = await U.compressImage(file, 1400);
      const path = await App.run(() => App.B.upload(App.p.id, f2));
      Object.assign(App.urls, await App.B.fileUrls([path]));
      await App.saveProject({ settings: { ...App.p.settings, [el.dataset.k]: path } }, "Imagem salva.");
      App.render();
    }
  });
})();
