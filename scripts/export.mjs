// Turns a Sheet export into data/data.json. Nothing is written if any row fails validation.
// Input: a JSON file {restrooms: [[header...], [row...]], venues: [...], shows: [...], food: [...]}
//   (Claude fills it from the Google Sheet with the Sheets connector.)
// Usage: node scripts/export.mjs sheet.json DATA_VERSION [--out data/data.json]
// Prints the private picks link fragment built from the shows "leaning" column (never written to the repo).
import { readFileSync, writeFileSync } from 'node:fs';
import { parseHoursText, parseOverridesText } from '../src/logic/hours.js';
import { validateData, SCHEMA } from '../src/logic/validate.js';
import { buildPicksFragment } from '../src/logic/picks.js';

const NUMERIC = new Set(['lat', 'lng', 'price']);
const DROP = new Set(['private_notes', 'leaning', 'priority']);

export function sheetToData(sheet, dataVersion, now = new Date()) {
  const problems = [];
  const picks = {};
  const priority = {};
  const out = { schemaVersion: 1, dataVersion, generatedAt: now.toISOString() };
  for (const table of Object.keys(SCHEMA)) {
    const [header = [], ...rows] = sheet[table] || [];
    const keys = header.map((h) => String(h).trim());
    out[table] = [];
    rows.forEach((cells, i) => {
      if (!cells || cells.every((c) => String(c ?? '').trim() === '')) return; // blank row
      const rec = {};
      keys.forEach((k, j) => {
        const raw = cells[j] === undefined || cells[j] === null ? '' : String(cells[j]).trim();
        const showId = table === 'shows' ? String(cells[keys.indexOf('id')] ?? '').trim() : '';
        if (k === 'leaning' && showId && (raw === 'yes' || raw === 'maybe')) picks[showId] = raw;
        if (k === 'priority' && showId && ['1', '2', '3'].includes(raw)) priority[showId] = Number(raw);
        if (!k || DROP.has(k) || raw === '') return;
        try {
          if (k === 'hours') rec.hours = parseHoursText(raw);
          else if (k === 'overrides') { const o = parseOverridesText(raw); if (o) rec.overrides = o; }
          else if (NUMERIC.has(k)) rec[k] = Number(raw);
          else rec[k] = raw;
        } catch (e) {
          problems.push({ table, id: rec.id || `row ${i + 2}`, field: k, msg: e.message });
        }
      });
      if (keys.includes('hours') && !('hours' in rec) && !problems.some((p) => p.table === table && p.id === rec.id && p.field === 'hours')) rec.hours = null;
      out[table].push(rec);
    });
  }
  const v = validateData(out);
  return { data: out, errors: [...problems, ...v.errors], picksFragment: buildPicksFragment(picks, priority), picksCount: new Set([...Object.keys(picks), ...Object.keys(priority)]).size };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, version] = process.argv.slice(2);
  const outIdx = process.argv.indexOf('--out');
  const outPath = outIdx > 0 ? process.argv[outIdx + 1] : 'data/data.json';
  if (!file || !version) { console.error('Usage: node scripts/export.mjs sheet.json DATA_VERSION [--out path]'); process.exit(2); }
  const { data, errors, picksFragment, picksCount } = sheetToData(JSON.parse(readFileSync(file, 'utf8')), version);
  if (errors.length) {
    console.error(`Export refused: ${errors.length} problem(s)`);
    for (const e of errors) console.error(`  ${e.table} ${e.id} ${e.field}: ${e.msg}`);
    process.exit(1);
  }
  writeFileSync(outPath, JSON.stringify(data, null, 1));
  console.log(`Wrote ${outPath}: ${data.restrooms.length} restrooms, ${data.venues.length} venues, ${data.shows.length} shows, ${data.food.length} food`);
  console.log(`Private picks (${picksCount}): ${picksFragment}`);
}
