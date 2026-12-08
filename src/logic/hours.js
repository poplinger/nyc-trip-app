// Parses the Sheet's hours text into the hours object, and enforces the single-overnight-range rule.
// Example: "mon-thu 11:00-23:00; fri-sat 11:00-02:00; sun closed"  |  "daily 08:00-16:00"  |  "unknown"
import { WEEKDAYS, parseRange, isRange } from './nytime.js';

const ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function expandDays(spec) {
  if (spec === 'daily') return [...ORDER];
  const out = [];
  for (const part of spec.split(',')) {
    const [a, b] = part.split('-');
    if (!ORDER.includes(a) || (b && !ORDER.includes(b))) throw new Error(`Unknown day "${part}"`);
    if (!b) { out.push(a); continue; }
    let i = ORDER.indexOf(a);
    const j = ORDER.indexOf(b);
    for (;;) { out.push(ORDER[i]); if (i === j) break; i = (i + 1) % 7; }
  }
  return out;
}

/** Returns an hours object, or null for unknown hours. Throws with a readable message on bad input. */
export function parseHoursText(text) {
  const t = String(text ?? '').trim().toLowerCase();
  if (t === '' || t === 'unknown') return null;
  const hours = Object.fromEntries(ORDER.map((d) => [d, []]));
  const seen = new Set();
  for (const clause of t.split(';').map((c) => c.trim()).filter(Boolean)) {
    const m = /^([a-z,\-]+)\s+(.+)$/.exec(clause);
    if (!m) throw new Error(`Cannot read "${clause}"`);
    const days = expandDays(m[1]);
    const rest = m[2].trim();
    const ranges = rest === 'closed' ? [] : rest.split(/\s*,\s*/);
    for (const r of ranges) if (!isRange(r)) throw new Error(`Bad time range "${r}" in "${clause}"`);
    for (const d of days) {
      if (seen.has(d)) throw new Error(`Day "${d}" appears twice`);
      seen.add(d);
      hours[d] = ranges;
    }
  }
  checkSplitMidnight(hours);
  return hours;
}

/** "2026-12-25 closed; 2026-12-24 10:00-16:00" to {date: [ranges]}. */
export function parseOverridesText(text) {
  const t = String(text ?? '').trim().toLowerCase();
  if (!t) return undefined;
  const out = {};
  for (const clause of t.split(';').map((c) => c.trim()).filter(Boolean)) {
    const m = /^(\d{4}-\d{2}-\d{2})\s+(.+)$/.exec(clause);
    if (!m) throw new Error(`Cannot read override "${clause}"`);
    const ranges = m[2] === 'closed' ? [] : m[2].split(/\s*,\s*/);
    for (const r of ranges) if (!isRange(r)) throw new Error(`Bad time range "${r}" in override "${clause}"`);
    out[m[1]] = ranges;
  }
  return out;
}

/**
 * A closing time after midnight must be one overnight range on the starting day (fri 18:00-02:00).
 * Rejects "...-24:00" followed by "00:00-..." on the next day, unless one of them is 00:00-24:00.
 */
export function checkSplitMidnight(hours) {
  for (let i = 0; i < 7; i++) {
    const d = ORDER[i], next = ORDER[(i + 1) % 7];
    const endsAtMidnight = (hours[d] || []).some((r) => r.endsWith('-24:00') && r !== '00:00-24:00');
    const nextStartsAtMidnight = (hours[next] || []).some((r) => r.startsWith('00:00-') && r !== '00:00-24:00');
    if (endsAtMidnight && nextStartsAtMidnight) {
      throw new Error(`Write past-midnight hours as one range on ${d} (for example ${d} 18:00-02:00), not split across ${d} and ${next}`);
    }
  }
}

export { WEEKDAYS, parseRange };
