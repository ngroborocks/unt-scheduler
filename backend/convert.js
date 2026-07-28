#!/usr/bin/env node
/**
 * Imports a class list into frontend/src/courseData.js.
 *
 *   node convert.js                        # reads unt_fall2026_classes.json
 *   node convert.js path/to/classes.csv    # or any .json / .csv / .tsv
 *   node convert.js classes.csv --replace  # discard existing catalog entirely
 *
 * MERGE BEHAVIOR (the important part)
 * ----------------------------------
 * courseData.js holds hand-curated TAMS knowledge that is NOT in any UNT
 * export: which sections are TAMS-designated, which are TAMS-only, the notes
 * shown in the sidebar. A plain overwrite silently destroys all of it.
 *
 * So by default this MERGES: scraped facts (times, rooms, instructors, seats,
 * CRNs) win, curated annotations are carried across by section number/CRN, and
 * courses that only exist in the curated catalog are kept. Use --replace only
 * if you really mean it. The previous file is always backed up first.
 */
const fs   = require('fs');
const path = require('path');

const OUT_FILE = path.join(__dirname, '../frontend/src/courseData.js');

// Annotations that come from us, not from UNT, and must survive a re-import.
const CURATED_COURSE_FIELDS  = ['notes', 'verified'];
const CURATED_SECTION_FIELDS = ['tamsDesignated', 'tamsOnly', 'notes'];

function hasRealMeetings(section) {
  return (section?.meetings || []).some(m => m.days?.length && (m.endH * 60 + m.endM) > (m.startH * 60 + m.startM));
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

// ─── PARSING HELPERS ─────────────────────────────────────────────────────────

// Handles "MWF", "TR", "MoWeFr", "M/W/F", "Monday Wednesday Friday".
function parseDays(raw) {
  const s = String(raw || '').trim();
  if (!s || /^(tba|arr|online|n\/?a)$/i.test(s)) return [];

  const lower = s.toLowerCase();
  if (/monday|tuesday|wednesday|thursday|friday/.test(lower)) {
    return DAY_NAMES.filter(d => lower.includes(d.toLowerCase()));
  }

  const out = [];
  const compact = s.replace(/[^A-Za-z]/g, '');
  for (let i = 0; i < compact.length; i++) {
    const two = compact.slice(i, i + 2);
    const one = compact[i];
    if (/^(mo|tu|we|th|fr)$/i.test(two)) {
      out.push({ mo: 'Monday', tu: 'Tuesday', we: 'Wednesday', th: 'Thursday', fr: 'Friday' }[two.toLowerCase()]);
      i++; continue;
    }
    const single = { M: 'Monday', T: 'Tuesday', W: 'Wednesday', R: 'Thursday', F: 'Friday', U: 'Thursday' }[one.toUpperCase()];
    if (single) out.push(single);
  }
  return [...new Set(out)].sort((a, b) => DAY_NAMES.indexOf(a) - DAY_NAMES.indexOf(b));
}

// "9:05AM", "09:05", "9:05 a.m.", "1425" -> minutes since midnight
function parseClock(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{1,2}):(\d{2})\s*([ap])\.?m\.?$/i);
  if (m) {
    let h = +m[1] % 12;
    if (m[3].toLowerCase() === 'p') h += 12;
    return h * 60 + +m[2];
  }
  m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m) return +m[1] * 60 + +m[2];
  m = s.match(/^(\d{1,2})\s*([ap])\.?m\.?$/i);
  if (m) return ((+m[1] % 12) + (m[2].toLowerCase() === 'p' ? 12 : 0)) * 60;
  return null;
}

// "9:05AM - 9:55AM" / "9:05AM to 9:55AM" / "0905-0955"
function parseTimeRange(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const parts = s.split(/\s*(?:-|–|—|to)\s*/i).filter(Boolean);
  if (parts.length < 2) return null;
  const start = parseClock(parts[0]), end = parseClock(parts[1]);
  if (start == null || end == null) return null;
  return { start, end };
}

