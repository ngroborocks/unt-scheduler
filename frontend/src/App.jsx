import React, { useState, useEffect, useRef, useCallback } from 'react';
import { fetchSectionsForCourse, fetchRMP } from './api.js';
import { searchCourses, DAY_TO_KEY, fmtTime } from './courseData.js';
import { useScheduler } from './useScheduler.js';
import { validateTAMS } from './tamsRules.js';

const DAY_LABELS = ['Monday','Tuesday','Wednesday','Thursday','Friday'];
const HOURS = Array.from({ length: 14 }, (_, i) => i + 7);
const CAL_H = 48, HDR_H = 28;
const COLORS = ['#1B6B3A','#1A5C7A','#6B3A1B','#5C1A6B','#1B4A6B','#6B5C1A','#1A6B5C','#6B1A3A','#3A6B1B','#6B1A5C'];

function fmtHour(h) { return `${h>12?h-12:h}${h>=12?'PM':'AM'}`; }
function parseCourseCode(raw) {
  const c = raw.trim().toUpperCase().replace(/\s+/,' ');
  const m = c.match(/^([A-Z]+)\s*(\d+[A-Z]?)$/);
  return m ? { subject:m[1], course:m[2], key:`${m[1]} ${m[2]}` } : null;
}

// ─── SMALL COMPONENTS ────────────────────────────────────────────────────────
function Spinner({ size=13 }) {
  return <div style={{width:size,height:size,border:'2px solid #222',borderTopColor:'#00853E',borderRadius:'50%',animation:'spin .6s linear infinite',display:'inline-block',flexShrink:0}}/>;
}
function Toast({ msg, type }) {
  if (!msg) return null;
  return <div style={{position:'fixed',bottom:24,left:'50%',transform:'translateX(-50%)',background:type==='error'?'#2a1010':'#0d2016',border:`1px solid ${type==='error'?'#C0392B':'#00853E'}`,color:type==='error'?'#F08080':'#4CAF50',padding:'9px 20px',borderRadius:8,fontSize:13,fontWeight:500,zIndex:9999,whiteSpace:'nowrap',pointerEvents:'none',animation:'fadeIn .2s ease'}}>{msg}</div>;
}
function RmpBadge({ rmp, loading }) {
  if (loading) return <div style={{textAlign:'right',paddingTop:2}}><Spinner size={11}/></div>;
  if (!rmp) return <span style={{fontSize:10,color:'#333'}}>RMP N/A</span>;
  const c = rmp.rating>=4?'#4CAF50':rmp.rating>=3?'#F4C542':'#F08080';
  return (
    <div style={{textAlign:'right'}}>
      <div style={{display:'flex',alignItems:'center',gap:3,justifyContent:'flex-end'}}>
        <span style={{color:'#F4C542',fontSize:11}}>★</span>
        <span style={{fontSize:13,fontWeight:700,color:c}}>{rmp.rating.toFixed(1)}</span>
      </div>
      <div style={{fontSize:10,color:'#444'}}>{rmp.count} ratings</div>
      {rmp.wouldTakeAgain!=null&&rmp.wouldTakeAgain>=0&&<div style={{fontSize:9,color:'#555'}}>{Math.round(rmp.wouldTakeAgain)}% again</div>}
      {rmp.url&&<a href={rmp.url} target="_blank" rel="noreferrer" style={{fontSize:9,color:'#00853E',textDecoration:'none'}}>View ↗</a>}
    </div>
  );
}

