// Around me: map and list together; the user can expand either one.
import { h, tagList } from '../ui/dom.js';
import { topbar, emptyState } from './common.js';
import { aroundMe } from '../logic/aroundMe.js';
import { fmtTime } from '../logic/format.js';
import { nyParts } from '../logic/nytime.js';
import { statusText } from './restrooms.js';
import { mapHost } from '../map/map.js';
import { toPins } from './mapItems.js';
import { CATEGORY_ICON, CATEGORY_LABEL } from '../logic/comfort.js';
const ICON = { restroom: '🚻', food: '🍽', jazz: '🎷', coin: '🪙' };
function item(it) {
  const meta = it.kind === 'jazz' ? `${it.show.artist}, ${fmtTime(nyParts(it.startMs).minutes)}`
    : (it.kind === 'todo' || it.kind === 'coin') ? `${CATEGORY_LABEL[it.place.category]}. ${it.status.state === 'unknown' ? 'Hours not checked' : statusText(it.status).text}`
    : statusText(it.status).text;
  const kindPath = it.kind === 'jazz' ? 'venue' : it.kind;
  return h('li', {}, h('a', { class: `row ${it.kind}`, href: `#/place/${kindPath}/${it.place.id}` },
    h('span', { class: 'stripe' }),
    h('span', {}, h('div', { class: 'name' }, `${it.kind === 'todo' ? CATEGORY_ICON[it.place.category] : ICON[it.kind]} `, it.place.name), h('div', { class: 'meta', text: meta }), tagList(it.tags)),
    h('span', { class: 'walk' }, String(it.walk), h('small', { text: 'min walk' }))));
}
export function renderAround(state, root, actions) {
  const cats = state.filters.aroundCats;
  const view = state.filters.aroundView || 'both';
  const r = state.data ? aroundMe(state.data, { pos: state.pos, nowMs: state.now, categories: cats, fullOnly: state.filters.restroomsFullOnly }) : null;
  const toggle = (key, label) => h('button', { class: 'toggle', 'aria-pressed': String(cats[key]), onclick: () => actions.setFilter({ aroundCats: { ...cats, [key]: !cats[key] } }), text: label });
  const seg = (key, label) => h('button', { class: 'seg', 'aria-pressed': String(view === key), onclick: () => actions.setFilter({ aroundView: key }), text: label });
  const host = mapHost();
  host.setMode('around-map', `view-${view}`);
  const shown = r ? (r.items.length ? r.items : r.fallback) : [];
  if (r && !r.needLocation) host.show(toPins(shown), { pos: state.pos });
  let list;
  if (!r) list = h('p', { class: 'loading', text: 'Loading' });
  else if (r.needLocation) list = emptyState('Where are you?', 'Around me needs your location.', h('button', { class: 'btn', onclick: actions.openPicker, text: 'Set location' }));
  else if (r.items.length) list = h('ul', { class: 'list' }, r.items.map(item));
  else list = h('div', {}, h('p', { class: 'footnote', text: 'Nothing within 10 min. Nearest options:' }), h('ul', { class: 'list' }, r.fallback.map(item)));
  root.replaceChildren(
    topbar(state, actions, { title: 'Around me', back: true }),
    h('div', { class: 'around-controls' },
      h('div', { class: 'segs', role: 'group', 'aria-label': 'View' }, seg('map', 'Map'), seg('both', 'Both'), seg('list', 'List')),
      h('div', { class: 'filters' }, toggle('restroom', '🚻 Restrooms'), toggle('food', '🍽 Food'), toggle('jazz', '🎷 Jazz'), toggle('todo', '🎟 To do'), toggle('coin', '🪙 Coinstar'))),
    view !== 'list' ? host.el : null,
    view !== 'map' ? h('main', {}, list, r && r.closedNearby ? h('p', { class: 'footnote', text: `${r.closedNearby} closed nearby` }) : null) : null);
}
