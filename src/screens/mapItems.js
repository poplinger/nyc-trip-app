// Turns logic results into map pins (meta text and links).
import { fmtTime } from '../logic/format.js';
import { nyParts } from '../logic/nytime.js';
import { statusText } from './restrooms.js';
import { CATEGORY_LABEL } from '../logic/comfort.js';
export function toPins(items) {
  return items.map((it) => {
    const kindPath = it.kind === 'jazz' ? 'venue' : it.kind;
    const meta = it.kind === 'jazz' ? `${it.show.artist}, ${fmtTime(nyParts(it.startMs).minutes)}`
      : (it.kind === 'todo' || it.kind === 'coin') ? `${CATEGORY_LABEL[it.place.category]}. ${it.status.state === 'unknown' ? 'Hours not checked' : statusText(it.status).text}`
      : statusText(it.status).text;
    return { kind: it.kind, place: it.place, meta: it.walk != null ? `${meta}. ${it.walk} min walk` : meta, href: `#/place/${kindPath}/${it.place.id}` };
  });
}