// ─── TAMS VIOLATIONS PANEL ───────────────────────────────────────────────────
function TAMSPanel({ violations }) {
  if (!violations.length) {
    return (
      <div style={{padding:'8px 14px',background:'#0d1f12',borderBottom:'1px solid #1a3a22',flexShrink:0}}>
        <span style={{fontSize:11,color:'#4CAF50',fontWeight:600}}>✓ TAMS Mode — No violations</span>
      </div>
    );
  }
  const errors = violations.filter(v=>v.severity==='error');
  const warns  = violations.filter(v=>v.severity==='warn');
  return (
    <div style={{borderBottom:'1px solid #1a1a1a',flexShrink:0,maxHeight:120,overflowY:'auto'}}>
      {errors.map((v,i)=>(
        <div key={i} style={{padding:'5px 14px',background:'#2a1010',borderBottom:'1px solid #3a1515',display:'flex',gap:8,alignItems:'flex-start'}}>
          <span style={{fontSize:10,color:'#F08080',flexShrink:0,marginTop:1}}>✕</span>
          <div>
            <span style={{fontSize:10,fontWeight:700,color:'#F08080'}}>{v.rule}: </span>
            <span style={{fontSize:10,color:'#d0a0a0'}}>{v.message}</span>
          </div>
        </div>
      ))}
      {warns.map((v,i)=>(
        <div key={i} style={{padding:'5px 14px',background:'#1f1a0a',borderBottom:'1px solid #3a2a10',display:'flex',gap:8,alignItems:'flex-start'}}>
          <span style={{fontSize:10,color:'#E5A020',flexShrink:0,marginTop:1}}>⚠</span>
          <div>
            <span style={{fontSize:10,fontWeight:700,color:'#E5A020'}}>{v.rule}: </span>
            <span style={{fontSize:10,color:'#c0a060'}}>{v.message}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── PERMUTATION BROWSER ─────────────────────────────────────────────────────
function PermBrowser({ permIdx, total, onPrev, onNext, onClose }) {
  if (!total) return null;
  return (
    <div style={{display:'flex',alignItems:'center',gap:8,padding:'7px 14px',background:'#0d1825',borderBottom:'1px solid #1a2a3a',flexShrink:0}}>
      <span style={{fontSize:11,color:'#60A0E0',fontWeight:600}}>Schedule</span>
      <div style={{display:'flex',alignItems:'center',gap:4}}>
        <button onClick={onPrev} style={{background:'#1a2a3a',border:'1px solid #2a3a4a',borderRadius:5,color:'#60A0E0',width:26,height:26,cursor:'pointer',fontSize:13,display:'flex',alignItems:'center',justifyContent:'center'}}>‹</button>
        <span style={{fontSize:12,fontWeight:700,color:'#fff',minWidth:60,textAlign:'center'}}>{permIdx+1} / {total}</span>
        <button onClick={onNext} style={{background:'#1a2a3a',border:'1px solid #2a3a4a',borderRadius:5,color:'#60A0E0',width:26,height:26,cursor:'pointer',fontSize:13,display:'flex',alignItems:'center',justifyContent:'center'}}>›</button>
      </div>
      <span style={{fontSize:10,color:'#444'}}>← → arrow keys</span>
      <button onClick={onClose} style={{marginLeft:'auto',background:'transparent',border:'none',color:'#444',fontSize:12,cursor:'pointer'}}>✕ Exit</button>
    </div>
  );
}

// ─── TYPE FILTER ─────────────────────────────────────────────────────────────
function TypeFilter({ active, onChange }) {
  return (
    <div style={{display:'flex',gap:4,padding:'8px 12px',borderBottom:'1px solid #1a1a1a',flexShrink:0}}>
      {[['all','All'],['inperson','In-Person'],['flipped','Flipped/Hybrid'],['online','Online']].map(([id,label])=>(
        <button key={id} onClick={()=>onChange(id)} style={{padding:'3px 8px',borderRadius:20,fontSize:10,fontWeight:600,cursor:'pointer',fontFamily:'inherit',transition:'all .15s',background:active===id?'#00853E':'transparent',color:active===id?'#fff':'#555',border:`1px solid ${active===id?'#00853E':'#2a2a2a'}`}}>{label}</button>
      ))}
    </div>
  );
}

// ─── CREDIT COUNTER ──────────────────────────────────────────────────────────
function CreditCounter({ total, tamsMode }) {
  const overMax   = total > 19;
  const underMin  = tamsMode && total > 0 && total < 12;
  const color = overMax ? '#F08080' : total > 0 ? '#fff' : '#2a2a2a';
  return (
    <div style={{display:'flex',alignItems:'center',gap:10,padding:'6px 14px',background:'#0d0d0d',borderBottom:'1px solid #1a1a1a',flexShrink:0}}>
      <span style={{fontSize:10,fontWeight:700,textTransform:'uppercase',letterSpacing:'.07em',color:'#3a3a3a'}}>Credit Hours</span>
      <span style={{fontSize:24,fontWeight:700,fontFamily:'DM Mono,monospace',lineHeight:1,color}}>{total}</span>
      {overMax  && <span style={{fontSize:11,color:'#F08080'}}>⚠ over UNT max (19)</span>}
      {underMin && <span style={{fontSize:11,color:'#E5A020'}}>⚠ below TAMS min (12)</span>}
    </div>
  );
}

// ─── SECTION ROW ─────────────────────────────────────────────────────────────
function SectionRow({ sec, isSel, isElim, color, rmp, rmpLoading, tamsMode, onAdd, onRemove, onElim, onRestore }) {
  const timeLines = (sec.meetings||[]).filter(m=>m.days?.length>0).map(m=>{
    const days = m.days.join(', ');
    const time = `${fmtTime(m.startH,m.startM)}–${fmtTime(m.endH,m.endM)}`;
    const comp = m.component&&m.component!=='Lecture'?` (${m.component})`:'';
    return `${days}  ${time}${comp}`;
  });
  const isAsync = timeLines.length===0;

  const typeInfo = {
    inperson:{label:'In-Person',  color:'#4CAF50',bg:'#0d1f12'},
    online:  {label:'Online',     color:'#60A0E0',bg:'#0d1825'},
    hybrid:  {label:'Hybrid',     color:'#40C0A0',bg:'#0d1f1f'},
    flipped: {label:'Flipped',    color:'#C080F0',bg:'#1a0d25'},
  }[sec.type] || {label:'In-Person',color:'#4CAF50',bg:'#0d1f12'};

  const seatsText = sec.seats!=null?(sec.seats===0?'Full':sec.seats<=5?`${sec.seats} seats`:null):null;
  const isOnlineProhibited = tamsMode && sec.type==='online' && !isAsync===false;

  return (
    <div style={{padding:'10px 12px',borderTop:'1px solid #141414',display:'flex',gap:8,alignItems:'flex-start',opacity:isElim?0.28:1,background:isSel?'#0a1a10':'transparent',borderLeft:`2px solid ${isSel?color:'transparent'}`}}>
      <div style={{flex:1,minWidth:0}}>
        {/* TAMS only badge */}
        {sec.tamsOnly && tamsMode && <div style={{fontSize:9,fontWeight:700,color:'#C080F0',marginBottom:2}}>★ TAMS ONLY SECTION</div>}
        {sec.tamsDesignated && tamsMode && <div style={{fontSize:9,fontWeight:700,color:'#00853E',marginBottom:2}}>★ TAMS DESIGNATED</div>}
        {/* Sec info */}
        <div style={{fontSize:10,fontFamily:'DM Mono,monospace',color:'#3a3a3a',marginBottom:3}}>
          Sec {sec.num} · CRN {sec.crn} {sec.meetings?.[0]?.room?`· ${sec.meetings[0].room}`:''}
        </div>
        <div style={{fontSize:13,fontWeight:600,color:'#e0e0e0',marginBottom:4,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{sec.instructor}</div>
        <div style={{marginBottom:5}}>
          {isAsync
            ? <div style={{fontSize:11,color:sec.type==='flipped'?'#C080F0':'#60A0E0',fontWeight:600}}>
                {sec.type==='flipped'?'Online Lecture + In-Person Recitation':'Async Online'}
              </div>
            : timeLines.map((line,i)=>(
                <div key={i} style={{fontSize:11,color:i===0?'#00853E':'#2a9060',fontWeight:600,lineHeight:1.6}}>{line}</div>
              ))
          }
          {sec.notes && <div style={{fontSize:10,color:'#555',marginTop:3,lineHeight:1.4}}>{sec.notes}</div>}
        </div>
        <div style={{display:'flex',gap:5,flexWrap:'wrap',alignItems:'center'}}>
          {isSel
            ?<button onClick={onRemove} style={bsty('#666','#1e1e1e')}>Remove</button>
            :<button onClick={onAdd}    style={bsty('#4CAF50','#0d1f12')}>+ Add</button>
          }
          {isElim
            ?<button onClick={onRestore} style={bsty('#E5A020','#1a1500')}>↩ Restore</button>
            :<button onClick={onElim}    style={bsty('#3a3a3a','#161616')}>✕ Elim</button>
          }
          <span style={{padding:'2px 7px',borderRadius:4,fontSize:10,fontWeight:600,background:typeInfo.bg,color:typeInfo.color}}>{typeInfo.label}</span>
          {seatsText&&<span style={{padding:'2px 7px',borderRadius:4,fontSize:10,fontWeight:600,background:'#2a1010',color:'#F08080'}}>{seatsText}</span>}
          {tamsMode && sec.type==='online' && <span style={{padding:'2px 7px',borderRadius:4,fontSize:10,fontWeight:600,background:'#2a1010',color:'#F08080'}}>⚠ TAMS: Prohibited</span>}
        </div>
      </div>
      <div style={{flexShrink:0,minWidth:56}}><RmpBadge rmp={rmp} loading={rmpLoading}/></div>
    </div>
  );
}
function bsty(c,bg){return{padding:'2px 8px',borderRadius:4,fontSize:11,fontWeight:600,background:bg,color:c,border:`1px solid ${c}30`,cursor:'pointer',fontFamily:'inherit'};}

// ─── COURSE GROUP ─────────────────────────────────────────────────────────────
function CourseGroup({ group, gi, color, eliminated, selected, typeFilter, tamsMode, onRemoveGroup, onSelect, onDeselect, onElim, onRestore, onRmpLoaded }) {
  const [open, setOpen] = useState(true);
  const [rmpMap, setRmpMap] = useState({});

  const allSections = group.courses.flatMap(c=>(c.sections||[]).map(s=>({...s,courseKey:c.key})));

  // In non-TAMS mode: hide sections marked tamsOnly (exclusively for TAMS students)
  // In TAMS mode: show everything, but highlight tamsDesignated
  const sectionsForMode = tamsMode
    ? allSections
    : allSections.filter(s => !s.tamsOnly);

  const visible = typeFilter==='all' ? sectionsForMode : sectionsForMode.filter(s=>s.type===typeFilter);

  useEffect(() => {
    const names = [...new Set(allSections.map(s=>s.instructor).filter(n=>n&&!['Staff','None','TAMS Staff'].includes(n)))];
    names.forEach(async name => {
      if (name in rmpMap) return;
      setRmpMap(p=>({...p,[name]:{loading:true,data:null}}));
      const rmp = await fetchRMP(name);
      setRmpMap(p=>({...p,[name]:{loading:false,data:rmp}}));
      if (rmp && onRmpLoaded) onRmpLoaded(name, rmp);
    });
  }, [group.groupId]);

  const isAlt = group.courses.length>1;
  const label = isAlt?group.courses.map(c=>c.key).join(' / '):group.courses[0]?.key;
  const sub   = isAlt?`Alternates · ${group.courses.length} options`:group.courses[0]?.name;
  const cr    = group.courses[0]?.credits;
  const src   = group.courses[0]?.source;
  const notes = group.courses[0]?.notes;
  const isVerified = group.courses[0]?.verified !== false; // true if verified field is true or absent

  return (
    <div style={{marginBottom:10,border:`1px solid ${isVerified?'#1a1a1a':'#2a1f0a'}`,borderRadius:10,overflow:'hidden'}}>
      <div onClick={()=>setOpen(o=>!o)} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'9px 12px',background:'#181818',cursor:'pointer'}}>
        <div style={{display:'flex',alignItems:'center',gap:8,minWidth:0}}>
          <div style={{width:3,height:26,borderRadius:2,background:color,flexShrink:0}}/>
          {isAlt&&<span style={{background:'#1f2d24',border:'1px solid #00853E',color:'#00853E',padding:'1px 6px',borderRadius:10,fontSize:9,fontWeight:700,flexShrink:0}}>ALT</span>}
          <div style={{minWidth:0}}>
            <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
              <span style={{fontSize:13,fontWeight:700,color:'#fff',fontFamily:'DM Mono,monospace'}}>{label}</span>
              {isVerified
                ? <span style={{fontSize:9,fontWeight:700,padding:'1px 5px',borderRadius:4,background:'#0d1f12',color:'#4CAF50',border:'1px solid #4CAF5025',flexShrink:0}}>✓ Verified</span>
                : <span style={{fontSize:9,fontWeight:700,padding:'1px 5px',borderRadius:4,background:'#1f1500',color:'#E5A020',border:'1px solid #E5A02040',flexShrink:0}}>⚠ Verify in myUNT</span>
              }
            </div>
            <div style={{fontSize:11,color:'#444',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{sub}{cr?` · ${cr} cr`:''}</div>
          </div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:8,flexShrink:0}}>
          <button onClick={e=>{e.stopPropagation();onRemoveGroup(group.groupId);}} style={{background:'transparent',border:'none',color:'#3a3a3a',fontSize:18,lineHeight:1,cursor:'pointer',padding:'0 2px'}}>×</button>
          <span style={{color:'#333',fontSize:11,display:'inline-block',transform:open?'rotate(180deg)':'none',transition:'transform .2s'}}>▾</span>
        </div>
      </div>
      {notes&&open&&<div style={{padding:'6px 12px',background:'#0d1520',borderBottom:'1px solid #1a2a3a',fontSize:11,color:'#5090c0',lineHeight:1.5}}>{notes}</div>}
      {open&&(visible.length===0
        ?<div style={{padding:12,color:'#444',fontSize:12,textAlign:'center'}}>{typeFilter!=='all'?`No ${typeFilter} sections`:'No sections'}</div>
        :visible.map(sec=>{
          const rm=rmpMap[sec.instructor];
          return <SectionRow key={sec.id} sec={sec}
            isSel={selected[group.groupId]===sec.id} isElim={!!eliminated[sec.id]}
            color={color} rmp={rm?.data} rmpLoading={!!rm?.loading} tamsMode={tamsMode}
            onAdd={()=>onSelect(group.groupId,sec.id)}
            onRemove={()=>onDeselect(group.groupId)}
            onElim={()=>onElim(sec.id)}
            onRestore={()=>onRestore(sec.id)}
          />;
        })
      )}
    </div>
  );
}

// ─── CALENDAR ─────────────────────────────────────────────────────────────────
function Calendar({ groups, selected, colorMap, tamsMode }) {
  const blocks = [];
  for (const [gid,sid] of Object.entries(selected)) {
    const g=groups.find(x=>x.groupId===gid); if(!g) continue;
    let sec=null,ck=null;
    for(const c of g.courses){sec=c.sections?.find(s=>s.id===sid);if(sec){ck=c.key;break;}}
    if(!sec) continue;
    const color=colorMap[gid]||'#1B6B3A';
    for(const m of sec.meetings||[]){
      if(!m.days?.length) continue;
      for(const day of m.days){
        const ci=DAY_LABELS.indexOf(day);
        if(ci<0) continue;
        const isRec=m.component&&m.component!=='Lecture'&&m.component!=='Online';
        blocks.push({ci,startH:m.startH,startM:m.startM,endH:m.endH,endM:m.endM,courseKey:ck,instructor:sec.instructor,room:m.room,component:m.component,color,isRec});
      }
    }
  }

  return (
    <div style={{flex:1,overflow:'auto',display:'flex',padding:'0 20px 20px'}}>
      <div style={{width:42,flexShrink:0,paddingTop:HDR_H}}>
        {HOURS.map(h=><div key={h} style={{height:CAL_H,fontSize:10,fontFamily:'DM Mono,monospace',color:'#333',textAlign:'right',paddingRight:8,paddingTop:3,borderTop:'1px solid #1a1a1a'}}>{fmtHour(h)}</div>)}
      </div>
      {DAY_LABELS.map((day,di)=>{
        const col=blocks.filter(b=>b.ci===di);
        return (
          <div key={day} style={{flex:1,borderLeft:'1px solid #1a1a1a',position:'relative',minWidth:0}}>
            <div style={{height:HDR_H,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,textTransform:'uppercase',letterSpacing:'.05em',color:'#3a3a3a',borderBottom:'1px solid #1a1a1a'}}>{day.slice(0,3)}</div>
            {HOURS.map(h=><div key={h} style={{height:CAL_H,borderTop:'1px solid #111'}}/>)}
            {/* TAMS Seminar block — only in TAMS mode */}
            {di===0&&tamsMode&&<div style={{position:'absolute',top:HDR_H+(17-7)*CAL_H+1,height:CAL_H-2,left:2,right:2,background:'#1a0d25',borderRadius:5,border:'1px dashed #5a2a8a',padding:'3px 5px',zIndex:1,pointerEvents:'none'}}>
              <div style={{fontSize:9,fontWeight:700,color:'#8040c0'}}>TAMS Seminar</div>
              <div style={{fontSize:8,color:'#5a3a7a'}}>5:00–6:00 PM</div>
            </div>}
            {col.map((b,i)=>{
              const top=HDR_H+(b.startH-7)*CAL_H+(b.startM/60)*CAL_H;
              const h=Math.max((HDR_H+(b.endH-7)*CAL_H+(b.endM/60)*CAL_H)-top,20);
              return <div key={i} title={`${b.courseKey}${b.isRec?' ('+b.component+')':''}\n${b.instructor}\n${b.room}\n${fmtTime(b.startH,b.startM)}–${fmtTime(b.endH,b.endM)}`}
                style={{position:'absolute',top:top+1,height:h-2,left:2,right:2,background:b.color,opacity:b.isRec?.75:1,borderRadius:5,padding:'3px 5px',overflow:'hidden',cursor:'pointer',zIndex:2,border:b.isRec?'1.5px dashed rgba(255,255,255,.4)':'none'}}>
                <div style={{fontSize:10,fontWeight:700,color:'#fff',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{b.courseKey}{b.isRec?` ·Rec`:''}</div>
                {h>34&&<div style={{fontSize:9,color:'rgba(255,255,255,.7)',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{b.instructor.split(' ').pop()}</div>}
                {h>50&&<div style={{fontSize:9,color:'rgba(255,255,255,.6)'}}>{b.room}</div>}
              </div>;
            })}
          </div>
        );
      })}
    </div>
  );
}

// ─── AUTO MODAL ──────────────────────────────────────────────────────────────
function AutoModal({ onClose, onGenerate }) {
  const [prefs, setPrefs] = useState({noEarly:false,noLate:false,preferRMP:true,freeDays:false,minDays:false});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const OPTIONS=[
    {k:'noEarly',  label:'No early mornings',   sub:'Skip before 9:00 AM'},
    {k:'noLate',   label:'No late evenings',     sub:'Skip after 6:00 PM'},
    {k:'preferRMP',label:'Prefer higher RMP',    sub:'Prioritize rated professors'},
    {k:'freeDays', label:'Maximize free days',   sub:'Mon/Wed/Fri or Tue/Thu only'},
    {k:'minDays',  label:'Minimize campus days', sub:'Fewer distinct campus days'},
  ];
  const run = async () => {
    setLoading(true);
    await new Promise(r=>setTimeout(r,50));
    const count = onGenerate(prefs);
    setResult({ ok: count>0, count });
    setLoading(false);
    if (count>0) setTimeout(onClose,1400);
  };
  return (
    <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,.75)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center'}}>
      <div style={{background:'#111',border:'1px solid #2a2a2a',borderRadius:12,padding:24,width:460,maxWidth:'90vw'}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:4}}>
          <span style={{fontSize:16,fontWeight:700}}>⚡ Auto-Generate</span>
          <button onClick={onClose} style={{background:'none',border:'none',color:'#555',fontSize:20,cursor:'pointer'}}>×</button>
        </div>
        <div style={{fontSize:12,color:'#555',marginBottom:18}}>Generates all valid schedules — browse them with arrow keys</div>
        {OPTIONS.map(({k,label,sub})=>(
          <div key={k} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 0',borderBottom:'1px solid #1a1a1a'}}>
            <div><div style={{fontSize:13,color:'#ddd'}}>{label}</div><div style={{fontSize:11,color:'#555'}}>{sub}</div></div>
            <div onClick={()=>setPrefs(p=>({...p,[k]:!p[k]}))} style={{width:36,height:20,background:prefs[k]?'#00853E':'#2a2a2a',borderRadius:10,position:'relative',cursor:'pointer',transition:'background .2s',flexShrink:0}}>
              <div style={{position:'absolute',top:3,left:prefs[k]?19:3,width:14,height:14,background:'#fff',borderRadius:'50%',transition:'left .2s'}}/>
            </div>
          </div>
        ))}
        {result&&<div style={{marginTop:12,padding:'8px 12px',borderRadius:8,fontSize:12,fontWeight:500,background:result.ok?'#0d2016':'#2a1010',border:`1px solid ${result.ok?'#00853E':'#C0392B'}`,color:result.ok?'#4CAF50':'#F08080'}}>
          {result.ok?`✓ Found ${result.count} valid schedules — use ← → to browse them!`:'No valid schedules found. Try relaxing constraints.'}
        </div>}
        <div style={{display:'flex',gap:8,marginTop:16,justifyContent:'flex-end'}}>
          <button onClick={onClose} style={{padding:'8px 18px',borderRadius:8,background:'transparent',border:'1px solid #2a2a2a',color:'#777',cursor:'pointer',fontFamily:'inherit',fontSize:13}}>Cancel</button>
          <button onClick={run} disabled={loading} style={{padding:'8px 18px',borderRadius:8,background:'#00853E',border:'none',color:'#fff',fontWeight:700,cursor:loading?'wait':'pointer',fontFamily:'inherit',fontSize:13,display:'flex',alignItems:'center',gap:6}}>
            {loading?<Spinner/>:null} Generate ⚡
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── ICS EXPORT ──────────────────────────────────────────────────────────────
function doExportICS(groups, selected) {
  const byday={Monday:'MO',Tuesday:'TU',Wednesday:'WE',Thursday:'TH',Friday:'FR'};
  const pad=n=>String(n).padStart(2,'0');
  let ics='BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//UNT Schedule Builder//EN\r\n';
  for(const[gid,sid]of Object.entries(selected)){
    const g=groups.find(x=>x.groupId===gid);if(!g)continue;
    let sec=null,ck=null;
    for(const c of g.courses){sec=c.sections?.find(s=>s.id===sid);if(sec){ck=c.key;break;}}
    if(!sec)continue;
    for(const m of sec.meetings||[]){
      if(!m.days?.length)continue;
      const bydayStr=m.days.map(d=>byday[d]).filter(Boolean).join(',');
      ics+=`BEGIN:VEVENT\r\nSUMMARY:${ck}${m.component&&m.component!=='Lecture'?' ('+m.component+')':''}\r\n`;
      ics+=`DTSTART;TZID=America/Chicago:20260817T${pad(m.startH)}${pad(m.startM)}00\r\n`;
      ics+=`DTEND;TZID=America/Chicago:20260817T${pad(m.endH)}${pad(m.endM)}00\r\n`;
      ics+=`RRULE:FREQ=WEEKLY;BYDAY=${bydayStr};UNTIL=20261211T235959Z\r\n`;
      ics+=`LOCATION:${m.room}\r\nDESCRIPTION:${ck} – ${sec.instructor} | CRN ${sec.crn}\r\nEND:VEVENT\r\n`;
    }
  }
  ics+='END:VCALENDAR';
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));
  a.download='UNT_Fall2026.ics';a.click();
}

// ─── SEARCH BAR ──────────────────────────────────────────────────────────────
function SearchBar({ onAdd, showToast }) {
  const [val,setVal]=useState('');
  const [loading,setLoading]=useState(false);
  const [sugg,setSugg]=useState([]);
  const onChange=e=>{const v=e.target.value;setVal(v);const last=v.split(',').pop().trim();setSugg(last.length>=3?searchCourses(last):[]);};
  const submit=async(override)=>{
    const input=(override??val).trim();if(!input)return;setSugg([]);
    const parts=input.split(/[,\/]+/).map(s=>s.trim()).filter(Boolean);
    const parsed=parts.map(parseCourseCode).filter(Boolean);
    if(!parsed.length){showToast('Try "MATH 2700" or "HIST 2610, HIST 2620"','error');return;}
    setLoading(true);
    try{
      const objs=await Promise.all(parsed.map(async p=>{
        const{sections,source}=await fetchSectionsForCourse(p.subject,p.course);
        if(!sections.length)return null;
        const courseData = (await import('./courseData.js')).REAL_COURSES[p.key];
        return{key:p.key,subject:p.subject,course:p.course,name:sections[0]?.title||p.key,credits:sections[0]?.credits||3,sections,source,notes:courseData?.notes,verified:courseData?.verified!==false};
      }));
      const valid=objs.filter(Boolean);
      if(!valid.length)showToast(`No data for "${input}"`,'error');
      else{onAdd(valid);setVal('');}
    }finally{setLoading(false);}
  };
  return(
    <div style={{position:'relative'}}>
      <div style={{display:'flex',gap:6}}>
        <input value={val} onChange={onChange}
          onKeyDown={e=>{if(e.key==='Enter'){setSugg([]);submit();}if(e.key==='Escape')setSugg([]);}}
          placeholder="MATH 2700   or   HIST 2610, HIST 2620 for alternates…"
          style={{flex:1,background:'#181818',border:'1px solid #2a2a2a',borderRadius:8,padding:'8px 12px',color:'#fff',fontSize:13,outline:'none'}}
          onFocus={e=>e.target.style.borderColor='#00853E'}
          onBlur={e=>{e.target.style.borderColor='#2a2a2a';setTimeout(()=>setSugg([]),160);}}
        />
        <button onClick={()=>submit()} disabled={loading} style={{background:'#00853E',border:'none',borderRadius:8,padding:'8px 16px',color:'#fff',fontFamily:'inherit',fontWeight:700,fontSize:13,cursor:loading?'wait':'pointer',display:'flex',alignItems:'center',gap:6,flexShrink:0}}>
          {loading?<Spinner/>:'Search'}
        </button>
      </div>
      {sugg.length>0&&<div style={{position:'absolute',top:'100%',left:0,right:52,marginTop:4,background:'#1a1a1a',border:'1px solid #2a2a2a',borderRadius:8,overflow:'hidden',zIndex:100}}>
        {sugg.map(s=>(
          <div key={s.key} onMouseDown={()=>{const p=val.split(',');p[p.length-1]=' '+s.key;setVal(p.join(',').trimStart());setSugg([]);}}
            style={{padding:'8px 12px',cursor:'pointer',fontSize:13,display:'flex',alignItems:'center',gap:10}}
            onMouseEnter={e=>e.currentTarget.style.background='#242424'}
            onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
            <span style={{fontFamily:'DM Mono,monospace',color:'#00853E',fontSize:12,fontWeight:700,flexShrink:0}}>{s.key}</span>
            <span style={{color:'#555',fontSize:12,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1}}>{s.name}</span>
            {!s.verified&&<span style={{fontSize:9,color:'#E5A020',flexShrink:0}}>⚠</span>}
            <span style={{color:'#333',fontSize:11,flexShrink:0}}>{s.credits}cr</span>
          </div>
        ))}
      </div>}
    </div>
  );
}

// ─── COOKIE MODAL ─────────────────────────────────────────────────────────────
function CookieModal({ onClose, onSaved }) {
  const [val, setVal]         = useState('');
  const [saving, setSaving]   = useState(false);
  const [status, setStatus]   = useState(null); // null | 'ok' | 'error'
  const [os, setOs]           = useState('windows'); // 'windows' | 'mac'
  const [step, setStep]       = useState(1); // which step is highlighted

  const save = async () => {
    if (!val.trim()) return;
    setSaving(true);
    try {
      const r = await fetch('/api/cookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookie: val.trim() }),
      });
      const d = await r.json();
      if (d.ok) { setStatus('ok'); setTimeout(() => { onSaved(); onClose(); }, 1200); }
      else setStatus('error');
    } catch { setStatus('error'); }
    setSaving(false);
  };

  const STEPS = [
    {
      n: 1,
      title: 'Open Chrome and go to my.unt.edu',
      detail: 'Must be Chrome or Edge — Safari and Firefox store cookies differently.',
      visual: (
        <div style={{background:'#0d1520',borderRadius:6,padding:'8px 12px',fontFamily:'DM Mono,monospace',fontSize:11,color:'#60A0E0',marginTop:6}}>
          🌐 my.unt.edu
        </div>
      ),
    },
    {
      n: 2,
      title: 'Log in with your EUID and password',
      detail: 'Complete any DUO/2FA prompts until you reach the MyUNT home page.',
    },
    {
      n: 3,
      title: 'Search for any class (e.g. MATH 1710)',
      detail: 'Click the "Enrollment" tile → "Class Search and Enroll" → search for any course. You just need a page to load that talks to the server.',
    },
    {
      n: 4,
      title: 'Open DevTools',
      detail: os === 'windows'
        ? 'Press F12  —or—  press Ctrl + Shift + I  —or—  right-click anywhere on the page and choose "Inspect".'
        : 'Press Cmd + Option + I  —or—  right-click anywhere on the page and choose "Inspect".',
      visual: (
        <div style={{background:'#1a1a1a',borderRadius:6,padding:'8px 12px',marginTop:6,border:'1px solid #2a2a2a'}}>
          <div style={{fontSize:11,color:'#777',marginBottom:4}}>A panel opens on the right or bottom of your screen. It looks like:</div>
          <div style={{display:'flex',gap:12,fontSize:11,fontFamily:'DM Mono,monospace'}}>
            {['Elements','Console','Sources','Network','Application'].map((t,i) => (
              <span key={t} style={{color: i===3?'#fff':'#555', borderBottom: i===3?'2px solid #00853E':'none', paddingBottom:2}}>{t}</span>
            ))}
          </div>
          <div style={{fontSize:11,color:'#00853E',marginTop:6,fontWeight:700}}>→ Click the "Network" tab</div>
        </div>
      ),
    },
    {
      n: 5,
      title: 'Reload the page with DevTools open',
      detail: os === 'windows'
        ? 'Press F5 or Ctrl + R to reload. You\'ll see requests start filling the Network panel list.'
        : 'Press Cmd + R to reload. You\'ll see requests start filling the Network panel list.',
      visual: (
        <div style={{background:'#1a1a1a',borderRadius:6,padding:'8px 12px',marginTop:6,border:'1px solid #2a2a2a'}}>
          <div style={{fontSize:11,color:'#777',marginBottom:6}}>The Network tab will fill up with a list of requests. Look for ones that start with <span style={{color:'#60A0E0',fontFamily:'DM Mono,monospace'}}>ps</span> or contain <span style={{color:'#60A0E0',fontFamily:'DM Mono,monospace'}}>my.unt.edu</span></div>
          <div style={{display:'flex',flexDirection:'column',gap:4}}>
            {['SSR_MD_SP_FL.GBL?...', 'IScript_ClassSearch?...', 'PT_PAGECONT.GBL?...'].map(name => (
              <div key={name} style={{display:'flex',alignItems:'center',gap:8,padding:'4px 8px',background:'#111',borderRadius:4}}>
                <span style={{width:8,height:8,borderRadius:'50%',background:'#4CAF50',flexShrink:0}}/>
                <span style={{fontSize:11,fontFamily:'DM Mono,monospace',color:'#888'}}>{name}</span>
              </div>
            ))}
          </div>
          <div style={{fontSize:11,color:'#E5A020',marginTop:6}}>→ Click on any one of these rows</div>
        </div>
      ),
    },
    {
      n: 6,
      title: 'Find the "Request Headers" section',
      detail: 'After clicking a request, a panel opens on the right. Scroll down until you see a section called "Request Headers".',
      visual: (
        <div style={{background:'#1a1a1a',borderRadius:6,padding:'8px 12px',marginTop:6,border:'1px solid #2a2a2a'}}>
          <div style={{fontSize:11,color:'#777',marginBottom:6}}>The right panel shows tabs — click <span style={{color:'#fff',fontWeight:700}}>"Headers"</span> if it isn't already selected</div>
          <div style={{display:'flex',gap:10,fontSize:11,marginBottom:8}}>
            {['Headers','Payload','Preview','Response'].map((t,i) => (
              <span key={t} style={{color:i===0?'#fff':'#555',borderBottom:i===0?'2px solid #60A0E0':'none',paddingBottom:2}}>{t}</span>
            ))}
          </div>
          <div style={{borderLeft:'2px solid #333',paddingLeft:8}}>
            <div style={{fontSize:11,color:'#555',marginBottom:4}}>▼ Request Headers</div>
            <div style={{fontSize:11,fontFamily:'DM Mono,monospace',lineHeight:2}}>
              <span style={{color:'#888'}}>:method: </span><span style={{color:'#aaa'}}>POST</span><br/>
              <span style={{color:'#888'}}>accept: </span><span style={{color:'#aaa'}}>text/html</span><br/>
              <span style={{color:'#E5A020',fontWeight:700}}>cookie: </span><span style={{color:'#E5A020'}}>PS_TOKEN=abc123... </span><span style={{color:'#555'}}>← THIS ONE</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      n: 7,
      title: 'Copy the entire cookie value',
      detail: 'The cookie line starts with "cookie:" and the value is very long (hundreds of characters). You need ALL of it.',
      visual: (
        <div style={{background:'#1a1a1a',borderRadius:6,padding:'8px 12px',marginTop:6,border:'1px solid #2a2a2a'}}>
          <div style={{fontSize:11,color:'#777',marginBottom:6}}>Two ways to copy it:</div>
          <div style={{display:'flex',flexDirection:'column',gap:6}}>
            <div style={{padding:'6px 10px',background:'#0d2016',borderRadius:4,border:'1px solid #00853E30'}}>
              <div style={{fontSize:11,fontWeight:700,color:'#4CAF50',marginBottom:2}}>Option A — Right-click method (easiest)</div>
              <div style={{fontSize:11,color:'#aaa',lineHeight:1.6}}>Right-click directly on the <span style={{fontFamily:'DM Mono,monospace',color:'#E5A020'}}>cookie:</span> row → choose <span style={{color:'#fff',fontWeight:700}}>"Copy value"</span></div>
            </div>
            <div style={{padding:'6px 10px',background:'#0d1825',borderRadius:4,border:'1px solid #60A0E030'}}>
              <div style={{fontSize:11,fontWeight:700,color:'#60A0E0',marginBottom:2}}>Option B — Manual select</div>
              <div style={{fontSize:11,color:'#aaa',lineHeight:1.6}}>
                Click at the very beginning of the value after <span style={{fontFamily:'DM Mono,monospace',color:'#E5A020'}}>cookie: </span>
                → press {os==='windows'?<span style={{fontFamily:'DM Mono,monospace',color:'#fff'}}>Ctrl+A</span>:<span style={{fontFamily:'DM Mono,monospace',color:'#fff'}}>Cmd+A</span>} to select all → {os==='windows'?<span style={{fontFamily:'DM Mono,monospace',color:'#fff'}}>Ctrl+C</span>:<span style={{fontFamily:'DM Mono,monospace',color:'#fff'}}>Cmd+C</span>} to copy
              </div>
            </div>
          </div>
          <div style={{fontSize:11,color:'#555',marginTop:6}}>The copied text will start with something like <span style={{fontFamily:'DM Mono,monospace',color:'#aaa'}}>PS_TOKEN=...</span> or <span style={{fontFamily:'DM Mono,monospace',color:'#aaa'}}>CDSSO_COOKIE=...</span></div>
        </div>
      ),
    },
    {
      n: 8,
      title: 'Paste it in the box below and click Save',
      detail: 'The value will be very long — that\'s completely normal. It\'s just an authentication token.',
    },
  ];

  return (
    <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,.85)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div style={{background:'#111',border:'1px solid #2a2a2a',borderRadius:12,width:580,maxWidth:'100%',maxHeight:'90vh',display:'flex',flexDirection:'column',overflow:'hidden'}}>

        {/* Header */}
        <div style={{padding:'16px 20px',borderBottom:'1px solid #1a1a1a',display:'flex',alignItems:'center',justifyContent:'space-between',flexShrink:0}}>
          <div>
            <div style={{fontSize:16,fontWeight:700}}>🔑 Connect to Live UNT Data</div>
            <div style={{fontSize:11,color:'#555',marginTop:2}}>Fetches real section data, instructors, and seat counts from myUNT</div>
          </div>
          <button onClick={onClose} style={{background:'none',border:'none',color:'#555',fontSize:22,cursor:'pointer',lineHeight:1,padding:'0 4px'}}>×</button>
        </div>

        {/* OS toggle */}
        <div style={{padding:'10px 20px',borderBottom:'1px solid #1a1a1a',display:'flex',alignItems:'center',gap:8,flexShrink:0}}>
          <span style={{fontSize:11,color:'#555'}}>My computer:</span>
          {['windows','mac'].map(o => (
            <button key={o} onClick={()=>setOs(o)} style={{
              padding:'3px 12px',borderRadius:20,fontSize:11,fontWeight:600,cursor:'pointer',fontFamily:'inherit',
              background:os===o?'#00853E':'transparent',
              color:os===o?'#fff':'#555',
              border:`1px solid ${os===o?'#00853E':'#2a2a2a'}`,
            }}>
              {o==='windows'?'💻 Windows':'🍎 Mac'}
            </button>
          ))}
        </div>

        {/* Steps list + detail — scrollable */}
        <div style={{overflowY:'auto',padding:'12px 20px',flex:1}}>

          {STEPS.map(s => (
            <div key={s.n}
              onClick={()=>setStep(s.n)}
              style={{
                marginBottom:8,
                border:`1px solid ${step===s.n?'#00853E':'#1a1a1a'}`,
                borderRadius:8,
                overflow:'hidden',
                cursor:'pointer',
                transition:'border-color .15s',
              }}>
              {/* Step header row */}
              <div style={{
                display:'flex',alignItems:'center',gap:10,
                padding:'10px 12px',
                background: step===s.n?'#0d2016':'#181818',
              }}>
                <div style={{
                  width:24,height:24,borderRadius:'50%',flexShrink:0,
                  background:step===s.n?'#00853E':'#2a2a2a',
                  color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',
                  fontSize:11,fontWeight:700,
                }}>
                  {s.n}
                </div>
                <span style={{fontSize:13,fontWeight:600,color:step===s.n?'#fff':'#aaa'}}>{s.title}</span>
                <span style={{marginLeft:'auto',color:'#444',fontSize:12}}>{step===s.n?'▲':'▼'}</span>
              </div>

              {/* Expanded detail */}
              {step===s.n && (
                <div style={{padding:'10px 14px',background:'#0d0d0d',borderTop:'1px solid #1a1a1a'}}>
                  <div style={{fontSize:12,color:'#999',lineHeight:1.7,marginBottom:s.visual?0:0}}>{s.detail}</div>
                  {s.visual}
                </div>
              )}
            </div>
          ))}

          {/* Paste area */}
          <div style={{marginTop:8}}>
            <div style={{fontSize:12,color:'#aaa',marginBottom:6,fontWeight:600}}>
              Paste your cookie here:
            </div>
            <textarea
              value={val}
              onChange={e => { setVal(e.target.value); if(status) setStatus(null); setStep(8); }}
              placeholder="PS_TOKEN=eyJ0eXAiOiJKV1Qi... (will be very long, 500+ characters)"
              style={{
                width:'100%', height:80, background:'#1a1a1a',
                border:`1px solid ${val.length>50?'#00853E':'#2a2a2a'}`,
                borderRadius:8, padding:'8px 12px', color:'#fff', fontSize:11,
                fontFamily:'DM Mono,monospace', resize:'none', outline:'none',
                boxSizing:'border-box', transition:'border-color .2s',
              }}
            />
            {val.length > 0 && val.length < 50 && (
              <div style={{fontSize:11,color:'#E5A020',marginTop:4}}>⚠ That looks too short — the cookie should be 500+ characters. Make sure you copied the entire value.</div>
            )}
            {val.length >= 50 && (
              <div style={{fontSize:11,color:'#4CAF50',marginTop:4}}>✓ Looks good — {val.length} characters</div>
            )}
          </div>

          {status==='ok'    && <div style={{fontSize:13,color:'#4CAF50',marginTop:10,fontWeight:600}}>✓ Cookie saved! Live data is now enabled.</div>}
          {status==='error' && (
            <div style={{fontSize:12,color:'#F08080',marginTop:10,lineHeight:1.6}}>
              Could not save cookie. Make sure the backend is running:<br/>
              <span style={{fontFamily:'DM Mono,monospace',fontSize:11,color:'#aaa'}}>cd unt-scheduler/backend &amp;&amp; node server.js</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{padding:'12px 20px',borderTop:'1px solid #1a1a1a',display:'flex',gap:8,justifyContent:'flex-end',flexShrink:0,background:'#0d0d0d'}}>
          <button onClick={onClose} style={{padding:'8px 18px',borderRadius:8,background:'transparent',border:'1px solid #2a2a2a',color:'#666',cursor:'pointer',fontFamily:'inherit',fontSize:13}}>
            Skip for now
          </button>
          <button
            onClick={save}
            disabled={saving || val.length < 50}
            style={{
              padding:'8px 22px',borderRadius:8,background:'#00853E',border:'none',
              color:'#fff',fontWeight:700,cursor:saving||val.length<50?'not-allowed':'pointer',
              fontFamily:'inherit',fontSize:13,
              opacity:saving||val.length<50?0.5:1,
              transition:'opacity .15s',
            }}>
            {saving ? 'Saving…' : 'Save & Enable Live Data'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const sched = useScheduler();
  const [toast, setToast]         = useState({msg:'',type:'success'});
  const [showAuto, setShowAuto]   = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [tamsMode, setTamsMode]   = useState(false);
  const [rmpScores, setRmpScores] = useState({});
  const [showCookie, setShowCookie] = useState(false);
  const [isLive, setIsLive]       = useState(false);
  const toastTimer = useRef();

  // TAMS violations computed on every change
  const tamsViolations = tamsMode ? validateTAMS(sched.groups, sched.selected) : [];

  // Arrow key navigation for permutation browser
  useEffect(() => {
    const handler = e => {
      if (sched.permutations.length === 0) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); sched.nextPerm(); }
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   { e.preventDefault(); sched.prevPerm(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [sched.permutations, sched.nextPerm, sched.prevPerm]);

  const showToast = useCallback((msg,type='success')=>{
    clearTimeout(toastTimer.current);
    setToast({msg,type});
    toastTimer.current=setTimeout(()=>setToast({msg:'',type:'success'}),3000);
  },[]);

  const handleAdd = useCallback((courses)=>{
    const ok=sched.addGroup(courses);
    if(ok===false)showToast('Already added','error');
    else showToast(`Added ${courses.map(c=>c.key).join(' / ')}`,'success');
  },[sched,showToast]);

  const handleSelect = useCallback((gid,sid)=>{
    const r=sched.selectSection(gid,sid,sched.groups);
    if(!r.ok)showToast(r.error,'error');
    else showToast('Added to calendar ✓','success');
  },[sched,showToast]);

  const handleRmpLoaded = useCallback((name, rmp) => {
    setRmpScores(p=>({...p,[name]:rmp}));
  },[]);

  const handleGenerate = useCallback((prefs)=>{
    return sched.runPermutations(prefs, rmpScores);
  },[sched,rmpScores]);

  const errorCount = tamsViolations.filter(v=>v.severity==='error').length;
  const warnCount  = tamsViolations.filter(v=>v.severity==='warn').length;

  return (
    <div style={{display:'flex',flexDirection:'column',height:'100vh',background:'#0A0A0A',overflow:'hidden'}}>

      {/* NAV */}
      <nav style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 16px',height:50,background:'#000',borderBottom:'1px solid #1a1a1a',flexShrink:0,gap:12}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div style={{width:28,height:28,background:'#00853E',borderRadius:6,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:11,color:'#fff'}}>UNT</div>
          <span style={{fontSize:15,fontWeight:700}}>Schedule <span style={{color:'#00853E'}}>Builder</span></span>
        </div>

        {/* TAMS Mode toggle — center */}
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div
            onClick={()=>setTamsMode(t=>!t)}
            style={{display:'flex',alignItems:'center',gap:8,padding:'5px 14px',borderRadius:20,cursor:'pointer',background:tamsMode?'#0d2016':'#1a1a1a',border:`1px solid ${tamsMode?'#00853E':'#333'}`,transition:'all .2s',userSelect:'none'}}>
            <div style={{width:32,height:18,background:tamsMode?'#00853E':'#333',borderRadius:9,position:'relative',transition:'background .2s'}}>
              <div style={{position:'absolute',top:2,left:tamsMode?16:2,width:14,height:14,background:'#fff',borderRadius:'50%',transition:'left .2s'}}/>
            </div>
            <span style={{fontSize:12,fontWeight:700,color:tamsMode?'#4CAF50':'#555'}}>TAMS Mode</span>
            {tamsMode&&errorCount>0&&<span style={{background:'#C0392B',color:'#fff',fontSize:10,fontWeight:700,padding:'1px 6px',borderRadius:10}}>{errorCount} errors</span>}
            {tamsMode&&errorCount===0&&warnCount>0&&<span style={{background:'#E5A020',color:'#fff',fontSize:10,fontWeight:700,padding:'1px 6px',borderRadius:10}}>{warnCount} warns</span>}
            {tamsMode&&errorCount===0&&warnCount===0&&sched.totalCredits>0&&<span style={{color:'#4CAF50',fontSize:10,fontWeight:700}}>✓</span>}
          </div>
        </div>

        <span style={{background:'#0d2016',border:'1px solid #00853E40',color:'#4CAF50',padding:'3px 12px',borderRadius:20,fontSize:11,fontWeight:600,flexShrink:0}}>TAMS · Fall 2026</span>
        <button
          onClick={()=>setShowCookie(true)}
          style={{background:'transparent',border:`1px solid ${isLive?'#00853E':'#333'}`,borderRadius:20,padding:'3px 12px',color:isLive?'#4CAF50':'#555',fontSize:11,fontWeight:600,cursor:'pointer',fontFamily:'inherit',flexShrink:0}}>
          {isLive ? '● Live Data' : '○ Get Live Data'}
        </button>
      </nav>

      {/* BODY */}
      <div style={{display:'flex',flex:1,overflow:'hidden'}}>

        {/* SIDEBAR */}
        <div style={{width:370,minWidth:370,background:'#111',borderRight:'1px solid #1a1a1a',display:'flex',flexDirection:'column',overflow:'hidden'}}>
          <div style={{padding:14,borderBottom:'1px solid #1a1a1a',flexShrink:0}}>
            <div style={{fontSize:10,fontWeight:700,textTransform:'uppercase',letterSpacing:'.08em',color:'#3a3a3a',marginBottom:8}}>Add Classes</div>
            <SearchBar onAdd={handleAdd} showToast={showToast}/>
            <div style={{fontSize:10,color:'#2a2a2a',marginTop:6}}>Comma-separate for alternates: <span style={{color:'#00853E55'}}>HIST 2610, HIST 2620</span></div>
          </div>
          <TypeFilter active={typeFilter} onChange={setTypeFilter}/>
          <CreditCounter total={sched.totalCredits} tamsMode={tamsMode}/>
          {tamsMode&&tamsViolations.length>0&&<TAMSPanel violations={tamsViolations}/>}
          <div style={{flex:1,overflowY:'auto',padding:12}}>
            {sched.groups.length===0
              ?<div style={{display:'flex',flexDirection:'column',alignItems:'center',paddingTop:36,gap:10,textAlign:'center'}}>
                <div style={{fontSize:28,opacity:.25}}>📚</div>
                <div style={{fontSize:12,lineHeight:2,color:'#3a3a3a'}}>
                  <span style={{color:'#00853E'}}>MATH 2700</span> · <span style={{color:'#00853E'}}>MATH 1710</span> · <span style={{color:'#00853E'}}>PHYS 2220</span><br/>
                  <span style={{color:'#00853E'}}>CHEM 1410</span> · <span style={{color:'#00853E'}}>CHEM 1420</span> · <span style={{color:'#00853E'}}>BIOL 1710</span><br/>
                  <span style={{color:'#00853E'}}>CSCE 1030</span> · <span style={{color:'#00853E'}}>ENGL 1310</span> · <span style={{color:'#00853E'}}>HIST 2610</span>
                </div>
              </div>
              :sched.groups.map((g,gi)=>(
                <CourseGroup key={g.groupId} group={g} gi={gi}
                  color={sched.colorMap[g.groupId]||COLORS[gi%COLORS.length]}
                  eliminated={sched.eliminated} selected={sched.selected}
                  typeFilter={typeFilter} tamsMode={tamsMode}
                  onRemoveGroup={sched.removeGroup}
                  onSelect={handleSelect}
                  onDeselect={sched.deselectSection}
                  onElim={sched.eliminateSection}
                  onRestore={sched.restoreSection}
                  onRmpLoaded={handleRmpLoaded}
                />
              ))
            }
          </div>
        </div>

        {/* MAIN */}
        <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden'}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 20px',borderBottom:'1px solid #1a1a1a',flexShrink:0,gap:8,flexWrap:'wrap'}}>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <button onClick={()=>sched.groups.length?setShowAuto(true):showToast('Add courses first','error')}
                style={{background:'#00853E',border:'none',borderRadius:8,padding:'7px 16px',color:'#fff',fontFamily:'inherit',fontSize:13,fontWeight:700,cursor:'pointer'}}>
                ⚡ Auto-Generate
              </button>
              <button onClick={()=>{sched.clearSchedule();showToast('Schedule cleared','success');}}
                style={{background:'transparent',border:'1px solid #2a2a2a',borderRadius:8,padding:'7px 14px',color:'#555',fontFamily:'inherit',fontSize:13,cursor:'pointer'}}>
                Clear
              </button>
            </div>
            <div style={{display:'flex',gap:6}}>
              <button onClick={()=>doExportICS(sched.groups,sched.selected)}
                style={{background:'transparent',border:'1px solid #005C2B',borderRadius:8,padding:'7px 14px',color:'#4CAF50',fontFamily:'inherit',fontSize:13,cursor:'pointer'}}>↓ ICS</button>
              <button onClick={()=>{showToast('Opening print dialog…','success');setTimeout(()=>window.print(),300);}}
                style={{background:'transparent',border:'1px solid #005C2B',borderRadius:8,padding:'7px 14px',color:'#4CAF50',fontFamily:'inherit',fontSize:13,cursor:'pointer'}}>↓ PDF</button>
            </div>
          </div>

          {/* Permutation browser bar */}
          {sched.permutations.length>0&&(
            <PermBrowser
              permIdx={sched.permIdx}
              total={sched.permutations.length}
              onPrev={sched.prevPerm}
              onNext={sched.nextPerm}
              onClose={()=>sched.clearSchedule()}
            />
          )}

          <Calendar groups={sched.groups} selected={sched.selected} colorMap={sched.colorMap} tamsMode={tamsMode}/>
        </div>
      </div>

      {showAuto&&<AutoModal onClose={()=>setShowAuto(false)} onGenerate={handleGenerate}/>}
      {showCookie&&<CookieModal onClose={()=>setShowCookie(false)} onSaved={()=>{setIsLive(true);showToast('Live data enabled ✓','success');}}/>}
      {toast.msg&&<Toast msg={toast.msg} type={toast.type}/>}
    </div>
  );
}
