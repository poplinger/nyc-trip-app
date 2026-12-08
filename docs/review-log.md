# NYC Trip App: Architecture Review Log

Review of the Detailed Architecture Design, version 2.0. Each finding is marked fixed, accepted (kept as is, with a reason) or open.

## Round 1: Claude self-review (December 8, 2026)

Checklist: requirements covered, simplicity, offline correctness, time-zone correctness, testability, performance, privacy, v2 and APK path.

| # | Area | Finding | Resolution |
|---|---|---|---|
| 1 | Correctness | Worked example for 1:15 AM in the open-status table was wrong. | Fixed: open, closes in 45 minutes. |
| 2 | Time | Joining ranges across midnight only covered overnight ranges, not a range ending at 24:00 followed by one starting at 00:00 (24-hour places). | Fixed: joining rule now covers both, looking up to 48 hours ahead. |
| 3 | Performance | The 300 KB budget was impossible with the map libraries (Leaflet 148 KB, protomaps-leaflet 128 KB, pmtiles 20 KB, uncompressed). | Fixed: map libraries load only when a map opens; budgets are 150 KB for the home screen and 600 KB for the whole app. |
| 4 | Hosting | GitHub Pages serves the site under /nyc-trip-app/, so absolute paths would break the app and the service worker scope. | Fixed: relative-paths rule added (section 8.1). |
| 5 | Offline | Automatic map download "when not metered" relies on network information that Android Chrome does not report reliably, and could spend mobile data. | Fixed: the map downloads only on the user's tap, with the size shown. |
| 6 | Accessibility | Categories were told apart by color only. | Fixed: each category has an icon as well as a color. |
| 7 | Logic gap | Jazz extras had no rule when the position is unknown. | Fixed: first 3 extras by start time, labelled "distance unknown". |
| 8 | Dependencies | protomaps-leaflet ships its own pmtiles 3.2.1; the app's FileSource from pmtiles 4.x may not match. | Fixed in round 2 (see R2-2b): pmtiles pinned to 3.2.1; vector map test passed offline. |
| 9 | Build | Without a bundler, ES module builds with bare imports cannot load in the browser. | Fixed: use the prebuilt browser files, which were checked to have no external imports. |
| 10 | Privacy | The site is publicly reachable by anyone who has the address. | Accepted: only public business data is published; nothing personal. |
| 11 | Cleanup | Spike test pages are part of the deployed site. | Fixed: removed before version 1.0 (section 8.1). |
| 12 | Security | Would the Content Security Policy block Leaflet? Leaflet sets styles through the DOM API, which CSP allows; map tiles are drawn on canvas or as blob images, both allowed. | Accepted: confirmed by reasoning; verified by the end-to-end tests with the CSP in place. |
| 13 | Data freshness | Jazz listings go stale faster than restrooms. | Accepted for the MVP: data age is shown on every screen (R14); a stale-jazz warning after 4 days is a v2 candidate. |

## Round 2: independent review by a different AI model (December 8, 2026)

The user ran the review package in another AI model. Claude checked each finding; disputed claims were tested before deciding.

| # | Severity | Finding | Resolution |
|---|---|---|---|
| R2-1 | Critical | Jazz shows vanished 30 minutes after start while still playing; `opensInMin` looked ahead 24 hours but the closing rule 48. | Fixed: shows stay listed, dimmed as "started N min ago", until 60 minutes after start (or optional `end` minus 30); optional `end` field added; both look-aheads are 48 hours. |
| R2-2a | Critical | Reading the 15 to 40 MB map file as a Blob would allocate up to 40 MB of JavaScript memory. | Rejected, with evidence: a 40 MB file read from the Cache API as a Blob, plus a 64 KB slice, added 0 MB to the JavaScript heap in Chrome (Blobs from the cache are disk-backed). |
| R2-2b | Critical | A separately loaded pmtiles version could fail protomaps-leaflet's internal checks. | Fixed: pmtiles pinned to 3.2.1, the version bundled in protomaps-leaflet. Its source checks only for a string, not `instanceof`. A vector map test with this exact stack rendered offline in the dark style. Closes round-1 item 8. |
| R2-3 | Major | Continuous high-accuracy `watchPosition` drains the battery and times out at subway exits. | Fixed: on-demand location (fast coarse fix, then one high-accuracy refinement) on screen open, foreground and "Refresh location"; continuous watch only while a map is open. |
| R2-4 | Major | A light theme is scope creep for a dark, evening-first app. | Fixed: light theme cut from the MVP and moved to v2. |
| R2-5 | Major | Building the map in every deploy is slow and depends on outside servers. | Fixed, partly a misread: the first design cached the map, but deploys still depended on the cache and the Protomaps servers. The map is now built by a separate workflow into the `map-v1` release; deploys download that pinned file. First build measured: about 19 MB. |
| R2-6 | Major | A broken data.json could overwrite the cache before validation. | Fixed: the service worker validates before writing; `data-lastgood` removed; non-JSON responses (Wi-Fi login pages) are treated as offline. |
| R2-7a | Major | Around Me did not say whether closed places are shown. | Fixed: closed and closes-before-arrival places are left out, with a count such as "4 closed nearby". |
| R2-7b | Major | Walk times too slow (11 minutes for a walk of about 8). | Partly accepted: grid factor lowered from 1.3 to 1.2 (Lincoln Center example now 10 minutes); speed kept at 80 m per minute because the user prefers an unhurried pace; radius stays 10 minutes and can be changed later. |
| R2-8 | Minor | Missing tests: Dec 24 overnight into a closed Dec 25, ratings storage failure and export, access tag. | Fixed: tests added to the plan. |
| R2-9 | Minor | The public repository would reveal which shows the user plans to attend and when. | Fixed: the user's picks are no longer in the public data. They are stored on the phone and set with a private link (the part after `#` never reaches a server or the repository) or by tapping in the app. Show listings themselves are public information from venue calendars. Alternative if wanted: a private repository with GitHub Pro (paid). |
| R2-Q4 | Suggestion | Wi-Fi login pages, gloves and edge back-swipes, Battery Saver. | Fixed: added to failure modes; buttons kept 24 px from edges; scroll position restored per route; manual location one tap away. |

