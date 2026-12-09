/* Service worker : le jeu fonctionne hors ligne une fois chargé.
 * Stratégie « réseau d'abord, sans cache HTTP » : à chaque lancement avec du réseau,
 * on revalide les fichiers auprès du serveur, ce qui garantit les mises à jour.
 * La version est remplacée par tools/bump.js à chaque publication. */
const VERSION = '2.12.0';
const CACHE = 'grimoire-vitrail-' + VERSION;
// tout le nécessaire est mis en cache dès l'installation : le jeu s'ouvre hors ligne dès le premier lancement.
// Les fichiers versionnés (?v=…) correspondent exactement aux adresses demandées par index.html.
const VERSIONED = ['style.css', 'theme.css', 'fonts/fonts.css', 'js/i18n.js', 'js/lang/en.js', 'js/data.js', 'js/data-cards.js', 'js/data-enemies.js', 'js/data-world.js', 'js/data-events.js', 'js/engine.js', 'js/config.js', 'js/cloud.js', 'js/platform.js', 'js/meta.js', 'js/art.js', 'js/fx.js', 'js/audio.js', 'js/ui-core.js', 'js/ui-home.js', 'js/ui-combat.js', 'js/ui-shop.js', 'js/ui-deck.js', 'js/ui-end.js'];
const FONTS = ['EBGaramond.woff2', 'EBGaramond-italic.woff2', 'Grenze.woff2', 'GrenzeGotisch.woff2', 'DMSerifDisplay.woff2', 'DMSans.woff2', 'Fraunces.woff2'].map((f) => 'fonts/' + f);
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png']
  .concat(VERSIONED.map((u) => u + '?v=' + VERSION), FONTS);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const sameOrigin = new URL(e.request.url).origin === self.location.origin;
  // pour nos propres fichiers, on demande toujours au serveur s'il y a du neuf
  const req = sameOrigin ? new Request(e.request, { cache: 'no-cache' }) : e.request;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: false }).then((r) => r || caches.match('index.html')))
  );
});
