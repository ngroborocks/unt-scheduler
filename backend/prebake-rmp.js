#!/usr/bin/env node
/**
 * Resolves every instructor in the catalog against Rate My Professor once and
 * writes frontend/public/rmp.json.
 *
 *   node prebake-rmp.js            # only look up names not already baked
 *   node prebake-rmp.js --refresh  # re-look-up everything
 *
 * Why bake instead of fetching live:
 *   - Ratings barely move inside a semester, so a live lookup per professor per
 *     student is a lot of work to arrive at yesterday's answer.
 *   - On registration morning every student opens the app at once. Live lookups
 *     mean a burst of RMP traffic that will get throttled exactly when it
 *     matters, and each student waits on a round trip before ratings appear.
 *   - Serverless hosting throws away the disk cache between invocations, so
 *     "cache it on the server" doesn't hold there.
 *
 * With the bake, ratings render on first paint with zero requests. Anyone
 * missing (a late instructor change) still falls back to the live proxy.
 *
 * Re-run this whenever the catalog changes. It's incremental by default.
 */
const fs   = require('fs');
const path = require('path');
const { lookupProfessor } = require('./rmp.js');

const SRC = path.join(__dirname, '../frontend/src/courseData.js');
const OUT = path.join(__dirname, '../frontend/public/rmp.json');

const SKIP = /^(staff|none|tba|tbd|tams staff)$/i;

(async () => {
  const refresh = process.argv.includes('--refresh');

  if (!fs.existsSync(SRC)) {
    console.error(`❌ ${SRC} not found — run convert.js first.`);
    process.exit(1);
  }

  const mod = await import('file://' + SRC.replace(/\\/g, '/') + '?t=' + Date.now());
  const courses = mod.REAL_COURSES || {};

  const names = new Set();
  for (const course of Object.values(courses)) {
    for (const sec of course.sections || []) {
      const n = (sec.instructor || '').trim();
      if (n && !SKIP.test(n)) names.add(n);
    }
  }

  let existing = {};
  if (!refresh && fs.existsSync(OUT)) {
    try { existing = JSON.parse(fs.readFileSync(OUT, 'utf8')).ratings || {}; } catch {}
  }

  const todo = [...names].filter(n => refresh || existing[n] === undefined);
  console.log(`${names.size} instructors in catalog · ${todo.length} to look up${refresh ? ' (refresh)' : ''}\n`);

  const ratings = { ...existing };
  let found = 0, missing = 0, done = 0;

  // rmp.js already caps concurrency and paces requests; just await them all.
  await Promise.all(todo.map(async name => {
    const rmp = await lookupProfessor(name);
    ratings[name] = rmp;
    if (rmp) found++; else missing++;
    if (++done % 25 === 0) console.log(`  … ${done}/${todo.length}`);
  }));

  // Drop anyone no longer teaching so the file doesn't grow forever.
  for (const name of Object.keys(ratings)) if (!names.has(name)) delete ratings[name];

  const rated = Object.values(ratings).filter(Boolean).length;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({
    generated: new Date().toISOString(),
    instructors: Object.keys(ratings).length,
    rated,
    ratings,
  }));

  const size = fs.statSync(OUT).size;
  console.log(`\n✓ ${found} new match${found === 1 ? '' : 'es'}, ${missing} with no RMP page`);
  console.log(`✓ ${rated}/${Object.keys(ratings).length} instructors rated`);
  console.log(`✓ Wrote frontend/public/rmp.json (${(size / 1024).toFixed(1)} kB)\n`);
})();
