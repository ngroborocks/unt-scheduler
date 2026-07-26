#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════
 *  UNT Fall 2026 Class Scraper
 *  Run this on YOUR machine (not the Claude environment)
 * ═══════════════════════════════════════════════════════
 *
 * SETUP:
 *   cd backend
 *   npm install   (installs axios, which you already have)
 *
 * GET YOUR COOKIE:
 *   1. Open https://my.unt.edu in Chrome and log in
 *   2. Open DevTools (F12) → Network tab
 *   3. Navigate to Enrollment → Class Search
 *   4. Click any request in the Network list
 *   5. In Request Headers, find the "cookie:" line
 *   6. Copy the ENTIRE value (it's very long, that's normal)
 *
 * RUN:
 *   UNT_COOKIE="paste_your_cookie_here" node scrape.js
 *
 *   Or create a .env file with:  UNT_COOKIE=paste_here
 *   Then run:  node scrape.js
 *
 * OUTPUT:
 *   scraped_raw.json       — raw API responses
 *   scraped_sections.json  — cleaned, ready for courseData.js
 */

require('dotenv').config();
const axios = require('axios');
const fs    = require('fs');
const path  = require('path');

// ─── CONFIG ──────────────────────────────────────────────────────────────────
const COOKIE      = process.env.UNT_COOKIE || '';
const STRM        = '1268';   // PeopleSoft Fall 2026
const VSB_TERM    = '202640'; // Banner Fall 2026
const INSTITUTION = 'NT752';
const ACAD_CAREER = 'UGRD';

// All subjects to scrape — add/remove as needed
const SUBJECTS = [
  'MATH','CHEM','PHYS','BIOL','CSCE','ENGL',
  'HIST','PSCI','PSYC','ECON','PHIL','TAMS',
  'KINE','MUSI','ART','BMEN','CHEM','NRSC',
];

// ─── HTTP HELPERS ─────────────────────────────────────────────────────────────
const psHeaders = {
  'Cookie':       COOKIE,
  'User-Agent':   'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124',
  'Accept':       'text/html,application/xhtml+xml,application/json,*/*',
  'Referer':      'https://my.unt.edu/',
  'Content-Type': 'application/x-www-form-urlencoded',
};
const vsbHeaders = {
  'Cookie':     COOKIE,
  'User-Agent': 'Mozilla/5.0',
  'Referer':    'https://vsb.unt.edu/',
  'Accept':     'application/json',
};

async function psPost(portal, body) {
  const url = `https://my.unt.edu/psc/${portal}/EMPLOYEE/SA/s/WEBLIB_SSR_CLSRCH.SSR_CLSRCH_MAIN.FieldFormula.IScript_ClassSearch`;
  const params = new URLSearchParams({ INSTITUTION, STRM, ACAD_CAREER, ...body, ICAction:'SSR_PB_CLASS_SRCH', ICStateNum:'1' });
  const r = await axios.post(url, params.toString(), { headers: psHeaders, timeout: 20000 });
  return r.data;
}

async function vsbGet(subject, course = '') {
  const url = course
    ? `https://vsb.unt.edu/BANNERDATA/unt/getSchedule?term=${VSB_TERM}&subject=${subject}&course=${course}`
    : `https://vsb.unt.edu/BANNERDATA/unt/getSearchData?term=${VSB_TERM}&subject=${subject}`;
  const r = await axios.get(url, { headers: vsbHeaders, timeout: 15000 });
  return r.data;
}

// ─── PARSERS ─────────────────────────────────────────────────────────────────
function dayFull(code) {
  const m = { M:'Monday',T:'Tuesday',W:'Wednesday',R:'Thursday',F:'Friday' };
  return m[code] || null;
}

function parseBannerSections(raw, subject, courseNum) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : raw.sections || raw.data || [];
  return list.map(s => {
    const meetings = s.meetingsFaculty || s.meetings || [];
    const mt = meetings[0]?.meetingTime || meetings[0] || {};
    const days = [];
    if (mt.monday)    days.push('Monday');
    if (mt.tuesday)   days.push('Tuesday');
    if (mt.wednesday) days.push('Wednesday');
    if (mt.thursday)  days.push('Thursday');
    if (mt.friday)    days.push('Friday');
    const startH = mt.beginTime ? Math.floor(parseInt(mt.beginTime)/100) : 0;
    const startM = mt.beginTime ? parseInt(mt.beginTime)%100 : 0;
    const endH   = mt.endTime   ? Math.floor(parseInt(mt.endTime)/100)   : 0;
    const endM   = mt.endTime   ? parseInt(mt.endTime)%100   : 0;
    // Instructor: Banner gives "LAST, FIRST M."
    let instr = s.faculty?.[0]?.displayName || meetings[0]?.faculty?.[0]?.displayName || 'Staff';
    if (instr.includes(',')) {
      const [last, rest] = instr.split(',').map(x=>x.trim());
      const first = (rest||'').split(' ')[0] || '';
      instr = `${first} ${last}`.trim();
    }
    const type = s.instructionalMethod === 'WEB' ? 'online'
               : s.instructionalMethod === 'HYB' ? 'hybrid' : 'inperson';
    return {
      num:    s.sequenceNumber || '?',
      crn:    String(s.courseReferenceNumber || ''),
      instructor: instr,
      type,
      seats:    s.seatsAvailable ?? null,
      maxSeats: s.maximumEnrollment || null,
      credits:  s.creditHours || s.creditHourHigh || 3,
      title:    s.courseTitle || `${subject} ${courseNum}`,
      meetings: [{
        days, startH, startM, endH, endM,
        room: `${s.building||''} ${s.roomNumber||''}`.trim() || (type==='online'?'Online':'TBA'),
        component: 'Lecture',
      }],
    };
  }).filter(s => s.crn);
}

