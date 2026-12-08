import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jazzTonight, tonightVenues, isActiveShow } from '../../src/logic/jazzTonight.js';
import { at, UWS } from './helpers.js';
const V = { 'v-1': { id: 'v-1', name: 'Near', lat: 40.7790, lng: -73.9800, seating: 'seated', roomySeats: 'yes', standingRisk: 'low', restroomPrivacy: 'full' },
            'v-2': { id: 'v-2', name: 'Far', lat: 40.8800, lng: -73.9000, seating: 'standing', roomySeats: 'no', standingRisk: 'high', restroomPrivacy: 'unknown' } };
const S = (id, start, venueId = 'v-1', extra = {}) => ({ id, start, artist: id, venueId, ...extra });
const shows = [S('s-1', '2026-12-15T22:00'), S('s-2', '2026-12-15T21:00'), S('s-3', '2026-12-15T23:00'), S('s-4', '2026-12-15T23:30'),
  S('s-5', '2026-12-15T23:45'), S('s-6', '2026-12-15T22:15', 'v-2'), S('s-7', '2026-12-16T00:30'), S('s-8', '2026-12-16T20:00')];
test('sections in order; picks from the phone', () => {
  const r = jazzTonight(shows, V, { pos: UWS, nowMs: at('2026-12-15T21:00'), picks: { 's-1': 'yes', 's-3': 'maybe', 's-2': 'yes' } });
  assert.deepEqual(r.picks.map((c) => c.show.id), ['s-2', 's-1']);
  assert.deepEqual(r.maybes.map((c) => c.show.id), ['s-3']);
});
test('extras: max 3, within 30 min transit, by start', () => {
  const r = jazzTonight(shows, V, { pos: UWS, nowMs: at('2026-12-15T21:00'), picks: {} });
  assert.equal(r.extras.length, 3);
  assert.ok(!r.extras.some((c) => c.show.id === 's-6')); // far venue filtered
  assert.deepEqual(r.extras.map((c) => c.show.id), ['s-2', 's-1', 's-3']);
});
test('no position: first 3 extras, distance unknown', () => {
  const r = jazzTonight(shows, V, { pos: null, nowMs: at('2026-12-15T21:00') });
  assert.equal(r.extrasDistanceUnknown, true); assert.equal(r.extras.length, 3); assert.equal(r.extras[0].walk, null);
});
test('12:30 AM set belongs to the previous night', () => {
  const r = jazzTonight(shows, V, { pos: UWS, nowMs: at('2026-12-15T23:59'), picks: { 's-7': 'yes' } });
  assert.deepEqual(r.picks.map((c) => c.show.id), ['s-7']);
  const tomorrow = jazzTonight(shows, V, { pos: UWS, nowMs: at('2026-12-16T05:00'), picks: { 's-7': 'yes' } });
  assert.equal(tomorrow.picks.length, 0);
});
test('in progress at 45 min, gone at 61 min; optional end respected', () => {
  assert.equal(isActiveShow(S('x', '2026-12-15T21:00'), at('2026-12-15T21:45')), true);
  assert.equal(isActiveShow(S('x', '2026-12-15T21:00'), at('2026-12-15T22:01')), false);
  assert.equal(isActiveShow(S('x', '2026-12-15T21:00', 'v-1', { end: '2026-12-15T21:40' }), at('2026-12-15T21:15')), false);
  const r = jazzTonight([S('s-9', '2026-12-15T21:00')], V, { pos: UWS, nowMs: at('2026-12-15T21:45'), picks: { 's-9': 'yes' } });
  assert.equal(r.picks[0].status, 'in_progress'); assert.equal(r.picks[0].startedAgo, 45);
});
test('window rolls over at 4 AM without reload', () => {
  const late = S('s-10', '2026-12-16T03:30');
  assert.equal(jazzTonight([late], V, { pos: UWS, nowMs: at('2026-12-16T03:00'), picks: { 's-10': 'yes' } }).picks.length, 1);
  assert.equal(jazzTonight([S('s-11', '2026-12-16T20:00')], V, { pos: UWS, nowMs: at('2026-12-16T03:59'), picks: { 's-11': 'yes' } }).picks.length, 0);
  assert.equal(jazzTonight([S('s-11', '2026-12-16T20:00')], V, { pos: UWS, nowMs: at('2026-12-16T04:01'), picks: { 's-11': 'yes' } }).picks.length, 1);
});
test('tonightVenues: one row per venue, earliest still-active set, same rule as Jazz Tonight', () => {
  const rows = tonightVenues(shows, V, at('2026-12-15T21:45'));
  const near = rows.find((r) => r.venue.id === 'v-1');
  assert.equal(rows.filter((r) => r.venue.id === 'v-1').length, 1);
  assert.equal(near.show.id, 's-2'); // started 45 min ago, still active
  assert.equal(tonightVenues(shows, V, at('2026-12-15T22:05')).find((r) => r.venue.id === 'v-1').show.id, 's-1');
});
test('links are https only', () => {
  const r = jazzTonight([S('s-1', '2026-12-15T22:00', 'v-1', { youtube: 'http://bad', instagram: 'https://instagram.com/x' })], V, { pos: UWS, nowMs: at('2026-12-15T21:00') });
  assert.equal(r.extras[0].links.youtube, null); assert.equal(r.extras[0].links.instagram, 'https://instagram.com/x');
});

test('priority sorts before start time, in picks and extras', () => {
  const r = jazzTonight(shows, V, { pos: UWS, nowMs: at('2026-12-15T21:00'), picks: { 's-1': 'yes', 's-2': 'yes' }, priority: { 's-1': 1, 's-4': 1 } });
  assert.deepEqual(r.picks.map((c) => c.show.id), ['s-1', 's-2']); // s-1 (22:00, must see) before s-2 (21:00, no priority)
  assert.equal(r.extras[0].show.id, 's-4'); assert.equal(r.extras[0].priority, 1);
});
