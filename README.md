# UNT Schedule Builder

Pick the classes you need, and it finds every combination of sections that
fits together without overlapping, ranks them, and shows the best ones on a
weekly calendar. It includes Rate My Professor ratings, side-by-side professor
comparison, and calendar export.

I built it for UNT Denton's Fall 2026 term. It covers **3,419 courses and
12,835 sections across 163 subjects**, plus an optional **TAMS Mode** for the
Texas Academy of Mathematics and Science's extra registration rules.

---

## ▶ Run me

You need [Node.js 18+](https://nodejs.org). Then, from this folder:

```bash
npm start
```

The first run installs dependencies. Then the app opens at
**http://localhost:3000**. Press `Ctrl+C` to stop it.

Try it: add `MATH 1710`, `CHEM 1410`, and `ENGL 1310`, then click
**Auto-Generate**.

---

## What it does

- **Course search.** Type a code, title, or instructor name. It also handles
  typos and common aliases.
- **Auto-Generate.** It searches every conflict-free schedule and ranks them by
  your preferences: no early mornings, fewer days on campus, fewer gaps between
  classes, a protected lunch break, and higher-rated professors.
- **Explains failures.** When no schedule fits, it names the course that
  blocked it and why.
- **Professor comparison.** Shows every instructor for a course side by side,
  with rating, difficulty, would-take-again percentage, and their sections.
- **Export.** Saves to `.ics` (Google/Apple Calendar) or PDF. Your schedule is
  kept in the browser between visits.
- **Light and dark themes.** It can also follow your system setting.

## How it works

**The schedule solver** (`frontend/src/scheduleSearch.js`) treats building a
schedule as a constraint-satisfaction problem: pick one section per course so
that no two overlap.

- Each section is turned into sorted `(day, start, end)` time intervals. Every
  pair of sections is checked for conflicts once, up front, and the results go
  into a bit matrix. That way the search's inner loop is a single lookup.
- It fills in the **most-constrained course first** (MRV) and uses **forward
  checking**: after each pick, options that just became impossible are removed
  from the remaining courses. Dead ends get cut off early instead of at the
  bottom of the search.
- Solutions are scored as they're found, so the ranking covers the whole
  search space. It has a 2-second time budget. A diversity pass keeps the
  results from being near-copies of one schedule.

**Staying fast when everyone registers at once.** Everything a student
downloads is small, static, and cacheable.

- The catalog is split into chunks. Startup loads one compact index, which is
  enough for search. A subject's full section data loads only when you open one
  of its courses.
- Rate My Professor ratings are fetched ahead of time into `rmp.json`, so they
  appear instantly without a request per professor.
- The small Node backend is only a fallback. It looks up ratings for
  professors missing from the prebaked file. The browser can't call Rate My
  Professor directly because that site blocks cross-origin requests.

## Project structure

```
├── start.js               One-command launcher (npm start)
├── frontend/              React + Vite app
│   ├── src/
│   │   ├── App.jsx            UI
│   │   ├── scheduleSearch.js  Schedule solver (MRV + forward checking)
│   │   ├── courseSearch.js    Typeahead ranking
│   │   ├── catalog.js         On-demand catalog loading
│   │   ├── tamsRules.js       TAMS registration rules
│   │   └── courseData.js      Source catalog
│   └── public/
│       ├── catalog/           Generated catalog chunks
│       └── rmp.json           Prebaked professor ratings
├── backend/               Express API + data pipeline
│   ├── server.js              API (Rate My Professor proxy)
│   ├── rmp.js                 Rate My Professor name matching + caching
│   ├── unt-fetch.js           Pulls class data from myUNT
│   ├── convert.js             Imports a class list into the catalog
│   ├── build-catalog.js       Splits the catalog into chunks
│   └── prebake-rmp.js         Fetches ratings into rmp.json
├── data/                  Registrar's Fall 2026 class listing (source data)
└── docs/                  Data pipeline guides
```

## Updating the class data

The app already includes the data, so you **don't need this to run it**.

UNT has no public API for section times, so one person refreshes the data once
per term from a logged-in myUNT session. Everyone else just gets static JSON.

```bash
cd backend
node unt-fetch.js all                        # pull from myUNT (needs backend/.env)
node convert.js unt_fall2026_classes.json    # merge into the catalog
npm run prepare-data                         # rebuild chunks + ratings
```

For the full walkthrough, see
[docs/PULLING-UNT-CLASSES.md](docs/PULLING-UNT-CLASSES.md). For the data UNT's
export is missing and how to request it, see
[docs/DATA-REQUEST.md](docs/DATA-REQUEST.md).

## Tech

React 18 · Vite · Node.js · Express · Rate My Professor GraphQL API
