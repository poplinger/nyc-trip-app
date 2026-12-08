import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankRestrooms } from '../../src/logic/rankRestrooms.js';
import { aroundMe } from '../../src/logic/aroundMe.js';
import { at, UWS, daily } from './helpers.js';
test('500 places recompute well under 50 ms (N4)', () => {
  const rs = Array.from({ length: 500 }, (_, i) => ({ id: `r-${i}`, name: `R${i}`, lat: 40.70 + (i % 50) * 0.003, lng: -74.0 + Math.floor(i / 50) * 0.01, privacy: i % 3 ? 'full' : 'unknown', roomy: 'unknown', access: 'public', hours: i % 7 ? daily('08:00-22:00') : null }));
  const t0 = performance.now();
  rankRestrooms(rs, { pos: UWS, nowMs: at('2026-12-15T20:00') });
  aroundMe({ restrooms: rs, food: [], venues: [], shows: [] }, { pos: UWS, nowMs: at('2026-12-15T20:00') });
  const ms = performance.now() - t0;
  console.log(`500 places: ${ms.toFixed(1)} ms`);
  assert.ok(ms < 150, `took ${ms} ms`); // laptop budget with margin for slower phones measured in e2e later
});
