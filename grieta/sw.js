// Service worker: guarda el juego y la librería 3D para jugar sin internet.
const V = 'grieta-v10';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/main.js', 'js/game.js', 'js/audio.js', 'js/stage.js', 'js/stage3d.js', 'js/worlds2.js', 'data/tracks.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// red primero para los archivos del juego (así llegan las actualizaciones), caché si no hay internet;
// caché primero para la librería 3D y las fuentes, que nunca cambian de versión
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), fixed = /cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(u.host);
  if (fixed) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })));
  } else if (u.origin === location.origin) {
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); if (res.ok) caches.open(V).then(c => c.put(r, cp)); return res; }).catch(() => caches.match(r, { ignoreSearch: true })));
  }
});
