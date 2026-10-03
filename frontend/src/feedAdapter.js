// ─── TERM FEED → APP SECTIONS ────────────────────────────────────────────────
// Turns the vsb.untgrades.app term feed (schema v2) into the app's courses and
// sections. Pure functions, no I/O, so the same code runs in two places:
//   - backend/import-term.js builds the built-in catalog with it
//   - catalog.js uses it in the browser for the "VSB (live)" data source
// and the MATH 1680 test (backend/test) checks it against myUNT.
//
// Feed shape: courses -> "MATH 1680" -> sections[] (one per enrollment option)
// -> meetings[] (lecture, recitation, lab — each with days "MWF", start_time
// "1:25PM", room "Wh 316", instructor "Last,First", section, class_number).
// linked_sections[] holds the same rows plus per-class seat counts.
//
// Row cleanup follows clean_meeting() in class_stats.py (the source of truth),
// plus a few extra fixes the UI needs (waitlist text, "Closed", names in the
// room column, rows the scraper merged together). Ids never depend on cleanup:
// a section id is always `${slug(course)}-${slug(option class_number)}`.

const DAY_NAMES = { M: 'Monday', T: 'Tuesday', W: 'Wednesday', R: 'Thursday', F: 'Friday', S: 'Saturday', U: 'Sunday' };

export function parseDays(s) {
  return [...String(s || '').toUpperCase()].map(c => DAY_NAMES[c]).filter(Boolean);
}

// "10:10AM" -> { h: 10, m: 10 }
export function parseTime(t) {
  const m = String(t || '').match(/(\d{1,2}):(\d{2})\s*([AP])M/i);
  if (!m) return null;
  let h = Number(m[1]);
  const pm = m[3].toUpperCase() === 'P';
  if (pm && h !== 12) h += 12;
  if (!pm && h === 12) h = 0;
  return { h, m: Number(m[2]) };
}

// "01/11/2027 - 05/07/2027" -> { start: "2027-01-11", end: "2027-05-07" }
export function parseDates(s) {
  const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? { start: `${m[3]}-${m[1]}-${m[2]}`, end: `${m[6]}-${m[4]}-${m[5]}` } : null;
}

// One or more people: "Last,First Middle" or "A,B, C,D" (co-taught).
const NAMES_RE = /^[^\d,]+,[^\d,]+(,\s+[^\d,]+,[^\d,]+)*$/;
// Same pattern class_stats.py uses, plus the waitlist variant it doesn't handle.
const OPEN_SEATS_RE = /Open Seats\s+(\d+)\s+of\s+(\d+)/i;
const WAITLIST_RE   = /Waitlist Available Places\s+(\d+)\s+of\s+(\d+)/i;
const isNone  = s => { const t = String(s ?? '').trim(); return !t || /^none$/i.test(t); };
const isNames = s => NAMES_RE.test(String(s || '').trim()) && !/internet/i.test(s);

// The scraper shifts some rows one column left — mostly unscheduled sections
// (thesis, independent study): the instructor lands in `room`, the seat text
// ("Open Seats 10 of 10") lands in `instructor`, and the numeric seat fields
// are empty. Put each value back where it belongs (class_stats.clean_meeting).
export function fixRow(p) {
  let room = String(p.room ?? '').trim();
  let instructor = String(p.instructor ?? '').trim();
  let seats = null, waitlist = false, closed = false, fixed = false;

  const open = instructor.match(OPEN_SEATS_RE);
  const wait = !open && instructor.match(WAITLIST_RE);
  if (open || wait || /^closed$/i.test(instructor)) {
    // Status text in the instructor column: instructor = room, room = none.
    fixed = true;
    if (open) seats = { open: Number(open[1]), total: Number(open[2]) };
    else if (wait) waitlist = true;            // "999 of 999" is not a seat count
    else closed = true;
    instructor = isNames(room) ? room : '';    // "None" (or a room code) is no instructor
    room = '';
  } else if (isNames(room)) {
    // A person's name in the room column without seat text: the room is unknown.
    fixed = true;
    if (isNone(instructor)) instructor = room;
    room = '';
  }
  return { room, instructor, seats, waitlist, closed, fixed };
}

