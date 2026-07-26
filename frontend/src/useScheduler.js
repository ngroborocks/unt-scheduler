import { useState, useCallback, useEffect } from 'react';
import { DAY_TO_KEY } from './courseData.js';
import { generatePermutations } from './tamsRules.js';

const LS_KEY = 'unt_sched_v4';

function load() { try { const r=localStorage.getItem(LS_KEY); return r?JSON.parse(r):null; } catch { return null; } }
function save(s) { try { localStorage.setItem(LS_KEY,JSON.stringify(s)); } catch {} }

const COLORS = ['#1B6B3A','#1A5C7A','#6B3A1B','#5C1A6B','#1B4A6B','#6B5C1A','#1A6B5C','#6B1A3A','#3A6B1B','#6B1A5C'];

export function useScheduler() {
  const [groups,    setGroups]    = useState([]);
  const [eliminated, setElim]    = useState({});
  const [selected,  setSelected] = useState({});
  const [colorMap,  setColorMap] = useState({});

  // Permutation browser state
  const [permutations, setPermutations] = useState([]);
  const [permIdx,      setPermIdx]      = useState(0);

  useEffect(() => {
    const s = load();
    if (s) { setGroups(s.groups||[]); setElim(s.eliminated||{}); setSelected(s.selected||{}); setColorMap(s.colorMap||{}); }
  }, []);
  useEffect(() => { save({ groups, eliminated, selected, colorMap }); }, [groups, eliminated, selected, colorMap]);

  const addGroup = useCallback((courseObjects) => {
    let added = false;
    setGroups(prev => {
      const newKeys = courseObjects.map(c=>c.key).sort().join('|');
      if (prev.find(g=>g.courses.map(c=>c.key).sort().join('|')===newKeys)) return prev;
      const gid = 'g'+Date.now();
      setColorMap(cm => ({ ...cm, [gid]: COLORS[prev.length%COLORS.length] }));
      added = true;
      return [...prev, { groupId:gid, courses:courseObjects }];
    });
    return added;
  }, []);

  const removeGroup = useCallback((gid) => {
    setGroups(p=>p.filter(g=>g.groupId!==gid));
    setSelected(p=>{ const n={...p}; delete n[gid]; return n; });
    setPermutations([]);
  }, []);

  const eliminateSection  = useCallback((sid) => {
    setElim(p=>({...p,[sid]:true}));
    setSelected(p=>{ const n={...p}; for(const[g,s] of Object.entries(n))if(s===sid)delete n[g]; return n; });
  }, []);
  const restoreSection = useCallback((sid) => { setElim(p=>{ const n={...p}; delete n[sid]; return n; }); }, []);

  const selectSection = useCallback((gid, sid, allGroups) => {
    const g = allGroups.find(x=>x.groupId===gid); if(!g) return {ok:false,error:'Group not found'};
    let sec=null;
    for(const c of g.courses){ sec=c.sections?.find(s=>s.id===sid); if(sec) break; }
    if(!sec) return {ok:false,error:'Section not found'};
    if(eliminated[sid]) return {ok:false,error:'Section is eliminated'};
    const clash = checkClash(gid, sec, selected, allGroups);
    if(clash) return {ok:false,error:`Time clash with ${clash}`};
    setSelected(p=>({...p,[gid]:sid}));
    setPermutations([]);
    return {ok:true};
  }, [eliminated, selected]);

  const deselectSection = useCallback((gid) => {
    setSelected(p=>{ const n={...p}; delete n[gid]; return n; });
    setPermutations([]);
  }, []);

  const clearSchedule = useCallback(() => { setSelected({}); setPermutations([]); }, []);

  // Apply a permutation by index
  const applyPermutation = useCallback((idx, perms) => {
    const list = perms ?? permutations;
    if (!list.length) return;
    const clamped = Math.max(0, Math.min(list.length - 1, idx));
    setPermIdx(clamped);
    setSelected(list[clamped].schedule);
  }, [permutations]);

  const runPermutations = useCallback((constraints, rmpScores) => {
    const perms = generatePermutations(groups, eliminated, constraints, rmpScores, 100);
    setPermutations(perms);
    setPermIdx(0);
    if (perms.length) setSelected(perms[0].schedule);
    return perms.length;
  }, [groups, eliminated]);

  const nextPerm = useCallback(() => {
    if (!permutations.length) return;
    const next = (permIdx + 1) % permutations.length;
    applyPermutation(next, permutations);
  }, [permIdx, permutations, applyPermutation]);

  const prevPerm = useCallback(() => {
    if (!permutations.length) return;
    const prev = (permIdx - 1 + permutations.length) % permutations.length;
    applyPermutation(prev, permutations);
  }, [permIdx, permutations, applyPermutation]);

  const totalCredits = Object.entries(selected).reduce((sum, [gid]) => {
    const g = groups.find(x=>x.groupId===gid);
    return sum + (g?.courses[0]?.credits || 0);
  }, 0);

  return {
    groups, eliminated, selected, colorMap, totalCredits,
    permutations, permIdx,
    addGroup, removeGroup, eliminateSection, restoreSection,
    selectSection, deselectSection, clearSchedule,
    runPermutations, nextPerm, prevPerm, applyPermutation,
  };
}

function checkClash(excludeGid, sec, selected, groups) {
  for (const [gid, sid] of Object.entries(selected)) {
    if (gid === excludeGid) continue;
    const g = groups.find(x=>x.groupId===gid); if(!g) continue;
    let other=null;
    for(const c of g.courses){ other=c.sections?.find(s=>s.id===sid); if(other){other={...other,courseKey:c.key};break;} }
    if(!other) continue;
    for(const sm of sec.meetings||[]){
      if(!sm.days?.length) continue;
      for(const om of other.meetings||[]){
        if(!om.days?.length) continue;
        if(!sm.days.some(d=>om.days.includes(d))) continue;
        const s1=sm.startH*60+sm.startM, e1=sm.endH*60+sm.endM;
        const s2=om.startH*60+om.startM, e2=om.endH*60+om.endM;
        if(s1<e2&&e1>s2) return other.courseKey||gid;
      }
    }
  }
  return null;
}
