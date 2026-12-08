# NYC Trip App: Detailed Architecture Design

Version 2.4, December 8, 2026. Includes the fixes from all four review rounds and the design feedback of December 8 (home is the map, Around me map and list, show priorities) (see the Architecture Review Log). Covers tasks AR1 to AR8 of the App Build Task List. Version 1.0 was the overview.

## 0. Context and requirements

A personal offline-ready Progressive Web App (PWA) for one user on an Android phone (Chrome), used in Manhattan from December 12, 2026 to January 3, 2027. Built by Claude, hosted on GitHub Pages from the public repository `poplinger/nyc-trip-app`. The user has ADHD and asked for a calm, uncluttered UI. Evenings are the main use time.

### Functional requirements (MVP)

| ID | Requirement |
|---|---|
| R1 | List and map of restrooms near the user, with the "Full privacy only" filter on by default. Full privacy means a single-occupancy, lockable room with full-height walls and door. |
| R2 | Restroom tags: privacy, roomy, access (public, customers, ask), open status. |
| R3 | Open status for every place: open, closing soon, closed, unknown. Correct in New York time. |
| R4 | The user can rate a place 1 to 5 and add a short note; ratings feed into restroom sorting. |
| R5 | Jazz Tonight: tonight's shows in the order your picks (yes), maybe, then up to 3 others near the user. Picks are stored on the phone, not in the public data. Each show can have a priority (1 must see, 2 want to see, 3 nice to have) that sorts it first; priorities travel with the picks. |
| R6 | Each show has YouTube, Instagram and ticket buttons when links exist. |
| R7 | Around Me: restrooms, food and jazz within a 10-minute walk, one map and one list, with category toggles. |
| R8 | A Go button on every place opens Google Maps directions (walking or transit). |
| R9 | All MVP screens and data work with no network after the first visit. |
| R10 | Installable on the Android home screen. |
| R11 | All time logic uses America/New_York, whatever the phone's time zone. |
| R12 | Dark, calm, ADHD-friendly UI: one dark theme only, one primary action per screen, large touch targets kept 24 px away from the screen edges, at most 3 tags per row. |
| R13 | No private personal data in the public repository or sent to any server. |
| R14 | The app shows how old its data is. |
| R15 | Comfort tags on every place (privacy, seating, line risk). |
| R16 | When newer data or a newer app version exists, the user is offered a refresh. |

### Non-functional requirements

| ID | Requirement |
|---|---|
| N1 | Home screen usable in under 2 seconds on 4G, under 1 second from the home-screen icon. |
| N2 | App code under 150 KB; whole app under 600 KB including the map libraries (about 340 KB), which the home map needs. The offline map file is separate. |
| N3 | WCAG 2.1 AA contrast and labels; touch targets at least 48 px. |
| N4 | Lists recompute in under 50 ms with up to 500 places on a mid-range Android phone. |
| N5 | Everything except the map works without GPS (manual location). |
| N6 | No paid services, no API keys, no backend. |
| N7 | Easy for Claude to change during the trip: small files, no build step, tests on every push. |

### Out of scope for the MVP

Calendar, What To Do Today, anchor mode, reminders, live MTA data, syncing ratings to the Sheet, the APK, a light theme. The design keeps room for them (section 9).

## 1. System context

```
Google Sheet "NYC Trip App Data"  (private, filled by Track B)
        | Claude exports with the Sheets connector
        v
data/data.json  --> repository poplinger/nyc-trip-app (public)
        | git push
        v
GitHub Actions: unit + data + end-to-end + offline tests
        | only if all pass
        |       + build-map job: Manhattan extract of the Protomaps build
        v
GitHub Pages (HTTPS)  -->  Android Chrome (installed PWA)
                                  | links only
                                  v
                    Google Maps, YouTube, Instagram, ticket sites
```

Tech stack: plain JavaScript ES modules (no framework, no bundler), Leaflet 1.9.4, pmtiles 3.2.1 (the version bundled in protomaps-leaflet; CI checks the vendor file hashes), protomaps-leaflet 5.x with the Protomaps dark flavor, Playwright for browser tests, Node's built-in test runner for unit tests, Lighthouse and axe for audits. All libraries are copied into `vendor/` and served from the same origin.

## 2. AR1: Module design

### 2.1 Layers and dependency rules

| Layer | Folder | May import | Must not |
|---|---|---|---|
| Logic | `src/logic` | other logic modules only | touch the DOM, storage, network, the clock or GPS |
| Services | `src/services` | logic | touch the DOM |
| Store and selectors | `src/state` | logic | touch the DOM |
| Screens | `src/screens` | state view models, `src/ui` helpers | call services directly or contain business rules |
| Map | `src/map` | vendor libraries | contain business rules |
| App wiring | `src/app.js` | everything | contain business rules |

