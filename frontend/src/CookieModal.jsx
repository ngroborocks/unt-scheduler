import React, { useState } from 'react';

// ─── COOKIE MODAL ─────────────────────────────────────────────────────────────
export function CookieModal({ onClose, onSaved }) {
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
        <div style={{background:'var(--info-bg)',borderRadius:6,padding:'8px 12px',fontFamily:'DM Mono,monospace',fontSize:11,color:'var(--info)',marginTop:6}}>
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
        <div style={{background:'var(--line)',borderRadius:6,padding:'8px 12px',marginTop:6,border:'1px solid var(--line-strong)'}}>
          <div style={{fontSize:11,color:'var(--text-2)',marginBottom:4}}>A panel opens on the right or bottom of your screen. It looks like:</div>
          <div style={{display:'flex',gap:12,fontSize:11,fontFamily:'DM Mono,monospace'}}>
            {['Elements','Console','Sources','Network','Application'].map((t,i) => (
              <span key={t} style={{color: i===3?'var(--text)':'var(--text-3)', borderBottom: i===3?'2px solid var(--green)':'none', paddingBottom:2}}>{t}</span>
            ))}
          </div>
          <div style={{fontSize:11,color:'var(--green)',marginTop:6,fontWeight:700}}>→ Click the "Network" tab</div>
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
        <div style={{background:'var(--line)',borderRadius:6,padding:'8px 12px',marginTop:6,border:'1px solid var(--line-strong)'}}>
          <div style={{fontSize:11,color:'var(--text-2)',marginBottom:6}}>The Network tab will fill up with a list of requests. Look for ones that start with <span style={{color:'var(--info)',fontFamily:'DM Mono,monospace'}}>ps</span> or contain <span style={{color:'var(--info)',fontFamily:'DM Mono,monospace'}}>my.unt.edu</span></div>
          <div style={{display:'flex',flexDirection:'column',gap:4}}>
            {['SSR_MD_SP_FL.GBL?...', 'IScript_ClassSearch?...', 'PT_PAGECONT.GBL?...'].map(name => (
              <div key={name} style={{display:'flex',alignItems:'center',gap:8,padding:'4px 8px',background:'var(--surface)',borderRadius:4}}>
                <span style={{width:8,height:8,borderRadius:'50%',background:'var(--green-bright)',flexShrink:0}}/>
                <span style={{fontSize:11,fontFamily:'DM Mono,monospace',color:'var(--text-2)'}}>{name}</span>
              </div>
            ))}
          </div>
          <div style={{fontSize:11,color:'var(--warn)',marginTop:6}}>→ Click on any one of these rows</div>
        </div>
      ),
    },
    {
      n: 6,
      title: 'Find the "Request Headers" section',
      detail: 'After clicking a request, a panel opens on the right. Scroll down until you see a section called "Request Headers".',
      visual: (
        <div style={{background:'var(--line)',borderRadius:6,padding:'8px 12px',marginTop:6,border:'1px solid var(--line-strong)'}}>
          <div style={{fontSize:11,color:'var(--text-2)',marginBottom:6}}>The right panel shows tabs — click <span style={{color:'var(--text)',fontWeight:700}}>"Headers"</span> if it isn't already selected</div>
          <div style={{display:'flex',gap:10,fontSize:11,marginBottom:8}}>
            {['Headers','Payload','Preview','Response'].map((t,i) => (
              <span key={t} style={{color:i===0?'var(--text)':'var(--text-3)',borderBottom:i===0?'2px solid var(--info)':'none',paddingBottom:2}}>{t}</span>
            ))}
          </div>
          <div style={{borderLeft:'2px solid var(--text-faint)',paddingLeft:8}}>
            <div style={{fontSize:11,color:'var(--text-3)',marginBottom:4}}>▼ Request Headers</div>
            <div style={{fontSize:11,fontFamily:'DM Mono,monospace',lineHeight:2}}>
              <span style={{color:'var(--text-2)'}}>:method: </span><span style={{color:'var(--text-2)'}}>POST</span><br/>
              <span style={{color:'var(--text-2)'}}>accept: </span><span style={{color:'var(--text-2)'}}>text/html</span><br/>
              <span style={{color:'var(--warn)',fontWeight:700}}>cookie: </span><span style={{color:'var(--warn)'}}>PS_TOKEN=abc123... </span><span style={{color:'var(--text-3)'}}>← THIS ONE</span>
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
        <div style={{background:'var(--line)',borderRadius:6,padding:'8px 12px',marginTop:6,border:'1px solid var(--line-strong)'}}>
          <div style={{fontSize:11,color:'var(--text-2)',marginBottom:6}}>Two ways to copy it:</div>
          <div style={{display:'flex',flexDirection:'column',gap:6}}>
            <div style={{padding:'6px 10px',background:'var(--green-bg)',borderRadius:4,border:'1px solid var(--green-line)'}}>
              <div style={{fontSize:11,fontWeight:700,color:'var(--green-bright)',marginBottom:2}}>Option A — Right-click method (easiest)</div>
              <div style={{fontSize:11,color:'var(--text-2)',lineHeight:1.6}}>Right-click directly on the <span style={{fontFamily:'DM Mono,monospace',color:'var(--warn)'}}>cookie:</span> row → choose <span style={{color:'var(--text)',fontWeight:700}}>"Copy value"</span></div>
            </div>
            <div style={{padding:'6px 10px',background:'var(--info-bg)',borderRadius:4,border:'1px solid var(--info-line)'}}>
              <div style={{fontSize:11,fontWeight:700,color:'var(--info)',marginBottom:2}}>Option B — Manual select</div>
              <div style={{fontSize:11,color:'var(--text-2)',lineHeight:1.6}}>
                Click at the very beginning of the value after <span style={{fontFamily:'DM Mono,monospace',color:'var(--warn)'}}>cookie: </span>
                → press {os==='windows'?<span style={{fontFamily:'DM Mono,monospace',color:'var(--text)'}}>Ctrl+A</span>:<span style={{fontFamily:'DM Mono,monospace',color:'var(--text)'}}>Cmd+A</span>} to select all → {os==='windows'?<span style={{fontFamily:'DM Mono,monospace',color:'var(--text)'}}>Ctrl+C</span>:<span style={{fontFamily:'DM Mono,monospace',color:'var(--text)'}}>Cmd+C</span>} to copy
              </div>
            </div>
          </div>
          <div style={{fontSize:11,color:'var(--text-3)',marginTop:6}}>The copied text will start with something like <span style={{fontFamily:'DM Mono,monospace',color:'var(--text-2)'}}>PS_TOKEN=...</span> or <span style={{fontFamily:'DM Mono,monospace',color:'var(--text-2)'}}>CDSSO_COOKIE=...</span></div>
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
    <div style={{position:'fixed',inset:0,background:'var(--scrim)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div style={{background:'var(--surface)',border:'1px solid var(--line-strong)',borderRadius:12,width:580,maxWidth:'100%',maxHeight:'90vh',display:'flex',flexDirection:'column',overflow:'hidden'}}>

        {/* Header */}
        <div style={{padding:'16px 20px',borderBottom:'1px solid var(--line)',display:'flex',alignItems:'center',justifyContent:'space-between',flexShrink:0}}>
          <div>
            <div style={{fontSize:16,fontWeight:700}}>🔑 Connect to Live UNT Data</div>
            <div style={{fontSize:11,color:'var(--text-3)',marginTop:2}}>Fetches real section data, instructors, and seat counts from myUNT</div>
          </div>
          <button onClick={onClose} style={{background:'none',border:'none',color:'var(--text-3)',fontSize:22,cursor:'pointer',lineHeight:1,padding:'0 4px'}}>×</button>
        </div>

        {/* OS toggle */}
        <div style={{padding:'10px 20px',borderBottom:'1px solid var(--line)',display:'flex',alignItems:'center',gap:8,flexShrink:0}}>
          <span style={{fontSize:11,color:'var(--text-3)'}}>My computer:</span>
          {['windows','mac'].map(o => (
            <button key={o} onClick={()=>setOs(o)} style={{
              padding:'3px 12px',borderRadius:20,fontSize:11,fontWeight:600,cursor:'pointer',fontFamily:'inherit',
              background:os===o?'var(--green)':'transparent',
              color:os===o?'var(--on-accent)':'var(--text-3)',
              border:`1px solid ${os===o?'var(--green)':'var(--line-strong)'}`,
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
                border:`1px solid ${step===s.n?'var(--green)':'var(--line)'}`,
                borderRadius:8,
                overflow:'hidden',
                cursor:'pointer',
                transition:'border-color .15s',
              }}>
              {/* Step header row */}
              <div style={{
                display:'flex',alignItems:'center',gap:10,
                padding:'10px 12px',
                background: step===s.n?'var(--green-bg)':'var(--surface-raised)',
              }}>
                <div style={{
                  width:24,height:24,borderRadius:'50%',flexShrink:0,
                  background:step===s.n?'var(--green)':'var(--line-strong)',
                  color:'var(--on-accent)',display:'flex',alignItems:'center',justifyContent:'center',
                  fontSize:11,fontWeight:700,
                }}>
                  {s.n}
                </div>
                <span style={{fontSize:13,fontWeight:600,color:step===s.n?'var(--text)':'var(--text-2)'}}>{s.title}</span>
                <span style={{marginLeft:'auto',color:'var(--text-faint)',fontSize:12}}>{step===s.n?'▲':'▼'}</span>
              </div>

              {/* Expanded detail */}
              {step===s.n && (
                <div style={{padding:'10px 14px',background:'var(--surface-sunken)',borderTop:'1px solid var(--line)'}}>
                  <div style={{fontSize:12,color:'var(--text-2)',lineHeight:1.7,marginBottom:s.visual?0:0}}>{s.detail}</div>
                  {s.visual}
                </div>
              )}
            </div>
          ))}

          {/* Paste area */}
          <div style={{marginTop:8}}>
            <div style={{fontSize:12,color:'var(--text-2)',marginBottom:6,fontWeight:600}}>
              Paste your cookie here:
            </div>
            <textarea
              value={val}
              onChange={e => { setVal(e.target.value); if(status) setStatus(null); setStep(8); }}
              placeholder="PS_TOKEN=eyJ0eXAiOiJKV1Qi... (will be very long, 500+ characters)"
              style={{
                width:'100%', height:80, background:'var(--line)',
                border:`1px solid ${val.length>50?'var(--green)':'var(--line-strong)'}`,
                borderRadius:8, padding:'8px 12px', color:'var(--text)', fontSize:11,
                fontFamily:'DM Mono,monospace', resize:'none', outline:'none',
                boxSizing:'border-box', transition:'border-color .2s',
              }}
            />
            {val.length > 0 && val.length < 50 && (
              <div style={{fontSize:11,color:'var(--warn)',marginTop:4}}>⚠ That looks too short — the cookie should be 500+ characters. Make sure you copied the entire value.</div>
            )}
            {val.length >= 50 && (
              <div style={{fontSize:11,color:'var(--green-bright)',marginTop:4}}>✓ Looks good — {val.length} characters</div>
            )}
          </div>

          {status==='ok'    && <div style={{fontSize:13,color:'var(--green-bright)',marginTop:10,fontWeight:600}}>✓ Cookie saved! Live data is now enabled.</div>}
          {status==='error' && (
            <div style={{fontSize:12,color:'var(--danger-text)',marginTop:10,lineHeight:1.6}}>
              Could not save cookie. Make sure the backend is running:<br/>
              <span style={{fontFamily:'DM Mono,monospace',fontSize:11,color:'var(--text-2)'}}>cd unt-scheduler/backend &amp;&amp; node server.js</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{padding:'12px 20px',borderTop:'1px solid var(--line)',display:'flex',gap:8,justifyContent:'flex-end',flexShrink:0,background:'var(--surface-sunken)'}}>
          <button onClick={onClose} style={{padding:'8px 18px',borderRadius:8,background:'transparent',border:'1px solid var(--line-strong)',color:'var(--text-3)',cursor:'pointer',fontFamily:'inherit',fontSize:13}}>
            Skip for now
          </button>
          <button
            onClick={save}
            disabled={saving || val.length < 50}
            style={{
              padding:'8px 22px',borderRadius:8,background:'var(--green)',border:'none',
              color:'var(--on-accent)',fontWeight:700,cursor:saving||val.length<50?'not-allowed':'pointer',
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
