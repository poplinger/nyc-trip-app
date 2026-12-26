// Home: the map, with three big buttons on top of it.
import { h } from '../ui/dom.js';
import { topbar } from './common.js';
import { fmtAge, fmtTime } from '../logic/format.js';
import { jazzTonight } from '../logic/jazzTonight.js';
import { mapItems } from '../logic/aroundMe.js';
import { nyParts } from '../logic/nytime.js';
import { mapHost } from '../map/map.js';
import { toPins } from './mapItems.js';
export function renderHome(state, root, actions) {
  let next = null;
  const host = mapHost();
  host.setMode('home-map');
  if (state.data) {
    const venues = Object.fromEntries(state.data.venues.map((v) => [v.id, v]));
    const j = jazzTonight(state.data.shows, venues, { pos: state.pos, nowMs: state.now, picks: state.picks, priority: state.priority });
    next = j.picks.find((c) => c.status !== 'in_progress') || null;
    host.show(toPins(mapItems(state.data, { pos: state.pos, nowMs: state.now, fullOnly: state.filters.restroomsFullOnly })), { pos: state.pos });
  }
  const door = (cls, href, icon, label) => h('a', { class: `door ${cls}`, href }, h('span', { class: 'icon', 'aria-hidden': 'true', text: icon }), h('span', { class: 'label', text: label }));
  const mapNote = state.offlineMap === 'ready' ? null
    : state.offlineMap === 'downloading' ? h('p', { class: 'map-note', text: `Saving offline map${state.mapProgress ? `: ${Math.round(state.mapProgress * 100)}%` : ''}` })
    : h('button', { class: 'map-note btn', onclick: actions.downloadMap, text: state.offlineMap === 'error' ? 'Offline map failed. Try again (20 MB)' : 'Save map for offline use (20 MB, use Wi-Fi)' });
  root.replaceChildren(
    topbar(state, actions),
    host.el,
    h('main', { class: 'home-panel' },
      next ? h('p', { class: 'home-next' }, 'Next pick: ', h('b', { text: `${next.show.artist}, ${fmtTime(nyParts(next.startMs).minutes)}` })) : null,
      h('nav', { class: 'doors', 'aria-label': 'Main' },
        door('restroom', '#/restrooms', '🚻', 'Restroom'),
        door('jazz', '#/jazz', '🎷', 'Jazz tonight'),
        door('around', '#/around', '📍', 'Around me'),
        door('todo', '#/todo', '🎟', 'Things to do')),
      state.installPrompt ? h('button', { class: 'btn install', onclick: actions.install, text: 'Install the app' }) : null,
      h('div', { class: 'home-foot' }, mapNote, state.data ? h('a', { class: 'age', href: '#/settings', text: `${fmtAge(Date.parse(state.data.generatedAt), state.now)} ⚙` }) : h('a', { class: 'age', href: '#/settings', text: '⚙ Settings' }))));
}
