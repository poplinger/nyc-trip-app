// Current time, with a test override: ?now=2026-12-31T23:30 (New York local) or window.__TEST_NOW__.
import { nyLocalToMs, nyParts } from '../logic/nytime.js';
let fixed = null;
const q = new URLSearchParams(location.search).get('now');
if (q) { try { fixed = nyLocalToMs(q); } catch { /* ignore bad test value */ } }
export function now() { return window.__TEST_NOW__ ?? fixed ?? Date.now(); }
/** Calls fn only when the New York minute changes (checked every 5 s and on return to the app). */
export function onMinute(fn) {
  let last = '';
  let lastVis = 0;
  const check = () => { const p = nyParts(now()); const key = `${p.date} ${p.minutes}`; if (key !== last) { last = key; fn(); } };
  setInterval(check, 5000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const t = Date.now(); if (t - lastVis < 2000) return; lastVis = t; check();
  });
  check();
}
