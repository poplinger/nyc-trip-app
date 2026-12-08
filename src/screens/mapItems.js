// Turns logic results into map pins (meta text and links).
import { fmtTime } from '../logic/format.js';
import { nyParts } from '../logic/nytime.js';
import { statusText } from './restrooms.js';
export function toPins(items) {
  return items.map((it) => {
    const kindPath = it.kind === 'jazz' ? 'venue' : it.kind;
    const meta = it.kind === 'jazz' ? `${it.show.artist}, ${fmtTime(nyParts(it.startMs).minutes)}` : statusText(it.status).text;
    return { kind: it.kind, place: it.place, meta: it.walk != null ? `${meta}. ${it.walk} min walk` : meta, href: `#/place/${kindPath}/${it.place.id}` };
  });
}