function meetingFrom(days, range, room, component) {
  return {
    days,
    startH: Math.floor(range.start / 60), startM: range.start % 60,
    endH:   Math.floor(range.end   / 60), endM:   range.end   % 60,
    room:   room || 'TBA',
    component: component || 'Lecture',
  };
}

// "Brozovic,Douglas" -> "Douglas Brozovic"
function cleanInstructor(raw) {
  let s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s || /^(none|staff|tba|tbd)$/i.test(s)) return 'Staff';
  if (s.includes(',')) {
    const [last, first] = s.split(',').map(x => x.trim());
    s = `${first} ${last}`.trim();
  }
  return s;
}

function courseKeyOf(subject, number) {
  return `${String(subject).toUpperCase().trim()} ${String(number).toUpperCase().trim()}`.replace(/\s+/g, ' ');
}

function sectionId(key, num, crn) {
  return `${key.replace(/\s+/g, '').toLowerCase()}-${num || crn || Math.random().toString(36).slice(2, 7)}`;
}

// ─── INPUT FORMATS ───────────────────────────────────────────────────────────

function splitCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === '\t') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}

// Maps whatever the export calls its columns onto what we need.
const COLUMN_ALIASES = {
  subject:    ['subject', 'subj', 'subject code'],
  number:     ['catalog', 'catalog nbr', 'catalog number', 'course number', 'course nbr', 'course', 'nbr'],
  key:        ['course code', 'class', 'course id', 'course key'],
  title:      ['title', 'course title', 'descr', 'description', 'long title', 'course descr'],
  section:    ['section', 'sect', 'class section', 'section number'],
  crn:        ['crn', 'class nbr', 'class number', 'classnbr'],
  credits:    ['credits', 'units', 'credit hours', 'hours', 'min units'],
  days:       ['days', 'meeting days', 'pattern', 'days and times', 'meeting pattern'],
  time:       ['time', 'times', 'meeting time', 'start/end', 'class time'],
  start:      ['start', 'start time', 'begin time', 'meeting start'],
  end:        ['end', 'end time', 'meeting end'],
  room:       ['room', 'location', 'facility', 'bldg/room', 'building room', 'facility id'],
  instructor: ['instructor', 'instructors', 'professor', 'teacher', 'primary instructor', 'instructor name', 'name'],
  seats:      ['open seats', 'seats available', 'available seats', 'seats open', 'open'],
  enrolled:   ['tot enrl', 'total enrolled', 'enrolled', 'enrl tot', 'enrollment total'],
  capacity:   ['capacity', 'enrollment cap', 'max enrollment', 'class capacity', 'enrl cap', 'cap enrl'],
  component:  ['component', 'type', 'class type', 'instruction mode', 'ssr component', 'mode'],
  session:    ['session', 'session code', 'academic session'],
  department: ['department', 'dept', 'acad org'],
};

// UNT's registrar export writes delivery mode in words.
function modeToType(mode) {
  const m = String(mode || '').toLowerCase();
  if (/100% online|online|internet|web/.test(m)) return 'online';
  if (/hybrid|blended/.test(m)) return 'hybrid';
  if (/face to face|in.?person|classroom/.test(m)) return 'inperson';
  return null;
}

function headerMap(header) {
  const norm = h => String(h).toLowerCase().replace(/[^a-z0-9/ ]/g, ' ').replace(/\s+/g, ' ').trim();
  const map = {};
  header.forEach((h, i) => {
    const n = norm(h);
    for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
      if (map[field] === undefined && aliases.includes(n)) map[field] = i;
    }
  });
  return map;
}

