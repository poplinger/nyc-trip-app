// Service worker (module). Shell: cache-first, replaced as a set per build.
// Data: stale-while-revalidate, and a new copy is cached only if it is JSON and passes validateData.
import { validateData } from './src/logic/validate.js';

const BUILD = '__BUILD__';
const SHELL = `shell-${BUILD}`;
const DATA = 'data';
const DATA_URLS = ['data/data.json', 'data/sample.json'].map((p) => new URL(p, self.registration.scope).href);
const MAP_URL = new URL('map/manhattan.pmtiles', self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const list = await (await fetch('precache.json', { cache: 'no-store' })).json();
    const cache = await caches.open(SHELL);
    await cache.addAll(list.map((p) => new Request(p, { cache: 'reload' })));
    // First install takes over right away; later versions wait for the user's tap.
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function notify(msg) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg);
}

/** Fetches data.json and caches it only if valid. Returns the response or null. */
async function refreshData(DATA_URL, cachedVersion) {
  try {
    const res = await fetch(DATA_URL, { cache: 'no-store' });
    if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return null; // e.g. a Wi-Fi login page
    const body = await res.clone().json();
    if (!validateData(body).ok) { await notify({ type: 'DATA_REJECTED', version: body && body.dataVersion }); return null; }
    await (await caches.open(DATA)).put(DATA_URL, res.clone());
    if (cachedVersion && body.dataVersion !== cachedVersion) await notify({ type: 'DATA_UPDATE', version: body.dataVersion });
    return res;
  } catch {
    return null;
  }
}

async function handleData(DATA_URL) {
  const cache = await caches.open(DATA);
  const cached = await cache.match(DATA_URL);
  if (cached) {
    const version = (await cached.clone().json().catch(() => ({}))).dataVersion;
    refreshData(DATA_URL, version); // in the background
    return cached;
  }
  return (await refreshData(DATA_URL, null)) || new Response('{"error":"offline"}', { status: 503, headers: { 'content-type': 'application/json' } });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const clean = url.origin + url.pathname;
  if (DATA_URLS.includes(clean)) { event.respondWith(handleData(clean)); return; }
  if (clean === MAP_URL) return; // range requests go to the network; the saved map is read by the page itself
  event.respondWith((async () => {
    const shell = await caches.open(SHELL);
    const hit = await shell.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await shell.match('index.html') || await shell.match('./') : null);
    if (hit) return hit;
    try { return await fetch(req); } catch { return new Response('Offline', { status: 503 }); }
  })());
});
