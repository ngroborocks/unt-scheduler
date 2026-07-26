# 🦅 UNT Schedule Builder
**TAMS · Fall 2026 · Built for UNT Denton**

A full schedule builder with real UNT class data, Rate My Professor ratings, auto-generation, conflict detection, and calendar export.

---

## 🚀 Quick Start

### Step 1 — Install & Run

```bash
# Terminal 1 — Backend API
cd backend
npm install
node server.js
# → http://localhost:3001

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

### Step 2 — Connect Live UNT Data

The app tries to fetch real data automatically using myUNT's **guest portal** (public, no login required).  
For full access including real-time seat counts, paste your myUNT session cookie:

#### How to get your myUNT cookie (30 seconds):
1. Open **https://my.unt.edu** and log in
2. Navigate to **Class Search** (Enrollment tile → Class Search and Enroll)
3. Open **DevTools** → `F12` on Windows / `Cmd+Option+I` on Mac
4. Click the **Network** tab → click any request in the list
5. Scroll to **Request Headers** → find the `Cookie:` line
6. Copy the **entire value** (it's long — that's normal)
7. In the app, click **"○ Demo Mode"** top-right → paste → Save
8. Button turns green: **"● Live Data"** ✓

#### Why this works:
Your URL `my.unt.edu/psc/ps_17/...` uses `ps_17` — UNT's **public guest portal**.  
The app uses this same endpoint to fetch class data without requiring login.  
Your cookie adds authenticated access for seat counts.

---

## 📁 Project Structure

```
unt-scheduler/
├── backend/
│   ├── server.js          # Express API
│   │                        Priority: myUNT-auth → myUNT-guest → VSB → demo
│   └── package.json
└── frontend/
    ├── src/
    │   ├── App.jsx            # Full UI
    │   ├── useScheduler.js    # State + auto-scheduler logic
    │   ├── api.js             # API helpers
    │   ├── main.jsx
    │   └── index.css
    ├── index.html
    ├── vite.config.js
    └── package.json
```

---

## 🌐 Deploy (Free Vercel Hosting)

Share a link with all TAMS students:

### Backend
```bash
cd backend
# Create .env
echo "PS_STRM=1268" >> .env
echo "INSTITUTION=NT752" >> .env
echo "VSB_TERM=202640" >> .env
# Push to GitHub, deploy to Vercel
# Add PS_COOKIE as an environment variable in Vercel dashboard
```

### Frontend
```bash
cd frontend
# Create .env.local
echo "VITE_API_BASE=https://your-backend.vercel.app/api" >> .env.local
# In src/api.js, change:
#   const BASE = '/api'
# to:
#   const BASE = import.meta.env.VITE_API_BASE || '/api'
npm run build
# Deploy /dist to Vercel
```

---

## ✨ Features

| Feature | Status |
|---------|--------|
| Real UNT Fall 2026 sections | ✓ (via myUNT guest + auth) |
| Rate My Professor ratings | ✓ (auto-fetched per instructor) |
| Alternate course groups | ✓ (e.g. HIST 2610, HIST 2620) |
| Section eliminator | ✓ |
| Clash detection | ✓ |
| Auto-generate (backtracking solver) | ✓ |
| Constraint prefs (no 8am, RMP, min days) | ✓ |
| Visual weekly calendar | ✓ |
| ICS export (Google/Apple/Outlook) | ✓ |
| PDF export | ✓ |
| localStorage persistence | ✓ |

---

## 🔧 Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PS_COOKIE` | `''` | myUNT session cookie (full authenticated access) |
| `VSB_COOKIE` | `''` | vsb.unt.edu cookie (legacy VSB fallback) |
| `PS_STRM` | `1268` | PeopleSoft term code for Fall 2026 |
| `INSTITUTION` | `NT752` | UNT institution code |
| `VSB_TERM` | `202640` | Banner term code for Fall 2026 |
| `PORT` | `3001` | Backend port |

---

## 📅 Semester Term Codes

| Semester | PeopleSoft STRM | Banner/VSB Term |
|----------|----------------|----------------|
| Fall 2026 | `1268` | `202640` |
| Spring 2027 | `1272` | `202720` |
| Summer 2027 | `1276` | `202730` |
| Fall 2027 | `1278` | `202740` |

Update `PS_STRM` and `VSB_TERM` each semester.

---

*Made with 🟢 for TAMS @ UNT Denton*
