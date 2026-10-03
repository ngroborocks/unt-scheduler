// Lab courses must not count as the default 3 credit hours. Without an official
// value in backend/course-info.json they're estimated at 1 hour and flagged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const index = JSON.parse(fs.readFileSync(new URL('../frontend/public/catalog/index.json', import.meta.url), 'utf8'));
const row = key => index.find(r => r.k === key);

test('lab courses without official hours are estimated at 1 hour', () => {
  for (const key of ['PHYS 1430', 'BIOL 2042', 'CHEM 4620', 'EENG 2621']) { // labs with no official hours on file
    const r = row(key);
    if (!r) continue; // not offered this term
    assert.equal(r.c, 1, `${key} credits`);
    assert.equal(r.e, 1, `${key} should be flagged as an estimate`);
  }
});

test('official credit hours win over the estimate (TAMS academic tracks page)', () => {
  const official = { 'PHYS 2240': 1, 'PHYS 1730': 1, 'CHEM 1430': 1, 'CHEM 1440': 1, 'BIOL 1760': 2, 'CHEM 1410': 3, 'MATH 1720': 3, 'MATH 1650': 5, 'PHYS 2220': 3 };
  for (const [key, hrs] of Object.entries(official)) {
    const r = row(key);
    if (!r) continue;
    assert.equal(r.c, hrs, `${key} credits`);
    assert.equal(r.e, undefined, `${key} is official, not an estimate`);
  }
});

test('non-lab courses are not affected', () => {
  assert.equal(row('MATH 1680').c, 3);
  assert.equal(row('MATH 1680').e, undefined);
  assert.ok(index.filter(r => r.e).every(r => /\blab(oratory|s)?\b/i.test(r.n)), 'only lab titles are estimated');
  assert.equal(index.filter(r => r.c == null && /\blab(oratory|s)?\b/i.test(r.n)).length, 0, 'no lab left at unknown → 3');
});
