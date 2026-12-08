import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nyParts, nyLocalToMs, openStatus, parseRange, nextFourAm, weekdayOf } from '../../src/logic/nytime.js';
import { at, daily } from './helpers.js';

test('nyLocalToMs round trip, winter and summer offsets', () => {
  assert.equal(new Date(at('2026-12-13T21:00')).toISOString(), '2026-12-14T02:00:00.000Z');
  assert.equal(new Date(at('2026-07-04T12:00')).toISOString(), '2026-07-04T16:00:00.000Z');
  const p = nyParts(at('2026-12-31T23:30')); assert.equal(p.date, '2026-12-31'); assert.equal(p.minutes, 23 * 60 + 30);
});
test('daylight-saving day (March 8, 2026)', () => {
  assert.equal(new Date(at('2026-03-08T01:30')).toISOString(), '2026-03-08T06:30:00.000Z');
  assert.equal(new Date(at('2026-03-08T03:30')).toISOString(), '2026-03-08T07:30:00.000Z');
});
test('weekday of a date', () => { assert.equal(weekdayOf('2026-12-25'), 'fri'); assert.equal(weekdayOf('2026-12-12'), 'sat'); });
test('parseRange', () => {
  assert.deepEqual(parseRange('18:00-02:00'), { start: 1080, end: 120, overnight: true });
  assert.deepEqual(parseRange('00:00-24:00'), { start: 0, end: 1440, overnight: false });
  assert.throws(() => parseRange('25:00-26:00'));
});
// Design table 4.2. Dec 11 2026 is a Friday, Dec 12 a Saturday.
const fri = { fri: ['18:00-02:00'] };
test('Fri 18:00-02:00 at Sat 1:15 AM: open, closes in 45', () => assert.deepEqual(openStatus(fri, null, at('2026-12-12T01:15')), { state: 'open', closesInMin: 45 }));
test('Sat 1:31 AM: closing soon, closes in 29', () => assert.deepEqual(openStatus(fri, null, at('2026-12-12T01:31')), { state: 'closing_soon', closesInMin: 29 }));
test('Sat 2:00 AM: closed', () => assert.equal(openStatus(fri, null, at('2026-12-12T02:00')).state, 'closed'));
test('holiday override closes Dec 25', () => assert.equal(openStatus(daily('08:00-16:00'), { '2026-12-25': [] }, at('2026-12-25T11:00')).state, 'closed'));
test('null hours: unknown', () => assert.deepEqual(openStatus(null, null, at('2026-12-15T12:00')), { state: 'unknown' }));
test('24-hour days join across midnight', () => {
  const s = openStatus({ sat: ['00:00-24:00'], sun: ['00:00-24:00'], mon: ['00:00-24:00'] }, null, at('2026-12-13T23:50'));
  assert.equal(s.state, 'open'); assert.ok(s.closesInMin > 30);
});
test('Dec 24 evening range carries into a closed Dec 25', () => {
  assert.deepEqual(openStatus({ thu: ['18:00-02:00'] }, { '2026-12-25': [] }, at('2026-12-25T01:00')), { state: 'open', closesInMin: 60 });
});
test('opensInMin looks across a closed holiday (48 h)', () => {
  const s = openStatus(daily('08:00-16:00'), { '2026-12-25': [] }, at('2026-12-24T20:00'));
  assert.equal(s.state, 'closed'); assert.equal(s.opensInMin, 36 * 60);
});
test('phone time zone does not matter (Israel)', () => {
  const before = process.env.TZ; process.env.TZ = 'Asia/Jerusalem';
  try { assert.deepEqual(openStatus(fri, null, at('2026-12-12T01:31')), { state: 'closing_soon', closesInMin: 29 }); }
  finally { process.env.TZ = before; }
});
test('next 4 AM before and after 4 AM', () => {
  assert.equal(nextFourAm(at('2026-12-15T21:00')), at('2026-12-16T04:00'));
  assert.equal(nextFourAm(at('2026-12-16T01:00')), at('2026-12-16T04:00'));
  assert.equal(nextFourAm(at('2026-12-16T04:00')), at('2026-12-17T04:00'));
});
