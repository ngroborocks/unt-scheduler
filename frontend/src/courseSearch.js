// ─── COURSE TYPEAHEAD ────────────────────────────────────────────────────────
// Searches the catalog index (see catalog.js), not the full section data, so it
// stays fast no matter how many sections the term has.
//
// Exact course codes never scan: "MATH 1710" and "math1710" are Map lookups.
// Only free text ("calculus", "iaia") walks the index, over precomputed
// uppercase fields, scoring so the thing you meant lands first.

import {
  catalogRows, courseRow, subjectRows, normalizeKey, normalizeText,
  loadInstructorIndex, loadSubject,
} from './catalog.js';

// Instructor index arrives asynchronously; until then instructor search is
// simply unavailable rather than blocking the keystroke. Deferred to idle so it
// never competes with the course index for the first paint.
let instructorIndex = null;
const warmInstructors = () => loadInstructorIndex().then(map => { instructorIndex = map; }).catch(() => {});
if (typeof requestIdleCallback === 'function') requestIdleCallback(warmInstructors, { timeout: 4000 });
else setTimeout(warmInstructors, 1200);

/** Course metadata (no sections) — synchronous. */
export function lookupCourse(key) {
  return courseRow(key);
}

/** Full course record including sections — async, may fetch a chunk. */
export { loadCourse } from './catalog.js';

export function fmtTime(h, m) {
  if (!h && !m) return '';
  const ap = h >= 12 ? 'PM' : 'AM';
  const hh = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return `${hh}:${m < 10 ? '0' : ''}${m}${ap}`;
}

// Shorthand students actually type -> words that appear in catalog titles.
const ALIASES = {
  CALC: 'CALCULUS', PRECALC: 'PRE CALCULUS', LINALG: 'LINEAR ALGEBRA',
  DIFFEQ: 'DIFFERENTIAL EQUATIONS', ODE: 'DIFFERENTIAL EQUATIONS',
  STATS: 'STATISTICS', STAT: 'STATISTICS', PROB: 'PROBABILITY',
  ORGO: 'ORGANIC CHEMISTRY', CHEM: 'CHEMISTRY', PHYS: 'PHYSICS',
  BIO: 'BIOLOGY', PSYCH: 'PSYCHOLOGY', ECON: 'ECONOMICS',
  GOVT: 'GOVERNMENT', COMPSCI: 'COMPUTER SCIENCE', CS: 'COMPUTER SCIENCE',
  RHET: 'RHETORIC', DISCRETE: 'DISCRETE', ENG: 'ENGLISH',
};

// Must match how catalog.js builds row.searchName.
const norm = normalizeText;

// Words that appear in half the titles; they don't count toward a partial match.
const STOP = new Set(['AND', 'OF', 'THE', 'IN', 'TO', 'FOR', 'A', 'AN', 'ON', 'WITH']);

function splitCode(q) {
  const m = q.match(/^([A-Z]{2,6})\s*(\d{1,4}[A-Z]?)?$/);
  if (m) return { subject: m[1], number: m[2] || '' };
  const n = q.match(/^(\d{3,4}[A-Z]?)$/);
  if (n) return { subject: '', number: n[1] };
  return null;
}

function isSubsequence(needle, hay) {
  let i = 0;
  for (let j = 0; j < hay.length && i < needle.length; j++) if (hay[j] === needle[i]) i++;
  return i === needle.length;
}

function pack(row, score, matchedOn) {
  return {
    key: row.key,
    name: row.name,
    credits: row.credits,
    sectionCount: row.sections,
    verified: !row.unverified,
    tams: row.tams,
    matchedOn,
    score,
  };
}

