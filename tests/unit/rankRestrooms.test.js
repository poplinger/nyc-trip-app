import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankRestrooms, shouldOfferOthers } from '../../src/logic/rankRestrooms.js';
import { at, UWS, daily } from './helpers.js';
const base = { area: 'UWS', roomy: 'unknown', access: 'public', source: 'https://x', confidence: 'high', lastChecked: '2026-12-08' };
const near = (m) => ({ lat: UWS.lat + m / 111195, lng: UWS.lng });
const R = (id, name, m, extra) => ({ ...base, id, name, ...near(m), privacy: 'full', hours: daily('00:00-24:00'), ...extra });
test('full-only filter on by default', () => {
  const rows = rankRestrooms([R('r-1', 'A', 100), R('r-2', 'B', 50, { privacy: 'partial' })], { pos: UWS, nowMs: at('2026-12-15T20:00') });
  assert.deepEqual(rows.map((r) => r.item.id), ['r-1']);
  const all = rankRestrooms([R('r-1', 'A', 100), R('r-2', 'B', 50, { privacy: 'partial' })], { pos: UWS, nowMs: at('2026-12-15T20:00'), filters: { fullOnly: false } });
  assert.deepEqual(all.map((r) => r.item.id), ['r-2', 'r-1']);
});
test('groups: open, unknown hours, closes before arrival; closed hidden', () => {
  const list = [
    R('r-1', 'Closes soon far', 1200, { hours: daily('08:00-20:10') }), // 22 min walk, closes in 10
    R('r-2', 'Unknown', 50, { hours: null }),
    R('r-3', 'Open', 600),
    R('r-4', 'Closed', 10, { hours: daily('08:00-16:00') }),
  ];
  const rows = rankRestrooms(list, { pos: UWS, nowMs: at('2026-12-15T20:00') });
  assert.deepEqual(rows.map((r) => [r.item.id, r.group]), [['r-3', 'open'], ['r-2', 'unknown'], ['r-1', 'closesBeforeArrival']]);
});
test('tie-break: walk, then rating (unrated = 3), then roomy, then name', () => {
  const list = [R('r-1', 'Zed', 100), R('r-2', 'Amy', 100), R('r-3', 'Bob', 100, { roomy: 'yes' }), R('r-4', 'Cat', 100)];
  const rows = rankRestrooms(list, { pos: UWS, nowMs: at('2026-12-15T20:00'), ratings: { 'r-1': { stars: 5 }, 'r-4': { stars: 2 } } });
  assert.deepEqual(rows.map((r) => r.item.id), ['r-1', 'r-3', 'r-2', 'r-4']);
});
test('access tag appears (R2)', () => {
  const rows = rankRestrooms([R('r-1', 'A', 100, { access: 'customers' })], { pos: UWS, nowMs: at('2026-12-15T20:00') });
  assert.ok(rows[0].tags.some((t) => t.label === 'Customers only'));
});
test('offer other restrooms when no full-privacy one within 20 min', () => {
  const rows = rankRestrooms([R('r-1', 'Far', 3000)], { pos: UWS, nowMs: at('2026-12-15T20:00') });
  assert.equal(shouldOfferOthers(rows), true);
  assert.equal(shouldOfferOthers(rankRestrooms([R('r-1', 'Near', 200)], { pos: UWS, nowMs: at('2026-12-15T20:00') })), false);
});
test('no position: still listed, walk unknown', () => {
  const rows = rankRestrooms([R('r-1', 'A', 100)], { pos: null, nowMs: at('2026-12-15T20:00') });
  assert.equal(rows[0].walk, null);
});
