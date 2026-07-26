// ─── TAMS RULES ENGINE ────────────────────────────────────────────────────────
// Based on TAMS Class of 2027 Summer/Fall 2026 Registration Instructions
// Validates a full schedule (map of groupId→section) against all TAMS rules.

import { DAY_TO_KEY, fmtTime } from './courseData.js';

// ─── VALIDATE SCHEDULE ────────────────────────────────────────────────────────
// Returns array of { severity: 'error'|'warn', rule, message }
export function validateTAMS(groups, selected) {
  const violations = [];
  const selectedSections = []; // { sec, courseKey, credits, groupId }

  for (const [gid, sid] of Object.entries(selected)) {
    const g = groups.find(x => x.groupId === gid);
    if (!g) continue;
    let sec = null, ck = null, cr = 3;
    for (const c of g.courses) {
      sec = c.sections?.find(s => s.id === sid);
      if (sec) { ck = c.key; cr = c.credits || 3; break; }
    }
    if (sec) selectedSections.push({ sec, courseKey: ck, credits: cr, groupId: gid });
  }

  const totalCredits = selectedSections.reduce((s, x) => s + x.credits, 0);

  // ── 1. CREDIT HOURS ────────────────────────────────────────────────────────
  if (totalCredits < 12) {
    violations.push({ severity:'error', rule:'Min Credits', message:`Only ${totalCredits} credits — minimum 12 required for TAMS scholarship.` });
  }
  if (totalCredits > 19) {
    violations.push({ severity:'error', rule:'Max Credits', message:`${totalCredits} credits — UNT maximum is 19 hours.` });
  }

  // ── 2. MONDAY 5–6PM MUST BE FREE ──────────────────────────────────────────
  for (const { sec, courseKey } of selectedSections) {
    if (courseKey === 'TAMS 1000') continue; // Seminar itself is fine
    for (const m of sec.meetings || []) {
      if (!m.days?.includes('Monday')) continue;
      const s = m.startH * 60 + m.startM;
      const e = m.endH   * 60 + m.endM;
      // Conflicts with 17:00–18:00
      if (s < 18 * 60 && e > 17 * 60) {
        violations.push({ severity:'error', rule:'Seminar Conflict', message:`${courseKey} conflicts with TAMS Seminar (Monday 5–6 PM).` });
      }
    }
  }

  // ── 3. MUST HAVE CLASS ≥4 WEEKDAYS ────────────────────────────────────────
  const activeDays = new Set();
  for (const { sec } of selectedSections) {
    for (const m of sec.meetings || []) {
      for (const d of m.days || []) activeDays.add(d);
    }
  }
  if (selectedSections.length > 0 && activeDays.size < 4) {
    violations.push({ severity:'warn', rule:'4-Day Rule', message:`Classes only on ${activeDays.size} day(s) — must attend at least 4 weekdays.` });
  }

  // ── 4. NO MORE THAN 3 BACK-TO-BACK ────────────────────────────────────────
  const daySchedules = {}; // day → sorted list of {start, end, courseKey}
  for (const { sec, courseKey } of selectedSections) {
    for (const m of sec.meetings || []) {
      if (!m.days?.length) continue;
      for (const d of m.days) {
        if (!daySchedules[d]) daySchedules[d] = [];
        daySchedules[d].push({ start: m.startH * 60 + m.startM, end: m.endH * 60 + m.endM, courseKey });
      }
    }
  }
  for (const [day, slots] of Object.entries(daySchedules)) {
    const sorted = [...slots].sort((a, b) => a.start - b.start);
    let consecutive = 1;
    for (let i = 1; i < sorted.length; i++) {
      const gap = sorted[i].start - sorted[i-1].end;
      if (gap >= 0 && gap <= 15) { // back-to-back = ≤15 min gap
        consecutive++;
        if (consecutive > 3) {
          violations.push({ severity:'error', rule:'3 Back-to-Back', message:`More than 3 back-to-back classes on ${day}.` });
          break;
        }
      } else {
        consecutive = 1;
      }
    }
  }

  // ── 5. NO OVERLAP (including 0-minute gap) ────────────────────────────────
  for (let i = 0; i < selectedSections.length; i++) {
    for (let j = i + 1; j < selectedSections.length; j++) {
      const a = selectedSections[i], b = selectedSections[j];
      for (const am of a.sec.meetings || []) {
        if (!am.days?.length) continue;
        for (const bm of b.sec.meetings || []) {
          if (!bm.days?.length) continue;
          const dayOverlap = am.days.some(d => bm.days.includes(d));
          if (!dayOverlap) continue;
          const s1 = am.startH*60+am.startM, e1 = am.endH*60+am.endM;
          const s2 = bm.startH*60+bm.startM, e2 = bm.endH*60+bm.endM;
          if (s1 <= e2 && e1 >= s2 && !(s1===e2 || e1===s2)) {
            // actual overlap — already caught by clash detection
          } else if (s1 === e2 || e1 === s2) {
            violations.push({ severity:'error', rule:'Zero-Gap Overlap', message:`${a.courseKey} and ${b.courseKey} share a zero-minute gap — not allowed per TAMS policy.` });
          }
        }
      }
    }
  }

  // ── 6. NO 100% ONLINE COURSES ────────────────────────────────────────────
  for (const { sec, courseKey } of selectedSections) {
    const hasInPerson = (sec.meetings||[]).some(m => m.days?.length > 0);
    if (sec.type === 'online' && !hasInPerson) {
      violations.push({ severity:'error', rule:'No Online', message:`${courseKey} is 100% online — prohibited for TAMS students unless required and not offered in another format.` });
    }
  }

  // ── 7. NO MARATHON CLASSES (once/week for multiple hours) ────────────────
  for (const { sec, courseKey } of selectedSections) {
    for (const m of sec.meetings || []) {
      if (!m.days?.length) continue;
      if (m.days.length === 1) {
        const duration = (m.endH*60+m.endM) - (m.startH*60+m.startM);
        if (duration > 90 && m.component !== 'Lab' && m.component !== 'Recitation') {
          violations.push({ severity:'warn', rule:'Marathon Class', message:`${courseKey} meets only once/week for ${duration} min — TAMS discourages marathon-format classes.` });
        }
      }
    }
  }

  // ── 8. HIST: Must be non-Honors ──────────────────────────────────────────
  for (const { courseKey } of selectedSections) {
    if (['HIST 2315','HIST 2316'].includes(courseKey)) {
      violations.push({ severity:'error', rule:'HIST Honors', message:`${courseKey} is an Honors section — TAMS students cannot take Honors HIST.` });
    }
  }

  // ── 9. PSCI: Must be 2305 or 2306 (not Honors 2315/2316) ────────────────
  for (const { courseKey } of selectedSections) {
    if (['PSCI 2315','PSCI 2316'].includes(courseKey)) {
      violations.push({ severity:'error', rule:'PSCI Honors', message:`${courseKey} is an Honors section — TAMS requires PSCI 2305 or 2306, not the Honors version.` });
    }
  }

  // ── 10. CSCE 2100 + 2110 cannot both be taken ────────────────────────────
  const csceCourses = selectedSections.map(x => x.courseKey);
  if (csceCourses.includes('CSCE 2100') && csceCourses.includes('CSCE 2110')) {
    violations.push({ severity:'error', rule:'CSCE 2100/2110', message:'Cannot enroll in both CSCE 2100 and CSCE 2110 in Fall 2026.' });
  }

  // ── 11. No waitlisted sections ───────────────────────────────────────────
  for (const { sec, courseKey } of selectedSections) {
    if (sec.seats === 0 && sec.waitlist) {
      violations.push({ severity:'error', rule:'Waitlist', message:`${courseKey} is waitlisted — TAMS students CANNOT enroll in waitlisted sections.` });
    }
  }

  // ── 12. MATH 2700 should use section 210 unless it conflicts ────────────
  const math2700 = selectedSections.find(x => x.courseKey === 'MATH 2700');
  if (math2700 && !math2700.sec.tamsDesignated) {
    violations.push({ severity:'warn', rule:'MATH 2700 Section', message:'TAMS students should use MATH 2700.210 (TAMS-designated section) unless it conflicts with a required course.' });
  }

  return violations;
}

