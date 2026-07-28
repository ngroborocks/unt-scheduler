// ─── RATE MY PROFESSOR LOOKUP ────────────────────────────────────────────────
// Talks to the same GraphQL endpoint ratemyprofessors.com's own frontend uses.
//
// Two things that used to break this and are easy to get wrong again:
//   1. School ID. UNT Denton is base64("School-1252"), NOT School-1172.
//      Verify with the schools query if RMP ever renumbers:
//        newSearch { schools(query:{text:"University of North Texas"}) }
//   2. Query shape. `teachers` takes a single TeacherSearchQuery input object —
//      passing `query`/`schoolID` as separate args returns a GraphQL error and
//      an empty result set, which looks exactly like "professor not found".

const fs   = require('fs');
const path = require('path');

const RMP_URL   = 'https://www.ratemyprofessors.com/graphql';
const SCHOOL_ID = process.env.RMP_SCHOOL_ID || 'U2Nob29sLTEyNTI='; // School-1252 = UNT Denton

const CACHE_FILE   = path.join(__dirname, '.rmp-cache.json');
const HIT_TTL_MS   = 7 * 24 * 60 * 60 * 1000; // ratings move slowly — a week is fine
const MISS_TTL_MS  = 24 * 60 * 60 * 1000;     // retry unknown names sooner
const MAX_INFLIGHT = 3;                        // be polite; RMP throttles bursts
const MIN_GAP_MS   = 120;

const SKIP_NAMES = new Set(['staff', 'none', 'tba', 'tbd', 'tams staff', 'unknown', 'instructor']);

const TEACHER_QUERY = `
  query TeacherSearch($query: TeacherSearchQuery!, $count: Int) {
    newSearch {
      teachers(query: $query, first: $count) {
        edges {
          node {
            id
            legacyId
            firstName
            lastName
            avgRating
            numRatings
            avgDifficulty
            wouldTakeAgainPercent
            department
          }
        }
      }
    }
  }
`;

// ─── CACHE ───────────────────────────────────────────────────────────────────
const cache = new Map(); // normalizedName -> { data, ts }
let cacheDirty = false;

(function loadCache() {
  try {
    const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    for (const [k, v] of Object.entries(raw)) cache.set(k, v);
    console.log(`    RMP cache loaded — ${cache.size} names`);
  } catch { /* first run */ }
})();

function flushCache() {
  if (!cacheDirty) return;
  cacheDirty = false;
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(Object.fromEntries(cache)));
  } catch (e) {
    console.warn('[rmp] could not persist cache:', e.message);
  }
}
setInterval(flushCache, 30_000).unref();
process.on('exit', flushCache);

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  const ttl = hit.data ? HIT_TTL_MS : MISS_TTL_MS;
  if (Date.now() - hit.ts > ttl) { cache.delete(key); return undefined; }
  return hit.data;
}

function cacheSet(key, data) {
  cache.set(key, { data, ts: Date.now() });
  cacheDirty = true;
}

// ─── NAME NORMALIZATION & MATCHING ───────────────────────────────────────────
// UNT lists instructors as "First Last" (sometimes "Last,First" from the
// scraper, sometimes with a middle name). RMP stores whatever students typed,
// so "Doug Brozovic" has to find "Douglas Brozovic" and "Joe Iaia" has to find
// "Joseph Iaia" — while NOT matching "Doug Milbauer".

const NICKNAMES = {
  abe:'abraham', al:'albert', alex:'alexander', andy:'andrew', ben:'benjamin',
  bill:'william', bob:'robert', cathy:'catherine', charlie:'charles',
  chris:'christopher', chuck:'charles', dan:'daniel', dave:'david', deb:'deborah',
  don:'donald', doug:'douglas', ed:'edward', frank:'francis', fred:'frederick',
  gabe:'gabriel', greg:'gregory', hank:'henry', jack:'john', jake:'jacob',
  jeff:'jeffrey', jen:'jennifer', jim:'james', joe:'joseph', jon:'jonathan',
  josh:'joshua', kate:'katherine', katie:'katherine', ken:'kenneth',
  larry:'lawrence', liz:'elizabeth', matt:'matthew', maggie:'margaret',
  mike:'michael', nate:'nathaniel', nick:'nicholas', pat:'patrick',
  pete:'peter', phil:'philip', ray:'raymond', rich:'richard', rick:'richard',
  rob:'robert', ron:'ronald', sam:'samuel', steve:'steven', sue:'susan',
  ted:'theodore', terry:'terence', tim:'timothy', tom:'thomas', tony:'anthony',
  vince:'vincent', will:'william', zach:'zachary',
};

