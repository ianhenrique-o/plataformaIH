/* Conexão com o Supabase (modo real) */
(function () {
  function create(cfg) {
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const urlCache = new Map();

    const ok = ({ data, error }) => { if (error) throw error; return data; };

    const B = {
      demo: false,

      // ---------- autenticação ----------
      async session() { const { data } = await sb.auth.getSession(); return data.session; },
      // o aviso roda fora da trava de login do Supabase; dentro dela, qualquer consulta esperaria para sempre
      onAuth(cb) { sb.auth.onAuthStateChange((ev, s) => { setTimeout(() => cb(ev, s), 0); }); },
      async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
      async signUp(email, password) {
        const r = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
        if (r.error) throw r.error;
        return { needsConfirm: !r.data.session };
      },
      async signOut() { await sb.auth.signOut(); urlCache.clear(); },
      async resetPassword(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
      async updatePassword(password) { ok(await sb.auth.updateUser({ password })); },

      async me() {
        // sessão local: não precisa ir ao servidor só para saber quem está logado
        const { data: { session } } = await sb.auth.getSession();
        const user = session && session.user;
        if (!user) return null;
        const p = ok(await sb.from("profiles").select("*").eq("id", user.id).maybeSingle());
        return p ? { ...p, email: p.email || user.email } : null;
      },

      // ---------- projetos ----------
      async listProjects() { return ok(await sb.from("projects").select("*").order("created_at", { ascending: false })); },
      async getProject(id) { return ok(await sb.from("projects").select("*").eq("id", id).maybeSingle()); },
      async createProject(data) { return ok(await sb.from("projects").insert(data).select().single()); },
      async updateProject(id, patch) { return ok(await sb.from("projects").update(patch).eq("id", id).select().single()); },
      async deleteProject(id) { ok(await sb.from("projects").delete().eq("id", id)); },
      async projectMembers(id) { return ok(await sb.from("profiles").select("id,email,name,created_at").eq("project_id", id)); },
      async submitBriefing(pid, data, final) { ok(await sb.rpc("submit_briefing", { p_project: pid, p_data: data, p_final: !!final })); },

      // ---------- conteúdos ----------
      async listPosts(pid) { return ok(await sb.from("posts").select("*").eq("project_id", pid).order("date", { ascending: true, nullsFirst: false })); },
      async listAllPosts() { return ok(await sb.from("posts").select("id,project_id,status,date,title,format,kind,owner,est_min,spent_min,line,updated_at,ref,approved_at,recorded_at,parts")); },
      // o Estúdio precisa do conteúdo inteiro de todos os clientes
      async listAllFull() { return ok(await sb.from("posts").select("*")); },
      async createPosts(list) { return list.length ? ok(await sb.from("posts").insert(list).select()) : []; },
      async listRefs() { return ok(await sb.from("refs").select("*").order("created_at", { ascending: false })); },
      async createRef(r) { return ok(await sb.from("refs").insert(r).select().single()); },
      async updateRef(id, patch) { return ok(await sb.from("refs").update(patch).eq("id", id).select().single()); },
      async deleteRef(id) { ok(await sb.from("refs").delete().eq("id", id)); },
      async getWorkspace() { const r = ok(await sb.from("workspace").select("data").eq("id", 1).maybeSingle()); return r ? r.data : null; },
      async saveWorkspace(data) { ok(await sb.from("workspace").upsert({ id: 1, data })); },
      async createPost(data) { return ok(await sb.from("posts").insert(data).select().single()); },
      async updatePost(id, patch) { return ok(await sb.from("posts").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).select().single()); },
      async deletePost(id) { ok(await sb.from("posts").delete().eq("id", id)); },
      async postAction(id, action, link) { return ok(await sb.rpc("post_action", { p_post: id, p_action: action, p_link: link || null })); },

      // ---------- comentários ----------
      async listComments(pid) { return ok(await sb.from("comments").select("*").eq("project_id", pid).order("created_at")); },
      async addComment(c) {
        const { data: { user } } = await sb.auth.getUser();
        return ok(await sb.from("comments").insert({ ...c, author_id: user.id }).select().single());
      },
      async resolveComment(id, resolved = true) { ok(await sb.from("comments").update({ resolved }).eq("id", id)); },
      async deleteComment(id) { ok(await sb.from("comments").delete().eq("id", id)); },
      async updateComment(id, patch) { return ok(await sb.from("comments").update(patch).eq("id", id).select().single()); },

      // ---------- resultados ----------
      async listResults(pid) { return ok(await sb.from("results").select("*").eq("project_id", pid).order("month")); },
      async saveResult(r) {
        if (r.id) { const { id, ...rest } = r; return ok(await sb.from("results").update(rest).eq("id", id).select().single()); }
        return ok(await sb.from("results").insert(r).select().single());
      },
      async deleteResult(id) { ok(await sb.from("results").delete().eq("id", id)); },

      // ---------- vitórias ----------
      async listWins(pid) { return ok(await sb.from("wins").select("*").eq("project_id", pid).order("created_at", { ascending: false })); },
      async addWin(w) {
        const { data: { user } } = await sb.auth.getUser();
        return ok(await sb.from("wins").insert({ ...w, author_id: user.id }).select().single());
      },
      async deleteWin(id) { ok(await sb.from("wins").delete().eq("id", id)); },
      async updateWin(id, patch) { return ok(await sb.from("wins").update(patch).eq("id", id).select().single()); },

      // ---------- arquivos ----------
      async upload(pid, file) {
        const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
        const path = `${pid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        ok(await sb.storage.from("arquivos").upload(path, file, { contentType: file.type, upsert: false }));
        return path;
      },
      // arquivos com nome fixo (pacote do Estúdio)
      async baixa(path) {
        const { data, error } = await sb.storage.from("arquivos").download(path);
        if (!error) return data;
        const st = +(error.statusCode || error.status || (error.originalError && error.originalError.status) || 0);
        if (st === 400 || st === 404 || /not.?found/i.test(error.message || "")) return null;
        throw error;
      },
      async apaga(paths) { await sb.storage.from("arquivos").remove(paths); },
      async guarda(path, blob) { await sb.storage.from("arquivos").remove([path]); ok(await sb.storage.from("arquivos").upload(path, blob, { contentType: blob.type, upsert: false })); return path; },
      async fileUrls(paths) {
        const need = [...new Set(paths.filter((p) => p && !p.startsWith("data:") && !urlCache.has(p)))];
        if (need.length) {
          const { data, error } = await sb.storage.from("arquivos").createSignedUrls(need, 60 * 60 * 6);
          if (!error && data) data.forEach((d) => d.signedUrl && urlCache.set(d.path, d.signedUrl));
        }
        const out = {};
        paths.forEach((p) => { if (p) out[p] = p.startsWith("data:") ? p : urlCache.get(p) || ""; });
        return out;
      },
      async removeFile(path) { if (path && !path.startsWith("data:")) await sb.storage.from("arquivos").remove([path]); }
    };
    return B;
  }
  window.SupabaseBackend = { create };
})();
