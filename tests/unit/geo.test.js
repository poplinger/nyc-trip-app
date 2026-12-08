import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceM, walkMin, transitMin, radiusM, inBox } from '../../src/logic/geo.js';
import { UWS } from './helpers.js';
const LC = { lat: 40.7725, lng: -73.9835 }, BIRDLAND = { lat: 40.7590, lng: -73.9897 }, VANGUARD = { lat: 40.7360, lng: -74.0017 };
test('zero distance is 1 minute', () => assert.equal(walkMin(UWS, UWS), 1));
test('design table examples (4.1)', () => {
  assert.equal(Math.round(distanceM(UWS, LC)), 641); assert.equal(walkMin(UWS, LC), 10); assert.equal(transitMin(UWS, LC), 10);
  assert.equal(Math.round(distanceM(UWS, BIRDLAND)), 2228); assert.equal(walkMin(UWS, BIRDLAND), 34); assert.equal(transitMin(UWS, BIRDLAND), 15);
  assert.equal(walkMin(UWS, VANGUARD), 75); assert.equal(transitMin(UWS, VANGUARD), 23);
});
test('10-minute radius is 667 m straight line', () => assert.equal(Math.round(radiusM(10)), 667));
test('radius edge: 666 m is 10 min, 668 m is 11 min', () => {
  const north = (m) => ({ lat: UWS.lat + m / 111195, lng: UWS.lng });
  assert.equal(walkMin(UWS, north(666)), 10); assert.equal(walkMin(UWS, north(668)), 11);
});
test('NYC box', () => { assert.ok(inBox(UWS)); assert.ok(!inBox({ lat: 32.08, lng: 34.78 })); });
