const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

const PS_STRM     = process.env.PS_STRM     || '1268';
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
// Names come in as "First Last" (e.g. "Stephanie Liu", "Paul Marshall")
// UNT Denton RMP School ID = School-1172, base64 encoded
const UNT_RMP_ID = 'U2Nob29sLTExNzI=';

app.get('/api/rmp', async (req, res) => {
  const name = (req.query.name || '').trim();
  if (!name || ['Staff','None','TBA','TAMS Staff'].includes(name))
    return res.json({ rmp: null });

  try {
    const gql = `
      query TeacherSearchQuery($text: String!, $schoolID: ID) {
        newSearch {
          teachers(query: $text, schoolID: $schoolID, first: 8) {
            edges {
              node {
                id
                firstName
                lastName
                avgRating
                numRatings
                wouldTakeAgainPercent
                avgDifficulty
                department
              }
            }
          }
        }
      }
    `;

    const r = await axios.post(
      'https://www.ratemyprofessors.com/graphql',
      { query: gql, variables: { text: name, schoolID: UNT_RMP_ID } },
      {
        headers: {
          'Content-Type': 'application/json',
          // RMP requires this auth header
          'Authorization': 'Basic dGVzdDp0ZXN0',
          'Referer': 'https://www.ratemyprofessors.com/',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120',
          'X-Requested-With': 'XMLHttpRequest',
        },
        timeout: 10000,
      }
    );

    const edges = r.data?.data?.newSearch?.teachers?.edges || [];
    if (!edges.length) return res.json({ rmp: null });

    // Name is "First Last" — try to match by last name, then full name
    const parts    = name.toLowerCase().split(/\s+/);
    const lastName = parts[parts.length - 1];
    const firstName = parts[0];

    // Score each result for best match
    let best = null, bestScore = -1;
    for (const { node: t } of edges) {
      const tFirst = t.firstName.toLowerCase();
      const tLast  = t.lastName.toLowerCase();
      let score = 0;
      if (tLast.includes(lastName))   score += 3;
      if (tFirst.includes(firstName)) score += 2;
      if (score > bestScore) { bestScore = score; best = t; }
    }

    if (!best || bestScore < 2) return res.json({ rmp: null }); // no confident match

    // Decode base64 teacher ID to get numeric ID for URL
    let profId = '';
    try {
      const decoded = Buffer.from(best.id, 'base64').toString(); // "Teacher-NNNN"
      profId = decoded.replace('Teacher-', '');
    } catch {}

    return res.json({
      rmp: {
        rating:         best.avgRating,
        count:          best.numRatings,
        difficulty:     best.avgDifficulty,
        wouldTakeAgain: best.wouldTakeAgainPercent,
        department:     best.department,
        url: profId ? `https://www.ratemyprofessors.com/professor/${profId}` : null,
      },
    });

  } catch (e) {
    console.error('[rmp] error for', name, e.message);
    res.json({ rmp: null });
  }
});

// ─── START ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n🦅  UNT Scheduler API  →  http://localhost:${PORT}`);
  console.log(`    RMP school:  UNT Denton (ID 1172)`);
  console.log(`    PeopleSoft:  STRM ${PS_STRM}`);
  console.log(`    Auth cookie: ${PS_COOKIE ? '✓ set' : 'not set'}\n`);
});
