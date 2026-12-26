// Builds the published data/data.json from the place list and its geocodes (plus the Sheet tables when filled).
import { readFileSync, writeFileSync } from 'node:fs';
import { parseHoursText, parseOverridesText } from '../src/logic/hours.js';
import { validateData } from '../src/logic/validate.js';
import { inBox } from '../src/logic/geo.js';
const input = JSON.parse(readFileSync('data/places-input.json', 'utf8'));
const geo = JSON.parse(readFileSync('data/places-geo.json', 'utf8'));
const places = [], missing = [];
for (const p of input) {
  const g = geo[p.id];
  if (!g || g.error || !inBox(g)) { missing.push(p.id + ' ' + p.name); continue; }
  const rec = { id: p.id, name: p.name, category: p.category, area: p.area, lat: +g.lat.toFixed(6), lng: +g.lng.toFixed(6), address: p.address.replace(/, New York, NY \d{5}$/, ''), confidence: p.confidence };
  if (p.transit) rec.transit = p.transit;
  if (p.notes) rec.notes = p.notes;
  if (p.hours) rec.hours = parseHoursText(p.hours);
  if (p.overrides) rec.overrides = parseOverridesText(p.overrides);
  places.push(rec);
}
const version = process.argv[2] || new Date().toISOString().slice(0, 10) + '.1';
const data = { schemaVersion: 1, dataVersion: version, generatedAt: new Date().toISOString(), restrooms: [], venues: [], shows: [], food: [], places };
const v = validateData(data);
if (!v.ok) { console.error(v.errors); process.exit(1); }
writeFileSync('data/data.json', JSON.stringify(data, null, 1));
console.log(`data.json ${version}: ${places.length} places`); if (missing.length) console.log('MISSING:', missing.join('; '));