// Display room: "TBA" when unknown, "Online" for UNT's internet-course marker.
export function cleanRoom(room) {
  const r = String(room || '').trim();
  if (!r || /^(none|tba|no facility assigned)$/i.test(r)) return 'TBA';
  if (/internet/i.test(r)) return 'Online';
  // Merged rows: "FRLD 460 FRLD 460" -> "FRLD 460", "Wh 217 Wh 221" -> "Wh 217 / Wh 221".
  const units = splitRooms(r);
  if (units && units.length > 1) {
    const real = [...new Set(units.filter(u => !/^(none|tba|no facility assigned)$/i.test(u)))];
    if (!real.length) return 'TBA';
    if (real.every(u => /internet/i.test(u))) return 'Online';
    return real.join(' / ');
  }
  return r;
}

// class_stats.py campus rule: FRLD = UNT Frisco (Frisco Landing); other
// in-person rooms are Denton; online and unknown rooms have no campus.
export function campusOf(room) {
  if (!room || room === 'TBA' || room === 'Online') return null;
  return /^(FRLD|Frisco)\b/i.test(room) ? 'Frisco' : 'Denton';
}

const EMPTY_NAME = /^(none|staff|tba|tbd)$/i;

// "Barr,Alexander, Zhou,Hanquan" -> ["Alexander Barr", "Hanquan Zhou"].
// "None"/blank -> [] (shown as TBA). Anything that still isn't a name after
// fixRow is reported through `onBad` and dropped instead of shown raw.
export function parseInstructors(raw, canonical = n => n, onBad) {
  const s = String(raw || '').trim();
  if (!s || EMPTY_NAME.test(s)) return [];
  // "None, Lee,Annie Seong": drop the empty slot, keep the person.
  // Merged rows too: "Kim,Myungsup Kim,Myungsup", "None None", "Lineros,Jose None None".
  const people = splitPeople(s).flatMap(u => u.split(/,\s+/)).map(p => p.trim()).filter(p => p && !EMPTY_NAME.test(p));
  if (!people.length) return [];
  if (/\d/.test(s) || /seats|waitlist|available places|^closed$/i.test(s)
      || people.some(p => !/^[^,]+,[^,]+$/.test(p))) { onBad?.(s); return []; }
  return [...new Set(people.map(part => {
    const [last, first] = part.split(',').map(x => (x || '').trim());
    return canonical(`${first} ${last}`.replace(/\s+/g, ' ').trim());
  }).filter(Boolean))];
}

// ─── ROWS THE SCRAPER MERGED ────────────────────────────────────────────────
// A class that meets at several times (e.g. two Friday blocks) comes as several
// rows with the same class_number, and each row's room/instructor holds every
// row's value joined by spaces: "Wh 217 Wh 221", "None Yang,Xi",
// "Fard,Fariba Fard,Fariba". Split them back out when the pieces line up with
// the rows; otherwise give every row the distinct values.
const ROOM_UNIT = /No Facility Assigned|UNT Internet Course|None|TBA|[^\s\d]+ \S*\d\S*/g;
function splitRooms(s) {
  const str = String(s || '').trim();
  const units = str.match(ROOM_UNIT) || [];
  return units.join(' ') === str ? units : null;
}
// A new person starts at "None", after "None", or at a "Last,First" word once
// the current one already has its comma ("Hunt Von Last,First" stays whole;
// "A,B, C,D" stays one co-taught unit).
function splitPeople(s) {
  const units = [];
  for (const w of String(s || '').trim().split(/\s+/).filter(Boolean)) {
    const prev = units[units.length - 1];
    const starts = prev === undefined || /^none$/i.test(w) || /^none$/i.test(prev)
      || (/^[^,]+,[^,]/.test(w) && !prev.endsWith(',') && prev.split(/,\s+/).pop().includes(','));
    if (starts) units.push(w); else units[units.length - 1] += ' ' + w;
  }
  return units;
}
function unmergeRows(rows) {
  const byClass = new Map();
  rows.forEach((r, i) => {
    const k = String(r.class_number ?? '');
    if (!byClass.has(k)) byClass.set(k, []);
    byClass.get(k).push(i);
  });
  const out = rows.map(r => ({ ...r }));
  for (const idx of byClass.values()) {
    if (idx.length < 2) continue;
    const n = idx.length;
    const rooms = splitRooms(rows[idx[0]].room);
    if (rooms && rooms.length > 1) {
      const uniq = [...new Set(rooms)];
      const shared = uniq.length === 1 ? uniq[0] : uniq.filter(u => !isNone(u)).join(' / ') || 'None';
      idx.forEach((ri, j) => { out[ri].room = rooms.length === n ? rooms[j] : shared; });
    }
    const instr = String(rows[idx[0]].instructor ?? '');
    if (OPEN_SEATS_RE.test(instr) || WAITLIST_RE.test(instr) || /^closed$/i.test(instr.trim())) continue;
    // Instructors: the slots are often "Name None None", so give every row of
    // the class the distinct people rather than leaving later rows blank.
    const people = splitPeople(instr);
    if (people.length > 1) {
      const shared = [...new Set(people.filter(p => !isNone(p)))].join(', ') || 'None';
      idx.forEach(ri => { out[ri].instructor = shared; });
    }
  }
  return out;
}

