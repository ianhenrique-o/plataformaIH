/* Cofre: fotos, texturas e regras de escrita dos clientes. Nada disso fica no código, que é público.
   Mora na pasta de arquivos do portal, que só abre com login. O pacote é instalado uma vez, pelo próprio Estúdio. */
(function () {
  const CF = { falta: false, mapa: {} }, ST = "estudio-fotos";
  const pid = (k) => { const p = App.S.projects.find((z) => KIT.key(z) === k); return p && p.id; };
  // guarda a foto no aparelho para não baixar de novo a cada abertura
  const foto = async (path) => {
    const key = location.origin + "/__estudio/" + path; let c = null;
    try { c = await caches.open(ST); const h = await c.match(key); if (h) return URL.createObjectURL(await h.blob()); } catch (e) {}
    const b = await App.B.baixa(path); if (!b) return ""; try { c && (await c.put(key, new Response(b, { headers: { "content-type": b.type } }))); } catch (e) {}
    return URL.createObjectURL(b);
  };
  CF.abre = async () => {
    if (App.B.demo) return; const i = pid("ian"); CF.falta = true; if (!i) return;
    const b = await App.B.baixa(`${i}/estudio/regras.json`); if (!b) return;
    const j = JSON.parse(await b.text()); CF.falta = false; CF.mapa = j.arquivos || {}; Object.assign(CER, j.regras || {});
    await Promise.all(Object.entries(CF.mapa).map(async ([k, p]) => { try { const u = await foto(p); if (u) App.S.urls[k] = u; } catch (e) {} }));
  };
  CF.instala = async (file, diz) => {
    let j; try { j = JSON.parse(await file.text()); } catch (e) { throw new Error("Este arquivo não é o pacote do Estúdio."); }
    if (!j || j.tipo !== "pacote-estudio") throw new Error("Este arquivo não é o pacote do Estúdio.");
    const B = App.B, S = App.S; diz("Ligando os perfis");
    if (!pid("ian")) S.projects.push(await B.createProject({ client_name: "Ian Henrique", profession: "Marca pessoal", instagram: "@o.ianhenrique", start_date: U.todayIso(), settings: { schedule: [], gen: [] } }));
    for (const p of S.projects) {
      const d = (j.perfis || {})[KIT.key(p)]; if (!d) continue; const s = Object.assign({}, p.settings), cheio = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => (Array.isArray(v) ? v.length : String(v == null ? "" : v).trim())));
      s.marca = Object.assign({}, d.marca, cheio(s.marca)); s.checks = Object.assign({}, d.checks, cheio(s.checks)); if (!String(s.rules || "").trim() && d.rules) s.rules = d.rules;
      const q = { settings: s }; if (!p.instagram && d.instagram) q.instagram = d.instagram; Object.assign(p, await B.updateProject(p.id, q));
    }
    const casa = pid("ian"), mapa = {}, l = Object.entries(j.arquivos || {}); let n = 0;
    for (const [k, f] of l) { const dono = pid(f.de) || casa, path = `${dono}/estudio/${k.replace(/^img\//, "").replace(/\//g, "-")}`, bin = Uint8Array.from(atob(f.b), (c) => c.charCodeAt(0)); await B.guarda(path, new Blob([bin], { type: f.tipo })); mapa[k] = path; diz(`Guardando as fotos, ${++n} de ${l.length}`); }
    await B.guarda(`${casa}/estudio/regras.json`, new Blob([JSON.stringify({ v: j.v, regras: j.regras, arquivos: mapa })], { type: "application/json" }));
    try { await caches.delete(ST); } catch (e) {} diz("Abrindo"); await CF.abre();
  };
  CF.tela = () => { const e = U.esc; return `<main class="login"><h1>Falta o pacote do Estúdio</h1><p>Ele traz as fotos, as texturas e as regras de escrita de cada cliente. Fica guardado no banco do portal, que só abre com login, e você instala uma vez só.</p>${App.S.projects.some((p) => KIT.key(p) === "ian") ? "" : `<p>O seu perfil, Ian Henrique, também entra na lista de clientes do portal, sem agenda automática.</p>`}<label class="solta"><input type="file" id="pacote" accept=".json,application/json"><b>Escolher o arquivo do pacote</b><span>pacote-estudio.json</span></label><p id="pc-e" class="err" role="alert"></p><button class="lnk" data-act="sem-pacote">Abrir sem o pacote por enquanto</button></main>`; };
  window.COFRE = CF;
})();
