// Smart Road Lab - service worker
// Network-first: always loads the newest files when online, falls back to the cache offline.
// Bump CACHE_VERSION whenever you deploy changes.
const CACHE_VERSION = 'srl-v3';
const APP_SHELL = [
  "./",
  "apple-touch-icon.png",
  "assets/img-1982eb4a.jpg",
  "assets/img-a300daae.jpg",
  "css/app.css",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "index.html",
  "js/01-core.js",
  "js/02-sieve.js",
  "js/03-la-abrasion.js",
  "js/04-proctor.js",
  "js/05-cbr.js",
  "js/06-atterberg.js",
  "js/07-classification.js",
  "js/08-resilient-modulus.js",
  "js/09-pavement-design.js",
  "js/10-dashboard.js",
  "js/11-exports.js",
  "js/12-marshall.js",
  "js/13-sample-db.js",
  "js/tailwind-config.js",
  "manifest.json",
  "vendor/chart.umd.min.js",
  "vendor/fontawesome/all.min.css",
  "vendor/fontawesome/webfonts/f-023a4a92.woff2",
  "vendor/fontawesome/webfonts/f-6c4eee56.woff2",
  "vendor/fontawesome/webfonts/f-b6356c95.woff2",
  "vendor/fontawesome/webfonts/f-c9e50cca.woff2",
  "vendor/fonts/f-1ad231aa.woff2",
  "vendor/fonts/f-251d36f2.woff2",
  "vendor/fonts/f-260c81a4.woff2",
  "vendor/fonts/f-318d4ba5.woff2",
  "vendor/fonts/f-3576e677.woff2",
  "vendor/fonts/f-3ae0dad2.woff2",
  "vendor/fonts/f-8c7f6aea.woff2",
  "vendor/fonts/f-9df17551.woff2",
  "vendor/fonts/f-b1b5690e.woff2",
  "vendor/fonts/f-b636a65d.woff2",
  "vendor/fonts/f-bd4781a3.woff2",
  "vendor/fonts/f-de93fdc8.woff2",
  "vendor/fonts/f-ffcfa7a2.woff2",
  "vendor/fonts/fonts.css",
  "vendor/html2canvas.min.js",
  "vendor/jspdf.umd.min.js",
  "vendor/tailwind-play-cdn.js",
  "vendor/xlsx.full.min.js"
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => Promise.all(APP_SHELL.map(url => cache.add(url).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  event.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then(c => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match('index.html')))
  );
});
