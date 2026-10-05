import React, { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import { fetchSectionsForCourse, fetchRMP, rmpUnavailable, STATIC_SITE } from './api.js';
import { searchCourses, lookupCourse, fmtTime, instructorsForCourse } from './courseSearch.js';
import { ensureCatalog, prefetchSubject, catalogMeta, catalogRawFeed, loadCourse, refreshLiveCourse } from './catalog.js';
import { DATA_SOURCES, setDataSource } from './dataSource.js';
import { termStats } from './classStats.js';
import StatsTicker from './StatsTicker.jsx';
import PathwayPanel from './PathwayPanel.jsx';
// Leaflet + building data load only when someone opens the map (and map tiles
// come from OpenStreetMap only then — see privacy.html).
// If the site was redeployed while this tab was open, the old map file is gone:
// ask for a refresh (saved schedules are kept) instead of crashing.
const CampusMap = lazy(() => import('./campusMap/CampusMap.jsx').catch(() => ({
  default: () => <div className="text-muted" style={{fontSize:12}}>The site was just updated — refresh the page to load the map. Your schedule is saved.</div>,
})));
import { useScheduler } from './useScheduler.js';
import { useTheme } from './useTheme.js';
import { validateTAMS } from './tamsRules.js';
import { DEFAULT_PREFS, campusAllows, seededRandom } from './scheduleSearch.js';
import { CookieModal } from './CookieModal.jsx';
import { COUNTING } from './analytics.js';

const DAY_LABELS = ['Monday','Tuesday','Wednesday','Thursday','Friday'];
const DAY_TO_LETTER = { Monday:'M', Tuesday:'T', Wednesday:'W', Thursday:'R', Friday:'F', Saturday:'S', Sunday:'U' };

// "2027-03-15" -> "Mar 15"
function fmtShortDate(iso) {
  const d = new Date(iso + 'T12:00:00');
  return isNaN(d) ? iso : d.toLocaleDateString('en-US', { month:'short', day:'numeric' });
}
// Short label for anything that isn't the regular full semester, or null.
function sessionLabel(sec) {
  if (!sec.session) return null;
  const range = sec.dates ? ` · ${fmtShortDate(sec.dates.start)}–${fmtShortDate(sec.dates.end)}` : '';
  const name = /eight week - first/i.test(sec.session)  ? '1st 8 weeks'
             : /eight week - second/i.test(sec.session) ? '2nd 8 weeks'
             : /3 week/i.test(sec.session)              ? 'Winter (3 wk)'
             : /dual credit/i.test(sec.session)         ? 'Dual credit'
             : sec.session;
  return name + range;
}
// Default grid: 7 AM–9 PM, Mon–Fri. The calendar stretches past that when a
// picked class needs it (evening classes run to 9:50 PM; a few meet on weekends).
const CAL_FIRST_H = 7, CAL_LAST_H = 21;
const WEEKEND = ['Saturday','Sunday'];
const CAL_H = 46, HDR_H = 26;

// Course block fills. Deep, desaturated hues that hold white text in both
// themes and sit alongside the green without fighting it.
// This visitor's shuffle seed — random once, then kept, so their section lists
// and schedule options stay in a stable order for them but differ from other
// students' (see SHUFFLE in scheduleSearch.js).
const SHUFFLE_SEED = (() => {
  const fresh = () => Math.floor(Math.random() * 2 ** 31);
  try {
    let v = Number(localStorage.getItem('unt_shuffle_seed'));
    if (!Number.isInteger(v) || v <= 0) { v = fresh() || 1; localStorage.setItem('unt_shuffle_seed', String(v)); }
    return v;
  } catch { return fresh(); }
})();

const COLORS = ['#1B6B3A','#1A5C7A','#6B3A1B','#5C1A6B','#1B4A6B','#6B5C1A','#1A6B5C','#6B1A3A','#3A6B1B','#6B1A5C'];

// Schedule options are numbered from 1: index 0 -> "1", 39 -> "40".
export function optionLabel(i) {
  return String(i + 1);
}

function fmtHour(h) { return `${h>12?h-12:h}${h>=12?'PM':'AM'}`; }
function parseCourseCode(raw) {
  const c = raw.trim().toUpperCase().replace(/\s+/,' ');
  const m = c.match(/^([A-Z]+)\s*(\d+[A-Z]?)$/);
  return m ? { subject:m[1], course:m[2], key:`${m[1]} ${m[2]}` } : null;
}
function sectionTimes(sec) {
  const lines = (sec.meetings||[]).filter(m=>m.days?.length).map(m=>{
    const days = m.days.map(d=>DAY_TO_LETTER[d]||d[0]).join('');
    const comp = m.component&&m.component!=='Lecture'?` ${m.component}`:'';
    // Recitations are often led by someone else (usually a grad student) — say who.
    const who  = m.instructor && m.instructor !== sec.instructor ? ` · ${m.instructor}` : '';
    return `${days} ${fmtTime(m.startH,m.startM)}–${fmtTime(m.endH,m.endM)}${comp}${who}`;
  });
  return lines;
}
// Does this professor's RMP history actually cover the course you're taking?
function courseRelevance(rmp, courseKey) {
  if (!rmp?.courses?.length || !courseKey) return null;
  const flat = courseKey.replace(/\s/g,'').toUpperCase();
  const num  = courseKey.split(' ')[1];
  const hit = rmp.courses.find(c => c.code === flat)
           || rmp.courses.find(c => c.code === num);
  return hit ? hit.count : 0;
}

// ─── SMALL PIECES ────────────────────────────────────────────────────────────
function Spinner({ size=13 }) {
  return <div style={{width:size,height:size,border:'2px solid var(--color-neutral-200)',borderTopColor:'var(--color-accent)',borderRadius:'50%',animation:'spin .6s linear infinite',display:'inline-block',flexShrink:0}}/>;
}

function Toast({ msg, type }) {
  if (!msg) return null;
  const err = type==='error';
  return (
    <div role="status" className="no-print" style={{position:'fixed',bottom:24,left:'50%',transform:'translateX(-50%)',
      background:err?'var(--color-danger-soft)':'var(--color-accent-soft)',
      border:`1px solid ${err?'var(--color-danger-line)':'var(--color-accent-line)'}`,
      color:err?'var(--color-danger)':'var(--color-accent-text)',
      padding:'9px 18px',borderRadius:'var(--radius-sm)',fontSize:13,fontWeight:600,zIndex:9999,
      pointerEvents:'none',animation:'fadeIn .2s ease',boxShadow:'var(--shadow-lg)'}}>{msg}</div>
  );
}

// Rating, difficulty and retake in one compact block.
export function RmpStat({ rmp, courseKey }) {
  if (!rmp || rmp.rating == null) {
    return <span className="text-muted" style={{fontSize:10}}
      title={rmpUnavailable()?'Rating service unreachable — is the backend running?':'No Rate My Professor rating on file for this instructor'}>
      {rmpUnavailable() ? 'ratings offline' : 'unrated'}
    </span>;
  }
  const rel = courseRelevance(rmp, courseKey);
  return (
    <span style={{display:'inline-flex',gap:4,alignItems:'center',flexWrap:'wrap'}}>
      <span className="tag tag-accent" title={`${rmp.count} ratings${rmp.name?` · matched ${rmp.name}`:''}`}>★ {rmp.rating.toFixed(1)}</span>
      {rmp.difficulty!=null && <span className="tag tag-neutral">Diff {rmp.difficulty.toFixed(1)}</span>}
      {rel > 0 && <span className="tag tag-outline" title={`${rel} of this professor's ratings are for ${courseKey}`}>{rel} for {courseKey.split(' ')[1]}</span>}
    </span>
  );
}

// Five bars: does a 4.0 mean "consistently good" or "polarizing"?
export function Distribution({ dist }) {
  if (!dist || !dist.some(Boolean)) return null;
  const max = Math.max(...dist);
  return (
    <div style={{display:'flex',alignItems:'flex-end',gap:3,height:28}} aria-hidden="true">
      {dist.map((n,i)=>(
        <div key={i} title={`${n} rated ${i+1}★`} style={{flex:1,display:'flex',flexDirection:'column',justifyContent:'flex-end',height:'100%'}}>
          <div style={{height:`${max?Math.max(8,(n/max)*100):0}%`,background:i>=3?'var(--color-accent)':i===2?'var(--color-accent-2)':'var(--color-danger)',opacity:n?.85:.18,borderRadius:2}}/>
        </div>
      ))}
    </div>
  );
}

// ─── SECTION ROW ─────────────────────────────────────────────────────────────
export function SectionRow({ sec, courseKey, isSel, isElim, color, rmp, rmpLoading, tamsMode, onAdd, onRemove, onElim, onRestore }) {
  const times = sectionTimes(sec);
  const isAsync = times.length === 0;
  const typeTag = {
    inperson:{label:'In-person', cls:'tag-neutral'},
    online:  {label:'Online',    cls:'tag-info'},
    hybrid:  {label:'Hybrid',    cls:'tag-info'},
    flipped: {label:'Flipped',   cls:'tag-violet'},
  }[sec.type] || {label:'In-person', cls:'tag-neutral'};

  const full = sec.seats === 0 || sec.status === 'Closed';
  const low  = !full && sec.seats != null && sec.seats > 0 && sec.seats <= 5;
  const meetings  = sec.meetings || [];
  const hasOnline = meetings.some(m => m.online) && !isAsync; // flipped: show the online part too
  const tbaParts  = meetings.filter(m => m.tba);
  const hasTBA    = tbaParts.length > 0 || !!sec.timeTBA;
  const session   = sessionLabel(sec);
  const rooms     = [...new Set(meetings.filter(m => m.days?.length && m.room && m.room !== 'TBA').map(m => m.room))].join(' · ');

  return (
    <div style={{padding:'10px 12px',borderTop:'1px solid var(--color-neutral-100)',opacity:isElim?0.45:1,
      background:isSel?'var(--color-accent-soft)':'transparent',
      borderLeft:`3px solid ${isSel?color:'transparent'}`}}>

      {sec.tamsOnly && tamsMode && <div style={{fontSize:9,fontWeight:700,color:'var(--color-violet)',marginBottom:3}}>TAMS ONLY</div>}
      {sec.tamsDesignated && tamsMode && <div style={{fontSize:9,fontWeight:700,color:'var(--color-accent-text)',marginBottom:3}}>TAMS DESIGNATED</div>}

      <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}}>
        <span className="mono" style={{fontSize:11,color:'var(--color-text-muted)'}}>
          {sec.num}{sec.crn?` · ${sec.crn}`:''}
        </span>
        {rmpLoading ? <Spinner size={10}/> : <RmpStat rmp={rmp} courseKey={courseKey}/>}
      </div>

      <div style={{fontSize:13,fontWeight:600,margin:'2px 0 3px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}
        title={sec.coInstructors?.length ? `Also teaching: ${sec.coInstructors.join(', ')}` : undefined}>
        {sec.instructor}
      </div>

      <div style={{marginBottom:6}}>
        {sec.timesUnknown
          ? <div style={{fontSize:12,color:'var(--color-accent-2)',fontWeight:600}}>Meeting times not in this data — check myUNT</div>
          : isAsync && !hasTBA
          ? <div style={{fontSize:12,color:'var(--color-info)',fontWeight:600}}>{sec.type==='flipped'?'Online lecture + in-person recitation':'Asynchronous online'}</div>
          : <>
              {hasOnline && <div style={{fontSize:12,color:'var(--color-info)',fontWeight:600,lineHeight:1.6}}>Online lecture</div>}
              {times.map((line,i)=>(
                <div key={i} className="mono" style={{fontSize:12,color:i===0&&!hasOnline?'var(--color-accent-text)':'var(--color-text-2)',lineHeight:1.6}}>{line}</div>
              ))}
              {tbaParts.map((m,i)=>(
                <div key={`tba${i}`} style={{fontSize:12,color:'var(--color-accent-2)',fontWeight:600,lineHeight:1.6}}>
                  {m.component||'Class'} time not set yet (TBA){m.instructor&&m.instructor!==sec.instructor?` · ${m.instructor}`:''}
                </div>
              ))}
            </>}
        {rooms && <div className="text-muted" style={{fontSize:11}}>{rooms}</div>}
        {sec.notes && <div className="text-muted" style={{fontSize:11,marginTop:3,lineHeight:1.45}}>{sec.notes}</div>}
      </div>

      <div style={{display:'flex',gap:5,flexWrap:'wrap',alignItems:'center'}}>
        {isSel
          ? <button className="btn btn-secondary btn-sm" onClick={onRemove}>Remove</button>
          : <button className="btn btn-primary btn-sm" onClick={onAdd} title={isElim?'Bring this section back and add it':undefined}>Add</button>}
        {isElim
          ? <button className="btn btn-ghost btn-sm" onClick={onRestore}>Restore</button>
          : <button className="btn btn-ghost btn-sm" onClick={onElim} title="Hide this section from auto-generate">Rule out</button>}
        <span className={`tag ${typeTag.cls}`}>{typeTag.label}</span>
        {session && <span className="tag tag-info" title={sec.session}>{session}</span>}
        {sec.campus==='Frisco' && <span className="tag tag-violet" title="Meets at UNT Frisco — about 40 minutes from Denton. The scheduler leaves an hour between Denton and Frisco classes.">Frisco</span>}
        {sec.status==='Wait List' && <span className="tag tag-danger" title="Only a waitlist is open for this section">Waitlist</span>}
        {full && sec.status!=='Wait List' && <span className="tag tag-danger">Full</span>}
        {low  && <span className="tag tag-accent-2">{sec.seats} seats</span>}
        {!full && !low && sec.seats!=null && <span className="tag tag-outline">{sec.seats} seats</span>}
        {hasTBA && <span className="tag tag-accent-2" title="Part of this section has no meeting time yet. It won't block other classes on the calendar — check myUNT before registering.">time TBA</span>}
        {sec.timesUnknown && <span className="tag tag-accent-2" title="This section can't be auto-scheduled until its meeting times are loaded">no times</span>}
        {tamsMode && sec.type==='online' && <span className="tag tag-danger">TAMS: not allowed</span>}
      </div>
    </div>
  );
}

// ─── LECTURE + ITS RECITATIONS ("Separately" mode) ────────────────────────────
// The feed lists every valid lecture/recitation pairing as one section. In
// "Separately" mode those pairings are grouped under their lecture: pick the
// lecture, then one of its recitations. Every choice is still a real pairing,
// so nothing downstream (solver, saved schedules) changes.
const lectureKeyOf = sec => sec.meetings?.[0]?.classNumber || String(sec.crn || '').split('+')[0];
function meetingLine(m) {
  if (!m.days?.length) return m.online ? 'Online' : 'Time TBA';
  return `${m.days.map(d=>DAY_TO_LETTER[d]||d[0]).join('')} ${fmtTime(m.startH,m.startM)}–${fmtTime(m.endH,m.endM)}`;
}
function LectureGroup({ secs, selectedId, eliminated, color, rmp, onSelect, onDeselect, onElimMany, onRestoreMany }) {
  const lead = secs[0];
  const lecNo = lectureKeyOf(lead);
  const isLecture = m => (m.classNumber ? m.classNumber === lecNo : m === lead.meetings[0]);
  const lecMeetings = (lead.meetings || []).filter(isLecture);
  const lecSection = lecMeetings[0]?.section || String(lead.num).split(' + ')[0];
  const chosen = secs.find(s => s.id === selectedId);
  const [open, setOpen] = useState(!!chosen);
  useEffect(() => { if (chosen) setOpen(true); }, [chosen?.id]);
  const allOut = secs.every(s => eliminated[s.id]);
  const full = lead.seats === 0 || lead.status === 'Closed';
  const rooms = [...new Set(lecMeetings.map(m => m.room).filter(r => r && r !== 'TBA'))].join(' · ');
  const hasRecitations = secs.length > 1 || (lead.meetings || []).some(m => !isLecture(m));
  return (
    <div className="lec-group" style={{opacity:allOut?0.5:1, borderLeftColor: chosen ? color : 'transparent'}}>
      <div className="lec-head">
        <div style={{minWidth:0}}>
          <div className="mono" style={{fontSize:11,color:'var(--color-text-muted)'}}>Lecture {lecSection} · {lecNo}</div>
          <div style={{fontWeight:600,fontSize:13}}>{lead.instructor}{rmp?.rating!=null && <span className="tag tag-accent" style={{marginLeft:6}}>★ {rmp.rating.toFixed(1)}</span>}</div>
          <div className="mono" style={{fontSize:12,color:'var(--color-accent-text)'}}>{lecMeetings.map(meetingLine).join(' · ')}</div>
          <div className="text-muted" style={{fontSize:11}}>{rooms || 'Room TBA'}{lead.campus==='Frisco'?' · Frisco':''}{full?' · Full':lead.seats!=null?` · ${lead.seats} seats`:''}</div>
        </div>
        <div style={{display:'flex',gap:5,flexWrap:'wrap',justifyContent:'flex-end',alignItems:'flex-start'}}>
          {hasRecitations
            ? <button className="btn btn-secondary btn-sm" onClick={()=>setOpen(o=>!o)} aria-expanded={open}>
                {chosen ? 'Change recitation' : `Choose recitation (${secs.length})`}
              </button>
            : chosen ? <button className="btn btn-secondary btn-sm" onClick={onDeselect}>Remove</button>
                     : <button className="btn btn-primary btn-sm" onClick={()=>onSelect(lead.id)}>Add</button>}
          {allOut
            ? <button className="btn btn-ghost btn-sm" onClick={()=>onRestoreMany(secs.map(s=>s.id))}>Restore</button>
            : <button className="btn btn-ghost btn-sm" title="Rule out this lecture and all its recitations" onClick={()=>onElimMany(secs.map(s=>s.id))}>Rule out</button>}
        </div>
      </div>
      {open && hasRecitations && (
        <ul className="rec-list">
          {secs.map(sec => {
            const rec = (sec.meetings||[]).filter(m => !isLecture(m));
            const isSel = sec.id === selectedId, isElim = !!eliminated[sec.id];
            return (
              <li key={sec.id} style={{opacity:isElim?0.45:1}} className={isSel?'is-sel':''}>
                <span style={{minWidth:0}}>
                  {rec.length ? rec.map((m,i)=>(
                    <span key={i} style={{display:'block'}}>
                      <b>{m.component||'Recitation'} {m.section}</b> <span className="mono">{meetingLine(m)}</span>
                      <span className="text-muted"> · {m.room||'TBA'}{m.instructor && m.instructor!==lead.instructor ? ` · ${m.instructor}` : ''}</span>
                    </span>)) : <span className="text-muted">Lecture only</span>}
                </span>
                <span style={{display:'flex',gap:4,flexShrink:0}}>
                  {isSel ? <button className="btn btn-secondary btn-sm" onClick={onDeselect}>Remove</button>
                         : <button className="btn btn-primary btn-sm" onClick={()=>onSelect(sec.id)}>Add</button>}
                  {isElim ? <button className="btn btn-ghost btn-sm" onClick={()=>onRestoreMany([sec.id])}>Restore</button>
                          : <button className="btn btn-ghost btn-sm" onClick={()=>onElimMany([sec.id])}>Rule out</button>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ─── COURSE GROUP ────────────────────────────────────────────────────────────
// Section-type filter. 'campus' = anything with an in-person part (in-person or
// flipped) — what most students mean by "not online", and what TAMS allows.
const TYPE_FILTERS = [
  { id:'all',      label:'All',                 match: () => true },
  { id:'campus',   label:'In-person + Flipped', match: s => s.type === 'inperson' || s.type === 'flipped', name:'in-person or flipped' },
  { id:'inperson', label:'In-person',           match: s => s.type === 'inperson', name:'in-person' },
  { id:'flipped',  label:'Flipped',             match: s => s.type === 'flipped',  name:'flipped' },
  { id:'online',   label:'Online',              match: s => s.type === 'online',   name:'online' },
];
const typeMatcher = id => (TYPE_FILTERS.find(f => f.id === id) || TYPE_FILTERS[0]).match;

export function CourseGroup({ group, color, eliminated, selected, typeFilter, seatsFilter, tamsMode, campus, pickMode,
                       onRemoveGroup, onSelect, onDeselect, onElim, onRestore, onElimMany, onRestoreMany, onRmpLoaded, onCompare, onClearFilters }) {
  const [open, setOpen] = useState(true);
  const [rmpMap, setRmpMap] = useState({});

  const allSections = useMemo(
    // Shuffled per visitor so students don't all scroll to — and grab — the same
    // first few sections. Alternate courses ("HIST 2610, HIST 2620") stay grouped.
    () => group.courses.flatMap(c => (c.sections||[]).map(s => ({...s, courseKey:c.key}))
      .sort((a, b) => seededRandom(SHUFFLE_SEED, a.id) - seededRandom(SHUFFLE_SEED, b.id))),
    [group],
  );

  useEffect(() => {
    const names = [...new Set(allSections.map(s=>s.instructor).filter(n=>n&&!['Staff','None','TAMS Staff','TBA'].includes(n)))];
    names.forEach(async name => {
      setRmpMap(p => (name in p ? p : {...p, [name]:{loading:true,data:null}}));
      const rmp = await fetchRMP(name);
      setRmpMap(p => ({...p, [name]:{loading:false,data:rmp}}));
      if (rmp && onRmpLoaded) onRmpLoaded(name, rmp);
    });
  }, [group.groupId]);

  // The section on your calendar always stays listed, even if a filter would hide
  // it, so you can still see and remove it (TAMS rules flag it if it's not allowed).
  const picked = selected[group.groupId];
  const visible = allSections.filter(s => s.id === picked || (
    (tamsMode || !s.tamsOnly) &&
    (!tamsMode || s.type !== 'online') &&
    campusAllows(s, campus) &&
    typeMatcher(typeFilter)(s) &&
    (seatsFilter==='all' || s.seats==null || s.seats > 0)));

  // When filters hide everything, say exactly why instead of implying the course
  // is empty — e.g. HIST 2620 has no fully in-person sections, only flipped
  // (online lecture + in-person recitation) and online ones.
  const total = allSections.length;
  const hiddenNote = (() => {
    if (visible.length || !total) return null;
    const TYPE_NAMES = { inperson:'in-person', flipped:'flipped', online:'online', hybrid:'hybrid' };
    if (typeFilter !== 'all' && !allSections.some(typeMatcher(typeFilter))) {
      const counts = {};
      for (const s of allSections) counts[s.type] = (counts[s.type] || 0) + 1;
      const have = Object.entries(counts).map(([k, n]) => `${n} ${TYPE_NAMES[k] || k}`).join(' and ');
      const want = TYPE_FILTERS.find(f => f.id === typeFilter)?.name || typeFilter;
      return `This course has no ${want} sections — its ${total} sections are ${have}.`;
    }
    if (tamsMode && allSections.every(s => s.type === 'online'))
      return `This course is only offered online, and TAMS mode hides online sections.`;
    if (!allSections.some(s => campusAllows(s, campus)))
      return `This course has no sections ${campus === 'denton' ? 'in Denton' : 'at Frisco'}${tamsMode ? ' (TAMS mode is Denton only)' : ''}.`;
    if (seatsFilter === 'open') return `All ${total} sections are full.`;
    return `The current filters hide all ${total} sections.`;
  })();

  const isAlt  = group.courses.length > 1;
  const label  = group.courses.map(c=>c.key).join(' / ');
  const course = group.courses[0];
  const unverified = course?.verified === false;

  return (
    <div className="card elev-sm" style={{padding:0,gap:0,overflow:'hidden'}}>
      <div onClick={()=>setOpen(o=>!o)} role="button" tabIndex={0}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setOpen(o=>!o);}}}
        style={{display:'flex',alignItems:'center',gap:10,padding:'11px 12px',cursor:'pointer',background:'var(--color-surface-2)'}}>
        <div style={{width:3,alignSelf:'stretch',minHeight:26,borderRadius:2,background:color,flexShrink:0}}/>
        <div style={{minWidth:0,flex:1}}>
          <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
            <span className="mono" style={{fontSize:13,fontWeight:600}}>{label}</span>
            {isAlt && <span className="tag tag-accent">Alternates</span>}
            {unverified && <span className="tag tag-accent-2">Verify in myUNT</span>}
          </div>
          <div className="text-muted" style={{fontSize:12,lineHeight:1.4}}>
            {isAlt ? `${group.courses.length} options` : course?.name}{course?.credits!=null?` · ${course.credits} hr${course.credits===1?'':'s'}${course.creditsEstimated?' (est.)':''}`:' · credits unknown'} · {visible.length===total ? `${total} section${total===1?'':'s'}` : `${visible.length}/${total} sections`}
          </div>
        </div>
        <button className="btn btn-secondary btn-sm" title="Compare professors side by side"
          onClick={e=>{e.stopPropagation();onCompare(group);}}>Profs</button>
        <button className="btn btn-ghost btn-sm" title="Remove course"
          onClick={e=>{e.stopPropagation();onRemoveGroup(group.groupId);}}>✕</button>
        {/* Big, obvious collapse control — the whole header still toggles too */}
        <button type="button" aria-label={open?'Collapse sections':'Expand sections'} aria-expanded={open}
          title={open?'Hide sections':'Show sections'}
          onClick={e=>{e.stopPropagation();setOpen(o=>!o);}}
          className="btn btn-ghost"
          style={{width:40,height:40,minWidth:40,padding:0,display:'grid',placeItems:'center',flexShrink:0,
            border:'1px solid var(--color-divider)',borderRadius:'var(--radius-sm)'}}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"
            style={{transform:open?'rotate(180deg)':'none',transition:'transform .2s'}}>
            <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      </div>

      {course?.notes && open && (
        <div style={{padding:'7px 12px',background:'var(--color-info-soft)',borderTop:'1px solid var(--color-info-line)',fontSize:11,color:'var(--color-info)',lineHeight:1.5}}>{course.notes}</div>
      )}

      {open && visible.length>0 && (() => {
        const outCount = allSections.filter(s => eliminated[s.id]).length;
        const canRuleOut = visible.some(s => !eliminated[s.id]);
        return (
          <div className="course-tools">
            <span className="text-muted">{outCount ? `${outCount} ruled out` : "Rule out sections you won't take"}</span>
            <span style={{display:'flex',gap:4}}>
              {canRuleOut && <button className="btn btn-ghost btn-sm" title="Rule out every section shown, then click Add on the one you want"
                onClick={()=>onElimMany(visible.filter(s=>!eliminated[s.id]).map(s=>s.id))}>Rule out all</button>}
              {outCount>0 && <button className="btn btn-ghost btn-sm" onClick={()=>onRestoreMany(allSections.filter(s=>eliminated[s.id]).map(s=>s.id))}>Restore all</button>}
            </span>
          </div>
        );
      })()}

      {open && visible.length>0 && pickMode==='separate' && visible.some(s=>String(s.crn).includes('+')) ? (() => {
        const groups = new Map();
        for (const sec of visible) {
          const k = `${sec.courseKey}|${lectureKeyOf(sec)}`;
          if (!groups.has(k)) groups.set(k, []);
          groups.get(k).push(sec);
        }
        return [...groups.values()].map(secs => (
          <LectureGroup key={secs[0].id} secs={secs} selectedId={selected[group.groupId]} eliminated={eliminated}
            color={color} rmp={rmpMap[secs[0].instructor]?.data}
            onSelect={sid=>onSelect(group.groupId,sid)} onDeselect={()=>onDeselect(group.groupId)}
            onElimMany={onElimMany} onRestoreMany={onRestoreMany}/>
        ));
      })() : open && (visible.length===0
        ? <div className="text-muted" style={{padding:14,fontSize:12,textAlign:'center',lineHeight:1.5}}>
            {hiddenNote || 'No sections match the current filters.'}
            {total>0 && onClearFilters && <div style={{marginTop:8}}>
              <button className="btn btn-secondary btn-sm" onClick={onClearFilters}>Show all {total} sections</button>
            </div>}
          </div>
        : visible.map(sec=>{
            const rm = rmpMap[sec.instructor];
            return <SectionRow key={sec.id} sec={sec} courseKey={sec.courseKey}
              isSel={selected[group.groupId]===sec.id} isElim={!!eliminated[sec.id]}
              color={color} rmp={rm?.data} rmpLoading={!!rm?.loading} tamsMode={tamsMode}
              onAdd={()=>onSelect(group.groupId,sec.id)}
              onRemove={()=>onDeselect(group.groupId)}
              onElim={()=>onElim(sec.id)}
              onRestore={()=>onRestore(sec.id)}/>;
          }))}
    </div>
  );
}

// ─── CALENDAR ────────────────────────────────────────────────────────────────
// The signature surface: a drafting sheet. Hairline hour rules, blueprint
// corner ticks, blocks pinned to the grid.
export function Calendar({ groups, selected, colorMap, tamsMode }) {
  const blocks = [];
  for (const [gid,sid] of Object.entries(selected)) {
    const g = groups.find(x=>x.groupId===gid); if(!g) continue;
    let sec=null, ck=null;
    for (const c of g.courses) { sec=c.sections?.find(s=>s.id===sid); if(sec){ck=c.key;break;} }
    if(!sec) continue;
    const color = colorMap[gid] || COLORS[0];
    for (const m of sec.meetings||[]) {
      if(!m.days?.length) continue;
      for (const day of m.days) {
        blocks.push({day,startH:m.startH,startM:m.startM,endH:m.endH,endM:m.endM,
          courseKey:ck,num:sec.num,crn:sec.crn,instructor:m.instructor||sec.instructor,room:m.room,component:m.component,color,
          isRec:m.component&&m.component!=='Lecture'&&m.component!=='Online'});
      }
    }
  }
  const days   = [...DAY_LABELS, ...WEEKEND.filter(d => blocks.some(b => b.day === d))];
  const firstH = Math.min(CAL_FIRST_H, ...blocks.map(b => b.startH));
  const lastH  = Math.max(CAL_LAST_H, ...blocks.map(b => b.endH + (b.endM > 0 ? 1 : 0)));
  const HOURS  = Array.from({ length: lastH - firstH }, (_, i) => i + firstH);

  return (
    <div className="card blueprint print-cal" style={{padding:'var(--space-4)',overflow:'auto'}}>
      <i className="corner tl"/><i className="corner tr"/><i className="corner bl"/><i className="corner br"/>
      <div style={{display:'flex',minWidth:620}}>
        <div style={{width:44,flexShrink:0,paddingTop:HDR_H}}>
          {HOURS.map(h=>(
            <div key={h} className="mono text-muted" style={{height:CAL_H,fontSize:10,textAlign:'right',paddingRight:8,transform:'translateY(-6px)'}}>{fmtHour(h)}</div>
          ))}
        </div>
        {days.map((day,di)=>(
          <div key={day} style={{flex:1,borderLeft:'1px solid var(--color-divider)',position:'relative',minWidth:0}}>
            <div className="text-muted" style={{height:HDR_H,display:'flex',alignItems:'center',justifyContent:'center',fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'.08em',borderBottom:'1px solid var(--color-divider)'}}>{day.slice(0,3)}</div>
            <div style={{height:HOURS.length*CAL_H,background:`repeating-linear-gradient(to bottom, var(--grid-line) 0 1px, transparent 1px ${CAL_H}px)`}}/>
            {di===0 && tamsMode && (
              <div style={{position:'absolute',top:HDR_H+(17-firstH)*CAL_H+1,height:CAL_H-2,left:3,right:3,
                background:'var(--color-violet-soft)',borderRadius:'var(--radius-sm)',border:'1px dashed var(--color-violet-line)',padding:'3px 5px',zIndex:1,pointerEvents:'none'}}>
                <div style={{fontSize:9,fontWeight:700,color:'var(--color-violet)'}}>TAMS Seminar</div>
              </div>
            )}
            {blocks.filter(b=>b.day===day).map((b,i)=>{
              const top = HDR_H+(b.startH-firstH)*CAL_H+(b.startM/60)*CAL_H;
              const h = Math.max((HDR_H+(b.endH-firstH)*CAL_H+(b.endM/60)*CAL_H)-top, 20);
              return (
                <div key={i} className="cal-block" title={`${b.courseKey} · Section ${b.num}${b.isRec?` (${b.component})`:''}\nClass # ${(b.crn||'').split('+').join(', ')}\n${b.instructor}\n${b.room}\n${fmtTime(b.startH,b.startM)}–${fmtTime(b.endH,b.endM)}`}
                  style={{position:'absolute',top:top+1,height:h-2,left:3,right:3,background:b.color,
                    opacity:b.isRec?.8:1,borderRadius:'var(--radius-sm)',padding:'3px 6px',overflow:'hidden',zIndex:2,
                    border:b.isRec?'1.5px dashed rgba(255,255,255,.45)':'none'}}>
                  <div style={{fontSize:10,fontWeight:700,color:'#fff',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>
                    {b.courseKey} <span style={{fontWeight:500,opacity:.85}}>§{b.num}</span>{b.isRec?' ·Rec':''}
                  </div>
                  {h>34 && <div style={{fontSize:9,color:'rgba(255,255,255,.78)',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{b.instructor.split(' ').pop()}</div>}
                  {h>50 && <div style={{fontSize:9,color:'rgba(255,255,255,.66)'}}>{b.room}</div>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── COMPARE PROFESSORS ──────────────────────────────────────────────────────
export function CompareModal({ group, onClose, onPick, selectedId, eliminated }) {
  const [rows, setRows] = useState(null);
  const [sortBy, setSortBy] = useState('rating');

  useEffect(() => {
    let alive = true;
    (async () => {
      const perCourse = await Promise.all(group.courses.map(async c => {
        const teachers = await instructorsForCourse(c.key);
        return teachers.map(t => ({ ...t, courseKey: c.key }));
      }));
      const withRmp = await Promise.all(perCourse.flat().map(async t => ({ ...t, rmp: await fetchRMP(t.name) })));
      if (alive) setRows(withRmp);
    })();
    return () => { alive = false; };
  }, [group.groupId]);

  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const sorted = !rows ? [] : [...rows].sort((a,b)=>{
    if (sortBy==='rating')  return (b.rmp?.rating ?? -1) - (a.rmp?.rating ?? -1);
    if (sortBy==='easiest') return (a.rmp?.difficulty ?? 99) - (b.rmp?.difficulty ?? 99);
    if (sortBy==='again')   return (b.rmp?.wouldTakeAgain ?? -1) - (a.rmp?.wouldTakeAgain ?? -1);
    if (sortBy==='course')  return (courseRelevance(b.rmp,b.courseKey) ?? -1) - (courseRelevance(a.rmp,a.courseKey) ?? -1);
    return a.name.localeCompare(b.name);
  });

  const rated = sorted.filter(r=>r.rmp?.rating!=null);
  const best  = sorted.find(r=>r.rmp?.rating!=null);
  const avg   = rated.length ? rated.reduce((s,r)=>s+r.rmp.rating,0)/rated.length : null;
  const SORTS = [['rating','Best rated'],['easiest','Easiest'],['again','Would retake'],['course','Taught it most'],['name','Name']];

  return (
    <div onClick={onClose} style={{position:'fixed',inset:0,background:'var(--scrim)',zIndex:250,display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div onClick={e=>e.stopPropagation()} role="dialog" aria-label="Compare professors"
        className="card blueprint" style={{width:1000,maxWidth:'100%',maxHeight:'88vh',padding:0,gap:0,boxShadow:'var(--shadow-lg)'}}>
        <i className="corner tl"/><i className="corner tr"/><i className="corner bl"/><i className="corner br"/>

        <div style={{padding:'14px 18px',borderBottom:'1px solid var(--color-divider)',display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
          <div style={{marginRight:'auto'}}>
            <h3 style={{margin:0}}>Compare professors</h3>
            <span className="text-muted" style={{fontSize:12}}>
              <span className="mono">{group.courses.map(c=>c.key).join(' / ')}</span>
              {rows ? ` · ${rows.length} instructor${rows.length===1?'':'s'}${avg!=null?` · course average ${avg.toFixed(2)}`:''}` : ' · loading ratings…'}
            </span>
          </div>
          <div className="seg">
            {SORTS.map(([id,label])=>(
              <label key={id} className="seg-opt">
                <input type="radio" name="profsort" checked={sortBy===id} onChange={()=>setSortBy(id)}/>{label}
              </label>
            ))}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div style={{overflow:'auto',padding:'var(--space-4)',display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(272px,1fr))',gap:'var(--space-3)',alignContent:'start'}}>
          {!rows && <div style={{padding:24,display:'flex',justifyContent:'center'}}><Spinner size={20}/></div>}

          {sorted.map(t=>{
            const r = t.rmp;
            const isBest = best && t.name===best.name && rated.length>1;
            const rel = courseRelevance(r, t.courseKey);
            return (
              <div key={`${t.courseKey}-${t.name}`} className="card elev-sm"
                style={{padding:0,gap:0,borderColor:isBest?'var(--color-accent)':'var(--color-divider)'}}>

                <div style={{padding:'10px 12px',borderBottom:'1px solid var(--color-divider)'}}>
                  {isBest && <div style={{fontSize:9,fontWeight:700,color:'var(--color-accent-text)',letterSpacing:'.05em',marginBottom:3}}>HIGHEST RATED</div>}
                  <div className="card-title" style={{fontSize:14,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t.name}</div>
                  <div className="text-muted" style={{fontSize:11}}>
                    {group.courses.length>1?`${t.courseKey} · `:''}{t.sections.length} section{t.sections.length===1?'':'s'}{r?.department?` · ${r.department}`:''}
                  </div>
                </div>

                <div style={{display:'flex',borderBottom:'1px solid var(--color-divider)'}}>
                  {[
                    ['Overall',    r?.rating!=null ? r.rating.toFixed(1) : '—'],
                    ['Difficulty', r?.difficulty!=null ? r.difficulty.toFixed(1) : '—'],
                    ['Retake',     r?.wouldTakeAgain!=null ? `${Math.round(r.wouldTakeAgain)}%` : '—'],
                  ].map(([label,value],i)=>(
                    <div key={label} style={{flex:1,padding:'9px 6px',textAlign:'center',borderRight:i<2?'1px solid var(--color-divider)':'none'}}>
                      <div className="mono" style={{fontSize:17,fontWeight:600,lineHeight:1.15,
                        color:label==='Overall'&&r?.rating!=null ? (r.rating>=4?'var(--color-accent-text)':r.rating>=3?'var(--color-accent-2)':'var(--color-danger)') : 'var(--color-text)'}}>{value}</div>
                      <div className="text-muted" style={{fontSize:9,textTransform:'uppercase',letterSpacing:'.06em'}}>{label}</div>
                    </div>
                  ))}
                </div>

                {r?.distribution && (
                  <div style={{padding:'8px 12px',borderBottom:'1px solid var(--color-divider)'}}>
                    <Distribution dist={r.distribution}/>
                    <div className="text-muted" style={{fontSize:9,display:'flex',justifyContent:'space-between',marginTop:2}}>
                      <span>1★</span><span>spread of {r.count} ratings</span><span>5★</span>
                    </div>
                  </div>
                )}

                <div style={{padding:'7px 12px',fontSize:11,borderBottom:'1px solid var(--color-divider)'}}>
                  {r ? (
                    rel > 0
                      ? <span style={{color:'var(--color-accent-text)',fontWeight:600}}>{rel} rating{rel===1?'':'s'} for {t.courseKey}</span>
                      : <span className="text-muted">No ratings for {t.courseKey} specifically{r.courses?.length?` — mostly ${r.courses[0].code}`:''}</span>
                  ) : <span className="text-muted">No Rate My Professor page</span>}
                  {r?.url && <> · <a href={r.url} target="_blank" rel="noreferrer" style={{color:'var(--color-accent)',textDecoration:'none',fontWeight:600}}>Reviews ↗</a></>}
                </div>

                <div style={{padding:'8px',display:'flex',flexDirection:'column',gap:4}}>
                  {t.sections.map(sec=>{
                    const times = sectionTimes(sec).join(' · ') || 'Asynchronous online';
                    const isSel = selectedId===sec.id;
                    const isElim = !!eliminated?.[sec.id];
                    return (
                      <button key={sec.id} onClick={()=>onPick(sec.id)} disabled={isElim}
                        className={`btn ${isSel?'btn-primary':'btn-secondary'} btn-sm`}
                        style={{justifyContent:'flex-start',textAlign:'left',opacity:isElim?.45:1,fontWeight:500}}>
                        <span className="mono" style={{opacity:.7}}>{sec.num}</span>
                        <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{times}</span>
                        {isSel && <span style={{marginLeft:'auto'}}>✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {rows && !rows.length && <div className="text-muted" style={{padding:24,fontSize:13}}>No instructors listed for this course yet.</div>}
        </div>

        <div className="text-muted" style={{padding:'9px 18px',borderTop:'1px solid var(--color-divider)',fontSize:11,background:'var(--color-sunken)'}}>
          Pick a section to put it on your calendar. A high average from few ratings, or from a different course, is a weak signal — check the spread.
        </div>
      </div>
    </div>
  );
}

// ─── AUTO-GENERATE ───────────────────────────────────────────────────────────
function AutoModal({ onClose, onGenerate, tamsMode }) {
  const [prefs, setPrefs] = useState({...DEFAULT_PREFS, enforceTAMS: tamsMode});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const OPTIONS = [
    {k:'noEarly',     label:'No early mornings',    sub:'Drop sections starting before 9:00 AM',  hard:true},
    {k:'noLate',      label:'No late evenings',     sub:'Drop sections ending after 6:00 PM',     hard:true},
    {k:'freeDays',    label:'Maximize free days',   sub:'Only MWF-shaped or TR-shaped sections',  hard:true},
    {k:'preferRMP',   label:'Prefer higher rated',  sub:'Rank better-rated professors first'},
    {k:'minDays',     label:'Minimize campus days', sub:'Fewer distinct days on campus'},
    {k:'compact',     label:'Minimize gaps',        sub:'Less idle time between classes'},
    {k:'protectLunch',label:'Protect lunch',        sub:'Keep 30+ minutes free between 11 and 2'},
    {k:'enforceTAMS', label:'Enforce TAMS rules',   sub:'Discard schedules that break a TAMS rule'},
  ];

  const run = async () => {
    setLoading(true);
    await new Promise(r=>setTimeout(r,50));
    const { count, stats } = onGenerate(prefs);
    setResult({ ok: count>0, count, stats });
    setLoading(false);
    if (count>0) setTimeout(onClose,1600);
  };

  return (
    <div onClick={onClose} style={{position:'fixed',inset:0,background:'var(--scrim)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div onClick={e=>e.stopPropagation()} role="dialog" aria-label="Auto-generate schedules"
        className="card blueprint" style={{width:480,maxWidth:'100%',maxHeight:'88vh',overflow:'auto',boxShadow:'var(--shadow-lg)'}}>
        <i className="corner tl"/><i className="corner tr"/><i className="corner bl"/><i className="corner br"/>

        <div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between'}}>
          <h3 style={{margin:0}}>Build my schedule</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <p className="card-body" style={{margin:0}}>
          Searches every conflict-free combination of the courses you added, then ranks them.
        </p>

        <div>
          {OPTIONS.map(({k,label,sub,hard})=>(
            <label key={k} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,padding:'9px 0',borderBottom:'1px solid var(--color-neutral-100)',cursor:'pointer'}}>
              <span>
                <span style={{fontSize:13,display:'flex',alignItems:'center',gap:6}}>
                  {label}{hard && <span className="tag tag-outline" style={{fontSize:9,padding:'0 5px'}}>filter</span>}
                </span>
                <span className="text-muted" style={{fontSize:11}}>{sub}</span>
              </span>
              <input type="checkbox" checked={prefs[k]} onChange={()=>setPrefs(p=>({...p,[k]:!p[k]}))}
                style={{width:16,height:16,accentColor:'var(--color-accent)',flexShrink:0,cursor:'pointer'}}/>
            </label>
          ))}
        </div>

        {result && (
          <div style={{padding:'10px 12px',borderRadius:'var(--radius-sm)',fontSize:12,
            background:result.ok?'var(--color-accent-soft)':'var(--color-danger-soft)',
            border:`1px solid ${result.ok?'var(--color-accent-line)':'var(--color-danger-line)'}`,
            color:result.ok?'var(--color-accent-text)':'var(--color-danger)'}}>
            {result.ok ? (
              <>
                <div style={{fontWeight:700}}>
                  {result.stats.feasible.toLocaleString()}{result.stats.truncated?'+':''} schedule{result.stats.feasible===1?'':'s'} fit — showing the best {result.count}
                </div>
                <div style={{fontSize:11,opacity:.85,marginTop:3}}>Use ← → to flip through them. Searched {result.stats.explored.toLocaleString()} combinations.</div>
              </>
            ) : <div style={{fontWeight:700}}>Nothing fits all of these courses together.</div>}

            {result.stats.blockedGroups.map((b,i)=>(
              <div key={i} style={{fontSize:11,marginTop:5,lineHeight:1.5,color:'var(--color-danger)'}}>
                <b>Left out: {b.label}</b> — {b.reason}
              </div>
            ))}
            {result.stats.relaxed?.map((r,i)=>(
              <div key={'r'+i} style={{fontSize:11,marginTop:5,lineHeight:1.5,color:'var(--color-accent-2)'}}>
                <b>{r.label}</b>: every section {r.reason}, so that filter was ignored for it.
              </div>
            ))}
            {result.stats.filtered.length>0 && (
              <div style={{fontSize:11,marginTop:5,opacity:.85}}>
                Filters removed {result.stats.filtered.map(f=>`${f.removed} from ${f.label}`).join(', ')}.
              </div>
            )}
          </div>
        )}

        <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={run} disabled={loading}>
            {loading && <Spinner size={12}/>} Find schedules
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── THEME TOGGLE ────────────────────────────────────────────────────────────
function ThemeToggle() {
  const { mode, cycle, isDark } = useTheme();
  const icon  = mode==='system' ? (isDark?'◐':'◑') : mode==='dark' ? '☾' : '☀';
  const label = mode==='system' ? 'System' : mode==='dark' ? 'Dark' : 'Light';
  return (
    <button className="btn btn-ghost btn-sm" onClick={cycle}
      title={`Theme: ${label}${mode==='system'?` — following your device, currently ${isDark?'dark':'light'}`:''}. Click to change.`}
      aria-label={`Theme: ${label}. Click to change.`}>
      <span aria-hidden="true">{icon}</span> {label}
    </button>
  );
}

// ─── HOW-TO INTRO ────────────────────────────────────────────────────────────
// Shown automatically on a first visit, and any time from the "How it works"
// button in the header.
const INTRO_KEY = 'unt_intro_seen_v1';
const INTRO_STEPS = [
  { title: 'Add your classes',
    body: <>Type a course code like <span className="mono">PHYS 2220</span>, a title, or a professor's name, then press <b>Add</b>. Newest classes appear at the top of the list.</>,
    tip: <>Either one of two courses is fine? Separate them with a comma — <span className="mono">HIST 2610, HIST 2620</span> — and the builder will pick whichever fits better.</> },
  { title: 'Look through the sections',
    body: <>Each course lists every section with its times, room, instructor, open seats and Rate My Professor score. Lecture + recitation pairs are already matched up, so anything you see is a real combination.</>,
    tip: <>Tags tell you what's special: <b>Flipped</b> (online lecture + in-person recitation), <b>Frisco</b>, <b>1st/2nd 8 weeks</b>, <b>Waitlist</b>, <b>time TBA</b>. Use the arrow on a course to collapse it.</> },
  { title: 'Filter and rule things out',
    body: <>The <b>All / In-person + Flipped / In-person / Flipped / Online</b> and <b>Open seats</b> switches above the list narrow every course at once, and the <b>All campuses / Denton / Frisco</b> switch in the header picks a campus. <b>Rule out</b> hides a section you'd never take.</>,
    tip: <>Turn on <b>TAMS rules</b> in the header if you're a TAMS student — it shows only Denton, non-online sections and checks credit hours, the Monday 5–6 PM seminar and more.</> },
  { title: 'Let it build your schedule',
    body: <>Click <b>Build my schedule</b>. It checks every combination, skips anything that clashes (including Denton ↔ Frisco travel), and ranks the rest by your preferences — no early mornings, fewer days, better professors…</>,
    tip: <>Flip through options with <b>‹ ›</b> or the arrow keys, or compare them in the <b>Schedule options</b> table. You can also click <b>Add</b> on sections yourself.</> },
  { title: 'Save it and register',
    body: <><b>Add to calendar</b> downloads a file for Google, Apple or Outlook Calendar with the real semester dates, plus step-by-step import help. <b>Print</b> gives you the calendar plus a list of class numbers to enter in myUNT.</>,
    tip: <>This is an unofficial student tool — seats change, so always confirm in myUNT before you register.</> },
];

function IntroGuide({ onClose }) {
  const [i, setI] = useState(0);
  const step = INTRO_STEPS[i], last = i === INTRO_STEPS.length - 1;
  useEffect(() => {
    // Capture phase + stopImmediatePropagation: while the tour is open, arrow
    // keys page the tour and don't also flip through schedule options behind it.
    const onKey = e => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); }
      if (e.key === 'ArrowRight') { e.stopImmediatePropagation(); setI(n => Math.min(n + 1, INTRO_STEPS.length - 1)); }
      if (e.key === 'ArrowLeft')  { e.stopImmediatePropagation(); setI(n => Math.max(n - 1, 0)); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div onClick={onClose} className="no-print" style={{position:'fixed',inset:0,background:'var(--scrim)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div onClick={e=>e.stopPropagation()} role="dialog" aria-label="How to use the scheduler"
        className="card blueprint" style={{width:500,maxWidth:'100%',maxHeight:'88vh',overflow:'auto',boxShadow:'var(--shadow-lg)'}}>
        <i className="corner tl"/><i className="corner tr"/><i className="corner bl"/><i className="corner br"/>
        <div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:8}}>
          <div className="card-kicker">How it works · {i + 1} of {INTRO_STEPS.length}</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">Skip ✕</button>
        </div>
        <h3 style={{margin:'2px 0 0'}}>{step.title}</h3>
        <p style={{margin:0,fontSize:14,lineHeight:1.6}}>{step.body}</p>
        <div style={{fontSize:13,lineHeight:1.55,padding:'10px 12px',borderRadius:'var(--radius-sm)',
          background:'var(--color-accent-soft)',border:'1px solid var(--color-accent-line)',color:'var(--color-text-2)'}}>{step.tip}</div>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,marginTop:4}}>
          <div style={{display:'flex',gap:6}} aria-hidden="true">
            {INTRO_STEPS.map((_, n) => (
              <span key={n} onClick={() => setI(n)} style={{width:n===i?18:8,height:8,borderRadius:4,cursor:'pointer',
                background:n===i?'var(--color-accent)':'var(--color-neutral-300)',transition:'width .2s'}}/>
            ))}
          </div>
          <div style={{display:'flex',gap:6}}>
            {i > 0 && <button className="btn btn-secondary" onClick={() => setI(i - 1)}>Back</button>}
            {last
              ? <button className="btn btn-primary" onClick={onClose}>Start planning</button>
              : <button className="btn btn-primary" onClick={() => setI(i + 1)}>Next</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── SECTION LIST ────────────────────────────────────────────────────────────
// Under the calendar on screen and on paper: the class numbers you type into
// myUNT, plus times, rooms and instructors — and online classes, which have no
// block on the calendar.
function SectionsList({ chosen, term }) {
  const rows = [...chosen].sort((a,b)=>a.courseKey.localeCompare(b.courseKey));
  return (
    <div className="card elev-sm print-sections" style={{marginTop:'var(--space-3)',gap:6}}>
      <div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
        <div className="card-title" style={{margin:0}}>Your sections{term?` · ${term}`:''}</div>
        <span className="text-muted" style={{fontSize:11}}>Enter the <b>Class #</b> in myUNT to register</span>
      </div>
      <div style={{overflowX:'auto'}}>
      <table className="table" style={{width:'100%',fontSize:11.5}}>
        <thead><tr><th>Course</th><th>Section</th><th>Class #</th><th>Instructor</th><th>Meets</th><th>Room</th></tr></thead>
        <tbody>
          {rows.map(({ sec, courseKey }) => {
            const timed = (sec.meetings||[]).filter(m=>m.days?.length);
            const meets = [
              ...((sec.meetings||[]).some(m=>m.online) ? ['Online'] : []),
              ...timed.map(m=>`${m.days.map(d=>DAY_TO_LETTER[d]||d[0]).join('')} ${fmtTime(m.startH,m.startM)}–${fmtTime(m.endH,m.endM)}${m.component&&m.component!=='Lecture'?` (${m.component})`:''}`),
              ...((sec.meetings||[]).some(m=>m.tba) ? ['Time TBA'] : []),
            ].join('; ') || 'Asynchronous';
            const rooms = [...new Set(timed.map(m=>m.room).filter(r=>r&&r!=='TBA'))].join(', ') || '—';
            const when = sessionLabel(sec);
            return (
              <tr key={sec.id}>
                <td style={{whiteSpace:'nowrap'}}><b>{courseKey}</b></td>
                <td className="mono" style={{whiteSpace:'nowrap'}}>{sec.num}</td>
                <td className="mono">{(sec.crn||'').split('+').join(', ')}</td>
                <td>{sec.instructor}{sec.coInstructors?.length?` (+${sec.coInstructors.join(', ')})`:''}</td>
                <td>{meets}{when?` · ${when}`:''}</td>
                <td>{rooms}{sec.campus==='Frisco' && <b> · Frisco</b>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      <div className="text-muted" style={{fontSize:10}}>Unofficial — confirm sections and seats in myUNT before registering.</div>
    </div>
  );
}

// ─── CALENDAR EXPORT (.ics) ──────────────────────────────────────────────────
// First date on/after `startIso` that falls on one of `days`. DTSTART must be a
// real class day, or calendar apps add a phantom extra class on the start date.
function firstClassDay(startIso, days) {
  const idx = {Sunday:0,Monday:1,Tuesday:2,Wednesday:3,Thursday:4,Friday:5,Saturday:6};
  const want = new Set(days.map(d=>idx[d]));
  const d = new Date(startIso+'T12:00:00');
  for (let i=0; i<7 && !want.has(d.getDay()); i++) d.setDate(d.getDate()+1);
  return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
}

// "ELECTR & MAGNET" -> "Electr & Magnet" (the feed's titles are all caps)
const titleCase = s => String(s||'').toLowerCase().replace(/\b([a-z])/g, c => c.toUpperCase())
  .replace(/\b(Ii|Iii|Iv)\b/g, r => r.toUpperCase());

// RFC 5545 text escaping and 75-octet line folding — without these, commas or
// semicolons in a room or name break the import in Outlook and Apple Calendar.
const icsText = s => String(s ?? '').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
function icsFold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out = []; let cur = '', curLen = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (curLen + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; curLen = 0; }
    cur += ch; curLen += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

// Central time, with US daylight-saving rules, so every calendar app places the
// classes at the right local time (Outlook and Apple need this block spelled out).
const VTIMEZONE_CHICAGO = [
  'BEGIN:VTIMEZONE','TZID:America/Chicago',
  'BEGIN:DAYLIGHT','TZOFFSETFROM:-0600','TZOFFSETTO:-0500','TZNAME:CDT','DTSTART:19700308T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU','END:DAYLIGHT',
  'BEGIN:STANDARD','TZOFFSETFROM:-0500','TZOFFSETTO:-0600','TZNAME:CST','DTSTART:19701101T020000','RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU','END:STANDARD',
  'END:VTIMEZONE',
];

// Everything on the calendar, as weekly events + the classes that can't be
// events (online/asynchronous or time TBA). Shared by the preview and the file.
function calendarEvents(groups, selected, meta) {
  const termStart = meta?.termStart || '2027-01-11', termEnd = meta?.termEnd || '2027-05-07';
  const events = [], skipped = [];
  for (const [gid,sid] of Object.entries(selected)) {
    const g = groups.find(x=>x.groupId===gid); if(!g) continue;
    let sec=null, course=null;
    for (const c of g.courses) { sec=c.sections?.find(s=>s.id===sid); if(sec){course=c;break;} }
    if(!sec) continue;
    const timed = (sec.meetings||[]).filter(m=>m.days?.length);
    if (!timed.length) {
      skipped.push({ courseKey:course.key, num:sec.num, why: sec.type==='online' ? 'online, no set meeting time' : 'meeting time not posted yet' });
      continue;
    }
    // A section's own dates (8-week halves, winter session) win over the term's.
    const start = sec.dates?.start || termStart, end = sec.dates?.end || termEnd;
    timed.forEach((m, i) => {
      const part = m.component && m.component!=='Lecture' ? m.component : null;
      const room = m.room && m.room!=='TBA' ? m.room : 'Room TBA';
      events.push({
        uid: `${sec.id}-${i}@unt-schedule-builder`,
        courseKey: course.key, name: titleCase(course.name), part, num: sec.num, crn: sec.crn,
        instructor: m.instructor || sec.instructor, room, campus: m.campus || sec.campus || null,
        days: m.days, startH:m.startH, startM:m.startM, endH:m.endH, endM:m.endM, start, end,
      });
    });
  }
  events.sort((a,b)=>a.courseKey.localeCompare(b.courseKey) || (a.part?1:0)-(b.part?1:0));
  return { events, skipped };
}

function buildICS(events, meta) {
  const byday = {Monday:'MO',Tuesday:'TU',Wednesday:'WE',Thursday:'TH',Friday:'FR',Saturday:'SA',Sunday:'SU'};
  const pad = n => String(n).padStart(2,'0');
  const stamp = new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
  const L = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//UNT Schedule Builder//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(`UNT ${meta?.term || 'Classes'}`)}`,'X-WR-TIMEZONE:America/Chicago', ...VTIMEZONE_CHICAGO];
  for (const e of events) {
    const first = firstClassDay(e.start, e.days);
    // UNTIL must be UTC when DTSTART has a TZID. 04:59:59Z the next day is
    // 11:59 PM CDT / 10:59 PM CST on the last day, so a late class still counts.
    const until = new Date(e.end+'T12:00:00Z'); until.setUTCDate(until.getUTCDate()+1);
    const untilStr = until.toISOString().slice(0,10).replace(/-/g,'') + 'T045959Z';
    const where = e.campus==='Frisco' ? `${e.room}, UNT Frisco` : `${e.room}, UNT Denton`;
    L.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${stamp}`,
      `SUMMARY:${icsText(`${e.courseKey}${e.part?` ${e.part}`:''} · ${e.name}`)}`,
      `DTSTART;TZID=America/Chicago:${first}T${pad(e.startH)}${pad(e.startM)}00`,
      `DTEND;TZID=America/Chicago:${first}T${pad(e.endH)}${pad(e.endM)}00`,
      `RRULE:FREQ=WEEKLY;BYDAY=${e.days.map(d=>byday[d]).filter(Boolean).join(',')};UNTIL=${untilStr}`,
      `LOCATION:${icsText(where)}`,
      `DESCRIPTION:${icsText(`${e.courseKey} ${e.name}${e.part?` (${e.part})`:''}\nSection ${e.num} · Class # ${(e.crn||'').split('+').join(', ')}\nInstructor: ${e.instructor||'TBA'}\nRoom: ${where}\n\nFrom UNT Schedule Builder (unofficial). Confirm in myUNT.`)}`,
      'TRANSP:OPAQUE','END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(icsFold).join('\r\n') + '\r\n';
}

function downloadICS(ics, meta) {
  const url = URL.createObjectURL(new Blob([ics], { type:'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `UNT-${(meta?.term||'Schedule').replace(/\s+/g,'-')}.ics`;
  document.body.appendChild(a); // Firefox ignores click() on a detached link
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function ExportModal({ groups, selected, meta, onClose, showToast }) {
  const { events, skipped } = useMemo(() => calendarEvents(groups, selected, meta), [groups, selected, meta]);
  const [tab, setTab] = useState('google');
  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [onClose]);

  const fmtDays = days => days.map(d=>DAY_TO_LETTER[d]||d[0]).join('');
  const download = () => { downloadICS(buildICS(events, meta), meta); showToast('Calendar file downloaded'); };
  const step = (n, body) => (
    <li style={{display:'flex',gap:10,alignItems:'flex-start'}}>
      <span aria-hidden="true" style={{flex:'none',width:20,height:20,borderRadius:'50%',display:'grid',placeItems:'center',
        background:'var(--color-accent)',color:'#fff',fontSize:11,fontWeight:700}}>{n}</span>
      <span style={{lineHeight:1.55}}>{body}</span>
    </li>
  );

  return (
    <div onClick={onClose} className="no-print" style={{position:'fixed',inset:0,background:'var(--scrim)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div onClick={e=>e.stopPropagation()} role="dialog" aria-label="Add your classes to a calendar"
        className="card blueprint" style={{width:560,maxWidth:'100%',maxHeight:'88vh',overflow:'auto',boxShadow:'var(--shadow-lg)'}}>
        <i className="corner tl"/><i className="corner tr"/><i className="corner bl"/><i className="corner br"/>
        <div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:8}}>
          <h3 style={{margin:0}}>Add to your calendar</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <p className="card-body" style={{margin:0}}>
          One file with every class as a weekly repeating event, from the first day of class to the last
          {meta?.termStart && meta?.termEnd ? ` (${fmtShortDate(meta.termStart)} – ${fmtShortDate(meta.termEnd)})` : ''}.
        </p>

        {/* What's going in, in plain words */}
        <div style={{border:'1px solid var(--color-divider)',borderRadius:'var(--radius-sm)',overflow:'hidden'}}>
          {events.map(e => (
            <div key={e.uid} style={{display:'flex',justifyContent:'space-between',gap:12,padding:'8px 12px',borderBottom:'1px solid var(--color-divider)',fontSize:12.5}}>
              <span style={{minWidth:0}}>
                <b>{e.courseKey}</b>{e.part && <span className="text-muted"> · {e.part}</span>}
                <span className="text-muted"> · §{e.num}</span>
                <div className="text-muted" style={{fontSize:11.5,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{e.room}{e.campus==='Frisco'?' · Frisco':''}</div>
              </span>
              <span style={{textAlign:'right',flex:'none'}}>
                <span className="mono">{fmtDays(e.days)} {fmtTime(e.startH,e.startM)}–{fmtTime(e.endH,e.endM)}</span>
                <div className="text-muted" style={{fontSize:11.5}}>{fmtShortDate(e.start)} – {fmtShortDate(e.end)}</div>
              </span>
            </div>
          ))}
          {skipped.map(s => (
            <div key={s.courseKey} className="text-muted" style={{padding:'8px 12px',borderBottom:'1px solid var(--color-divider)',fontSize:12}}>
              <b>{s.courseKey}</b> §{s.num} — not added ({s.why})
            </div>
          ))}
        </div>

        <button className="btn btn-primary" style={{alignSelf:'flex-start'}} onClick={download} disabled={!events.length}>
          ↓ Download calendar file (.ics)
        </button>

        <div>
          <div className="seg" style={{marginBottom:10}}>
            {[['google','Google Calendar'],['apple','Apple'],['outlook','Outlook']].map(([id,label])=>(
              <label key={id} className="seg-opt"><input type="radio" name="calapp" checked={tab===id} onChange={()=>setTab(id)}/>{label}</label>
            ))}
          </div>
          <ol style={{listStyle:'none',margin:0,padding:0,display:'flex',flexDirection:'column',gap:9,fontSize:13}}>
            {tab==='google' && <>
              {step(1, <>Download the file with the button above.</>)}
              {step(2, <>On a <b>computer</b>, open <b>calendar.google.com</b>. (The Google Calendar phone app can't import files — the classes will sync to your phone afterwards.)</>)}
              {step(3, <><b>Recommended:</b> make a calendar just for classes, so you can remove them all at once later. Click the <b>⚙ gear</b> → <b>Settings</b> → <b>Add calendar</b> → <b>Create new calendar</b>, name it “UNT {meta?.term || 'classes'}”, and click <b>Create calendar</b>.</>)}
              {step(4, <>In Settings, click <b>Import &amp; export</b> on the left. Under <b>Import</b>, click <b>Select file from your computer</b> and choose the <span className="mono">.ics</span> file you downloaded.</>)}
              {step(5, <>In <b>Add to calendar</b>, pick the calendar from step 3, then click <b>Import</b>. Your classes now repeat every week until the last class day.</>)}
            </>}
            {tab==='apple' && <>
              {step(1, <>Download the file with the button above.</>)}
              {step(2, <><b>iPhone/iPad:</b> open the file from the Files app or the download banner, tap <b>Add All</b>, and pick a calendar.</>)}
              {step(3, <><b>Mac:</b> double-click the file. Calendar opens — choose which calendar to add it to and click <b>OK</b>.</>)}
            </>}
            {tab==='outlook' && <>
              {step(1, <>Download the file with the button above.</>)}
              {step(2, <><b>Outlook on the web:</b> go to the Calendar, click <b>Add calendar</b> → <b>Upload from file</b>, choose the file, pick a calendar, and click <b>Import</b>.</>)}
              {step(3, <><b>Outlook desktop:</b> <b>File</b> → <b>Open &amp; Export</b> → <b>Import/Export</b> → <b>Import an iCalendar (.ics)</b>, then choose the file.</>)}
            </>}
          </ol>
        </div>

        <div style={{fontSize:12,lineHeight:1.5,padding:'9px 12px',borderRadius:'var(--radius-sm)',
          background:'var(--color-accent-2-soft)',border:'1px solid var(--color-accent-2-line)',color:'var(--color-text-2)'}}>
          Holidays and spring break aren't taken out — classes show those weeks too. Importing again after a change can leave
          duplicates, so if you change your schedule, delete the old classes (or the class calendar) before importing again.
        </div>
      </div>
    </div>
  );
}

// ─── SEARCH ──────────────────────────────────────────────────────────────────
function SearchBar({ onAdd, showToast }) {
  const [val,setVal] = useState('');
  const [loading,setLoading] = useState(false);
  const [sugg,setSugg] = useState([]);

  const onChange = e => {
    const v = e.target.value; setVal(v);
    const last = v.split(',').pop().trim();
    const hits = last.length>=2 ? searchCourses(last) : [];
    setSugg(hits);
    // Warm the chunks behind the visible suggestions so Enter feels instant.
    for (const h of hits.slice(0,3)) prefetchSubject(h.key.split(' ')[0]);
  };

  const submit = async override => {
    const input = (override ?? val).trim();
    if(!input) return;
    setSugg([]);
    const parsed = input.split(/[,\/]+/).map(s=>s.trim()).filter(Boolean).map(parseCourseCode).filter(Boolean);
    if(!parsed.length){ showToast('Try a course code like MATH 2700','error'); return; }
    setLoading(true);
    try {
      const objs = await Promise.all(parsed.map(async p=>{
        const { sections, source } = await fetchSectionsForCourse(p.subject,p.course);
        if(!sections.length) return null;
        const meta = lookupCourse(p.key);
        const full = await loadCourse(p.key).catch(()=>null);
        // Real credit hours, or null ("credits unknown") — never a silent 3.
        const credits = full?.credits ?? meta?.credits ?? null;
        return { key:p.key, subject:p.subject, course:p.course,
          name: sections[0]?.title || meta?.name || p.key,
          credits, ...(full?.creditsEstimated ? { creditsEstimated: true } : {}),
          sections, source, notes: meta?.notes, verified: meta?.verified !== false };
      }));
      const valid = objs.filter(Boolean);
      if(!valid.length) showToast(`No sections found for "${input}"`,'error');
      else { onAdd(valid); setVal(''); }
    } finally { setLoading(false); }
  };

  return (
    <div style={{position:'relative'}}>
      <div style={{display:'flex',gap:6}}>
        <input className="input" value={val} onChange={onChange}
          onKeyDown={e=>{ if(e.key==='Enter'){setSugg([]);submit();} if(e.key==='Escape')setSugg([]); }}
          onBlur={()=>setTimeout(()=>setSugg([]),160)}
          placeholder="Search courses, subjects, professors"
          aria-label="Search courses"/>
        <button className="btn btn-primary" onClick={()=>submit()} disabled={loading}>
          {loading ? <Spinner size={12}/> : 'Add'}
        </button>
      </div>
      <div className="text-muted" style={{fontSize:11,marginTop:5}}>
        Comma-separate alternates: <span className="mono">HIST 2610, HIST 2620</span>
      </div>

      {sugg.length>0 && (
        <div className="card elev-sm" style={{position:'absolute',top:'calc(100% - 16px)',left:0,right:0,padding:0,gap:0,zIndex:100,overflow:'hidden',maxHeight:330,overflowY:'auto'}}>
          {sugg.map(s=>(
            <div key={s.key} role="button" tabIndex={0}
              onMouseDown={()=>{ const p=val.split(','); p[p.length-1]=' '+s.key; setVal(p.join(',').trimStart()); setSugg([]); }}
              style={{padding:'8px 12px',cursor:'pointer',fontSize:13,display:'flex',alignItems:'center',gap:8,borderBottom:'1px solid var(--color-neutral-100)'}}
              onMouseEnter={e=>e.currentTarget.style.background='var(--color-neutral-100)'}
              onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
              <span className="mono" style={{color:'var(--color-accent-text)',fontSize:12,fontWeight:600,flexShrink:0}}>{s.key}</span>
              <span className="text-muted" style={{fontSize:12,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1}}>{s.name}</span>
              {s.matchedOn==='instructor' && <span className="tag tag-info">prof</span>}
              {s.tams && <span className="tag tag-violet">TAMS</span>}
              <span className="text-muted mono" style={{fontSize:11,flexShrink:0}}>{s.sectionCount} sec</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── SCHEDULE OPTIONS TABLE ──────────────────────────────────────────────────
// The generated schedules, compared on the numbers that decide between them.
export function ScheduleOptions({ schedules, idx, stats, onPick }) {
  if (!schedules.length) return null;
  const shown = schedules.slice(0, 12);
  return (
    <div className="card elev-sm">
      <div className="card-kicker">Compare</div>
      <div className="card-title">Schedule options</div>
      <table className="table">
        <thead><tr><th>#</th><th>Hrs</th><th>Days</th><th>Gaps</th><th>Starts</th></tr></thead>
        <tbody>
          {shown.map((s,i)=>{
            const m = s.metrics;
            const earliest = m.earliest!=null ? fmtTime(Math.floor(m.earliest/60), m.earliest%60) : '—';
            return (
              <tr key={i} onClick={()=>onPick(i)} className={i===idx?'is-active':''}
                title={s.breakdown.map(b=>`${b.label}: ${b.points>0?'+':''}${b.points.toFixed(1)}`).join('\n')}>
                <td><b>{optionLabel(i)}</b></td>
                <td>{s.credits}</td>
                <td>{m.daysOnCampus}</td>
                <td>{Math.round(m.gapMinutes/60*10)/10}h</td>
                <td className="mono" style={{fontSize:12}}>{earliest}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="card-body" style={{margin:0}}>
        {schedules.length>shown.length && `Showing ${shown.length} of ${schedules.length} ranked options. `}
        {stats?.feasible>schedules.length && `${stats.feasible.toLocaleString()}${stats.truncated?'+':''} fit in total. `}
        Use ← → to step through them.
      </p>
    </div>
  );
}

// ─── PROFESSOR RAIL CARD ─────────────────────────────────────────────────────
export function ProfessorCard({ entry }) {
  if (!entry) return null;
  const { instructor, rmp, courseKey } = entry;
  const rel = courseRelevance(rmp, courseKey);
  return (
    <div className="card elev-sm">
      <div className="card-kicker">Professor</div>
      <div className="card-title">{instructor}</div>
      {!rmp ? (
        <p className="card-body" style={{margin:0}}>
          No Rate My Professor page found for this instructor. That usually means they're new to UNT, not that they're bad.
        </p>
      ) : (
        <>
          <div style={{display:'flex',flexDirection:'column',gap:6,fontSize:13}}>
            <div style={{display:'flex',justifyContent:'space-between'}}><span className="text-muted">Overall</span><b>{rmp.rating?.toFixed(1)} / 5</b></div>
            <div style={{display:'flex',justifyContent:'space-between'}}><span className="text-muted">Difficulty</span><b>{rmp.difficulty!=null?`${rmp.difficulty.toFixed(1)} / 5`:'—'}</b></div>
            <div style={{display:'flex',justifyContent:'space-between'}}><span className="text-muted">Would take again</span><b>{rmp.wouldTakeAgain!=null?`${Math.round(rmp.wouldTakeAgain)}%`:'—'}</b></div>
          </div>
          {rmp.distribution && <Distribution dist={rmp.distribution}/>}
          <p className="card-body" style={{margin:0}}>
            {rel > 0
              ? <>{rel} of {rmp.count} ratings are for <span className="mono">{courseKey}</span> — the average is about the course you're taking.</>
              : <>None of the {rmp.count} ratings are for <span className="mono">{courseKey}</span>{rmp.courses?.length?<>, mostly <span className="mono">{rmp.courses[0].code}</span></>:''}. Read the average with that in mind.</>}
          </p>
          {rmp.url && <a className="btn btn-secondary btn-block" href={rmp.url} target="_blank" rel="noreferrer" style={{textDecoration:'none'}}>Read reviews ↗</a>}
        </>
      )}
    </div>
  );
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function App() {
  const sched = useScheduler();
  const [toast, setToast]           = useState({msg:'',type:'success'});
  const [showAuto, setShowAuto]     = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showMap, setShowMap]       = useState(false);
  const [pathwayBusy, setPathwayBusy] = useState(false);
  const [buildTick, setBuildTick]   = useState(0);
  const pendingBuildRef = useRef(false);
  // First visit: open the how-to intro once. The header button reopens it.
  const [showIntro, setShowIntro]   = useState(() => { try { return localStorage.getItem(INTRO_KEY) !== '1'; } catch { return false; } });
  const closeIntro = useCallback(() => { setShowIntro(false); try { localStorage.setItem(INTRO_KEY, '1'); } catch {} }, []);
  const [typeFilter, setTypeFilter] = useState('all');
  // Lecture + recitation: pick the pairing in one go ("together") or the lecture
  // first, then its recitation ("separate"). Remembered per browser.
  const [pickMode, setPickMode] = useState(() => { try { return localStorage.getItem('unt_pick_mode') === 'separate' ? 'separate' : 'together'; } catch { return 'together'; } });
  useEffect(() => { try { localStorage.setItem('unt_pick_mode', pickMode); } catch {} }, [pickMode]);
  const [seatsFilter, setSeatsFilter] = useState('all');
  const [rmpScores, setRmpScores]   = useState({});
  const [showCookie, setShowCookie] = useState(false);
  const [isLive, setIsLive]         = useState(false);
  const [compareGroup, setCompareGroup] = useState(null);
  const [catalogInfo, setCatalogInfo]   = useState(null);
  const toastTimer = useRef();

  // TAMS mode is opt-in and the choice sticks.
  const [tamsMode, setTamsMode] = useState(() => {
    try { return localStorage.getItem('unt_tams_mode') === '1'; } catch { return false; }
  });
  useEffect(() => { try { localStorage.setItem('unt_tams_mode', tamsMode?'1':'0'); } catch {} }, [tamsMode]);

  // Campus switch: All / Denton / Frisco, remembered. TAMS students take classes
  // on the main (Denton) campus only, so TAMS mode pins it to Denton.
  const [campusPick, setCampusPick] = useState(() => {
    try { const v = localStorage.getItem('unt_campus'); return ['all','denton','frisco'].includes(v) ? v : 'all'; } catch { return 'all'; }
  });
  useEffect(() => { try { localStorage.setItem('unt_campus', campusPick); } catch {} }, [campusPick]);
  const campus = tamsMode ? 'denton' : campusPick;
  // TAMS mode hides online sections entirely, so the Online filter can't stay selected.
  useEffect(() => { if (tamsMode && typeFilter === 'online') setTypeFilter('all'); }, [tamsMode, typeFilter]);
  useEffect(() => { ensureCatalog().then(() => setCatalogInfo(catalogMeta())); }, []);

  // Ticker numbers use class_stats.py's counting: the importer bakes them into
  // meta.json for the built-in catalog; live data is counted here from the raw feed.
  const tickerStats = useMemo(() => {
    if (!catalogInfo) return null;
    const raw = catalogInfo.dataSource?.id === 'vsb' ? catalogRawFeed() : null;
    return raw ? termStats(raw) : (catalogInfo.stats || null);
  }, [catalogInfo]);

  // Once per page load, refresh saved courses from whichever data source is active.
  const refreshedRef = useRef(false);
  useEffect(() => {
    if (!catalogInfo || refreshedRef.current) return;
    // Only courses restored from a previous visit need this. Mark it done even
    // when there are none, so courses added later (or a fresh build's results)
    // are never refreshed — that would throw away the generated options.
    refreshedRef.current = true;
    if (!sched.groups.length) return;
    const keys = [...new Set(sched.groups.flatMap(g => g.courses.map(c => c.key)))];
    Promise.all(keys.map(k => loadCourse(k).then(c => [k, c]).catch(() => [k, null])))
      .then(pairs => {
        const fresh = Object.fromEntries(pairs.filter(([, c]) => c));
        // The data refreshes daily: say so if a section someone picked was cancelled.
        const gone = Object.entries(sched.selected).flatMap(([gid, sid]) => {
          const g = sched.groups.find(x => x.groupId === gid);
          if (!g || !g.courses.every(c => fresh[c.key])) return [];
          const still = g.courses.some(c => fresh[c.key].sections?.some(s => s.id === sid));
          if (still) return [];
          const old = g.courses.flatMap(c => c.sections || []).find(s => s.id === sid);
          return [`${g.courses.map(c => c.key).join(' / ')}${old ? ` §${old.num}` : ''}`];
        });
        sched.refreshCourses(fresh);
        if (gone.length) showToast(`No longer offered: ${gone.join(', ')} — pick another section.`, 'error');
      });
  }, [catalogInfo, sched.groups.length]);

  const tamsViolations = tamsMode ? validateTAMS(sched.groups, sched.selected) : [];
  const errorCount = tamsViolations.filter(v=>v.severity==='error').length;
  const warnCount  = tamsViolations.length - errorCount;

  const showToast = useCallback((msg,type='success')=>{
    clearTimeout(toastTimer.current);
    setToast({msg,type});
    toastTimer.current = setTimeout(()=>setToast({msg:'',type:'success'}),3000);
  },[]);

  // Arrow keys flip through generated schedules.
  useEffect(() => {
    const handler = e => {
      if (!sched.schedules.length) return;
      if (e.target.matches?.('input, textarea')) return;
      if (e.key==='ArrowRight'||e.key==='ArrowDown'){ e.preventDefault(); sched.nextSchedule(); }
      if (e.key==='ArrowLeft' ||e.key==='ArrowUp')  { e.preventDefault(); sched.prevSchedule(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [sched.schedules, sched.nextSchedule, sched.prevSchedule]);

  const handleAdd = useCallback(courses=>{
    const ok = sched.addGroup(courses);
    showToast(ok===false ? 'Already added' : `Added ${courses.map(c=>c.key).join(' / ')}`, ok===false?'error':'success');
    // Live data: pull this course's latest seats right away (see refreshLiveCourse).
    if (ok!==false && catalogMeta()?.dataSource?.id==='vsb') {
      Promise.all(courses.map(c=>refreshLiveCourse(c.key))).then(fresh=>{
        const map = Object.fromEntries(fresh.filter(Boolean).map(c=>[c.key,c]));
        if (Object.keys(map).length) { sched.refreshCourses(map); setCatalogInfo(catalogMeta()); }
      });
    }
  },[sched,showToast]);

  const handleSelect = useCallback((gid,sid)=>{
    const r = sched.selectSection(gid,sid,sched.groups);
    if(!r.ok) showToast(r.error,'error');
  },[sched,showToast]);

  const handleRmpLoaded = useCallback((name,rmp)=>{ setRmpScores(p=>({...p,[name]:rmp})); },[]);
  const handleGenerate  = useCallback(prefs=>sched.runSearch({...prefs, campus, noOnline:tamsMode, shuffleSeed:SHUFFLE_SEED},rmpScores),[sched,rmpScores,campus,tamsMode]);

  // TAMS pathway: add the semester's classes from the official track, then build.
  const handlePathway = useCallback(async groupKeys=>{
    setPathwayBusy(true);
    try {
      const groups = await Promise.all(groupKeys.map(keys=>Promise.all(keys.map(async k=>{
        const c = await loadCourse(k).catch(()=>null);
        return c ? { ...c, key:k, subject:k.split(' ')[0], course:k.split(' ')[1] } : null;
      })).then(list=>list.filter(Boolean))));
      let added = 0;
      for (const g of groups) if (g.length && sched.addGroup(g)!==false) added++;
      showToast(`Added ${added} class${added===1?'':'es'} from your pathway — building your schedule…`);
      pendingBuildRef.current = true;
      setBuildTick(t=>t+1);
    } finally { setPathwayBusy(false); }
  },[sched,showToast]);
  useEffect(()=>{
    if (!pendingBuildRef.current) return;
    pendingBuildRef.current = false;
    const { count, stats } = handleGenerate({ ...DEFAULT_PREFS, enforceTAMS:true });
    const left = (stats?.blockedGroups || []).map(b=>b.label).filter(Boolean);
    showToast(!count ? "These classes can't be scheduled together — see the note above the calendar."
              : left.length ? `Built your schedule — couldn't fit ${left.join(', ')} (see the note above the calendar).`
              : `Built ${count} schedule option${count===1?'':'s'} with every class — use ‹ › to compare.`,
              count && !left.length ? 'success' : 'error');
  },[buildTick, sched.groups]);

  // Everything currently on the calendar, for the header line and rail.
  const chosen = useMemo(()=>{
    const out = [];
    for (const [gid,sid] of Object.entries(sched.selected)) {
      const g = sched.groups.find(x=>x.groupId===gid); if(!g) continue;
      for (const c of g.courses) {
        const sec = c.sections?.find(s=>s.id===sid);
        if (sec) { out.push({ sec, courseKey:c.key, instructor:sec.instructor, rmp:rmpScores[sec.instructor]||null }); break; }
      }
    }
    return out;
  },[sched.selected,sched.groups,rmpScores]);

  // Rail professor: the lowest-rated pick is the one worth a second look.
  const railProfessor = useMemo(()=>{
    const rated = chosen.filter(c=>c.rmp?.rating!=null);
    if (rated.length) return rated.sort((a,b)=>a.rmp.rating-b.rmp.rating)[0];
    return chosen.find(c=>c.instructor && !['Staff','TBA','None'].includes(c.instructor)) || null;
  },[chosen]);

  const current = sched.schedules[sched.scheduleIdx];
  const sectionCount = sched.groups.reduce((n,g)=>n+g.courses.reduce((m,c)=>m+(c.sections?.length||0),0),0);

  return (
    <div style={{minHeight:'100vh',display:'flex',flexDirection:'column'}}>

      {/* NAV */}
      <nav className="nav" style={{borderBottom:'1px solid var(--color-divider)'}}>
        <div className="nav-brand" style={{display:'flex',alignItems:'center',gap:10}}>
          <span aria-hidden="true" style={{width:28,height:28,flex:'none',display:'grid',placeItems:'center',
            background:'var(--color-accent)',color:'#fff',borderRadius:'var(--radius-sm)',
            font:'600 8px var(--font-mono)',letterSpacing:'.05em'}}>UNT</span>
          <span>Scheduler</span>
        </div>

        <span className="tag tag-neutral" title={catalogInfo
            ? `${catalogInfo.courses} courses · ${catalogInfo.sections} sections${catalogInfo.sourceUpdatedAt?` · seats as of ${new Date(catalogInfo.sourceUpdatedAt).toLocaleString()}`:''}`
            : 'Loading catalog…'}>
          {catalogInfo?.term || 'Loading…'}
        </span>
        <span className="tag tag-outline" title={`Student-built tool, not affiliated with UNT. Always confirm sections and seats in myUNT before registering.${COUNTING?' Visits are counted anonymously (GoatCounter: no cookies, no IP addresses stored).':''}`}>unofficial</span>

        <div style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
          {tamsMode ? (
            <span className="tag tag-accent" title="TAMS classes are on the main campus, so TAMS mode only shows Denton sections (no Frisco, no fully online)">Denton campus</span>
          ) : (
            <div className="seg" role="radiogroup" aria-label="Campus"
              title="Denton hides Frisco sections; Frisco hides Denton in-person sections (online stays)">
              {[['all','All campuses'],['denton','Denton'],['frisco','Frisco']].map(([id,label])=>(
                <label key={id} className="seg-opt">
                  <input type="radio" name="campus" checked={campusPick===id} onChange={()=>setCampusPick(id)}/>{label}
                </label>
              ))}
            </div>
          )}
          <label className={`toggle${tamsMode?' is-on':''}`}
            title={tamsMode ? 'TAMS rules are on — Denton sections only, no fully online sections, and checks for credit hours, the Monday seminar and more' : 'Turn on if you are a TAMS student'}>
            <input type="checkbox" role="switch" checked={tamsMode} onChange={()=>setTamsMode(t=>!t)}/>
            <span className="toggle-track" aria-hidden="true"><span className="toggle-knob"/></span>
            TAMS rules
            {tamsMode && errorCount>0 && <span className="tag tag-danger">{errorCount}</span>}
            {tamsMode && errorCount===0 && warnCount>0 && <span className="tag tag-accent-2">{warnCount}</span>}
            {tamsMode && errorCount===0 && warnCount===0 && sched.totalCredits>0 && <span className="tag tag-accent">ok</span>}
          </label>
          <button className="btn btn-ghost btn-sm" onClick={()=>setShowIntro(true)} title="Quick tour of how to use the scheduler">? How it works</button>
          <ThemeToggle/>
          {/* The cookie login is a full myUNT session — only ever offered when you run it on your own machine */}
          {!STATIC_SITE && <button className="btn btn-ghost btn-sm" onClick={()=>setShowCookie(true)}>
            {isLive ? '● Live seats' : '○ Live seats'}
          </button>}
        </div>
      </nav>

      {/* BODY */}
      <main className="app-main" style={{display:'grid',gridTemplateColumns:'330px minmax(0,1fr) 290px',
        gap:'var(--space-5)',padding:'var(--space-5)',alignItems:'start',flex:1}}>

        {/* LEFT — find classes */}
        <div className="app-side" style={{display:'flex',flexDirection:'column',gap:'var(--space-3)',minWidth:0}}>
          <h4 style={{margin:0}}>Find classes</h4>

          {/* Where the course data comes from, and how many classes it has */}
          {tamsMode && (
            <PathwayPanel term={catalogInfo?.term} busy={pathwayBusy} onApply={handlePathway}
              addedKeys={new Set(sched.groups.flatMap(g=>g.courses.map(c=>c.key)))}/>
          )}

          <div className="data-row">
            <label className="data-source">
              <span className="text-muted">Data</span>
              <select className="input" value={catalogInfo?.dataSource?.requested || 'builtin'}
                onChange={e=>setDataSource(e.target.value)} aria-label="Course data source">
                {DATA_SOURCES.map(s=><option key={s.id} value={s.id} title={s.description}>{s.label}</option>)}
              </select>
            </label>
            <StatsTicker stats={tickerStats} loadingText={catalogInfo ? null : 'Loading…'}/>
            {catalogInfo?.dataSource?.fallback && (
              <span className="data-warn">Couldn't load live data{catalogInfo.dataSource.error ? ` (${catalogInfo.dataSource.error})` : ''} — showing the built-in catalog.</span>
            )}
            {catalogInfo?.dataSource?.stale && (
              <span className="data-warn">Offline — showing live data saved {new Date(catalogInfo.dataSource.fetchedAt).toLocaleString()}.</span>
            )}
          </div>
          <SearchBar onAdd={handleAdd} showToast={showToast}/>

          <div style={{display:'flex',alignItems:'center',gap:'var(--space-3)',flexWrap:'wrap'}}>
            <div className="seg">
              <label className="seg-opt"><input type="radio" name="seats" checked={seatsFilter==='open'} onChange={()=>setSeatsFilter('open')}/>Open seats</label>
              <label className="seg-opt"><input type="radio" name="seats" checked={seatsFilter==='all'}  onChange={()=>setSeatsFilter('all')}/>All</label>
            </div>
            <span className="text-muted" style={{fontSize:12}}>{sectionCount} section{sectionCount===1?'':'s'}</span>
          </div>

          <div className="pick-mode" title="Courses with a recitation or lab: pick the pair in one step, or the lecture first and then its recitation">
            <span className="text-muted">Lecture + recitation</span>
            <div className="seg">
              <label className="seg-opt"><input type="radio" name="pickmode" checked={pickMode==='together'} onChange={()=>setPickMode('together')}/>Together</label>
              <label className="seg-opt"><input type="radio" name="pickmode" checked={pickMode==='separate'} onChange={()=>setPickMode('separate')}/>Separately</label>
            </div>
          </div>

          <div className="seg" style={{flexWrap:'wrap'}}>
            {TYPE_FILTERS.filter(f => !(tamsMode && f.id==='online')).map(({id,label})=>(
              <label key={id} className="seg-opt">
                <input type="radio" name="ctype" checked={typeFilter===id} onChange={()=>setTypeFilter(id)}/>{label}
              </label>
            ))}
          </div>

          {sched.groups.length===0 ? (
            <div className="card" style={{alignItems:'flex-start',gap:6}}>
              <div className="card-kicker">Start here</div>
              <p className="card-body" style={{margin:0}}>
                Add the courses you need. Type a code, a title, or a professor's name —
                then let the builder find every schedule that fits.
              </p>
              <div style={{display:'flex',gap:5,flexWrap:'wrap',marginTop:2}}>
                {['MATH 1710','CHEM 1410','ENGL 1310','HIST 2610'].map(k=>(
                  <span key={k} className="tag tag-outline mono">{k}</span>
                ))}
              </div>
            </div>
          ) : sched.groups.map((g,gi)=>(
            <CourseGroup key={g.groupId} group={g}
              color={sched.colorMap[g.groupId]||COLORS[gi%COLORS.length]}
              eliminated={sched.eliminated} selected={sched.selected}
              typeFilter={typeFilter} seatsFilter={seatsFilter} tamsMode={tamsMode} campus={campus} pickMode={pickMode}
              onElimMany={sched.eliminateMany} onRestoreMany={sched.restoreMany}
              onClearFilters={()=>{ setTypeFilter('all'); setSeatsFilter('all'); if(!tamsMode) setCampusPick('all'); }}
              onRemoveGroup={sched.removeGroup}
              onSelect={handleSelect}
              onDeselect={sched.deselectSection}
              onElim={sched.eliminateSection}
              onRestore={sched.restoreSection}
              onRmpLoaded={handleRmpLoaded}
              onCompare={setCompareGroup}/>
          ))}
        </div>

        {/* CENTER — the schedule */}
        <div style={{minWidth:0}}>
          <div style={{display:'flex',alignItems:'center',gap:'var(--space-3)',marginBottom:'var(--space-3)',flexWrap:'wrap'}}>
            <div style={{marginRight:'auto'}}>
              <h3 style={{margin:'0 0 2px'}}>
                {sched.schedules.length ? `Option ${optionLabel(sched.scheduleIdx)}` : 'Your schedule'}
              </h3>
              <span className="text-muted" style={{fontSize:13}}>
                {sched.totalCredits} credit hour{sched.totalCredits===1?'':'s'} · {chosen.length} class{chosen.length===1?'':'es'}
                {sched.unknownCredits>0 && <span style={{color:'var(--color-accent-2)'}}> · {sched.unknownCredits} with unknown credit hours</span>}
                {sched.totalCredits>19 && <span style={{color:'var(--color-danger)'}}> · over the 19-hour max</span>}
                {tamsMode && sched.totalCredits>0 && sched.totalCredits<12 && <span style={{color:'var(--color-accent-2)'}}> · under the TAMS 12-hour minimum</span>}
              </span>
            </div>

            {sched.schedules.length>1 && (
              <div className="seg no-print">
                <button className="seg-opt" onClick={sched.prevSchedule} aria-label="Previous schedule">‹</button>
                <span className="seg-opt mono" style={{cursor:'default'}}>{sched.scheduleIdx+1} / {sched.schedules.length}</span>
                <button className="seg-opt" onClick={sched.nextSchedule} aria-label="Next schedule">›</button>
              </div>
            )}

            <div style={{display:'flex',gap:6}} className="no-print">
              <button className="btn btn-secondary" onClick={()=>setShowExport(true)} disabled={!chosen.length}>Add to calendar</button>
              <button className="btn btn-secondary" onClick={()=>{showToast('Opening print dialog…');setTimeout(()=>window.print(),300);}} disabled={!chosen.length}>Print</button>
              <button className="btn btn-primary blueprint" onClick={()=>sched.groups.length?setShowAuto(true):showToast('Add some courses first','error')}>
                <i className="corner tl"/><i className="corner tr"/><i className="corner bl"/><i className="corner br"/>
                Build my schedule
              </button>
            </div>
          </div>

          {/* Conflict / rule banner */}
          {tamsMode && tamsViolations.length>0 && (
            <div style={{display:'flex',alignItems:'flex-start',gap:10,flexWrap:'wrap',
              border:`1px solid ${errorCount?'var(--color-danger-line)':'var(--color-accent-2-line)'}`,
              background:errorCount?'var(--color-danger-soft)':'var(--color-accent-2-soft)',
              borderRadius:'var(--radius-md)',padding:'9px 12px',marginBottom:'var(--space-3)'}}>
              <span className={`tag ${errorCount?'tag-danger':'tag-accent-2'}`} style={{flexShrink:0}}>
                {errorCount ? `${errorCount} rule break${errorCount===1?'':'s'}` : `${warnCount} warning${warnCount===1?'':'s'}`}
              </span>
              <div style={{display:'flex',flexDirection:'column',gap:3,minWidth:0,flex:1}}>
                {tamsViolations.slice(0,3).map((v,i)=>(
                  <span key={i} style={{fontSize:12.5,color:v.severity==='error'?'var(--color-danger)':'var(--color-accent-2)'}}>
                    <b>{v.rule}:</b> {v.message}
                  </span>
                ))}
                {tamsViolations.length>3 && <span className="text-muted" style={{fontSize:11}}>+{tamsViolations.length-3} more</span>}
              </div>
              {sched.schedules.length>0 && (
                <button className="btn btn-ghost btn-sm no-print" onClick={sched.nextSchedule}>Try next option</button>
              )}
            </div>
          )}

          {(sched.searchStats?.blockedGroups?.length > 0 || sched.searchStats?.relaxed?.length > 0) && (
            <div className="build-note" role="status">
              {sched.searchStats.blockedGroups.map((b,i)=>(
                <div key={i}><b>Not in this schedule: {b.label}</b> — {b.reason}.</div>
              ))}
              {sched.searchStats.relaxed?.map((r,i)=>(
                <div key={'r'+i} className="text-muted"><b>{r.label}</b>: every section {r.reason}, so that filter was ignored for it.</div>
              ))}
            </div>
          )}

          <Calendar groups={sched.groups} selected={sched.selected} colorMap={sched.colorMap} tamsMode={tamsMode}/>

          {chosen.length>0 && <SectionsList chosen={chosen} term={catalogInfo?.term}/>}

          {chosen.length>0 && (
            <div className="card elev-sm no-print" style={{marginTop:'var(--space-3)',gap:8}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
                <div>
                  <div className="card-title" style={{margin:0}}>Campus map</div>
                  <span className="text-muted" style={{fontSize:11.5}}>Your classes for each day, in order, with walking time between buildings</span>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={()=>setShowMap(v=>!v)} aria-expanded={showMap}>
                  {showMap ? 'Hide map' : 'Show campus map'}
                </button>
              </div>
              {showMap && (
                <Suspense fallback={<div className="text-muted" style={{fontSize:12}}>Loading map…</div>}>
                  <CampusMap sections={chosen}/>
                </Suspense>
              )}
            </div>
          )}

          {chosen.length>0 && (
            <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:'var(--space-3)'}} className="no-print">
              <button className="btn btn-ghost btn-sm" onClick={()=>{sched.clearSchedule();showToast('Schedule cleared');}}>Clear schedule</button>
              {sched.schedules.length>0 && <button className="btn btn-ghost btn-sm" onClick={sched.exitBrowsing}>Stop browsing options</button>}
            </div>
          )}
        </div>

        {/* RIGHT — comparisons */}
        <div className="app-rail" style={{display:'flex',flexDirection:'column',gap:'var(--space-4)',minWidth:0}}>
          <ScheduleOptions schedules={sched.schedules} idx={sched.scheduleIdx}
            stats={sched.searchStats} onPick={i=>sched.applySchedule(i)}/>

          <ProfessorCard entry={railProfessor}/>

          {current && (
            <div className="card elev-sm">
              <div className="card-kicker">This option</div>
              <div className="card-title">Why it ranked here</div>
              <div style={{display:'flex',flexDirection:'column',gap:5,fontSize:12.5}}>
                {current.breakdown.length===0 && <span className="text-muted">No preferences applied — every option scored the same.</span>}
                {current.breakdown.map((b,i)=>(
                  <div key={i} style={{display:'flex',justifyContent:'space-between',gap:8}}>
                    <span className="text-muted" style={{minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={b.detail}>{b.label}</span>
                    <b className="mono" style={{color:b.points>0?'var(--color-accent-text)':'var(--color-text-2)',flexShrink:0}}>
                      {b.points>0?'+':''}{b.points.toFixed(1)}
                    </b>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="app-footer no-print">
        <span>Unofficial student project — not affiliated with or endorsed by the University of North Texas or TAMS. Confirm everything in myUNT.</span>
        <span>Course data: public UNT class schedule via <a href="https://vsb.untgrades.app" target="_blank" rel="noreferrer">untgrades.app</a> · Ratings: <a href="https://www.ratemyprofessors.com" target="_blank" rel="noreferrer">Rate My Professors</a></span>
        <span><a href="/terms.html">Terms of Use</a> · <a href="/privacy.html">Privacy Policy</a> · <a href="mailto:neilgupta999@gmail.com">Contact</a></span>
      </footer>

      {compareGroup && (
        <CompareModal group={compareGroup}
          selectedId={sched.selected[compareGroup.groupId]}
          eliminated={sched.eliminated}
          onPick={sid=>{handleSelect(compareGroup.groupId,sid);setCompareGroup(null);}}
          onClose={()=>setCompareGroup(null)}/>
      )}
      {showIntro && <IntroGuide onClose={closeIntro}/>}
      {showExport && <ExportModal groups={sched.groups} selected={sched.selected} meta={catalogInfo}
        onClose={()=>setShowExport(false)} showToast={showToast}/>}
      {showAuto && <AutoModal onClose={()=>setShowAuto(false)} onGenerate={handleGenerate} tamsMode={tamsMode}/>}
      {showCookie && !STATIC_SITE && <CookieModal onClose={()=>setShowCookie(false)} onSaved={()=>{setIsLive(true);showToast('Live seat counts enabled');}}/>}
      {toast.msg && <Toast msg={toast.msg} type={toast.type}/>}
    </div>
  );
}
