// Restroom ranking (design section 4.3).
import { walkMin } from './geo.js';
import { openStatus } from './nytime.js';
import { comfortTags } from './comfort.js';

const ROOMY_ORDER = { yes: 0, unknown: 1, no: 2 };
const GROUP = { open: 0, unknown: 1, closesBeforeArrival: 2, closed: 3 };

export function arrivalInfo(place, pos, nowMs) {
  const walk = pos ? walkMin(pos, place) : null;
  const status = openStatus(place.hours ?? null, place.overrides, nowMs);
  const arrival = walk == null ? status : openStatus(place.hours ?? null, place.overrides, nowMs + walk * 60000);
  let group;
  if (status.state === 'unknown') group = 'unknown';
  else if (status.state === 'closed') group = 'closed';
  else if (arrival.state === 'closed') group = 'closesBeforeArrival';
  else group = 'open';
  return { walk, status, arrival, group };
}

/**
 * ctx = {pos, nowMs, ratings: {id: {stars}}, filters: {fullOnly = true, showClosed = false}}
 * Returns [{item, walk, status, arrival, group, tags, rating}]
 */
export function rankRestrooms(restrooms, ctx) {
  const { pos, nowMs, ratings = {}, filters = {} } = ctx;
  const fullOnly = filters.fullOnly !== false;
  const showClosed = !!filters.showClosed;
  const rows = [];
  for (const item of restrooms) {
    if (fullOnly && item.privacy !== 'full') continue;
    const info = arrivalInfo(item, pos, nowMs);
    if (info.group === 'closed' && !showClosed) continue;
    rows.push({ item, ...info, tags: comfortTags(item, 'restroom'), rating: ratings[item.id]?.stars ?? null });
  }
  rows.sort((a, b) =>
    GROUP[a.group] - GROUP[b.group] ||
    (a.walk ?? Infinity) - (b.walk ?? Infinity) ||
    (b.rating ?? 3) - (a.rating ?? 3) ||
    ROOMY_ORDER[a.item.roomy ?? 'unknown'] - ROOMY_ORDER[b.item.roomy ?? 'unknown'] ||
    a.item.name.localeCompare(b.item.name));
  return rows;
}

/** True when no full-privacy restroom is within maxWalk minutes, so the screen offers "Show other restrooms". */
export function shouldOfferOthers(rows, maxWalk = 20) {
  return !rows.some((r) => r.item.privacy === 'full' && r.group !== 'closed' && r.walk != null && r.walk <= maxWalk);
}
