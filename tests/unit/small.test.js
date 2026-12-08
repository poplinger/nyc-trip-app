import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comfortTags } from '../../src/logic/comfort.js';
import { goLink, goAction, safeUrl } from '../../src/logic/links.js';
import { fmtAge, fmtTime } from '../../src/logic/format.js';
import { parsePicksFragment, buildPicksFragment, isPicksFragment } from '../../src/logic/picks.js';
import { at } from './helpers.js';
test('comfort: order, max 3, unknown privacy is warn', () => {
  const t = comfortTags({ privacy: 'unknown', roomy: 'yes', access: 'public' }, 'restroom');
  assert.deepEqual(t.map((x) => x.label), ['Privacy unknown', 'Roomy', 'Public']); assert.equal(t[0].tone, 'warn');
  assert.ok(comfortTags({ restroomPrivacy: 'full', seating: 'comfortable', lineRisk: 'high' }, 'food').length <= 3);
  assert.deepEqual(comfortTags({ restroomPrivacy: 'full', seating: 'ok', lineRisk: 'medium' }, 'food').map((x) => x.label), ['Private restroom']);
});
test('links: walking under 15, transit at 15, no origin, https only', () => {
  const p = { id: 'r-1', lat: 40.7781, lng: -73.9817 };
  assert.match(goLink(p, 14), /travelmode=walking/); assert.match(goLink(p, 15), /travelmode=transit/);
  assert.doesNotMatch(goLink(p, 5), /origin=/);
  assert.equal(safeUrl('http://x.com'), null); assert.equal(safeUrl('javascript:alert(1)'), null); assert.equal(safeUrl('https://x.com/a'), 'https://x.com/a');
});
test('go action: in-app map only when offline and the offline map is ready', () => {
  const p = { id: 'r-1', lat: 40.7781, lng: -73.9817 };
  assert.equal(goAction('restroom', p, 5, { online: false, offlineMapReady: true }).type, 'inapp');
  assert.equal(goAction('restroom', p, 5, { online: false, offlineMapReady: false }).type, 'external');
  assert.equal(goAction('restroom', p, 5, { online: true, offlineMapReady: true }).type, 'external');
});
test('fmtAge: today, yesterday, 3 days, future clock, invalid', () => {
  const now = at('2026-12-14T20:00');
  assert.equal(fmtAge(at('2026-12-14T09:00'), now), 'data from today');
  assert.equal(fmtAge(at('2026-12-13T09:00'), now), 'data from yesterday');
  assert.equal(fmtAge(at('2026-12-11T09:00'), now), 'data from Dec 11');
  assert.equal(fmtAge(at('2026-12-15T09:00'), now), 'data from today');
  assert.equal(fmtAge(NaN, now), 'data date unknown');
});
test('fmtTime', () => { assert.equal(fmtTime(21 * 60 + 30), '9:30 PM'); assert.equal(fmtTime(0), '12 AM'); assert.equal(fmtTime(12 * 60), '12 PM'); });
test('picks: valid, unknown ids, malformed parts', () => {
  const known = new Set(['s-003', 's-007', 's-010']);
  assert.deepEqual(parsePicksFragment('#picks=yes:s-003,s-007;maybe:s-010', known), { picks: { 's-003': 'yes', 's-007': 'yes', 's-010': 'maybe' }, priority: {}, count: 3, ignored: 0 });
  const p = parsePicksFragment('#picks=yes:s-003;p1:s-003,s-010;p2:s-010,s-007;p9:s-007', known);
  assert.deepEqual(p.priority, { 's-003': 1, 's-010': 1, 's-007': 2 }); assert.equal(p.count, 3); assert.equal(p.ignored, 1);
  assert.equal(buildPicksFragment({ 's-003': 'yes' }, { 's-003': 1, 's-010': 3 }), '#picks=yes:s-003;p1:s-003;p3:s-010');
  const r = parsePicksFragment('#picks=yes:s-003,s-999,<b>;maybe;junk:s-007', known);
  assert.deepEqual(r.picks, { 's-003': 'yes' }); assert.equal(r.ignored, 4);
  assert.equal(parsePicksFragment('#/jazz').count, 0); assert.equal(isPicksFragment('#/jazz'), false);
  assert.deepEqual(parsePicksFragment(buildPicksFragment({ 's-010': 'maybe', 's-003': 'yes' })).picks, { 's-003': 'yes', 's-010': 'maybe' });
  assert.equal(parsePicksFragment('#picks=yes%3As-003', known).count, 1);
});
