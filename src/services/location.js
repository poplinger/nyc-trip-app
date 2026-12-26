// On-demand location: a fast coarse fix, then one high-accuracy refinement. Manual spots as a fallback.
import { load, save } from './storage.js';
import { now } from './clock.js';
export const SPOTS = [
  { key: 'ues', label: 'Upper East Side', lat: 40.7850, lng: -73.9510 },
  { key: 'uws', label: 'Upper West Side', lat: 40.7810, lng: -73.9790 },
  { key: 'lincoln', label: 'Lincoln Center', lat: 40.7725, lng: -73.9835 },
  { key: 'midtown', label: 'Midtown', lat: 40.7580, lng: -73.9855 },
  { key: 'times', label: 'Times Square', lat: 40.7570, lng: -73.9860 },
  { key: 'village', label: 'Greenwich Village', lat: 40.7340, lng: -74.0010 },
  { key: 'harlem', label: 'Harlem', lat: 40.8090, lng: -73.9470 },
];
const KEY = 'loc.last.v1';
export function initialPosition() {
  const q = new URLSearchParams(location.search);
  if (q.get('lat') && q.get('lng')) return { lat: Number(q.get('lat')), lng: Number(q.get('lng')), acc: 10, ts: now(), source: 'gps' };
  const last = load(KEY, null);
  return last ? { ...last, source: last.source === 'manual' ? 'manual' : 'last' } : null;
}
export function setManual(spot) {
  const pos = { lat: spot.lat, lng: spot.lng, acc: 300, ts: now(), source: 'manual', label: spot.label };
  save(KEY, pos); return pos;
}
/** Calls onFix(pos) up to twice (coarse, then precise) and onError(status). */
export function requestFix(onFix, onError) {
  if (new URLSearchParams(location.search).get('lat')) return; // test override
  if (!('geolocation' in navigator)) { onError('unavailable'); return; }
  const ok = (p) => { const pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, ts: now(), source: 'gps' }; save(KEY, pos); onFix(pos); };
  const bad = (e) => onError(e.code === 1 ? 'denied' : 'unavailable');
  navigator.geolocation.getCurrentPosition((p) => {
    ok(p);
    navigator.geolocation.getCurrentPosition(ok, () => {}, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  }, bad, { enableHighAccuracy: false, timeout: 4000, maximumAge: 60000 });
}
