// Wiring: state, routing, rendering. No business rules here.
import { createStore } from './state/store.js';
import { now, onMinute } from './services/clock.js';
import { initialPosition, requestFix, setManual } from './services/location.js';
import { loadData } from './services/dataLoader.js';
import { load, save } from './services/storage.js';
import { isPicksFragment, parsePicksFragment } from './logic/picks.js';
import { renderHome } from './screens/home.js';
import { renderRestrooms } from './screens/restrooms.js';
import { renderJazz } from './screens/jazz.js';
import { renderAround } from './screens/around.js';
import { renderPlace } from './screens/place.js';
import { picker } from './screens/picker.js';
import { renderSettings } from './screens/settings.js';
import { renderTodo } from './screens/todo.js';
import { h } from './ui/dom.js';
import { offlineMapStatus, downloadOfflineMap } from './map/map.js';

// Picks link is read before routing starts, then the address becomes #/jazz.
let pendingPicks = null;
if (isPicksFragment(location.hash)) { pendingPicks = location.hash; history.replaceState(null, '', `${location.pathname}${location.search}#/jazz`); }

const store = createStore({
  now: now(), pos: initialPosition(), locStatus: 'unknown', online: navigator.onLine,
  data: null, dataStatus: 'loading', ratings: load('ratings.v1', {}), picks: load('picks.v1', {}), priority: load('priority.v1', {}), mapProgress: 0,
  filters: { restroomsFullOnly: true, aroundView: 'both', todoTab: 'todo', ...load('filters.v1', {}), aroundCats: { restroom: true, food: true, jazz: true, todo: true, coin: true, ...(load('filters.v1', {}).aroundCats || {}) } },
  route: parseRoute(), offlineMap: 'none', pickerOpen: false, banner: null, bannerAction: null, installPrompt: null, build: null, storage: null,
});

function parseRoute() {
  const parts = (location.hash || '#/').slice(2).split('/').filter(Boolean);
  if (parts[0] === 'place') return { name: 'place', params: { kind: parts[1], id: parts[2], map: parts[3] === 'map' } };
  return { name: parts[0] || 'home', params: {} };
}

const actions = {
  back: () => (history.length > 1 ? history.back() : (location.hash = '#/')),
  openPicker: () => store.set({ pickerOpen: true }),
  pickSpot: (s) => store.set({ pos: setManual(s), pickerOpen: false }),
  useGps: () => { store.set({ pickerOpen: false, locStatus: 'asking' }); locate(); },
  setFilter: (patch) => { const filters = { ...store.get().filters, ...patch }; save('filters.v1', filters); store.set({ filters }); },
  setPick: (id, level) => { const picks = { ...store.get().picks }; if (level) picks[id] = level; else delete picks[id]; save('picks.v1', picks); store.set({ picks }); },
  downloadMap: async () => {
    store.set({ offlineMap: 'downloading', mapProgress: 0 });
    try { await downloadOfflineMap((f) => store.set({ mapProgress: f })); store.set({ offlineMap: 'ready', banner: 'Offline map saved' }); }
    catch { store.set({ offlineMap: 'error' }); }
  },
  exportRatings: () => {
    const s = store.get();
    const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), ratings: s.ratings, picks: s.picks, priority: s.priority }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'nyc-trip-ratings.json'; a.click();
  },
  install: async () => { const p = store.get().installPrompt; if (!p) return; p.prompt(); await p.userChoice; store.set({ installPrompt: null }); },
  reloadData: async () => { const { data, status } = await loadData(); store.set({ data: data || store.get().data, dataStatus: status, banner: null, bannerAction: null }); },
  rate: (id, r) => { const ratings = { ...store.get().ratings, [id]: { ...r, ts: Date.now() } }; if (!save('ratings.v1', ratings)) store.set({ banner: 'Could not save on this phone; kept for this session.' }); store.set({ ratings }); },
};

function locate() {
  requestFix((pos) => store.set({ pos, locStatus: 'ok' }), (status) => store.set({ locStatus: status, pickerOpen: status === 'denied' }));
}

