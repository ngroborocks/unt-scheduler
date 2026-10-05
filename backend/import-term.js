#!/usr/bin/env node
/**
 * Builds the site's course catalog from the term feed (vsb.untgrades.app).
 *
 *   node import-term.js                         download spring-2027 and build
 *   node import-term.js --file spring-2027.json  build from a file you already have
 *   node import-term.js --term fall-2027         a different term the feed publishes
 *   node import-term.js --force                  rebuild even if the feed hasn't changed
 *
 * Output is the same chunked catalog as before (frontend/public/catalog/), so the
 * app itself doesn't care where the data came from. That folder is committed to
 * GitHub, and the site is built from the copy in GitHub — the hosting build never
 * contacts the feed. Run this (or the "Update course data" GitHub Action) when you
 * want fresher data, then commit the result.
 *
 * If the feed hasn't changed since the last import, nothing is rewritten, so there
 * is nothing to commit. If the download fails, the existing catalog is left exactly
 * as it is.
 *
 * Uses only Node built-ins (Node 18+).
 */
const fs = require('fs');
const path = require('path');
const { buildCatalog } = require('./build-catalog');

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

const TERM = opt('term') || process.env.TERM_NAME || 'spring-2027';
const FILE = opt('file');
const URL  = process.env.TERM_URL || `https://vsb.untgrades.app/data/${TERM}.json`;
const COURSE_INFO = path.join(__dirname, 'course-info.json');
const RMP_FILE    = path.join(__dirname, '../frontend/public/rmp.json');
const CATALOG_INDEX = path.join(__dirname, 'catalog-index.json');            // course code -> full title
const ADAPTER     = path.join(__dirname, '../frontend/src/feedAdapter.js'); // shared with the browser
const CLASS_STATS = path.join(__dirname, '../frontend/src/classStats.js');  // class_stats.py, ported

// Parsing and cleanup live in frontend/src/feedAdapter.js, shared with the
// browser's "VSB (live)" data source so both always read the feed the same way.

// RMP names are stored "First Middle Last"; match feed names to them case-insensitively.
const rmpKeys = new Map(); // lowercase -> exact key in rmp.json
const canonicalName = name => rmpKeys.get(name.toLowerCase().replace(/\s+/g, ' ')) || name;

// ─── MAIN ────────────────────────────────────────────────────────────────────
// Returns { feed, raw } — the raw text is hashed to tell whether anything changed.
// (The feed's own updated_at isn't enough: its contents have changed without it.)
async function loadFeed() {
  let raw;
  if (FILE) {
    console.log(`Reading ${FILE}`);
    raw = fs.readFileSync(FILE, 'utf8');
  } else {
    console.log(`Downloading ${URL}`);
    const r = await fetch(URL, { signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    raw = await r.text();
  }
  return { feed: JSON.parse(raw), raw };
}

(async () => {
  let feed, raw;
  try {
    ({ feed, raw } = await loadFeed());
    if (!feed?.courses || !Object.keys(feed.courses).length) throw new Error('feed has no courses');
  } catch (e) {
    if (FILE) { console.error(`❌ Could not read ${FILE}: ${e.message}`); process.exit(1); }
    console.warn(`⚠ Could not get the term feed (${e.message}). Keeping the catalog already in the repo.`);
    process.exit(0);
  }

  // Skip the rebuild when nothing that feeds it has changed — the feed's contents,
  // the course titles/credits file, the ratings file, or this code.
  // That keeps "no new data" from turning into a pointless commit.
  const read = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
  const inputsHash = require('crypto').createHash('sha1')
    .update([TERM, raw, read(COURSE_INFO), read(RMP_FILE), read(CATALOG_INDEX), read(ADAPTER), read(CLASS_STATS),
             read(__filename), read(path.join(__dirname, 'build-catalog.js'))].join('\u0000'))
    .digest('hex').slice(0, 16);
  const META = path.join(__dirname, '../frontend/public/catalog/meta.json');
  const previous = (() => { try { return JSON.parse(read(META)); } catch { return {}; } })();
  if (!args.includes('--force') && previous.inputsHash === inputsHash) {
    console.log(`✓ Already up to date — the feed hasn't changed since the last import. Nothing to commit.`);
    process.exit(0);
  }

  const info = fs.existsSync(COURSE_INFO) ? JSON.parse(fs.readFileSync(COURSE_INFO, 'utf8')) : {};
  if (fs.existsSync(RMP_FILE)) {
    const rmp = JSON.parse(fs.readFileSync(RMP_FILE, 'utf8'));
    for (const name of Object.keys(rmp.ratings || rmp)) rmpKeys.set(name.toLowerCase().replace(/\s+/g, ' '), name);
  }

  const titles = fs.existsSync(CATALOG_INDEX) ? JSON.parse(fs.readFileSync(CATALOG_INDEX, 'utf8')) : {};
  const { adaptFeed } = await import(require('url').pathToFileURL(ADAPTER).href);
  const adapted = adaptFeed(feed, { titles, info, canonical: canonicalName });
  const { courses, termStart, termEnd } = adapted;
  const term = adapted.term || TERM;
  if (adapted.issues.length) {
    console.warn(`⚠ ${adapted.issues.length} value(s) couldn't be read and are shown as TBA instead, e.g.:`);
    for (const i of adapted.issues.slice(0, 5)) console.warn(`    ${i.course} §${i.section}: ${i.issue}`);
  }

  // Never publish a partial download. The scraper behind the feed has produced
  // partial files before, and with the daily refresh nobody is watching: a
  // sudden drop of more than 20% in sections keeps the current catalog and
  // fails loudly instead. (--allow-shrink if the drop is real, e.g. a new term.)
  const sectionTotal = Object.values(courses).reduce((n, c) => n + (c.sections || []).length, 0);
  if (!args.includes('--allow-shrink') && previous.termName === TERM && previous.sections &&
      sectionTotal < previous.sections * 0.8) {
    console.error(`❌ The feed has ${sectionTotal} sections, down from ${previous.sections} — that looks like a partial scrape.`);
    console.error('   Keeping the current catalog. Re-run with --allow-shrink if the drop is real.');
    process.exit(1);
  }

  // Class counts for the ticker, from the raw feed — class_stats.py's logic
  // (ported in frontend/src/classStats.js; tests/ checks the two agree).
  const { termStats } = await import(require('url').pathToFileURL(CLASS_STATS).href);
  const stats = termStats(feed);

  const result = buildCatalog(courses, {
    term,
    termName: TERM,
    termStart: termStart || null,
    termEnd: termEnd || null,
    source: 'vsb.untgrades.app',
    sourceUpdatedAt: feed.updated_at || null,
    stats,
    inputsHash,
    strm: undefined,
  });
  console.log(`  ${stats.classes.toLocaleString()} classes (${stats.options.toLocaleString()} enrollment options), ${stats.fullClasses} full, as of ${stats.updatedAt}`);

  const rated = new Set();
  for (const c of Object.values(courses)) for (const s of c.sections) if (rmpKeys.has(s.instructor.toLowerCase())) rated.add(s.instructor);
  console.log(`  ${term}: ${result.courses} courses with sections, term ${termStart} → ${termEnd}`);
  console.log(`  ${rated.size} instructors already have baked ratings (run "npm run ratings" to look up the rest)`);
})().catch(e => { console.error(`❌ ${e.stack || e.message}`); process.exit(1); });
