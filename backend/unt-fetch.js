#!/usr/bin/env node
/**
 * Pulls class data straight from myUNT (PeopleSoft Campus Solutions).
 *
 *   node unt-fetch.js probe                 # check the cookie + see what comes back
 *   node unt-fetch.js course 083592         # one course by PeopleSoft CRSE_ID
 *   node unt-fetch.js subject MATH          # every course in a subject
 *   node unt-fetch.js all                   # everything in SUBJECTS below
 *
 * ─── READ THIS FIRST ────────────────────────────────────────────────────────
 * Every myUNT endpoint requires YOUR logged-in session. Nothing here works
 * without it, and the session belongs to you — so this script runs on your
 * machine, with your cookie, and never sends it anywhere except my.unt.edu.
 *
 * Put the cookie in backend/.env as PS_COOKIE=... (that file is gitignored).
 * Never paste it into a chat, a commit, or a deployed environment.
 *
 * ─── WHAT'S CONFIRMED vs INFERRED ───────────────────────────────────────────
 * Confirmed from real captured requests:
 *   - host/site      my.unt.edu, portal EMPLOYEE, node SA
 *   - INSTITUTION    NT752
 *   - STRM           1268  (Fall 2026)
 *   - ACAD_CAREER    UGRD
 *   - course detail  SSR_STUDENT_FL.SSR_CRSE_INFO_FL.GBL, a plain GET with
 *                    ICAJAX=1 and a CRSE_ID — the useful one, because it needs
 *                    no page state
 *   - class search   SSR_STUDENT_FL.SSR_CLSRCH_MAIN_FL.GBL, a POST carrying
 *                    ICSID + ICStateNum + ICAction — stateful, so it has to be
 *                    replayed in sequence from a freshly loaded page
 *
 * Inferred (not yet verified against a live session): the exact response
 * format of each endpoint. PeopleSoft returns either an HTML page or an XML
 * envelope with HTML inside depending on the ICAJAX flag. `probe` saves the
 * raw bytes so the parser can be finished against the real thing rather than
 * against a guess.
 */
const fs   = require('fs');
const path = require('path');

// Load backend/.env into process.env (real environment variables win).
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
} catch {}

const HOST        = 'https://my.unt.edu';
const SITE        = process.env.PS_SITE        || 'ps_6';   // psc/<site>/ — varies per session
const INSTITUTION = process.env.INSTITUTION    || 'NT752';
const STRM        = process.env.PS_STRM        || '1268';
const CAREER      = process.env.ACAD_CAREER    || 'UGRD';

const RAW_DIR = path.join(__dirname, 'raw');
const OUT     = path.join(__dirname, 'unt_fall2026_classes.json');

const SUBJECTS = (process.env.SUBJECTS || 'MATH,CHEM,PHYS,BIOL,CSCE,ENGL,HIST,PSCI,PSYC,ECON,PHIL,TAMS')
  .split(',').map(s => s.trim()).filter(Boolean);

