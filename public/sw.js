// İRAP Paneli service worker.
// Sayfalar: önce ağ, ağ yoksa son kopya, o da yoksa çevrimdışı sayfası.
// Statik dosyalar önbellekten. Firebase istekleri hiç ele alınmaz (veri her zaman canlı).
const SURUM = 'irap-v3';
const CEVRIMDISI = '/cevrimdisi';
const ONCE = [CEVRIMDISI, '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(ONCE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== SURUM).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { if (res.ok) { const k = res.clone(); caches.open(SURUM).then(c => c.put(req, k)); } return res; })
      .catch(async () => (await caches.match(req)) || (await caches.match(CEVRIMDISI))));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) { const k = res.clone(); caches.open(SURUM).then(c => c.put(req, k)); } return res; })));
  }
});
