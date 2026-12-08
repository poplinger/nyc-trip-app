// The user's jazz picks travel in a private link fragment: #picks=yes:s-003,s-007;maybe:s-010
// Nothing after "#" reaches a server. Bad parts are ignored, never thrown.

const ID_RE = /^s-\d{1,4}$/;

export function isPicksFragment(hash) {
  return typeof hash === 'string' && hash.startsWith('#picks=');
}

/** Returns {picks: {id: 'yes'|'maybe'}, count, ignored}. knownIds (optional Set) filters unknown shows. */
export function parsePicksFragment(hash, knownIds) {
  const picks = {};
  let ignored = 0;
  if (!isPicksFragment(hash)) return { picks, count: 0, ignored: 0 };
  let body = hash.slice('#picks='.length);
  try { body = decodeURIComponent(body); } catch { /* keep raw */ }
  for (const group of body.split(';')) {
    const [level, list] = group.split(':');
    if (!list || (level !== 'yes' && level !== 'maybe')) { if (group.trim()) ignored++; continue; }
    for (const raw of list.split(',')) {
      const id = raw.trim();
      if (!ID_RE.test(id) || (knownIds && !knownIds.has(id))) { if (id) ignored++; continue; }
      if (picks[id] !== 'yes') picks[id] = level; // yes wins over maybe
    }
  }
  return { picks, count: Object.keys(picks).length, ignored };
}

export function buildPicksFragment(picks) {
  const yes = [], maybe = [];
  for (const [id, level] of Object.entries(picks)) (level === 'yes' ? yes : maybe).push(id);
  const parts = [];
  if (yes.length) parts.push(`yes:${yes.sort().join(',')}`);
  if (maybe.length) parts.push(`maybe:${maybe.sort().join(',')}`);
  return `#picks=${parts.join(';')}`;
}
