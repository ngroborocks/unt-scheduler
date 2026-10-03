// TAMS academic tracks (frontend/src/tamsPathways.js) — structure and data checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PATHWAYS, CREDITS, termsFor } from '../frontend/src/tamsPathways.js';

const index = JSON.parse(fs.readFileSync(new URL('../frontend/public/catalog/index.json', import.meta.url), 'utf8'));
const offered = new Set(index.map(r => r.k));
const CODE = /^[A-Z]{2,4} \d{4}$/;

test('all 17 tracks from the TAMS page, each with both TAMS years', () => {
  assert.equal(PATHWAYS.length, 17);
  assert.equal(new Set(PATHWAYS.map(p => p.id)).size, 17, 'ids are unique');
  for (const p of PATHWAYS) for (const t of ['fall1', 'spring1', 'fall2', 'spring2']) {
    assert.ok(Array.isArray(p.terms[t]) && p.terms[t].length >= 3, `${p.id} ${t}`);
  }
});

test('every slot is well formed and every course has official credit hours', () => {
  for (const p of PATHWAYS) for (const [t, slots] of Object.entries(p.terms)) for (const s of slots) {
    assert.ok(['course', 'any', 'pick', 'other'].includes(s.kind), `${p.id} ${t} kind`);
    if (s.kind === 'other') { assert.ok(s.label); continue; }
    assert.ok(s.options.length >= 1);
    for (const k of s.options) {
      assert.match(k, CODE, `${p.id} ${t}: ${k}`);
      assert.ok(CREDITS[k] != null, `${k} has credit hours from the TAMS page`);
    }
  }
});

test('spring terms map to the spring semesters of both TAMS years', () => {
  assert.deepEqual(termsFor('Spring 2027').map(t => t.id), ['spring1', 'spring2']);
  assert.deepEqual(termsFor('Fall 2027').map(t => t.id), ['fall1', 'fall2']);
});

test('the core spring classes are offered this term', () => {
  for (const k of ['CHEM 1420', 'CHEM 1440', 'ENGL 1325', 'MATH 1720', 'PHYS 2220', 'PHYS 2240', 'HIST 2620', 'PSCI 2305']) {
    assert.ok(offered.has(k), `${k} offered in the built catalog`);
  }
});

test('General Math and Science, Spring 2 matches the page', () => {
  const s = PATHWAYS.find(p => p.id === 'general').terms.spring2;
  const courses = s.filter(x => x.kind !== 'other').map(x => x.options.join('|'));
  assert.deepEqual(courses, ['PHYS 2220', 'PHYS 2240', 'ENGL 2331|ENGL 2321|ENGL 2326|ENGL 2341|ENGL 2351', 'HIST 2620', 'PSCI 2305|PSCI 2306']);
});