// Parse PeopleSoft HTML to extract section data
function parsePSHtml(html, subject) {
  const sections = [];
  if (!html || html.includes('You must have cookies') || html.length < 200) return sections;
  
  // Look for class numbers — PS always shows them prominently
  const classNbrRe = /(?:Class Nbr|CLASS_NBR)[^\d]*(\d{4,6})/gi;
  const secRe      = /(?:Section|CLASS_SECTION)[^\w]*([0-9A-Z]{3,6})/gi;
  const instrRe    = /(?:Instructor|INSTR)[^<>]{0,30}>\s*([A-Z][a-z]+(?:,?\s+[A-Z][a-z]+){1,3})/gi;
  const timeRe     = /(\d{1,2}:\d{2}[AP]M)\s*[-–]\s*(\d{1,2}:\d{2}[AP]M)/gi;
  const dayRe      = /(Monday(?:\s+\w+day)*|Tuesday(?:\s+\w+day)*|Wednesday(?:\s*\w*day)*|Thursday(?:\s*\w*day)*|Friday)/gi;

  const cnbrs   = [...html.matchAll(classNbrRe)].map(m => m[1]);
  const secNums = [...html.matchAll(secRe)].map(m => m[1]);
  const instrs  = [...html.matchAll(instrRe)].map(m => m[1].replace(/\s+/g,' ').trim());
  const times   = [...html.matchAll(timeRe)];
  const days    = [...html.matchAll(dayRe)].map(m => m[1]);

  cnbrs.forEach((crn, i) => {
    let startH=0,startM=0,endH=0,endM=0;
    if (times[i]) {
      const st = parse12(times[i][1]);
      const et = parse12(times[i][2]);
      startH=st.h; startM=st.m; endH=et.h; endM=et.m;
    }
    const sdays = parseDayStr(days[i]||'');
    sections.push({
      num:    secNums[i] || String(i+1).padStart(3,'0'),
      crn,
      instructor: cleanInstr(instrs[i] || 'Staff'),
      type:   'inperson',
      seats:  null, maxSeats: null, credits: 3,
      title:  `${subject} ${crn}`,
      meetings:[{ days:sdays, startH, startM, endH, endM, room:'TBD', component:'Lecture' }],
    });
  });
  return sections;
}

function parse12(str) {
  const m = str.match(/(\d+):(\d+)\s*([AP]M)/i);
  if (!m) return {h:0,m:0};
  let h=parseInt(m[1]),min=parseInt(m[2]);
  if (m[3].toUpperCase()==='PM'&&h!==12) h+=12;
  if (m[3].toUpperCase()==='AM'&&h===12) h=0;
  return {h,m:min};
}
function parseDayStr(str) {
  if (!str) return [];
  const s=str.toLowerCase();
  const d=[];
  if (/monday|^m\b/i.test(s))d.push('Monday');
  if (/tuesday|^t\b(?!h)/i.test(s))d.push('Tuesday');
  if (/wednesday|^w\b/i.test(s))d.push('Wednesday');
  if (/thursday|^(r|th)\b/i.test(s))d.push('Thursday');
  if (/friday|^f\b/i.test(s))d.push('Friday');
  return [...new Set(d)];
}
function cleanInstr(name) {
  if (!name) return 'Staff';
  if (name.includes(',')) {
    const [l,r]= name.split(',').map(x=>x.trim());
    return `${(r||'').split(' ')[0]} ${l}`.trim();
  }
  return name;
}

