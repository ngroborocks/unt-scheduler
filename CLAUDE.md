# UNT Schedule Builder — notes for Claude

Unofficial schedule builder for UNT students (built for TAMS). Live at
https://unt-scheduler.onrender.com — a **Render Static Site** deployed from `main`
of github.com/ngroborocks/unt-scheduler. Every push to `main` redeploys.

## Layout

```
unt-scheduler/
├── package.json            root scripts: `npm run build` (what Render runs), `npm run data`
├── render.yaml             Render static-site config (build: npm run build, publish: frontend/dist)
├── .github/workflows/
│   ├── refresh-data.yml    "Update course data": DAILY (11:17 UTC) — downloads the feed, rebuilds, runs tests, commits catalog if changed → Render redeploys
│   └── test.yml            npm test on every push/PR
├── frontend/               the site (Vite + React, no router)
│   ├── .env.production     VITE_STATIC=1 → public build: no /api calls, no myUNT cookie login
│   ├── public/
│   │   ├── catalog/        GENERATED course data: index.json, meta.json, instructors.json, subjects/*.json
│   │   └── rmp.json        GENERATED Rate My Professor ratings, baked
│   └── src/
│       ├── App.jsx         all UI: section cards, course groups, calendar, modals, How-it-works tour, print, ICS export
│       ├── scheduleSearch.js  CSP solver: conflicts (date windows + Denton↔Frisco travel), ranking
│       ├── useScheduler.js    app state, manual-pick clash check, localStorage (key unt_sched_v5)
│       ├── tamsRules.js       TAMS rule validation
│       ├── catalog.js         loads index + per-subject chunks
│       ├── api.js             catalog/RMP access; STATIC_SITE skips the backend
│       ├── courseSearch.js    typeahead
│       ├── useTheme.js        System / Light (Industry) / Dark (Nocturne)
│       └── index.css          design tokens for both themes + @media print
└── backend/                local-only tools (nothing here runs on Render)
    ├── import-term.js      term feed → frontend/public/catalog (the real data pipeline)
    ├── build-catalog.js    writes the chunked catalog (used by import-term.js)
    ├── course-info.json    course titles + known credit hours (feed has neither)
    ├── prebake-rmp.js      `npm run ratings` → frontend/public/rmp.json
    ├── server.js, rmp.js   optional local API (live RMP lookups, myUNT cookie) — never deploy publicly
    └── convert.js, unt-fetch.js, courseData.js*   old Fall 2026 pipeline, kept for reference
```
(*`frontend/src/courseData.js` is the huge legacy Fall catalog; the site does not import it.)

## Commands

