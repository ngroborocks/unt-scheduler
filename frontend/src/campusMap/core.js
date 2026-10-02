// Campus map logic with no DOM or Leaflet, so it can be unit-tested in Node.
// Ported from _incoming/campus-map/campus-map.js (same parsing and plan()).
//
// A map entry looks like:
//   { course: "CSCE 1040", location: "NTDP B190", days: "MW", start: "10:00 AM", end: "11:20 AM" }

export const WALK_M_PER_MIN = 80;     // average walking pace
export const DETOUR = 1.3;            // straight line -> actual path
export const SHUTTLE_OVER_M = 1500;   // farther than this, assume shuttle/drive
export const SHUTTLE_MIN = 20;        // rough door-to-door for Discovery Park

const NO_ROOM = /^(ONLINE|WEB|TBA|ARR|REMOTE|NONE|CONFERENCE)?$/i;
const ONLINE = /internet|online|remote|web/i;
// Prefix the feed puts in front of some rooms ("No Facility Assigned CHIL 240").
const NO_FACILITY = /^no facility assigned\s*/i;
export const OTHER_CAMPUS = { FRLD: 'UNT Frisco campus', FRISCO: 'UNT Frisco campus' };
export const DAY_ORDER = ['M', 'T', 'W', 'R', 'F', 'S', 'U'];
export const DAY_NAME = { M: 'Mon', T: 'Tue', W: 'Wed', R: 'Thu', F: 'Fri', S: 'Sat', U: 'Sun' };
const APP_DAY = {
  Monday: 'M', Tuesday: 'T', Wednesday: 'W', Thursday: 'R', Friday: 'F', Saturday: 'S', Sunday: 'U',
};

// ---------- parsing ----------
// Accepts feed-style letters ("MWF", "TR", "S" = Sat, "U" = Sun) or "Tu/Th/Sa/Su" spellings.
export function parseDays(s) {
  s = String(s || '')
    .replace(/Th/gi, 'R').replace(/Tu/gi, 'T')
    .replace(/Sa/g, 'S').replace(/Su/g, 'U')
    .toUpperCase();
  return DAY_ORDER.filter((d) => s.includes(d));
}

export function parseTime(s) {
  if (s == null) return null;
  const m = String(s).trim().match(/^(\d{1,2}):?(\d{2})\s*([AP]M?)?$/i);
  if (!m) return null;
  let h = +m[1];
  const min = +m[2];
  const ap = (m[3] || '').toUpperCase();
  if (ap.startsWith('P') && h < 12) h += 12;
  if (ap.startsWith('A') && h === 12) h = 0;
  return h * 60 + min;
}

export function fmtTime(mins) {
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

// First token of the room, uppercased ("Wh 316" -> "WH"). null when there's no usable room.
export function buildingCode(location) {
  const loc = String(location || '').trim().replace(NO_FACILITY, '');
  if (ONLINE.test(loc) || loc.includes(',')) return null; // online, or a scraper row with a name in the room field
  const code = loc.split(/\s+/)[0].toUpperCase();
  return NO_ROOM.test(code) ? null : code;
}

// Turn one section from vsb.untgrades.app (schema v2) into map entries, one per meeting.
export function fromVsbSection(courseCode, section) {
  const meetings = section.meetings && section.meetings.length ? section.meetings : [section];
  const multi = meetings.length > 1;
  return meetings.map((m) => ({
    course: multi ? `${courseCode} (${m.section})` : courseCode,
    location: m.room, days: m.days, start: m.start_time, end: m.end_time,
  }));
}

// Turn the app's picked sections ([{ courseKey, sec }]) into map entries, one per meeting.
// Lectures keep the plain course name (plus the section number when there are several
// parts); recitations and labs are labelled, e.g. "MATH 1680 Recitation (112)".
export function fromAppSections(picked) {
  const out = [];
  for (const { courseKey, sec } of picked || []) {
    if (!sec) continue;
    const meetings = sec.meetings || [];
    const parts = String(sec.num || '').split('+').map((p) => p.trim()).filter(Boolean);
    const multi = new Set(meetings.map((m) => m.section || m.component || '')).size > 1;
    if (!meetings.length) {
      out.push({ course: courseKey, location: sec.type === 'online' ? 'Online' : '', days: '' });
      continue;
    }
    meetings.forEach((m, i) => {
      const num = m.section || (parts.length === meetings.length ? parts[i] : '');
      const comp = m.component && !/^lec/i.test(m.component) ? m.component : '';
      let course = courseKey;
      if (comp) course += ` ${comp}`;
      if (num && (multi || comp)) course += ` (${num})`;
      const online = m.online || sec.type === 'online' || ONLINE.test(m.room || '');
      const has = (v) => v != null && v !== '';
      const timed = !online && !m.tba && has(m.startH) && has(m.endH);
      out.push({
        course,
        location: online ? 'Online' : m.tba || !m.room ? 'TBA' : m.room,
        days: (m.days || []).map((d) => APP_DAY[d] || '').join(''),
        start: timed ? fmtTime(m.startH * 60 + (m.startM || 0)) : null,
        end: timed ? fmtTime(m.endH * 60 + (m.endM || 0)) : null,
        campus: m.campus || sec.campus || undefined,
      });
    });
  }
  return out;
}

export function distanceM(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const x = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// ---------- core logic ----------
// Returns { days: { M: { stops, legs }, ... }, unplaced: [{ ...entry, reason }] }.
export function plan(sections, buildings) {
  const days = {}, unplaced = [];
  for (const s of sections) {
    const code = buildingCode(s.location);
    const frisco = s.campus === 'Frisco' || (code && OTHER_CAMPUS[code]);
    const b = !frisco && code && buildings[code];
    if (!b) {
      const reason = frisco ? 'UNT Frisco campus'
        : !code ? (ONLINE.test(s.location || '') ? 'Online' : 'No room listed')
        : `Unknown building "${code}"`;
      unplaced.push({ ...s, reason });
      continue;
    }
    const start = parseTime(s.start), end = parseTime(s.end);
    for (const d of parseDays(s.days)) {
      (days[d] = days[d] || []).push({ ...s, code, building: b, startMin: start, endMin: end });
    }
  }
  const result = {};
  for (const d of DAY_ORDER) {
    if (!days[d]) continue;
    const stops = days[d].sort((a, b) => (a.startMin ?? 0) - (b.startMin ?? 0));
    const legs = [];
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1], b = stops[i];
      const same = a.code === b.code;
      const meters = same ? 0 : distanceM(a.building, b.building) * DETOUR;
      const shuttle = meters > SHUTTLE_OVER_M;
      const travel = same ? 0 : shuttle ? SHUTTLE_MIN : Math.max(1, Math.round(meters / WALK_M_PER_MIN));
      const gap = a.endMin != null && b.startMin != null ? b.startMin - a.endMin : null;
      legs.push({ from: a, to: b, meters: Math.round(meters), travel, gap, shuttle, same,
        tight: !same && gap != null && travel > gap - 2 });
    }
    result[d] = { stops, legs };
  }
  return { days: result, unplaced };
}