Rule of thumb: if a rule could be wrong, it lives in `src/logic` and has a unit test.

### 2.2 Logic modules (pure functions)

All take plain data and return plain data. Positions are `{lat, lng}`; times are epoch milliseconds (`nowMs`).

**geo.js**
- `distanceM(a, b) -> number`: haversine, Earth radius 6,371,008.8 m.
- `walkMin(a, b, opts?) -> integer`: `max(1, ceil(distanceM * grid / speed))`, with `grid = 1.2` and `speed = 80` m per minute (an unhurried pace, chosen for a user who prefers short walks).
- `transitMin(a, b) -> integer`: rough planning estimate, `round(8 + distanceKm * 3)`. Used only to filter jazz extras and label "about N min by subway". Google Maps gives real times.
- `inBox(p, box) -> boolean`.

**nytime.js**
- `nyParts(nowMs) -> {date: "YYYY-MM-DD", weekday: "mon".."sun", minutes: 0..1439}` using `Intl.DateTimeFormat` with `timeZone: "America/New_York"`.
- `parseRange("HH:MM-HH:MM") -> {start, end, overnight}` in minutes; `overnight` is true when `end <= start` (for example `18:00-02:00`). `00:00-24:00` means open all day.
- `openStatus(hours, overrides, nowMs, soonMin = 30) -> {state, closesInMin?, opensInMin?}` where `state` is `open`, `closing_soon`, `closed` or `unknown`. Specified in section 4.2.
- `nyLocalToMs("YYYY-MM-DDTHH:MM") -> number`: converts a New York local time to epoch milliseconds, correct across the time-zone offset.
- `tonightWindow(nowMs) -> {fromMs, toMs}`: section 4.4.

**rankRestrooms.js**
- `rankRestrooms(restrooms, ctx) -> RestroomView[]` where `ctx = {pos, nowMs, ratings, filters: {fullOnly, showClosed}}`. Section 4.3.

**jazzTonight.js**
- `jazzTonight(shows, venuesById, ctx) -> {picks, maybes, extras}` where `ctx = {pos, nowMs}`. Section 4.4.

**aroundMe.js**
- `aroundMe(data, ctx) -> {items, fallback}` where `ctx = {pos, nowMs, radiusMin = 10, categories}`. Section 4.5.

**comfort.js**
- `comfortTags(item, kind) -> Tag[]` (at most 3), `Tag = {key, label, tone: "good" | "warn" | "neutral"}`. Section 4.6.

**links.js**
- `goLink(dest, walkMinutes) -> url`. Section 4.7.
- `safeUrl(url) -> url | null`: only `https:` links pass.

**format.js**
- `fmtWalk(min)`, `fmtTime(minutesOfDay)` as "9:30 PM", `fmtAge(generatedAtMs, nowMs)` as "data from Dec 11".

### 2.3 Services

**clock.js**: `now()` returns `Date.now()` unless a test time is set with the URL parameter `?now=2026-12-31T23:30` (New York local) or `window.__TEST_NOW__`. `onTick(fn) fires only when the New York minute changes, checked every few seconds and when the app returns to the foreground; repeated foreground events within 2 seconds are ignored.

**location.js**: on-demand location, to save battery and cope with subway exits and tall buildings. When a screen that needs location opens, when the app returns to the foreground and the last fix is over 2 minutes old, or when the user taps "Refresh location": first a fast coarse request (`enableHighAccuracy: false`, `timeout: 4000`, `maximumAge: 60000`), then one high-accuracy refinement (`enableHighAccuracy: true`, `timeout: 10000`). Continuous `watchPosition` runs only while a map view is open, and stops when the app is hidden.
- Status values: `unknown`, `asking`, `ok`, `denied`, `unavailable`.
- Accuracy rule: a fix with accuracy over 150 m is used only if there is no better fix from the last 2 minutes.
- The last good fix is saved in `localStorage` (`loc.last.v1`) and used at start-up, labelled "last known".
- Manual mode: preset spots (Upper West Side, Lincoln Center, Midtown, Times Square, Greenwich Village, Harlem). Choosing one sets `source: "manual"` until the user taps "Use GPS".
- Test override: `?lat=40.7781&lng=-73.9817`.
- The manual spot picker is always one tap away in the top bar, so the user never waits for a GPS timeout. The top bar always shows the location source and age, for example "GPS, now" or "Last known, 25 min ago", so a stale position after a subway ride is obvious.

**dataLoader.js**: `load() -> {data, status}`. Reads `data/data.json` through the service worker. The service worker only ever caches a copy that passed `validateData` (section 6.1), so the cached copy is always the last good one. Status values: `ready`, `error`. A response that is not JSON (for example a Wi-Fi login page) is treated as offline, silently.

**ratings.js**: `get(id)`, `set(id, {stars, note})`, `all()`, `exportJson()`. Stored in `localStorage` key `ratings.v1`. A storage error shows a message and keeps the rating in memory for the session.

**picks.js**: the user's jazz picks (yes, maybe) live on the phone in `localStorage` key `picks.v1`, not in the public data. Claude sends the user a private link ending in `#picks=yes:s-003,s-007;maybe:s-010;p1:s-003;p2:s-010`; opening it saves the picks and removes the fragment from the address bar. The part after `#` is never sent to any server or stored in the repository. The user can also mark picks in the app. app.js reads the #picks= part before the router starts, saves the picks, then replaces the address with #/jazz, so the router never sees it. Saving picks fires PICKS_SAVED. Unknown show ids and malformed parts are ignored without errors, and a short banner says "Picks loaded: 5" (or "No valid picks in this link").

