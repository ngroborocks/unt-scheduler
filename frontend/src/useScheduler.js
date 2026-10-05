import { useState, useCallback, useEffect } from 'react';
import { generateSchedules, dateWindow, windowsOverlap, CAMPUS_TRAVEL_MIN } from './scheduleSearch.js';

// v5: Spring 2027 term feed. Section ids changed with the new data, so saved
// Fall picks would point at sections that no longer exist — start clean.
const LS_KEY = 'unt_sched_v5';

function load() { try { const r=localStorage.getItem(LS_KEY); return r?JSON.parse(r):null; } catch { return null; } }
function save(s) { try { localStorage.setItem(LS_KEY,JSON.stringify(s)); } catch {} }

const COLORS = ['#1B6B3A','#1A5C7A','#6B3A1B','#5C1A6B','#1B4A6B','#6B5C1A','#1A6B5C','#6B1A3A','#3A6B1B','#6B1A5C'];

export function useScheduler() {
  const [groups,    setGroups]    = useState([]);
  const [eliminated, setElim]    = useState({});
  const [selected,  setSelected] = useState({});
  const [colorMap,  setColorMap] = useState({});

  // Generated-schedule browser state
  const [schedules,   setSchedules]   = useState([]);
  const [scheduleIdx, setScheduleIdx] = useState(0);
  const [searchStats, setSearchStats] = useState(null);

  useEffect(() => {
    const s = load();
    if (s) { setGroups(s.groups||[]); setElim(s.eliminated||{}); setSelected(s.selected||{}); setColorMap(s.colorMap||{}); }
  }, []);
  useEffect(() => { save({ groups, eliminated, selected, colorMap }); }, [groups, eliminated, selected, colorMap]);

  // Any change to the course list or eliminations invalidates generated results.
  const dropResults = useCallback(() => { setSchedules([]); setScheduleIdx(0); setSearchStats(null); }, []);

  // Saved courses carry their own copy of the sections. After the catalog loads
  // (or the data source changes), swap in the current data so seats, rooms and
  // instructors are up to date. Section ids are stable, so picks are kept;
  // a pick whose section no longer exists is dropped.
  const refreshCourses = useCallback((fresh) => {
    setGroups(prev => {
      const next = prev.map(g => ({ ...g, courses: g.courses.map(c => fresh[c.key] ? { ...c, ...fresh[c.key], key: c.key } : c) }));
      setSelected(sel => {
        const out = { ...sel };
        for (const [gid, sid] of Object.entries(sel)) {
          const g = next.find(x => x.groupId === gid);
          if (!g || !g.courses.some(c => c.sections?.some(s => s.id === sid))) delete out[gid];
        }
        return out;
      });
      return next;
    });
    dropResults();
  }, [dropResults]);

  const addGroup = useCallback((courseObjects) => {
    let added = false;
    setGroups(prev => {
      const newKeys = courseObjects.map(c=>c.key).sort().join('|');
      if (prev.find(g=>g.courses.map(c=>c.key).sort().join('|')===newKeys)) return prev;
      const gid = 'g'+Date.now()+Math.random().toString(36).slice(2,6); // unique even when several are added at once
      setColorMap(cm => ({ ...cm, [gid]: COLORS[prev.length%COLORS.length] }));
      added = true;
      // Newest course first, right under the search box where you just typed it.
      return [{ groupId:gid, courses:courseObjects }, ...prev];
    });
    if (added) dropResults();
    return added;
  }, [dropResults]);

  const removeGroup = useCallback((gid) => {
    setGroups(p=>p.filter(g=>g.groupId!==gid));
    setSelected(p=>{ const n={...p}; delete n[gid]; return n; });
    dropResults();
  }, [dropResults]);

  const eliminateSection  = useCallback((sid) => {
    setElim(p=>({...p,[sid]:true}));
    setSelected(p=>{ const n={...p}; for(const[g,s] of Object.entries(n))if(s===sid)delete n[g]; return n; });
    dropResults();
  }, [dropResults]);

  const restoreSection = useCallback((sid) => {
    setElim(p=>{ const n={...p}; delete n[sid]; return n; });
    dropResults();
  }, [dropResults]);

  // "Rule out all" / "Restore all" for a course (or one lecture's recitations).
  const eliminateMany = useCallback((ids) => {
    const set = new Set(ids);
    setElim(p=>{ const n={...p}; for (const id of set) n[id]=true; return n; });
    setSelected(p=>{ const n={...p}; for(const[g,s] of Object.entries(n)) if(set.has(s)) delete n[g]; return n; });
    dropResults();
  }, [dropResults]);
  const restoreMany = useCallback((ids) => {
    setElim(p=>{ const n={...p}; for (const id of ids) delete n[id]; return n; });
    dropResults();
  }, [dropResults]);

  const selectSection = useCallback((gid, sid, allGroups) => {
    const g = allGroups.find(x=>x.groupId===gid); if(!g) return {ok:false,error:'Group not found'};
    let sec=null;
    for(const c of g.courses){ sec=c.sections?.find(s=>s.id===sid); if(sec) break; }
    if(!sec) return {ok:false,error:'Section not found'};
    // Picking a ruled-out section brings it back ("rule out all, then add the one you want").
    if(eliminated[sid]) setElim(p=>{ const n={...p}; delete n[sid]; return n; });
    const clash = checkClash(gid, sec, selected, allGroups);
    if(clash) return {ok:false,error:`Time clash with ${clash}`};
    setSelected(p=>({...p,[gid]:sid}));
    return {ok:true};
  }, [eliminated, selected]);

  const deselectSection = useCallback((gid) => {
    setSelected(p=>{ const n={...p}; delete n[gid]; return n; });
  }, []);

  const clearSchedule = useCallback(() => { setSelected({}); dropResults(); }, [dropResults]);

  // Leave the generated-schedule browser but keep whatever is on the calendar.
  const exitBrowsing = useCallback(() => { setSchedules([]); setScheduleIdx(0); }, []);

  const applySchedule = useCallback((idx, list) => {
    const all = list ?? schedules;
    if (!all.length) return;
    const clamped = Math.max(0, Math.min(all.length - 1, idx));
    setScheduleIdx(clamped);
    setSelected(all[clamped].schedule);
  }, [schedules]);

  const runSearch = useCallback((prefs, rmpScores) => {
    const { schedules: found, stats } = generateSchedules(groups, eliminated, prefs, rmpScores, 100);
    setSchedules(found);
    setScheduleIdx(0);
    setSearchStats(stats);
    if (found.length) setSelected(found[0].schedule);
    return { count: found.length, stats };
  }, [groups, eliminated]);

  const nextSchedule = useCallback(() => {
    if (!schedules.length) return;
    applySchedule((scheduleIdx + 1) % schedules.length, schedules);
  }, [scheduleIdx, schedules, applySchedule]);

  const prevSchedule = useCallback(() => {
    if (!schedules.length) return;
    applySchedule((scheduleIdx - 1 + schedules.length) % schedules.length, schedules);
  }, [scheduleIdx, schedules, applySchedule]);

  // Credit total must come from the course the selected section belongs to —
  // in an alternates group (HIST 2610 / HIST 2620) they can differ. Courses
  // whose credit hours aren't in the imported data are counted separately
  // rather than silently treated as zero.
  let unknownCredits = 0;
  const totalCredits = Object.entries(selected).reduce((sum, [gid, sid]) => {
    const g = groups.find(x => x.groupId === gid);
    if (!g) return sum;
    const course = g.courses.find(c => c.sections?.some(s => s.id === sid)) || g.courses[0];
    if (course?.credits == null) { unknownCredits++; return sum; }
    return sum + course.credits;
  }, 0);

  return {
    groups, eliminated, selected, colorMap, totalCredits, unknownCredits,
    schedules, scheduleIdx, searchStats,
    addGroup, removeGroup, eliminateSection, restoreSection,
    selectSection, deselectSection, clearSchedule, exitBrowsing,
    runSearch, nextSchedule, prevSchedule, applySchedule, refreshCourses, eliminateMany, restoreMany,
  };
}

