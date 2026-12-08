// Display formatting. New York time throughout.
import { nyParts, dayNumber } from './nytime.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtWalk(min) {
  if (min == null) return 'distance unknown';
  return `${min} min walk`;
}

export function fmtTime(minutesOfDay) {
  const h = Math.floor(minutesOfDay / 60) % 24;
  const m = minutesOfDay % 60;
  const ampm = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${ampm}` : `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function fmtClock(ms) {
  return fmtTime(nyParts(ms).minutes);
}

export function fmtDate(date) {
  const [, m, d] = date.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

/** "data from today", "data from yesterday", or "data from Dec 11". A future time counts as today. */
export function fmtAge(generatedAtMs, nowMs) {
  if (!Number.isFinite(generatedAtMs)) return 'data date unknown';
  const g = nyParts(generatedAtMs).date;
  const n = nyParts(nowMs).date;
  const days = dayNumber(n) - dayNumber(g);
  if (days <= 0) return 'data from today';
  if (days === 1) return 'data from yesterday';
  return `data from ${fmtDate(g)}`;
}

export function fmtMinutes(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