// Lecture first; later classes are recitations unless numbered 3xx (labs).
function componentFor(classIndex, sectionNum, courseName) {
  if (classIndex === 0) return /\bLAB(ORATORY)?\b/i.test(courseName || '') ? 'Lab' : 'Lecture';
  if (/^3\d\d$/.test(sectionNum)) return 'Lab';
  return 'Recitation';
}

export const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// One enrollment option -> one pickable section with every meeting it needs, so
// a student can never end up with a lecture and recitation that don't go together.
export function adaptOption(courseKey, opt, courseName, ctx = {}) {
  // class_stats.py reads `linked_sections or [opt]`, which is enough for counting
  // classes. For the timetable we need `meetings`: a class that meets at two
  // different times (ECON 5340: W 2:25 and R 2:25–5:15) has one linked_sections
  // row but a meetings row per time.
  const raw = opt.meetings?.length ? opt.meetings
    : opt.linked_sections?.length ? opt.linked_sections : [opt];
  const canonical = ctx.canonical || (n => n);
  const bad = msg => ctx.onIssue?.({ course: courseKey, section: opt.section, issue: msg });
  let anyOnline = false, anyTimed = false, anyTBA = false;
  let recoveredSeats = null, waitlist = false, closed = false;

  const fixedParts = unmergeRows(raw).map(p => {
    const f = fixRow(p);
    if (f.seats && !recoveredSeats) recoveredSeats = f.seats;
    if (f.waitlist) waitlist = true;
    if (f.closed) closed = true;
    return { ...p, room: f.room, instructor: f.instructor };
  });

  // Ids are saved in students' schedules, so they come straight from the
  // option's own class_number/section ("6085+6220", "002 + 206"), never from
  // the row count (a class meeting twice a week is two rows, one class).
  const classOrder = [...new Set(fixedParts.map(p => String(p.class_number ?? '')))];
  const sectionOrder = [...new Set(fixedParts.map(p => String(p.section ?? '')))];
  const classNumbers = String(opt.class_number || classOrder.join('+'));
  const sectionLabel = String(opt.section || sectionOrder.join(' + '));

  const seen = new Set();
  const meetings = [];
  for (const p of fixedParts) {
    const room = cleanRoom(p.room);
    const days = parseDays(p.days);
    const start = parseTime(p.start_time), end = parseTime(p.end_time);
    const component = componentFor(classOrder.indexOf(String(p.class_number ?? '')), String(p.section || ''), courseName);
    const who = parseInstructors(p.instructor, canonical, v => bad(`unreadable instructor "${v}"`));
    const base = { room, component, section: String(p.section || ''), classNumber: String(p.class_number || '') };
    if (who.length) base.instructor = who.join(', ');

    let m;
    if (days.length && start && end) {
      anyTimed = true;
      const campus = campusOf(room);
      m = { ...base, days, startH: start.h, startM: start.m, endH: end.h, endM: end.m, ...(campus ? { campus } : {}) };
    } else {
      if (room === 'Online') anyOnline = true; else anyTBA = true;
      m = { ...base, days: [], startH: 0, startM: 0, endH: 0, endM: 0, ...(room === 'Online' ? { online: true } : { tba: true }) };
    }
    const sig = JSON.stringify(m);           // merged rows can repeat a meeting exactly
    if (!seen.has(sig)) { seen.add(sig); meetings.push(m); }
  }

  const leadNames = parseInstructors(fixedParts[0].instructor, canonical);
  const allNames = [...new Set(fixedParts.flatMap(p => parseInstructors(p.instructor, canonical)))];
  const instructor = leadNames[0] || allNames[0] || 'TBA';
  const coInstructors = allNames.filter(n => n !== instructor);

  const type = anyOnline && anyTimed ? 'flipped' : anyOnline && !anyTimed && !anyTBA ? 'online' : 'inperson';
  const dates = parseDates(opt.meeting_dates || raw[0].meeting_dates);

  const seats = typeof opt.open_seats === 'number' ? opt.open_seats : recoveredSeats ? recoveredSeats.open : null;
  const maxSeats = typeof opt.total_seats === 'number' ? opt.total_seats : recoveredSeats ? recoveredSeats.total : null;

  const sec = {
    id: `${slug(courseKey)}-${slug(classNumbers)}`,
    num: sectionLabel,
    crn: classNumbers,
    instructor,
    type,
    seats,
    maxSeats,
    meetings,
  };
  if (coInstructors.length) sec.coInstructors = coInstructors;
  const status = opt.status && opt.status !== 'Open' ? opt.status
    : closed ? 'Closed' : waitlist ? 'Wait List' : null;
  if (status) sec.status = status;                       // "Closed", "Wait List"
  if (opt.session && opt.session !== 'Regular Academic Session') sec.session = opt.session;
  if (dates) sec.dates = dates;
  if (anyTBA) sec.timeTBA = true;
  if (meetings.some(m => m.campus === 'Frisco')) sec.campus = 'Frisco';
  return sec;
}

