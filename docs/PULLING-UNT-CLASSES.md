# Pulling class data from myUNT

Everything on my.unt.edu sits behind your login, so this has to run on your
machine with your session. Follow this top to bottom; it takes about 10 minutes.
If you get stuck, the "If it goes wrong" section at the bottom is written so you
can paste a step straight to Claude and get help.

---

## Rule zero: the cookie is your password

The cookie you're about to copy **is** your logged-in session. Anyone holding it
can act as you in myUNT — see your record, register you for classes, drop you
from classes — until it expires.

- Put it only in `backend/.env`, which is gitignored.
- Never paste it into a chat, an issue, a commit, or a deployed environment.
- When you're done pulling data, **log out of my.unt.edu** to kill the session.
- If you think it leaked: log out immediately. That invalidates it.

`backend/raw/*.txt` files hold page responses, not cookies — those are safe to
share when asking for help.

---

## Step 1 — Log in and reach Class Search

1. Open **https://my.unt.edu** in Chrome, Edge, or Opera and sign in (finish DUO).
2. Click the **Manage Classes** tile.
3. Click **Class Search and Enroll**.
4. Pick **Fall 2026**.
5. Search for anything — `MATH` is fine. Wait for results to appear.

You need a page that has actually talked to the server, which is why you run a
real search rather than stopping at the menu.

---

## Step 2 — Copy the session cookie

1. Press **F12** to open DevTools.
2. Go to the **Network** tab.
3. Press **F5** to reload. The list fills with requests.
4. Click any request whose name starts with `SSR_` or `IScript_`.
5. In the panel that opens, click **Headers** and scroll to **Request Headers**.
6. Find the line starting `cookie:` — right-click it → **Copy value**.

The value is long (500+ characters) and contains `PS_TOKEN=...`. That's correct.

---

## Step 3 — Save it

Create `backend/.env` (no quotes, all on one line):

```
PS_COOKIE=nmstat=...; PS_TOKEN=...; SELFSRV-LSPD-PORTAL-PSJSESSIONID=...
```

While you're there, check the **site number** in the URL of the page you're on.
It looks like `my.unt.edu/psc/ps_6/...` — the `ps_6` part changes between
sessions. If yours isn't `ps_6`, add:

```
PS_SITE=ps_8
```

---

## Step 4 — Check the connection

```bash
cd backend
node unt-fetch.js probe
```

**What good looks like:** `HTTP 200`, a few thousand bytes, and mostly `✓` next
to the markers (`Class Nbr`, `section rows`, `meeting days`).

**What expired looks like:** "myUNT bounced us to the login page." Go back to
Step 2 and grab a fresh cookie — PeopleSoft sessions die after about 20 minutes
idle.

The probe also saves `backend/raw/probe-course-detail.txt`. If the parser found
0 sections, that file is exactly what's needed to fix it (see the bottom).

---

## Step 5 — Pull the classes

```bash
node unt-fetch.js subject MATH     # one subject, to sanity-check
node unt-fetch.js all              # everything, ~1 request/second
```

`all` writes `backend/unt_fall2026_classes.json`.

Keep the browser tab open and logged in while it runs. It paces itself at about
one request per second on purpose — don't remove that delay. This is your
university's registration system, and hammering it during registration week is
both rude and a good way to get noticed.

---

## Step 6 — Load it into the app

```bash
node convert.js unt_fall2026_classes.json   # merges, keeps TAMS annotations
npm run prepare-data                        # rebuilds chunks + bakes ratings
```

Then restart the frontend. `convert.js` backs up the previous catalog to
`courseData.backup-<timestamp>.js` before writing, so a bad import is always
reversible.

---

## Step 7 — Log out

Go back to my.unt.edu and **sign out**. That invalidates the cookie you copied.

---

## If it goes wrong

Each of these is a complete description of a problem — paste one to Claude along
with what you saw, and it's enough to work from.

**"No session cookie"**
> `backend/.env` doesn't exist, or its `PS_COOKIE=` line is missing/misspelled.
> Check the file is in `backend/`, not the project root, and that the value is
> on one line with no quotes.

**"myUNT bounced us to the login page"**
> The cookie expired or was copied incompletely. Redo Steps 1–3. Make sure you
> copied the *whole* value — it should contain `PS_TOKEN=`.

**Probe returns HTTP 200 but 0 sections parsed**
> The page shape differs from what the parser expects. Send
> `backend/raw/probe-course-detail.txt` — it contains the page markup and no
> credentials. Say: *"unt-fetch.js probe returned 200 but parsed 0 sections,
> here's the raw response — please finish the parser against it."*

