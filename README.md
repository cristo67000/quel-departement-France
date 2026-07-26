# Départements de France — Carte interactive

PWA (application web progressive) 100 % statique — sans build, sans Node — présentant les
96 départements de France métropolitaine sur une carte Leaflet, avec fond vectoriel
OpenFreeMap rendu par MapLibre GL (styles Liberty et Positron) :

- **Départements** : limites précises (IGN/Etalab), nom, numéro, région (couleur par région),
  chef-lieu, population municipale (INSEE, populations de référence 2023, en vigueur au
  1ᵉʳ janvier 2026) ;
- **Géographie physique** : 27 fleuves et rivières (Natural Earth), massifs et sommets avec
  altitude, mers et océans, 19 côtes nommées, îles ;
- **Géolocalisation optionnelle** : « Dans quel département suis-je ? » — calcul
  point-dans-polygone **entièrement local**, aucune donnée n'est transmise ;
- **Recherche** par nom ou numéro de département, ou par commune (~34 700 communes,
  nom, code postal, population — chargées à la demande à la première recherche) ;
- **Hors ligne** : service worker (seuls les fonds de carte nécessitent le réseau —
  les limites des départements restent affichées sans connexion) ;
- **Freemium préparé** : indicateur `APP.premium` dans `js/app.js` et rangée « version
  enrichie » dans le panneau (cantons, arrondissements… à venir).

## Lancer en local

```powershell
python -m http.server 8123 --directory france-departements
# puis ouvrir http://localhost:8123
```

Mode debug géolocalisation : ajouter `?pos=48.58,7.75` à l'URL (simule une position,
ici Strasbourg) puis cliquer le bouton de localisation.

## Sécurité et confidentialité

- **CSP stricte** (meta) : scripts et styles locaux uniquement, `connect-src` limité à
  `tiles.openfreemap.org` (+ `worker-src blob:` requis par MapLibre GL),
  `object-src 'none'`, `frame-ancestors 'none'` ;
- Leaflet et MapLibre GL sont **embarqués localement** (`vendor/`) : aucun CDN,
  aucun script tiers ;
- OpenFreeMap : pas de clé API, pas de compte, pas de cookie ;
- aucune collecte de données, aucun traceur, aucune publicité ;
- géolocalisation opt-in, traitée sur l'appareil (voir `confidentialite.html`) ;
- `referrer no-referrer`, pas de formulaire, pas de cookie.

## Structure

```
index.html               application (une seule page)
confidentialite.html     politique de confidentialité (exigée par Google Play)
manifest.webmanifest     manifeste PWA (icônes any + maskable)
sw.js                    service worker (réseau d'abord, cache en secours)
css/  js/  icons/        code et icônes
data/departements.geojson  contours simplifiés (france-geojson, ~556 Ko)
data/fleuves.geojson       27 cours d'eau filtrés de Natural Earth (~74 Ko)
vendor/leaflet/          Leaflet 1.9.4 embarqué
vendor/maplibre/         MapLibre GL JS 5.24 + pont leaflet-maplibre-gl
```

## Publication sur le Play Store (TWA)

> **Guide détaillé pas à pas avec textes de fiche prêts à coller :
> [docs/play-store.md](docs/play-store.md)** — la bannière 1024×500 est dans
> `docs/feature-graphic-1024x500.png`.

1. **Déployer la PWA en HTTPS** (obligatoire) : GitHub Pages, Netlify, Cloudflare Pages…
2. **Données à jour** : populations du millésime INSEE « Populations de référence 2023 »
   (dernier disponible, décret n° 2025-1362 du 26/12/2025) ; prochain millésime attendu
   fin décembre 2026. Adresse de contact déjà renseignée dans `confidentialite.html`.
3. **Générer le paquet Android** avec [PWABuilder](https://www.pwabuilder.com) (service en
   ligne, aucun outil local requis) : entrer l'URL du site → package Android (TWA) → activer
   *Location delegation* pour que la géolocalisation utilise la permission Android native.
4. **Digital Asset Links** : publier le fichier `assetlinks.json` généré par PWABuilder sous
   `https://votre-domaine/.well-known/assetlinks.json` (sinon la barre d'adresse Chrome
   restera visible dans l'app).
5. **Play Console** :
   - fiche : titre, description, captures d'écran, icône 512 ;
   - **URL de la politique de confidentialité** : lien vers `confidentialite.html` en ligne ;
   - **Sécurité des données** : déclarer « Localisation approximative/précise — collectée ?
     Non » si vous gardez le traitement 100 % local (la position n'est ni collectée ni
     partagée : elle ne quitte pas l'appareil) ;
   - questionnaire de classification du contenu (application tous publics) ;
   - cible API récente (PWABuilder suit automatiquement les exigences de Google).

### Fonds de carte : OpenFreeMap

Depuis la v1.1.0, les fonds proviennent d'[OpenFreeMap](https://openfreemap.org) (tuiles
vectorielles rendues par MapLibre GL) : **gratuit, sans limite de trafic, usage commercial
autorisé, sans clé API** — compatible Play Store, y compris pour une app commercialisée.
Contrepartie : pas de garantie de disponibilité contractuelle (service financé par dons)
ni de style « relief ». Si un SLA devient nécessaire, basculer vers Stadia Maps
(Starter ~20 $/mois, styles raster dont Stamen Terrain) : deux URL à changer dans
`js/app.js` et la CSP dans `index.html`. L'attribution OpenFreeMap © OpenMapTiles —
données © OpenStreetMap (ODbL) reste obligatoire dans tous les cas.

## Version enrichie (piste de monétisation)

- **Contenu** : cantons (`france-geojson` fournit les contours), arrondissements, EPCI,
  densité, superficie, quiz « place les départements », fiches détaillées.
- **Modèle** : app gratuite + achat intégré « version enrichie ». Dans une TWA, les achats
  intégrés passent par **Play Billing via la Digital Goods API** (PWABuilder propose ce
  module). Alternative plus simple : deux applications (gratuite / payante).
- Le code est prêt : `APP.premium` (js/app.js) conditionne l'affichage des contenus
  verrouillés.

## Licences des données

| Source | Licence | Obligation |
|---|---|---|
| Contours départements (IGN/Etalab via france-geojson) | Licence Ouverte 2.0 | citer la source |
| Fond OpenFreeMap (données OpenStreetMap) | ODbL | attribution « OpenFreeMap © OpenMapTiles — données © OpenStreetMap » |
| MapLibre GL JS | BSD 3 clauses | aucune |
| Natural Earth (fleuves) | Domaine public | aucune |
| INSEE populations de référence | Licence Ouverte | citer la source |
