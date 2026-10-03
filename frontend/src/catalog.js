// ─── CATALOG LOADER ──────────────────────────────────────────────────────────
// Loads course data from the source the user picked (see dataSource.js):
//
//   builtin (default) — the chunked catalog produced by backend/build-catalog.js.
//     Startup cost is one small index file listing every course code, title and
//     section count — enough to drive the typeahead. Full section data is
//     fetched per subject only when a course from that subject is opened, and
//     is then cached for the session. Typing "MATH" quietly prefetches MATH.
//
//   vsb — the live term feed from vsb.untgrades.app, downloaded by the browser
//     and adapted with feedAdapter.js (the same code the importer uses). Titles
//     and credits come from the built-in index, so nothing extra ships. Every
//     subject is in memory once it loads. If the feed can't be had (and there
//     is no saved copy) the built-in catalog is used and catalogMeta() says why.
//
// Either way the rest of the app sees the same rows, subject chunks and
// instructor index. Lookups are Map-based, so resolving a course code is a hash
// hit rather than a scan over the whole university.

import { adaptFeed } from './feedAdapter.js';
import { getDataSource, sourceInfo, fetchVsbFeed } from './dataSource.js';

const BASE = `${import.meta.env?.BASE_URL || '/'}catalog`;

const state = {
  ready: false,
  loadFailed: false,
  rows: [],                 // [{ key, name, credits, sections, tams, unverified, subject, number, flatKey, searchName }]
  byKey: new Map(),         // "MATH 1710" -> row
  bySubject: new Map(),     // "MATH" -> row[]
  meta: null,
  live: false,              // true when sections come from the live feed
  rawFeed: null,            // the live feed object (vsb source only)
  liveInstructors: null,    // instructor -> course keys, built from the live feed
};

const chunks = new Map();       // subject -> Promise<{ key: course }>
let indexPromise = null;
let instructorPromise = null;

const subjectOf = key => key.split(' ')[0];

// Same normalization the typeahead applies to queries, so "pre calculus"
// finds "Pre-Calculus" and "masters thesis" finds "Master’s Thesis".
export const normalizeText = s => String(s || '').toUpperCase()
  .replace(/['’`]/g, '').replace(/[^A-Z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

function resetRows() {
  state.rows = []; state.byKey.clear(); state.bySubject.clear();
}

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
    searchName: normalizeText(name),
  };
}

async function fetchJson(url, timeoutMs) {
  const r = await fetch(url, timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : undefined);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return r.json();
}

async function loadBuiltinIndex() {
  const [index, meta] = await Promise.all([
    fetchJson(`${BASE}/index.json`, 8000),
    fetchJson(`${BASE}/meta.json`).catch(() => null),
  ]);
  if (!Array.isArray(index) || !index.length) throw new Error('empty index');
  return { index, meta };
}

function useBuiltin(index, meta, dataSource) {
  resetRows();
  for (const r of index) {
    addRow(makeRow({ key: r.k, name: r.n, credits: r.c, sections: r.s, tams: !!r.t, unverified: !!r.v }));
  }
  state.live = false;
  state.rawFeed = null;
  state.meta = { ...(meta || {}), dataSource };
}