**offlineMap.js**: `status() -> "none" | "downloading" | "ready" | "error"`, `download(onProgress)`, `getSource() -> PMTiles`. Section 6.3.

### 2.4 State and selectors

`src/state/store.js`: a tiny store with `get()`, `set(patch)` and `subscribe(fn)`. `src/state/selectors.js` turns state into view models for each screen by calling the logic modules. Selectors are memoized on `(data version, position rounded to 10 m, minute, filters, ratings version, picks version)`.

### 2.5 Screens and UI helpers

Each screen exports `render(viewModel, root, actions)` and redraws its root element from scratch (lists are small; no virtual DOM needed). `src/ui` holds shared pieces: header with back button, list row, tag chip, big button, banner, empty state. All text is set with `textContent`, never `innerHTML`, so data cannot inject markup.

### 2.6 Map

`src/map/map.js`: `createMap(el, {source})`, `setPins(items)`, `setUser(pos)`, `fit(items)`. The map libraries load when the first map is shown (the home screen is the map). One map element is reused across screens so pan and zoom are kept; its container is always position: relative so the map stays inside it. Pins use one color and one icon per category, so color is never the only signal (N3). When the offline map is not ready, the map view shows a plain dark background with pins and the user dot, plus a "Download offline map" button; lists still work.

### 2.7 Repository layout

```
index.html            app entry, CSP meta tag
manifest.json         PWA manifest
sw.js                 service worker
src/app.js            wiring
src/logic/*.js        pure rules (unit-tested)
src/services/*.js     clock, location, data, ratings, offline map
src/state/*.js        store, selectors
src/screens/*.js      home, restrooms, jazz, around, place, settings, debug
src/ui/*.js           shared components
src/map/map.js        Leaflet + PMTiles layer
src/styles/*.css      tokens, base, components
vendor/               leaflet, pmtiles, protomaps-leaflet (pinned versions)
data/data.json        exported data
data/schema.json      JSON Schema for data.json
scripts/              export, validate, build-map, assemble-site
tests/unit, tests/e2e
.github/workflows/    test and deploy
```

## 3. AR2: Data schema

### 3.1 data.json

```json
{
  "schemaVersion": 1,
  "dataVersion": "2026-12-11.1",
  "generatedAt": "2026-12-11T14:00:00Z",
  "restrooms": [],
  "venues": [],
  "shows": [],
  "food": []
}
```

### 3.2 Common field types

| Type | Format |
|---|---|
| id | prefix plus number: `r-001` restroom, `v-001` venue, `s-001` show, `f-001` food. Unique and stable; never reused. |
| lat, lng | numbers inside New York City: lat 40.49 to 40.92, lng -74.27 to -73.68. |
| hours | object with keys `mon` to `sun`, each a list of ranges `"HH:MM-HH:MM"` (24-hour). An empty list means closed that day. The whole field `null` means hours unknown. |
| overrides | object of `"YYYY-MM-DD"` to a list of ranges; an empty list means closed that date. Applies to ranges that start on that date. |
| url | `https://` only. |
| confidence | `high`, `medium`, `low`. |
| lastChecked | `"YYYY-MM-DD"`. |

### 3.3 Records

**Restroom**: `id`, `name`, `area` (UWS, Midtown, Village, Harlem, Other), `lat`, `lng`, `privacy` (full, partial, unknown), `roomy` (yes, no, unknown), `access` (public, customers, ask), `hours`, `overrides`, `notes` (up to 140 characters), `source` (url), `confidence`, `lastChecked`. Required: all except `notes` and `overrides`.

