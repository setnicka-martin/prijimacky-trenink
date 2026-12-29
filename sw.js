// Offline režim: při každém spuštění stáhne celou aplikaci do uložené kopie a spustí ji z ní.
// Když se nestáhne vše včas, zůstane celá předchozí kopie. Číslo verze proto není potřeba.

const CACHE = 'prijimacky-trenink';
const DOWNLOAD_LIMIT = 3000;
const FILES = [
  './',
  'index.html',
  'style.css',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'js/app.js',
  'js/lesson.js',
  'js/modules.js',
  'js/progress.js',
  'js/schedule.js',
  'js/state.js',
  'js/wardrobe.js',
  'js/tasks/arithmetic.js',
  'js/tasks/clock.js',
  'js/tasks/coin-sums.js',
  'js/tasks/column-chart.js',
  'js/tasks/construction.js',
  'js/tasks/cube-solids.js',
  'js/tasks/digit-counting.js',
  'js/tasks/direct-proportion.js',
  'js/tasks/figure-sequence.js',
  'js/tasks/fraction-of-number.js',
  'js/tasks/grid-area.js',
  'js/tasks/helpers.js',
  'js/tasks/index.js',
  'js/tasks/order-of-operations.js',
  'js/tasks/perimeter.js',
  'js/tasks/shared-work-guide.js',
  'js/tasks/shared-work.js',
  'js/tasks/smallest-number.js',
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
  if (method === 'GET' && new URL(url).origin === self.location.origin) event.respondWith(load(event.request));
});

// GitHub Pages dovoluje prohlížeči držet soubor 10 minut, bez no-cache by se uložila stará verze.
// addAll zapíše buď všechny soubory, nebo žádný.
async function saveAllFiles(signal) {
  const cache = await caches.open(CACHE);
  const requests = FILES.map(file => new Request(file, { cache: 'no-cache', signal }));
  await cache.addAll(requests);
  // Soubor mimo seznam se neobnovuje, zůstal by z jiné verze. Když ho stránka potřebuje, stáhne se znovu.
  for (const { url } of await cache.keys()) {
    if (!requests.some(request => request.url === url)) await cache.delete(url);
  }
}

async function load({ mode, url }) {
  if (mode === 'navigate') {
    // Neúspěch nevadí, spustí se předchozí kopie.
    await saveAllFiles(AbortSignal.timeout(DOWNLOAD_LIMIT)).catch(() => {});
  }
  const cache = await caches.open(CACHE);
  // Adresa stránky může mít parametry, třeba z poslaného odkazu. Kopie je pro všechny jedna.
  const saved = await cache.match(mode === 'navigate' ? './' : url);
  if (saved) return saved;
  // Soubor, který přibyl v nové verzi a tento sw.js ho ještě nemá v seznamu.
  const response = await fetch(url, { cache: 'no-cache' });
  if (response.ok) await cache.put(url, response.clone());
  return response;
}
