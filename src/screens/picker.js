import { h } from '../ui/dom.js';
import { SPOTS } from '../services/location.js';
export function picker(actions) {
  return h('div', { class: 'sheet', role: 'dialog', 'aria-label': 'Where are you?' },
    h('h2', { text: 'Where are you?' }),
    h('div', { class: 'grid' }, SPOTS.map((s) => h('button', { onclick: () => actions.pickSpot(s), text: s.label }))),
    h('button', { class: 'gps', onclick: actions.useGps, text: 'Use GPS' }));
}
