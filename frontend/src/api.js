import { loadCourse } from './catalog.js';

const BASE = import.meta.env?.VITE_API_BASE || '/api';
const PUBLIC = import.meta.env?.BASE_URL || '/';

// VITE_STATIC=1 is the public build (Render static site): there is no backend,
// so never call /api — no 2.5 s timeouts per course, no "is the backend
// running?" messages, and no myUNT cookie login. Everything comes from the
// static catalog and the baked ratings.
export const STATIC_SITE = import.meta.env?.VITE_STATIC === '1';

// ─── SECTIONS ────────────────────────────────────────────────────────────────
export async function fetchSectionsForCourse(subject, course) {
  const key = `${subject.toUpperCase()} ${course.toUpperCase()}`;

  // Live seat counts, if a myUNT cookie is configured. Short timeout — this is
  // an enhancement, never something to wait on.
  if (!STATIC_SITE) {
    try {
      const r = await fetch(`${BASE}/sections?subject=${subject}&course=${course}`, { signal: AbortSignal.timeout(2500) });
      if (r.ok) { const d = await r.json(); if (d.sections?.length) return { sections: d.sections, source: d.source }; }
    } catch {}
  }

  const data = await loadCourse(key);
  if (data) {
    return {
      sections: (data.sections || []).map(s => ({ ...s, title: data.name, credits: data.credits, notes: data.notes })),
      source: 'catalog',
    };
  }
  return { sections: [], source: 'not-found' };
}

// ─── RMP ─────────────────────────────────────────────────────────────────────
// Three tiers, fastest first:
//   1. rmp.json — ratings baked at build time by backend/prebake-rmp.js. Zero
//      network per professor, no rate limits, instant render. Ratings barely
//      move inside a semester, so this is the normal path.
//   2. /api/rmp/batch — live lookup for anyone missing from the bake (new
//      instructor, late section). Requests within the same tick are coalesced.
//   3. null, flagged as unavailable so the UI can say so.
//
// The browser cannot call RMP directly (their endpoint sends no CORS headers),
// so the proxy is the only live path.

const rmpCache   = new Map();  // name -> rmp | null
const rmpWaiting = new Map();  // name -> resolver[]
let   flushTimer  = null;
let   backendDown = false;
let   bakedReady  = null;
let   baked       = null;

export function rmpUnavailable() { return backendDown; }
export function rmpBakedCount()  { return baked ? Object.keys(baked).length : 0; }

/** Load the prebaked ratings. Called once at startup; safe to call again. */
export function ensureRatings() {
  if (bakedReady) return bakedReady;
  bakedReady = fetch(`${PUBLIC}rmp.json`, { signal: AbortSignal.timeout(8000) })
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      // Accept both { ratings: {...} } and a bare map.
      baked = data?.ratings || (data && !data.generated ? data : null);
      if (baked) for (const [name, rmp] of Object.entries(baked)) rmpCache.set(name, rmp);
      return baked;
    })
    .catch(() => null);
  return bakedReady;
}

export function fetchRMP(name) {
  const clean = (name || '').trim();
  if (!clean || ['Staff', 'None', 'TBA', 'TBD', 'TAMS Staff'].includes(clean)) return Promise.resolve(null);
  if (rmpCache.has(clean)) return Promise.resolve(rmpCache.get(clean));

  return new Promise(resolve => {
    const entry = rmpWaiting.get(clean);
    if (entry) { entry.push(resolve); return; }
    rmpWaiting.set(clean, [resolve]);
    if (!flushTimer) flushTimer = setTimeout(flush, 40);
  });
}

async function flush() {
  flushTimer = null;
  if (!rmpWaiting.size) return;

  // The bake may have landed while these were queued.
  if (baked === null && bakedReady) await bakedReady;

  const waiters = new Map(rmpWaiting);
  rmpWaiting.clear();

  const misses = [];
  for (const [name, list] of waiters) {
    const hit = baked?.[name];
    if (hit !== undefined) { rmpCache.set(name, hit); list.forEach(fn => fn(hit)); }
    else misses.push(name);
  }
  if (!misses.length) return;

  // Public build: nobody to ask. Not in the bake simply means "unrated".
  if (STATIC_SITE) {
    for (const name of misses) { rmpCache.set(name, null); waiters.get(name).forEach(fn => fn(null)); }
    return;
  }

  let results = {};
  try {
    const r = await fetch(`${BASE}/rmp/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names: misses }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    results = (await r.json()).results || {};
    backendDown = false;
  } catch {
    backendDown = true;
    // Leave misses uncached so a later render can retry once the API is back.
    for (const name of misses) waiters.get(name).forEach(fn => fn(null));
    return;
  }

  for (const name of misses) {
    const rmp = results[name] ?? null;
    rmpCache.set(name, rmp);
    waiters.get(name).forEach(fn => fn(rmp));
  }
}
