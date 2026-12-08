// Jazz Tonight (design section 4.4) and the shared active-show rule used by Around Me.
import { walkMin, transitMin } from './geo.js';
import { nyLocalToMs, nextFourAm } from './nytime.js';
import { comfortTags } from './comfort.js';
import { safeUrl } from './links.js';

const MIN = 60000;

export function showTimes(show) {
  const startMs = nyLocalToMs(show.start);
  const endMs = show.end ? nyLocalToMs(show.end) : null;
  return { startMs, endMs };
}

/** In progress and still worth listing: started, and before min(start + 60 min, end - 30 min). */
export function isActiveShow(show, nowMs) {
  const { startMs, endMs } = showTimes(show);
  const limit = Math.min(startMs + 60 * MIN, endMs != null ? endMs - 30 * MIN : Infinity);
  return startMs <= nowMs && nowMs < limit;
}

/** Starts later tonight: after now and no later than the next 4:00 AM. */
export function isUpcomingTonight(show, nowMs) {
  const { startMs } = showTimes(show);
  return startMs > nowMs && startMs <= nextFourAm(nowMs);
}

export function isTonight(show, nowMs) {
  return isActiveShow(show, nowMs) || isUpcomingTonight(show, nowMs);
}

function card(show, venue, pos, nowMs, priority) {
  const { startMs } = showTimes(show);
  const active = startMs <= nowMs;
  const minsToStart = Math.round((startMs - nowMs) / MIN);
  return {
    show, venue, startMs, priority: priority ?? null,
    status: active ? 'in_progress' : minsToStart <= 60 ? 'soon' : 'later',
    minsToStart: active ? 0 : minsToStart,
    startedAgo: active ? Math.round((nowMs - startMs) / MIN) : 0,
    walk: pos && venue ? walkMin(pos, venue) : null,
    transit: pos && venue ? transitMin(pos, venue) : null,
    tags: venue ? comfortTags(venue, 'venue') : [],
    links: {
      youtube: safeUrl(show.youtube),
      instagram: safeUrl(show.instagram),
      tickets: safeUrl(show.tickets),
    },
  };
}

/**
 * Returns {picks, maybes, extras, extrasDistanceUnknown}.
 * picks/maybes: the user's picks (stored on the phone). extras: up to 3 other shows within 30 min by transit.
 */
export function jazzTonight(shows, venuesById, ctx) {
  const { pos, nowMs, picks = {}, priority = {} } = ctx;
  const tonight = shows.filter((s) => isTonight(s, nowMs)).map((s) => card(s, venuesById[s.venueId], pos, nowMs, priority[s.id]));
  // Higher priority first (1 = must see; none counts last), then start time.
  const byStart = (a, b) => (a.priority ?? 9) - (b.priority ?? 9) || a.startMs - b.startMs || a.show.artist.localeCompare(b.show.artist);
  const yes = tonight.filter((c) => picks[c.show.id] === 'yes').sort(byStart);
  const maybe = tonight.filter((c) => picks[c.show.id] === 'maybe').sort(byStart);
  let others = tonight.filter((c) => !picks[c.show.id]);
  if (pos) others = others.filter((c) => c.transit != null && c.transit <= 30);
  const extras = others.sort(byStart).slice(0, 3);
  return { picks: yes, maybes: maybe, extras, extrasDistanceUnknown: !pos };
}

/** One row per venue for Around Me: the earliest set that is still active or upcoming tonight. */
export function tonightVenues(shows, venuesById, nowMs) {
  const best = new Map();
  for (const s of shows) {
    if (!isTonight(s, nowMs) || !venuesById[s.venueId]) continue;
    const prev = best.get(s.venueId);
    if (!prev || showTimes(s).startMs < showTimes(prev).startMs) best.set(s.venueId, s);
  }
  return [...best.entries()].map(([venueId, show]) => ({ venue: venuesById[venueId], show }));
}
