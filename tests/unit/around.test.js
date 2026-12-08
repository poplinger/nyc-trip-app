import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aroundMe, mapItems } from '../../src/logic/aroundMe.js';
import { at, UWS, daily } from './helpers.js';
const near = (m) => ({ lat: UWS.lat + m / 111195, lng: UWS.lng });
const rr = (id, m, extra) => ({ id, name: id, ...near(m), privacy: 'full', roomy: 'yes', access: 'public', hours: daily('00:00-24:00'), ...extra });
const ff = (id, m, extra) => ({ id, name: id, ...near(m), seating: 'ok', lineRisk: 'low', restroomPrivacy: 'full', hours: daily('11:00-23:00'), ...extra });
const data = {
  restrooms: [rr('r-1', 100), rr('r-2', 300, { privacy: 'partial' }), rr('r-3', 400, { hours: daily('08:00-16:00') })],
  food: [ff('f-1', 500), ff('f-2', 2000), ff('f-3', 300, { hours: daily('11:00-20:05') })],
  venues: [{ id: 'v-1', name: 'Club', ...near(250), seating: 'seated', roomySeats: 'yes', standingRisk: 'low', restroomPrivacy: 'full' }],
  shows: [{ id: 's-1', start: '2026-12-15T21:00', artist: 'A', venueId: 'v-1' }, { id: 's-2', start: '2026-12-15T22:30', artist: 'B', venueId: 'v-1' }],
};
test('radius, full-only, closed left out with count, venue deduplicated', () => {
  const r = aroundMe(data, { pos: UWS, nowMs: at('2026-12-15T20:00') });
  assert.deepEqual(r.items.map((i) => i.place.id), ['r-1', 'v-1', 'f-1']);
  assert.equal(r.closedNearby, 2); // r-3 closed, f-3 closes before arrival
  assert.equal(r.items.filter((i) => i.kind === 'jazz').length, 1);
  assert.equal(r.items.find((i) => i.kind === 'jazz').show.id, 's-1');
});
test('category toggles', () => {
  const r = aroundMe(data, { pos: UWS, nowMs: at('2026-12-15T20:00'), categories: { restroom: false, jazz: false } });
  assert.deepEqual(r.items.map((i) => i.kind), ['food']);
});
test('fallback: 3 nearest per category when nothing in range', () => {
  const far = { lat: 40.70, lng: -74.01 };
  const r = aroundMe(data, { pos: far, nowMs: at('2026-12-15T20:00') });
  assert.equal(r.items.length, 0); assert.ok(r.fallback.length > 0);
  assert.ok(r.fallback.filter((i) => i.kind === 'food').length <= 3);
});
test('no position asks for location', () => assert.equal(aroundMe(data, { pos: null, nowMs: 0 }).needLocation, true));

test('map items: open places and tonight venues, with or without position', () => {
  const items = mapItems(data, { pos: null, nowMs: at('2026-12-15T20:00') });
  const ids = items.map((i) => i.place.id).sort();
  assert.deepEqual(ids, ['f-1', 'f-2', 'f-3', 'r-1', 'v-1']); // r-2 partial, r-3 closed; f-3 still open now
  assert.equal(items.find((i) => i.kind === 'jazz').walk, null);
});
