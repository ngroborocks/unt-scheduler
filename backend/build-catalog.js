#!/usr/bin/env node
/**
 * Splits the catalog into chunks the browser can load on demand.
 *
 *   node build-catalog.js          (legacy: reads frontend/src/courseData.js)
 *
 * The normal path is now `node import-term.js`, which builds the catalog
 * straight from the term feed and calls buildCatalog() below.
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
const zlib = require('zlib');

const SRC = path.join(__dirname, '../frontend/src/courseData.js');
const OUT = path.join(__dirname, '../frontend/public/catalog');

function subjectOf(key) { return key.split(' ')[0]; }

function write(file, data) {
  const text = JSON.stringify(data);
  fs.writeFileSync(file, text);
  return { bytes: Buffer.byteLength(text), gzip: zlib.gzipSync(text).length };
}

function kb(bytes) { return `${(bytes / 1024).toFixed(1)} kB`; }

/**
 * Writes the chunked catalog for `courses` ({ "MATH 1710": { name, credits, sections } }).
 * `meta` is merged into meta.json (term label, term dates, data source…).
 */
function buildCatalog(courses, meta = {}, { quiet = false } = {}) {
  const keys = Object.keys(courses).sort();
  if (!keys.length) throw new Error('Catalog is empty.');

  // Write into a temp dir and swap it in at the end, so a crash halfway never
  // leaves the site with half a catalog.
  const TMP = OUT + '.tmp';
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(path.join(TMP, 'subjects'), { recursive: true });

  // ── index: deliberately terse, this file is on the critical path ──────────
  // k=key n=name c=credits (null = unknown) s=sectionCount t=hasTamsSection v=unverified e=creditsEstimated
  const index = [];
  const bySubject = {};
  const instructors = {};

  for (const key of keys) {
    const course = courses[key];
    const subject = subjectOf(key);
    const sections = course.sections || [];

    const row = { k: key, n: course.name || key, c: course.credits ?? null, s: sections.length };
    if (sections.some(x => x.tamsDesignated || x.tamsOnly)) row.t = 1;
    if (course.verified === false) row.v = 1;
    if (course.creditsEstimated) row.e = 1; // credits is an estimate (lab courses), not official
    index.push(row);

    (bySubject[subject] ||= {})[key] = course;

    for (const sec of sections) {
      const names = [sec.instructor, ...(sec.coInstructors || [])];
      for (const raw of names) {
        const name = (raw || '').trim();
        if (!name || /^(staff|none|tba|tbd|tams staff)$/i.test(name)) continue;
        (instructors[name] ||= new Set()).add(key);
      }
    }
  }

  let chunkBytes = 0, chunkGzip = 0;
  const subjectRows = [];
  for (const [subject, group] of Object.entries(bySubject).sort()) {
    const size = write(path.join(TMP, 'subjects', `${subject}.json`), group);
    chunkBytes += size.bytes; chunkGzip += size.gzip;
    subjectRows.push({
      code: subject,
      courses: Object.keys(group).length,
      sections: Object.values(group).reduce((n, c) => n + (c.sections || []).length, 0),
      ...size,
    });
  }

  const sectionCount = index.reduce((n, r) => n + r.s, 0);
  const indexSize = write(path.join(TMP, 'index.json'), index);
  const instrSize = write(path.join(TMP, 'instructors.json'),
    Object.fromEntries(Object.entries(instructors).map(([k, v]) => [k, [...v]])));
  const metaSize = write(path.join(TMP, 'meta.json'), {
    generated: new Date().toISOString(),
    term: 'Fall 2026',
    strm: process.env.PS_STRM || '1268',
    ...meta,
    courses: keys.length,
    sections: sectionCount,
    subjects: subjectRows.map(({ code, courses, sections }) => ({ code, courses, sections })),
  });

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.renameSync(TMP, OUT);

  const biggest = [...subjectRows].sort((a, b) => b.bytes - a.bytes).slice(0, 5);
  if (!quiet) {
    console.log(`✓ Catalog chunked → frontend/public/catalog/`);
    console.log(`  ${keys.length} courses · ${sectionCount} sections · ${subjectRows.length} subjects\n`);
    console.log(`  index.json        ${kb(indexSize.bytes)} (${kb(indexSize.gzip)} gzipped)   ← loaded on startup`);
    console.log(`  meta.json         ${kb(metaSize.bytes)}`);
    console.log(`  instructors.json  ${kb(instrSize.bytes)} (${kb(instrSize.gzip)} gzipped)   ← loaded lazily`);
    console.log(`  subjects/*.json   ${kb(chunkBytes)} total (${kb(chunkGzip)} gzipped), fetched one subject at a time`);
    console.log(`  largest chunks:   ${biggest.map(s => `${s.code} ${kb(s.gzip)} gz`).join(', ')}\n`);
  }
  return { courses: keys.length, sections: sectionCount, subjects: subjectRows.length, index: indexSize, biggest };
}

module.exports = { buildCatalog };

// ── Legacy CLI: build from courseData.js ────────────────────────────────────
if (require.main === module) {
  (async () => {
    if (!fs.existsSync(SRC)) {
      console.error(`❌ ${SRC} not found — use "npm run term" to build from the term feed.`);
      process.exit(1);
    }
    const mod = await import('file://' + SRC.replace(/\\/g, '/') + '?t=' + Date.now());
    buildCatalog(mod.REAL_COURSES || {});
  })().catch(e => { console.error(`❌ ${e.message}`); process.exit(1); });
}
