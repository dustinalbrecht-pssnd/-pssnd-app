const RELEASE = '2.7.1';
const CACHE = 'eupdate-public-' + RELEASE;
const ROOT = new URL('./', self.location);
const ROUTES = ['', 'Waffencheck/', 'Comeback/', 'Streamer/', 'Profil/', 'Meta/', 'Aktuell/',
  'Aktuell/Archiv/', 'Einstellungen/', 'Loadout/', 'Bauen/', 'News/'];
const CORE = [
  'manifest.webmanifest', 'favicon-96.png', 'favicon.ico', 'assets/bubble.css', 'assets/eupdate-2.css',
  'assets/eupdate.css', 'assets/oberflaeche.css',
  'assets/sammelkarten.css', 'assets/waffenbuehne.css', 'assets/streamer-profile.css',
  'assets/bilder/eupdate-profil.webp', 'assets/bilder/eupdate-2/character.webp',
  'assets/bilder/waffen/jak-12.webp', 'assets/bilder/waffen/zlr-talonhawk.webp',
  'assets/bilder/waffen-studio/mw4-jak-12.webp?v=2.7.1',
  'assets/bilder/waffen-studio/mw4-zlr-talonhawk.webp?v=2.7.1',
  'assets/bilder/eupdate-2/kachel-icons.webp', 'assets/bilder/eupdate-2/headset.webp',
  'assets/bilder/eupdate-2/info-icons.webp', 'assets/bilder/eupdate-2/aufsatz-icons.webp',
  ...['start', 'meta', 'waffencheck', 'comeback', 'streamer', 'infos'].map(name =>
    'assets/bilder/eupdate-2/navigation/' + name + '.webp'),
  'assets/schriften/geist-latein.woff2',
  'assets/schriften/barlow-condensed-800-italic.woff2',
  ...[
    'app', 'eupdate-2', 'eupdate-2-daten', 'bubble-elements', 'meta-build', 'meta-card', 'profil-bilder', 'admin-baukasten-kontext',
    'app-sprache', 'navigation', 'katalog', 'katalog-abgleich', 'katalog-import',
    'bauen', 'aufsaetze', 'ausruestung', 'bildexport', 'loadout', 'ranking', 'creator',
    'streamer-kanaele', 'loadout-gestaltung', 'sammelkarten', 'private-loadouts', 'apex-regeln',
    'waffenprofil', 'waffencheck', 'waffenlevel', 'waffenbilder', 'waffenskin-dialog', 'waffen-premium', 'waffen-studio',
    'waffenskin-katalog', 'waffenskin-renderer', 'mw4-ausruestung', 'mw4-inhalte', 'news',
    'schnellcheck', 'streamer-studio', 'app-einstellungen', 'app-uebersetzungen',
    'werbeslideshow', 'community-verification', 'zugriffe', 'season', 'seo',
  ].map(name => 'assets/' + name + '.js'),
];
const allowedRoute = path => ROUTES.includes(path) || ROUTES.includes(path + '/');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...ROUTES, ...CORE].map(path => new Request(new URL(path, ROOT), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== CACHE && key.startsWith('eupdate-public-')) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'eupdate:version') event.source?.postMessage({ type: 'eupdate:version', version: RELEASE });
});

self.addEventListener('notificationclick', event => {
  if (event.notification.tag !== 'eupdate-updates') return;
  event.notification.close();
  event.waitUntil((async () => {
    const target = new URL('Aktuell/', ROOT).href;
    const opened = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const updates = opened.find(client => client.url === target);
    if (updates) await updates.focus();
    else await self.clients.openWindow(target);
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname) || url.searchParams.has('adminBaukasten') ||
      url.searchParams.has('streamerBaukasten')) return;
  const path = url.pathname.slice(ROOT.pathname.length).replace(/index\.html$/, '');
  if (/^assets\/admin-(?:update|seo|einstellungen)\.(?:js|css)$/.test(path)) return;
  if (allowedRoute(path)) {
    const key = new URL(path && !path.endsWith('/') ? path + '/' : path, ROOT).href;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok && response.type === 'basic') await cache.put(key, response.clone());
        return response;
      } catch {
        return await cache.match(key) || Response.error();
      }
    })());
  } else if (path.startsWith('assets/') || ['manifest.webmanifest', 'favicon-96.png', 'favicon.ico'].includes(path)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const local = await cache.match(request);
      if (local) return local;
      try {
        const response = await fetch(request);
        if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
        return response;
      } catch {
        return await cache.match(new URL(url.pathname, url.origin).href) || Response.error();
      }
    })());
  }
});