**Venue**: `id`, `name`, `lat`, `lng`, `seating` (seated, mixed, standing), `roomySeats` (yes, no, unknown), `standingRisk` (low, medium, high), `restroomPrivacy` (full, partial, unknown), `url`.

**Show**: `id`, `start` (New York local `"YYYY-MM-DDTHH:MM"`, so a 12:30 AM set is stored on the correct calendar date), `end` (optional, same format), `artist`, `venueId`, `priceRange` (text, optional), `youtube`, `instagram`, `tickets` (urls, optional). The user's leanings are not part of the public data (see picks.js); the Sheet's leaning column is used only to build the private picks link.

**Food**: `id`, `name`, `cuisine`, `lat`, `lng`, `price` (1 to 4), `seating` (comfortable, ok, tight), `lineRisk` (low, medium, high), `restroomPrivacy`, `hours`, `overrides`, `why` (up to 100 characters), `source`, `confidence`.

Derived values are never stored: open status, open late, walk time and tags are computed, so data cannot contradict itself.

### 3.4 Sheet to JSON mapping

One tab per record type; row 1 holds the field names. The hours column holds text like `mon-thu 11:00-23:00; fri-sat 11:00-02:00; sun closed` and the export script turns it into the `hours` object. A closing time after midnight must be written as one overnight range on the day it starts (for example fri 18:00-02:00). The export rejects a range starting at 00:00 on the day after a range ending at 24:00, unless that day is 00:00-24:00, because the two ways of writing it behave differently on holidays. A column `private_notes` may exist in the Sheet and is never exported. The export fails (and nothing is published) if any row breaks the schema; the validation report lists each bad row.

## 4. AR3: Algorithm specifications

### 4.1 Walk time

`walkMin = max(1, ceil(distanceM * 1.2 / 80))`. The 1.2 factor approximates Manhattan's grid compared with a straight line.

| From | To | Straight line | Walk | Transit estimate |
|---|---|---|---|---|
| Broadway and W 72nd St | Lincoln Center | 641 m | 10 min | 10 min |
| Broadway and W 72nd St | Birdland, W 44th St | 2,228 m | 34 min | 15 min |
| Broadway and W 72nd St | Village Vanguard | 4,975 m | 75 min | 23 min |

A 10-minute radius equals 667 m in a straight line.

### 4.2 Open status

Inputs: `hours`, `overrides`, `nowMs`, threshold `soonMin = 30`.

1. If `hours` is `null` and there is no override for today or yesterday, return `unknown`.
2. Get today's New York date, weekday and minute `t`.
3. Build today's ranges: the override for today if present, otherwise `hours[weekday]`.
4. Build yesterday's overnight ranges the same way (override for yesterday's date, otherwise yesterday's weekday), keeping only ranges with `overnight = true`; their open part today runs from 0 to `end`.
5. The place is open if `t` is inside any of today's ranges (for an overnight range, from `start` to 1440) or inside a carried-over range from yesterday.
6. If open, `closesInMin` is the minutes to the end of the matching range. Ranges are joined when one ends at midnight (an overnight range, or one ending at `24:00`) and the next day has a range starting at `00:00`; the closing time is then the end of the joined range, looking at most 48 hours ahead. State is `closing_soon` if `closesInMin <= soonMin`, else `open`.
7. If closed, `opensInMin` is the time to the next start within the next 48 hours, if any (the same look-ahead as step 6).

Examples (all New York time):

| Hours | Now | Result |
|---|---|---|
| fri `18:00-02:00` | Sat 1:15 AM | open, closes in 45 |
| fri `18:00-02:00` | Sat 1:31 AM | closing soon, closes in 29 |
| fri `18:00-02:00` | Sat 2:00 AM | closed |
| mon to sun `08:00-16:00`, override Dec 25 `[]` | Thu Dec 25, 11 AM | closed |
| `null` | any | unknown |
| sun `00:00-24:00`, mon `00:00-24:00` | Sun 11:50 PM | open (joined across midnight), not closing soon |
| any, phone set to Israel time | Dec 13, 9 PM in New York | same result as a phone set to New York time |
| wed (Dec 24) `18:00-02:00`, override Dec 25 `[]` | Thu Dec 25, 1:00 AM | open, closes in 60 (the Dec 24 evening range carries over; the Dec 25 override covers only ranges starting on Dec 25) |

### 4.3 Restroom ranking