// Live feed -> the same structures the built-in catalog fills.
async function useLiveFeed(index, builtinMeta, requested) {
  const [got, instructors] = await Promise.all([
    fetchVsbFeed(),
    fetchJson(`${BASE}/instructors.json`, 10000).catch(() => ({})),
  ]);
  const { feed } = got;

  // Titles/credits from the built-in index; instructor names spelled the way
  // the baked ratings (and the built-in catalog) spell them.
  const titles = {}, info = {};
  for (const r of index) {
    if (r.n && r.n !== r.k) titles[r.k] = r.n;
    if (r.c != null && !r.e) info[r.k] = { credits: r.c }; // estimates are recomputed by the adapter
  }
  const known = new Map(Object.keys(instructors || {}).map(n => [n.toLowerCase().replace(/\s+/g, ' '), n]));
  const canonical = n => known.get(n.toLowerCase().replace(/\s+/g, ' ')) || n;

  const adapted = adaptFeed(feed, { titles, info, canonical });
  state.liveCtx = { titles, info, canonical };
  const keys = Object.keys(adapted.courses).sort();
  if (!keys.length) throw new Error('feed has no sections');

  resetRows();
  chunks.clear();
  const groups = {}, byInstructor = {};
  let sectionCount = 0;
  for (const key of keys) {
    const course = adapted.courses[key];
    const sections = course.sections || [];
    sectionCount += sections.length;
    addRow(makeRow({
      key, name: course.name || key, credits: course.credits ?? null, sections: sections.length,
      tams: sections.some(s => s.tamsDesignated || s.tamsOnly), unverified: course.verified === false,
    }));
    (groups[subjectOf(key)] ||= {})[key] = course;
    for (const s of sections) {
      for (const raw of [s.instructor, ...(s.coInstructors || [])]) {
        const n = (raw || '').trim();
        if (!n || /^(staff|none|tba|tbd|tams staff)$/i.test(n)) continue;
        (byInstructor[n] ||= new Set()).add(key);
      }
    }
  }
  for (const [subj, group] of Object.entries(groups)) chunks.set(subj, Promise.resolve(group));
  state.liveInstructors = Object.fromEntries(Object.entries(byInstructor).map(([n, s]) => [n, [...s]]));

  state.live = true;
  state.rawFeed = feed;
  state.meta = {
    ...(builtinMeta || {}),
    generated: new Date(got.fetchedAt).toISOString(),
    term: adapted.term || builtinMeta?.term,
    termStart: adapted.termStart || builtinMeta?.termStart || null,
    termEnd: adapted.termEnd || builtinMeta?.termEnd || null,
    source: 'vsb.untgrades.app',
    sourceUpdatedAt: feed.updated_at || null,
    courses: keys.length,
    sections: sectionCount,
    subjects: Object.entries(groups).sort().map(([code, g]) => ({
      code, courses: Object.keys(g).length,
      sections: Object.values(g).reduce((n, c) => n + c.sections.length, 0),
    })),
    issues: adapted.issues.length,
    dataSource: {
      id: 'vsb', requested, label: sourceInfo('vsb').label,
      updatedAt: feed.updated_at || null,
      fetchedAt: got.fetchedAt,
      fromCache: got.fromCache,
      stale: got.stale,                 // network failed; showing the last saved copy
      error: got.error,                 // why the refresh failed (when stale)
      fallback: false,
    },
  };
}

// ─── COURSE-BY-COURSE LIVE SEATS ─────────────────────────────────────────────
// With the live source, a course's seats are re-checked the moment someone adds
// it. VSB only publishes the whole term file, so this re-requests that file with
// revalidation (a ~0 KB 304 when nothing changed) and swaps in just this course.
// Checks are spaced at least LIVE_RECHECK_MS apart so adding five courses
// doesn't mean five requests.
const LIVE_RECHECK_MS = 60 * 1000;
let lastLiveCheck = null; // Promise of the latest revalidated fetch

export async function refreshLiveCourse(key) {
  if (!state.live || !state.liveCtx) return null;
  const k = normalizeKey(key);
  if (!lastLiveCheck || Date.now() - lastLiveCheck.at > LIVE_RECHECK_MS) {
    lastLiveCheck = { at: Date.now(), job: fetchVsbFeed({ force: true, revalidate: true }) };
  }
  let got;
  try { got = await lastLiveCheck.job; } catch { return null; }
  const raw = got.feed?.courses?.[k];
  if (!raw?.sections?.length) return null;
  state.rawFeed = got.feed;
  const course = adaptFeed({ courses: { [k]: raw }, term: got.feed.term }, state.liveCtx).courses[k];
  if (!course) return null;
  const group = await loadSubject(subjectOf(k));
  group[k] = course;
  state.meta = {
    ...state.meta,
    sourceUpdatedAt: got.feed.updated_at || state.meta?.sourceUpdatedAt || null,
    dataSource: { ...state.meta?.dataSource, updatedAt: got.feed.updated_at || null, fetchedAt: got.fetchedAt, fromCache: got.fromCache, stale: got.stale, error: got.error },
  };
  return { key: k, ...course };
}

