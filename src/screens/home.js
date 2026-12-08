import { h } from '../ui/dom.js';
import { topbar } from './common.js';
import { fmtAge, fmtTime } from '../logic/format.js';
import { jazzTonight } from '../logic/jazzTonight.js';
import { nyParts } from '../logic/nytime.js';
export function renderHome(state, root, actions) {
  let next = null;
  if (state.data) {
    const venues = Object.fromEntries(state.data.venues.map((v) => [v.id, v]));
    const j = jazzTonight(state.data.shows, venues, { pos: state.pos, nowMs: state.now, picks: state.picks });
    next = j.picks.find((c) => c.status !== 'in_progress') || null;
  }
  const door = (cls, href, icon, label, sub) => h('a', { class: `door ${cls}`, href }, h('span', {}, h('span', { class: 'label', text: label }), h('span', { class: 'sub', text: sub })), h('span', { class: 'icon', 'aria-hidden': 'true', text: icon }));
  root.replaceChildren(
    topbar(state, actions),
    h('main', {},
      next ? h('p', { class: 'home-next' }, 'Next pick: ', h('b', { text: `${next.show.artist}, ${fmtTime(nyParts(next.startMs).minutes)}` })) : h('p', { class: 'home-next', text: 'No picks tonight yet' }),
      h('nav', { class: 'doors', 'aria-label': 'Main' },
        door('restroom', '#/restrooms', '🚻', 'Restroom', 'Full privacy, nearest first'),
        door('jazz', '#/jazz', '🎷', 'Jazz tonight', 'Your picks, then a few nearby'),
        door('around', '#/around', '📍', 'Around me', 'Within a 10 minute walk')),
      state.data ? h('p', { class: 'age', text: fmtAge(Date.parse(state.data.generatedAt), state.now) }) : null));
}