// ─── GENERATE ALL VALID PERMUTATIONS ─────────────────────────────────────────
// Returns sorted array of schedules (each = map of groupId→sectionId)
// Sorted by: 1) no violations, 2) avg RMP score, 3) preferred prefs
export function generatePermutations(groups, eliminated, constraints, rmpScores, maxResults = 50) {
  const { noEarly = false, noLate = false, preferRMP = true, freeDays = false, minDays = false } = constraints;

  // Build filtered option lists per group
  const groupOptions = groups.map(g => {
    let opts = [];
    g.courses.forEach(c => {
      (c.sections || []).forEach(s => {
        if (!eliminated[s.id]) opts.push({ ...s, groupId: g.groupId, courseKey: c.key, credits: c.credits });
      });
    });
    // Apply hard constraint filters
    opts = opts.filter(s => {
      const hasMeetings = (s.meetings||[]).some(m => m.days?.length > 0);
      if (!hasMeetings) return true;
      for (const m of s.meetings||[]) {
        if (!m.days?.length) continue;
        if (noEarly && m.startH < 9) return false;
        if (noLate  && m.endH   >= 18) return false;
        if (freeDays) {
          const keys = m.days.map(d => DAY_TO_KEY[d]).filter(Boolean);
          if (!keys.every(k => ['M','W','F'].includes(k)) && !keys.every(k => ['T','R'].includes(k))) return false;
        }
      }
      return true;
    });
    return { groupId: g.groupId, options: opts };
  });

  function sectionScore(s) {
    let score = 0;
    const rmp = rmpScores[s.instructor];
    if (preferRMP && rmp?.rating) score += rmp.rating * 10;
    if (minDays) {
      const days = new Set((s.meetings||[]).flatMap(m => m.days||[]));
      score -= days.size * 3;
    }
    if (s.tamsDesignated) score += 5; // bonus for TAMS-designated sections
    return score;
  }

  const results = [];
  let attempts = 0;

  function bt(idx, chosen) {
    if (attempts++ > 20000 || results.length >= maxResults * 3) return;
    if (idx === groupOptions.length) {
      // Build a schedule map
      const schedule = {};
      chosen.forEach(s => { schedule[s.groupId] = s.id; });
      results.push({ schedule, score: chosen.reduce((s, x) => s + sectionScore(x), 0), sections: [...chosen] });
      return;
    }
    const g = groupOptions[idx];
    if (!g.options.length) { bt(idx + 1, chosen); return; }

    // Sort options by score for greedy ordering
    const sorted = [...g.options].sort((a, b) => sectionScore(b) - sectionScore(a));

    for (const s of sorted) {
      if (!checkNoClash(s, chosen)) continue;
      bt(idx + 1, [...chosen, s]);
    }
  }

  bt(0, []);

  // Deduplicate and sort by score descending
  const seen = new Set();
  const unique = results.filter(r => {
    const key = Object.entries(r.schedule).sort().map(([g,s])=>`${g}:${s}`).join('|');
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });

  return unique.sort((a, b) => b.score - a.score).slice(0, maxResults);
}

function checkNoClash(sec, chosen) {
  for (const c of chosen) {
    for (const sm of sec.meetings || []) {
      if (!sm.days?.length) continue;
      for (const cm of c.meetings || []) {
        if (!cm.days?.length) continue;
        const dayOverlap = sm.days.some(d => cm.days.includes(d));
        if (!dayOverlap) continue;
        const s1 = sm.startH*60+sm.startM, e1 = sm.endH*60+sm.endM;
        const s2 = cm.startH*60+cm.startM, e2 = cm.endH*60+cm.endM;
        if (s1 < e2 && e1 > s2) return false;
      }
    }
  }
  return true;
}
