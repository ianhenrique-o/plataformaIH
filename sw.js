/* Service worker: abre na hora com o que está guardado no aparelho e atualiza por trás.
   Os arquivos levam ?v= no nome, então uma versão nova sempre entra na abertura seguinte. */
const CACHE = "portal-v7";
const SHELL = ["./", "index.html", "styles.css?v=17", "config.js?v=17", "js/vendor/supabase.js?v=2.45.4"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && !k.startsWith("estudio-")).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
const isFont = (u) => u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin && !isFont(url)) return; // Supabase e APIs sempre pela rede
  if (url.origin === location.origin && url.pathname.startsWith(new URL("estudio/", self.registration.scope).pathname)) return; // a área de Criação cuida dos próprios arquivos
  const isPage = req.mode === "navigate";
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const key = isPage ? "./" : req;
    const hit = await c.match(key, { ignoreSearch: false });
    const net = fetch(req).then((res) => { if (res && (res.ok || res.type === "opaque")) c.put(key, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || (await c.match("./")) || new Response("", { status: 504 });
  }));
});