function fromRows(rows) {
  const map = headerMap(rows[0]);
  // An export with no credits column must not assert credit hours. Guessing 3
  // would silently break the credit counter and the TAMS 12-hour minimum.
  const hasCredits = map.credits !== undefined;
  if (map.subject === undefined && map.key === undefined) {
    throw new Error(
      `Could not find a course-code column. Header was:\n  ${rows[0].join(' | ')}\n` +
      `Add the right name to COLUMN_ALIASES in convert.js.`);
  }

  const courses = {};
  for (const row of rows.slice(1)) {
    const get = f => (map[f] === undefined ? '' : String(row[map[f]] ?? '').trim());

    let key;
    if (map.key !== undefined && get('key')) {
      const m = get('key').match(/^([A-Za-z]{2,6})\s*(\d{3,4}[A-Za-z]?)/);
      if (!m) continue;
      key = courseKeyOf(m[1], m[2]);
    } else {
      if (!get('subject') || !get('number')) continue;
      key = courseKeyOf(get('subject'), get('number'));
    }

    // Meeting time: either one "days and times" column or separate columns.
    let days = parseDays(get('days'));
    let range = parseTimeRange(get('time'));
    if (!range && (get('start') || get('end'))) {
      const s = parseClock(get('start')), e = parseClock(get('end'));
      if (s != null && e != null) range = { start: s, end: e };
    }
    if (!days.length && get('days')) {
      // "Monday Wednesday Friday 9:05AM - 9:55AM" all in one cell
      const cell = get('days');
      days = parseDays(cell.replace(/\d.*$/, ''));
      if (!range) range = parseTimeRange(cell.replace(/^[^\d]*/, ''));
    }

    const modeType = modeToType(get('component'));
    const component = modeType ? 'Lecture' : (get('component') || 'Lecture');
    const online = modeType === 'online'
      || /online|internet|inet|web|async/i.test(`${get('room')} ${get('component')}`)
      || (!days.length && !range && modeType === null);

    // Some exports (UNT's registrar listing, for one) carry enrollment but no
    // meeting pattern at all. Those sections are real, but their times are
    // unknown — and a section with unknown times must never be quietly treated
    // as "conflicts with nothing", or the scheduler will hand out schedules
    // that look valid and aren't.
    const hasTimes = !!(days.length && range);
    const timesUnknown = !hasTimes && modeType !== 'online';

    const num = get('section') || get('crn');
    const id = sectionId(key, num, get('crn'));

    if (!courses[key]) {
      courses[key] = {
        name: get('title') || key,
        credits: hasCredits ? (parseFloat(get('credits')) || 3) : null,
        verified: true,
        sections: [],
      };
    }
    if (!courses[key].name || courses[key].name === key) courses[key].name = get('title') || courses[key].name;

    // Multiple rows for one section (lecture + lab) become extra meetings.
    let sec = courses[key].sections.find(s => s.num === num && s.crn === get('crn'));
    if (!sec) {
      const cap  = get('capacity') ? parseInt(get('capacity'), 10) : null;
      const enrl = get('enrolled') ? parseInt(get('enrolled'), 10) : null;
      // Open seats: given directly, or derived from capacity minus enrolled.
      const open = get('seats') ? parseInt(get('seats'), 10)
                 : (cap != null && enrl != null ? Math.max(0, cap - enrl) : null);

      sec = {
        id, num, crn: get('crn'),
        instructor: cleanInstructor(get('instructor')),
        type: online ? 'online' : (modeType === 'hybrid' ? 'hybrid' : 'inperson'),
        seats: open,
        maxSeats: cap,
        meetings: [],
      };
      if (timesUnknown) sec.timesUnknown = true;
      if (get('session') && !/regular/i.test(get('session'))) sec.session = get('session');
      courses[key].sections.push(sec);
    }
    if (days.length && range) sec.meetings.push(meetingFrom(days, range, get('room'), component));
    else if (!sec.meetings.length) sec.meetings.push({ days: [], startH: 0, startM: 0, endH: 0, endM: 0, room: online ? 'Online' : 'TBA', component });
  }
  return courses;
}

