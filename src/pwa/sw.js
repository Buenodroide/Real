// Service worker do Real: permite instalar o app no aparelho.
// Ao mudar o que fica guardado, troque a versão do cache (real-telas-v3, v3...).
// Rede primeiro (sempre a versão mais nova); a cópia guardada só abre o app quando não há internet.
// Nunca guarda nada do Supabase (dados da família): só as telas, o código, as fontes e os ícones.
const CACHE = 'real-telas-v3';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', 'app.js', 'instalar-cedo.js', 'manifest.webmanifest'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // Supabase e outros: direto na rede
  if (url.pathname.startsWith(new URL('mom/', self.registration.scope).pathname)) return; // página do link do MOM: nunca guardada
  e.respondWith(fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req.mode === 'navigate' ? './' : req, copia)); }
    return res;
  }).catch(() => caches.match(req.mode === 'navigate' ? './' : req).then((r) => r || Response.error())));
});
