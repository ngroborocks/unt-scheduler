#!/usr/bin/env node
/**
 * Splits the catalog into chunks the browser can load on demand.
 *
 *   node build-catalog.js
 *
 * Bundling every section into the JS bundle is fine for 31 courses. It is not
 * fine for all of UNT: a full term is thousands of sections, and inlining that
 * means every student downloads and parses the entire university before they
 * can type a single letter — worst exactly when everyone opens the app at once
 * on registration morning.
 *
 * So the catalog is emitted as:
 *
 *   catalog/meta.json          tiny — term info + subject list
 *   catalog/index.json         one small row per course (code, title, credits,
 *                              section count). This is all the typeahead needs.
 *   catalog/subjects/MATH.json full section data, fetched only when a MATH
 *                              course is actually added
 *   catalog/instructors.json   instructor -> courses, for "who teaches what"
 *
 * Result: first paint downloads the index only, and adding a course pulls one
 * subject file that is then cached for the session.
 */
const fs   = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '../frontend/src/courseData.js');
const OUT = path.join(__dirname, '../frontend/public/catalog');

function subjectOf(key) { return key.split(' ')[0]; }

function write(file, data) {
  fs.writeFileSync(file, JSON.stringify(data));
  return fs.statSync(file).size;
}

function kb(bytes) { return `${(bytes / 1024).toFixed(1)} kB`; }

(async () => {
  if (!fs.existsSync(SRC)) {
    console.error(`❌ ${SRC} not found — run convert.js first.`);
    process.exit(1);
  }

  const mod = await import('file://' + SRC.replace(/\\/g, '/') + '?t=' + Date.now());
  const courses = mod.REAL_COURSES || {};
  const keys = Object.keys(courses).sort();
  if (!keys.length) { console.error('❌ Catalog is empty.'); process.exit(1); }

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'subjects'), { recursive: true });

  // ── index: deliberately terse, this file is on the critical path ──────────
  // k=key n=name c=credits s=sectionCount t=hasTamsSection v=unverified
  const index = [];
  const bySubject = {};
  const instructors = {};

  for (const key of keys) {
    const course = courses[key];
    const subject = subjectOf(key);
    const sections = course.sections || [];

    const row = { k: key, n: course.name || key, c: course.credits ?? 3, s: sections.length };
    if (sections.some(x => x.tamsDesignated || x.tamsOnly)) row.t = 1;
    if (course.verified === false) row.v = 1;
    index.push(row);

    (bySubject[subject] ||= {})[key] = course;

    for (const sec of sections) {
      const name = (sec.instructor || '').trim();
      if (!name || /^(staff|none|tba|tbd|tams staff)$/i.test(name)) continue;
      (instructors[name] ||= new Set()).add(key);
    }
  }

  let chunkBytes = 0;
  const subjectRows = [];
  for (const [subject, group] of Object.entries(bySubject).sort()) {
    const size = write(path.join(OUT, 'subjects', `${subject}.json`), group);
    chunkBytes += size;
    subjectRows.push({
      code: subject,
      courses: Object.keys(group).length,
      sections: Object.values(group).reduce((n, c) => n + (c.sections || []).length, 0),
      bytes: size,
    });
  }

  const indexBytes = write(path.join(OUT, 'index.json'), index);
  const instrBytes = write(path.join(OUT, 'instructors.json'),
    Object.fromEntries(Object.entries(instructors).map(([k, v]) => [k, [...v]])));
  const metaBytes = write(path.join(OUT, 'meta.json'), {
    generated: new Date().toISOString(),
    term: 'Fall 2026',
    strm: process.env.PS_STRM || '1268',
    courses: keys.length,
    sections: index.reduce((n, r) => n + r.s, 0),
    subjects: subjectRows.map(({ code, courses, sections }) => ({ code, courses, sections })),
  });

  const biggest = subjectRows.sort((a, b) => b.bytes - a.bytes).slice(0, 5);

  console.log(`✓ Catalog chunked → frontend/public/catalog/`);
  console.log(`  ${keys.length} courses · ${index.reduce((n, r) => n + r.s, 0)} sections · ${subjectRows.length} subjects\n`);
  console.log(`  index.json        ${kb(indexBytes)}   ← loaded on startup`);
  console.log(`  meta.json         ${kb(metaBytes)}`);
  console.log(`  instructors.json  ${kb(instrBytes)}   ← loaded lazily`);
  console.log(`  subjects/*.json   ${kb(chunkBytes)} total, fetched on demand`);
  console.log(`  largest chunks:   ${biggest.map(s => `${s.code} ${kb(s.bytes)}`).join(', ')}\n`);
})();
