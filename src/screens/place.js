import { h, tagList } from '../ui/dom.js';
import { topbar, emptyState } from './common.js';
import { comfortTags } from '../logic/comfort.js';
import { walkMin } from '../logic/geo.js';
import { openStatus } from '../logic/nytime.js';
import { goAction } from '../logic/links.js';
import { statusText } from './restrooms.js';
import { mapHost } from '../map/map.js';
import { toPins } from './mapItems.js';
const TABLE = { restroom: 'restrooms', food: 'food', venue: 'venues', todo: 'places', coin: 'places' };
export function renderPlace(state, root, actions, { kind, id, map }) {
  const place = state.data && (state.data[TABLE[kind]] || []).find((p) => p.id === id);
  if (!place) { root.replaceChildren(topbar(state, actions, { back: true }), h('main', {}, emptyState('Place not found', 'It may have been removed in a data update.'))); return; }
  if (map) { // offline "Go": the app's own map centered on the destination, with the user's position
    const host = mapHost(); host.setMode('full-map');
    host.show(toPins([{ kind: kind === 'venue' ? 'jazz' : kind, place, status: { state: 'unknown' }, show: { artist: '' }, startMs: 0, walk: null }]).map((p) => ({ ...p, meta: 'Destination', href: `#/place/${kind}/${id}` })), { pos: state.pos, focus: place });
    root.replaceChildren(topbar(state, actions, { title: place.name, back: true }), host.el, h('p', { class: 'map-note', text: 'Offline: walking directions need signal. Google Maps opens when you are back online.' }));
    return;
  }
  const walk = state.pos ? walkMin(state.pos, place) : null;
  const status = 'hours' in place || kind === 'todo' || kind === 'coin' ? openStatus(place.hours ?? null, place.overrides, state.now) : null;
  const go = goAction(kind, place, walk, { online: state.online, offlineMapReady: state.offlineMap === 'ready' });
  const rating = state.ratings[id] || {};
  const facts = [];
  if (status) facts.push(['Now', status.state === 'unknown' ? 'Hours not checked' : statusText(status).text]);
  if (place.address) facts.push(['Where', place.address]);
  if (place.transit) facts.push(['Get there', place.transit]);
  if (walk != null) facts.push(['Walk', `${walk} min`]);
  if (place.access) facts.push(['Access', { public: 'Public', customers: 'Customers only', ask: 'Ask staff' }[place.access]]);
  if (place.cuisine) facts.push(['Food', place.cuisine]);
  if (place.why) facts.push(['Why', place.why]);
  const note = h('textarea', { 'aria-label': 'Your note', placeholder: 'Your note (stays on this phone)', maxlength: '140' });
  note.value = rating.note || '';
  note.addEventListener('change', () => actions.rate(id, { ...rating, note: note.value }));
  root.replaceChildren(
    topbar(state, actions, { back: true }),
    h('main', { class: 'place' },
      h('h2', { text: place.name }),
      tagList(comfortTags(place, kind)),
      h('a', { class: 'btn go big-go', href: go.type === 'external' ? go.url : go.route, target: go.type === 'external' ? '_blank' : null, rel: 'noopener noreferrer', text: walk != null && walk < 15 ? `Go, ${walk} min walk` : 'Go' }),
      h('ul', { class: 'facts' }, facts.map(([k, v]) => h('li', {}, h('span', { text: k }), h('span', { text: v })))),
      place.notes ? h('p', { class: 'notes', text: place.notes }) : null,
      h('h3', { class: 'section-title', text: 'Your rating' }),
      h('div', { class: 'stars' }, [1, 2, 3, 4, 5].map((n) => h('button', { 'aria-label': `${n} stars`, 'aria-pressed': String(rating.stars === n), onclick: () => actions.rate(id, { ...rating, stars: n }), text: String(n) }))),
      note));
}
