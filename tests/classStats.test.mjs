// Port of test_class_stats.py for frontend/src/classStats.js, plus a JS-vs-Python parity
// check on the real feed. Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanMeeting, courseStats, termStats } from '../frontend/src/classStats.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// (section, class_number, room, total_seats) for each linked section, per option, in myUNT order
const MATH_1680_OPTIONS = [
  [['360', '9000', 'Wh 316', 60]],
  [['370', '7503', 'Cury 103', 60]],
  [['380', '7504', 'Cury 204', 75]],
  [['110', '6862', 'Cury 203', 99], ['112', '6864', 'Gab 310', 33]],
  [['110', '6862', 'Cury 203', 99], ['111', '6863', 'Gab 511', 33]],
  [['110', '6862', 'Cury 203', 99], ['114', '13119', 'Gab 511', 33]],
  [['120', '6866', 'Cury 103', 99], ['121', '6867', 'Gab 511', 33]],
  [['120', '6866', 'Cury 103', 99], ['122', '6868', 'Matt 109', 33]],
  [['120', '6866', 'Cury 103', 99], ['123', '6869', 'Gab 511', 33]],
  [['130', '6870', 'Cury 103', 99], ['132', '6872', 'Matt 109', 33]],
  [['130', '6870', 'Cury 103', 99], ['133', '6873', 'Matt 109', 33]],
  [['130', '6870', 'Cury 103', 99], ['131', '6871', 'Gab 511', 33]],
  [['140', '6057', 'Cury 204', 99], ['142', '6056', 'Phys 112', 33]],
  [['140', '6057', 'Cury 204', 99], ['141', '6055', 'Gab 511', 33]],
  [['140', '6057', 'Cury 204', 99], ['143', '6058', 'Gab 511', 33]],
  [['170', '7009', 'Cury 203', 99], ['173', '7964', 'Gab 511', 33]],
  [['170', '7009', 'Cury 203', 99], ['171', '7010', 'Gab 511', 33]],
  [['170', '7009', 'Cury 203', 99], ['172', '7011', 'Peb 219', 33]],
  [['501', '12732', 'FRLD 460', 48], ['511', '12686', 'FRLD 224', 48]],
];

function makeCourse(options, seatsTaken = {}) {
  const sections = options.map((linked, i) => ({
    option: String(i + 1),
    status: 'Open',
    linked_sections: linked.map(([s, cn, room, total]) => ({
      section: s, class_number: cn, room, instructor: 'None',
      total_seats: total, open_seats: total - (seatsTaken[cn] || 0),
    })),
  }));
  return { course_code: 'MATH 1680', status: 'ok', sections };
}

test('math 1680 matches myUNT', () => {
  const s = courseStats(makeCourse(MATH_1680_OPTIONS));
  assert.equal(s.options, 19);
  assert.equal(s.classes, 25);
  assert.equal(s.lectures, 9);
  assert.equal(s.recitations, 16);
  assert.equal(s.fullClasses, 0);
  assert.equal(s.fullOptions, 0);
  assert.equal(s.unknownSeats, 0);
});

test('shared lecture counts once', () => {
  const s = courseStats(makeCourse(MATH_1680_OPTIONS));
  assert.equal([...s.classNumbers.keys()].filter((k) => k === '6862').length, 1);
  const inOptions = MATH_1680_OPTIONS
    .map((opt, i) => (opt.some(([, cn]) => cn === '6862') ? i + 1 : null))
    .filter((x) => x !== null);
  assert.deepEqual(inOptions, [4, 5, 6]);
});

test('frisco option 19', () => {
  const s = courseStats(makeCourse(MATH_1680_OPTIONS));
  assert.equal(s.classNumbers.get('12732').campus, 'frisco');
  assert.equal(s.classNumbers.get('12686').campus, 'frisco');
  assert.deepEqual(s.byCampus, { denton: 23, frisco: 2 });
});

test('full lecture counts once but fills three options', () => {
  const s = courseStats(makeCourse(MATH_1680_OPTIONS, { 6862: 99 }));
  assert.equal(s.fullClasses, 1);
  assert.equal(s.fullOptions, 3);
});

test('scraper bad row is repaired', () => {
  const m = cleanMeeting({ room: 'Sapkota,Pradeep', instructor: 'Open Seats 120 of 120', open_seats: null, total_seats: null });
  assert.equal(m.instructor, 'Sapkota,Pradeep');
  assert.deepEqual([m.open_seats, m.total_seats], [120, 120]);
  assert.equal(m.campus, 'unknown');
});

test('null seats are not full', () => {
  const c = { status: 'ok', sections: [{ status: 'Open', linked_sections: [
    { class_number: '1', room: 'Gab 511', open_seats: null, total_seats: null }] }] };
  const s = courseStats(c);
  assert.equal(s.fullClasses, 0);
  assert.equal(s.unknownSeats, 1);
});

test('online room', () => {
  assert.equal(cleanMeeting({ room: 'UNT Internet Course' }).campus, 'online');
});

