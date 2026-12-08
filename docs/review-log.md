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
| 8 | Dependencies | protomaps-leaflet ships its own pmtiles 3.2.1; the app's FileSource from pmtiles 4.x may not match. | Open: to be confirmed in the real-map spike before the build; versions pinned. |
| 9 | Build | Without a bundler, ES module builds with bare imports cannot load in the browser. | Fixed: use the prebuilt browser files, which were checked to have no external imports. |
| 10 | Privacy | The site is publicly reachable by anyone who has the address. | Accepted: only public business data is published; nothing personal. |
| 11 | Cleanup | Spike test pages are part of the deployed site. | Fixed: removed before version 1.0 (section 8.1). |
| 12 | Security | Would the Content Security Policy block Leaflet? Leaflet sets styles through the DOM API, which CSP allows; map tiles are drawn on canvas or as blob images, both allowed. | Accepted: confirmed by reasoning; verified by the end-to-end tests with the CSP in place. |
| 13 | Data freshness | Jazz listings go stale faster than restrooms. | Accepted for the MVP: data age is shown on every screen (R14); a stale-jazz warning after 4 days is a v2 candidate. |

## Round 2: independent review (different AI model)

Pending. The user runs the reviewer prompt and pastes the findings here.
