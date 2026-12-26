// Around Me (design section 4.5).
import { walkMin } from './geo.js';
import { arrivalInfo } from './rankRestrooms.js';
import { tonightVenues, showTimes } from './jazzTonight.js';
import { comfortTags } from './comfort.js';

/**
 * ctx = {pos, nowMs, radiusMin = 10, categories = {restroom, food, jazz}, fullOnly = true}
 * Returns {items, closedNearby, fallback, needLocation}
 * item = {kind, place, walk, status?, show?, tags}
 */
export function aroundMe(data, ctx) {
  const { pos, nowMs, radiusMin = 10, fullOnly = true } = ctx;
  const cats = { restroom: true, food: true, jazz: true, todo: true, coin: true, ...(ctx.categories || {}) };
  if (!pos) return { items: [], closedNearby: 0, fallback: [], needLocation: true };

  const eligible = [];
  let closedNearby = 0;
  const consider = (kind, place) => {
    const info = arrivalInfo(place, pos, nowMs);
    if (info.group === 'closed' || info.group === 'closesBeforeArrival') {
      if (info.walk <= radiusMin) closedNearby++;
      return;
    }
    eligible.push({ kind, place, walk: info.walk, status: info.status, tags: comfortTags(place, kind) });
  };
  if (cats.restroom) for (const r of data.restrooms || []) if (!fullOnly || r.privacy === 'full') consider('restroom', r);
  if (cats.food) for (const f of data.food || []) consider('food', f);
  for (const p of data.places || []) {
    const kind = placeKind(p);
    if (cats[kind]) consider(kind, p);
  }
  if (cats.jazz) {
    const venuesById = Object.fromEntries((data.venues || []).map((v) => [v.id, v]));
    for (const { venue, show } of tonightVenues(data.shows || [], venuesById, nowMs)) {
      eligible.push({ kind: 'jazz', place: venue, show, startMs: showTimes(show).startMs, walk: walkMin(pos, venue), tags: comfortTags(venue, 'venue') });
    }
  }
  const byWalk = (a, b) => a.walk - b.walk || a.place.name.localeCompare(b.place.name);
  const items = eligible.filter((e) => e.walk <= radiusMin).sort(byWalk);
  let fallback = [];
  if (items.length === 0) {
    for (const kind of ['restroom', 'food', 'jazz', 'todo', 'coin']) {
      fallback.push(...eligible.filter((e) => e.kind === kind).sort(byWalk).slice(0, 3));
    }
    fallback = fallback.sort(byWalk);
  }
  return { items, closedNearby, fallback, needLocation: false };
}

/**
 * Everything worth a pin on the home map, with or without a position:
 * open (or unknown-hours) restrooms (full privacy only by default) and food, plus tonight's jazz venues.
 */
export function placeKind(p) { return p.category === 'coinstar' ? 'coin' : 'todo'; }

export function mapItems(data, { pos = null, nowMs, fullOnly = true }) {
  const out = [];
  const add = (kind, place) => {
    const info = arrivalInfo(place, pos, nowMs);
    if (info.group === 'closed') return;
    out.push({ kind, place, walk: info.walk, status: info.status });
  };
  for (const r of data.restrooms || []) if (!fullOnly || r.privacy === 'full') add('restroom', r);
  for (const f of data.food || []) add('food', f);
  for (const p of data.places || []) add(placeKind(p), p);
  const venuesById = Object.fromEntries((data.venues || []).map((v) => [v.id, v]));
  for (const { venue, show } of tonightVenues(data.shows || [], venuesById, nowMs)) {
    out.push({ kind: 'jazz', place: venue, show, startMs: showTimes(show).startMs, walk: pos ? walkMin(pos, venue) : null });
  }
  return out;
}
