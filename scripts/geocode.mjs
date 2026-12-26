// Geocodes data/places-input.json into data/places-geo.json (runs in GitHub Actions, which can reach the web).
// US Census geocoder first (address-level, free); OpenStreetMap Nominatim as a fallback (1 request per second).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const input = JSON.parse(readFileSync('data/places-input.json', 'utf8'));
const out = existsSync('data/places-geo.json') ? JSON.parse(readFileSync('data/places-geo.json', 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function census(addr) {
  const u = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(addr)}&benchmark=Public_AR_Current&format=json`;
  const j = await (await fetch(u)).json();
  const m = j.result?.addressMatches?.[0];
  return m ? { lat: m.coordinates.y, lng: m.coordinates.x, matched: m.matchedAddress, via: 'census' } : null;
}
async function nominatim(q) {
  const u = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(q)}`;
  const j = await (await fetch(u, { headers: { 'User-Agent': 'nyc-trip-app (github.com/poplinger/nyc-trip-app)' } })).json();
  await sleep(1100);
  return j[0] ? { lat: Number(j[0].lat), lng: Number(j[0].lon), matched: j[0].display_name, via: 'nominatim' } : null;
}
for (const p of input) {
  if (out[p.id] && out[p.id].address === p.address) continue;
  let r = null;
  try { r = await census(p.address); } catch (e) { console.log('census error', p.id, e.message); }
  if (!r) { try { r = await nominatim(p.address); } catch (e) { console.log('nominatim error', p.id, e.message); } }
  if (!r) { try { r = await nominatim(`${p.name.replace(/^Coinstar: /, '')}, ${p.address}`); } catch { /* ignore */ } }
  out[p.id] = r ? { address: p.address, ...r } : { address: p.address, error: 'not found' };
  console.log(p.id, r ? `${r.lat.toFixed(5)},${r.lng.toFixed(5)} ${r.via} ${r.matched}` : 'NOT FOUND');
}
writeFileSync('data/places-geo.json', JSON.stringify(out, null, 1));