export function searchCourses(query, limit = 12) {
  const q = norm(query);
  if (q.length < 2) return [];

  const flatQ = q.replace(/\s/g, '');
  const results = new Map(); // key -> packed result (best score wins)
  const offer = (row, score, matchedOn) => {
    if (!row) return;
    const prior = results.get(row.key);
    if (!prior || score > prior.score) results.set(row.key, pack(row, score, matchedOn));
  };

  // ── 1. Exact code: Map hit, no scan ──────────────────────────────────────
  const code = splitCode(q);
  if (code?.subject && code.number) {
    offer(courseRow(`${code.subject} ${code.number}`), 1000, 'code');
  }

  // ── 2. Subject bucket: "MATH" or "MATH 17" only walks that subject ───────
  if (code?.subject) {
    for (const row of subjectRows(code.subject)) {
      if (!code.number) offer(row, 500 - (parseInt(row.number, 10) || 0) / 1000, 'subject');
      else if (row.number.startsWith(code.number)) offer(row, 700 - (parseInt(row.number, 10) || 0) / 1000, 'code');
    }
  }

  // ── 3. Everything else ───────────────────────────────────────────────────
  // "calc 1" -> "CALCULUS I": a lone 1-4 after a word is a course-sequence numeral.
  const ROMAN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };
  const words = q.split(' ').map(w => ALIASES[w] || w)
    .map((w, i, all) => (i > 0 && all.length > 1 && ROMAN[w] && !/^\d/.test(all[0]) ? ROMAN[w] : w));
  const expanded = words.join(' ');
  const keyWords = words.filter(w => !STOP.has(w));
  // A query word matches the start of a title word ("electr" -> "ELECTRICITY");
  // one- and two-letter words must match a whole word ("I" is not "INTRO").
  const hasWord = (padded, w) => padded.includes(w.length <= 2 ? ` ${w} ` : ` ${w}`);

  for (const row of catalogRows()) {
    if (results.has(row.key) && results.get(row.key).score >= 700) continue;

    if (row.flatKey === flatQ)            { offer(row, 1000, 'code'); continue; }
    if (row.flatKey.startsWith(flatQ))    { offer(row, 800 - row.flatKey.length, 'code'); continue; }
    if (code?.number && !code.subject && row.number.startsWith(code.number)) offer(row, 480, 'number');

    const name = row.searchName;
    if (name === expanded)            offer(row, 900, 'title');
    else if (name.startsWith(expanded)) offer(row, 640, 'title');
    else if (name.includes(expanded))   offer(row, 520, 'title');
    else {
      const padded = ` ${name} `;
      const hits = keyWords.reduce((n, w) => n + (hasWord(padded, w) ? 1 : 0), 0);
      if (hits && hits === keyWords.length) offer(row, 400 + hits * 10, 'title');
      else if (hits)                  offer(row, 220 + hits * 10, 'title');
      else if (flatQ.length >= 4 && isSubsequence(flatQ, name.replace(/\s/g, ''))) offer(row, 150, 'title');
    }
  }

  // ── 4. Instructor names ──────────────────────────────────────────────────
  if (instructorIndex && q.length >= 3) {
    for (const [name, keys] of Object.entries(instructorIndex)) {
      if (!norm(name).includes(q)) continue;
      for (const key of keys) {
        const row = courseRow(key);
        if (row && !(results.get(key)?.score >= 400)) offer(row, 380, 'instructor');
      }
    }
  }

  return [...results.values()]
    .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key))
    .slice(0, limit);
}

/**
 * Every instructor teaching a course, with the sections each one has.
 * Backs the side-by-side professor comparison.
 */
export async function instructorsForCourse(key) {
  const k = normalizeKey(key);
  const group = await loadSubject(k.split(' ')[0]);
  const course = group[k];
  if (!course) return [];

  const byName = new Map();
  for (const sec of course.sections || []) {
    const name = (sec.instructor || 'Staff').trim();
    if (!byName.has(name)) byName.set(name, { name, sections: [] });
    byName.get(name).sections.push(sec);
  }
  return [...byName.values()].sort((a, b) => b.sections.length - a.sections.length);
}
