import { h, tagList } from '../ui/dom.js';
import { topbar, emptyState } from './common.js';
import { rankRestrooms, shouldOfferOthers } from '../logic/rankRestrooms.js';
import { fmtTime, fmtMinutes } from '../logic/format.js';
export function statusText(status, arrival) {
  if (status.state === 'unknown') return { text: 'Hours unknown', cls: '' };
  if (arrival && arrival.state === 'closed' && status.state !== 'closed') return { text: 'Closes before you get there', cls: 'status-closed' };
  if (status.state === 'closing_soon') return { text: `Closes in ${status.closesInMin} min`, cls: 'status-soon' };
  if (status.state === 'open') return { text: status.closesInMin >= 24 * 60 ? 'Open 24 hours' : `Open, closes in ${fmtMinutes(status.closesInMin)}`, cls: '' };
  return { text: status.opensInMin ? `Closed, opens in ${fmtMinutes(status.opensInMin)}` : 'Closed', cls: 'status-closed' };
}
export function renderRestrooms(state, root, actions) {
  const fullOnly = state.filters.restroomsFullOnly;
  const rows = state.data ? rankRestrooms(state.data.restrooms, { pos: state.pos, nowMs: state.now, ratings: state.ratings, filters: { fullOnly } }) : [];
  const list = h('ul', { class: 'list' }, rows.map((r) => {
    const st = statusText(r.status, r.arrival);
    return h('li', {}, h('a', { class: `row restroom${r.group === 'closesBeforeArrival' ? ' dim' : ''}`, href: `#/place/restroom/${r.item.id}` },
      h('span', { class: 'stripe' }),
      h('span', {}, h('div', { class: 'name', text: r.item.name }), h('div', { class: `meta ${st.cls}`, text: st.text }), tagList(r.tags)),
      h('span', { class: 'walk' }, r.walk == null ? '?' : String(r.walk), h('small', { text: 'min walk' }))));
  }));
  const offer = fullOnly && shouldOfferOthers(rows);
  root.replaceChildren(
    topbar(state, actions, { title: 'Restrooms', back: true }),
    h('main', {},
      h('div', { class: 'filters' },
        h('button', { class: 'toggle', 'aria-pressed': String(fullOnly), onclick: () => actions.setFilter({ restroomsFullOnly: !fullOnly }), text: '🔒 Full privacy only' })),
      rows.length ? list : emptyState('No restrooms to show', fullOnly ? 'No open full-privacy restroom in the list.' : 'Nothing open right now.'),
      offer && rows.length ? h('p', { class: 'footnote' }, 'No full-privacy restroom within 20 minutes. ', h('button', { class: 'btn', onclick: () => actions.setFilter({ restroomsFullOnly: false }), text: 'Show other restrooms' })) : null,
      !state.pos ? h('p', { class: 'footnote', text: 'Walk times need your location. Tap the location button at the top.' }) : null));
}
