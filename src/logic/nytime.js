// All time logic in America/New_York, whatever the phone's own time zone.
// Opening hours are handled on a "local minutes" scale: dayNumber * 1440 + minute of day.

const TZ = 'America/New_York';
export const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const LOOKAHEAD_MIN = 48 * 60;

const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** {date: "YYYY-MM-DD", weekday: "mon", minutes: 0..1439, hour, minute} in New York. */
export function nyParts(nowMs) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(nowMs)).map((x) => [x.type, x.value]));
  const hour = Number(p.hour) % 24;
  const minute = Number(p.minute);
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, weekday: weekdayOf(date), minutes: hour * 60 + minute, hour, minute };
}

export function dayNumber(date) {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function dateFromDayNumber(n) {
  return new Date(n * 86400000).toISOString().slice(0, 10);
}

export function addDays(date, n) {
  return dateFromDayNumber(dayNumber(date) + n);
}

export function weekdayOf(date) {
  return WEEKDAYS[new Date(dayNumber(date) * 86400000).getUTCDay()];
}

/** New York local "YYYY-MM-DDTHH:MM" to epoch ms, correct across the UTC offset. */
export function nyLocalToMs(local) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) throw new Error(`Bad local time: ${local}`);
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const wanted = Date.UTC(y, mo - 1, d, h, mi);
  let t = wanted + 5 * 3600000; // first guess: UTC-5
  for (let i = 0; i < 3; i++) {
    const p = nyParts(t);
    const [py, pm, pd] = p.date.split('-').map(Number);
    const seen = Date.UTC(py, pm - 1, pd, p.hour, p.minute);
    t += wanted - seen;
  }
  return t;
}

const RANGE_RE = /^([01]\d|2[0-4]):([0-5]\d)-([01]\d|2[0-4]):([0-5]\d)$/;

/** "HH:MM-HH:MM" to {start, end, overnight}. 24:00 means midnight at the end of the day. */
export function parseRange(text) {
  const m = RANGE_RE.exec(text);
  if (!m) throw new Error(`Bad range: ${text}`);
  const start = Number(m[1]) * 60 + Number(m[2]);
  const end = Number(m[3]) * 60 + Number(m[4]);
  if (start > 1440 || end > 1440 || start === 1440) throw new Error(`Bad range: ${text}`);
  const allDay = start === 0 && end === 1440;
  const overnight = !allDay && end <= start;
  return { start, end, overnight };
}

export function isRange(text) {
  try { parseRange(text); return true; } catch { return false; }
}

/** Ranges that apply to a date: the override for that date, else the weekday hours. null = unknown. */
function rangesFor(hours, overrides, date) {
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, date)) return overrides[date];
  if (!hours) return null;
  return hours[weekdayOf(date)] ?? [];
}

/** Merged open intervals on the local-minutes scale for dates around `today`. */
function intervals(hours, overrides, today) {
  const out = [];
  for (let off = -1; off <= 2; off++) {
    const date = addDays(today, off);
    const ranges = rangesFor(hours, overrides, date) || [];
    const base = dayNumber(date) * 1440;
    for (const r of ranges) {
      const { start, end, overnight } = parseRange(r);
      out.push([base + start, base + (overnight ? end + 1440 : end)]);
    }
  }
  out.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const iv of out) {
    const last = merged[merged.length - 1];
    if (last && iv[0] <= last[1]) last[1] = Math.max(last[1], iv[1]);
    else merged.push([...iv]);
  }
  return merged;
}

/**
 * Open status at nowMs: {state: open|closing_soon|closed|unknown, closesInMin?, opensInMin?}
 */
export function openStatus(hours, overrides, nowMs, soonMin = 30) {
  const { date, minutes } = nyParts(nowMs);
  const hasOverride = (d) => overrides && Object.prototype.hasOwnProperty.call(overrides, d);
  if (!hours && !hasOverride(date) && !hasOverride(addDays(date, -1))) return { state: 'unknown' };
  const now = dayNumber(date) * 1440 + minutes;
  const ivs = intervals(hours, overrides, date);
  for (const [s, e] of ivs) {
    if (s <= now && now < e) {
      const closesInMin = Math.min(e - now, LOOKAHEAD_MIN);
      return { state: closesInMin <= soonMin ? 'closing_soon' : 'open', closesInMin };
    }
  }
  const next = ivs.find(([s]) => s > now && s - now <= LOOKAHEAD_MIN);
  return next ? { state: 'closed', opensInMin: next[0] - now } : { state: 'closed' };
}

/** The next 4:00 AM in New York after nowMs (today's if before 4 AM). */
export function nextFourAm(nowMs) {
  const { date, minutes } = nyParts(nowMs);
  const day = minutes < 240 ? date : addDays(date, 1);
  return nyLocalToMs(`${day}T04:00`);
}