// ─── COOKIE ──────────────────────────────────────────────────────────────────
function loadCookie() {
  if (process.env.PS_COOKIE) return process.env.PS_COOKIE.trim();
  for (const f of ['.env', 'cookie.txt']) {
    const p = path.join(__dirname, f);
    if (!fs.existsSync(p)) continue;
    const txt = fs.readFileSync(p, 'utf8');
    const m = txt.match(/^\s*PS_COOKIE\s*=\s*(.+)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
    if (f === 'cookie.txt' && txt.trim()) return txt.trim();
  }
  return '';
}

const COOKIE = loadCookie();
if (!COOKIE) {
  console.error(`
❌ No session cookie.

   Create backend/.env with a single line:

     PS_COOKIE=PS_TOKEN=...; SELFSRV-LSPD-PORTAL-PSJSESSIONID=...; ...

   See docs/PULLING-UNT-CLASSES.md for how to copy it out of DevTools.
   The cookie is your login — keep it out of git and out of chats.
`);
  process.exit(1);
}

const HEADERS = {
  'Accept': '*/*',
  'Accept-Language': 'en-US,en;q=0.9',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
  'Cookie': COOKIE,
  'Referer': `${HOST}/psc/${SITE}/EMPLOYEE/SA/c/SSR_STUDENT_FL.SSR_MD_SP_FL.GBL`,
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

// PeopleSoft answers an expired session with a redirect to signon, or with a
// page that says so — either way it is NOT data, and retrying won't help.
function looksLikeLogin(status, body, url) {
  if (status === 302 || status === 301) return true;
  if (/signon|SSO|Sign In|psp\/ps\/\?cmd=login/i.test(body.slice(0, 2000))) return true;
  if (/\/psp\/ps\/EMPLOYEE\/SA\/\?cmd=login/i.test(url)) return true;
  return false;
}

async function get(url, opts = {}) {
  const res = await fetch(url, {
    method: opts.body ? 'POST' : 'GET',
    headers: opts.body
      ? { ...HEADERS, 'Content-Type': 'application/x-www-form-urlencoded', 'Origin': HOST }
      : HEADERS,
    body: opts.body,
    redirect: 'manual',
    signal: AbortSignal.timeout(25_000),
  });
  const body = await res.text();
  if (looksLikeLogin(res.status, body, res.headers.get('location') || url)) {
    const err = new Error('SESSION_EXPIRED');
    err.status = res.status;
    throw err;
  }
  return { status: res.status, body };
}

function sessionHelp() {
  console.error(`
❌ myUNT bounced us to the login page — the cookie is stale.

   PeopleSoft sessions die after ~20 minutes idle, and PS_TOKEN carries its own
   expiry. Grab a fresh cookie (docs/PULLING-UNT-CLASSES.md), update
   backend/.env, and run again. Nothing was written.
`);
}

// ─── ENDPOINTS ───────────────────────────────────────────────────────────────
// Course detail — the good one. A stateless GET keyed by CRSE_ID.
function courseDetailUrl(crseId, offerNbr = 1) {
  const q = new URLSearchParams({
    Page: 'SSR_CRSE_INFO_FL', Action: 'U',
    ACAD_CAREER: CAREER, CRSE_ID: String(crseId).padStart(6, '0'),
    CRSE_OFFER_NBR: String(offerNbr), INSTITUTION, STRM,
    RVF_SW: '1', ICAJAX: '1', ICMDTarget: 'start',
  });
  return `${HOST}/psc/${SITE}/EMPLOYEE/SA/c/SSR_STUDENT_FL.SSR_CRSE_INFO_FL.GBL?${q}`;
}

// Class search landing page — needed to harvest ICSID/ICStateNum before any
// search postback will be accepted.
function classSearchUrl() {
  return `${HOST}/psc/${SITE}/EMPLOYEE/SA/c/SSR_STUDENT_FL.SSR_CLSRCH_MAIN_FL.GBL?Page=SSR_CLSRCH_MAIN_FL&Action=U&ACAD_CAREER=${CAREER}&INSTITUTION=${INSTITUTION}&STRM=${STRM}`;
}

function extractStateTokens(html) {
  const pick = name => {
    const m = html.match(new RegExp(`(?:id|name)=["']${name}["'][^>]*value=["']([^"']*)["']`, 'i'))
           || html.match(new RegExp(`${name}["']?\\s*[:=]\\s*["']([^"']+)["']`, 'i'));
    return m ? m[1] : null;
  };
  return { icsid: pick('ICSID'), icStateNum: pick('ICStateNum'), icElementNum: pick('ICElementNum') };
}

// ─── PARSING ─────────────────────────────────────────────────────────────────
// PeopleSoft wraps AJAX responses in an XML envelope with escaped HTML inside.
function unwrap(body) {
  const cdata = [...body.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)].map(m => m[1]).join('\n');
  if (cdata.trim()) return cdata;
  return body;
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(tr|div|p|li)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

const DAYS = { Mo:'Monday', Tu:'Tuesday', We:'Wednesday', Th:'Thursday', Fr:'Friday' };

function parseSections(html, courseKey) {
  const text = stripTags(unwrap(html));
  const sections = [];

  // "Section 110 - Class Nbr 1234" / "110-LEC (1234)" — PeopleSoft renders both
  // shapes depending on the page. Split on whichever appears.
  const blocks = text.split(/(?=(?:Section\s+\d{3}[A-Z]?\s*-\s*Class\s*Nbr|\b\d{3}[A-Z]?-(?:LEC|LAB|REC|SEM|DIS)\b))/i);

  for (const block of blocks) {
    const idM = block.match(/Section\s+(\d{3}[A-Z]?)\s*-\s*Class\s*Nbr\s*(\d{4,6})/i)
             || block.match(/\b(\d{3}[A-Z]?)-(?:LEC|LAB|REC|SEM|DIS)\b[\s\S]{0,40}?\((\d{4,6})\)/i);
    if (!idM) continue;

    const dayTime = block.match(/((?:Mo|Tu|We|Th|Fr){1,5})\s+(\d{1,2}:\d{2}\s*[AP]M)\s*(?:to|-|–)\s*(\d{1,2}:\d{2}\s*[AP]M)/i)
                 || block.match(/((?:Monday|Tuesday|Wednesday|Thursday|Friday)(?:\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday))*)\s+(\d{1,2}:\d{2}[AP]M)\s*(?:to|-|–)\s*(\d{1,2}:\d{2}[AP]M)/i);

    const days = [];
    if (dayTime) {
      const raw = dayTime[1];
      if (/Monday|Tuesday/i.test(raw)) {
        for (const d of Object.values(DAYS)) if (raw.includes(d)) days.push(d);
      } else {
        for (const [abbr, full] of Object.entries(DAYS)) if (raw.includes(abbr)) days.push(full);
      }
    }

    const toMin = s => {
      const m = String(s).match(/(\d{1,2}):(\d{2})\s*([AP])M/i);
      if (!m) return null;
      return ((+m[1] % 12) + (m[3].toUpperCase() === 'P' ? 12 : 0)) * 60 + +m[2];
    };
    const start = dayTime ? toMin(dayTime[2]) : null;
    const end   = dayTime ? toMin(dayTime[3]) : null;

    const roomM  = block.match(/\b([A-Z]{2,5}\s?\d{2,4}[A-Z]?)\b/);
    const instrM = block.match(/([A-Z][a-z]+,\s*[A-Z][a-z]+(?:\s+[A-Z]\.?)?)/);
    const seatsM = block.match(/(?:Open\s+Seats?|Available)\s*:?\s*(\d+)\s*(?:of\s*(\d+))?/i);
    const online = /online|internet|inet|web[- ]based/i.test(block) || !days.length;

    sections.push({
      num: idM[1],
      crn: idM[2],
      instructor: instrM ? instrM[1].split(',').map(x=>x.trim()).reverse().join(' ') : 'Staff',
      type: online ? 'online' : 'inperson',
      seats:    seatsM ? parseInt(seatsM[1], 10) : null,
      maxSeats: seatsM && seatsM[2] ? parseInt(seatsM[2], 10) : null,
      meetings: [{
        days,
        startH: start != null ? Math.floor(start/60) : 0, startM: start != null ? start%60 : 0,
        endH:   end   != null ? Math.floor(end/60)   : 0, endM:   end   != null ? end%60   : 0,
        room: online ? 'Online' : (roomM ? roomM[1] : 'TBA'),
        component: 'Lecture',
      }],
    });
  }

  // De-duplicate on CRN — the same section can appear in several page regions.
  const seen = new Set();
  return sections.filter(s => (seen.has(s.crn) ? false : (seen.add(s.crn), true)))
    .map(s => ({ ...s, id: `${courseKey.replace(/\s+/g,'').toLowerCase()}-${s.crn}` }));
}

// ─── COMMANDS ────────────────────────────────────────────────────────────────
function saveRaw(name, body) {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  const file = path.join(RAW_DIR, name);
  fs.writeFileSync(file, body);
  return file;
}

async function cmdProbe() {
  console.log(`Session check — ${HOST}/psc/${SITE}/ · ${INSTITUTION} · STRM ${STRM}\n`);

  const url = courseDetailUrl(process.argv[3] || '083592');
  console.log(`GET course detail\n  ${url}\n`);
  const { status, body } = await get(url);

  const file = saveRaw('probe-course-detail.txt', body);
  const inner = unwrap(body);
  const text  = stripTags(inner);

  console.log(`  HTTP ${status} · ${body.length.toLocaleString()} bytes`);
  console.log(`  envelope: ${body.trimStart().startsWith('<?xml') ? 'XML/AJAX' : body.trimStart().startsWith('{') ? 'JSON' : 'HTML'}`);
  console.log(`  saved raw -> ${path.relative(process.cwd(), file)}\n`);

  const hits = {
    'Class Nbr':   /Class\s*Nbr/i.test(text),
    'section rows':/Section\s+\d{3}/i.test(text),
    'meeting days':/(Mo|Tu|We|Th|Fr){1,5}\s+\d{1,2}:\d{2}/i.test(text) || /Monday|Tuesday/i.test(text),
    'seat counts': /Open\s+Seats?/i.test(text),
    'instructors': /[A-Z][a-z]+,\s*[A-Z][a-z]+/.test(text),
  };
  console.log('  markers found in the response:');
  for (const [k, v] of Object.entries(hits)) console.log(`    ${v ? '✓' : '·'} ${k}`);

  const parsed = parseSections(body, 'PROBE 0000');
  console.log(`\n  parser extracted ${parsed.length} section(s)`);
  if (parsed.length) console.log('  first:', JSON.stringify(parsed[0], null, 2).split('\n').map(l=>'  '+l).join('\n').trim());

  console.log(`\n  First 600 characters of readable text:\n`);
  console.log(text.slice(0, 600).split('\n').map(l => '    ' + l).join('\n'));
  console.log(`
─────────────────────────────────────────────────────────────────────────────
If the markers above are mostly '·' or the parser found 0 sections, the page
shape differs from what this script expects. Send me the contents of
backend/raw/probe-course-detail.txt (it holds no cookie) and I'll finish the
parser against the real markup.
─────────────────────────────────────────────────────────────────────────────`);
}

async function cmdCourse(crseId) {
  const { body } = await get(courseDetailUrl(crseId));
  const sections = parseSections(body, `CRSE ${crseId}`);
  console.log(`CRSE_ID ${crseId} -> ${sections.length} sections`);
  console.log(JSON.stringify(sections, null, 2));
}

async function cmdSubject(subject) {
  console.log(`Loading class search page to pick up session state…`);
  const { body } = await get(classSearchUrl());
  const state = extractStateTokens(body);
  saveRaw(`search-${subject}-page.txt`, body);

  if (!state.icsid) {
    console.error(`
❌ Could not find ICSID on the class search page.

   PeopleSoft requires ICSID + ICStateNum from a freshly loaded page before it
   will accept a search postback, and they aren't where this script looked.
   backend/raw/search-${subject}-page.txt has the page — send it over and I'll
   pin down where the tokens live.
`);
    process.exit(2);
  }

  console.log(`  ICSID ${state.icsid.slice(0,12)}… · ICStateNum ${state.icStateNum}`);
  const form = new URLSearchParams({
    ICAJAX: '1', ICNAVTYPEDROPDOWN: '0', ICType: 'Panel', ICElementNum: state.icElementNum || '6',
    ICStateNum: state.icStateNum || '1', ICAction: 'SSR_CLSRCH_WRK_SSS_SUBJ_CATLG$18$$0',
    ICSID: state.icsid, ICModelCancel: '0', ICXPos: '0', ICYPos: '0',
    SSR_CLSRCH_WRK_SUBJECT$0: subject, SSR_CLSRCH_WRK_SSS_TERM$0: STRM,
  });

  const res = await get(`${HOST}/psc/${SITE}/EMPLOYEE/SA/c/SSR_STUDENT_FL.SSR_CLSRCH_MAIN_FL.GBL`, { body: form.toString() });
  const file = saveRaw(`search-${subject}-results.txt`, res.body);
  const sections = parseSections(res.body, `${subject} 0000`);
  console.log(`  ${sections.length} section(s) parsed · raw saved to ${path.relative(process.cwd(), file)}`);
  return sections;
}

async function cmdAll() {
  const out = {};
  for (const subject of SUBJECTS) {
    try {
      console.log(`\n── ${subject} ──`);
      const sections = await cmdSubject(subject);
      if (sections?.length) out[subject] = sections;
      await sleep(1200); // be a polite guest on the university's server
    } catch (e) {
      if (e.message === 'SESSION_EXPIRED') { sessionHelp(); process.exit(3); }
      console.error(`  ${subject} failed: ${e.message}`);
    }
  }
  if (!Object.keys(out).length) {
    console.error('\n❌ Nothing parsed — not writing an empty catalog over your good data.');
    process.exit(4);
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(`\n✓ Wrote ${path.relative(process.cwd(), OUT)}`);
  console.log(`  Next: node convert.js unt_fall2026_classes.json && npm run prepare-data\n`);
}

(async () => {
  const [cmd, arg] = process.argv.slice(2);
  try {
    if (cmd === 'probe' || !cmd) await cmdProbe();
    else if (cmd === 'course')  await cmdCourse(arg);
    else if (cmd === 'subject') await cmdSubject(String(arg).toUpperCase());
    else if (cmd === 'all')     await cmdAll();
    else { console.error('Usage: node unt-fetch.js [probe|course <CRSE_ID>|subject <SUBJ>|all]'); process.exit(1); }
  } catch (e) {
    if (e.message === 'SESSION_EXPIRED') { sessionHelp(); process.exit(3); }
    console.error('❌', e.message);
    process.exit(1);
  }
})();