// ─── MAIN ────────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n🦅 UNT Fall 2026 Class Scraper');
  console.log(`   STRM: ${STRM} | Cookie: ${COOKIE ? 'SET ✓' : 'NOT SET — will try guest portal only'}`);
  console.log(`   Subjects: ${SUBJECTS.join(', ')}\n`);

  const allData  = {};    // subject → array of section objects
  const rawData  = {};    // for debugging

  for (const subject of SUBJECTS) {
    process.stdout.write(`  ${subject.padEnd(6)}: `);
    let sections = [];
    let source = '';

    // ── Try VSB Banner endpoint (often works without cookie) ────────────────
    try {
      const vsbRaw = await vsbGet(subject);
      // VSB returns an array of courses, each with sections
      if (Array.isArray(vsbRaw) && vsbRaw.length) {
        // Each item is a course; drill into its sections
        for (const course of vsbRaw) {
          const courseNum = course.courseNumber || course.catalog_nbr || '';
          const parsed = parseBannerSections(course.sections || course, subject, courseNum);
          sections.push(...parsed.map(s => ({ ...s, course: courseNum, subject })));
        }
        source = 'vsb';
      } else if (vsbRaw && typeof vsbRaw === 'object') {
        const parsed = parseBannerSections(vsbRaw, subject, '');
        sections.push(...parsed.map(s => ({ ...s, subject })));
        source = 'vsb';
      }
    } catch(e) { /* VSB unavailable */ }

    // ── Try PeopleSoft guest portal (ps_68) ─────────────────────────────────
    if (!sections.length || source !== 'vsb') {
      try {
        const html = await psPost('ps_68', { SUBJECT: subject, SSR_OPEN_ONLY: 'N' });
        const parsed = parsePSHtml(html, subject);
        if (parsed.length) { sections = parsed.map(s=>({...s,subject})); source = 'ps_68'; }
        rawData[subject] = { source:'ps_68', size: (html||'').length, preview: (html||'').slice(0,300) };
      } catch(e) { /* guest unavailable */ }
    }

    // ── Try authenticated portals ───────────────────────────────────────────
    if (COOKIE && !sections.length) {
      for (const portal of ['ps','ps_34']) {
        try {
          const html = await psPost(portal, { SUBJECT: subject });
          const parsed = parsePSHtml(html, subject);
          if (parsed.length) {
            sections = parsed.map(s=>({...s,subject}));
            source = portal;
            break;
          }
          rawData[subject] = { source:portal, size:(html||'').length, preview:(html||'').slice(0,300) };
        } catch(e) {}
      }
    }

    allData[subject] = sections;
    console.log(`${sections.length} sections [${source||'none'}]`);

    await new Promise(r => setTimeout(r, 400)); // rate limit
  }

  // ── Write raw sections JSON ───────────────────────────────────────────────
  fs.writeFileSync('scraped_sections.json', JSON.stringify(allData, null, 2));
  const total = Object.values(allData).reduce((s,a)=>s+a.length,0);
  console.log(`\n✓ Saved scraped_sections.json — ${total} total sections`);
  
  // ── Convert to courseData.js format ──────────────────────────────────────
  const courseMap = {};
  for (const [subject, sections] of Object.entries(allData)) {
    for (const sec of sections) {
      const key = `${subject} ${sec.course || sec.crn}`.trim();
      if (!courseMap[key]) {
        courseMap[key] = { name: sec.title||key, credits: sec.credits||3, verified: true, sections: [] };
      }
      // Deduplicate by CRN
      if (!courseMap[key].sections.find(s => s.crn === sec.crn)) {
        courseMap[key].sections.push({
          id:         `${subject.toLowerCase()}${sec.course||sec.crn}-${sec.crn}`,
          num:        sec.num,
          crn:        sec.crn,
          instructor: sec.instructor,
          type:       sec.type,
          seats:      sec.seats,
          maxSeats:   sec.maxSeats,
          meetings:   sec.meetings,
        });
      }
    }
  }

  // ── Write courseData.js ───────────────────────────────────────────────────
  const jsContent = `// Auto-generated by scrape.js — ${new Date().toISOString()}
// ${total} sections from UNT Fall 2026 (STRM=${STRM})

export const DAY_TO_KEY = {
  Monday:'M', Tuesday:'T', Wednesday:'W', Thursday:'R', Friday:'F',
};

export const REAL_COURSES = ${JSON.stringify(courseMap, null, 2)};

export function lookupCourse(key) {
  return REAL_COURSES[key.trim().toUpperCase()] || null;
}
export function searchCourses(query) {
  const q = query.trim().toUpperCase();
  return Object.entries(REAL_COURSES)
    .filter(([k,v]) => k.includes(q) || v.name.toUpperCase().includes(q))
    .map(([k,v]) => ({ key:k, name:v.name, credits:v.credits, verified:v.verified!==false }))
    .slice(0,10);
}
export function fmtTime(h, m) {
  if (!h && !m) return '';
  const ap = h >= 12 ? 'PM' : 'AM';
  const hh = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return \`\${hh}:\${m < 10 ? '0' : ''}\${m}\${ap}\`;
}
`;

  fs.writeFileSync('../frontend/src/courseData.generated.js', jsContent);
  console.log(`✓ Saved frontend/src/courseData.generated.js — ${Object.keys(courseMap).length} courses`);
  console.log('\nNext step: rename courseData.generated.js to courseData.js to use the scraped data');
}

main().catch(e => {
  console.error('Fatal error:', e.message);
  process.exit(1);
});
