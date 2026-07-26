// ═══════════════════════════════════════════════════════════════════════
// UNT Fall 2026 Class Scraper v7 — Works with the Fluid Class Search UI
//
// HOW TO USE:
//  1. my.unt.edu → Enrollment → Class Search and Enroll
//  2. Leave ALL fields blank, just click Search
//     (or search one subject at a time — see SUBJECTS list below)
//  3. Wait for results to load
//  4. F12 → Console → paste this → Enter
//
// The script clicks each course card, reads the sections table,
// then goes back and clicks the next card — fully automated.
// Takes ~5-10 minutes. DO NOT close the tab while it runs.
// ═══════════════════════════════════════════════════════════════════════

(async () => {

// ── Config ─────────────────────────────────────────────────────────────
// Only scrape these subjects (remove any you don't need)
const SUBJECTS_TO_SCRAPE = new Set([
  'MATH','CHEM','PHYS','BIOL','CSCE','ENGL',
  'HIST','PSCI','PSYC','ECON','PHIL','TAMS',
  'KINE','NRSC','BMEN','GOVT','MUSI','ART',
]);

// ── Helpers ─────────────────────────────────────────────────────────────
const sleep = ms => new Promise(r => setTimeout(r, ms));

function download(data, filename) {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'})),
    download: filename,
  });
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(a.href); }, 300);
}

function parseDays(s) {
  if (!s) return [];
  const s2 = s.toLowerCase();
  const d = [];
  if (s2.includes('monday'))    d.push('Monday');
  if (s2.includes('tuesday'))   d.push('Tuesday');
  if (s2.includes('wednesday')) d.push('Wednesday');
  if (s2.includes('thursday'))  d.push('Thursday');
  if (s2.includes('friday'))    d.push('Friday');
  return d;
}

function parseTime(s) {
  const m = (s||'').match(/(\d{1,2}):(\d{2})\s*([AP]M)/i);
  if (!m) return {h:0, m:0};
  let h = +m[1], mn = +m[2];
  if (m[3][0].toUpperCase()==='P' && h!==12) h += 12;
  if (m[3][0].toUpperCase()==='A' && h===12) h = 0;
  return {h, m: mn};
}

function cleanName(s) {
  if (!s || s === 'None') return 'Staff';
  s = s.replace(/\s+/g,' ').trim();
  if (s.length < 2) return 'Staff';
  if (s.includes(',')) {
    const [l, r] = s.split(',').map(x => x.trim());
    return `${(r||'').split(' ')[0]} ${l}`.trim();
  }
  return s;
}

// Wait for element, returns null if not found
function waitFor(sel, ms=6000, root=document) {
  return new Promise(res => {
    const found = root.querySelector(sel);
    if (found) return res(found);
    const ob = new MutationObserver(() => {
      const el = root.querySelector(sel);
      if (el) { ob.disconnect(); res(el); }
    });
    ob.observe(root.documentElement||root, {childList:true, subtree:true});
    setTimeout(() => { ob.disconnect(); res(null); }, ms);
  });
}

