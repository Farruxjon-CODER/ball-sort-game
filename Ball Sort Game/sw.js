/* Offline rejim: fayllarni keshga saqlab, internetsiz ochadi */
const CACHE = 'game-hub-v6';
const CORE = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './js/core.js',
  './js/music.js',
  './js/pages.js',
  './js/games/ballsort.js',
  './js/games/racing.js',
  './js/games/engine.js',
  './js/games/sudoku.js',
  './js/games/checkers.js',
  './js/games/words.js',
  './js/games/flappy.js',
  './js/games/breakout.js',
  './js/games/math.js',
  './js/games/g2048.js',
  './js/games/tictactoe.js',
  './js/games/memory.js',
  './js/games/snake.js',
  './js/games/minesweeper.js',
  './MP3/win.mp3'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Kod fayllari: avval tarmoq (yangilanishlar uchun), bo‘lmasa kesh.
   Ovoz fayli: avval kesh. */
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (/\.mp3$/.test(new URL(req.url).pathname)) {
    event.respondWith(caches.match(req.url).then(hit => hit || fetch(req)));
    return;
  }

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then(hit => hit || caches.match('./index.html')))
  );
});
