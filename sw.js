'use strict';
/*
 * Service worker : pré-cache de l'application pour un usage hors ligne.
 * Stratégie « réseau d'abord, cache en secours » sur les ressources locales,
 * afin de servir toujours la version la plus fraîche quand le réseau est là.
 * Les tuiles vectorielles (tiles.openfreemap.org) ne sont pas mises en cache
 * ici : le cache HTTP du navigateur s'en charge, et le cache applicatif
 * reste ainsi léger.
 */
const VERSION = 'v1.2.1';
const CACHE = 'france-departements-' + VERSION;
const ASSETS = [
  './',
  'index.html',
  'confidentialite.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/page.css',
  'js/app.js',
  'js/departements-info.js',
  'js/geographie-data.js',
  'data/departements.geojson',
  'data/fleuves.geojson',
  'vendor/leaflet/leaflet.js',
  'vendor/leaflet/leaflet.css',
  'vendor/maplibre/maplibre-gl.js',
  'vendor/maplibre/maplibre-gl.css',
  'vendor/maplibre/leaflet-maplibre-gl.js',
  'vendor/leaflet/images/layers.png',
  'vendor/leaflet/images/layers-2x.png',
  'vendor/leaflet/images/marker-icon.png',
  'vendor/leaflet/images/marker-icon-2x.png',
  'vendor/leaflet/images/marker-shadow.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png'
];

self.addEventListener('install', (e) => {
  /* `cache: 'reload'` contourne le cache HTTP du navigateur. Sans lui, addAll()
   * remplit le cache neuf avec les réponses périmées encore détenues par le
   * navigateur : le nouveau service worker fige alors la version précédente. */
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  /* Réseau d'abord, cache en secours — et « secours » veut dire les deux
   * façons dont le réseau manque :
   *
   *   il ne répond pas      → fetch() rejette
   *   il répond mal         → fetch() résout, avec un statut d'erreur
   *
   * Ne rattraper que le premier cas laissait passer le second : la réponse en
   * erreur était renvoyée telle quelle à la page, qui se retrouvait sans son
   * JavaScript. Cela arrive derrière un portail captif d'hôtel, un proxy
   * d'entreprise, un réseau qui filtre — c'est-à-dire précisément là où une
   * application hors ligne doit tenir.
   *
   * `cache: 'no-cache'` force la revalidation HTTP (304 si rien n'a changé) :
   * les mises à jour arrivent dès qu'elles existent.
   */
  e.respondWith((async () => {
    try {
      const resp = await fetch(e.request.url, { cache: 'no-cache' });
      if (resp.ok) {
        const copy = resp.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return resp;
      }
      return (await caches.match(e.request, { ignoreSearch: true })) || resp;
    } catch (erreur) {
      const enCache = await caches.match(e.request, { ignoreSearch: true });
      if (enCache) return enCache;
      throw erreur;
    }
  })());
});
