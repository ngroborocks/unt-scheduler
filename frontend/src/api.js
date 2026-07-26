import { REAL_COURSES } from './courseData.js';

const BACKEND = '/api';

// ─── SECTIONS ────────────────────────────────────────────────────────────────
export async function fetchSectionsForCourse(subject, course) {
  const key = `${subject.toUpperCase()} ${course.toUpperCase()}`;

  try {
    const r = await fetch(`${BACKEND}/sections?subject=${subject}&course=${course}`, { signal: AbortSignal.timeout(4000) });
    if (r.ok) { const d = await r.json(); if (d.sections?.length) return { sections: d.sections, source: d.source }; }
  } catch {}

  const courseData = REAL_COURSES[key];
  if (courseData) {
    return {
      sections: courseData.sections.map(s => ({ ...s, title: courseData.name, credits: courseData.credits, notes: courseData.notes })),
      source: 'real-data',
    };
  }
  return { sections: [], source: 'not-found' };
}

// ─── RMP ─────────────────────────────────────────────────────────────────────
// Strategy: try backend proxy → if unavailable, try direct RMP GraphQL
const rmpCache = new Map();
const UNT_RMP_ID = 'U2Nob29sLTExNzI='; // School-1172 = UNT Denton

const RMP_QUERY = `query TeacherSearchQuery($text: String!, $schoolID: ID) {
  newSearch {
    teachers(query: $text, schoolID: $schoolID, first: 8) {
      edges { node { id firstName lastName avgRating numRatings wouldTakeAgainPercent avgDifficulty department } }
    }
  }
}`;

export async function fetchRMP(name) {
  if (!name || ['Staff','None','TBA','TAMS Staff'].includes(name)) return null;
  if (rmpCache.has(name)) {
    const cached = rmpCache.get(name);
    return cached instanceof Promise ? cached : cached;
  }

  const promise = doFetchRMP(name);
  rmpCache.set(name, promise);
  const result = await promise;
  rmpCache.set(name, result);
  return result;
}

async function doFetchRMP(name) {
  // 1. Try backend proxy
  try {
    const r = await fetch(`${BACKEND}/rmp?name=${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(7000) });
    if (r.ok) { const d = await r.json(); if (d.rmp) return d.rmp; }
  } catch {}

  // 2. Try direct RMP GraphQL (works if not CORS-blocked)
  try {
    const r = await fetch('https://www.ratemyprofessors.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Basic dGVzdDp0ZXN0',
        'Referer': 'https://www.ratemyprofessors.com/',
      },
      body: JSON.stringify({ query: RMP_QUERY, variables: { text: name, schoolID: UNT_RMP_ID } }),
      signal: AbortSignal.timeout(8000),
    });
    if (r.ok) {
      const data = await r.json();
      return parseRMPResponse(data, name);
    }
  } catch {}

  return null;
}

function parseRMPResponse(data, name) {
  const edges = data?.data?.newSearch?.teachers?.edges || [];
  if (!edges.length) return null;
  const parts = name.toLowerCase().split(/\s+/);
  const lastName = parts[parts.length - 1];
  const firstName = parts[0];
  let best = null, bestScore = -1;
  for (const { node: t } of edges) {
    let score = 0;
    if (t.lastName.toLowerCase().includes(lastName))   score += 3;
    if (t.firstName.toLowerCase().includes(firstName)) score += 2;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (!best || bestScore < 2) return null;
  let profId = '';
  try { profId = atob(best.id).replace('Teacher-', ''); } catch {}
  return {
    rating: best.avgRating, count: best.numRatings,
    difficulty: best.avgDifficulty, wouldTakeAgain: best.wouldTakeAgainPercent,
    department: best.department,
    url: profId ? `https://www.ratemyprofessors.com/professor/${profId}` : null,
  };
}