1. Filter: if `fullOnly`, keep `privacy = full`. Closed places are removed unless `showClosed`.
2. For each place compute `walk`, `status` and `arrivalStatus`: the open status at `nowMs + walk minutes`. A place that is open now but closed on arrival is labelled "closes before you get there".
3. Groups, in order: A) open on arrival; B) unknown hours; C) closes before arrival.
4. Inside each group sort by `walk`; then by user rating (higher first, unrated counts as 3); then roomy (yes, unknown, no); then name.
5. Each row gets `comfortTags` and a closing note when `closing_soon`.

If the full-privacy list is empty within 20 minutes' walk, the screen offers "Show other restrooms" (turns `fullOnly` off for this view only).

### 4.4 Jazz Tonight

- `tonightWindow(nowMs)`: from `now - 30 min` to the next 4:00 AM in New York (today's 4:00 AM if now is before 4:00 AM, otherwise tomorrow's).
- Keep shows whose `start` falls inside the window, plus shows already in progress: a show stays listed until 60 minutes after its start (or until its optional `end` minus 30 minutes, if earlier), shown dimmed with "started N min ago". This is one shared rule, isActiveShow(show, nowMs), used by both Jazz Tonight and Around Me, so the two screens never disagree.
- Sections: `picks` (user picks marked yes) and `maybes` (marked maybe), each sorted by priority (1 first, none last), then start time; `extras` (all other shows) with `transitMin <= 30` from the user, sorted by priority, then start time, at most 3.
- Each card gets walk and transit estimates, the venue's comfort tags, and link buttons for each valid link. With no position, extras are not distance-filtered: the first 3 by start time are shown, labelled "distance unknown".
- A show starting within 60 minutes is labelled "starts in N min".

Example: now Dec 15, 9:00 PM gives a window of 8:30 PM to Dec 16, 4:00 AM. Now Dec 16, 1:00 AM gives 12:30 AM to 4:00 AM.

### 4.5 Around Me

- Collect restrooms (applying the same full-privacy filter as the Restroom screen), food and tonight's jazz venues, each with walk. Jazz venues come from tonightVenues(shows, venuesById, nowMs) in jazzTonight.js: one row per venue, even with several sets, showing its earliest set that is still active by the shared isActiveShow rule (sets in progress are labelled "started N min ago", as in Jazz Tonight).
- Keep items with `walk <= radiusMin` (default 10) and a category toggled on; leave out places that are closed or would close before the user arrives; sort by walk. The list footer shows how many were left out, for example "4 closed nearby".
- Fallback when nothing is in range: the 3 nearest of each enabled category, with the message "Nothing within 10 min. Nearest options:".

### 4.6 Comfort tags

Order and at most 3 per place:
1. Privacy: "Full privacy" (good) or "Privacy unknown" (warn). Partial privacy shows as "Shared room" (neutral).
2. Seating or size: restroom "Roomy"; venue "Seated" or "Standing" (warn); food "Comfy seats" or "Tight" (warn).
3. Line risk: "Short lines" (good) or "Lines likely" (warn).
Unknown values are skipped, except privacy.

### 4.7 Go button

`https://www.google.com/maps/dir/?api=1&destination=LAT,LNG&travelmode=MODE`, where `MODE = walking` if `walk < 15`, otherwise `transit`. The origin is left out, so Google Maps uses the phone's own location and the app never puts the user's position in a URL. The Go button stays enabled offline. Google Maps cannot give walking or transit directions offline, so when offline and the offline map is downloaded, Go first opens the app's own map centered on the destination with the user's position, with the Google Maps link kept for when signal returns. If the offline map is not downloaded, Go opens the Google Maps link directly, so Android hands off to Google Maps, which can still show the destination on its own downloaded maps.

## 5. AR4: State and screen flow

### 5.1 State shape

```
{
  now: number,
  pos: {lat, lng, acc, ts, source: "gps" | "last" | "manual"} | null,
  locStatus: "unknown" | "asking" | "ok" | "denied" | "unavailable",
  online: boolean,
  data: DataJson | null,
  dataStatus: "loading" | "ready" | "error",
  ratings: {[id]: {stars, note, ts}},
  filters: {restroomsFullOnly: true, aroundCats: {restroom: true, food: true, jazz: true}},
  route: {name, params},
  update: {data: boolean, app: boolean},
  offlineMap: "none" | "downloading" | "ready" | "error",
  picks: {[showId]: "yes" | "maybe"}
}
```

### 5.2 Events

