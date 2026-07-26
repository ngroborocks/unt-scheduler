#!/usr/bin/env node
/**
 * UNT Fall 2026 Class Scraper — v3
 * No npm needed. Run: node scrape-now.js
 */
const https    = require('https');
const http     = require('http');
const fs       = require('fs');
const path     = require('path');
const readline = require('readline');

// ─── Cookie prompt ────────────────────────────────────────────────────────────
function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(r => rl.question(q, a => { rl.close(); r(a); }));
}

async function getCookie() {
  const cookieFile = path.join(__dirname, '.cookie');
  if (fs.existsSync(cookieFile)) {
    const saved = fs.readFileSync(cookieFile, 'utf8').trim();
    if (saved.length > 100) {
      const ans = await ask(`\nFound saved cookie (${saved.length} chars). Use it? (y/n): `);
      if (ans.trim().toLowerCase() !== 'n') return saved;
    }
  }
  console.log('\n─── HOW TO GET YOUR COOKIE ───────────────────────────────────');
  console.log('1. Open Chrome → my.unt.edu → log in');
  console.log('2. Click "Enrollment" → "Class Search and Enroll"');
  console.log('3. Search for any class (e.g. MATH 1710)');
  console.log('4. Press F12 → Network tab → press F5 to reload');
  console.log('5. Click any request in the list');
  console.log('6. In the right panel → Headers → scroll to "Request Headers"');
  console.log('7. Find "cookie:" → right-click → Copy value');
  console.log('──────────────────────────────────────────────────────────────\n');
  const cookie = (await ask('Paste cookie here then press Enter:\n> ')).trim();
  if (cookie.length < 100) { console.log('Too short — try again.'); process.exit(1); }
  fs.writeFileSync(cookieFile, cookie);
  console.log(`✓ Saved (${cookie.length} chars)\n`);
  return cookie;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─── Detect portal from cookie ────────────────────────────────────────────────
function detectPortal(cookie) {
  // PS_LASTSITE tells us exactly which portal the user was on
  const m = cookie.match(/PS_LASTSITE=https?:\/\/my\.unt\.edu\/psp\/(ps[^\/;]+)\//);
  if (m) return m[1];
  // psback also contains portal info
  const m2 = cookie.match(/psback[^p]*psc\/(ps[_\d]+)\/EMPLOYEE/);
  if (m2) return m2[1];
  return null;
}

// ─── HTTP with redirect following ─────────────────────────────────────────────
function request(cookie, method, hostname, urlPath, body, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) return reject(new Error('too many redirects'));
    const buf = body ? Buffer.from(body) : null;
    const headers = {
      Cookie: cookie,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124',
      Accept: 'text/html,application/xhtml+xml,application/json,*/*',
      'Accept-Language': 'en-US,en;q=0.9',
      Referer: `https://my.unt.edu/`,
      ...(buf ? {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': buf.length,
      } : {}),
    };
    const lib = hostname.includes('https') || !hostname.startsWith('http') ? https : http;
    const req = lib.request({ hostname, path: urlPath, method, headers }, res => {
      // Follow redirects
      if ((res.statusCode === 301 || res.statusCode === 302 || res.statusCode === 303) && res.headers.location) {
        const loc = res.headers.location;
        // Consume body to free socket
        res.resume();
        try {
          const redirectUrl = loc.startsWith('http') ? new URL(loc) : new URL(loc, `https://${hostname}`);
          request(cookie, 'GET', redirectUrl.hostname, redirectUrl.pathname + redirectUrl.search, null, redirectCount + 1)
            .then(resolve).catch(reject);
        } catch(e) { reject(e); }
        return;
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8'), headers: res.headers }));
    });
    req.on('error', reject);
    req.setTimeout(25000, () => { req.destroy(); reject(new Error('timeout')); });
    if (buf) req.write(buf);
    req.end();
  });
}

