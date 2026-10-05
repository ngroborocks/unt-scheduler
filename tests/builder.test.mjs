// "Build my schedule" must place every course it possibly can, and name any
// course it leaves out (with the reason) instead of silently dropping it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateSchedules } from '../frontend/src/scheduleSearch.js';
import { PATHWAYS } from '../frontend/src/tamsPathways.js';

const TAMS = { enforceTAMS: true, noOnline: true, campus: 'denton' };
const sec = (id, days, startH, endH, extra = {}) => ({
  id, num: id, crn: id, type: 'inperson', instructor: 'X', seats: 10,
  meetings: [{ days, startH, startM: 0, endH, endM: 0, room: 'GAB 100', component: 'Lecture' }], ...extra,
});
const group = (gid, key, sections, credits = 3) => ({ groupId: gid, courses: [{ key, credits, sections }] });

test('every course is placed when one section of each fits', () => {
  const r = generateSchedules([
    group('a', 'AAA 1000', [sec('a1', ['Monday'], 9, 10)]),
    group('b', 'BBB 1000', [sec('b1', ['Monday'], 9, 10), sec('b2', ['Tuesday'], 9, 10)]),
    group('c', 'CCC 1000', [sec('c1', ['Wednesday'], 9, 10)]),
  ], {}, {}, {}, 10);
  assert.equal(Object.keys(r.schedules[0].schedule).length, 3);
  assert.equal(r.stats.blockedGroups.length, 0);
});

test('a preference filter that would remove a course is relaxed for that course, not used to drop it', () => {
  const r = generateSchedules([
    group('a', 'AAA 1000', [sec('a1', ['Monday'], 8, 9)]),          // only an 8 AM section
    group('b', 'BBB 1000', [sec('b1', ['Tuesday'], 10, 11)]),
  ], {}, { noEarly: true }, {}, 10);
  assert.equal(Object.keys(r.schedules[0].schedule).length, 2, 'both courses placed');
  assert.equal(r.stats.relaxed.length, 1);
  assert.match(r.stats.relaxed[0].label, /AAA 1000/);
});

test('a course that clashes with everything is left out by name, and the rest are still scheduled', () => {
  const r = generateSchedules([
    group('a', 'AAA 1000', [sec('a1', ['Monday'], 9, 11)]),
    group('b', 'BBB 1000', [sec('b1', ['Monday'], 10, 12)]),         // always clashes with AAA
    group('c', 'CCC 1000', [sec('c1', ['Friday'], 9, 10)]),
  ], {}, {}, {}, 10);
  assert.ok(r.schedules.length > 0, 'still produces schedules');
  assert.equal(Object.keys(r.schedules[0].schedule).length, 2);
  assert.equal(r.stats.blockedGroups.length, 1);
  assert.match(r.stats.blockedGroups[0].reason, /clash/);
});

test('TAMS seminar conflicts are per course: one bad course does not sink the schedule', () => {
  const r = generateSchedules([
    group('a', 'AAA 1000', [sec('a1', ['Monday'], 17, 18)]),          // during the TAMS seminar
    group('b', 'BBB 1000', [sec('b1', ['Tuesday'], 10, 11)]),
    group('c', 'CCC 1000', [sec('c1', ['Wednesday'], 10, 11)]),
    group('d', 'DDD 1000', [sec('d1', ['Thursday'], 10, 11)]),
  ], {}, TAMS, {}, 10);
  assert.ok(r.schedules.length > 0);
  assert.equal(Object.keys(r.schedules[0].schedule).length, 3);
  assert.match(r.stats.blockedGroups[0].reason, /seminar/i);
});

test('being under 12 credit hours never blocks picking sections in TAMS mode', () => {
  const r = generateSchedules([
    group('a', 'AAA 1000', [sec('a1', ['Tuesday'], 10, 11)]),
    group('b', 'BBB 1000', [sec('b1', ['Wednesday'], 10, 11)]),
  ], {}, TAMS, {}, 10);                                                  // 6 credit hours
  assert.equal(Object.keys(r.schedules[0].schedule).length, 2);
});

test('real data: every TAMS pathway spring semester is scheduled in full (or the gap is explained)', () => {
  const dir = new URL('../frontend/public/catalog/subjects/', import.meta.url);
  const cache = {};
  const course = k => { const s = k.split(' ')[0]; cache[s] ||= JSON.parse(fs.readFileSync(new URL(`${s}.json`, dir), 'utf8')); const c = cache[s][k]; return c ? { key: k, ...c } : null; };
  for (const p of PATHWAYS) for (const t of ['spring1', 'spring2']) {
    const groups = p.terms[t].filter(s => s.kind !== 'other')
      .map((s, i) => ({ groupId: 'g' + i, courses: (s.kind === 'pick' ? [s.options[0]] : s.options).map(course).filter(Boolean) }))
      .filter(g => g.courses.length);
    const r = generateSchedules(groups, {}, TAMS, {}, 20);
    const placed = r.schedules[0] ? Object.keys(r.schedules[0].schedule).length : 0;
    assert.equal(placed + r.stats.blockedGroups.length, groups.length, `${p.id} ${t}: every course is either placed or reported`);
    for (const b of r.stats.blockedGroups) assert.ok(b.label && b.reason, `${p.id} ${t}: left-out course has a reason`);
  }
});