// ── Parse the section detail page ──────────────────────────────────────
// This is the page you see after clicking a course card.
// It shows "Option 1, Option 2..." rows with:
//   Section NNN - Class Nbr NNNNN | Meeting Dates | Days and Times | Room | Instructor | Seats
function parseSectionPage() {
  const sections = [];
  const pageText = document.body.innerText;

  // The section table rows contain "Section NNN - Class Nbr NNNNN"
  // We split by this pattern to get each option's block
  const sectionBlocks = pageText.split(/(?=Section \d{3}[A-Z]?\s*-\s*Class Nbr\s*\d{4,6})/i);

  for (const block of sectionBlocks) {
    // Extract section number and CRN
    const idM = block.match(/Section\s+(\d{3}[A-Z]?)\s*-\s*Class Nbr\s*(\d{4,6})/i);
    if (!idM) continue;
    const num = idM[1];
    const crn = idM[2];

    // Days and Times: "Monday Wednesday Friday\n9:05AM to 9:55AM"
    // or single day: "Tuesday Thursday\n9:00AM to 9:20AM"
    const daysM = block.match(/((?:Monday|Tuesday|Wednesday|Thursday|Friday)(?:\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday))*)/i);
    const timeM = block.match(/(\d{1,2}:\d{2}[AP]M)\s+to\s+(\d{1,2}:\d{2}[AP]M)/i);

    // Room: "PHYS 102", "WH 317", "BLB 225", "SAGE 355", etc.
    // But NOT "FRLD NNN" for Frisco or "INET" for online
    const roomM = block.match(/\b([A-Z]{2,6}\s+\d{3,4}[A-Z]?)\b/)
               || block.match(/\b(INET|Online)\b/i);

    // Instructor: "Barr,Alexander" or "None"
    // In the page text it appears as "Last,First" without space after comma sometimes
    const instrM = block.match(/([A-Z][a-z]+,\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
    const isNone = /\bNone\b/.test(block.slice(0, 300));

    // Seats: "Open Seats 48 of 48" or "Open Seats 72 of 72"
    const seatsM = block.match(/Open Seats?\s+(\d+)\s+of\s+(\d+)/i);
    const waitM  = block.match(/Wait List\s+(\d+)\s+of\s+(\d+)/i);

    const days = parseDays(daysM?.[1] || '');
    const st   = parseTime(timeM?.[1] || '');
    const et   = parseTime(timeM?.[2] || '');

    const roomText = roomM?.[1] || '';
    const isOnline = /inet|internet|online/i.test(roomText) || days.length === 0;
    const isHybrid = /hybrid/i.test(block);
    const type = isOnline ? 'online' : isHybrid ? 'hybrid' : 'inperson';

    sections.push({
      num, crn,
      instructor: isNone ? 'Staff' : cleanName(instrM?.[1] || 'Staff'),
      type,
      seats:    seatsM ? parseInt(seatsM[1]) : null,
      maxSeats: seatsM ? parseInt(seatsM[2]) : null,
      meetings: [{
        days:   isOnline ? [] : days,
        startH: st.h, startM: st.m,
        endH:   et.h, endM:   et.m,
        room:   isOnline ? 'Online' : (roomText || 'TBA'),
        component: 'Lecture',
      }],
    });
  }

  return sections;
}

// ── Get course info from the detail page header ─────────────────────────
function getCourseInfo() {
  const text = document.body.innerText;
  // Page title is typically "MATH 2700\nLinear Algebra and Vector Geometry"
  const keyM  = text.match(/^([A-Z]{2,6}\s+\d{3,4}[A-Z]?)\s*$/m);
  const nameM = text.match(/^([A-Z][A-Za-z][^\n]{3,60})\s*$/m);
  const credM = text.match(/(\d+(?:\.\d+)?)\s+(?:cr(?:edit)?s?|units?)/i);

  return {
    key:     keyM?.[1]?.trim()  || 'UNKNOWN',
    name:    nameM?.[1]?.trim() || 'Unknown Course',
    credits: parseFloat(credM?.[1]) || 3,
  };
}

// ── Get course cards from the search results page ───────────────────────
function getCourseCardsFromPage() {
  const cards = [];
  const text  = document.body.innerText;

  // Each card on the results page looks like:
  //   MATH 1710
  //   Calculus I
  //   7 Class Options Available   ← click arrow
  const cardRe = /([A-Z]{2,6}\s+\d{3,4}[A-Z]?)\n([^\n]+)\n(\d+)\s+Class Option/g;
  let m;
  while ((m = cardRe.exec(text)) !== null) {
    const subj = m[1].split(' ')[0];
    if (SUBJECTS_TO_SCRAPE.has(subj)) {
      cards.push({ key: m[1].trim(), name: m[2].trim(), optionCount: parseInt(m[3]) });
    }
  }
  return cards;
}

// ── Find clickable link for a course key ────────────────────────────────
function findCourseLink(courseKey) {
  // Find all links/buttons on the page that contain the course code
  const all = [...document.querySelectorAll('a, button, [role="link"], [onclick]')];
  for (const el of all) {
    const txt = (el.innerText || el.textContent || '').trim();
    if (txt === courseKey || txt.startsWith(courseKey)) return el;
  }
  // Try parent elements that contain the course code
  const spans = [...document.querySelectorAll('span, div')].filter(el => {
    const txt = (el.innerText || el.textContent || '').trim();
    return txt === courseKey;
  });
  if (spans.length > 0) {
    // Walk up to find a clickable ancestor
    let el = spans[0];
    while (el && el !== document.body) {
      if (el.tagName === 'A' || el.tagName === 'BUTTON' ||
          el.getAttribute('role') === 'link' || el.onclick) return el;
      el = el.parentElement;
    }
    // Click the span itself (PS often handles click events on child elements)
    return spans[0].closest('[class*="result"],[class*="row"],[class*="item"]') || spans[0];
  }
  return null;
}

// ── Find and click the back/breadcrumb button ───────────────────────────
async function goBack() {
  // Try browser back
  history.back();
  await sleep(2500);

  // Verify we're back on results
  const isResults = document.body.innerText.includes('Class Options Available') ||
                    document.body.innerText.includes('courses displayed');
  return isResults;
}

// ══════════════════════════════════════════════════════════════════════
// MAIN SCRAPING LOOP
// ══════════════════════════════════════════════════════════════════════

console.log('🦅 UNT Scraper v7');
console.log('URL:', location.href);

// Check we're on results page
const onResults = document.body.innerText.includes('Class Options Available') ||
                  document.body.innerText.includes('courses displayed') ||
                  document.body.innerText.includes('Class Search Results');

if (!onResults) {
  console.error('❌ Please navigate to the Class Search Results page first.');
  console.error('   Enrollment → Class Search and Enroll → search MATH → run script');
  return;
}

// Get all visible course cards
let cards = getCourseCardsFromPage();
console.log(`\nFound ${cards.length} course cards on current page:`);
cards.forEach(c => console.log(`  ${c.key}: ${c.name} (${c.optionCount} options)`));

if (cards.length === 0) {
  console.error('❌ No course cards found. Make sure search results are visible.');
  console.error('Page text:', document.body.innerText.slice(0,300));
  return;
}

const allCourses = {};
let totalSections = 0;

// Visit each course card
for (let i = 0; i < cards.length; i++) {
  const card = cards[i];
  console.log(`\n[${i+1}/${cards.length}] ${card.key}: ${card.name}`);

  // Find and click the link for this course
  const link = findCourseLink(card.key);
  if (!link) {
    console.log(`  ⚠ Could not find link for ${card.key} — skipping`);
    continue;
  }

  // Click it
  link.click();
  await sleep(2500);

  // Wait for section table to appear
  // The detail page has "Class Nbr" in it
  let attempts = 0;
  while (!document.body.innerText.includes('Class Nbr') && attempts < 10) {
    await sleep(500);
    attempts++;
  }

  if (!document.body.innerText.includes('Class Nbr')) {
    console.log(`  ⚠ Section page didn't load for ${card.key}`);
    await goBack();
    await sleep(1000);
    continue;
  }

  // Parse sections
  const sections = parseSectionPage();
  console.log(`  ✓ ${sections.length} sections found`);

  if (sections.length > 0) {
    const courseKey = card.key.toUpperCase().replace(/\s+/,' ').trim();
    allCourses[courseKey] = {
      name:     card.name,
      credits:  sections[0]?.credits || 3,
      verified: true,
      sections: sections.map(s => ({
        ...s,
        id: `${courseKey.replace(/\s+/g,'').toLowerCase()}-${s.crn}`,
      })),
    };
    totalSections += sections.length;
  }

  // Go back to results
  const backOk = await goBack();
  if (!backOk) {
    console.log('  ⚠ Could not go back — stopping');
    break;
  }

  // Refresh cards list (page may have re-rendered)
  const newCards = getCourseCardsFromPage();
  if (newCards.length > 0) cards = newCards;

  await sleep(300);
}

// ── Save results ─────────────────────────────────────────────────────
console.log(`\n✅ Done! ${Object.keys(allCourses).length} courses, ${totalSections} sections`);

if (totalSections === 0) {
  console.warn('⚠ No sections scraped.');
  console.warn('Try: click on one course card manually first, then run this script on that detail page.');
} else {
  download(allCourses, 'unt_fall2026_classes.json');
  console.log('📥 Downloaded unt_fall2026_classes.json');
  console.log('Copy to unt-scheduler/backend/ then run: node convert.js');
}

})();