// ─── Build all candidate endpoints ────────────────────────────────────────────
// PeopleSoft has several different URL patterns — we try them all
function buildEndpoints(portal) {
  const candidates = [];

  // Pattern 1: IScript class search (most common for Fluid)
  const iScriptPath = `/psc/${portal}/EMPLOYEE/SA/s/WEBLIB_SSR_CLSRCH.SSR_CLSRCH_MAIN.FieldFormula.IScript_ClassSearch`;
  candidates.push({ name: `IScript/${portal}`, method: 'POST', path: iScriptPath });

  // Pattern 2: Component-based class search
  const compPath = `/psc/${portal}/EMPLOYEE/SA/c/SSR_STUDENT_FL.SSR_MD_SP_FL.GBL`;
  candidates.push({ name: `Component/${portal}`, method: 'GET', path: compPath + '?Action=U&MD=Y&GMenu=SSR_STUDENT_FL&GComp=SSR_START_PAGE_FL&GPage=SSR_START_PAGE_FL&scname=CS_SSR_MANAGE_CLASSES_NAV&Page=SSR_CS_WRAP_FL&Action=U' });

  // Pattern 3: psp (not psc) portal
  const pspPath = `/psp/${portal}/EMPLOYEE/SA/s/WEBLIB_SSR_CLSRCH.SSR_CLSRCH_MAIN.FieldFormula.IScript_ClassSearch`;
  candidates.push({ name: `psp-IScript/${portal}`, method: 'POST', path: pspPath });

  // Pattern 4: different IScript name
  const altPath = `/psc/${portal}/EMPLOYEE/SA/s/WEBLIB_HCX_GN.H_MANAGER.FieldFormula.IScript_Main`;
  candidates.push({ name: `HCX/${portal}`, method: 'GET', path: altPath + `?cmd=start&page=SSR_CS_WRAP_FL&Action=U&STRM=1268&INSTITUTION=NT752` });

  return candidates;
}

function makeBody(subject) {
  return new URLSearchParams({
    INSTITUTION: 'NT752',
    STRM: '1268',
    ACAD_CAREER: 'UGRD',
    SUBJECT: subject,
    CATALOG_NBR: '',
    SSR_OPEN_ONLY: 'N',
    SSR_EXACT_MATCH1: 'E',
    ICAction: 'SSR_PB_CLASS_SRCH',
    ICStateNum: '1',
    ICType: 'Panel',
    ICElementNum: '0',
    ICXPos: '0', ICYPos: '0',
    ResponsetoDiff: '%2C',
  }).toString();
}

function isLoginPage(html) {
  if (!html || html.length < 500) return true;
  return html.includes('signon') || html.includes('SignIn') ||
    (html.includes('PS_TOKEN') && !html.includes('CLASS_NBR') && html.length < 10000);
}

function hasClassData(html) {
  return html && (
    html.includes('CLASS_NBR') ||
    html.includes('SSR_CLSRSLT') ||
    html.includes('Class Nbr') ||
    html.includes('CRSENAME')
  );
}

// ─── PARSE ────────────────────────────────────────────────────────────────────
function parseDays(str) {
  if (!str) return [];
  const s = str.toLowerCase();
  const d = [];
  if (/monday/.test(s))    d.push('Monday');
  if (/tuesday/.test(s))   d.push('Tuesday');
  if (/wednesday/.test(s)) d.push('Wednesday');
  if (/thursday/.test(s))  d.push('Thursday');
  if (/friday/.test(s))    d.push('Friday');
  return d;
}

function parseTime(str) {
  const m = (str||'').match(/(\d{1,2}):(\d{2})\s*([AP]M)/i);
  if (!m) return { h:0, m:0 };
  let h = parseInt(m[1]), mn = parseInt(m[2]);
  if (m[3].toUpperCase()==='PM' && h!==12) h+=12;
  if (m[3].toUpperCase()==='AM' && h===12) h=0;
  return { h, m: mn };
}

function cleanName(raw) {
  if (!raw || /staff|tbd|\?/i.test(raw)) return 'Staff';
  raw = raw.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
  if (raw.includes(',')) {
    const [last, rest] = raw.split(',').map(x=>x.trim());
    const first = (rest||'').split(' ')[0]||'';
    return `${first} ${last}`.trim();
  }
  return raw;
}

