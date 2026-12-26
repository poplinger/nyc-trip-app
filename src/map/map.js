// One persistent map (Leaflet + protomaps vector tiles from the Manhattan PMTiles file).
// The same map element moves between screens, so pan/zoom survive re-renders.
// Libraries load only when a map is first shown.
const MAP_URL = 'map/manhattan.pmtiles';
const CACHE = 'map';
const BOUNDS = [[40.49, -74.27], [40.92, -73.68]]; // all of NYC; the offline map file covers Manhattan
import { CATEGORY_ICON } from '../logic/comfort.js';
const ICON = { restroom: '🚻', food: '🍽', jazz: '🎷', venue: '🎷', coin: '🪙' };

let libs = null;
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(`load ${src}`)); document.head.append(s); });
}
function loadLibs() {
  if (!libs) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet.css'; document.head.append(css);
    libs = loadScript('vendor/leaflet.js').then(() => loadScript('vendor/pmtiles.js')).then(() => loadScript('vendor/protomaps-leaflet.js'));
  }
  return libs;
}

/** Offline map file: 'ready' if stored on the phone. */
export async function offlineMapStatus() {
  try { const c = await caches.open(CACHE); return (await c.match(MAP_URL)) ? 'ready' : 'none'; } catch { return 'none'; }
}
/** Downloads the whole map file into the phone's cache. onProgress(fraction). */
export async function downloadOfflineMap(onProgress = () => {}) {
  try { await navigator.storage?.persist?.(); } catch { /* optional */ }
  const res = await fetch(MAP_URL, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; if (total) onProgress(got / total); }
  const blob = new Blob(chunks, { type: 'application/octet-stream' });
  const c = await caches.open(CACHE);
  await c.put(MAP_URL, new Response(blob, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(blob.size) } }));
  return blob.size;
}
async function source() {
  const P = window.pmtiles;
  try {
    const c = await caches.open(CACHE); const r = await c.match(MAP_URL);
    if (r) return new P.PMTiles(new P.FileSource(new File([await r.blob()], 'manhattan.pmtiles')));
  } catch { /* fall through to network */ }
  return new P.PMTiles(MAP_URL); // reads parts of the file over the network with range requests
}

let host = null;
/** The singleton map host: {el, show(items, opts)}. */
export function mapHost() {
  if (host) return host;
  const el = document.createElement('div');
  el.className = 'map-host';
  el.setAttribute('aria-label', 'Map');
  let map = null, pinLayer = null, userLayer = null, readyP = null, lastFitKey = '';
  const ready = () => readyP || (readyP = loadLibs().then(async () => {
    const L = window.L;
    map = L.map(el, { zoomControl: false, attributionControl: true, maxBounds: BOUNDS, maxBoundsViscosity: 0.8, minZoom: 11, maxZoom: 18 }).setView([40.7781, -73.9817], 14);
    map.attributionControl.setPrefix(false);
    window.protomapsL.leafletLayer({ url: await source(), flavor: 'dark', lang: 'en', maxDataZoom: 15, attribution: '© OpenStreetMap contributors, Protomaps' }).addTo(map);
    pinLayer = L.layerGroup().addTo(map); userLayer = L.layerGroup().addTo(map);
  }));
  function pin(item, onOpen) {
    const L = window.L;
    const dot = document.createElement('span'); dot.className = `pin pin-${item.kind}`; dot.textContent = (item.kind === 'todo' ? CATEGORY_ICON[item.place.category] : ICON[item.kind]) || '•';
    const m = L.marker([item.place.lat, item.place.lng], { icon: L.divIcon({ html: dot, className: 'pin-wrap', iconSize: [40, 40], iconAnchor: [20, 20] }), keyboard: true, title: item.place.name });
    const box = document.createElement('div'); box.className = 'pop';
    const name = document.createElement('b'); name.textContent = item.place.name;
    const meta = document.createElement('div'); meta.textContent = item.meta || '';
    const open = document.createElement('a'); open.className = 'btn go'; open.textContent = 'Open'; open.href = item.href;
    box.append(name, meta, open);
    m.bindPopup(box, { closeButton: false, minWidth: 180 });
    if (onOpen) open.addEventListener('click', onOpen);
    return m;
  }
  /** items: [{kind, place, meta, href}], opts: {pos, focus: {lat,lng} | null} */
  async function show(items, { pos = null, focus = null } = {}) {
    await ready();
    const L = window.L;
    requestAnimationFrame(() => map.invalidateSize());
    pinLayer.clearLayers(); userLayer.clearLayers();
    for (const it of items) pinLayer.addLayer(pin(it));
    if (pos) {
      L.circle([pos.lat, pos.lng], { radius: Math.min(pos.acc || 30, 300), color: '#63d2c6', weight: 1, fillOpacity: 0.12 }).addTo(userLayer);
      const me = document.createElement('span'); me.className = 'me-dot';
      L.marker([pos.lat, pos.lng], { icon: L.divIcon({ html: me, className: 'pin-wrap', iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: 1000, interactive: false, keyboard: false }).addTo(userLayer);
    }
    const key = JSON.stringify([focus, pos && [pos.lat.toFixed(3), pos.lng.toFixed(3)]]);
    if (key !== lastFitKey) {
      lastFitKey = key;
      if (focus) map.setView([focus.lat, focus.lng], 16);
      else if (pos) map.setView([pos.lat, pos.lng], 15);
    }
  }
  /** Our layout classes only; Leaflet's own classes on el must stay. */
  const MODES = ['home-map', 'around-map', 'full-map', 'view-map', 'view-both', 'view-list'];
  function setMode(...modes) { el.classList.remove(...MODES); el.classList.add(...modes); }
  host = { el, show, setMode };
  return host;
}
