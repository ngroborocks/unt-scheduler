# 🦅 UNT Schedule Builder
**Fall 2026 · Built for UNT Denton**

Pick your courses, let it search every conflict-free combination, and browse the
best ones on a weekly calendar — with Rate My Professor ratings, side-by-side
professor comparison, light/dark themes, and calendar export.

TAMS students can flip on **TAMS Mode** for the extra registration rules; it is
off by default and the choice is remembered.

---

## 🚀 Quick Start

```bash
# Terminal 1 — Backend API
cd backend
npm install
node server.js          # → http://localhost:3001

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev             # → http://localhost:3000
```

The frontend proxies `/api` to the backend, so both need to be running. Course
data is bundled in the frontend, so the app works offline — the backend is what
provides Rate My Professor ratings and (optionally) live myUNT seat counts.

---

## 📁 Project Structure

```
unt-scheduler/
├── backend/
│   ├── server.js          # Express API: /api/sections, /api/rmp, /api/cookie
│   ├── rmp.js             # Rate My Professor lookup: matching, cache, throttle
│   ├── convert.js         # Imports a class list → frontend/src/courseData.js
│   ├── build-catalog.js   # Splits the catalog into on-demand chunks
│   ├── prebake-rmp.js     # Bakes ratings → frontend/public/rmp.json
│   └── browser-scraper.js # Paste into myUNT DevTools to scrape sections
└── frontend/
    ├── public/
    │   ├── catalog/           # index.json + subjects/*.json (generated)
    │   └── rmp.json           # prebaked ratings (generated)
    ├── src/
    │   ├── App.jsx            # UI
    │   ├── courseData.js      # Source catalog (curated + imported, merged)
    │   ├── catalog.js         # Chunk loader, Map lookups, prefetch
    │   ├── courseSearch.js    # Typeahead ranking + professor grouping
    │   ├── scheduleSearch.js  # Schedule solver (CSP: MRV + forward checking)
    │   ├── tamsRules.js       # TAMS rule validation
    │   ├── useScheduler.js    # App state
    │   ├── useTheme.js        # light / dark / system
    │   ├── index.css          # Theme variables (both palettes)
    │   └── api.js             # Backend calls + RMP batching
    └── vite.config.js
```

### Regenerating data

```bash
cd backend
npm run import -- classes.csv   # only when you have a new class list
npm run prepare-data            # rebuild chunks + ratings from the catalog
```

`prepare-data` runs `build-catalog.js` then `prebake-rmp.js`, and is incremental
— it only looks up instructors it hasn't seen. Run it after any catalog change,
and before deploying.

---

## 🔌 Pulling Live Data from myUNT

Every myUNT endpoint sits behind your login, so the fetcher runs locally with
your session cookie:

```bash
cd backend
node unt-fetch.js probe          # check the cookie, see what comes back
node unt-fetch.js all            # pull every subject
node convert.js unt_fall2026_classes.json && npm run prepare-data
```

**Full walkthrough: [docs/PULLING-UNT-CLASSES.md](docs/PULLING-UNT-CLASSES.md)** —
including how to copy the cookie, what each error means, and how to undo an import.

The cookie is a live login. It goes in `backend/.env` (gitignored) and nowhere
else, and you should log out of myUNT when you're done pulling.

---

## 📥 Loading a New Class List

`convert.js` imports a class list and **merges** it into the catalog:

```bash
cd backend
node convert.js path/to/classes.csv     # .csv, .tsv, or .json
node convert.js classes.csv --replace   # discard the existing catalog instead
```

It accepts either the JSON produced by `browser-scraper.js` or a spreadsheet
export, and figures out column names from a list of aliases (Subject, Catalog
Nbr, Section, Class Nbr/CRN, Days, Times, Room, Instructor, Open Seats…). If a
column isn't recognized, it prints the header it saw — add the name to
`COLUMN_ALIASES` in `convert.js`.

**Why merge and not overwrite:** `courseData.js` carries TAMS knowledge that
appears in no UNT export — `tamsDesignated`, `tamsOnly`, and the notes shown in
the sidebar. On import, times/rooms/instructors/seats/CRNs come from the new
file, those annotations are carried across by section number or CRN, and
TAMS-only sections missing from the import are preserved. The old catalog is
backed up to `courseData.backup-<timestamp>.js` every run.

Multiple rows for the same section (lecture + lab + recitation) are combined
into one section with several meetings.

---

## ⚡ Why It Stays Fast on Registration Morning

Everything on the critical path is small, static, and cacheable — there is no
per-student server work to queue behind.

| | |
|---|---|
| **Chunked catalog** | Startup loads `catalog/index.json` (one terse row per course) — enough for the typeahead. Full section data is fetched one subject at a time, only when a course is opened, then cached for the session. |
| **Prefetch while typing** | The subjects behind your visible suggestions are warmed in the background, so pressing Enter usually hits data that already arrived. |
| **Map lookups, not scans** | Course codes resolve through a hash map; only free text walks the index, over precomputed uppercase fields. |
| **Prebaked ratings** | `rmp.json` ships with the build — ratings render on first paint with zero requests and no rate-limit exposure. |
| **Catalog out of the bundle** | The bundled fallback catalog is dynamically imported, so the main JS bundle does not grow as the catalog grows. |

The practical result: the JS bundle stays flat no matter how many sections the
term has, and a student who opens the app does one small index fetch plus a
static JSON per subject they actually touch — all CDN-cacheable, so the load
does not scale with how many people register at once.