function parseHTML(html, subject) {
  const courses = {};
  if (isLoginPage(html)) return { _loginRequired: true };

  // PeopleSoft Fluid results: each section is in a row div
  // Key element IDs we look for:
  //   SSR_CLSRSLT_WRK_CLASS_NBR$row$N   → CRN
  //   SSR_CLSRSLT_WRK_CLASS_SECTION$row$N → section number
  //   SSR_CLSRSLT_WRK_CRSENAME$N         → "MATH 2700 - Linear Algebra"
  //   INSTR_DISPLAY_NAME$N               → instructor
  //   MTG_DAYS_LONG$row$N                → "Monday Wednesday Friday"
  //   MTG_TIME$row$N                     → "9:05AM - 9:55AM"
  //   MTG_LOC_LONG$row$N                 → "WH 317"
  //   MTG_ENRL_STATUS$row$N              → "Open"

  // Split on CLASS_NBR spans — each is one section
  const crnRe = /id="[^"]*CLASS_NBR\$[^"]*"\s*[^>]*>(\d{4,6})<\/span>/gi;
  let m;
  const crnPositions = [];
  while ((m = crnRe.exec(html)) !== null) {
    crnPositions.push({ crn: m[1], pos: m.index });
  }

  for (let i = 0; i < crnPositions.length; i++) {
    const { crn, pos } = crnPositions[i];
    const nextPos = crnPositions[i+1]?.pos || html.length;
    const block = html.slice(Math.max(0, pos - 3000), nextPos); // look back for context + forward

    // Section number
    const secM = block.match(/CLASS_SECTION[^>]*>(\d{3}[A-Z]?)<\/span>/i);
    const num  = secM?.[1] || '?';

    // Course key from CRSENAME
    const nameM = block.match(/CRSENAME[^>]*>([^<]+)<\/span>/i)
               || block.match(new RegExp(`(${subject}\\s+\\d+[A-Z]?)\\s*[-–]\\s*([^<]{3,60})`, 'i'));
    let courseKey = `${subject} ???`;
    let courseName = courseKey;
    if (nameM) {
      const full = nameM[1].trim();
      const dashIdx = full.indexOf(' - ');
      if (dashIdx > -1) {
        courseKey  = full.slice(0, dashIdx).trim().toUpperCase();
        courseName = full.slice(dashIdx + 3).trim();
      } else {
        const ckM = full.match(new RegExp(`(${subject}\\s*\\d+[A-Z]?)`, 'i'));
        courseKey  = ckM ? ckM[1].toUpperCase().replace(/\s+/,' ').trim() : full.slice(0,12);
        courseName = full;
      }
    }

    // Days
    const daysM = block.match(/MTG_DAYS_LONG[^>]*>([^<]+)<\/span>/i)
               || block.match(/PSXLATITEM_XLATLONGNAME[^>]*>([^<]+)<\/span>/i);
    const days  = parseDays(daysM?.[1] || '');

    // Time
    const timeM = block.match(/MTG_TIME[^>]*>([^<]+)<\/span>/i);
    const tStr  = timeM?.[1]?.trim() || '';
    const [t1, t2] = tStr.split(/\s*[-–]\s*/);
    const st = parseTime(t1), et = parseTime(t2||'');

    // Room
    const roomM = block.match(/MTG_LOC_LONG[^>]*>([^<]{2,30})<\/span>/i);
    const room  = roomM?.[1]?.trim() || 'TBA';

    // Instructor
    const instrM = block.match(/INSTR_DISPLAY_NAME[^>]*>([^<]{2,60})<\/span>/i);
    const instructor = cleanName(instrM?.[1] || 'Staff');

    // Seats
    const seatsM = block.match(/Open\s+Seats?\s+(\d+)\s+of\s+(\d+)/i)
                || block.match(/(\d+)\s+of\s+(\d+)\s+(?:open|available)/i);
    const seats    = seatsM ? parseInt(seatsM[1]) : null;
    const maxSeats = seatsM ? parseInt(seatsM[2]) : null;

    // Credits
    const credM = block.match(/UNITS_MINIMUM[^>]*>([\d.]+)<\/span>/i)
               || block.match(/([\d.]+)\s*(?:credit|unit)/i);
    const credits = credM ? parseFloat(credM[1]) : 3;

    // Type
    const modeM = block.match(/SSR_COMPONENT_DESCR[^>]*>([^<]+)<\/span>/i)
               || block.match(/INSTRUCTION_MODE[^>]*>([^<]+)<\/span>/i);
    const modeStr = (modeM?.[1]||'').toLowerCase();
    const isOnline = modeStr.includes('internet') || modeStr.includes('web') || days.length === 0;
    const type = isOnline ? 'online' : modeStr.includes('hybrid') ? 'hybrid' : 'inperson';

    if (!courses[courseKey]) {
      courses[courseKey] = { name: courseName, credits, verified: true, sections: [] };
    }
    if (!courses[courseKey].sections.find(s => s.crn === crn)) {
      courses[courseKey].sections.push({
        id: `${courseKey.replace(/[\s]+/g,'').toLowerCase()}-${crn}`,
        num, crn, instructor, type, seats, maxSeats,
        meetings: [{
          days: isOnline ? [] : days,
          startH: st.h, startM: st.m,
          endH:   et.h, endM:   et.m,
          room:   isOnline ? 'Online' : room,
          component: 'Lecture',
        }],
      });
    }
  }

  return courses;
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
const SUBJECTS = [
  'MATH','CHEM','PHYS','BIOL','CSCE','ENGL',
  'HIST','PSCI','PSYC','ECON','PHIL','TAMS',
  'KINE','NRSC','BMEN','GOVT','MUSI','ART',
];

async function main() {
  console.log('\n🦅  UNT Fall 2026 Scraper v3\n');
  const COOKIE = await getCookie();

  // Detect portal from cookie
  const detectedPortal = detectPortal(COOKIE);
  console.log(`Detected portal from cookie: ${detectedPortal || 'unknown'}`);

  // Build list of portals to try — prioritize detected one
  const portalSet = new Set();
  if (detectedPortal) portalSet.add(detectedPortal);
  // Also extract any ps_XX numbers from psback/PS_LASTSITE
  const allPortalMatches = COOKIE.matchAll(/\/(ps[_\d a-z]+)\/EMPLOYEE/gi);
  for (const m of allPortalMatches) portalSet.add(m[1]);
  // Standard fallbacks
  ['ps_11','ps_26','ps','ps_34','ps_17','ps_68'].forEach(p => portalSet.add(p));
  const portalsToTry = [...portalSet];

  console.log(`Portals to try: ${portalsToTry.join(', ')}\n`);

  // Find working endpoint
  let workingEndpoint = null;
  console.log('Probing endpoints...');

  for (const portal of portalsToTry) {
    const endpoints = buildEndpoints(portal);
    for (const ep of endpoints) {
      process.stdout.write(`  ${ep.name}: `);
      try {
        const body = ep.method === 'POST' ? makeBody('MATH') : null;
        const r = await request(COOKIE, ep.method, 'my.unt.edu', ep.path, body);
        const login = isLoginPage(r.body);
        const data  = hasClassData(r.body);
        console.log(`status=${r.status} size=${r.body.length} login=${login} hasData=${data}`);

        if (r.status === 200 && !login && data) {
          workingEndpoint = ep;
          console.log(`\n  ✅ Found working endpoint: ${ep.name}\n`);
          fs.writeFileSync(path.join(__dirname, 'debug_probe.html'), r.body);
          break;
        }
      } catch(e) { console.log(`error: ${e.message}`); }
      await sleep(200);
    }
    if (workingEndpoint) break;
    await sleep(300);
  }

  if (!workingEndpoint) {
    console.log('\n❌ No endpoint worked.');
    console.log('\nSaving debug info...');

    // Try one more thing: fetch the main page to see what we get back
    try {
      const r = await request(COOKIE, 'GET', 'my.unt.edu', '/psp/ps_11/EMPLOYEE/SA/', null);
      fs.writeFileSync(path.join(__dirname, 'debug_mainpage.html'), r.body);
      console.log(`Main page: status=${r.status} size=${r.body.length}`);
      console.log('Saved debug_mainpage.html — send this to help diagnose the issue.');
    } catch(e) { console.log('Could not fetch main page:', e.message); }

    // Delete expired cookie
    const cookieFile = path.join(__dirname, '.cookie');
    if (fs.existsSync(cookieFile)) {
      fs.unlinkSync(cookieFile);
      console.log('\nDeleted expired .cookie file. Run again with a fresh cookie.');
    }
    process.exit(1);
  }

  // Scrape all subjects
  const allCourses = {};
  let totalSections = 0;

  for (const subject of SUBJECTS) {
    process.stdout.write(`  ${subject.padEnd(6)}: `);
    try {
      const body = workingEndpoint.method === 'POST' ? makeBody(subject) : null;
      const epPath = workingEndpoint.method === 'GET'
        ? workingEndpoint.path.replace('SUBJECT=MATH', `SUBJECT=${subject}`)
        : workingEndpoint.path;
      const r = await request(COOKIE, workingEndpoint.method, 'my.unt.edu', epPath, body);

      if (isLoginPage(r.body)) {
        console.log('⚠ session expired');
        const cookieFile = path.join(__dirname, '.cookie');
        if (fs.existsSync(cookieFile)) fs.unlinkSync(cookieFile);
        break;
      }

      const parsed = parseHTML(r.body, subject);
      if (parsed._loginRequired) { console.log('⚠ login required'); break; }

      const nC = Object.keys(parsed).length;
      const nS = Object.values(parsed).reduce((s,c)=>s+c.sections.length,0);
      Object.assign(allCourses, parsed);
      totalSections += nS;
      console.log(`${nC} courses, ${nS} sections ✓`);

      // Save raw HTML per subject for debugging
      fs.writeFileSync(path.join(__dirname, `debug_${subject.toLowerCase()}.html`), r.body);
    } catch(e) { console.log(`error: ${e.message}`); }
    await sleep(500);
  }

  if (Object.keys(allCourses).length === 0) {
    console.log('\n⚠ No data scraped. Check the debug_*.html files to see what the server returned.');
    process.exit(1);
  }

  console.log(`\n  Total: ${Object.keys(allCourses).length} courses, ${totalSections} sections`);

  // Save JSON
  fs.writeFileSync(path.join(__dirname,'scraped_sections.json'), JSON.stringify(allCourses,null,2));
  console.log('  ✓ Saved scraped_sections.json');

  // Write courseData.js
  const jsOut = [
    `// AUTO-GENERATED — ${new Date().toISOString()} — UNT Fall 2026 STRM=1268`,
    `// ${totalSections} sections across ${Object.keys(allCourses).length} courses`,
    ``,
    `export const DAY_TO_KEY = { Monday:'M',Tuesday:'T',Wednesday:'W',Thursday:'R',Friday:'F' };`,
    ``,
    `export const REAL_COURSES = ${JSON.stringify(allCourses,null,2)};`,
    ``,
    `export function lookupCourse(k){return REAL_COURSES[k.trim().toUpperCase()]||null;}`,
    ``,
    `export function searchCourses(q){`,
    `  const u=q.trim().toUpperCase();`,
    `  return Object.entries(REAL_COURSES)`,
    `    .filter(([k,v])=>k.includes(u)||v.name.toUpperCase().includes(u))`,
    `    .map(([k,v])=>({key:k,name:v.name,credits:v.credits,verified:true})).slice(0,10);`,
    `}`,
    ``,
    `export function fmtTime(h,m){`,
    `  if(!h&&!m)return'';`,
    `  const ap=h>=12?'PM':'AM',hh=h>12?h-12:h===0?12:h;`,
    `  return \`\${hh}:\${m<10?'0':''}\${m}\${ap}\`;`,
    `}`,
  ].join('\n');

  const outPath = path.join(__dirname,'../frontend/src/courseData.js');
  fs.writeFileSync(outPath, jsOut);
  console.log(`  ✓ Saved frontend/src/courseData.js`);
  console.log('\n🎉 Done! Restart the frontend: npm run dev\n');
}

main().catch(e=>{console.error('\n❌',e.message);process.exit(1);});
