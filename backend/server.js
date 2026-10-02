const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { lookupProfessor, lookupMany, selfTest, SCHOOL_ID } = require('./rmp.js');

const app = express();
// Local-only tool: only the dev site on this machine may call it. The myUNT
// cookie it can hold is a full login session.
app.use(cors({ origin: ['http://localhost:3000', 'http://127.0.0.1:3000'] }));
app.use(express.json());

const PS_STRM     = process.env.PS_STRM     || '1272';
const INSTITUTION = process.env.INSTITUTION || 'NT752';
let   PS_COOKIE   = process.env.PS_COOKIE   || '';

// ─── HEALTH ──────────────────────────────────────────────────────────────────
app.get('/api/health', (_, res) => res.json({ ok: true, psStrm: PS_STRM }));

// ─── SET COOKIE ──────────────────────────────────────────────────────────────
app.post('/api/cookie', (req, res) => {
  PS_COOKIE = req.body.cookie || '';
  res.json({ ok: true });
});

// ─── SERVE SCRAPED DATA ──────────────────────────────────────────────────────
// If you've run scrape.js, the data is available at /api/scraped
let scrapedData = null;
try {
  const scraped = require('./scraped_sections.json');
  scrapedData = scraped;
  console.log('    Scraped data loaded ✓ —', Object.keys(scraped).length, 'subjects');
} catch { console.log('    No scraped_sections.json — run scrape.js to get live data'); }

app.get('/api/scraped', (req, res) => {
  if (!scrapedData) return res.json({ available: false });
  res.json({ available: true, subjects: Object.keys(scrapedData), data: scrapedData });
});

// ─── SECTIONS PROXY (optional - frontend uses static data as fallback) ────────
app.get('/api/sections', async (req, res) => {
  const { subject, course } = req.query;
  if (!subject || !course) return res.status(400).json({ error: 'subject and course required' });

  // Serve from scraped data if available
  if (scrapedData) {
    const subjectData = scrapedData[subject.toUpperCase()] || [];
    const courseSections = subjectData.filter(s =>
      s.course === course || s.num?.startsWith(course) || s.crn === course
    );
    if (courseSections.length) {
      return res.json({ sections: courseSections, source: 'scraped' });
    }
  }

  if (!PS_COOKIE) return res.json({ sections: [], source: 'no-cookie' });

  try {
    const url = 'https://my.unt.edu/psc/ps_17/EMPLOYEE/SA/s/WEBLIB_SSR_CLSRCH.SSR_CLSRCH_MAIN.FieldFormula.IScript_ClassSearch';
    const body = new URLSearchParams({
      INSTITUTION, STRM: PS_STRM, ACAD_CAREER: 'UGRD',
      SUBJECT: subject.toUpperCase(), CATALOG_NBR: course,
      SSR_OPEN_ONLY: 'N', ICAction: 'SSR_PB_CLASS_SRCH', ICStateNum: '1',
    });
    const r = await axios.post(url, body.toString(), {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: PS_COOKIE,
        'User-Agent': 'Mozilla/5.0',
        Accept: 'text/html,*/*',
      },
      timeout: 12000,
    });
    res.json({ html: typeof r.data === 'string' ? r.data : '', source: 'myunt' });
  } catch (e) {
    res.json({ sections: [], source: 'error', detail: e.message });
  }
});

// ─── RMP PROXY ───────────────────────────────────────────────────────────────
// All the matching, caching and rate limiting lives in rmp.js.
app.get('/api/rmp', async (req, res) => {
  const name = (req.query.name || '').trim();
  res.json({ rmp: await lookupProfessor(name) });
});

// Batch lookup — the frontend coalesces a whole course's instructors into one
// call instead of firing a request per section.
app.post('/api/rmp/batch', async (req, res) => {
  const names = Array.isArray(req.body?.names) ? req.body.names.slice(0, 120) : [];
  res.json({ results: await lookupMany(names) });
});

// Tells you immediately whether RMP changed its schema or school IDs again.
app.get('/api/rmp/health', async (_, res) => {
  try {
    res.json(await selfTest());
  } catch (e) {
    res.status(502).json({ ok: false, schoolId: SCHOOL_ID, error: e.message });
  }
});

// ─── START ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, '127.0.0.1', () => { // not reachable from other devices on the network
  console.log(`\n🦅  UNT Scheduler API  →  http://localhost:${PORT}`);
  console.log(`    RMP school:  UNT Denton (${Buffer.from(SCHOOL_ID, 'base64').toString()})`);
  console.log(`    PeopleSoft:  STRM ${PS_STRM}`);
  console.log(`    Auth cookie: ${PS_COOKIE ? '✓ set' : 'not set'}\n`);
});