| Task | Command (from repo root unless noted) |
|---|---|
| Run the site locally | `cd frontend && npm install && npm run dev` → http://localhost:3000 |
| Production build (same as Render) | `npm run build` → `frontend/dist` |
| Refresh course data | `npm run data` (downloads https://vsb.untgrades.app/data/spring-2027.json, rebuilds catalog only if it changed), then commit `frontend/public/catalog` |
| Build from a local copy | `node backend/import-term.js --file path/to/spring-2027.json` (`--force` to rebuild anyway) |
| Bake ratings for new professors | `cd backend && npm install && npm run ratings`, then commit `frontend/public/rmp.json` |

## How the data works
- The site builds **only** from the catalog committed in `frontend/public/catalog`. Render never touches the feed.
- Each feed "enrollment option" becomes one section with several meetings, so lecture/recitation/lab pairings are always valid. Section ids look like `phys-2220-6085-6220`; `crn` is `6085+6220`.
- Section fields beyond the basics: `dates {start,end}`, `session` (non-regular only), `campus: 'Frisco'`, `status` ('Closed' / 'Wait List'), `timeTBA`, `coInstructors`; meetings can carry `online`, `tba`, `campus`, `instructor`.
- Section `type`: `inperson`, `flipped` (online lecture + in-person part), `online`. The In-person filter is an exact match — many survey courses (e.g. HIST 2620) have no `inperson` sections.
- Credit hours are mostly unknown (null). The UI says "credits unknown"; the solver and TAMS rules assume 3. Fix by adding entries to `backend/course-info.json`, then `npm run data`.

## Rules that matter
- **Never** put a myUNT cookie, `.env`, or the backend on a public host. The cookie is a full login session.
- Public build must stay static: anything new must work without `/api` (check `STATIC_SITE` in `api.js`).
- Conflicts: sections in non-overlapping date windows (8-week halves, winter session) don't clash; Denton↔Frisco same-day needs 60 min (`CAMPUS_TRAVEL_MIN`).
- Schedule options are numbered 1, 2, 3… via `optionLabel()` in `App.jsx`; use it rather than formatting the number inline.
- Campus switch (All / Denton / Frisco) and TAMS mode filter both the course list and the solver through `campusAllows()` / `noOnline` in `scheduleSearch.js`. TAMS mode = Denton only, no fully online sections.
- Feed cleanup lives in `frontend/src/feedAdapter.js`, shared by `backend/import-term.js` (built-in catalog) and the browser's live VSB source. Section ids (`slug(course)-slug(opt.class_number)`) must stay stable: saved schedules store them. Titles come from `backend/catalog-index.json`.
- Class counts follow `class_stats.py` (source of truth; JS port `frontend/src/classStats.js`). The importer writes `stats` into `catalog/meta.json`; the ticker shows it. `npm test` runs `tests/*.test.mjs` (incl. MATH 1680 = 19 options / 25 classes / 0 full) plus `pytest test_class_stats.py`; CI in `.github/workflows/test.yml`.
- Data source dropdown (`frontend/src/dataSource.js`): `builtin` (default) or `vsb` (browser fetches vsb.untgrades.app, cached 30 min in Cache Storage, falls back to built-in).
- Campus map: `frontend/src/campusMap/` (Leaflet from npm, lazy-loaded behind "Show campus map"; tiles from OSM only after opening). Building coordinates in `campusMap/buildings.json`; regenerate with `backend/campus-map/fetch_buildings.py` (writes buildings.json next to it; copy it into `frontend/src/campusMap/`).
- Credit hours: `backend/course-info.json` (official; TAMS-track courses come from `CREDITS` in `frontend/src/tamsPathways.js`, i.e. the TAMS academic-tracks page). Lab courses with no official value are estimated at 1 hr (`LAB_TITLE` in feedAdapter.js; index row `e:1`, card shows "(est.)"). Unknown non-labs stay null ("credits unknown"); never default a course to 3 when adding it.
- TAMS pathways: `frontend/src/tamsPathways.js` (17 tracks, TAMS years only, from https://tams.unt.edu/academics/academic-tracks/index.html) + `PathwayPanel.jsx`, shown only in TAMS mode; "Add … & build" adds the term's classes and runs the builder with TAMS rules. Update the data file when TAMS changes the page.
- Builder guarantee (`generateSchedules`): every course is placed if at all possible. Preference filters (no early/late, free days) are relaxed per course instead of dropping it (`stats.relaxed`); hard filters (ruled out, campus, TAMS online, TAMS Monday 5–6 PM seminar) and "clashes with everything" (leave-one-out search) put the course in `stats.blockedGroups` with a reason, shown above the calendar. TAMS credit totals (`SCHEDULE_WIDE`) never block picks. `tests/builder.test.mjs` checks this on every pathway.
- Picking: "Lecture + recitation: Together / Separately" switch (`unt_pick_mode`). Separately groups a course's pairings under their lecture (`LectureGroup` in App.jsx, keyed by the first meeting's classNumber) — choices are still real pairings, so section ids and the solver are unchanged. Each course card has Rule out all / Restore all (`eliminateMany`/`restoreMany`); clicking Add on a ruled-out section restores and picks it.
- Live seats per course: with the VSB source, adding a course calls `refreshLiveCourse()` (catalog.js) — a revalidating request (304 when unchanged), at most once a minute, then swaps in just that course.
- Daily data refresh (`refresh-data.yml`): import-term.js refuses a feed with >20% fewer sections than the current catalog (partial scrape; `--allow-shrink` overrides), and the tests must pass before the commit. MATH 1680's exact myUNT counts are asserted only for the Oct 1 snapshot (`tests/math1680.test.mjs`); newer data gets invariant checks. If a saved pick's section disappears from the data, the app drops it on load and tells the student.
- Visit counter: `frontend/src/analytics.js` sends one GoatCounter pixel per visit (`/`) plus a `first-visit` event once per browser. Off until `VITE_GOATCOUNTER` is set in `frontend/.env.production`; never counts localhost or Do Not Track.
- Shuffle: each visitor gets a random seed (`unt_shuffle_seed` in localStorage). Section lists are shuffled by it, and the builder adds a stable ±`SHUFFLE_POINTS` nudge per schedule so students don't all get the same #1 (seats fill evenly). It shows in "Why it ranked here". `shuffleSeed: null` turns it off (tests).
- Calendar export: `calendarEvents()` / `buildICS()` in `App.jsx` (RFC 5545: UID, DTSTAMP, VTIMEZONE, escaping, folding; UNTIL in UTC). The calendar grid stretches past 7 AM–9 PM and adds Sat/Sun only when a picked class needs it.
- Print: `@media print` in `index.css` forces the light palette; course blocks use class `cal-block`; `.print-only` content is hidden on screen.
- Line endings: Windows checkout with autocrlf; don't make whitespace-only commits.
- Before pushing UI changes: `npm run build`, then open `npm run preview` and check light + dark, phone width, and print preview.

## Open items
- Decide whether "Special Dual Credit Session" sections (e.g. HIST 2620 §450) should be hidden or de-ranked by default.
- Run `npm run ratings` for professors new this spring (~1,125 of the instructors are rated today).
- Phone layout is one long column; could collapse course cards by default on narrow screens.
