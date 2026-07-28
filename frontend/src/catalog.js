// ─── CATALOG LOADER ──────────────────────────────────────────────────────────
// Loads the chunked catalog produced by backend/build-catalog.js.
//
// Startup cost is one small index file listing every course code, title and
// section count — enough to drive the typeahead. Full section data is fetched
// per subject only when a course from that subject is actually opened, and is
// then cached for the session. Typing "MATH" quietly prefetches MATH in the
// background, so by the time you press Enter the data is usually already there.
//
// Lookups are Map-based, so resolving a course code is a hash hit rather than a
// scan over the whole university.
//
// If the catalog files are missing (dev server without a build, or an offline
// load), everything falls back to the catalog bundled in courseData.js.

// The catalog ships as static JSON in public/catalog/. It is NOT bundled into
// the JS: at ~3,400 courses that would be a multi-megabyte chunk on every load.
// If those files are missing the app says so rather than silently pretending
// the catalog is empty.
async function bundledCourses() { return {}; }

const BASE = `${import.meta.env?.BASE_URL || '/'}catalog`;

const state = {
  ready: false,
  usingFallback: false,
  loadFailed: false,
  rows: [],                 // [{ key, name, credits, sections, tams, unverified, subject, searchText }]
  byKey: new Map(),         // "MATH 1710" -> row
  bySubject: new Map(),     // "MATH" -> row[]
  meta: null,
};

const chunks = new Map();       // subject -> Promise<{ key: course }>
let indexPromise = null;
let instructorPromise = null;

const subjectOf = key => key.split(' ')[0];

function addRow(row) {
  state.rows.push(row);
  state.byKey.set(row.key, row);
  if (!state.bySubject.has(row.subject)) state.bySubject.set(row.subject, []);
  state.bySubject.get(row.subject).push(row);
}

function makeRow({ key, name, credits, sections, tams, unverified }) {
  return {
    key, name, credits, sections, tams, unverified,
    subject: subjectOf(key),
    number: key.split(' ')[1] || '',
    flatKey: key.replace(/\s/g, ''),
    // Precomputed so the typeahead never re-normalizes on every keystroke.
    searchName: name.toUpperCase(),
  };
}

// Fall back to whatever is compiled into the bundle.
async function loadBundled() {
  state.loadFailed = true;
  const REAL_COURSES = await bundledCourses();
  state.rows = []; state.byKey.clear(); state.bySubject.clear();
  for (const [key, course] of Object.entries(REAL_COURSES)) {
    addRow(makeRow({
      key,
      name: course.name || key,
      credits: course.credits ?? 3,
      sections: (course.sections || []).length,
      tams: (course.sections || []).some(s => s.tamsDesignated || s.tamsOnly),
      unverified: course.verified === false,
    }));
  }
  state.usingFallback = true;
  state.ready = true;
}

export function ensureCatalog() {
  if (indexPromise) return indexPromise;
  indexPromise = (async () => {
    try {
      const [index, meta] = await Promise.all([
        fetch(`${BASE}/index.json`, { signal: AbortSignal.timeout(8000) }).then(r => {
          if (!r.ok) throw new Error(`index ${r.status}`);
          return r.json();
        }),
        fetch(`${BASE}/meta.json`).then(r => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (!Array.isArray(index) || !index.length) throw new Error('empty index');
      for (const r of index) {
        addRow(makeRow({ key: r.k, name: r.n, credits: r.c, sections: r.s, tams: !!r.t, unverified: !!r.v }));
      }
      state.meta = meta;
      state.ready = true;
    } catch {
      await loadBundled();
    }
    return state;
  })();
  return indexPromise;
}

// ─── SYNCHRONOUS ACCESSORS (typeahead runs on every keystroke) ───────────────
export function catalogRows()          { return state.rows; }
export function catalogReady()         { return state.ready; }
export function usingBundledCatalog()  { return state.usingFallback; }
export function catalogFailed()        { return state.loadFailed; }
export function catalogMeta()          { return state.meta; }
export function courseRow(key)         { return state.byKey.get(normalizeKey(key)) || null; }
export function subjectRows(subject)   { return state.bySubject.get(String(subject).toUpperCase()) || []; }
export function allSubjects()          { return [...state.bySubject.keys()].sort(); }

export function normalizeKey(key) {
  return String(key || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

// ─── CHUNK LOADING ───────────────────────────────────────────────────────────
export function loadSubject(subject) {
  const subj = String(subject).toUpperCase();
  if (chunks.has(subj)) return chunks.get(subj);

  const job = (async () => {
    if (state.usingFallback) {
      const all = await bundledCourses();
      return Object.fromEntries(Object.entries(all).filter(([k]) => subjectOf(k) === subj));
    }
    try {
      const r = await fetch(`${BASE}/subjects/${subj}.json`, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(`subject ${subj} ${r.status}`);
      return await r.json();
    } catch {
      // Bundled data is better than nothing for this subject.
      const all = await bundledCourses();
      return Object.fromEntries(Object.entries(all).filter(([k]) => subjectOf(k) === subj));
    }
  })();

  chunks.set(subj, job);
  return job;
}

/** Full course record (with sections), fetching its subject chunk if needed. */
export async function loadCourse(key) {
  const k = normalizeKey(key);
  const group = await loadSubject(subjectOf(k));
  if (group[k]) return group[k];
  const all = await bundledCourses();
  return all[k] || null;
}

/** Warm a subject in the background. Safe to call on every keystroke. */
export function prefetchSubject(subject) {
  const subj = String(subject || '').toUpperCase();
  if (subj.length >= 2 && state.bySubject.has(subj) && !chunks.has(subj)) loadSubject(subj);
}

/** instructor name -> course keys. Loaded lazily; absent until it resolves. */
export function loadInstructorIndex() {
  if (instructorPromise) return instructorPromise;
  instructorPromise = (async () => {
    if (state.usingFallback) {
      const map = {};
      const REAL_COURSES = await bundledCourses();
      for (const [key, course] of Object.entries(REAL_COURSES)) {
        for (const s of course.sections || []) {
          const n = (s.instructor || '').trim();
          if (!n || /^(staff|none|tba|tbd|tams staff)$/i.test(n)) continue;
          (map[n] ||= []).includes(key) || map[n].push(key);
        }
      }
      return map;
    }
    try {
      const r = await fetch(`${BASE}/instructors.json`, { signal: AbortSignal.timeout(10000) });
      return r.ok ? await r.json() : {};
    } catch { return {}; }
  })();
  return instructorPromise;
}
