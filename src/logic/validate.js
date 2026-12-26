// Validates data.json. Plain JavaScript, no dependencies, relative .js imports only,
// so the service worker can import it as a module. The schema rules live here as code.
import { inBox } from './geo.js';
import { isRange } from './nytime.js';
import { checkSplitMidnight } from './hours.js';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const enumOf = (...vals) => ({ check: (v) => vals.includes(v), msg: `must be one of ${vals.join(', ')}` });
const str = (max) => ({ check: (v) => typeof v === 'string' && v.trim().length > 0 && (!max || v.length <= max), msg: max ? `must be text up to ${max} characters` : 'must be text' });
const num = { check: (v) => typeof v === 'number' && Number.isFinite(v), msg: 'must be a number' };
const url = { check: (v) => typeof v === 'string' && /^https:\/\/[^\s]+$/.test(v), msg: 'must be an https:// link' };
const date = { check: (v) => typeof v === 'string' && DATE_RE.test(v), msg: 'must be YYYY-MM-DD' };
const local = { check: (v) => typeof v === 'string' && LOCAL_RE.test(v), msg: 'must be YYYY-MM-DDTHH:MM' };
const intRange = (a, b) => ({ check: (v) => Number.isInteger(v) && v >= a && v <= b, msg: `must be a whole number ${a} to ${b}` });
const hours = {
  check: (v) => v === null || (typeof v === 'object' && !Array.isArray(v) &&
    Object.keys(v).every((k) => DAYS.includes(k)) &&
    Object.values(v).every((list) => Array.isArray(list) && list.every(isRange))),
  msg: 'must be null or {mon..sun: ["HH:MM-HH:MM"]}',
};
const overrides = {
  check: (v) => typeof v === 'object' && v !== null && !Array.isArray(v) &&
    Object.entries(v).every(([k, list]) => DATE_RE.test(k) && Array.isArray(list) && list.every(isRange)),
  msg: 'must be {"YYYY-MM-DD": ["HH:MM-HH:MM"]}',
};
const privacy = enumOf('full', 'partial', 'unknown');
const yesNo = enumOf('yes', 'no', 'unknown');
const lmh = enumOf('low', 'medium', 'high');
const confidence = enumOf('high', 'medium', 'low');

// field: [rule, required]
export const SCHEMA = {
  restrooms: {
    prefix: 'r-',
    fields: {
      id: [str(10), true], name: [str(80), true], area: [enumOf('UWS', 'Midtown', 'Village', 'Harlem', 'Other'), true],
      lat: [num, true], lng: [num, true], privacy: [privacy, true], roomy: [yesNo, true],
      access: [enumOf('public', 'customers', 'ask'), true], hours: [hours, true], overrides: [overrides, false],
      notes: [str(140), false], source: [url, true], confidence: [confidence, true], lastChecked: [date, true],
    },
  },
  venues: {
    prefix: 'v-',
    fields: {
      id: [str(10), true], name: [str(80), true], lat: [num, true], lng: [num, true],
      seating: [enumOf('seated', 'mixed', 'standing'), true], roomySeats: [yesNo, true], standingRisk: [lmh, true],
      restroomPrivacy: [privacy, true], url: [url, true],
    },
  },
  shows: {
    prefix: 's-',
    fields: {
      id: [str(10), true], start: [local, true], end: [local, false], artist: [str(100), true], venueId: [str(10), true],
      priceRange: [str(40), false], youtube: [url, false], instagram: [url, false], tickets: [url, false],
    },
  },
  places: {
    optional: true,
    prefix: ['p-', 'c-'],
    fields: {
      id: [str(10), true], name: [str(80), true],
      category: [enumOf('show', 'art', 'food', 'shop', 'thrift', 'electronics', 'hardware', 'deco', 'lights', 'pops', 'coinstar'), true],
      area: [str(40), true], lat: [num, true], lng: [num, true], address: [str(120), true], transit: [str(120), false],
      hours: [hours, false], overrides: [overrides, false], notes: [str(400), false], url: [url, false], confidence: [confidence, true],
    },
  },
  food: {
    prefix: 'f-',
    fields: {
      id: [str(10), true], name: [str(80), true], cuisine: [str(40), true], lat: [num, true], lng: [num, true],
      price: [intRange(1, 4), true], seating: [enumOf('comfortable', 'ok', 'tight'), true], lineRisk: [lmh, true],
      restroomPrivacy: [privacy, true], hours: [hours, true], overrides: [overrides, false], why: [str(100), false],
      source: [url, true], confidence: [confidence, true],
    },
  },
};

/** Returns {ok, errors: [{table, id, field, msg}]}. */
export function validateData(d) {
  const errors = [];
  const err = (table, id, field, msg) => errors.push({ table, id, field, msg });
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { ok: false, errors: [{ table: '-', id: '-', field: '-', msg: 'not a JSON object' }] };
  if (d.schemaVersion !== 1) err('-', '-', 'schemaVersion', 'must be 1');
  if (typeof d.dataVersion !== 'string' || !d.dataVersion) err('-', '-', 'dataVersion', 'must be text');
  if (typeof d.generatedAt !== 'string' || Number.isNaN(Date.parse(d.generatedAt))) err('-', '-', 'generatedAt', 'must be an ISO time');
  const allowedTop = new Set(['schemaVersion', 'dataVersion', 'generatedAt', ...Object.keys(SCHEMA)]);
  for (const k of Object.keys(d)) if (!allowedTop.has(k)) err('-', '-', k, 'unknown top-level field');

  for (const [table, def] of Object.entries(SCHEMA)) {
    const rows = d[table];
    if (rows === undefined && def.optional) continue;
    if (!Array.isArray(rows)) { err(table, '-', '-', 'must be a list'); continue; }
    const ids = new Set();
    for (const row of rows) {
      const id = row && row.id ? row.id : '?';
      if (!row || typeof row !== 'object') { err(table, id, '-', 'row must be an object'); continue; }
      for (const k of Object.keys(row)) if (!def.fields[k]) err(table, id, k, 'unknown field');
      for (const [field, [rule, required]] of Object.entries(def.fields)) {
        const has = Object.prototype.hasOwnProperty.call(row, field) && row[field] !== undefined;
        if (!has) { if (required) err(table, id, field, 'is required'); continue; }
        if (!rule.check(row[field])) err(table, id, field, rule.msg);
      }
      if (typeof row.id === 'string') {
        const prefixes = [].concat(def.prefix);
        if (!prefixes.some((pre) => row.id.startsWith(pre))) err(table, id, 'id', `must start with ${prefixes.join(' or ')}`);
        if (ids.has(row.id)) err(table, id, 'id', 'is used twice');
        ids.add(row.id);
      }
      if ('lat' in def.fields && num.check(row.lat) && num.check(row.lng) && !inBox(row)) err(table, id, 'lat/lng', 'outside New York City');
      if (row.hours && hours.check(row.hours)) {
        try { checkSplitMidnight(row.hours); } catch (e) { err(table, id, 'hours', e.message); }
      }
    }
  }
  if (Array.isArray(d.shows) && Array.isArray(d.venues)) {
    const venueIds = new Set(d.venues.map((v) => v && v.id));
    for (const s of d.shows) {
      if (s && s.venueId && !venueIds.has(s.venueId)) err('shows', s.id, 'venueId', 'no venue with this id');
      if (s && local.check(s.start) && s.end && local.check(s.end) && s.end <= s.start) err('shows', s.id, 'end', 'must be after start');
    }
  }
  return { ok: errors.length === 0, errors };
}
