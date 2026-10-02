#!/usr/bin/env node
/**
 * Builds the site's course catalog from the term feed (vsb.untgrades.app).
 *
 *   node import-term.js                         download spring-2027 and build
 *   node import-term.js --file spring-2027.json  build from a file you already have
 *   node import-term.js --term fall-2027         a different term the feed publishes
 *   node import-term.js --force                  rebuild even if the feed hasn't changed
 *
 * Output is the same chunked catalog as before (frontend/public/catalog/), so the
 * app itself doesn't care where the data came from. That folder is committed to
 * GitHub, and the site is built from the copy in GitHub — the hosting build never
 * contacts the feed. Run this (or the "Update course data" GitHub Action) when you
 * want fresher data, then commit the result.
 *
 * If the feed hasn't changed since the last import, nothing is rewritten, so there
 * is nothing to commit. If the download fails, the existing catalog is left exactly
 * as it is.
 *
 * Uses only Node built-ins (Node 18+).
 */
const fs = require('fs');
const path = require('path');
const { buildCatalog } = require('./build-catalog');

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

const TERM = opt('term') || process.env.TERM_NAME || 'spring-2027';
const FILE = opt('file');
const URL  = process.env.TERM_URL || `https://vsb.untgrades.app/data/${TERM}.json`;
const COURSE_INFO = path.join(__dirname, 'course-info.json');
const RMP_FILE    = path.join(__dirname, '../frontend/public/rmp.json');

// ─── PARSING HELPERS ─────────────────────────────────────────────────────────
const DAY_NAMES = { M: 'Monday', T: 'Tuesday', W: 'Wednesday', R: 'Thursday', F: 'Friday', S: 'Saturday', U: 'Sunday' };

function parseDays(s) {
  return [...String(s || '').toUpperCase()].map(c => DAY_NAMES[c]).filter(Boolean);
}

// "10:10AM" -> { h: 10, m: 10 }
function parseTime(t) {
  const m = String(t || '').match(/(\d{1,2}):(\d{2})\s*([AP])M/i);
  if (!m) return null;
  let h = Number(m[1]);
  const pm = m[3].toUpperCase() === 'P';
  if (pm && h !== 12) h += 12;
  if (!pm && h === 12) h = 0;
  return { h, m: Number(m[2]) };
}

// "01/11/2027 - 05/07/2027" -> { start: "2027-01-11", end: "2027-05-07" }
function parseDates(s) {
  const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? { start: `${m[3]}-${m[1]}-${m[2]}`, end: `${m[6]}-${m[4]}-${m[5]}` } : null;
}

// RMP names are stored "First Middle Last". The feed has "Last,First Middle",
// and co-taught rows list several: "Barr,Alexander, Zhou,Hanquan".
const rmpKeys = new Map(); // lowercase -> exact key in rmp.json
function canonicalName(name) {
  return rmpKeys.get(name.toLowerCase().replace(/\s+/g, ' ')) || name;
}
function parseInstructors(raw) {
  if (!raw || /^(none|staff|tba|tbd)$/i.test(raw.trim())) return [];
  return raw.split(/,\s+/).map(part => {
    const [last, first] = part.split(',').map(s => (s || '').trim());
    const name = first ? `${first} ${last}` : last;
    return canonicalName(name.replace(/\s+/g, ' ').trim());
  }).filter(Boolean);
}

// The scraper occasionally puts an instructor name in the room column on
// unscheduled rows ("Presley,Shannon Renee"), and uses "None" for no room.
function cleanRoom(room) {
  const r = String(room || '').trim();
  if (!r || /^(none|tba|no facility assigned)$/i.test(r)) return 'TBA';
  if (/^unt internet course$/i.test(r)) return 'Online';
  if (/^[^\d]+,[^\d]+$/.test(r)) return 'TBA'; // a person's name, not a room
  return r;
}

