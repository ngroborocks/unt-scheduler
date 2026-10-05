// ─── SCHEDULE SEARCH ─────────────────────────────────────────────────────────
// Finds valid schedules: pick exactly one section from each course group such
// that nothing overlaps, then rank what's left by how well it matches the
// student's preferences.
//
// This is a constraint-satisfaction problem, and the naive "nested loops with a
// bail-out counter" version has two failure modes that matter here:
//
//   1. It explodes. 6 courses x 25 sections is 244 million combinations; you
//      cannot enumerate that, and cutting off after N attempts hides the fact.
//   2. Worse, a plain depth-first walk returns 100 schedules that are all the
//      same schedule with one class moved, because DFS finishes the whole
//      subtree under its first choice before ever trying a different one.
//
// So instead:
//   * every section is compressed to sorted (day, start, end) intervals, and
//     every pair of sections is conflict-checked ONCE into a bit matrix, so the
//     inner loop of the search is a single array lookup;
//   * the search assigns the most-constrained course first (MRV) and does
//     forward checking — after each pick, options that can no longer work are
//     removed from the remaining courses, so dead branches die immediately
//     instead of at the leaves;
//   * results are ranked by a transparent scoring function and then passed
//     through a diversity pass, so the schedules you page through are actually
//     different from each other.
//
// It also reports *why* a search came back empty, which the old version
// couldn't do — "no valid schedules, try relaxing constraints" is useless when
// the real answer is "PHYS 1710 has no sections left after 'no 8ams'".

import { validateTAMS } from './tamsRules.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const DAY_INDEX = Object.fromEntries(DAYS.map((d, i) => [d, i]));

export const DEFAULT_PREFS = {
  noEarly:      false,  // nothing before 9:00 AM
  noLate:       false,  // nothing ending after 6:00 PM
  preferRMP:    true,   // favor better-rated professors
  freeDays:     false,  // only MWF-shaped or TR-shaped sections
  minDays:      false,  // fewer distinct days on campus
  compact:      false,  // fewer idle hours between classes
  protectLunch: false,  // keep a break between 11:00 and 2:00
  enforceTAMS:  false,  // hard-drop schedules that break TAMS rules
  campus:       'all',  // 'all' | 'denton' | 'frisco' — set by the header switch, not the modal
  noOnline:     false,  // drop every fully online section (TAMS mode), no exceptions
  shuffleSeed:  null,   // per-visitor seed; null = no shuffle (deterministic, for tests)
};

// ─── SHUFFLE ─────────────────────────────────────────────────────────────────
// If every student got the same #1 schedule, the same sections would fill
// first. Each visitor gets a random seed (kept in their browser), and every
// schedule gets a small, stable nudge from it — the same schedule always gets
// the same nudge for the same visitor, so options don't reshuffle on each
// click, but two students with near-equal options see them in different orders.
export const SHUFFLE_POINTS = 3; // nudge is within ±3 points: reorders near-ties only

