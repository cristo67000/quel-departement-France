'use strict';
/*
 * Départements de France — carte interactive.
 * Aucune donnée personnelle ne quitte l'appareil : la géolocalisation est
 * traitée localement (point-dans-polygone sur les contours embarqués).
 */
(function () {
  const APP = { version: '1.1.0', premium: false };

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
  function selectDept(code, opts) {
    const layer = layersByCode[code];
    const info = DEPARTEMENTS_INFO[code];
    if (!layer || !info) return;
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
  });

  /* ---------- Recherche ---------- */
  const search = document.getElementById('search');
  const datalist = document.getElementById('dept-list');
  const codes = Object.keys(DEPARTEMENTS_INFO).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
  for (const code of codes) {
    const opt = document.createElement('option');
    opt.value = code + ' — ' + DEPARTEMENTS_INFO[code][0];
    datalist.appendChild(opt);
  }
  function runSearch() {
    const q = search.value.trim().toLowerCase();
    if (!q) return;
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const code = codes.find((c) => q.startsWith(c.toLowerCase() + ' ')) ||
      codes.find((c) => c.toLowerCase() === q) ||
      codes.find((c) => norm(DEPARTEMENTS_INFO[c][0]) === norm(q)) ||
      codes.find((c) => norm(DEPARTEMENTS_INFO[c][0]).includes(norm(q)));
    if (code) {
      selectDept(code, { zoom: true });
      search.blur();
    } else {
      toast('Département introuvable : « ' + search.value + ' »');
    }
  }
  search.addEventListener('change', runSearch);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') runSearch(); });

  /* ---------- Toast ---------- */
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  function toast(msg, sticky) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    if (!sticky) toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4000);
  }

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
  const GEO_ERRORS = {
    1: 'Géolocalisation refusée. Cette fonction est optionnelle : vous pouvez l’autoriser dans les réglages du navigateur.',
    2: 'Position indisponible pour le moment.',
    3: 'Délai dépassé lors de la recherche de position.'
  };
  function locate() {
    /* mode debug : ?pos=lat,lng pour simuler une position */
    const m = /[?&]pos=([0-9.-]+),([0-9.-]+)/.exec(window.location.search);
    if (m) { onPosition(parseFloat(m[1]), parseFloat(m[2]), 30); return; }
    if (!('geolocation' in navigator)) { toast('Géolocalisation non disponible sur cet appareil.'); return; }
    toast('Recherche de votre position…', true);
    navigator.geolocation.getCurrentPosition(
      (p) => onPosition(p.coords.latitude, p.coords.longitude, p.coords.accuracy),
      (err) => toast(GEO_ERRORS[err.code] || 'Erreur de géolocalisation.'),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
    );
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