Round 2 summary: 12 findings. 10 fixed, 1 partly accepted, 1 rejected with test evidence.

## Round 3: second independent review of version 2.1 (December 8, 2026)

The user ran version 2.1 through the other AI model again. Result: 9 findings plus 2 suggestions. 10 fixed, 1 partly accepted. The design is now version 2.2.

| # | Severity | Finding | Resolution |
|---|---|---|---|
| R3-1 | Critical | A module service worker that imports JSON, or a path mismatch under /nyc-trip-app/, would silently break offline support. | Fixed: validate.js is plain JavaScript with the rules as code, no JSON import; a test registers the service worker under /nyc-trip-app/ (the live check after each deploy already runs on that path). |
| R3-2 | Critical | The #picks= link collides with hash routing, and there was no event for saved picks. | Fixed: picks are read before the router starts, the address becomes #/jazz, and PICKS_SAVED updates the state. |
| R3-3 | Major | Around Me had no rule for several sets at one venue or for sets in progress. | Fixed: tonightVenues gives one row per venue with its next set, or one started at most 30 minutes ago. |
| R3-4 | Major | Hours written as 08:00-24:00 plus 00:00-02:00 behave differently on holidays from 08:00-02:00. | Fixed: the export accepts only the single overnight form, except for 24-hour days. |
| R3-5 | Major | The design named pmtiles 4.x in one place and 3.2.1 in another. | Fixed: 3.2.1 everywhere; CI checks the vendor file hashes. |
| R3-6 | Major | dataStatus still listed the removed "fallback" state, and the loading state was undefined. | Fixed: loading, ready, error; a loading placeholder is shown instead of "no data". |
| R3-7 | Minor | Selector memoization ignored picks. | Fixed: picks version added to the key. |
| R3-8 | Minor | Go would be blocked offline; suggested forcing walking mode offline. | Partly accepted: Go stays enabled offline. Not forcing walking, because Google Maps does not give walking or transit directions offline (Google's help page says so). Instead, offline Go opens the app's own offline map at the destination. |
| R3-9 | Minor | Missing tests for fmtAge and multi-set venues. | Fixed: added, plus picks routing, hours export and vendor hash tests. |
| R3-S1 | Suggestion | A stale position after a subway ride is not obvious. | Fixed: the top bar always shows location source and age. |
| R3-S2 | Suggestion | The minute tick could redraw a screen while the user types a note. | Fixed: redraw only when the view model changed and never while a text field has focus. |

## Round 4: third independent review of version 2.2 (December 8, 2026)

6 findings plus 2 suggestions. 5 fixed, 2 partly accepted, 1 already covered. The design is now version 2.3. The findings are now consistency and polish issues; none changes the structure.

| # | Severity | Finding | Resolution |
|---|---|---|---|
| R4-1 | Critical (rated Major by Claude) | Around Me used a 30-minute cut-off for sets in progress while Jazz Tonight used 60, so the screens could disagree. | Fixed: one shared rule, isActiveShow, used by both. |
| R4-2 | Major | The module service worker importing validate.js could fail silently. | Already covered in round 3 (R3-1); wording tightened: no dependencies, relative .js imports only, subpath registration tested end to end. |
| R4-3 | Major | Offline Go would open an empty map screen when the offline map is not downloaded. | Fixed: the in-app map opens only when the offline map is ready; otherwise Go opens Google Maps directly. Walking mode is not forced (Google Maps has no offline walking directions). |
| R4-4 | Major | Minute ticks and foreground events could cause extra redraws and GPS requests. | Partly accepted: the tick fires only when the New York minute changes; foreground events within 2 seconds are ignored; GPS is asked again on foreground only if the last fix is over 2 minutes old. The battery cost was small to begin with. |
| R4-5 | Minor | A malformed or partly wrong picks link had no defined behavior. | Fixed: bad parts ignored, banner shows how many picks loaded. |
| R4-6 | Minor | The test plan put unrelated tests in the comfort row. | Fixed: each test moved to the row of the module it tests. |
| R4-S1 | Suggestion | The tonight window must roll over at 4:00 AM without a reload. | Fixed: test added (the window is recalculated on every tick). |
| R4-S2 | Suggestion | Android back on nested screens must not leave the app. | Partly accepted: end-to-end test added; manifest already uses standalone display. |
