import { h, tagList } from '../ui/dom.js';
import { topbar, emptyState } from './common.js';
import { jazzTonight } from '../logic/jazzTonight.js';
import { fmtTime } from '../logic/format.js';
import { nyParts } from '../logic/nytime.js';
import { goAction } from '../logic/links.js';
import { PRIORITY_LABEL } from '../logic/picks.js';
function showCard(c, state, actions) {
  const when = c.status === 'in_progress' ? `started ${c.startedAgo} min ago` : c.status === 'soon' ? `starts in ${c.minsToStart} min` : '';
  const travel = c.walk == null ? 'distance unknown' : c.walk < 15 ? `${c.walk} min walk` : `about ${c.transit} min by subway`;
  const link = (url, label) => url
    ? h('a', { class: 'btn', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-disabled': state.online ? null : 'true', text: label })
    : null;
  const go = goAction('venue', c.venue, c.walk, { online: state.online, offlineMapReady: state.offlineMap === 'ready' });
  const pick = state.picks[c.show.id];
  return h('article', { class: `show${c.status === 'in_progress' ? ' dim' : ''}` },
    h('div', {}, h('span', { class: 'time', text: fmtTime(nyParts(c.startMs).minutes) }), when ? h('span', { class: 'when', text: when }) : null,
      c.priority ? h('span', { class: `prio p${c.priority}`, text: PRIORITY_LABEL[c.priority] }) : null),
    h('div', { class: 'artist', text: c.show.artist }),
    h('div', { class: 'venue', text: `${c.venue ? c.venue.name : 'Venue'}, ${travel}${c.show.priceRange ? ', ' + c.show.priceRange : ''}` }),
    tagList(c.tags),
    h('div', { class: 'actions' },
      h('a', { class: 'btn go', href: go.type === 'external' ? go.url : go.route, target: go.type === 'external' ? '_blank' : null, rel: 'noopener noreferrer', text: 'Go' }),
      link(c.links.youtube, '▶ YouTube'), link(c.links.instagram, 'Instagram'), link(c.links.tickets, 'Tickets'),
      h('button', { class: 'pick', 'aria-pressed': String(!!pick), 'aria-label': 'Pick: tap for yes, again for maybe, again to clear',
        onclick: () => actions.setPick(c.show.id, pick === 'yes' ? 'maybe' : pick === 'maybe' ? null : 'yes'), text: pick === 'maybe' ? '☆ Maybe' : '★ Pick' })));
}
export function renderJazz(state, root, actions) {
  let body;
  if (!state.data) body = [h('p', { class: 'loading', text: 'Loading shows' })];
  else {
    const venues = Object.fromEntries(state.data.venues.map((v) => [v.id, v]));
    const j = jazzTonight(state.data.shows, venues, { pos: state.pos, nowMs: state.now, picks: state.picks, priority: state.priority });
    body = [];
    const section = (title, cards) => cards.length ? [h('h2', { class: 'section-title', text: title }), ...cards.map((c) => showCard(c, state, actions))] : [];
    body.push(...section('Your picks', j.picks), ...section('Maybe', j.maybes), ...section(j.extrasDistanceUnknown ? 'Also tonight (distance unknown)' : 'Also tonight, nearby', j.extras));
    if (!body.length) body.push(emptyState('No shows left tonight', 'Check back tomorrow, or open Around me for places that are open now.'));
    if (!state.online) body.unshift(h('p', { class: 'footnote', text: 'Offline: YouTube, Instagram and tickets need internet.' }));
  }
  root.replaceChildren(topbar(state, actions, { title: 'Jazz tonight', back: true }), h('main', {}, body));
}
