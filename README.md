# 🦅 UNT Schedule Builder
**Spring 2027 · Built for UNT Denton · unofficial student project**

Pick your courses, let it search every conflict-free combination, and browse the
best ones on a weekly calendar — with Rate My Professor ratings, side-by-side
professor comparison, light/dark themes, and calendar export.

TAMS students can flip on **TAMS rules** for the extra registration rules; it is
off by default and the choice is remembered.

---

## 🚀 Run it on your computer

```bash
cd frontend
npm install
npm run dev             # → http://localhost:3000
```

That's all the public site needs. The course data already lives in
`frontend/public/catalog/`.

Optional — the backend adds live Rate My Professor lookups for professors not in
the baked ratings, and live myUNT seat counts with your own cookie:

```bash
cd backend
npm install
node server.js          # → http://localhost:3001 (the dev server proxies /api to it)
```

---

## 📦 Where the data comes from

Every Spring 2027 section — days, times, rooms, instructors, seats, and which
lecture goes with which recitation — comes from the term feed at
`vsb.untgrades.app/data/spring-2027.json`.

```bash
npm run data                                          # download the feed, rebuild the catalog if anything changed
node backend/import-term.js --file spring-2027.json   # or build from a copy you already have
node backend/import-term.js --term fall-2027          # a future term, once the feed publishes it
```

Then commit `frontend/public/catalog/` and push. **The site is built only from the
catalog committed to GitHub** — the hosting build never contacts the feed. If the
feed hasn't changed since the last import, nothing is rewritten and there's nothing
to commit.

You can also refresh without your computer: GitHub → **Actions** → **Update course
data** → **Run workflow**. It downloads the feed, and commits only if the data
changed; that commit makes Render redeploy. To run it on a schedule, uncomment the
`schedule:` lines in `.github/workflows/refresh-data.yml`.

`import-term.js` writes the chunked catalog into `frontend/public/catalog/`:

| File | Size (gzipped) | When it loads |
|---|---|---|
| `index.json` | ~28 kB | on startup — every course code and title, for the search box |
| `subjects/PHYS.json` etc. | 1–12 kB each | only when someone opens a course in that subject |
| `instructors.json` | ~28 kB | lazily, for "who teaches what" |

So a visitor downloads about 30 kB of data to start and a few kB per subject
after that — it stays fast no matter how many people open it on registration
morning, because every file is static and cached on Render's CDN.

If the feed can't be reached, the importer leaves the existing catalog untouched.

**How the feed maps onto the app**

* Each enrollment option becomes one section. For lecture + recitation (+ lab)
  courses, the feed lists every valid pairing, so a student can never end up with
  a lecture and a recitation that don't belong together.
* 8-week and 3-week winter sections keep their dates. The solver knows a first-8-
  weeks class and a second-8-weeks class at the same time don't conflict, and
  calendar export uses each section's real start and end dates.
* Meetings with no time yet are tagged **time TBA** instead of being hidden.
* Course titles and the few known credit hours come from `backend/course-info.json`.
  The feed has no credit hours, so most courses show "credits unknown" — add any
  you know to that file and run `npm run data`.
* Instructor names are matched to the baked ratings in `frontend/public/rmp.json`.
  To look up professors who are new this term, run `npm run ratings` in `backend/`
  (needs the backend's dependencies) and commit the updated `rmp.json`.

---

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

On the public site, ratings come only from `frontend/public/rmp.json`, baked at
build time. When running locally with the backend, professors missing from the
bake are looked up live through `/api/rmp/batch` (the browser can't call RMP
directly — no CORS headers).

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

## 🌐 Deploying (Render, free)

The public site is a **Render Static Site** — no server to run or pay for, no
sleep/wake delay, and served from a CDN.

| Setting | Value |
|---|---|
| Build Command | `npm run build` |
| Publish Directory | `frontend/dist` |
| Branch | `main` |

`npm run build` builds the frontend from the course data already in the repo — it
never downloads anything from the feed. The production build
(`frontend/.env.production`) is the public mode: no backend calls, no myUNT cookie
login, ratings only from the baked file.

**Updating seat counts:** run `npm run data` and push, or use the **Update course
data** GitHub Action (see "Where the data comes from"). Every push redeploys.

---

## 🔧 Environment Variables (backend, local only)

| Variable | Default | Description |
|----------|---------|-------------|
| `PS_COOKIE` | `''` | myUNT session cookie (live seat counts) — never set this on a public host |
| `PS_STRM` | `1272` | PeopleSoft term code (Spring 2027) |
| `INSTITUTION` | `NT752` | UNT institution code |
| `RMP_SCHOOL_ID` | `U2Nob29sLTEyNTI=` | RMP school (UNT Denton) |
| `PORT` | `3001` | Backend port |

The older Fall 2026 pipeline (`convert.js`, `unt-fetch.js`, `courseData.js`,
`docs/PULLING-UNT-CLASSES.md`) is still in the repo for reference but is no longer
how the site gets its data.

---

## ✨ Features

| Feature | Status |
|---------|--------|
| Full Spring 2027 catalog with meeting times | ✓ 3,041 courses · 8,628 sections |
| Lecture + recitation pairing | ✓ only valid combinations offered |
| 8-week / winter sessions | ✓ date-aware conflicts and calendar export |
| Rate My Professor ratings | ✓ baked into the build, zero requests |
| Course typeahead | ✓ code, title, alias, typo, and instructor matching |
| Alternate course groups | ✓ (e.g. HIST 2610 / HIST 2620) |
| Section eliminator | ✓ |
| Clash detection | ✓ |
| Auto-generate (CSP solver) | ✓ exhaustive within budget, ranked, diverse |
| Constraint prefs | ✓ time filters + RMP/days/gaps/lunch/TAMS ranking |
| TAMS rule validation | ✓ as filter or tiebreak |
| Visual weekly calendar | ✓ |
| ICS + PDF export | ✓ |
| localStorage persistence | ✓ |

---

*Made with 🟢 for TAMS @ UNT Denton · Not affiliated with UNT — always confirm in myUNT.*