function canonicalFirst(n) { return NICKNAMES[n] || n; }

function normalize(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // strip accents
    .toLowerCase()
    .replace(/[^a-z\s,'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// "Brozovic,Douglas" / "Douglas Brozovic" / "Douglas R Brozovic" -> parts
function parseName(raw) {
  let s = normalize(raw);
  if (s.includes(',')) {
    const [last, rest] = s.split(',').map(x => x.trim());
    s = `${rest} ${last}`.trim();
  }
  const tokens = s.split(' ').filter(t => t.length > 1 || /^[a-z]$/.test(t));
  if (!tokens.length) return null;
  if (tokens.length === 1) return { first: '', last: tokens[0], tokens };
  return { first: tokens[0], last: tokens[tokens.length - 1], tokens };
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length || !b.length) return Math.max(a.length, b.length);
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

// Returns a confidence score, or null when the candidate is not the same person.
// A last-name match is mandatory — first name alone is never enough.
function matchScore(want, node) {
  const got = parseName(`${node.firstName || ''} ${node.lastName || ''}`);
  if (!got) return null;

  let score = 0;
  if (want.last === got.last) score += 6;
  else if (levenshtein(want.last, got.last) <= 1 && want.last.length >= 5) score += 4;
  else return null; // different surname -> different professor

  if (!want.first || !got.first) {
    score += 1; // one side has no usable first name; surname match stands alone
  } else {
    const a = canonicalFirst(want.first), b = canonicalFirst(got.first);
    if (want.first === got.first)                    score += 4;
    else if (a === b)                                score += 3; // Doug <-> Douglas
    else if (a.startsWith(b) || b.startsWith(a))     score += 3; // Ben <-> Benjamin
    else if (a[0] === b[0] && (a.length === 1 || b.length === 1)) score += 1; // initial
    else if (levenshtein(a, b) <= 1)                 score += 2;
    else score -= 3; // same surname, clearly different person
  }

  // Middle-name / extra-token agreement is a mild confirmation.
  const overlap = want.tokens.filter(t => got.tokens.includes(t)).length;
  score += Math.min(overlap, 3) * 0.5;

  return score;
}

const MIN_CONFIDENCE = 6.5; // surname match plus *something* on the first name

function pickBest(nodes, wantRaw) {
  const want = parseName(wantRaw);
  if (!want) return null;
  let best = null, bestScore = -Infinity;
  for (const node of nodes) {
    const score = matchScore(want, node);
    if (score == null) continue;
    // Break ties toward the profile with more ratings — that's the real one.
    const tuned = score + Math.min(node.numRatings || 0, 50) / 500;
    if (tuned > bestScore) { bestScore = tuned; best = node; }
  }
  return bestScore >= MIN_CONFIDENCE ? best : null;
}

// ─── REQUEST QUEUE ───────────────────────────────────────────────────────────
let inflight = 0, lastSent = 0;
const waiting = [];

function schedule(fn) {
  return new Promise((resolve, reject) => {
    waiting.push({ fn, resolve, reject });
    drain();
  });
}

function drain() {
  if (inflight >= MAX_INFLIGHT || !waiting.length) return;
  const wait = Math.max(0, MIN_GAP_MS - (Date.now() - lastSent));
  const job = waiting.shift();
  inflight++;
  setTimeout(() => {
    lastSent = Date.now();
    Promise.resolve()
      .then(job.fn)
      .then(job.resolve, job.reject)
      .finally(() => { inflight--; drain(); });
  }, wait);
  drain();
}

async function gql(variables, attempt = 0) {
  const res = await fetch(RMP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // Public token the RMP web client ships with ("test:test").
      'Authorization': 'Basic dGVzdDp0ZXN0',
      'Referer': 'https://www.ratemyprofessors.com/',
      'Origin': 'https://www.ratemyprofessors.com',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({ query: TEACHER_QUERY, variables }),
    signal: AbortSignal.timeout(10_000),
  });

  if ((res.status === 429 || res.status >= 500) && attempt < 2) {
    await new Promise(r => setTimeout(r, 400 * (attempt + 1) ** 2));
    return gql(variables, attempt + 1);
  }
  if (!res.ok) throw new Error(`RMP HTTP ${res.status}`);

  const json = await res.json();
  if (json.errors?.length) {
    // Surface schema drift loudly — this is exactly how the old bug hid.
    throw new Error(`RMP GraphQL: ${json.errors.map(e => e.message).join('; ')}`);
  }
  return json?.data?.newSearch?.teachers?.edges?.map(e => e.node) || [];
}

// Detail query. The search result carries the headline numbers; this adds the
// two things that tell you whether the headline is trustworthy:
//   courseCodes        — which courses those ratings are actually about
//   ratingsDistribution — whether a 4.0 means "consistently good" or "half the
//                         class loved it and half hated it"
// (teacherRatingTags exists in the schema but comes back empty on this path,
// so the UI shows real per-course counts instead of tag words.)
const DETAIL_QUERY = `
  query TeacherDetail($id: ID!) {
    node(id: $id) {
      ... on Teacher {
        courseCodes { courseName courseCount }
        ratingsDistribution { r1 r2 r3 r4 r5 total }
      }
    }
  }
`;

async function fetchDetail(nodeId) {
  const res = await fetch(RMP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Basic dGVzdDp0ZXN0',
      'Referer': 'https://www.ratemyprofessors.com/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({ query: DETAIL_QUERY, variables: { id: nodeId } }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`RMP detail HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors.map(e => e.message).join('; '));
  return json?.data?.node || null;
}

// "MATH1710", "1710", "CAL1" -> comparable form
function normalizeCourseCode(s) {
  return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function shape(node, detail) {
  if (!node || !node.numRatings) return null; // a profile with 0 ratings tells us nothing
  const again = node.wouldTakeAgainPercent;

  // Keep only codes with real volume, biggest first — this is a signal, not a list.
  const courses = (detail?.courseCodes || [])
    .filter(c => c.courseCount > 0)
    .map(c => ({ code: normalizeCourseCode(c.courseName), count: c.courseCount }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const d = detail?.ratingsDistribution;
  return {
    name:           `${node.firstName} ${node.lastName}`.replace(/\s+/g, ' ').trim(),
    rating:         node.avgRating ?? null,
    count:          node.numRatings,
    difficulty:     node.avgDifficulty ?? null,
    wouldTakeAgain: again != null && again >= 0 ? again : null,
    department:     node.department || null,
    url:            node.legacyId ? `https://www.ratemyprofessors.com/professor/${node.legacyId}` : null,
    courses,
    distribution:   d ? [d.r1, d.r2, d.r3, d.r4, d.r5] : null,
  };
}

// ─── PUBLIC API ──────────────────────────────────────────────────────────────
const pending = new Map(); // key -> in-flight promise, so N callers share one request

async function lookupProfessor(rawName) {
  const key = normalize(rawName);
  if (!key || SKIP_NAMES.has(key)) return null;

  const cached = cacheGet(key);
  if (cached !== undefined) return cached;
  if (pending.has(key)) return pending.get(key);

  const job = (async () => {
    try {
      // Try the full name; if the school has nobody by that name, retry on the
      // surname alone (RMP's matcher is picky about first-name spellings).
      const parsed = parseName(rawName);
      let nodes = await schedule(() => gql({ query: { text: key, schoolID: SCHOOL_ID }, count: 12 }));
      let best  = pickBest(nodes, rawName);

      if (!best && parsed && parsed.last && parsed.last !== key) {
        nodes = await schedule(() => gql({ query: { text: parsed.last, schoolID: SCHOOL_ID }, count: 12 }));
        best  = pickBest(nodes, rawName);
      }

      // Detail is a nice-to-have: if it fails, keep the headline numbers.
      let detail = null;
      if (best) {
        try { detail = await schedule(() => fetchDetail(best.id)); }
        catch (e) { console.warn('[rmp] detail failed for', rawName, '-', e.message); }
      }

      const result = shape(best, detail);
      cacheSet(key, result);
      return result;
    } catch (e) {
      console.error('[rmp]', rawName, '→', e.message);
      return null; // transient failure: do NOT cache, so it retries later
    } finally {
      pending.delete(key);
    }
  })();

  pending.set(key, job);
  return job;
}

async function lookupMany(names) {
  const unique = [...new Set((names || []).map(n => String(n || '').trim()).filter(Boolean))];
  const out = {};
  await Promise.all(unique.map(async n => { out[n] = await lookupProfessor(n); }));
  return out;
}

// Sanity check used by /api/rmp/health — catches schema drift in one call.
async function selfTest() {
  const nodes = await schedule(() => gql({ query: { text: 'Iaia', schoolID: SCHOOL_ID }, count: 5 }));
  return { ok: nodes.length > 0, schoolId: SCHOOL_ID, sample: nodes.length, cached: cache.size };
}

module.exports = { lookupProfessor, lookupMany, selfTest, SCHOOL_ID };