// Edge cases mirroring Python semantics
test('python edge cases', () => {
  // `linked_sections or [opt]`: an option with no linked sections is its own meeting
  const s = courseStats({ status: 'ok', sections: [{ status: 'Closed', class_number: '5', room: 'FRLD 1', open_seats: 3, linked_sections: [] }] });
  assert.equal(s.classes, 1);
  assert.equal(s.lectures, 1);
  assert.equal(s.fullOptions, 1, 'status Closed counts as a full option');
  assert.equal(s.fullClasses, 0);
  assert.deepEqual(s.byCampus, { frisco: 1 });
  // existing seats are kept when the instructor field holds seat text
  const m = cleanMeeting({ room: 'Smith,J', instructor: 'open seats 3 of 9', open_seats: 1, total_seats: 2 });
  assert.deepEqual([m.instructor, m.room, m.open_seats, m.total_seats, m.campus], ['Smith,J', null, 1, 2, 'unknown']);
  assert.equal(cleanMeeting({ room: ' none ' }).campus, 'unknown');
  assert.equal(cleanMeeting({ room: 'frld 224' }).campus, 'frisco');
  assert.equal(cleanMeeting({ room: 'Gab 511', instructor: '' }).instructor, 'TBA');
  // non-integer seat counts are unknown, not full
  const u = courseStats({ sections: [{ linked_sections: [{ class_number: 'a', open_seats: '0' }] }] });
  assert.equal(u.unknownSeats, 1);
  assert.equal(u.fullOptions, 0);
  // termStats skips non-ok / empty courses and is JSON-serializable
  const t = termStats({ updated_at: 'x', courses: { A: { status: 'no_classes', sections: [] }, B: makeCourse(MATH_1680_OPTIONS) } });
  assert.deepEqual(JSON.parse(JSON.stringify(t)), {
    courses: 1, options: 19, classes: 25, fullClasses: 0, fullOptions: 0, unknownSeats: 0,
    byCampus: { denton: 23, frisco: 2 }, updatedAt: 'x',
  });
  assert.equal(termStats({}).updatedAt, null);
});

// ---- real feed ---------------------------------------------------------------------------
const feedPath = path.resolve(ROOT, process.env.SPRING_JSON || '_incoming/data/spring-2027.json');
const haveFeed = fs.existsSync(feedPath);
let feed;
const loadFeed = () => (feed ??= JSON.parse(fs.readFileSync(feedPath, 'utf8')));

test('live file math 1680', { skip: !haveFeed && `${feedPath} not found` }, () => {
  const s = courseStats(loadFeed().courses['MATH 1680']);
  assert.deepEqual([s.options, s.classes, s.lectures, s.recitations], [19, 25, 9, 16]);
  assert.ok(s.classNumbers.has('6862'));
});

function findPython() {
  for (const cmd of [process.env.PYTHON, 'python', 'python3'].filter(Boolean)) {
    const r = spawnSync(cmd, ['-c', 'import sys; print(sys.version_info[0])'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim() === '3') return cmd;
  }
  return null;
}
const python = haveFeed ? findPython() : null;

const PY = `
import json, sys
sys.path.insert(0, sys.argv[2])
from class_stats import term_stats, course_stats
data = json.load(open(sys.argv[1], encoding="utf-8"))
per = {}
for code, c in data.get("courses", {}).items():
    if c.get("status") != "ok" or not c.get("sections"):
        continue
    s = course_stats(c)
    cn = s.pop("class_numbers")
    s["class_numbers"] = [[k, v] for k, v in cn.items()]
    per[code] = s
json.dump({"term": term_stats(data), "courses": per}, sys.stdout)
`;

test('JS termStats matches class_stats.py on the real feed', {
  skip: !haveFeed ? `${feedPath} not found` : !python ? 'python 3 not found' : false,
}, () => {
  const r = spawnSync(python, ['-c', PY, feedPath, ROOT], { encoding: 'utf8', maxBuffer: 1 << 30 });
  assert.equal(r.status, 0, r.stderr);
  const py = JSON.parse(r.stdout);
  const data = loadFeed();

  const t = py.term;
  const expected = {
    courses: t.courses ?? 0, options: t.options ?? 0, classes: t.classes ?? 0,
    fullClasses: t.full_classes ?? 0, fullOptions: t.full_options ?? 0, unknownSeats: t.unknown_seats ?? 0,
    byCampus: t.by_campus, updatedAt: t.updated_at,
  };
  const js = termStats(data);
  assert.deepEqual(js, expected);
  assert.deepEqual(Object.keys(js.byCampus), Object.keys(expected.byCampus), 'campus key order');
  console.log('# parity term:', JSON.stringify(js));

  // Per course, including every cleaned class row and first-seen order.
  let n = 0;
  for (const [code, p] of Object.entries(py.courses)) {
    const s = courseStats(data.courses[code]);
    assert.deepEqual({
      options: s.options, classes: s.classes, lectures: s.lectures, recitations: s.recitations,
      full_classes: s.fullClasses, full_options: s.fullOptions, unknown_seats: s.unknownSeats,
      by_campus: s.byCampus, class_numbers: JSON.parse(JSON.stringify([...s.classNumbers.entries()])),
    }, p, code);
    n++;
  }
  assert.equal(n, js.courses);
});