// Already-shaped JSON (from browser-scraper.js) or a flat array of section rows.
function fromJSON(data) {
  if (Array.isArray(data)) {
    if (!data.length) return {};
    const header = Object.keys(data[0]);
    return fromRows([header, ...data.map(o => header.map(h => o[h]))]);
  }
  const first = Object.values(data)[0];
  if (first && Array.isArray(first.sections)) return data; // scraper shape
  if (first && Array.isArray(first)) {                      // { MATH: [rows] }
    const flat = Object.values(data).flat();
    const header = Object.keys(flat[0]);
    return fromRows([header, ...flat.map(o => header.map(h => o[h]))]);
  }
  throw new Error('Unrecognized JSON shape — expected { "MATH 1710": { sections: [...] } } or an array of section rows.');
}

// ─── MERGE ───────────────────────────────────────────────────────────────────

async function readExistingCatalog() {
  if (!fs.existsSync(OUT_FILE)) return {};
  try {
    const mod = await import('file://' + OUT_FILE.replace(/\\/g, '/') + '?t=' + Date.now());
    return mod.REAL_COURSES || {};
  } catch (e) {
    console.warn('⚠ Could not read the existing catalog (' + e.message + ') — nothing to merge.');
    return {};
  }
}

function mergeCatalogs(oldCourses, newCourses) {
  const merged = {};
  const report = { added: [], updated: [], keptOnly: [], annotationsCarried: 0, timesPreserved: 0, creditsPreserved: 0 };

  for (const [key, incoming] of Object.entries(newCourses)) {
    const prior = oldCourses[key];
    if (!prior) { merged[key] = incoming; report.added.push(key); continue; }

    const course = { ...incoming };
    if (course.credits == null && prior.credits != null) { course.credits = prior.credits; report.creditsPreserved++; }
    for (const f of CURATED_COURSE_FIELDS) {
      if (prior[f] !== undefined && incoming[f] === undefined) course[f] = prior[f];
    }
    if (prior.notes) course.notes = prior.notes;

    course.sections = incoming.sections.map(sec => {
      const match = (prior.sections || []).find(p =>
        (sec.crn && p.crn && p.crn === sec.crn) || (sec.num && p.num === sec.num));
      if (!match) return sec;
      const out = { ...sec };
      for (const f of CURATED_SECTION_FIELDS) {
        if (match[f] !== undefined) { out[f] = match[f]; report.annotationsCarried++; }
      }
      // An import that carries no meeting pattern must not erase times we
      // already have. Known times always beat "unknown".
      if (!hasRealMeetings(sec) && hasRealMeetings(match)) {
        out.meetings = match.meetings;
        delete out.timesUnknown;
        if (match.type && match.type !== 'online') out.type = match.type;
        report.timesPreserved++;
      }
      return out;
    });

    // Curated sections the import didn't include (e.g. TAMS-only sections that
    // never show up in a public export) are preserved rather than dropped.
    for (const p of prior.sections || []) {
      const stillThere = course.sections.some(s =>
        (p.crn && s.crn === p.crn) || (p.num && s.num === p.num));
      if (!stillThere && (p.tamsOnly || p.tamsDesignated || hasRealMeetings(p))) course.sections.push(p);
    }

    merged[key] = course;
    report.updated.push(key);
  }

  for (const [key, prior] of Object.entries(oldCourses)) {
    if (!merged[key]) { merged[key] = prior; report.keptOnly.push(key); }
  }

  return { merged, report };
}

// ─── WRITE ───────────────────────────────────────────────────────────────────

