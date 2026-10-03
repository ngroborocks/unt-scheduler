import React, { useEffect, useMemo, useState } from 'react';
import { PATHWAYS, termsFor } from './tamsPathways.js';
import { courseRow, normalizeKey } from './catalog.js';

// TAMS mode only: pick your academic track and year, review this term's classes
// from the official TAMS page, and add them all + build a schedule in one click.
const KEY = 'unt_tams_pathway';
// Lines where the student fills in a course of their choice (electives, core
// picks). Seminar and music lessons aren't regular sections, so they stay notes.
const FILLABLE = /elective|literature|social and behavioral/i;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };

export default function PathwayPanel({ term, addedKeys, onApply, busy }) {
  const saved = useMemo(load, []);
  const years = termsFor(term);
  const [pathId, setPathId] = useState(saved.pathId || '');
  const [year, setYear] = useState(years.some(y => y.id === saved.year) ? saved.year : years[0].id);
  const [choices, setChoices] = useState(saved.choices || {}); // `${pathId}:${year}:${i}` -> chosen key
  const [electives, setElectives] = useState(saved.electives || {}); // same key -> typed course code
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ pathId, year, choices, electives })); } catch {} }, [pathId, year, choices, electives]);

  const path = PATHWAYS.find(p => p.id === pathId);
  const slots = path?.terms[year] || [];

  // Each slot -> the course keys it would add (alternates for "any"), and whether
  // they're offered this term.
  const rows = slots.map((slot, i) => {
    if (slot.kind === 'other') {
      const typed = FILLABLE.test(slot.label) ? normalizeKey(electives[`${pathId}:${year}:${i}`] || '') : '';
      const ok = typed && courseRow(typed);
      return { slot, i, keys: ok ? [typed] : [], typed, fillable: FILLABLE.test(slot.label) };
    }
    const chosen = slot.kind === 'pick' ? (choices[`${pathId}:${year}:${i}`] || slot.options[0]) : null;
    const wanted = slot.kind === 'pick' ? [chosen] : slot.options;
    const offered = wanted.filter(k => courseRow(k));
    return { slot, i, chosen, keys: offered, missing: wanted.filter(k => !courseRow(k)) };
  });
  const toAdd = rows.filter(r => r.keys.length && !r.keys.every(k => addedKeys.has(k)));
  const credits = rows.reduce((n, r) => n + (r.keys.length ? (courseRow(r.keys[0])?.credits ?? 3) : 0), 0);

  return (
    <div className="card elev-sm pathway" style={{ gap: 8 }}>
      <div className="card-kicker">TAMS pathway</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <select className="input" style={{ flex: '1 1 180px', width: 'auto' }} value={pathId} onChange={e => setPathId(e.target.value)} aria-label="TAMS academic track">
          <option value="">Choose your track…</option>
          {PATHWAYS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="input" style={{ flex: '0 1 auto', width: 'auto' }} value={year} onChange={e => setYear(e.target.value)} aria-label="TAMS year">
          {years.map(y => <option key={y.id} value={y.id}>{y.label}</option>)}
        </select>
      </div>

      {!path && <p className="card-body" style={{ margin: 0, fontSize: 12.5 }}>
        Pick your track to see this semester's classes from the <a href="https://tams.unt.edu/academics/academic-tracks/index.html" target="_blank" rel="noreferrer">official TAMS academic tracks</a>, then add them all at once.
      </p>}

      {path && <>
        {path.note && <div className="text-muted" style={{ fontSize: 11.5 }}>{path.note}</div>}
        <ul className="pathway-list">
          {rows.map(({ slot, i, chosen, keys, missing, typed, fillable }) => {
            const added = keys.length && keys.every(k => addedKeys.has(k));
            const row = keys[0] && courseRow(keys[0]);
            return (
              <li key={i} className={slot.kind === 'other' ? 'is-other' : ''}>
                <span className="pathway-main">
                  {slot.kind === 'other' ? <span>{slot.label}{fillable && <input className="input pathway-pick pathway-elective" placeholder="e.g. CSCE 1030" aria-label={`${slot.label}: course code`}
                      value={electives[`${pathId}:${year}:${i}`] || ''} onChange={e => setElectives(x => ({ ...x, [`${pathId}:${year}:${i}`]: e.target.value }))}/>}</span>
                    : slot.kind === 'pick' ? (
                      <select className="input pathway-pick" value={chosen} aria-label="Choose a course"
                        onChange={e => setChoices(c => ({ ...c, [`${pathId}:${year}:${i}`]: e.target.value }))}>
                        {slot.options.map(k => <option key={k} value={k}>{k}{courseRow(k) ? '' : ' (not offered)'}</option>)}
                      </select>
                    ) : <b className="mono">{slot.options.join(' / ')}</b>}
                  {row && slot.kind !== 'other' && <span className="text-muted"> {slot.options.length > 1 && slot.kind === 'any' ? '' : row.name}</span>}
                </span>
                <span className="pathway-side">
                  {slot.kind === 'other' ? (
                      added ? <span className="tag tag-accent">added</span>
                      : keys.length ? <span className="text-muted">{row?.name}{row?.credits != null ? ` · ${row.credits} hr${row.credits === 1 ? '' : 's'}` : ''}</span>
                      : typed ? <span className="tag tag-outline">not offered this term</span>
                      : <span className="text-muted">{slot.note}{fillable ? ' · optional' : ' · add yourself'}</span>)
                    : !keys.length ? <span className="tag tag-outline">not offered this term</span>
                    : added ? <span className="tag tag-accent">added</span>
                    : <span className="text-muted">{row?.credits != null ? `${row.credits} hr${row.credits === 1 ? '' : 's'}` : ''}</span>}
                </span>
                {(slot.note && slot.kind !== 'other') && <div className="pathway-note">{slot.note}</div>}
                {slot.kind === 'any' && slot.options.length > 1 && keys.length > 0 && <div className="pathway-note">Any of these — the builder picks whichever fits{missing.length ? ` (${missing.join(', ')} not offered this term)` : ''}</div>}
              </li>
            );
          })}
        </ul>
        <button className="btn btn-primary" disabled={!toAdd.length || busy}
          onClick={() => onApply(toAdd.map(r => r.keys))}>
          {busy ? 'Adding…' : toAdd.length ? 'Add classes' : 'All of these are added'}
        </button>
        <div className="text-muted" style={{ fontSize: 11 }}>
          {toAdd.length ? `Adds ${toAdd.length} class${toAdd.length === 1 ? '' : 'es'} (about ${credits} credit hours) and builds your schedule. ` : ''}
          Type a course code on an elective line to add it too.
        </div>
      </>}
    </div>
  );
}
