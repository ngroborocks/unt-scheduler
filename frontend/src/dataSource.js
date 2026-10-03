// ─── WHERE THE COURSE DATA COMES FROM ────────────────────────────────────────
// Two sources, picked in the UI and remembered per browser:
//
//   builtin  (default) the catalog bundled with the site (public/catalog/),
//            rebuilt from the feed by backend/import-term.js and committed.
//   vsb      the browser downloads the term feed from vsb.untgrades.app itself
//            (it sends Access-Control-Allow-Origin: *) and adapts it with the
//            same feedAdapter.js the importer uses. No backend, no keys.
//
// Switching source reloads the page; catalog.js reads getDataSource() once at
// startup. This file only knows about the choice and about getting the feed —
// catalog.js turns the feed into courses.

export const STORAGE_KEY = 'unt_data_source';
export const DEFAULT_SOURCE = 'builtin';
export const VSB_FEED_URL = 'https://vsb.untgrades.app/data/spring-2027.json';

export const DATA_SOURCES = [
  { id: 'builtin', label: 'Built-in catalog', description: 'Bundled with this site; updated when the site is rebuilt.' },
  { id: 'vsb', label: 'VSB · untgrades.app (live)', description: 'Downloaded from vsb.untgrades.app in your browser; refreshed every 30 minutes.', url: VSB_FEED_URL },
];

const isKnown = id => DATA_SOURCES.some(s => s.id === id);

export function sourceInfo(id) {
  return DATA_SOURCES.find(s => s.id === id) || DATA_SOURCES[0];
}

/** The source the user picked ('builtin' unless they chose otherwise). */
export function getDataSource() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isKnown(v) ? v : DEFAULT_SOURCE;
  } catch { return DEFAULT_SOURCE; }
}

/**
 * Remember a source and (by default) reload so the whole app starts over on it.
 * Returns false for an unknown id. Pass { reload: false } to only store it.
 */
export function setDataSource(id, { reload = true } = {}) {
  if (!isKnown(id)) return false;
  try {
    if (id === DEFAULT_SOURCE) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, id);
  } catch { /* storage blocked: the choice lasts for this page only */ }
  if (reload && typeof location !== 'undefined') location.reload();
  return true;
}

// ─── LIVE FEED WITH A LOCAL COPY ─────────────────────────────────────────────
// The last good download is kept in Cache Storage with the time it was fetched.
// A copy younger than MAX_AGE is used as is; otherwise the feed is downloaded
// again, and if that fails the old copy is used (marked stale). With no copy
// and no network the caller falls back to the built-in catalog.
export const FEED_MAX_AGE_MS = 30 * 60 * 1000;
const CACHE_NAME = 'unt-vsb-feed-v1';
const FETCHED_AT = 'x-fetched-at';

async function openCache() {
  try { return typeof caches !== 'undefined' ? await caches.open(CACHE_NAME) : null; }
  catch { return null; } // insecure origin, private mode, etc.
}

async function readCached(cache, url) {
  if (!cache) return null;
  try {
    const r = await cache.match(url);
    if (!r) return null;
    const fetchedAt = Number(r.headers.get(FETCHED_AT)) || 0;
    return { text: await r.text(), fetchedAt };
  } catch { return null; }
}

function parseFeed(text) {
  const feed = JSON.parse(text);
  if (!feed || typeof feed !== 'object' || !feed.courses || !Object.keys(feed.courses).length) {
    throw new Error('feed has no courses');
  }
  return feed;
}

/**
 * Get the term feed, using the local copy when it is fresh.
 * Resolves { feed, fetchedAt, fromCache, stale, error } or throws when there
 * is neither a download nor a usable copy.
 *   force: skip the fresh-copy shortcut and try the network first.
 */
export async function fetchVsbFeed({ url = VSB_FEED_URL, force = false, revalidate = false, maxAgeMs = FEED_MAX_AGE_MS, timeoutMs = 45000 } = {}) {
  const cache = await openCache();
  const cached = await readCached(cache, url);

  if (cached && !force && Date.now() - cached.fetchedAt < maxAgeMs) {
    try { return { feed: parseFeed(cached.text), fetchedAt: cached.fetchedAt, fromCache: true, stale: false, error: null }; }
    catch { /* corrupt copy: download again */ }
  }

  try {
    // revalidate: ask the server even if the browser's HTTP cache is fresh. It
    // sends an ETag, so an unchanged feed costs a tiny 304 instead of ~850 KB.
    const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), cache: revalidate ? 'no-cache' : 'default' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const text = await r.text();
    const feed = parseFeed(text);
    const fetchedAt = Date.now();
    if (cache) {
      cache.put(url, new Response(text, { headers: { 'content-type': 'application/json', [FETCHED_AT]: String(fetchedAt) } }))
        .catch(() => {}); // quota: still fine for this visit
    }
    return { feed, fetchedAt, fromCache: false, stale: false, error: null };
  } catch (e) {
    const error = e?.name === 'TimeoutError' ? 'timed out' : (e?.message || String(e));
    if (cached) {
      try { return { feed: parseFeed(cached.text), fetchedAt: cached.fetchedAt, fromCache: true, stale: true, error }; }
      catch { /* fall through */ }
    }
    throw new Error(`Could not load ${url}: ${error}`);
  }
}

/** Forget the local copy of the live feed (next load downloads it again). */
export async function clearFeedCache() {
  try { if (typeof caches !== 'undefined') await caches.delete(CACHE_NAME); } catch { /* ignore */ }
}