const root = document.getElementById('app');
const scroll = {};
function render() {
  const s = store.get();
  const a = document.activeElement;
  if (a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT')) return; // never redraw under a typing thumb
  const screen = h('div');
  const r = s.route.name;
  if (r === 'restrooms') renderRestrooms(s, screen, actions);
  else if (r === 'jazz') renderJazz(s, screen, actions);
  else if (r === 'around') renderAround(s, screen, actions);
  else if (r === 'place') renderPlace(s, screen, actions, s.route.params);
  else if (r === 'settings') renderSettings(s, screen, actions);
  else if (r === 'todo') renderTodo(s, screen, actions);
  else renderHome(s, screen, actions);
  const extras = [];
  if (s.banner) {
    clearTimeout(render.t);
    if (!s.bannerAction) render.t = setTimeout(() => store.set({ banner: null }), 5000); // action banners stay until tapped
    const act = s.bannerAction;
    extras.push(h('div', { class: 'banner', role: 'status' }, s.banner,
      act ? h('button', { onclick: actions[act.action], text: act.label }) : h('button', { onclick: () => store.set({ banner: null }), text: 'OK' })));
  }
  if (!s.online && !s.banner) extras.push(h('div', { class: 'banner', role: 'status', text: 'Offline: using saved data' }));
  root.replaceChildren(...screen.childNodes, ...extras, ...(s.pickerOpen ? [picker(actions)] : []));
}
let lastKey = '';
store.subscribe((s) => {
  const key = JSON.stringify([s.route, s.now, s.pos, s.data && s.data.dataVersion, s.dataStatus, s.ratings, s.picks, s.filters, s.online, s.offlineMap, Math.round(s.mapProgress * 20), s.pickerOpen, s.banner, s.priority, !!s.installPrompt, s.storage]);
  if (key !== lastKey) { lastKey = key; render(); }
});

window.addEventListener('hashchange', () => {
  scroll[JSON.stringify(store.get().route)] = window.scrollY;
  const route = parseRoute();
  store.set({ route });
  window.scrollTo(0, scroll[JSON.stringify(route)] || 0);
  if (['restrooms', 'around', 'jazz', 'todo'].includes(route.name)) maybeLocate();
});
window.addEventListener('online', () => store.set({ online: true }));
window.addEventListener('offline', () => store.set({ online: false }));
function maybeLocate() { const p = store.get().pos; if (!p || (p.source !== 'manual' && Date.now() - p.ts > 120000)) locate(); }
onMinute(() => store.set({ now: now() }));

loadData().then(({ data, status }) => {
  const patch = { data, dataStatus: status };
  if (data && pendingPicks) {
    const known = new Set(data.shows.map((x) => x.id));
    const r = parsePicksFragment(pendingPicks, known);
    if (r.count) {
      const picks = { ...store.get().picks, ...r.picks }; save('picks.v1', picks); patch.picks = picks;
      const priority = { ...store.get().priority, ...r.priority }; save('priority.v1', priority); patch.priority = priority;
    }
    patch.banner = r.count ? `Picks loaded: ${r.count}` : 'No valid picks in this link';
  }
  store.set(patch);
});
offlineMapStatus().then((offlineMap) => store.set({ offlineMap }));
render();

// Service worker: offline support and updates.
actions.applyUpdate = () => { const w = navigator.serviceWorker && navigator.serviceWorker.__waiting; if (w) w.postMessage('SKIP_WAITING'); };
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js', { type: 'module' }).then((reg) => {
    const offer = (w) => { navigator.serviceWorker.__waiting = w; store.set({ banner: 'New version ready', bannerAction: { label: 'Update', action: 'applyUpdate' } }); };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }).catch(() => store.set({ banner: 'Offline mode is not available in this browser' }));
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (navigator.serviceWorker.__waiting && !reloading) { reloading = true; location.reload(); } });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'DATA_UPDATE') store.set({ banner: 'New data available', bannerAction: { label: 'Refresh', action: 'reloadData' } });
  });
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); store.set({ installPrompt: e }); });
fetch('sw.js', { cache: 'no-store' }).then((r) => r.text()).then((t) => { const m = /const BUILD = '([^']+)'/.exec(t); store.set({ build: m ? m[1] : null }); }).catch(() => {});
navigator.storage?.estimate?.().then((e) => store.set({ storage: `${Math.round((e.usage || 0) / 1048576)} MB` })).catch(() => {});
