// Sanity check against the catalog the site actually serves (frontend/public/catalog).
// MATH 1680 in myUNT Spring 2027: 19 enrollment options, 25 unique classes
// (9 lectures + 16 recitations), 0 full; lecture 110 / class 6862 is shared by options 4-6;
// option 19 (501 + 511) is at Frisco.
//
// Those exact numbers were verified against myUNT screenshots of the Oct 1 feed.
// The catalog is refreshed daily, and later in the term UNT adds/cancels sections
// and seats fill, so the exact counts are only asserted for that snapshot. Newer
// data is checked for the same invariants (shared lectures count once, FRLD is
// Frisco, one class number per meeting) without pinning the numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MATH = path.join(ROOT, 'frontend/public/catalog/subjects/MATH.json');

const course = () => {
  const c = JSON.parse(fs.readFileSync(MATH, 'utf8'))['MATH 1680'];
  assert.ok(c, 'MATH 1680 missing from MATH.json');
  return c;
};
const classNumbers = (sec) => String(sec.crn).split('+').map((s) => s.trim()).filter(Boolean);
const META = JSON.parse(fs.readFileSync(path.join(ROOT, 'frontend/public/catalog/meta.json'), 'utf8'));
const SNAPSHOT = String(META.sourceUpdatedAt || '').startsWith('2026-10-01T02:07'); // the myUNT-verified feed
const snapshotOnly = { skip: SNAPSHOT ? false : 'exact myUNT counts apply to the Oct 1 snapshot; newer data is checked by the invariant tests' };

test('MATH 1680: 19 options, 25 classes (9 lectures + 16 recitations), 0 full', snapshotOnly, () => {
  const { sections } = course();
  assert.equal(sections.length, 19, 'enrollment options');

  const classes = new Set();
  const lectures = new Set();
  for (const sec of sections) {
    const cns = classNumbers(sec);
    assert.ok(cns.length >= 1, `${sec.id} has no class numbers`);
    assert.equal(cns.length, sec.meetings.length, `${sec.id}: one class number per meeting`);
    lectures.add(cns[0]);
    cns.forEach((cn) => classes.add(cn));
    sec.meetings.forEach((m, i) => {
      if (m.classNumber !== undefined) assert.equal(String(m.classNumber), cns[i], `${sec.id} meeting ${i} classNumber`);
    });
  }
  assert.equal(classes.size, 25, 'unique class numbers');
  assert.equal(lectures.size, 9, 'lectures');
  assert.equal(classes.size - lectures.size, 16, 'recitations');

  const full = sections.filter((s) => s.seats === 0 || s.status === 'Closed');
  assert.deepEqual(full.map((s) => s.id), [], 'no full options');
});

test('MATH 1680: class 6862 (section 110) is in options 4, 5, 6 and counts once', snapshotOnly, () => {
  const { sections } = course();
  const inOptions = sections.map((s, i) => (classNumbers(s).includes('6862') ? i + 1 : null)).filter(Boolean);
  assert.deepEqual(inOptions, [4, 5, 6]);
  for (const i of inOptions) assert.match(String(sections[i - 1].num), /^110\b/);
  const all = sections.flatMap(classNumbers);
  assert.equal(new Set(all).size, 25);
  assert.equal(all.filter((cn) => cn === '6862').length, 3, 'listed in 3 options');
});

test('MATH 1680: option 19 (501 + 511) is the Frisco campus', snapshotOnly, () => {
  const { sections } = course();
  const opt = sections[18];
  assert.deepEqual(classNumbers(opt), ['12732', '12686']);
  assert.match(String(opt.num), /^501\s*\+\s*511$/);
  assert.equal(opt.campus, 'Frisco');
  for (const m of opt.meetings) assert.match(m.room, /^FRLD/i);
  const others = sections.slice(0, 18).filter((s) => s.campus === 'Frisco').map((s) => s.id);
  assert.deepEqual(others, [], 'only option 19 is Frisco');
});

test('MATH 1680 invariants (any data date): one class number per meeting, lectures counted once, FRLD is Frisco', () => {
  const { sections } = course();
  assert.ok(sections.length > 0);
  const classes = new Set(), lectures = new Set();
  for (const sec of sections) {
    const cns = classNumbers(sec);
    assert.equal(cns.length, sec.meetings.length, `${sec.id}: one class number per meeting`);
    lectures.add(cns[0]);
    cns.forEach((cn) => classes.add(cn));
    const frld = sec.meetings.some((m) => /^FRLD\b/i.test(m.room || ''));
    assert.equal(frld, sec.campus === 'Frisco', `${sec.id}: FRLD rooms <-> Frisco campus`);
  }
  assert.ok(lectures.size <= classes.size && lectures.size <= sections.length);
});
