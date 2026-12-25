// Offline režim: soubory bere ze sítě a při výpadku z uložené kopie.
// Kopie se obnovuje při každém načtení, číslo verze proto není potřeba.

const CACHE = 'prijimacky-trenink';
const FILES = [
  './',
  'index.html',
  'style.css',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'js/app.js',
  'js/progress.js',
  'js/state.js',
  'js/training.js',
  'js/tasks/arithmetic.js',
  'js/tasks/column-chart.js',
  'js/tasks/digit-counting.js',
  'js/tasks/figure-sequence.js',
  'js/tasks/fraction-of-number.js',
  'js/tasks/grid-area.js',
  'js/tasks/helpers.js',
  'js/tasks/index.js',
  'js/tasks/order-of-operations.js',
  'js/tasks/shared-work.js',
  'js/tasks/time-word-problem.js',
];

self.addEventListener('install', event => {
  event.waitUntil(saveAllFiles().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const { method, url } = event.request;
  if (method === 'GET' && new URL(url).origin === self.location.origin) event.respondWith(load(event));
});

// GitHub Pages dovoluje prohlížeči držet soubor 10 minut, bez no-cache by se uložila stará verze.
async function saveAllFiles() {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map(file => new Request(file, { cache: 'no-cache' })));
}

async function load(event) {
  const { url } = event.request;
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) return await cache.match(url) ?? response;
    event.waitUntil(cache.put(url, response.clone()));
    return response;
  } catch (error) {
    const saved = await cache.match(url);
    if (saved) return saved;
    throw error;
  }
}