// Deterministic 0..1 from (seed, key) — FNV-1a, then a final avalanche.
export function seededRandom(seed, key) {
  let h = 2166136261 ^ (seed >>> 0);
  const str = String(key);
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Campus switch. Sections are Frisco when any meeting is there (import-term.js);
// everything else in person is Denton. Fully online sections aren't on either
// campus, so the Frisco view keeps them — the type filter handles online.
export function campusAllows(section, campus) {
  if (!campus || campus === 'all') return true;
  const frisco = section.campus === 'Frisco';
  if (campus === 'denton') return !frisco;
  return frisco || section.type === 'online';
}

const LIMITS = {
  nodes:     4_000_000, // search steps before we give up exploring
  timeMs:    2_000,     // wall-clock budget — this runs on the UI thread
  keep:      2_000,     // best candidates retained while searching
  scoreTop:  1_000,     // candidates that get the expensive TAMS validation
};

// ─── TIME MODEL ──────────────────────────────────────────────────────────────
// A section becomes a sorted list of [start, end) in "week minutes"
// (dayIndex * 1440 + minutes), which makes overlap a single numeric test.
function toIntervals(section) {
  const intervals = [];
  for (const m of section.meetings || []) {
    if (!m.days?.length) continue; // async/online — occupies no time
    const start = m.startH * 60 + m.startM;
    const end   = m.endH   * 60 + m.endM;
    if (!(end > start)) continue;  // TBA or malformed row
    for (const d of m.days) {
      const di = DAY_INDEX[d];
      if (di === undefined) continue;
      intervals.push([di * 1440 + start, di * 1440 + end, m.campus || null]);
    }
  }
  intervals.sort((a, b) => a[0] - b[0]);
  return intervals;
}

// Denton ↔ Frisco is a ~40 minute drive. Two classes on different campuses the
// same day need at least this much time between them, or the schedule only
// works on paper.
export const CAMPUS_TRAVEL_MIN = 60;

// `touchConflicts`: TAMS policy treats back-to-back with a 0-minute gap as an
// overlap, so when TAMS rules are enforced, touching intervals conflict too.
// Sections have only a handful of meetings each, so a plain pairwise check is
// as fast as anything cleverer here.
export function intervalsOverlap(a, b, touchConflicts = false) {
  for (const x of a) {
    for (const y of b) {
      const travel = x[2] && y[2] && x[2] !== y[2] ? CAMPUS_TRAVEL_MIN : 0;
      if (x[0] < y[1] + travel && y[0] < x[1] + travel) return true;
      if (touchConflicts && (x[0] === y[1] || y[0] === x[1])) return true;
    }
  }
  return false;
}

export { toIntervals };

// ─── DATE WINDOWS ────────────────────────────────────────────────────────────
// A first-8-weeks section and a second-8-weeks section can share a time slot
// without ever meeting on the same day — and the 3-week winter session doesn't
// overlap the regular semester at all. Sections without dates are treated as
// spanning the whole term, which is the safe assumption.
export function dateWindow(section) {
  const d = section?.dates;
  if (!d?.start || !d?.end) return null;
  const s = Date.parse(d.start + 'T00:00:00'), e = Date.parse(d.end + 'T00:00:00');
  return Number.isFinite(s) && Number.isFinite(e) ? [s, e] : null;
}

export function windowsOverlap(a, b) {
  if (!a || !b) return true;
  return a[0] <= b[1] && b[0] <= a[1];
}

// ─── HARD FILTERS ────────────────────────────────────────────────────────────
// Returns null if the section is allowed, otherwise the reason it was dropped.
// Hard filters: the section can't be used at all under the current settings.
function hardRejectReason(section, prefs) {
  // A section whose meeting pattern we don't have cannot be scheduled around.
  // Treating it as "occupies no time" would silently produce schedules that
  // look conflict-free and aren't — the single worst thing this tool could do.
  // Online/async sections genuinely occupy no time, so they still pass.
  if (section.timesUnknown) return 'meeting times are missing from the current data';
  if (!campusAllows(section, prefs.campus)) return prefs.campus === 'denton' ? 'at the Frisco campus' : 'at the Denton campus';
  if (prefs.noOnline && section.type === 'online') return 'fully online (TAMS hides online sections)';
  // TAMS seminar is Monday 5–6 PM. Checked per section so one course that always
  // meets then is reported on its own instead of sinking every schedule.
  if (prefs.enforceTAMS && (section.meetings || []).some(m => m.days?.includes('Monday') &&
      m.startH * 60 + m.startM < 18 * 60 && m.endH * 60 + m.endM > 17 * 60)) {
    return 'meets during the TAMS seminar (Monday 5–6 PM)';
  }
  return null;
}

// Preference filters ("no early mornings" etc.). If they'd remove every section
// of a course, the builder relaxes them for that course rather than drop it.
function rejectReason(section, prefs) {
  const timed = (section.meetings || []).filter(m => m.days?.length);
  if (!timed.length) return null; // async sections dodge every time filter

  for (const m of timed) {
    if (prefs.noEarly && m.startH * 60 + m.startM < 9 * 60) return 'starts before 9:00 AM';
    if (prefs.noLate  && m.endH   * 60 + m.endM   > 18 * 60) return 'ends after 6:00 PM';
  }

  if (prefs.freeDays) {
    const days = new Set(timed.flatMap(m => m.days));
    const mwf = [...days].every(d => ['Monday', 'Wednesday', 'Friday'].includes(d));
    const tr  = [...days].every(d => ['Tuesday', 'Thursday'].includes(d));
    if (!mwf && !tr) return 'spans both MWF and TR days';
  }
  return null;
}

// ─── METRICS ─────────────────────────────────────────────────────────────────
// Everything the scoring function needs, computed once per candidate schedule.
function measure(picked, rmpScores) {
  const byDay = Array.from({ length: 5 }, () => []);
  for (const opt of picked) {
    for (const [s, e] of opt.intervals) {
      byDay[Math.floor(s / 1440)].push([s % 1440, e % 1440]);
    }
  }

  let daysOnCampus = 0, gapMinutes = 0, longestRun = 1, maxRun = 0;
  let earliest = Infinity, latest = -Infinity, lunchDaysLost = 0;

  for (const day of byDay) {
    if (!day.length) continue;
    daysOnCampus++;
    day.sort((a, b) => a[0] - b[0]);
    earliest = Math.min(earliest, day[0][0]);
    latest   = Math.max(latest, day[day.length - 1][1]);

    let run = 1;
    for (let i = 1; i < day.length; i++) {
      const gap = day[i][0] - day[i - 1][1];
      if (gap > 0) gapMinutes += gap;
      if (gap >= 0 && gap <= 15) { run++; maxRun = Math.max(maxRun, run); }
      else run = 1;
    }
    longestRun = Math.max(longestRun, maxRun, run);

    // A protected lunch means at least 30 free minutes between 11:00 and 2:00.
    const busy = day.filter(([s, e]) => e > 11 * 60 && s < 14 * 60);
    if (busy.length) {
      let free = 0, cursor = 11 * 60;
      for (const [s, e] of busy) {
        free += Math.max(0, Math.min(s, 14 * 60) - cursor);
        cursor = Math.max(cursor, e);
      }
      free += Math.max(0, 14 * 60 - cursor);
      if (free < 30) lunchDaysLost++;
    }
  }

  let ratingSum = 0, rated = 0, unrated = 0, tamsPicks = 0;
  for (const opt of picked) {
    const rmp = rmpScores?.[opt.section.instructor];
    if (rmp?.rating) { ratingSum += rmp.rating; rated++; } else unrated++;
    if (opt.section.tamsDesignated) tamsPicks++;
  }

  return {
    daysOnCampus,
    gapMinutes,
    longestRun,
    earliest: earliest === Infinity ? null : earliest,
    latest:   latest === -Infinity ? null : latest,
    lunchDaysLost,
    avgRating: rated ? ratingSum / rated : null,
    rated,
    unrated,
    tamsPicks,
  };
}

// Weighted sum of the metrics. Each active preference contributes a labeled
// line so the UI can explain a ranking instead of showing a bare number.
function scoreOf(metrics, prefs) {
  const parts = [];
  const add = (label, points, detail) => { if (points) parts.push({ label, points, detail }); };

  if (prefs.preferRMP) {
    if (metrics.avgRating != null) add('Professor rating', (metrics.avgRating - 3) * 14, `${metrics.avgRating.toFixed(2)} avg`);
    add('Unrated professors', metrics.unrated * -2, `${metrics.unrated} section(s)`);
  }
  if (prefs.minDays)      add('Days on campus', metrics.daysOnCampus * -8, `${metrics.daysOnCampus} day(s)`);
  if (prefs.protectLunch) add('Lunch break', metrics.lunchDaysLost * -10, `${metrics.lunchDaysLost} day(s) without one`);

  // Idle time always counts a little; `compact` makes it count a lot.
  add('Idle time between classes', metrics.gapMinutes * (prefs.compact ? -0.06 : -0.015),
      `${Math.round(metrics.gapMinutes / 60 * 10) / 10} h/week`);

  // Mild nudges that apply even when nothing is toggled.
  if (metrics.earliest != null && metrics.earliest < 9 * 60) add('Early start', (9 * 60 - metrics.earliest) * -0.04, 'before 9:00 AM');
  if (metrics.latest   != null && metrics.latest > 18 * 60)  add('Late finish', (metrics.latest - 18 * 60) * -0.04, 'after 6:00 PM');
  if (metrics.longestRun > 3) add('Back-to-back classes', (metrics.longestRun - 3) * -6, `${metrics.longestRun} in a row`);
  if (metrics.tamsPicks) add('TAMS-designated sections', metrics.tamsPicks * 4, `${metrics.tamsPicks} selected`);

  return { total: parts.reduce((s, p) => s + p.points, 0), parts };
}

// TAMS rules about the whole course list (credit totals) rather than section
// choice. Picking different sections can't fix them, so they never block a pick.
const SCHEDULE_WIDE = new Set(['Min Credits', 'Max Credits']);

// ─── MAIN ENTRY ──────────────────────────────────────────────────────────────
export function generateSchedules(groups, eliminated = {}, prefs = {}, rmpScores = {}, maxResults = 100) {
  const P = { ...DEFAULT_PREFS, ...prefs };
  const stats = {
    feasible: 0, explored: 0, truncated: false, shown: 0,
    blockedGroups: [], filtered: [], relaxed: [], searchedGroups: 0,
  };

  // ── 1. Build each group's domain ───────────────────────────────────────────
  const options = []; // flat list of every candidate across all groups
  const domains = []; // per searched group: array of indices into `options`

  for (const g of groups) {
    const all = g.courses.flatMap(c =>
      (c.sections || []).map(s => ({ section: s, courseKey: c.key, credits: c.credits ?? 3 })),
    );
    const live = all.filter(o => !eliminated[o.section.id]);
    const usable = [], hardReasons = [];
    for (const o of live) {
      const reason = hardRejectReason(o.section, P);
      if (reason) hardReasons.push(reason); else usable.push(o);
    }
    let kept = [];
    const dropped = [...hardReasons];
    const prefReasons = [];
    for (const o of usable) {
      const reason = rejectReason(o.section, P);
      if (reason) prefReasons.push(reason); else kept.push(o);
    }
    dropped.push(...prefReasons);
    // Every course must make it into the schedule if it possibly can: when only
    // preference filters ruled out all of its sections, ignore them for this one.
    if (!kept.length && usable.length) {
      kept = usable;
      stats.relaxed.push({ label: g.courses.map(c => c.key).join(' / '), reason: [...new Set(prefReasons)].join('; ') });
    }

    // TAMS bans 100%-online sections unless the course isn't offered any other
    // way. Drop them *before* the search: online sections never clash, so they
    // score well, and filtering them only afterwards meant every top-ranked
    // candidate was online and "Enforce TAMS rules" came back empty.
    if (P.enforceTAMS) {
      const inPerson = kept.filter(o => o.section.type !== 'online');
      if (inPerson.length && inPerson.length < kept.length) {
        for (let i = inPerson.length; i < kept.length; i++) dropped.push('fully online (TAMS)');
        kept = inPerson;
      }
    }

    const label = g.courses.map(c => c.key).join(' / ');

    if (!kept.length) {
      stats.blockedGroups.push({
        groupId: g.groupId,
        label,
        reason: !all.length      ? 'has no sections in the catalog'
              : !live.length     ? 'every section is ruled out'
              : `no section can be used — ${[...new Set(hardReasons)].join('; ')}`,
      });
      continue; // can't be scheduled at all; reported in stats.blockedGroups
    }
    if (dropped.length) stats.filtered.push({ label, removed: dropped.length, kept: kept.length });

    const start = options.length;
    for (const o of kept) {
      options.push({ ...o, groupId: g.groupId, index: options.length, intervals: toIntervals(o.section), window: dateWindow(o.section) });
    }
    domains.push(Array.from({ length: kept.length }, (_, i) => start + i));
  }

  stats.searchedGroups = domains.length;
  if (!domains.length) return { schedules: [], stats };

  // ── 2. Pairwise conflict matrix ────────────────────────────────────────────
  const n = options.length;
  const conflicts = new Uint8Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (windowsOverlap(options[i].window, options[j].window) &&
          intervalsOverlap(options[i].intervals, options[j].intervals, P.enforceTAMS)) {
        conflicts[i * n + j] = 1;
        conflicts[j * n + i] = 1;
      }
    }
  }

  // ── 3. Backtracking search: MRV + forward checking ─────────────────────────
  // Solutions are scored the moment they're found and only the best `keep` are
  // retained. Holding every solution would blow memory on a wide search AND
  // bias the ranking, because a cut-off list is whatever depth-first order
  // happened to reach first rather than the actual best.
  const KEEP = Math.max(LIMITS.keep, maxResults * 10);
  let deadline = Date.now() + LIMITS.timeMs;
  const assigned = [];
  let pool = [];
  let worstKept = -Infinity;

  function prune() {
    pool.sort((a, b) => b.score - a.score);
    pool.length = KEEP;
    worstKept = pool[KEEP - 1].score;
  }

  function record() {
    stats.feasible++;
    const picked = assigned.map(i => options[i]);
    const metrics = measure(picked, rmpScores);
    const { total: base, parts } = scoreOf(metrics, P);
    let total = base;
    if (P.shuffleSeed != null) {
      const key = picked.map(o => o.section.id).sort().join('|');
      const nudge = (seededRandom(P.shuffleSeed, key) * 2 - 1) * SHUFFLE_POINTS;
      total += nudge;
      parts.push({ label: 'Shuffle (so not everyone gets the same pick)', points: nudge, detail: `±${SHUFFLE_POINTS} max` });
    }
    if (pool.length >= KEEP && total <= worstKept) return; // can't make the cut
    pool.push({ indices: assigned.slice(), picked, metrics, score: total, parts });
    if (pool.length >= KEEP * 2) prune();
  }

  function search(remaining) {
    // (see runSearch below for the entry point)
    if ((++stats.explored & 4095) === 0 && Date.now() > deadline) stats.truncated = true;
    if (stats.explored > LIMITS.nodes) stats.truncated = true;
    if (stats.truncated) return;
    if (!remaining.length) { record(); return; }

    // MRV: expand the group with the fewest surviving options first, so
    // impossible combinations are discovered near the root of the tree.
    let pick = 0;
    for (let i = 1; i < remaining.length; i++) {
      if (remaining[i].length < remaining[pick].length) pick = i;
    }
    const domain = remaining[pick];
    const rest = remaining.slice(0, pick).concat(remaining.slice(pick + 1));

    for (const choice of domain) {
      // Forward checking: prune the other groups now. If any of them empties,
      // this choice cannot lead anywhere — abandon it without recursing.
      const next = [];
      let dead = false;
      for (const other of rest) {
        const survivors = other.filter(o => !conflicts[choice * n + o]);
        if (!survivors.length) { dead = true; break; }
        next.push(survivors);
      }
      if (dead) continue;

      assigned.push(choice);
      search(next);
      assigned.pop();

      if (stats.truncated) return;
    }
  }

  const runSearch = (domainList, budgetMs) => {
    pool = []; worstKept = -Infinity; stats.truncated = false;
    deadline = Date.now() + budgetMs;
    search(domainList);
  };
  runSearch(domains, LIMITS.timeMs);

  // Nothing fits with every course: find the one course whose removal lets the
  // rest fit (best-scoring result wins), schedule the others, and say which one
  // was left out and why — never silently.
  if (!pool.length && domains.length > 1) {
    let best = null;
    const per = Math.max(250, Math.floor(LIMITS.timeMs / domains.length));
    for (let g = 0; g < domains.length; g++) {
      runSearch(domains.filter((_, i) => i !== g), per);
      if (pool.length) {
        const top = Math.max(...pool.map(c => c.score));
        if (!best || top > best.top) best = { g, top, pool: pool.slice() };
      }
    }
    if (best) {
      pool = best.pool;
      const left = options[domains[best.g][0]];
      const label = groups.find(x => x.groupId === left.groupId)?.courses.map(c => c.key).join(' / ') || left.courseKey;
      stats.blockedGroups.push({ groupId: left.groupId, label, reason: 'no section fits around your other classes (every option clashes with them)' });
    }
  }
  if (!pool.length) return { schedules: [], stats };

  // ── 4. Rank, then validate only the best candidates ────────────────────────
  let ranked = pool.sort((a, b) => b.score - a.score);

  // validateTAMS walks the whole group structure, so it's far too slow to run
  // on every solution — only the contenders need it. When TAMS rules are being
  // enforced they're a filter rather than a tiebreak, so check deeper: the only
  // legal schedule might not be in the top slice.
  const contenders = ranked.slice(0, P.enforceTAMS ? ranked.length : LIMITS.scoreTop);
  for (const cand of contenders) {
    const schedule = {};
    for (const opt of cand.picked) schedule[opt.groupId] = opt.section.id;
    cand.schedule = schedule;
    cand.violations = validateTAMS(groups, schedule);
    const errors = cand.violations.filter(v => v.severity === 'error' && !SCHEDULE_WIDE.has(v.rule)).length;
    const warns  = cand.violations.length - errors;
    cand.tamsErrors = errors;
    cand.tamsWarns = warns;
    if (P.enforceTAMS) {
      cand.score += errors * -60 + warns * -12;
      cand.parts = [...cand.parts, ...(errors || warns ? [{ label: 'TAMS rules', points: errors * -60 + warns * -12, detail: `${errors} error(s), ${warns} warning(s)` }] : [])];
    }
  }

  ranked = P.enforceTAMS
    ? contenders.filter(c => c.tamsErrors === 0).sort((a, b) => b.score - a.score)
    : contenders.sort((a, b) => b.score - a.score);

  if (P.enforceTAMS && !ranked.length) {
    stats.blockedGroups.push({
      label: 'TAMS rules',
      reason: `${contenders.length} schedule(s) fit your time constraints but all broke a TAMS rule — turn off "Enforce TAMS rules" to see them.`,
    });
    return { schedules: [], stats };
  }

  // ── 5. Diversity pass ──────────────────────────────────────────────────────
  // Straight top-N returns near-identical schedules. Pick greedily, penalizing
  // each candidate by how much it repeats sections already shown, so paging
  // through the results actually shows different options.
  const chosen = [];
  const shortlist = ranked.slice(0, Math.max(maxResults * 8, 400));
  const used = new Map(); // option index -> how many chosen schedules use it

  // Penalty is scaled to the score spread of the shortlist, so it stays
  // meaningful whether scores differ by 3 points or 300, and is divided by the
  // number already chosen so it measures *average* reuse rather than growing
  // without bound as the list fills.
  const spread = Math.max(1, shortlist[0].score - shortlist[shortlist.length - 1].score);
  const lambda = Math.max(2, spread / 10);

  while (chosen.length < Math.min(maxResults, shortlist.length)) {
    let best = -1, bestValue = -Infinity;
    for (let i = 0; i < shortlist.length; i++) {
      if (shortlist[i].taken) continue;
      const repeats = shortlist[i].indices.reduce((s, idx) => s + (used.get(idx) || 0), 0);
      const value = shortlist[i].score - lambda * (repeats / Math.max(1, chosen.length));
      if (value > bestValue) { bestValue = value; best = i; }
    }
    if (best < 0) break;
    shortlist[best].taken = true;
    for (const idx of shortlist[best].indices) used.set(idx, (used.get(idx) || 0) + 1);
    chosen.push(shortlist[best]);
  }

  stats.shown = chosen.length;

  return {
    schedules: chosen.map(c => ({
      schedule:   c.schedule,
      sections:   c.picked.map(o => ({ ...o.section, groupId: o.groupId, courseKey: o.courseKey, credits: o.credits })),
      score:      Math.round(c.score * 10) / 10,
      breakdown:  c.parts,
      metrics:    c.metrics,
      violations: c.violations || [],
      tamsErrors: c.tamsErrors || 0,
      tamsWarns:  c.tamsWarns || 0,
      credits:    c.picked.reduce((s, o) => s + (o.credits || 0), 0),
    })),
    stats,
  };
}
