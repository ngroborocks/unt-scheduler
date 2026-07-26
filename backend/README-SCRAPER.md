# Getting Real UNT Fall 2026 Class Data

## The problem
UNT's class data lives in myUNT (PeopleSoft). There is no public API — the data requires either:
- A browser session cookie (for the authenticated portal)
- The VSB Banner endpoint (sometimes works without a cookie)

## Step 1 — Get your myUNT cookie (2 minutes)

1. Open **Chrome** and go to [my.unt.edu](https://my.unt.edu)
2. Log in with your EUID and password
3. Go to **Enrollment → Class Search and Enroll**
4. Search for any class (e.g. MATH 1710)
5. Open **DevTools**: press `F12` (Windows) or `Cmd+Option+I` (Mac)
6. Click the **Network** tab
7. In the Network tab, click any request in the list (pick one that starts with `ps`)
8. In the right panel, scroll to **Request Headers**
9. Find the line that starts with `cookie:` (lowercase)
10. **Right-click → Copy value** (or select all text after `cookie:` and copy it)

The cookie string will be very long — hundreds of characters. That's normal.

## Step 2 — Run the scraper

```bash
cd unt-scheduler/backend

# Install dependencies if not already done
npm install

# Run the scraper with your cookie
UNT_COOKIE="paste_your_entire_cookie_string_here" node scrape.js
```

### On Windows (PowerShell):
```powershell
$env:UNT_COOKIE="paste_your_cookie_here"
node scrape.js
```

### Using a .env file (easier):
Create `backend/.env` with:
```
UNT_COOKIE=paste_your_entire_cookie_string_here
```
Then just run `node scrape.js`

## Step 3 — Use the data

The scraper outputs two files:
- `backend/scraped_sections.json` — raw data for debugging
- `frontend/src/courseData.generated.js` — ready-to-use courseData.js

To use it:
```bash
cp frontend/src/courseData.generated.js frontend/src/courseData.js
npm run dev  # restart the frontend
```

## What the scraper does

1. **Tries VSB** (`vsb.unt.edu`) — the Banner endpoint, sometimes works without auth
2. **Tries ps_68 guest portal** — UNT's public class search, no login needed
3. **Tries ps and ps_34 portals** — authenticated, requires your cookie

For each subject (MATH, CHEM, PHYS, BIOL, CSCE, ENGL, HIST, PSCI, PSYC, ECON, PHIL, TAMS...) it fetches all sections and cleans them into the app's format.

## Troubleshooting

**"0 sections [none]" for every subject**
- Your cookie probably expired. Get a fresh one from Chrome.
- Make sure you copied the entire `cookie:` value, not just part of it.

**"EAI_AGAIN" errors**
- DNS resolution failed — check your internet connection.

**Some subjects have 0 sections**
- The portal returned a login page. Your cookie may not have auth for all portals. Try ps_68 (guest) first — it should work for most subjects.

## Cookie expires?
PeopleSoft cookies typically last 30–60 minutes. Run the scraper again with a fresh cookie if you get auth errors.