**"Could not find ICSID on the class search page"**
> UNT's class search is a stateful PeopleSoft form that needs tokens from a
> freshly loaded page, and they aren't where the script looked. Send
> `backend/raw/search-<SUBJECT>-page.txt` and say: *"ICSID isn't where
> unt-fetch.js expects — here's the page, please locate the state tokens."*

**Import ran but the app shows the old courses**
> `prepare-data` regenerates `frontend/public/catalog/`. If you skipped it, the
> app still serves the old chunks. Run `npm run prepare-data` in `backend/`,
> then hard-reload the browser (Ctrl+Shift+R).

**I want to undo an import**
> `frontend/src/courseData.backup-<timestamp>.js` is the catalog from just
> before the import. Copy it over `courseData.js` and run
> `npm run prepare-data`.

---

## What the endpoints actually are

Recorded here so the next person doesn't have to rediscover it.

| | |
|---|---|
| Host | `my.unt.edu`, portal `EMPLOYEE`, node `SA` |
| Site | `/psc/ps_6/` — the number changes per session, override with `PS_SITE` |
| Institution | `NT752` |
| Term (STRM) | `1268` = Fall 2026 |
| Career | `UGRD` |

**Course detail** — `SSR_STUDENT_FL.SSR_CRSE_INFO_FL.GBL`
A plain GET with `ICAJAX=1` and a `CRSE_ID`. Stateless, so it's the reliable
one — but it's keyed by PeopleSoft's internal course id (e.g. `083592`), not by
`MATH 1710`.

**Class search** — `SSR_STUDENT_FL.SSR_CLSRCH_MAIN_FL.GBL`
A POST carrying `ICSID`, `ICStateNum`, and `ICAction`. Stateful: the tokens come
from a freshly loaded search page and the requests must be replayed in order.
This is the one that maps subject → courses, so it's how CRSE_IDs get found.

### Is there a public, login-free source? (checked 2026-07-27)

Short answer: **not for Fall 2026 section data.** Every source was probed:

| Source | Result |
|---|---|
| `my.unt.edu/psc/ps_pub/…` (PeopleSoft public node) | "Site name is not valid" — UNT doesn't run one |
| `my.unt.edu/psc/ps_gst/…` (guest node) | same — doesn't exist |
| `WEBLIB_HCX_CM.H_CLASS_SEARCH` IScript | redirects to login |
| `schedule.unt.edu`, `classsearch.unt.edu` | don't resolve |
| **`catalog.unt.edu`** | **public** (Acalog). Course titles, descriptions, credit hours, prerequisites — but **no sections, times, instructors, or seats** |
| **`vsb.unt.edu`** | **public, guest access, no login** — but only carries terms `202508` (Fall 2025) and `202601` (Spring 2026). No Fall 2026, and its `/api/class-data` returns empty. Stale or being retired. |

Note UNT's VSB term encoding is `YYYY` + `08`=Fall / `01`=Spring — *not* the
`202640` style this repo previously assumed.

So section-level data for the current term lives only behind the myUNT login.
That's a UNT policy choice, not an oversight, and no amount of endpoint hunting
gets around it.

**This does not mean students need cookies.** One person pulls once per term and
bakes the result into the static catalog; everyone else gets plain JSON with no
credentials involved. See "Why nobody else needs a cookie" below.

### CRSE_IDs are stable — harvest them once

The reliable endpoint (`SSR_CRSE_INFO_FL`) is keyed by PeopleSoft's internal
`CRSE_ID` (e.g. `083592` = CSCE 1040), not by `CSCE 1040`. Getting that mapping
is the only part that needs the fragile stateful search.

The good news: **CRSE_ID belongs to the course, not the term.** Harvest the
`course code → CRSE_ID` map once, commit it, and every future term is a loop
over known ids with `STRM` changed — no search, no page state, just stateless
GETs. That turns the yearly refresh from "reverse-engineer PeopleSoft again"
into "run a script."

### Why nobody else needs a cookie

```
you, once per term          every student, every day
─────────────────           ────────────────────────
myUNT (your login)          catalog/index.json      ← static
  → unt-fetch.js            catalog/subjects/*.json ← static
  → convert.js              rmp.json                ← static
  → prepare-data
  → deploy                  no login, no cookie, no backend call
```

The only thing per-student cookies would ever buy is live seat counts, and
collecting session tokens from hundreds of classmates to get them is not a
trade worth making.