| Event | Source | State change |
|---|---|---|
| TICK | clock, every minute and on return to app | `now` |
| GEO_FIX / GEO_ERROR | location service | `pos`, `locStatus` |
| ONLINE / OFFLINE | browser events | `online` |
| DATA_LOADED | data loader | `data`, `dataStatus` |
| UPDATE_FOUND | service worker message | `update` |
| FILTER_CHANGED | user | `filters` (saved in `localStorage`) |
| RATING_SAVED | user | `ratings` |
| ROUTE_CHANGED | hash change | `route` |
| MAP_STATUS | offline map service | `offlineMap` |

PICKS_SAVED (picks link or a tap in the app) updates picks. Every state change re-renders the current screen from its view model, but only when the view model actually changed, and never while a text field has focus, so the minute tick cannot interrupt typing a note.

### 5.3 Routes

`#/` home, `#/restrooms`, `#/restrooms/map`, `#/jazz`, `#/around`, `#/place/{kind}/{id}`, `#/settings`, `#/debug. Home is the map, with the three large buttons (Restroom, Jazz tonight, Around me) over it and its pins showing open places and tonight's venues. Around me shows map and list together with a Map / Both / List switch that is remembered. #/place/{kind}/{id}/map shows the app's map at one place (offline Go). Routing uses the URL hash, so Android's back button and reloads work without extra code. Every screen except home has a back button that goes to the previous screen, or home if there is none.

## 6. AR5: Offline and updates

### 6.1 Caches

| Cache | Contents | Strategy |
|---|---|---|
| `shell-{build}` | index.html, CSS, all JS modules, vendor files, icons, manifest | Downloaded at install. `{build}` is the git commit, written into sw.js by the deploy script, so every deploy creates a new shell cache. Old shell caches are deleted on activate. |
| `data` | data/data.json | Stale-while-revalidate with validation in the service worker: the cached copy is served immediately; when online, a fresh copy is fetched in the background and written to the cache only if it is JSON and passes `validateData`. If its `dataVersion` differs, the page gets an UPDATE_FOUND message. A broken or non-JSON response is discarded, so the cache always holds the last good copy. |
| (shared code) | `src/logic/validate.js` | `sw.js` is registered as a module service worker (supported by Chrome on Android), so it imports the same validate.js the tests cover. validate.js is plain JavaScript with the schema rules written as code (no JSON import, no dependencies, relative .js imports only); data/schema.json is generated from it for documentation. A test registers the service worker under the /nyc-trip-app/ path, as on GitHub Pages. |
| `map` | map/manhattan.pmtiles (whole file) | Downloaded once, only when the user taps "Download offline map" (the prompt shows the size and recommends Wi-Fi). Read locally with `PMTiles(FileSource(blob))`, so no range requests reach the network. |

### 6.2 Update rules

- New app version: the new service worker installs in the background and waits. The banner "New version ready, tap to update" calls `skipWaiting` and reloads. The app never reloads by itself, so a screen never changes under the user's thumb.
- New data: the banner "New data available" reloads only the data, no page reload.
- The app asks for persistent storage (`navigator.storage.persist()`) so Chrome is less likely to clear the offline map. The debug screen shows the storage estimate.

### 6.3 Offline map

- Source: Protomaps daily planet build, cut to Manhattan (lng -74.03 to -73.90, lat 40.68 to 40.83) at zoom 0 to 15. Built once by a separate GitHub Actions workflow and stored as the asset of the release `map-v1`; every deploy downloads that pinned file, so deploys never depend on the Protomaps servers. Measured size of the first build: about 19 MB.
- Read with pmtiles 3.2.1, the same version bundled inside protomaps-leaflet. protomaps-leaflet accepts any object with a `getZxy` method (no `instanceof` check). Reading the file as a Blob from the Cache API does not load it into JavaScript memory: a 40 MB test file read as a Blob plus a 64 KB slice added 0 MB to the JavaScript heap.
- Above zoom 15 the map over-zooms the zoom-15 data, which is enough for street-level use.
- Style: Protomaps dark flavor, labels drawn with the system sans-serif font, so no font files are needed offline.
- Attribution "© OpenStreetMap contributors, Protomaps" is always shown.

### 6.4 First-run sequence

1. Load shell, register service worker, show home within 1 second from cache.
2. Load data (cache first). While data is loading, screens show a short loading placeholder, never the empty "no data" message.
3. Ask for location only when the user opens a screen that needs it, with a one-line reason first.
4. Offer the offline map download with its size; recommend Wi-Fi. Never download it without a tap.

## 7. AR6: Failure modes

| Situation | Behavior |
|---|---|
| Location permission denied | Lists use the manual spot picker; banner "Pick where you are"; never asks again unless the user taps "Use GPS". |
| Battery Saver throttles GPS | Coarse fix first, manual picker one tap away in the top bar. |
| Wi-Fi login page (LinkNYC, subway Wi-Fi) | The browser reports online but requests return a login page. Non-JSON responses are treated as offline without an error banner. |
| Edge back-swipe with gloves | Primary buttons stay 24 px from screen edges; each route restores its scroll position. |
| GPS slow or inaccurate | Uses last known spot labelled with its age; accuracy over 150 m shows "approximate". |
| No network | Offline banner; everything except YouTube, Instagram and ticket links keeps working; those buttons show "needs internet"; Go opens the app's offline map at the destination, or Google Maps if the offline map is not downloaded. |
| First ever open with no network | Cannot work (nothing cached yet). Mitigated by installing before the flight (acceptance test step). |
| data.json broken or wrong schema | The service worker discards it and keeps the last good copy; the debug screen shows the rejected version. |
| No data at all | Empty states with a clear message; no blank screens. |
| Phone on Israel time | No effect; all logic uses New York time. The header shows New York time. |
| Device clock wrong | Header time looks wrong to the user; the debug screen shows device time and New York time. |
| Storage full | Ratings kept for the session with a warning; offline map download refuses before starting if the estimate shows too little space. |
| Offline map evicted by Chrome | Map view shows "Offline map missing, download again"; lists unaffected. |
| A link is dead | Opens the browser error page; reported links are fixed in the next data refresh. |
| Old app version cached | Update banner; the debug screen shows build and data versions for troubleshooting. |
| Unknown hours | Shown last with "Hours unknown". |
| Show starts after midnight | Stored with its real calendar date and time, so it appears in the right night. |

## 8. AR7: Security and privacy

- The repository is public. Allowed: code, tests, `data.json` with business names, public addresses and public show listings. The user's own picks are never published (picks.js). Not allowed: private addresses (the home location is only "Upper West Side"), names of private people, personal notes, keys or tokens. The export drops `private_notes`; a CI check fails if `data.json` contains any field not in the schema.
- Content Security Policy in `index.html`: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'`.
- No third-party scripts, fonts, analytics or trackers. All network requests go to the app's own origin.
- Location stays on the phone. Go links contain only the destination.
- Ratings and notes stay on the phone; export is a manual download.
- All external links are checked with `safeUrl` (https only) and open with `rel="noopener noreferrer"`.
- Data is shown with `textContent`, never parsed as HTML.

