// Service worker de l'appli « Mes jeux ».
// Rôle : permettre l'installation et garder une copie du menu pour l'afficher même sans réseau.
// Stratégie « réseau d'abord » : en ligne, tout vient toujours de GitHub (donc toujours à jour) ;
// la copie ne sert que si le réseau ne répond pas.
// Les jeux eux-mêmes ne passent jamais par ici : ils sont chargés directement depuis leur dépôt.

const CACHE = 'mes-jeux-appli-v2';
const COQUILLE = [
  './',
  'manifest.webmanifest',
  'icones/icone-192.png',
  'icones/icone-512.png',
  'icones/apple-touch-icon.png'
];

const PORTEE = new URL(self.registration.scope).pathname;      // /Hub/app/
const ACCUEIL = new URL('../', self.registration.scope).pathname; // /Hub/

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k.startsWith('mes-jeux-appli-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function aGarder(url) {
  if (url.origin !== self.location.origin) return false;
  const p = url.pathname;
  return p.startsWith(PORTEE) || p === ACCUEIL || p === ACCUEIL + 'index.html' || p.startsWith(ACCUEIL + 'vignettes/')
    || p.startsWith(ACCUEIL + 'esquisses/');
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!aGarder(url)) return; // tout le reste (jeux, versions, Firebase…) va directement au réseau

  e.respondWith(
    fetch(req)
      .then((rep) => {
        if (rep && rep.ok && rep.type === 'basic') {
          const copie = rep.clone();
          caches.open(CACHE).then((c) => c.put(req, copie));
        }
        return rep;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then((r) => {
          if (r) return r;
          if (req.mode === 'navigate') return caches.match('./');
          return Response.error();
        })
      )
  );
});
