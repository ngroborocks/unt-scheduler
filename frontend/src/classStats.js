/*
 * Class counts for the vsb.untgrades.app feed (schema v2). A faithful port of
 * class_stats.py at the repo root, which is the source of truth; keep the two in step
 * (tests/classStats.test.mjs checks parity against the real feed).
 *
 *   options  = enrollment options (lecture + recitation combos), what myUNT calls "options"
 *   classes  = unique class_numbers, the real count
 *   full     = unique classes with open_seats == 0 (null seats are unknown, not full)
 *
 * Pure: no I/O, runs in the browser and in Node.
 */

const SEATS_RE = /Open Seats\s+(\d+)\s+of\s+(\d+)/i;

// Python `x is None` / dict.get() returning None: treat undefined and null alike.
const isNone = (x) => x === undefined || x === null;
// Python truthiness for `x or default` (JSON-shaped values only).
const truthy = (x) =>
  !(isNone(x) || x === false || x === 0 || x === '' ||
    (Array.isArray(x) && x.length === 0) ||
    (typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === 0));
// Python `str(x)` for the values the feed can hold.
const pyStr = (x) => (isNone(x) ? 'None' : x === true ? 'True' : x === false ? 'False' : String(x));
// Python `x == 0` (0, 0.0 and False all compare equal to 0).
const eqZero = (x) => x === 0 || x === false;
// Python `isinstance(x, int)` (bool is an int subclass). JSON.parse cannot tell 5 from 5.0,
// so whole-number floats count as ints here; the feed only has integer seat counts.
const isInt = (x) => Number.isInteger(x) || typeof x === 'boolean';
const get = (o, k) => (isNone(o) || isNone(o[k]) ? null : o[k]);

/** Fix scraper rows where the instructor ended up in `room` and seats in `instructor`. */
export function cleanMeeting(m) {
  m = { ...m };
  const seats = SEATS_RE.exec(pyStr(truthy(m.instructor) ? m.instructor : ''));
  if (seats) {
    m.instructor = get(m, 'room');
    m.room = null;
    if (isNone(m.open_seats)) {
      m.open_seats = parseInt(seats[1], 10);
      m.total_seats = parseInt(seats[2], 10);
    }
  }
  const room = (truthy(m.room) ? String(m.room) : '').trim();
  if (!room || room.toLowerCase() === 'none') m.campus = 'unknown';
  else if (room.toLowerCase().includes('internet')) m.campus = 'online';
  else if (room.toUpperCase().startsWith('FRLD')) m.campus = 'frisco';
  else m.campus = 'denton';
  if (isNone(m.instructor) || m.instructor === 'None' || m.instructor === '') m.instructor = 'TBA';
  return m;
}

/**
 * Stats for one course entry from data.courses.
 * classNumbers is a Map keyed by class_number (as in the feed: strings), first meeting wins,
 * in first-seen order.
 */
export function courseStats(course) {
  const sections = truthy(course?.sections) ? course.sections : [];
  const classes = new Map();
  const lectures = new Set();
  let fullOptions = 0;
  for (const opt of sections) {
    const raw = truthy(opt?.linked_sections) ? opt.linked_sections : [opt];
    const linked = raw.map(cleanMeeting);
    if (linked.length) lectures.add(get(linked[0], 'class_number'));
    for (const m of linked) {
      const cn = get(m, 'class_number');
      if (!classes.has(cn)) classes.set(cn, m);
    }
    if (get(opt, 'status') === 'Closed' || linked.some((m) => eqZero(get(m, 'open_seats')))) fullOptions += 1;
  }

  const all = [...classes.values()];
  const known = all.filter((c) => isInt(get(c, 'open_seats')));
  const byCampus = {};
  for (const c of all) byCampus[c.campus] = (byCampus[c.campus] || 0) + 1;
  return {
    options: sections.length,
    classes: classes.size,
    lectures: lectures.size,
    recitations: classes.size - lectures.size,
    fullClasses: known.filter((c) => eqZero(c.open_seats)).length,
    fullOptions,
    unknownSeats: classes.size - known.length,
    byCampus,
    classNumbers: classes,
  };
}

/**
 * Totals for a whole feed. JSON-serializable (no per-class maps).
 * Unlike Python's defaultdict, every count is present (0) even when no course has sections.
 */
export function termStats(data) {
  const totals = { courses: 0, options: 0, classes: 0, fullClasses: 0, fullOptions: 0, unknownSeats: 0 };
  const byCampus = {};
  const courses = data && !isNone(data.courses) ? data.courses : {};
  for (const course of Object.values(courses)) {
    if (get(course, 'status') !== 'ok' || !truthy(course.sections)) continue;
    const s = courseStats(course);
    totals.courses += 1;
    for (const k of ['options', 'classes', 'fullClasses', 'fullOptions', 'unknownSeats']) totals[k] += s[k];
    for (const [k, v] of Object.entries(s.byCampus)) byCampus[k] = (byCampus[k] || 0) + v;
  }
  return { ...totals, byCampus, updatedAt: get(data, 'updated_at') };
}