## 🎨 Theme

Light, dark, and system. The toggle in the nav cycles
`System → Light → Dark`; **System** follows the OS and flips live when it
changes. The choice persists, and the theme is applied before first paint so
there is no flash.

Colors are semantic CSS variables in `index.css` (`--bg`, `--surface`, `--text`,
`--green`, `--danger`…), defined once per palette. Components reference the role,
never a hex — so restyling means editing one file.

## 👥 Comparing Professors

**⇄ Profs** on any course header opens every instructor teaching it side by
side: rating, difficulty, would-take-again, rating count, department, and their
sections. Sort by best rated / easiest / would retake / name, and click any
section to put it straight on the calendar.

## 🔎 How the Schedule Search Works

Auto-Generate solves a constraint-satisfaction problem: choose one section per
course group so that nothing overlaps.

* Each section is compressed to sorted `(day, start, end)` intervals, and every
  pair of sections is conflict-checked once into a bit matrix — so the inner
  loop of the search is a single array lookup.
* The search assigns the **most-constrained course first** (MRV) with **forward
  checking** — after each pick, now-impossible options are removed from the
  remaining courses, so dead branches die at the root instead of the leaves.
* Solutions are scored as they're found and only the best are kept, so ranking
  reflects the whole search space rather than whatever depth-first order reached
  first. There's a 2-second wall-clock budget; if it's hit, the result count is
  shown with a `+`.
* A diversity pass keeps the browsable list from being 100 copies of the same
  schedule with one class moved.

Toggles marked **filter** (no early mornings, no late evenings, maximize free
days) remove sections before the search. The rest — RMP, minimize days, minimize
gaps, protect lunch, enforce TAMS rules — affect ranking. When a search returns
nothing, the modal names the course that blocked it and why, e.g.
*"PHYS 1710 — every section was filtered out (starts before 9:00 AM)."*

---

## ⭐ Rate My Professor

Ratings come from RMP's GraphQL API through the backend proxy at
`/api/rmp/batch` (the browser can't call RMP directly — no CORS headers).

Two settings this depends on, both easy to get wrong:

| | Value | Note |
|---|---|---|
| School ID | `U2Nob29sLTEyNTI=` | base64 of `School-1252` = UNT Denton |
| Query shape | `teachers(query: TeacherSearchQuery!)` | a single input object, not separate `query`/`schoolID` args |

Check both at once:

```bash
curl http://localhost:3001/api/rmp/health
# {"ok":true,"schoolId":"U2Nob29sLTEyNTI=","sample":1,"cached":42}
```

If `ok` is false, RMP changed something — the error message says what. Override
the school with `RMP_SCHOOL_ID` if UNT is ever renumbered; find the new value
via the `schools(query:{text:"University of North Texas"})` query.

Name matching requires a **surname** match and then scores the first name, so
"Doug Brozovic" finds *Douglas Brozovic* and "Joe Iaia" finds *Joseph Iaia*,
while "Doug Milbauer" is correctly rejected. Results are cached in
`backend/.rmp-cache.json` for a week (unknown names for a day), requests are
capped at 3 in flight, and the frontend coalesces every instructor on screen
into one batched call.

---

## 🌐 Deploying

Static frontend + tiny API. The API is required for ratings, so both need to be
hosted; the backend is stateless apart from its RMP cache.

```bash
# Frontend build
cd frontend
echo "VITE_API_BASE=https://your-backend-url/api" > .env.local
npm run build          # → dist/
```

`api.js` reads `VITE_API_BASE` and falls back to `/api`, so no code edit is
needed. Deploy `dist/` to any static host and point it at the backend URL.

Note: on a serverless host the RMP disk cache doesn't persist between
invocations — lookups still work, they just re-fetch more often.

---

## 🔧 Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PS_COOKIE` | `''` | myUNT session cookie (live seat counts) |
| `PS_STRM` | `1268` | PeopleSoft term code for Fall 2026 |
| `INSTITUTION` | `NT752` | UNT institution code |
| `RMP_SCHOOL_ID` | `U2Nob29sLTEyNTI=` | RMP school (UNT Denton) |
| `PORT` | `3001` | Backend port |

### Semester Term Codes

| Semester | PeopleSoft STRM | VSB (see note) |
|----------|----------------|----------------|
| Fall 2026 | `1268` | not in VSB |
| Spring 2027 | `1272` | n/a |
| Summer 2027 | `1276` | n/a |
| Fall 2027 | `1278` | n/a |

---

## ✨ Features

| Feature | Status |
|---------|--------|
| Bundled UNT Fall 2026 catalog | ✓ merge-on-import via `convert.js` |
| Rate My Professor ratings | ✓ batched, cached, surname-verified matching |
| Course typeahead | ✓ code, title, alias, typo, and instructor matching |
| Alternate course groups | ✓ (e.g. HIST 2610 / HIST 2620) |
| Section eliminator | ✓ |
| Clash detection | ✓ |
| Auto-generate (CSP solver) | ✓ exhaustive within budget, ranked, diverse |
| Constraint prefs | ✓ time filters + RMP/days/gaps/lunch/TAMS ranking |
| TAMS rule validation | ✓ 12 rules, as filter or tiebreak |
| Visual weekly calendar | ✓ |
| ICS + PDF export | ✓ |
| localStorage persistence | ✓ |

---

*Made with 🟢 for TAMS @ UNT Denton*