### 8.1 Hosting rules

- GitHub Pages serves the app under the path `/nyc-trip-app/`. Every path in the app, the manifest (`start_url: "./"`, `scope: "./"`) and the service worker uses relative URLs, and the service worker is registered from the site root folder so its scope covers the whole app.
- The test pages in `spike/` are removed before version 1.0.
- The site is public but unlisted: anyone with the address could open it and see the same public business data. No personal data is at risk because none is published.

### 8.2 Library loading

- No bundler: each library is used through its prebuilt browser file in `vendor/` (Leaflet UMD, pmtiles UMD, protomaps-leaflet UMD), loaded with a script tag only when a map view first opens.
- protomaps-leaflet includes its own copy of pmtiles. The app's `FileSource` must come from a compatible pmtiles version; the map spike on the real vector file (A0.6, second part) confirms this before the build starts, and versions are pinned in `package.json`.

## 9. Extension path (v2)

| Feature | Fits in as |
|---|---|
| Calendar | `logic/calendar.js` plus a screen; events come from `shows` with `ticketed: true` and a new `events` table |
| What To Do Today and anchor mode | `logic/planner.js`, reusing walk time, open status and ranking |
| Rest and leave-by reminders | `services/reminders.js` with local notifications while the app is open, plus an .ics calendar export as the reliable fallback |
| Sit Down Now | a new category in Around Me |
| Light theme for daytime | a second set of color tokens; cut from the MVP to keep one theme to build and test |
| Live MTA arrivals | `services/mta.js`; needs network; the MTA feeds are free |
| Sync ratings to the Sheet | Google Apps Script web endpoint owned by the user |
| Android APK | Trusted Web Activity built with Bubblewrap, `.well-known/assetlinks.json` added to the site |

## 10. AR8: Test plan

### 10.1 Unit tests (Node test runner, run on every push)

