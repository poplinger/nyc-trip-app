// Things to do (and Coinstar machines), grouped by area, nearest area first.
import { h, tagList } from '../ui/dom.js';
import { topbar, emptyState } from './common.js';
import { arrivalInfo } from '../logic/rankRestrooms.js';
import { placeKind } from '../logic/aroundMe.js';
import { CATEGORY_ICON, CATEGORY_LABEL, comfortTags } from '../logic/comfort.js';
import { statusText } from './restrooms.js';
import { transitMin } from '../logic/geo.js';
export function renderTodo(state, root, actions) {
  const tab = state.filters.todoTab || 'todo';
  const seg = (key, label) => h('button', { class: 'seg', 'aria-pressed': String(tab === key), onclick: () => actions.setFilter({ todoTab: key }), text: label });
  const places = (state.data?.places || []).filter((p) => placeKind(p) === tab);
  const rows = places.map((p) => ({ p, ...arrivalInfo(p, state.pos, state.now) }));
  const byArea = new Map();
  for (const r of rows) { if (!byArea.has(r.p.area)) byArea.set(r.p.area, []); byArea.get(r.p.area).push(r); }
  const near = (list) => Math.min(...list.map((r) => r.walk ?? Infinity));
  const groups = [...byArea.entries()].sort((a, b) => near(a[1]) - near(b[1]) || a[0].localeCompare(b[0]));
  const row = (r) => {
    const st = r.status.state === 'unknown' ? { text: 'Hours not checked', cls: '' } : statusText(r.status, r.arrival);
    return h('li', {}, h('a', { class: `row ${tab}`, href: `#/place/${tab}/${r.p.id}` },
      h('span', { class: 'stripe' }),
      h('span', {}, h('div', { class: 'name' }, `${CATEGORY_ICON[r.p.category]} `, r.p.name),
        h('div', { class: `meta ${st.cls}`, text: `${CATEGORY_LABEL[r.p.category]}. ${st.text}` }),
        r.p.confidence === 'low' ? tagList([{ label: 'Check before going', tone: 'warn' }]) : null),
      r.walk != null && r.walk > 20
        ? h('span', { class: 'walk' }, `~${transitMin(state.pos, r.p)}`, h('small', { text: 'min subway' }))
        : h('span', { class: 'walk' }, r.walk == null ? '?' : String(r.walk), h('small', { text: 'min walk' }))));
  };
  root.replaceChildren(
    topbar(state, actions, { title: tab === 'coin' ? 'Coinstar' : 'Things to do', back: true }),
    h('div', { class: 'around-controls' }, h('div', { class: 'segs two', role: 'group', 'aria-label': 'List' }, seg('todo', 'Things to do'), seg('coin', 'Coinstar'))),
    h('main', {},
      !state.data ? h('p', { class: 'loading', text: 'Loading' })
        : !rows.length ? emptyState('Nothing here yet', 'No places in this list.')
        : groups.map(([area, list]) => [h('h2', { class: 'area-title', text: area }), h('ul', { class: 'list' }, list.sort((a, b) => (a.walk ?? 1e9) - (b.walk ?? 1e9)).map(row))]),
      !state.pos && rows.length ? h('p', { class: 'footnote', text: 'Walk times need your location. Tap the location button at the top.' }) : null));
}
