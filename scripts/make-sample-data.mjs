// Writes data/data.json with SAMPLE data covering the edge cases. Real data comes from the Sheet (scripts/export.mjs).
import { writeFileSync } from 'node:fs';
const src = 'https://example.com/sample';
const daily = (r) => ({ mon: [r], tue: [r], wed: [r], thu: [r], fri: [r], sat: [r], sun: [r] });
const restrooms = [
  { id: 'r-001', name: 'Sample Hotel Lobby W 72nd', area: 'UWS', lat: 40.7779, lng: -73.9810, privacy: 'full', roomy: 'yes', access: 'ask', hours: daily('00:00-24:00'), notes: 'Single room past the elevators', source: src, confidence: 'high', lastChecked: '2026-12-08' },
  { id: 'r-002', name: 'Sample Bookstore Broadway', area: 'UWS', lat: 40.7745, lng: -73.9820, privacy: 'full', roomy: 'unknown', access: 'customers', hours: daily('09:00-22:00'), source: src, confidence: 'medium', lastChecked: '2026-12-08' },
  { id: 'r-003', name: 'Sample Cafe Amsterdam Ave', area: 'UWS', lat: 40.7802, lng: -73.9790, privacy: 'full', roomy: 'no', access: 'customers', hours: { mon: ['07:00-20:00'], tue: ['07:00-20:00'], wed: ['07:00-20:00'], thu: ['07:00-20:00'], fri: ['07:00-21:00'], sat: ['08:00-21:00'], sun: ['08:00-19:00'] }, overrides: { '2026-12-25': [] }, source: src, confidence: 'medium', lastChecked: '2026-12-08' },
  { id: 'r-004', name: 'Sample Park Restroom', area: 'UWS', lat: 40.7760, lng: -73.9760, privacy: 'partial', roomy: 'yes', access: 'public', hours: daily('08:00-16:00'), source: src, confidence: 'high', lastChecked: '2026-12-08' },
  { id: 'r-005', name: 'Sample Diner Late Night', area: 'Midtown', lat: 40.7605, lng: -73.9870, privacy: 'full', roomy: 'unknown', access: 'customers', hours: { mon: ['11:00-23:00'], tue: ['11:00-23:00'], wed: ['11:00-23:00'], thu: ['11:00-23:00'], fri: ['11:00-02:00'], sat: ['11:00-02:00'], sun: ['11:00-23:00'] }, source: src, confidence: 'low', lastChecked: '2026-12-08' },
  { id: 'r-006', name: 'Sample Food Hall Midtown', area: 'Midtown', lat: 40.7540, lng: -73.9840, privacy: 'unknown', roomy: 'unknown', access: 'public', hours: null, source: src, confidence: 'low', lastChecked: '2026-12-08' },
  { id: 'r-007', name: 'Sample Village Hotel', area: 'Village', lat: 40.7350, lng: -74.0010, privacy: 'full', roomy: 'yes', access: 'ask', hours: daily('00:00-24:00'), source: src, confidence: 'high', lastChecked: '2026-12-08' },
  { id: 'r-008', name: 'Sample Harlem Library', area: 'Harlem', lat: 40.8090, lng: -73.9470, privacy: 'full', roomy: 'yes', access: 'public', hours: { mon: ['10:00-18:00'], tue: ['10:00-20:00'], wed: ['10:00-20:00'], thu: ['10:00-20:00'], fri: ['10:00-18:00'], sat: ['10:00-17:00'], sun: [] }, overrides: { '2026-12-24': ['10:00-14:00'], '2026-12-25': [], '2027-01-01': [] }, source: src, confidence: 'high', lastChecked: '2026-12-08' },
];
const venues = [
  { id: 'v-001', name: 'Sample Club Midtown', lat: 40.7590, lng: -73.9897, seating: 'seated', roomySeats: 'yes', standingRisk: 'low', restroomPrivacy: 'partial', url: src },
  { id: 'v-002', name: 'Sample Hall Columbus Circle', lat: 40.7686, lng: -73.9832, seating: 'seated', roomySeats: 'yes', standingRisk: 'low', restroomPrivacy: 'full', url: src },
  { id: 'v-003', name: 'Sample Basement Village', lat: 40.7344, lng: -74.0027, seating: 'mixed', roomySeats: 'no', standingRisk: 'high', restroomPrivacy: 'unknown', url: src },
  { id: 'v-004', name: 'Sample Room Harlem', lat: 40.8047, lng: -73.9526, seating: 'seated', roomySeats: 'unknown', standingRisk: 'medium', restroomPrivacy: 'full', url: src },
  { id: 'v-005', name: 'Sample Lounge UWS', lat: 40.7790, lng: -73.9800, seating: 'seated', roomySeats: 'yes', standingRisk: 'low', restroomPrivacy: 'full', url: src },
];
const shows = [];
let n = 1;
const days = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-24', '2026-12-31'];
const sets = [['v-001', '19:30', 'Sample Big Band'], ['v-001', '21:30', 'Sample Big Band (late set)'], ['v-002', '20:00', 'Sample Holiday Orchestra'], ['v-003', '22:30', 'Sample Late Trio'], ['v-004', '20:30', 'Sample Organ Quartet'], ['v-005', '19:00', 'Sample Piano Duo']];
const yt = 'https://www.youtube.com/results?search_query=jazz';
for (const d of days) for (const [venueId, t, artist] of sets) {
  const show = { id: `s-${String(n++).padStart(3, '0')}`, start: `${d}T${t}`, artist, venueId, priceRange: '$35-$60', youtube: yt, tickets: src };
  if (venueId === 'v-003') show.end = `${d}T23:59`;
  shows.push(show);
}
// a set after midnight, stored on its real calendar date
shows.push({ id: `s-${String(n++).padStart(3, '0')}`, start: '2026-12-14T00:30', artist: 'Sample After-Hours Jam', venueId: 'v-003', youtube: yt });
const food = [
  { id: 'f-001', name: 'Sample Greek Taverna UWS', cuisine: 'Greek', lat: 40.7795, lng: -73.9805, price: 2, seating: 'comfortable', lineRisk: 'low', restroomPrivacy: 'full', hours: daily('11:00-23:00'), why: 'Roomy booths, near home', source: src, confidence: 'medium' },
  { id: 'f-002', name: 'Sample Levantine Grill', cuisine: 'Levantine', lat: 40.7600, lng: -73.9880, price: 2, seating: 'ok', lineRisk: 'medium', restroomPrivacy: 'unknown', hours: { mon: ['11:00-22:00'], tue: ['11:00-22:00'], wed: ['11:00-22:00'], thu: ['11:00-22:00'], fri: ['11:00-01:00'], sat: ['11:00-01:00'], sun: ['12:00-22:00'] }, why: 'Two blocks from the Midtown club', source: src, confidence: 'medium' },
  { id: 'f-003', name: 'Sample Romanian Kitchen', cuisine: 'Romanian', lat: 40.7350, lng: -74.0000, price: 2, seating: 'comfortable', lineRisk: 'low', restroomPrivacy: 'full', hours: daily('17:00-23:00'), overrides: { '2026-12-25': [] }, why: 'Before a Village late set', source: src, confidence: 'low' },
  { id: 'f-004', name: 'Sample Pizza Counter', cuisine: 'Pizza', lat: 40.7770, lng: -73.9815, price: 1, seating: 'tight', lineRisk: 'high', restroomPrivacy: 'partial', hours: daily('11:00-02:00'), source: src, confidence: 'medium' },
];
const data = { schemaVersion: 1, dataVersion: 'sample-1', generatedAt: new Date('2026-12-08T18:00:00Z').toISOString(), restrooms, venues, shows, food };
writeFileSync('data/data.json', JSON.stringify(data, null, 1));
console.log('sample data:', restrooms.length, 'restrooms,', venues.length, 'venues,', shows.length, 'shows,', food.length, 'food');
