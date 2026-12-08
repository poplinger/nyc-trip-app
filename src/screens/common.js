import { h } from '../ui/dom.js';
import { fmtClock } from '../logic/format.js';
export function topbar(state, actions, { title, back } = {}) {
  const pos = state.pos;
  let where = 'Set location', stale = false;
  if (pos) {
    const ageMin = Math.max(0, Math.round((state.now - pos.ts) / 60000));
    const src = pos.source === 'gps' ? 'GPS' : pos.source === 'manual' ? (pos.label || 'Picked') : 'Last';
    const age = pos.source === 'manual' ? '' : ageMin < 2 ? ' now' : ageMin < 60 ? ` ${ageMin} min ago` : ageMin < 1440 ? ` ${Math.round(ageMin / 60)} h ago` : ' over a day ago';
    where = `📍 ${src}${age}`;
    stale = pos.source !== 'manual' && ageMin >= 10;
  }
  return h('header', { class: 'topbar' },
    back ? h('button', { class: 'back', 'aria-label': 'Back', onclick: actions.back, text: '‹' }) : h('span', { class: 'clock', text: fmtClock(state.now) }),
    title ? h('h1', { text: title }) : null,
    h('button', { class: `where${stale ? ' stale' : ''}`, onclick: actions.openPicker, 'aria-label': 'Change location' }, h('b', { text: where })));
}
export function emptyState(title, text, button) {
  return h('div', { class: 'empty' }, h('b', { text: title }), text, button || null);
}