// "2027 Spring" -> "Spring 2027"
export function termLabel(raw, fallback) {
  const m = String(raw || '').match(/(\d{4})\s+(\w+)/);
  return m ? `${m[2]} ${m[1]}` : (raw || fallback);
}

// "…Laboratory", "… Lab", "Laboratory in …" — not "Labor Economics".
export const LAB_TITLE = /\blab(oratory|s)?\b/i;

// Whole feed -> { courses, termStart, termEnd, term, issues }.
//   titles:  { "MATH 1680": "Elementary Probability and Statistics" } (catalog-index)
//   info:    { "MATH 1680": { name, credits } } (course-info: credits, fallback names)
export function adaptFeed(feed, { titles = {}, info = {}, canonical } = {}) {
  const issues = [];
  const ctx = { canonical, onIssue: i => issues.push(i) };
  const courses = {}, windows = {};
  for (const [key, c] of Object.entries(feed?.courses || {})) {
    const opts = c.sections || [];
    if (!opts.length) continue; // "no_classes": not offered this term
    const name = titles[key] || info[key]?.name || key;
    const sections = opts.map(o => adaptOption(key, o, name, ctx));
    for (const s of sections) if (s.dates && !s.session) {
      const w = `${s.dates.start}|${s.dates.end}`; windows[w] = (windows[w] || 0) + 1;
    }
    // Credit hours: known value from course-info, else 1 for lab courses (most UNT
    // labs are 1 hour; counting them as the default 3 inflated schedule totals).
    const known = info[key]?.credits ?? null;
    const estimate = known == null && LAB_TITLE.test(name) ? 1 : null;
    courses[key] = { name, credits: known ?? estimate, ...(estimate != null ? { creditsEstimated: true } : {}), verified: true, sections };
  }
  // The regular session's dates become the term window (used for calendar export).
  const [termStart, termEnd] = (Object.entries(windows).sort((a, b) => b[1] - a[1])[0]?.[0] || '|').split('|');
  return { courses, termStart: termStart || null, termEnd: termEnd || null, term: termLabel(feed?.term), issues };
}
