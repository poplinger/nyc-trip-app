// The user's jazz picks and priorities travel in a private link fragment. Nothing after "#" reaches a server.
//   #picks=yes:s-003,s-007;maybe:s-010;p1:s-003,s-011;p2:s-007
// yes/maybe = the user's leaning; p1/p2/p3 = priority (1 must see, 2 want to see, 3 nice to have).
// Bad parts are ignored, never thrown.

const ID_RE = /^s-\d{1,4}$/;
const LEVELS = new Set(['yes', 'maybe']);
const PRIOS = { p1: 1, p2: 2, p3: 3 };
export const PRIORITY_LABEL = { 1: 'Must see', 2: 'Want to see', 3: 'Nice to have' };

export function isPicksFragment(hash) {
  return typeof hash === 'string' && hash.startsWith('#picks=');
}

/** Returns {picks: {id: 'yes'|'maybe'}, priority: {id: 1|2|3}, count, ignored}. knownIds (optional Set) filters unknown shows. */
export function parsePicksFragment(hash, knownIds) {
  const picks = {}, priority = {};
  let ignored = 0;
  if (!isPicksFragment(hash)) return { picks, priority, count: 0, ignored: 0 };
  let body = hash.slice('#picks='.length);
  try { body = decodeURIComponent(body); } catch { /* keep raw */ }
  for (const group of body.split(';')) {
    const [key, list] = group.split(':');
    const isLevel = LEVELS.has(key), prio = PRIOS[key];
    if (!list || (!isLevel && !prio)) { if (group.trim()) ignored++; continue; }
    for (const raw of list.split(',')) {
      const id = raw.trim();
      if (!ID_RE.test(id) || (knownIds && !knownIds.has(id))) { if (id) ignored++; continue; }
      if (isLevel) { if (picks[id] !== 'yes') picks[id] = key; } // yes wins over maybe
      else if (!priority[id] || prio < priority[id]) priority[id] = prio; // highest priority wins
    }
  }
  const count = new Set([...Object.keys(picks), ...Object.keys(priority)]).size;
  return { picks, priority, count, ignored };
}

export function buildPicksFragment(picks, priority = {}) {
  const groups = { yes: [], maybe: [], p1: [], p2: [], p3: [] };
  for (const [id, level] of Object.entries(picks)) groups[level === 'yes' ? 'yes' : 'maybe'].push(id);
  for (const [id, p] of Object.entries(priority)) if (groups[`p${p}`]) groups[`p${p}`].push(id);
  const parts = Object.entries(groups).filter(([, ids]) => ids.length).map(([k, ids]) => `${k}:${ids.sort().join(',')}`);
  return `#picks=${parts.join(';')}`;
}