| Module | Cases |
|---|---|
| geo | zero distance gives 1 minute; the three table examples in 4.1; radius edge at 667 m |
| nytime | every row of the 4.2 table, including Dec 24 overnight into a closed Dec 25; opensInMin across a closed holiday; daylight-saving date (none in the trip window, tested anyway with March 8, 2026); `nyLocalToMs` round trip; `tonightWindow` before and after 4 AM |
| rankRestrooms | full-only filter; closes-before-arrival goes to group C; unknown hours in group B; tie-breaks by rating then roomy then name |
| jazzTonight | section order; extras limit 3 and 30-minute transit filter; set at 12:30 AM belongs to the previous night; show 45 minutes in is listed as in progress; show 61 minutes in drops off; optional end respected; tonightVenues gives one row per venue with several sets using the same active rule; picks parsing (valid, unknown ids, malformed; read before routing); window recalculated across the 4:00 AM rollover without a reload |
| aroundMe | radius filter; category toggles; closed and closes-before-arrival left out with the right count; fallback 3 nearest per category |
| comfort | order, maximum 3, unknown privacy shown as warn |
| links | walking under 15 minutes, transit at 15; no origin in URL; non-https rejected; format.js: fmtAge same day, 3 days old, clock in the future |
| validate | each schema rule rejects a bad row; unknown field rejected; hours export rejects split midnight ranges |

### 10.2 End-to-end tests (Playwright, Pixel 7 size, Chromium)

- Home loads with sample data; three buttons visible and at least 48 px tall.
- Restrooms at a faked Upper West Side position and time: first row is the nearest open full-privacy place; filter toggle changes the list.
- Jazz at a faked 9 PM: sections in order with the right shows; links have https URLs.
- Around Me at three faked spots: items within 10 minutes; fallback message where nothing is near.
- Place card: Go link is correct; rating saves and survives a reload.
- Location denied: manual picker appears and works.
- Offline: load, go offline, reload, use every screen and the map. The service worker is registered under /nyc-trip-app/, as on GitHub Pages. Go is tested offline with and without the offline map. Android back from #/place and #/restrooms/map returns to the previous screen inside the app (manifest display: standalone). A CI step checks the vendor file hashes.
- Update: deploy a second data version; banner appears; tapping it shows the new data.
- Clock tests: 11:30 PM, 2:00 AM, December 24 and December 31 with holiday overrides.

### 10.3 Audits and UI checks

- Lighthouse: installable, performance 90 or more, accessibility 90 or more.
- axe: no serious or critical issues.
- Screenshots of every screen at 412 x 915 and 360 x 800, reviewed against the design rules (one theme).
- Size check in CI: fails if the home screen files exceed 150 KB or the whole app exceeds 600 KB (excluding the map file).

### 10.4 Requirement coverage

| Requirement | Tests |
|---|---|
| R1, R2 | rankRestrooms unit (including access tag); restrooms end-to-end |
| R3, R11 | nytime unit; clock tests |
| R4 | place card end-to-end; rankRestrooms tie-break unit; ratings unit (storage failure, export) |
| R5 picks | picks unit (fragment parsing, fragment removed); jazz end-to-end with a picks link |
| R5, R6 | jazzTonight unit; jazz end-to-end |
| R7 | aroundMe unit; around end-to-end |
| R8 | links unit; place card end-to-end |
| R9 | offline end-to-end |
| R10 | Lighthouse installable |
| R12, N3 | axe, Lighthouse, screenshot review |
| R13 | validate unit (unknown fields); CSP present check |
| R14, R16 | update end-to-end |
| R15 | comfort unit |
| N1, N2 | Lighthouse performance; bundle size check |
| N4 | performance unit test with 500 generated places |
| N5 | location denied end-to-end |

## 11. Evidence from the A0 spikes (December 8)

- Offline spike: page with a service worker loaded, network cut, reloaded; page and data still shown. Playwright test passed (Pixel 7 profile, Chrome).
- Map spike: a 196-tile test map file stored as one blob in the Cache API, read with `PMTiles(FileSource)`, rendered by Leaflet after cutting the network. Test passed; screenshot saved.
- Vector map spike: a vector map file with Protomaps layer names, read with pmtiles 3.2.1 FileSource and drawn by protomaps-leaflet in the dark style, worked after cutting the network. Memory probe: 0 MB heap growth for a 40 MB cached Blob. Screenshot saved.
- Live site: GitHub Pages serves the app over HTTPS at https://poplinger.github.io/nyc-trip-app/. The first CI run passed its tests, built the real Manhattan map (about 19 MB) and deployed. A post-deploy job now runs the offline tests against the live address on every deploy.

## 12. Open questions for the reviewer

1. Is stale-while-revalidate with a manual refresh banner the right balance for data that changes every few days?
2. Is a whole-file offline map (15 to 40 MB) acceptable, or should tiles be cached per area?
3. Is the 1.3 grid factor and 80 m per minute reasonable for a user who prefers short walks?
4. Are there failure modes missing for a phone used heavily at night, on and off subway signal?
