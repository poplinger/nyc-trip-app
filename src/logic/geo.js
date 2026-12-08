// Distances and walking/transit estimates. Pure functions; positions are {lat, lng}.

const EARTH_RADIUS_M = 6371008.8;
export const WALK = { grid: 1.2, speedMPerMin: 80 };

const rad = (d) => (d * Math.PI) / 180;

export function distanceM(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** Walking minutes, rounded up, at least 1. */
export function walkMin(a, b, opts = WALK) {
  const grid = opts.grid ?? WALK.grid;
  const speed = opts.speedMPerMin ?? WALK.speedMPerMin;
  return Math.max(1, Math.ceil((distanceM(a, b) * grid) / speed));
}

/** Rough subway planning estimate: 8 minutes overhead plus 3 minutes per km. */
export function transitMin(a, b) {
  return Math.round(8 + (distanceM(a, b) / 1000) * 3);
}

/** Straight-line metres covered by a walk of `minutes`. */
export function radiusM(minutes, opts = WALK) {
  return (minutes * (opts.speedMPerMin ?? WALK.speedMPerMin)) / (opts.grid ?? WALK.grid);
}

export const NYC_BOX = { minLat: 40.49, maxLat: 40.92, minLng: -74.27, maxLng: -73.68 };

export function inBox(p, box = NYC_BOX) {
  return p && typeof p.lat === 'number' && typeof p.lng === 'number' &&
    p.lat >= box.minLat && p.lat <= box.maxLat && p.lng >= box.minLng && p.lng <= box.maxLng;
}