/**
 * Load the catalog from the chosen source. Resolves the internal state once
 * rows are ready; call catalogMeta() for what was loaded.
 */
export function ensureCatalog() {
  if (indexPromise) return indexPromise;
  indexPromise = (async () => {
    const requested = getDataSource();
    let index, meta;
    try {
      ({ index, meta } = await loadBuiltinIndex());
    } catch (e) {
      index = []; meta = null;
      if (requested !== 'vsb') {
        state.loadFailed = true;
        state.meta = { dataSource: { id: 'builtin', requested, label: sourceInfo('builtin').label, error: e?.message || String(e), fallback: false } };
        state.ready = true;
        return state;
      }
    }

    const builtinSource = (error = null) => ({
      id: 'builtin', requested, label: sourceInfo('builtin').label,
      updatedAt: meta?.sourceUpdatedAt || null, fetchedAt: null, fromCache: false, stale: false,
      error, fallback: requested !== 'builtin',
    });

    if (requested === 'vsb') {
      try {
        await useLiveFeed(index, meta, requested);
        state.ready = true;
        return state;
      } catch (e) {
        if (!index.length) {
          state.loadFailed = true;
          state.meta = { dataSource: { ...builtinSource(e?.message || String(e)) } };
          state.ready = true;
          return state;
        }
        useBuiltin(index, meta, builtinSource(e?.message || String(e)));
        state.ready = true;
        return state;
      }
    }

    useBuiltin(index, meta, builtinSource());
    state.ready = true;
    return state;
  })();
  return indexPromise;
}

// ─── SYNCHRONOUS ACCESSORS (typeahead runs on every keystroke) ───────────────
export function catalogRows()          { return state.rows; }
export function catalogReady()         { return state.ready; }
export function usingBundledCatalog()  { return false; }
export function catalogFailed()        { return state.loadFailed; }
/**
 * Term info plus `dataSource`:
 *   { id: 'builtin'|'vsb'  (what is actually showing),
 *     requested            (what the user picked),
 *     label, updatedAt     (feed's updated_at), fetchedAt (ms, live only),
 *     fromCache, stale, error, fallback (true = picked vsb, showing builtin) }
 */
export function catalogMeta()          { return state.meta; }
/** The live feed object when the vsb source is active, else null. */
export function catalogRawFeed()       { return state.rawFeed; }
export function usingLiveData()        { return state.live; }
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
  // Until the source is known, don't fetch a built-in chunk the live feed replaces.
  if (!state.ready) return ensureCatalog().then(() => loadSubject(subj));
  if (state.live) return Promise.resolve({}); // live data is all in memory already

  const job = (async () => {
    try {
      return await fetchJson(`${BASE}/subjects/${encodeURIComponent(subj)}.json`, 10000);
    } catch {
      chunks.delete(subj); // let a later attempt retry
      return {};
    }
  })();

  chunks.set(subj, job);
  return job;
}

/** Full course record (with sections), fetching its subject chunk if needed. */
export async function loadCourse(key) {
  const k = normalizeKey(key);
  const group = await loadSubject(subjectOf(k));
  return group[k] || null;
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
    await ensureCatalog();
    if (state.live) return state.liveInstructors || {};
    try {
      const r = await fetch(`${BASE}/instructors.json`, { signal: AbortSignal.timeout(10000) });
      return r.ok ? await r.json() : {};
    } catch { return {}; }
  })();
  return instructorPromise;
}
