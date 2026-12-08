// Settings and troubleshooting: versions, storage, offline map, ratings export, times.
import { h } from '../ui/dom.js';
import { topbar } from './common.js';
import { fmtClock, fmtAge } from '../logic/format.js';
export function renderSettings(state, root, actions) {
  const row = (k, v) => h('li', {}, h('span', { text: k }), h('span', { text: v }));
  const d = state.data;
  const deviceTime = new Date(state.now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  root.replaceChildren(
    topbar(state, actions, { title: 'Settings', back: true }),
    h('main', { class: 'place' },
      h('h3', { class: 'section-title', text: 'Offline' }),
      h('ul', { class: 'facts' },
        row('Offline map', { ready: 'Saved on this phone', none: 'Not saved', downloading: 'Saving', error: 'Failed' }[state.offlineMap]),
        row('Data', d ? `${d.dataVersion}, ${fmtAge(Date.parse(d.generatedAt), state.now)}` : 'Not loaded'),
        row('App version', state.build || 'unknown'),
        row('Storage used', state.storage || 'unknown')),
      state.offlineMap !== 'ready' ? h('button', { class: 'btn', onclick: actions.downloadMap, text: 'Save map for offline use (20 MB)' }) : null,
      h('h3', { class: 'section-title', text: 'Time and place' }),
      h('ul', { class: 'facts' },
        row('New York time', fmtClock(state.now)),
        row('This phone shows', deviceTime),
        row('Location', state.pos ? `${state.pos.source}, accuracy ${Math.round(state.pos.acc || 0)} m` : 'not set')),
      h('h3', { class: 'section-title', text: 'Your ratings and picks' }),
      h('p', { class: 'footnote', text: `${Object.keys(state.ratings).length} ratings, ${Object.keys(state.picks).length} picks, stored only on this phone.` }),
      h('button', { class: 'btn', onclick: actions.exportRatings, text: 'Download my ratings and notes' }),
      state.installPrompt ? h('button', { class: 'btn go big-go', onclick: actions.install, text: 'Install the app on this phone' }) : null));
}