function render(courses) {
  const keys = Object.keys(courses).sort();
  const ordered = {};
  for (const k of keys) ordered[k] = courses[k];
  const sections = keys.reduce((n, k) => n + courses[k].sections.length, 0);

  return [
    `// ─── UNT COURSE CATALOG ──────────────────────────────────────────────────────`,
    `// GENERATED by backend/convert.js on ${new Date().toISOString().slice(0, 10)}`,
    `// ${keys.length} courses · ${sections} sections · Fall 2026 (STRM 1268)`,
    `//`,
    `// Data only — lookup and search live in courseSearch.js. Re-running the`,
    `// importer merges instead of overwriting, so curated fields (tamsDesignated,`,
    `// tamsOnly, notes) added here by hand are preserved.`,
    `//`,
    `// Days are full names; times are 24h (9:05am -> startH:9, startM:5).`,
    ``,
    `export const DAY_TO_KEY = {`,
    `  Monday:'M', Tuesday:'T', Wednesday:'W', Thursday:'R', Friday:'F',`,
    `};`,
    ``,
    `export const REAL_COURSES = ${JSON.stringify(ordered, null, 2)};`,
    ``,
  ].join('\n');
}

// ─── MAIN ────────────────────────────────────────────────────────────────────

(async () => {
  const args = process.argv.slice(2);
  const replace = args.includes('--replace');
  const inFile = path.resolve(args.find(a => !a.startsWith('--')) || path.join(__dirname, 'unt_fall2026_classes.json'));

  if (!fs.existsSync(inFile)) {
    console.error(`❌ Input file not found: ${inFile}`);
    console.error(`   Usage: node convert.js <classes.json|classes.csv> [--replace]`);
    process.exit(1);
  }

  const ext = path.extname(inFile).toLowerCase();
  const raw = /^.(xls|xlsx|xlsm)$/.test(ext) ? '' : fs.readFileSync(inFile, 'utf8');

  let incoming;
  try {
    if (ext === '.xls' || ext === '.xlsx' || ext === '.xlsm') {
      const XLSX = require('xlsx');
      const wb = XLSX.readFile(inFile);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      console.log();
  console.log();
      const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
      incoming = fromRows(grid.filter(r => r.some(c => String(c).trim())));
    } else {
      incoming = ext === '.json' ? fromJSON(JSON.parse(raw)) : fromRows(splitCSV(raw));
    }
  } catch (e) {
    console.error(`❌ Could not parse ${path.basename(inFile)}: ${e.message}`);
    process.exit(1);
  }

  const inCount = Object.keys(incoming).length;
  const inSections = Object.values(incoming).reduce((n, c) => n + c.sections.length, 0);
  if (!inCount) { console.error('❌ Parsed 0 courses — check the column names.'); process.exit(1); }
  console.log(`✓ Parsed ${inCount} courses / ${inSections} sections from ${path.basename(inFile)}`);

  const existing = replace ? {} : await readExistingCatalog();
  const { merged, report } = mergeCatalogs(existing, incoming);

  if (fs.existsSync(OUT_FILE)) {
    const backup = OUT_FILE.replace(/\.js$/, `.backup-${Date.now()}.js`);
    fs.copyFileSync(OUT_FILE, backup);
    console.log(`✓ Backed up previous catalog → ${path.basename(backup)}`);
  }

  fs.writeFileSync(OUT_FILE, render(merged));

  const total = Object.keys(merged).length;
  const totalSections = Object.values(merged).reduce((n, c) => n + c.sections.length, 0);
  console.log(`\n  new courses:        ${report.added.length}${report.added.length ? ' — ' + report.added.slice(0, 8).join(', ') + (report.added.length > 8 ? '…' : '') : ''}`);
  console.log(`  updated courses:    ${report.updated.length}`);
  console.log(`  kept (not in file): ${report.keptOnly.length}${report.keptOnly.length ? ' — ' + report.keptOnly.slice(0, 8).join(', ') + (report.keptOnly.length > 8 ? '…' : '') : ''}`);
  console.log(`  TAMS annotations carried across: ${report.annotationsCarried}`);
  console.log(`\n✓ Wrote ${total} courses / ${totalSections} sections → frontend/src/courseData.js`);
  console.log(`  Restart the frontend: npm run dev\n`);
})();