// Labels matter beyond display: TAMS rules treat a long once-a-week Lab or
// Recitation differently from a once-a-week "marathon" lecture.
// Frisco is ~40 minutes from Denton. The solver uses this to keep a Denton class
// and a Frisco class from being scheduled back to back.
function campusOf(room) {
  if (!room || room === 'TBA' || room === 'Online') return null;
  return /^(FRLD|Frisco)\b/i.test(room) ? 'Frisco' : 'Denton';
}

function componentFor(index, sectionNum, courseName) {
  if (index === 0) return /\bLAB\b/i.test(courseName || '') ? 'Lab' : 'Lecture';
  if (/^3\d\d$/.test(sectionNum)) return 'Lab';
  return 'Recitation';
}

function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

// ─── ONE ENROLLMENT OPTION -> ONE SECTION ────────────────────────────────────
// For lecture + recitation (+ lab) courses, the feed lists every valid pairing as
// its own option. Each becomes one pickable section with several meetings, so a
// student can never end up with a lecture and a recitation that don't go together.
function adaptOption(courseKey, opt, courseName) {
  const parts = (Array.isArray(opt.linked_sections) && opt.linked_sections.length) ? opt.linked_sections : [opt];
  let anyOnline = false, anyTimed = false, anyTBA = false;

  const meetings = parts.map((p, i) => {
    const room = cleanRoom(p.room);
    const days = parseDays(p.days);
    const start = parseTime(p.start_time), end = parseTime(p.end_time);
    const component = componentFor(i, String(p.section || ''), courseName);
    const who = parseInstructors(p.instructor);
    const base = { room, component };
    if (who.length) base.instructor = who.join(', ');

    if (days.length && start && end) {
      anyTimed = true;
      const campus = campusOf(room);
      return { ...base, days, startH: start.h, startM: start.m, endH: end.h, endM: end.m, ...(campus ? { campus } : {}) };
    }
    if (room === 'Online') anyOnline = true; else anyTBA = true;
    return { ...base, days: [], startH: 0, startM: 0, endH: 0, endM: 0, ...(room === 'Online' ? { online: true } : { tba: true }) };
  });

  const leadNames = parseInstructors(parts[0].instructor || opt.instructor);
  const allNames = [...new Set(parts.flatMap(p => parseInstructors(p.instructor)))];
  const instructor = leadNames[0] || allNames[0] || 'Staff';
  const coInstructors = allNames.filter(n => n !== instructor);

  const type = anyOnline && anyTimed ? 'flipped' : anyOnline && !anyTimed && !anyTBA ? 'online' : 'inperson';
  const dates = parseDates(opt.meeting_dates || parts[0].meeting_dates);
  const classNumbers = String(opt.class_number || parts.map(p => p.class_number).join('+'));

  const sec = {
    id: `${slug(courseKey)}-${slug(classNumbers)}`,
    num: String(opt.section || parts.map(p => p.section).join(' + ')),
    crn: classNumbers,
    instructor,
    type,
    seats: typeof opt.open_seats === 'number' ? opt.open_seats : null,
    maxSeats: typeof opt.total_seats === 'number' ? opt.total_seats : null,
    meetings,
  };
  if (coInstructors.length) sec.coInstructors = coInstructors;
  if (opt.status && opt.status !== 'Open') sec.status = opt.status;           // "Closed", "Wait List"
  if (opt.session && opt.session !== 'Regular Academic Session') sec.session = opt.session;
  if (dates) sec.dates = dates;
  if (anyTBA) sec.timeTBA = true;
  if (meetings.some(m => m.campus === 'Frisco')) sec.campus = 'Frisco';
  return sec;
}

