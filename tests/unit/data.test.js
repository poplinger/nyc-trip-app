import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateData } from '../../src/logic/validate.js';
import { parseHoursText, parseOverridesText } from '../../src/logic/hours.js';
import { sheetToData } from '../../scripts/export.mjs';
const sample = () => JSON.parse(readFileSync(new URL('../../data/sample.json', import.meta.url)));
test('sample data is valid', () => assert.deepEqual(validateData(sample()).errors, []));
test('each rule rejects a bad row', () => {
  const cases = [
    (d) => { d.restrooms[0].privacy = 'maybe'; }, (d) => { d.restrooms[0].lat = 32.1; }, (d) => { d.restrooms[0].source = 'http://x'; },
    (d) => { delete d.restrooms[0].name; }, (d) => { d.restrooms[1].id = d.restrooms[0].id; }, (d) => { d.restrooms[0].id = 'x-1'; },
    (d) => { d.shows[0].venueId = 'v-999'; }, (d) => { d.shows[0].start = '2026-12-12 19:30'; }, (d) => { d.food[0].price = 7; },
    (d) => { d.restrooms[0].hours = { mon: ['9-5'] }; }, (d) => { d.schemaVersion = 2; }, (d) => { d.shows[0].end = '2026-12-12T18:00'; },
  ];
  for (const mutate of cases) { const d = sample(); mutate(d); assert.equal(validateData(d).ok, false, mutate.toString()); }
});
test('unknown fields rejected (privacy guard)', () => {
  const d = sample(); d.shows[0].leaning = 'yes'; assert.equal(validateData(d).ok, false);
  const e = sample(); e.restrooms[0].private_notes = 'x'; assert.equal(validateData(e).ok, false);
  assert.equal(validateData('<html>login</html>').ok, false);
});
test('hours text parsing', () => {
  assert.deepEqual(parseHoursText('mon-thu 11:00-23:00; fri-sat 11:00-02:00; sun closed'), { mon: ['11:00-23:00'], tue: ['11:00-23:00'], wed: ['11:00-23:00'], thu: ['11:00-23:00'], fri: ['11:00-02:00'], sat: ['11:00-02:00'], sun: [] });
  assert.equal(parseHoursText('unknown'), null); assert.equal(parseHoursText(''), null);
  assert.deepEqual(parseHoursText('daily 08:00-16:00').wed, ['08:00-16:00']);
  assert.deepEqual(parseHoursText('sat-mon 10:00-12:00').sun, ['10:00-12:00']);
  assert.throws(() => parseHoursText('mon 9-5'), /Bad time range/);
  assert.throws(() => parseHoursText('mon 10:00-12:00; mon-tue closed'), /twice/);
});
test('split midnight ranges rejected, single overnight and 24-hour accepted', () => {
  assert.throws(() => parseHoursText('fri 18:00-24:00; sat 00:00-02:00'), /one range on fri/);
  assert.doesNotThrow(() => parseHoursText('fri 18:00-02:00'));
  assert.doesNotThrow(() => parseHoursText('daily 00:00-24:00'));
});
test('overrides text', () => assert.deepEqual(parseOverridesText('2026-12-25 closed; 2026-12-24 10:00-16:00'), { '2026-12-25': [], '2026-12-24': ['10:00-16:00'] }));
test('export: drops private columns, builds picks link, refuses bad rows', () => {
  const sheet = {
    restrooms: [['id', 'name', 'area', 'lat', 'lng', 'privacy', 'roomy', 'access', 'hours', 'overrides', 'notes', 'source', 'confidence', 'lastChecked', 'private_notes'],
      ['r-001', 'A', 'UWS', '40.778', '-73.981', 'full', 'yes', 'ask', 'daily 00:00-24:00', '', '', 'https://x.com', 'high', '2026-12-08', 'secret']],
    venues: [['id', 'name', 'lat', 'lng', 'seating', 'roomySeats', 'standingRisk', 'restroomPrivacy', 'url'], ['v-001', 'Club', '40.759', '-73.989', 'seated', 'yes', 'low', 'full', 'https://x.com']],
    shows: [['id', 'start', 'end', 'artist', 'venueId', 'priceRange', 'youtube', 'instagram', 'tickets', 'leaning', 'priority', 'private_notes'],
      ['s-001', '2026-12-15T21:00', '', 'Band', 'v-001', '', '', '', '', 'yes', '1', ''], ['s-002', '2026-12-15T23:00', '', 'Trio', 'v-001', '', '', '', '', 'maybe', '', '']],
    food: [['id', 'name', 'cuisine', 'lat', 'lng', 'price', 'seating', 'lineRisk', 'restroomPrivacy', 'hours', 'overrides', 'why', 'source', 'confidence']],
  };
  const r = sheetToData(sheet, 't-1');
  assert.deepEqual(r.errors, []);
  assert.equal(JSON.stringify(r.data).includes('secret'), false); assert.equal(JSON.stringify(r.data).includes('leaning'), false);
  assert.equal(r.picksFragment, '#picks=yes:s-001;maybe:s-002;p1:s-001'); assert.equal(JSON.stringify(r.data).includes('priority'), false);
  sheet.restrooms[1][8] = 'fri 18:00-24:00; sat 00:00-02:00';
  assert.ok(sheetToData(sheet, 't-1').errors.some((e) => e.field === 'hours'));
});
test('places: optional table, two id prefixes, categories checked', () => {
  const d = sample(); delete d.places; assert.equal(validateData(d).ok, true);
  const e = sample(); e.places[0].category = 'casino'; assert.equal(validateData(e).ok, false);
  const f = sample(); f.places[0].id = 'x-9'; assert.equal(validateData(f).ok, false);
});
test('published data.json is valid and has no sample rows', () => {
  const d = JSON.parse(readFileSync(new URL('../../data/data.json', import.meta.url)));
  assert.deepEqual(validateData(d).errors, []);
  assert.equal(JSON.stringify(d).includes('Sample'), false);
});
