import { h, tagList } from '../ui/dom.js';
import { topbar, emptyState } from './common.js';
import { aroundMe } from '../logic/aroundMe.js';
import { fmtTime } from '../logic/format.js';
import { nyParts } from '../logic/nytime.js';
import { statusText } from './restrooms.js';
const ICON = { restroom: '🚻', food: '🍽', jazz: '🎷' };
function item(it) {
  let meta;
  if (it.kind === 'jazz') meta = `${it.show.artist}, ${fmtTime(nyParts(it.startMs).minutes)}`;
  else meta = statusText(it.status).text;
  const kindPath = it.kind === 'jazz' ? 'venue' : it.kind;
  return h('li', {}, h('a', { class: `row ${it.kind}`, href: `#/place/${kindPath}/${it.place.id}` },
    h('span', { class: 'stripe' }),
    h('span', {}, h('div', { class: 'name' }, `${ICON[it.kind]} `, it.place.name), h('div', { class: 'meta', text: meta }), tagList(it.tags)),
    h('span', { class: 'walk' }, String(it.walk), h('small', { text: 'min walk' }))));
}
export function renderAround(state, root, actions) {
  const cats = state.filters.aroundCats;
  const r = state.data ? aroundMe(state.data, { pos: state.pos, nowMs: state.now, categories: cats, fullOnly: state.filters.restroomsFullOnly }) : null;
  const toggle = (key, label) => h('button', { class: 'toggle', 'aria-pressed': String(cats[key]), onclick: () => actions.setFilter({ aroundCats: { ...cats, [key]: !cats[key] } }), text: label });
  let body;
  if (!r) body = h('p', { class: 'loading', text: 'Loading' });
  else if (r.needLocation) body = emptyState('Where are you?', 'Around me needs your location.', h('button', { class: 'btn', onclick: actions.openPicker, text: 'Set location' }));
  else if (r.items.length) body = h('ul', { class: 'list' }, r.items.map(item));
  else body = h('div', {}, h('p', { class: 'footnote', text: 'Nothing within 10 min. Nearest options:' }), h('ul', { class: 'list' }, r.fallback.map(item)));
  root.replaceChildren(
    topbar(state, actions, { title: 'Around me', back: true }),
    h('main', {},
      h('div', { class: 'filters' }, toggle('restroom', '🚻 Restrooms'), toggle('food', '🍽 Food'), toggle('jazz', '🎷 Jazz')),
      body,
      r && r.closedNearby ? h('p', { class: 'footnote', text: `${r.closedNearby} closed nearby` }) : null));
}
