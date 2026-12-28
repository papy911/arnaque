const CACHE_NAME = 'vigie-cache-v7';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './pcm-capture-worklet.js',
  './audio/wo/lang_fr.mp3',
  './audio/wo/lang_wo.mp3',
  './audio/wo/home_welcome.mp3',
  './audio/wo/btn_speak.mp3',
  './audio/wo/btn_message.mp3',
  './audio/wo/btn_photo.mp3',
  './audio/wo/btn_help.mp3',
  './audio/wo/btn_more.mp3',
  './audio/wo/verdict_safe.mp3',
  './audio/wo/verdict_caution.mp3',
  './audio/wo/verdict_danger_code_secret.mp3',
  './audio/wo/verdict_danger_faux_depot.mp3',
  './audio/wo/verdict_danger_code_etoile.mp3',
  './audio/wo/verdict_danger_lien_piege.mp3',
  './audio/wo/verdict_danger_faux_emploi.mp3',
  './audio/wo/verdict_danger_faux_proche.mp3',
  './audio/wo/verdict_danger_autre.mp3',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/')) return;
  if (event.request.method !== 'GET') return;

  // Network-first pour HTML et manifest afin de toujours servir la dernière version en ligne
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});