function checkClash(excludeGid, sec, selected, groups) {
  for (const [gid, sid] of Object.entries(selected)) {
    if (gid === excludeGid) continue;
    const g = groups.find(x=>x.groupId===gid); if(!g) continue;
    let other=null;
    for(const c of g.courses){ other=c.sections?.find(s=>s.id===sid); if(other){other={...other,courseKey:c.key};break;} }
    if(!other) continue;
    if(!windowsOverlap(dateWindow(sec), dateWindow(other))) continue; // e.g. 8-week first vs second half
    for(const sm of sec.meetings||[]){
      if(!sm.days?.length) continue;
      for(const om of other.meetings||[]){
        if(!om.days?.length) continue;
        if(!sm.days.some(d=>om.days.includes(d))) continue;
        const s1=sm.startH*60+sm.startM, e1=sm.endH*60+sm.endM;
        const s2=om.startH*60+om.startM, e2=om.endH*60+om.endM;
        if(s1<e2&&e1>s2) return other.courseKey||gid;
        // Different campuses the same day: leave time to drive between Denton and Frisco.
        const travel = sm.campus && om.campus && sm.campus!==om.campus ? CAMPUS_TRAVEL_MIN : 0;
        if(travel && s1<e2+travel && s2<e1+travel)
          return `${other.courseKey||gid} — not enough time to get between ${sm.campus} and ${om.campus}`;
      }
    }
  }
  return null;
}