// ─── MAIN ────────────────────────────────────────────────────────────────────
// Returns { feed, raw } — the raw text is hashed to tell whether anything changed.
// (The feed's own updated_at isn't enough: its contents have changed without it.)
async function loadFeed() {
  let raw;
  if (FILE) {
    console.log(`Reading ${FILE}`);
    raw = fs.readFileSync(FILE, 'utf8');
  } else {
    console.log(`Downloading ${URL}`);
    const r = await fetch(URL, { signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    raw = await r.text();
  }
  return { feed: JSON.parse(raw), raw };
}

function termLabel(raw, fallback) {
  // "2027 Spring" -> "Spring 2027"
  const m = String(raw || '').match(/(\d{4})\s+(\w+)/);
  return m ? `${m[2]} ${m[1]}` : (raw || fallback);
}

(async () => {
  let feed, raw;
  try {
    ({ feed, raw } = await loadFeed());
    if (!feed?.courses || !Object.keys(feed.courses).length) throw new Error('feed has no courses');
  } catch (e) {
    if (FILE) { console.error(`❌ Could not read ${FILE}: ${e.message}`); process.exit(1); }
    console.warn(`⚠ Could not get the term feed (${e.message}). Keeping the catalog already in the repo.`);
    process.exit(0);
  }

  // Skip the rebuild when nothing that feeds it has changed — the feed's contents,
  // the course titles/credits file, the ratings file, or this code.
  // That keeps "no new data" from turning into a pointless commit.
  const read = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
  const inputsHash = require('crypto').createHash('sha1')
    .update([TERM, raw, read(COURSE_INFO), read(RMP_FILE),
             read(__filename), read(path.join(__dirname, 'build-catalog.js'))].join('\u0000'))
    .digest('hex').slice(0, 16);
  const META = path.join(__dirname, '../frontend/public/catalog/meta.json');
  const previous = (() => { try { return JSON.parse(read(META)); } catch { return {}; } })();
  if (!args.includes('--force') && previous.inputsHash === inputsHash) {
    console.log(`✓ Already up to date — the feed hasn't changed since the last import. Nothing to commit.`);
    process.exit(0);
  }

  const info = fs.existsSync(COURSE_INFO) ? JSON.parse(fs.readFileSync(COURSE_INFO, 'utf8')) : {};
  if (fs.existsSync(RMP_FILE)) {
    const rmp = JSON.parse(fs.readFileSync(RMP_FILE, 'utf8'));
    for (const name of Object.keys(rmp.ratings || rmp)) rmpKeys.set(name.toLowerCase().replace(/\s+/g, ' '), name);
  }

  const courses = {};
  const windows = {};
  for (const [key, c] of Object.entries(feed.courses)) {
    const opts = c.sections || [];
    if (!opts.length) continue; // not offered this term
    const sections = opts.map(o => adaptOption(key, o, info[key]?.name));
    for (const s of sections) if (s.dates && !s.session) {
      const w = `${s.dates.start}|${s.dates.end}`; windows[w] = (windows[w] || 0) + 1;
    }
    courses[key] = {
      name: info[key]?.name || key,
      credits: info[key]?.credits ?? null,
      verified: true,
      sections,
    };
  }

  // The regular session's dates become the term window (used for calendar export).
  const [termStart, termEnd] = (Object.entries(windows).sort((a, b) => b[1] - a[1])[0]?.[0] || '|').split('|');
  const term = termLabel(feed.term, TERM);

  const result = buildCatalog(courses, {
    term,
    termName: TERM,
    termStart: termStart || null,
    termEnd: termEnd || null,
    source: 'vsb.untgrades.app',
    sourceUpdatedAt: feed.updated_at || null,
    inputsHash,
    strm: undefined,
  });

  const rated = new Set();
  for (const c of Object.values(courses)) for (const s of c.sections) if (rmpKeys.has(s.instructor.toLowerCase())) rated.add(s.instructor);
  console.log(`  ${term}: ${result.courses} courses with sections, term ${termStart} → ${termEnd}`);
  console.log(`  ${rated.size} instructors already have baked ratings (run "npm run ratings" to look up the rest)`);
})().catch(e => { console.error(`❌ ${e.stack || e.message}`); process.exit(1); });
