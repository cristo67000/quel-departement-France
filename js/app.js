'use strict';
/*
 * Départements de France — carte interactive.
 * Aucune donnée personnelle ne quitte l'appareil : la géolocalisation est
 * traitée localement (point-dans-polygone sur les contours embarqués).
 */
(function () {
  const APP = { version: '1.2.0', premium: false };

  /* ---------- Carte ---------- */
  const map = L.map('map', {
    center: [46.6, 2.6],
    zoom: 6,
    minZoom: 5,
    maxZoom: 17,
    maxBounds: [[39.5, -9.0], [53.0, 12.5]],
    maxBoundsViscosity: 0.7,
    zoomControl: false
  });
  L.control.zoom({ position: 'topright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(map);
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') window.__map = map;
  L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);

  /* Fonds vectoriels OpenFreeMap (gratuits, usage commercial autorisé),
   * rendus par MapLibre GL sous les couches Leaflet. */
  const OFM_ATTRIB = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> — données © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  const fondPlan = L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/liberty', attribution: OFM_ATTRIB });
  const fondEpure = L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/positron', attribution: OFM_ATTRIB });
  fondPlan.addTo(map);

  function updateZoomClass() {
    const el = map.getContainer();
    el.classList.toggle('zoom-far', map.getZoom() < 7);
    el.classList.toggle('zoom-near', map.getZoom() >= 9);
  }
  map.on('zoomend', updateZoomClass);
  updateZoomClass();

  /* ---------- Étiquettes géographiques ---------- */
  function labelMarker(item, cls, html) {
    return L.marker(item.ll, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: 'geo-wrap', html: '<span class="geo-lbl ' + cls + '">' + html + '</span>', iconSize: null })
    });
  }
  const fmtAlt = (m) => m.toLocaleString('fr-FR') + ' m';
  const mersGroup = L.layerGroup(
    GEO_LABELS.mers.map((i) => labelMarker(i, 'lbl-mer', i.n))
      .concat(GEO_LABELS.cotes.map((i) => labelMarker(i, 'lbl-cote', i.n)))
  );
  const ilesGroup = L.layerGroup(GEO_LABELS.iles.map((i) => labelMarker(i, 'lbl-ile', i.n)));
  const montagnesGroup = L.layerGroup(
    GEO_LABELS.massifs.map((i) => labelMarker(i, 'lbl-massif', i.n))
      .concat(GEO_LABELS.sommets.map((i) => labelMarker(i, 'lbl-sommet', '▲ ' + i.n + ' <em>' + fmtAlt(i.alt) + '</em>')))
  );
  const fleuveLabels = GEO_LABELS.fleuves.map((i) => labelMarker(i, 'lbl-fleuve', i.n));

  /* ---------- Couches de données ---------- */
  const deptLayer = L.geoJSON(null, {
    style: styleDept,
    onEachFeature: onEachDept
  });
  const fleuvesLayer = L.layerGroup();
  let deptFeatures = [];            // pour le point-dans-polygone
  const layersByCode = {};          // code -> couche Leaflet

  function styleDept(f) {
    const info = DEPARTEMENTS_INFO[f.properties.code];
    return {
      color: '#41586e',
      weight: 1,
      fillColor: info ? REGION_COLORS[info[1]] : '#9aa5b1',
      fillOpacity: 0.35
    };
  }
  function onEachDept(feature, layer) {
    const code = feature.properties.code;
    layersByCode[code] = layer;
    layer.bindTooltip(feature.properties.nom + ' (' + code + ')', { sticky: true, direction: 'top' });
    layer.on({
      mouseover: () => { if (layer !== selectedLayer) layer.setStyle({ weight: 2.5, color: '#1e3a5f', fillOpacity: 0.5 }); },
      mouseout: () => { if (layer !== selectedLayer) deptLayer.resetStyle(layer); },
      click: () => selectDept(code, { zoom: false })
    });
  }

  let selectedLayer = null;
  let communeMarker = null;
  function selectDept(code, opts) {
    const layer = layersByCode[code];
    const info = DEPARTEMENTS_INFO[code];
    if (!layer || !info) return;
    if (communeMarker) { map.removeLayer(communeMarker); communeMarker = null; }
    if (selectedLayer) deptLayer.resetStyle(selectedLayer);
    selectedLayer = layer;
    layer.setStyle({ weight: 3, color: '#c0392b', fillOpacity: 0.5 });
    layer.bringToFront();
    if (opts && opts.zoom) map.fitBounds(layer.getBounds(), { padding: [40, 40] });
    showPanel(code, info, opts && opts.locate);
  }

  /* ---------- Panneau d'information ---------- */
  const panel = document.getElementById('panel');
  function showPanel(code, info, located) {
    const [nom, region, chefLieu, pop] = info;
    document.getElementById('p-nom').textContent = nom;
    document.getElementById('p-code').textContent = code;
    document.getElementById('p-region').textContent = region;
    document.getElementById('p-chip').style.background = REGION_COLORS[region] || '#ccc';
    document.getElementById('p-cheflieu').textContent = chefLieu;
    document.getElementById('p-pop').textContent = pop.toLocaleString('fr-FR') + ' habitants';
    document.getElementById('p-locate-note').hidden = !located;
    panel.hidden = false;
    document.getElementById('p-zoom').onclick = () => selectDept(code, { zoom: true });
  }
  document.getElementById('p-close').addEventListener('click', () => {
    panel.hidden = true;
    if (selectedLayer) { deptLayer.resetStyle(selectedLayer); selectedLayer = null; }
    if (communeMarker) { map.removeLayer(communeMarker); communeMarker = null; }
  });

  /* ---------- Sélection d'une commune ---------- */
  function selectCommune(row) {
    const [nom, dep, lat, lng, cp, pop] = row;
    selectDept(dep, { zoom: false });
    map.setView([lat, lng], Math.max(map.getZoom(), 12));
    const deptNom = DEPARTEMENTS_INFO[dep] ? DEPARTEMENTS_INFO[dep][0] : dep;
    const popup = '<strong>' + nom + '</strong><br>' +
      (cp ? cp + ' · ' : '') + deptNom +
      (pop ? '<br>' + pop.toLocaleString('fr-FR') + ' habitants' : '');
    communeMarker = L.marker([lat, lng]).addTo(map).bindPopup(popup).openPopup();
  }

  /* ---------- Recherche (départements + communes) ---------- */
  const search = document.getElementById('search');
  const resultsEl = document.getElementById('search-results');
  const codes = Object.keys(DEPARTEMENTS_INFO).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  /* Communes : jeu de données (~34 700 entrées, [nom, dépt, lat, lng, cp, pop])
   * chargé à la demande seulement (pas au démarrage) pour ne pas alourdir le
   * premier chargement de la carte ; mis en cache par le service worker ensuite. */
  let communesData = null;
  let communesNorm = null;
  let communesPromise = null;
  function loadCommunes() {
    if (!communesPromise) {
      communesPromise = fetch('data/communes.json')
        .then((r) => { if (!r.ok) throw new Error('communes ' + r.status); return r.json(); })
        .then((rows) => {
          communesData = rows;
          communesNorm = rows.map((r) => norm(r[0]));
          return rows;
        })
        .catch((err) => { console.error(err); communesPromise = null; return []; });
    }
    return communesPromise;
  }

  function buildSuggestions(qRaw) {
    const q = qRaw.trim();
    if (!q) return [];
    const qLower = q.toLowerCase();
    const qNorm = norm(q);
    const results = [];

    for (const code of codes) {
      const nom = DEPARTEMENTS_INFO[code][0];
      const nomNorm = norm(nom);
      let score;
      if (code.toLowerCase() === qLower || nomNorm === qNorm) score = 0;
      else if (code.toLowerCase().startsWith(qLower) || nomNorm.startsWith(qNorm)) score = 1;
      else if (nomNorm.includes(qNorm)) score = 3;
      else continue;
      results.push({ type: 'dept', code, nom, score });
    }

    if (communesData && qNorm.length >= 2) {
      for (let i = 0; i < communesData.length; i++) {
        const row = communesData[i];
        const nomNorm = communesNorm[i];
        let score;
        if (nomNorm === qNorm) score = 0;
        else if (nomNorm.startsWith(qNorm)) score = 1;
        else if (row[4] && row[4].startsWith(q)) score = 1.5;
        else if (nomNorm.includes(qNorm)) score = 3;
        else continue;
        results.push({ type: 'commune', row, score, pop: row[5] || 0 });
      }
    }

    results.sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      if (a.type !== b.type) return a.type === 'dept' ? -1 : 1;
      return (b.pop || 0) - (a.pop || 0);
    });
    return results.slice(0, 8);
  }

  let currentSuggestions = [];
  let activeIndex = -1;

  function renderSuggestions(list) {
    currentSuggestions = list;
    activeIndex = -1;
    resultsEl.innerHTML = '';
    if (!list.length) { closeSuggestions(); return; }
    list.forEach((item, i) => {
      const li = document.createElement('li');
      li.id = 'sr-' + i;
      li.setAttribute('role', 'option');
      li.className = 'sr-item';
      if (item.type === 'dept') {
        li.innerHTML = '<span>' + item.nom + '</span><span class="sr-type">Département ' + item.code + '</span>';
      } else {
        const [nom, dep, , , cp] = item.row;
        const deptNom = DEPARTEMENTS_INFO[dep] ? DEPARTEMENTS_INFO[dep][0] : dep;
        li.innerHTML = '<span>' + nom + '</span><span class="sr-type">' + (cp ? cp + ' · ' : '') + deptNom + '</span>';
      }
      li.addEventListener('mousedown', (e) => { e.preventDefault(); chooseSuggestion(item); });
      resultsEl.appendChild(li);
    });
    resultsEl.hidden = false;
    search.setAttribute('aria-expanded', 'true');
  }

  function closeSuggestions() {
    resultsEl.hidden = true;
    resultsEl.innerHTML = '';
    currentSuggestions = [];
    activeIndex = -1;
    search.setAttribute('aria-expanded', 'false');
  }

  function moveActive(delta) {
    if (!currentSuggestions.length) return;
    activeIndex = (activeIndex + delta + currentSuggestions.length) % currentSuggestions.length;
    Array.prototype.forEach.call(resultsEl.children, (li, i) => li.classList.toggle('active', i === activeIndex));
    resultsEl.children[activeIndex].scrollIntoView({ block: 'nearest' });
  }

  function chooseSuggestion(item) {
    if (item.type === 'dept') {
      selectDept(item.code, { zoom: true });
    } else {
      selectCommune(item.row);
      search.value = item.row[0];
    }
    closeSuggestions();
    search.blur();
  }

  function updateSuggestions() {
    renderSuggestions(buildSuggestions(search.value));
  }

  search.addEventListener('focus', () => {
    loadCommunes().then(() => { if (document.activeElement === search) updateSuggestions(); });
    if (search.value.trim()) updateSuggestions();
  });
  search.addEventListener('input', () => {
    updateSuggestions();
    loadCommunes().then(updateSuggestions);
  });
  search.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveActive(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveActive(-1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const item = activeIndex >= 0 ? currentSuggestions[activeIndex] : currentSuggestions[0];
      if (item) chooseSuggestion(item);
      else if (search.value.trim()) toast('Aucun résultat pour « ' + search.value + ' »');
    } else if (e.key === 'Escape') {
      closeSuggestions();
      search.blur();
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#search-wrap')) closeSuggestions();
  });

  /* ---------- Toast ---------- */
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  function toast(msg, sticky) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    /* Les messages persistants doivent pouvoir être écartés à la main. */
    toastEl.classList.toggle('toast-sticky', !!sticky);
    clearTimeout(toastTimer);
    if (!sticky) toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4000);
  }
  toastEl.addEventListener('click', () => { toastEl.hidden = true; });

  /* ---------- Géolocalisation (optionnelle, traitement 100 % local) ---------- */
  function pointInRing(pt, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function findDept(lat, lng) {
    const pt = [lng, lat];
    for (const f of deptFeatures) {
      const g = f.geometry;
      const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      for (const poly of polys) {
        if (pointInRing(pt, poly[0]) && poly.slice(1).every((h) => !pointInRing(pt, h))) return f;
      }
    }
    return null;
  }

  let posMarker = null;
  function onPosition(lat, lng, accuracy) {
    if (posMarker) map.removeLayer(posMarker);
    posMarker = L.layerGroup([
      L.circle([lat, lng], { radius: Math.min(accuracy || 50, 5000), color: '#1d6fb8', weight: 1, fillOpacity: 0.12 }),
      L.circleMarker([lat, lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#1d6fb8', fillOpacity: 1 })
    ]).addTo(map);
    const f = findDept(lat, lng);
    if (f) {
      toastEl.hidden = true;
      map.setView([lat, lng], Math.max(map.getZoom(), 9));
      selectDept(f.properties.code, { locate: true });
    } else {
      map.setView([lat, lng], Math.max(map.getZoom(), 8));
      toast('Position située hors de France métropolitaine.');
    }
  }
  /* Quand la permission est déjà refusée, le navigateur n'affiche AUCUNE invite et
   * rappelle aussitôt le callback d'erreur : sans message explicite, l'appui sur le
   * bouton semble sans effet. D'où le pré-contrôle et le message actionnable. */
  const GEO_BLOQUE = 'Localisation bloquée pour ce site. Pour l’autoriser : appuyez sur l’icône à gauche de l’adresse (cadenas ou ⓘ) → Autorisations → Position → Autoriser, puis rechargez la page.';
  const GEO_ERRORS = {
    1: GEO_BLOQUE,
    2: 'Position indisponible. Vérifiez que la localisation est activée dans les réglages de l’appareil.',
    3: 'Délai dépassé. Réessayez, de préférence à l’extérieur ou près d’une fenêtre.'
  };
  const EN_LOCAL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  function demanderPosition() {
    toast('Recherche de votre position…', true);
    navigator.geolocation.getCurrentPosition(
      (p) => onPosition(p.coords.latitude, p.coords.longitude, p.coords.accuracy),
      (err) => toast(GEO_ERRORS[err.code] || 'Erreur de géolocalisation.', err.code === 1),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }
  function locate() {
    /* Mode debug : ?pos=lat,lng simule une position, UNIQUEMENT en développement.
     * En production ce raccourci afficherait une position fabriquée présentée comme
     * réelle, sans passer par l'API de géolocalisation ni par aucune permission. */
    const m = EN_LOCAL && /[?&]pos=([0-9.-]+),([0-9.-]+)/.exec(window.location.search);
    if (m) { onPosition(parseFloat(m[1]), parseFloat(m[2]), 30); return; }
    if (!('geolocation' in navigator)) { toast('Géolocalisation non disponible sur cet appareil.', true); return; }
    if (!window.isSecureContext) { toast('La géolocalisation exige une connexion sécurisée (HTTPS).', true); return; }
    /* L'API Permissions manque sur d'anciens Safari : on tente directement. */
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'geolocation' })
        .then((p) => { if (p.state === 'denied') toast(GEO_BLOQUE, true); else demanderPosition(); })
        .catch(demanderPosition);
      return;
    }
    demanderPosition();
  }
  const LocateControl = L.Control.extend({
    onAdd() {
      const btn = L.DomUtil.create('button', 'locate-btn');
      btn.type = 'button';
      btn.title = 'Dans quel département suis-je ?';
      btn.setAttribute('aria-label', 'Me localiser');
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm9 3h-2.07A7 7 0 0 0 13 5.07V3h-2v2.07A7 7 0 0 0 5.07 11H3v2h2.07A7 7 0 0 0 11 18.93V21h2v-2.07A7 7 0 0 0 18.93 13H21Z"/></svg>';
      L.DomEvent.disableClickPropagation(btn);
      btn.addEventListener('click', locate);
      return btn;
    }
  });
  new LocateControl({ position: 'topright' }).addTo(map);

  /* ---------- Chargement des données ---------- */
  Promise.all([
    fetch('data/departements.geojson').then((r) => { if (!r.ok) throw new Error('departements ' + r.status); return r.json(); }),
    fetch('data/fleuves.geojson').then((r) => { if (!r.ok) throw new Error('fleuves ' + r.status); return r.json(); })
  ]).then(([deps, fleuves]) => {
    deptFeatures = deps.features;
    deptLayer.addData(deps);
    deptLayer.addTo(map);

    const lines = L.geoJSON(fleuves, {
      style: { color: '#3d8bd4', weight: 2, opacity: 0.85 },
      onEachFeature: (f, l) => l.bindTooltip(f.properties.name, { sticky: true })
    });
    fleuvesLayer.addLayer(lines);
    fleuveLabels.forEach((m) => fleuvesLayer.addLayer(m));
    fleuvesLayer.addTo(map);
    mersGroup.addTo(map);
    montagnesGroup.addTo(map);
    ilesGroup.addTo(map);

    L.control.layers(
      { 'Plan (Liberty)': fondPlan, 'Épuré (Positron)': fondEpure },
      {
        'Départements': deptLayer,
        'Fleuves & rivières': fleuvesLayer,
        'Mers & côtes': mersGroup,
        'Montagnes & sommets': montagnesGroup,
        'Îles': ilesGroup
      },
      { collapsed: true, position: 'topright' }
    ).addTo(map);
  }).catch((err) => {
    console.error(err);
    toast('Erreur de chargement des données cartographiques.', true);
  });

  /* ---------- Dialogue « À propos » ---------- */
  const about = document.getElementById('about');
  document.getElementById('btn-about').addEventListener('click', () => about.showModal());
  document.getElementById('about-close').addEventListener('click', () => about.close());
  document.getElementById('app-version').textContent = APP.version;

  /* ---------- Service worker (hors ligne) ---------- */
  if ('serviceWorker' in navigator &&
      (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
