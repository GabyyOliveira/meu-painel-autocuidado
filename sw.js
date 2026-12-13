// Service worker: guarda os arquivos do app para abrir sem internet.
// Ao publicar uma versão nova, aumente o número em CACHE.
const CACHE = 'autocuidado-v0.5.1';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/tokens.css', 'css/app.css',
  'js/app.js', 'js/store.js', 'js/cloud.js', 'js/components.js', 'js/vendor/firebase.js', 'js/screens/login.js',
  'js/screens/calendar.js', 'js/screens/shopping.js', 'js/screens/body.js', 'js/screens/diet.js', 'js/screens/myroutine.js',
  'js/diet-import.js', 'js/routine-builder.js', 'js/vendor/xlsx.js', 'modelo-plano-alimentar.xlsx', 'js/date.js', 'js/ui.js', 'js/data/defaults.js',
  'js/screens/home.js', 'js/screens/routine.js', 'js/screens/habit-sheet.js',
  'js/screens/others.js', 'js/screens/settings.js',
  'fonts/inter-300.woff2', 'fonts/inter-400.woff2', 'fonts/inter-500.woff2', 'fonts/inter-600.woff2', 'fonts/inter-700.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Rede primeiro (pega atualizações); sem internet, usa a cópia guardada
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Só cuida dos arquivos do próprio app; login e banco vão direto para o Google
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
