// ─── REAL UNT FALL 2026 COURSE DATA ──────────────────────────────────────────
// DATA ACCURACY KEY:
//   verified: true  → Sourced from official UNT Math dept PDF (math.unt.edu, 3/12/2026)
//   verified: false → Sourced from myUNT screenshots or prior knowledge — VERIFY IN myUNT
//
// All days use full names: 'Monday','Tuesday','Wednesday','Thursday','Friday'
// Times stored as 24hr integers (e.g. 9:05am = startH:9,startM:5)
// Flipped/hybrid sections: type:'flipped' — online CRE + in-person recitation
// TAMS-designated sections flagged with tamsDesignated:true

export const DAY_TO_KEY = {
  Monday:'M', Tuesday:'T', Wednesday:'W', Thursday:'R', Friday:'F',
};

export const REAL_COURSES = {

  // ════════════════════════════════════════════════════════════════════════════
  // MATHEMATICS — 100% verified from math.unt.edu/undergraduate/files/schedule_fall_2026.pdf
  // Dated 3/12/2026
  // ════════════════════════════════════════════════════════════════════════════

  'MATH 1650': {
    name: 'Pre-Calculus',
    credits: 4,
    verified: true,
    notes: 'TAMS sections: 621 (Brozovic), 622 (Iaia), 623 (Mandal) — meet MW lecture + TR recitation.',
    sections: [
      // Regular sections
      { id:'m1650-110', num:'110', crn:'', instructor:'Lior Fishman',   type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'],          startH:9,  startM:5, endH:9, endM:55,  room:'WH 216', component:'Lecture'}] },
      { id:'m1650-130', num:'130', crn:'', instructor:'Rudolf Prokaj',  type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],                   startH:15, startM:55,endH:17,endM:15, room:'WH 316', component:'Lecture'}] },
      { id:'m1650-140', num:'140', crn:'', instructor:'Lior Fishman',   type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'],          startH:13, startM:25,endH:14,endM:15, room:'GAB 105',component:'Lecture'}] },
      { id:'m1650-150', num:'150', crn:'', instructor:'Rudolf Prokaj',  type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],                   startH:12, startM:45,endH:14,endM:5,  room:'CHEM 352',component:'Lecture'}] },
      { id:'m1650-160', num:'160', crn:'', instructor:'Steve Widmer',   type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'],          startH:10, startM:10,endH:11,endM:0,  room:'GAB 105',component:'Lecture'}] },
      { id:'m1650-170', num:'170', crn:'', instructor:'Staff',          type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'],          startH:14, startM:30,endH:15,endM:20, room:'WH 122', component:'Lecture'}] },
      { id:'m1650-400', num:'400', crn:'', instructor:'Lidia Dattalo',  type:'online',   seats:null, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'Online',component:'Lecture'}] },
      // TAMS sections — MW lecture + TR recitation combined
      {
        id:'m1650-621', num:'621', crn:'', instructor:'Doug Brozovic', type:'inperson', seats:null, tamsDesignated:true,
        notes:'TAMS section. MW 10:10–11am lecture + TR 9:35–10:55am recitation.',
        meetings:[
          {days:['Monday','Wednesday'],  startH:10,startM:10,endH:11,endM:0,  room:'ART 219', component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:9, startM:35,endH:10,endM:55, room:'LANG 316',component:'Recitation'},
        ],
      },
      {
        id:'m1650-622', num:'622', crn:'', instructor:'Joe Iaia', type:'inperson', seats:null, tamsDesignated:true,
        notes:'TAMS section. MW 10:10–11am lecture + TR 9:35–10:55am recitation.',
        meetings:[
          {days:['Monday','Wednesday'],  startH:10,startM:10,endH:11,endM:0,  room:'GAB 317',component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:9, startM:35,endH:10,endM:55, room:'GATE 142',component:'Recitation'},
        ],
      },
      {
        id:'m1650-623', num:'623', crn:'', instructor:'Shilpi Mandal', type:'inperson', seats:null, tamsDesignated:true,
        notes:'TAMS section. MW 10:10–11am lecture + TR 9:35–10:55am recitation.',
        meetings:[
          {days:['Monday','Wednesday'],  startH:10,startM:10,endH:11,endM:0,  room:'BLB 065',component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:9, startM:35,endH:10,endM:55, room:'BLB 035',component:'Recitation'},
        ],
      },
    ],
  },

  'MATH 1680': {
    // Verified from myUNT screenshots 3/16/2026 — 37 options total
    name: 'Elementary Probability and Statistics',
    credits: 3,
    verified: true,
    sections: [
      // Single-section options (no recitation)
      { id:'m1680-350', num:'350', crn:'9333',  instructor:'Staff',                    type:'inperson', seats:70,  maxSeats:70,  meetings:[{days:['Monday','Wednesday','Friday'],startH:9, startM:5, endH:9, endM:55, room:'WH 116',   component:'Lecture'}] },
      { id:'m1680-540', num:'540', crn:'13169', instructor:'Staff',                    type:'inperson', seats:30,  maxSeats:30,  meetings:[{days:['Monday','Wednesday'],         startH:9, startM:30,endH:10,endM:50, room:'FRLD 228', component:'Lecture'}] },
      { id:'m1680-360', num:'360', crn:'7008',  instructor:'Ben Schwaighofer',         type:'inperson', seats:70,  maxSeats:70,  meetings:[{days:['Tuesday','Thursday'],          startH:12,startM:45,endH:14,endM:5,  room:'WH 222',  component:'Lecture'}] },
      { id:'m1680-370', num:'370', crn:'7009',  instructor:'Ben Schwaighofer',         type:'inperson', seats:70,  maxSeats:70,  meetings:[{days:['Tuesday','Thursday'],          startH:11,startM:10,endH:12,endM:30, room:'WH 116',  component:'Lecture'}] },
      { id:'m1680-380', num:'380', crn:'7010',  instructor:'Staff',                    type:'inperson', seats:70,  maxSeats:70,  meetings:[{days:['Monday','Wednesday','Friday'],startH:13,startM:25,endH:14,endM:15, room:'WH 316',  component:'Lecture'}] },
      // Lecture + Friday recitation combos (Sec 130 CRN 1743, CURY 203 TR 12:45-2:05)
      { id:'m1680-130-131', num:'130+131', crn:'1743/2003', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:12,startM:45,endH:14,endM:5,room:'CURY 203',component:'Lecture'},{days:['Friday'],startH:11,startM:15,endH:12,endM:5,room:'GAB 511',component:'Recitation 131'}] },
      { id:'m1680-130-133', num:'130+133', crn:'1743/1523', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:12,startM:45,endH:14,endM:5,room:'CURY 203',component:'Lecture'},{days:['Friday'],startH:13,startM:25,endH:14,endM:15,room:'GAB 511',component:'Recitation 133'}] },
      { id:'m1680-130-132', num:'130+132', crn:'1743/1889', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:12,startM:45,endH:14,endM:5,room:'CURY 203',component:'Lecture'},{days:['Friday'],startH:12,startM:20,endH:13,endM:10,room:'GAB 511',component:'Recitation 132'}] },
      // Sec 140 CRN 10115, CURY 203 TR 8:00-9:20
      { id:'m1680-140-143', num:'140+143', crn:'10115/10134',instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:8,startM:0,endH:9,endM:20,room:'CURY 203',component:'Lecture'},{days:['Wednesday'],startH:19,startM:40,endH:20,endM:30,room:'GAB 511',component:'Recitation 143'}] },
      { id:'m1680-140-142', num:'140+142', crn:'10115/10128',instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:8,startM:0,endH:9,endM:20,room:'CURY 203',component:'Lecture'},{days:['Wednesday'],startH:18,startM:40,endH:19,endM:30,room:'GAB 511',component:'Recitation 142'}] },
      { id:'m1680-140-141', num:'140+141', crn:'10115/10120',instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:8,startM:0,endH:9,endM:20,room:'CURY 203',component:'Lecture'},{days:['Wednesday'],startH:17,startM:40,endH:18,endM:30,room:'GAB 511',component:'Recitation 141'}] },
      // Sec 160 CRN 5727, WH 222 TR 2:20-3:40
      { id:'m1680-160-163', num:'160+163', crn:'5727/5730', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:14,startM:20,endH:15,endM:40,room:'WH 222',component:'Lecture'},{days:['Thursday'],startH:11,startM:15,endH:12,endM:5,room:'GAB 511',component:'Recitation 163'}] },
      { id:'m1680-160-162', num:'160+162', crn:'5727/5729', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:14,startM:20,endH:15,endM:40,room:'WH 222',component:'Lecture'},{days:['Thursday'],startH:10,startM:10,endH:11,endM:0,room:'GAB 511',component:'Recitation 162'}] },
      { id:'m1680-160-161', num:'160+161', crn:'5727/5728', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:14,startM:20,endH:15,endM:40,room:'WH 222',component:'Lecture'},{days:['Thursday'],startH:9,startM:5,endH:9,endM:55,room:'GAB 511',component:'Recitation 161'}] },
      // Sec 170 CRN 5731, CURY 103 TR 3:55-5:15
      { id:'m1680-170-171', num:'170+171', crn:'5731/5732', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:15,startM:55,endH:17,endM:15,room:'CURY 103',component:'Lecture'},{days:['Friday'],startH:14,startM:30,endH:15,endM:20,room:'GAB 511',component:'Recitation 171'}] },
      { id:'m1680-170-173', num:'170+173', crn:'5731/5734', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:15,startM:55,endH:17,endM:15,room:'CURY 103',component:'Lecture'},{days:['Friday'],startH:17,startM:30,endH:18,endM:20,room:'GAB 511',component:'Recitation 173'}] },
      { id:'m1680-170-172', num:'170+172', crn:'5731/5733', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:15,startM:55,endH:17,endM:15,room:'CURY 103',component:'Lecture'},{days:['Friday'],startH:15,startM:35,endH:16,endM:25,room:'GAB 511',component:'Recitation 172'}] },
      // Sec 210 CRN 5735, ENV 125 TR 2:20-3:40
      { id:'m1680-210-212', num:'210+212', crn:'5735/5736', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:14,startM:20,endH:15,endM:40,room:'ENV 125',component:'Lecture'},{days:['Thursday'],startH:18,startM:40,endH:19,endM:30,room:'GAB 511',component:'Recitation 212'}] },
      { id:'m1680-210-211', num:'210+211', crn:'5735/5737', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:14,startM:20,endH:15,endM:40,room:'ENV 125',component:'Lecture'},{days:['Thursday'],startH:17,startM:40,endH:18,endM:30,room:'GAB 511',component:'Recitation 211'}] },
      { id:'m1680-210-213', num:'210+213', crn:'5735/6495', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:14,startM:20,endH:15,endM:40,room:'ENV 125',component:'Lecture'},{days:['Thursday'],startH:19,startM:40,endH:20,endM:30,room:'GAB 511',component:'Recitation 213'}] },
      // Sec 220 CRN 5738, CURY 104 MWF 10:10-11:00
      { id:'m1680-220-222', num:'220+222', crn:'5738/5740', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Monday','Wednesday','Friday'],startH:10,startM:10,endH:11,endM:0,room:'CURY 104',component:'Lecture'},{days:['Wednesday'],startH:14,startM:30,endH:15,endM:20,room:'GAB 511',component:'Recitation 222'}] },
      { id:'m1680-220-221', num:'220+221', crn:'5738/5739', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Monday','Wednesday','Friday'],startH:10,startM:10,endH:11,endM:0,room:'CURY 104',component:'Lecture'},{days:['Wednesday'],startH:13,startM:25,endH:14,endM:15,room:'GAB 511',component:'Recitation 221'}] },
      { id:'m1680-220-223', num:'220+223', crn:'5738/6046', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Monday','Wednesday','Friday'],startH:10,startM:10,endH:11,endM:0,room:'CURY 104',component:'Lecture'},{days:['Wednesday'],startH:15,startM:35,endH:16,endM:25,room:'GAB 511',component:'Recitation 223'}] },
      // Sec 230 CRN 5742, ENV 125 MWF 12:20-1:10
      { id:'m1680-230-233', num:'230+233', crn:'5742/5741', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Monday','Wednesday','Friday'],startH:12,startM:20,endH:13,endM:10,room:'ENV 125',component:'Lecture'},{days:['Monday'],startH:10,startM:10,endH:11,endM:0,room:'GAB 511',component:'Recitation 233'}] },
      { id:'m1680-230-231', num:'230+231', crn:'5742/5743', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Monday','Wednesday','Friday'],startH:12,startM:20,endH:13,endM:10,room:'ENV 125',component:'Lecture'},{days:['Monday'],startH:8,startM:0,endH:8,endM:50,room:'GAB 511',component:'Recitation 231'}] },
      { id:'m1680-230-232', num:'230+232', crn:'5742/5744', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Monday','Wednesday','Friday'],startH:12,startM:20,endH:13,endM:10,room:'ENV 125',component:'Lecture'},{days:['Monday'],startH:9,startM:5,endH:9,endM:55,room:'GAB 511',component:'Recitation 232'}] },
      // Sec 260 CRN 5901, CURY 103 TR 8:00-9:20
      { id:'m1680-260-263', num:'260+263', crn:'5901/5745', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:8,startM:0,endH:9,endM:20,room:'CURY 103',component:'Lecture'},{days:['Thursday'],startH:16,startM:40,endH:17,endM:30,room:'GAB 511',component:'Recitation 263'}] },
      { id:'m1680-260-261', num:'260+261', crn:'5901/5902', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:8,startM:0,endH:9,endM:20,room:'CURY 103',component:'Lecture'},{days:['Thursday'],startH:14,startM:30,endH:15,endM:20,room:'GAB 511',component:'Recitation 261'}] },
      { id:'m1680-260-262', num:'260+262', crn:'5901/5846', instructor:'Staff', type:'inperson', seats:99, maxSeats:99, meetings:[{days:['Tuesday','Thursday'],startH:8,startM:0,endH:9,endM:20,room:'CURY 103',component:'Lecture'},{days:['Thursday'],startH:15,startM:35,endH:16,endM:25,room:'GAB 511',component:'Recitation 262'}] },
      // Online options
      { id:'m1680-480', num:'480+485', crn:'12036/12037', instructor:'Xiaoxing Lucia Liu', type:'online', seats:75, maxSeats:75, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      { id:'m1680-490', num:'490+495', crn:'12038/12039', instructor:'Xiaoxing Lucia Liu', type:'online', seats:85, maxSeats:85, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      { id:'m1680-400', num:'400+405', crn:'11800/12040', instructor:'Xiaoxing Lucia Liu', type:'online', seats:100, maxSeats:100, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
    ],
  },

  'MATH 1710': {
    name: 'Calculus I',
    credits: 4,
    verified: true,
    notes: 'TAMS sections: 620 (Mann) and 621 (Schwaighofer) — MWF lecture + one day recitation.',
    sections: [
      // Regular sections (lecture + recitation combined)
      {
        id:'m1710-110', num:'110', crn:'', instructor:'Matthew Dulock', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:12,startM:20,endH:13,endM:10, room:'PHYS 104',component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:11,startM:30,endH:12,endM:25, room:'PEB 219', component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1710-120', num:'120', crn:'', instructor:'Jingxi Liao', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:11,startM:15,endH:12,endM:5,  room:'ENV 125',component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:11,startM:30,endH:12,endM:25, room:'TBD',     component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1710-130', num:'130', crn:'', instructor:'Helen Elwood', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9,startM:5,endH:9,endM:55,   room:'CHEM 352',component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:9, startM:10,endH:10,endM:5,  room:'TBD',     component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1710-140', num:'140', crn:'', instructor:'Stephen Jackson', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'CURY 204',component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:8, startM:0, endH:8, endM:55, room:'WH 121',  component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1710-150', num:'150', crn:'', instructor:'Lea Beneish', type:'inperson', seats:null,
        meetings:[
          {days:['Tuesday','Thursday'],  startH:15,startM:55,endH:17,endM:15, room:'LIFE A419',component:'Lecture'},
          {days:['Monday','Wednesday'],  startH:16,startM:10,endH:17,endM:5,  room:'TBD',     component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1710-170', num:'170', crn:'', instructor:'Jingxi Liao', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:15,startM:35,endH:16,endM:25, room:'WH 122', component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:16,startM:10,endH:17,endM:5,  room:'WH 221',  component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1710-180', num:'180', crn:'', instructor:'Lea Beneish', type:'inperson', seats:null,
        meetings:[
          {days:['Tuesday','Thursday'],  startH:8, startM:0, endH:9, endM:20, room:'WH 116',  component:'Lecture'},
          {days:['Monday','Wednesday'],  startH:8, startM:0, endH:8, endM:55, room:'GAB 310', component:'Recitation (pick one)'},
        ],
      },
      { id:'m1710-400', num:'400', crn:'', instructor:'Lidia Dattalo', type:'online', seats:null, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'Online',component:'Lecture'}] },
      { id:'m1710-410', num:'410', crn:'', instructor:'Helen Elwood',  type:'online', seats:null, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'Online',component:'Lecture'}] },
      // TAMS sections
      {
        id:'m1710-620', num:'620', crn:'', instructor:'Allen Mann', type:'inperson', seats:null, tamsDesignated:true,
        notes:'TAMS section. MWF 10:10–11am lecture + Tuesday 9:35–10:55am recitation.',
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0, room:'TBD',  component:'Lecture'},
          {days:['Tuesday'],             startH:9, startM:35,endH:10,endM:55, room:'TBD', component:'Recitation'},
        ],
      },
      {
        id:'m1710-621', num:'621', crn:'', instructor:'Ben Schwaighofer', type:'inperson', seats:null, tamsDesignated:true,
        notes:'TAMS section. MWF 10:10–11am lecture + Thursday 9:35–10:55am recitation.',
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0, room:'BLB 075',component:'Lecture'},
          {days:['Thursday'],            startH:9, startM:35,endH:10,endM:55, room:'TBD',     component:'Recitation'},
        ],
      },
    ],
  },

  'MATH 1720': {
    name: 'Calculus II',
    credits: 4,
    verified: true,
    notes: 'TAMS sections: 610+611/614 (Morrow) or 620+621/622 (Bridges). Recitations 611 (Tue 9:35) or 614 (Thu 8am); 621 (Tue 9:35) or 622 (Thu 8am).',
    sections: [
      // Regular sections
      {
        id:'m1720-110', num:'110', crn:'', instructor:'Kenzie Fontenot', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'WH 316', component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:8, startM:0, endH:8, endM:55, room:'WH 315', component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1720-120', num:'120', crn:'', instructor:'Shuang Liu', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:11,startM:15,endH:12,endM:5,  room:'WH 316', component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:11,startM:30,endH:12,endM:25, room:'TBD',    component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1720-130', num:'130', crn:'', instructor:'Hannes Jakob', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55,  room:'MATT 312',component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:8, startM:0, endH:8, endM:55, room:'TBD',     component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1720-140', num:'140', crn:'', instructor:'Hannes Jakob', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday'],  startH:14,startM:20,endH:15,endM:40, room:'PHYS 104',component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:9, startM:10,endH:10,endM:5,  room:'TBD',     component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1720-150', num:'150', crn:'', instructor:'Bunyamin Sari', type:'inperson', seats:null,
        meetings:[
          {days:['Tuesday','Thursday'],  startH:15,startM:55,endH:17,endM:15, room:'WH 216',  component:'Lecture'},
          {days:['Monday','Wednesday'],  startH:17,startM:15,endH:18,endM:10, room:'WH 215',  component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1720-160', num:'160', crn:'', instructor:'Kenzie Fontenot', type:'inperson', seats:null,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:15,startM:35,endH:16,endM:25, room:'WH 316', component:'Lecture'},
          {days:['Tuesday','Thursday'],  startH:16,startM:10,endH:17,endM:5,  room:'PHYS 112',component:'Recitation (pick one)'},
        ],
      },
      {
        id:'m1720-170', num:'170', crn:'', instructor:'John Quintanilla', type:'inperson', seats:null,
        meetings:[
          {days:['Tuesday','Thursday'],  startH:9, startM:35,endH:10,endM:55, room:'LIFE A304',component:'Lecture'},
          {days:['Monday','Wednesday'],  startH:8, startM:0, endH:8, endM:55, room:'BLB 056', component:'Recitation (pick one)'},
        ],
      },
      // TAMS sections
      {
        id:'m1720-610-611', num:'610+611', crn:'', instructor:'Jackson Morrow', type:'inperson', seats:null, tamsDesignated:true,
        notes:'TAMS section 610. MWF 10:10–11am + Recitation 611 (Tuesday 9:35–10:55am). WH 216.',
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'WH 216',component:'Lecture'},
          {days:['Tuesday'],             startH:9, startM:35,endH:10,endM:55, room:'TBD',   component:'Recitation 611'},
        ],
      },
      {
        id:'m1720-610-614', num:'610+614', crn:'', instructor:'Jackson Morrow', type:'inperson', seats:null, tamsDesignated:true,
        notes:'TAMS section 610. MWF 10:10–11am + Recitation 614 (Thursday 8:00–9:20am). WH 216.',
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'WH 216',component:'Lecture'},
          {days:['Thursday'],            startH:8, startM:0, endH:9, endM:20, room:'TBD',   component:'Recitation 614'},
        ],
      },
      {
        id:'m1720-620-621', num:'620+621', crn:'', instructor:'Walter Bridges', type:'inperson', seats:null, tamsDesignated:true,
        notes:'TAMS section 620. MWF 10:10–11am + Recitation 621 (Tuesday 9:35–10:55am). WH 116.',
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'WH 116',component:'Lecture'},
          {days:['Tuesday'],             startH:9, startM:35,endH:10,endM:55, room:'TBD',   component:'Recitation 621'},
        ],
      },
      {
        id:'m1720-620-622', num:'620+622', crn:'', instructor:'Walter Bridges', type:'inperson', seats:null, tamsDesignated:true,
        notes:'TAMS section 620. MWF 10:10–11am + Recitation 622 (Thursday 8:00–9:20am). WH 116.',
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'WH 116',component:'Lecture'},
          {days:['Thursday'],            startH:8, startM:0, endH:9, endM:20, room:'TBD',   component:'Recitation 622'},
        ],
      },
    ],
  },

  'MATH 2000': {
    name: 'Discrete Mathematics',
    credits: 3,
    verified: true,
    sections: [
      { id:'m2000-001', num:'001', crn:'', instructor:'Olav Richter',       type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:11,startM:10,endH:12,endM:30, room:'CURY 322',component:'Lecture'}] },
      { id:'m2000-002', num:'002', crn:'', instructor:'John Quintanilla',   type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday'],          startH:14,startM:20,endH:15,endM:40, room:'MATT 113',component:'Lecture'}] },
    ],
  },

  'MATH 2700': {
    name: 'Linear Algebra and Vector Geometry',
    credits: 3,
    verified: true,
    notes: 'Section 210 is the Honors/TAMS-designated section (He, Yanyan). All sections listed from official Math dept PDF.',
    sections: [
      { id:'m2700-001', num:'001', crn:'1527', instructor:'Helen Elwood',   type:'inperson', seats:48, meetings:[{days:['Tuesday','Thursday'],          startH:14,startM:20,endH:15,endM:40, room:'WH 317',  component:'Lecture'}] },
      { id:'m2700-004', num:'004', crn:'1890', instructor:'Helen Elwood',   type:'inperson', seats:48, meetings:[{days:['Tuesday','Thursday'],          startH:8, startM:0, endH:9, endM:20, room:'BLB 225', component:'Lecture'}] },
      { id:'m2700-005', num:'005', crn:'1935', instructor:'Kenzie Fontenot',type:'inperson', seats:48, meetings:[{days:['Tuesday','Thursday'],          startH:15,startM:55,endH:17,endM:15, room:'BLB 260', component:'Lecture'}] },
      { id:'m2700-006', num:'006', crn:'1943', instructor:'Jingxi Liao',    type:'inperson', seats:48, meetings:[{days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'BLB 225', component:'Lecture'}] },
      { id:'m2700-210', num:'210', crn:'1528', instructor:'Yanyan He',      type:'inperson', seats:42, tamsDesignated:true, meetings:[{days:['Monday','Wednesday','Friday'], startH:12,startM:20,endH:13,endM:10, room:'SAGE 355',component:'Lecture'}], notes:'TAMS-designated / Honors section. Use this unless it conflicts with a required course.' },
      { id:'m2700-501', num:'501', crn:'13079',instructor:'Julie Thompson', type:'inperson', seats:40, meetings:[{days:['Monday','Wednesday'],          startH:15,startM:30,endH:16,endM:50, room:'FRLD 400',component:'Lecture'}], notes:'Frisco campus section.' },
    ],
  },

  'MATH 2730': {
    name: 'Multivariable Calculus',
    credits: 4,
    verified: true,
    sections: [
      { id:'m2730-003', num:'003', crn:'', instructor:'Jay Liu',          type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:14,startM:20,endH:15,endM:40, room:'CHIL 245',component:'Lecture'}] },
      { id:'m2730-005', num:'005', crn:'', instructor:'Matthew Dulock',   type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'BLB 260', component:'Lecture'}] },
      { id:'m2730-007', num:'007', crn:'', instructor:'Shuang Liu',       type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:13,startM:25,endH:14,endM:15, room:'BLB 255', component:'Lecture'}] },
      { id:'m2730-410', num:'410', crn:'', instructor:'John Krueger',     type:'online',   seats:null, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'Online',component:'Lecture'}] },
    ],
  },

  'MATH 3000': {
    name: 'Real Analysis I',
    credits: 3,
    verified: true,
    sections: [
      { id:'m3000-001', num:'001', crn:'', instructor:'Jackson Morrow', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday'], startH:14,startM:20,endH:15,endM:40, room:'WH 215',component:'Lecture'}] },
    ],
  },

  'MATH 3370': {
    name: 'Probability Models',
    credits: 3,
    verified: true,
    sections: [
      { id:'m3370-001', num:'001', crn:'', instructor:'Kai-Sheng Song', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:14,startM:20,endH:15,endM:40, room:'LIFE A419',component:'Lecture'}] },
      { id:'m3370-002', num:'002', crn:'', instructor:'Kiko Kawamura',  type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'BLB 250', component:'Lecture'}] },
      { id:'m3370-410', num:'410', crn:'', instructor:'Jingxi Liao',    type:'online',   seats:null, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'Online',component:'Lecture'}] },
    ],
  },

  'MATH 3410': {
    name: 'Differential Equations I',
    credits: 3,
    verified: true,
    sections: [
      { id:'m3410-001', num:'001', crn:'', instructor:'Bunyamin Sari',         type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:11,startM:10,endH:12,endM:30, room:'CHIL 245',component:'Lecture'}] },
      { id:'m3410-003', num:'003', crn:'', instructor:'Yanyan He',             type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:11,startM:15,endH:12,endM:5,  room:'CHIL 245',component:'Lecture'}] },
      { id:'m3410-005', num:'005', crn:'', instructor:'Giordano Tierra Chica', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:12,startM:20,endH:13,endM:10, room:'BLB 245', component:'Lecture'}] },
    ],
  },

  'MATH 3510': {
    name: 'Abstract Algebra I',
    credits: 3,
    verified: true,
    sections: [
      { id:'m3510-001', num:'001', crn:'', instructor:'Jing Zhang', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:11,startM:15,endH:12,endM:5, room:'MATT 109',component:'Lecture'}] },
    ],
  },

  // ════════════════════════════════════════════════════════════════════════════
  // ALL COURSES BELOW — NOT YET VERIFIED FROM OFFICIAL SOURCE
  // Data sourced from myUNT screenshots provided by user or prior knowledge.
  // ALWAYS CROSS-CHECK IN myUNT before enrolling.
  // ════════════════════════════════════════════════════════════════════════════

  'CHEM 1410': {
    name: 'General Chemistry I',
    credits: 4,
    verified: false,
    notes: '⚠ Verify sections in myUNT — instructor names and section counts may differ.',
    sections: [
      { id:'chem1410-3100', num:'001', crn:'3100', instructor:'Edward Quitevis', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:8, startM:0, endH:8, endM:50, room:'CHEM 315',component:'Lecture'}] },
      { id:'chem1410-3101', num:'002', crn:'3101', instructor:'Edward Quitevis', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'CHEM 315',component:'Lecture'}] },
      { id:'chem1410-3102', num:'003', crn:'3102', instructor:'Mohammad Omary',  type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:9, startM:30,endH:10,endM:50, room:'CHEM 315',component:'Lecture'}] },
      { id:'chem1410-3103', num:'004', crn:'3103', instructor:'Mohammad Omary',  type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:12,startM:30,endH:13,endM:50, room:'CHEM 315',component:'Lecture'}] },
    ],
  },

  'CHEM 1420': {
    name: 'General Chemistry II for Science Majors',
    credits: 3,
    verified: false,
    notes: '⚠ Verify in myUNT. Sections shown as "Options" matching myUNT\'s grouping (lecture + recitation). Do not use online Option 3 (prohibited for TAMS).',
    sections: [
      {
        id:'chem1420-opt1', num:'Option 1', crn:'1242/1245', instructor:'Stephanie Liu',
        type:'inperson', seats:72, maxSeats:72,
        meetings:[
          {days:['Tuesday','Thursday'], startH:9, startM:35,endH:10,endM:55, room:'SAGE 230', component:'Lecture'},
          {days:['Tuesday'],            startH:14,startM:20,endH:15,endM:10, room:'CHEM 105', component:'Recitation'},
        ],
      },
      {
        id:'chem1420-opt2', num:'Option 2', crn:'5914/5915', instructor:'Paul Marshall',
        type:'inperson', seats:100, maxSeats:100,
        meetings:[
          {days:['Tuesday','Thursday'], startH:11,startM:10,endH:12,endM:30, room:'CHEM 105', component:'Lecture'},
          {days:['Tuesday'],            startH:15,startM:35,endH:16,endM:25, room:'CHEM 105', component:'Recitation'},
        ],
      },
      {
        id:'chem1420-opt3', num:'Option 3 (Online — TAMS prohibited)', crn:'12044/12045', instructor:'Stephanie Liu',
        type:'online', seats:150,
        notes:'100% online — prohibited for TAMS students.',
        meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}],
      },
      {
        id:'chem1420-opt4', num:'Option 4', crn:'9354/9362', instructor:'Elizabeth Julia Skellam',
        type:'inperson', seats:100, maxSeats:100,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:13,startM:25,endH:14,endM:15, room:'CHEM 105', component:'Lecture'},
          {days:['Wednesday'],                   startH:15,startM:35,endH:16,endM:25, room:'CHEM 105', component:'Recitation'},
        ],
      },
      {
        id:'chem1420-opt5', num:'Option 5', crn:'10552/10420', instructor:'Rong Zhang',
        type:'inperson', seats:116, maxSeats:116,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'WH 122', component:'Lecture'},
          {days:['Monday'],                      startH:13,startM:25,endH:14,endM:15, room:'WH 122', component:'Recitation'},
        ],
      },
    ],
  },

  // PHYS 1710 — verified from myUNT screenshot (image provided by user)
  // Each "Option" = lecture section + recitation section combined
  // Sec 001 CRN 1763 (MWF 9:05–9:55 PHYS 102, instructor None) paired with various recitations
  // Sec 002 CRN 1816 (TR 9:00–9:20 PHYS 104, instructor None) paired with recitations
  // Sec 003 CRN 6452 (MWF 11:15–12:05 PHYS 102, Alexander Barr) paired with recitations
  // Sec 501 CRN 13047 (MW 11:00–12:20 FRLD 310, Andrea Citati) — Frisco
  'PHYS 1710': {
    name: 'Physics I',
    credits: 3,
    verified: true,
    notes: 'TAMS students must use section 001 or 003 with corresponding recitation + PHYS 1730 lab.',
    sections: [
      // ── Options using Sec 001 (MWF 9:05–9:55, PHYS 102, CRN 1763) ─────────
      {
        id:'phys1710-opt1', num:'Opt 1: Sec 001 + Rec 206', crn:'1763 / 1765',
        instructor:'Staff', type:'inperson', seats:52, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'PHYS 102', component:'Lecture (Sec 001)'},
          {days:['Tuesday','Thursday'],          startH:10,startM:20,endH:11,endM:15, room:'SAGE 358', component:'Recitation (Sec 206)'},
        ],
      },
      {
        id:'phys1710-opt2', num:'Opt 2: Sec 001 + Rec 207', crn:'1763 / 1786',
        instructor:'Staff', type:'inperson', seats:34, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'PHYS 102', component:'Lecture (Sec 001)'},
          {days:['Tuesday','Thursday'],          startH:11,startM:30,endH:12,endM:25, room:'PHYS 115', component:'Recitation (Sec 207)'},
        ],
      },
      {
        id:'phys1710-opt3', num:'Opt 3: Sec 001 + Rec 208', crn:'1763 / 1746',
        instructor:'Staff', type:'inperson', seats:28, tamsDesignated:true, tamsOnly:true,
        notes:'Recitation has no facility assigned — verify room in myUNT.',
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'PHYS 102', component:'Lecture (Sec 001)'},
          {days:[], startH:0, startM:0, endH:0, endM:0, room:'No Facility Assigned', component:'Recitation (Sec 208) — verify in myUNT'},
        ],
      },
      // ── Options using Sec 002 (TR 9:00–9:20, PHYS 104, CRN 1816) ─────────
      {
        id:'phys1710-opt4', num:'Opt 4: Sec 002 + Rec 206', crn:'1816 / 1765',
        instructor:'Staff', type:'inperson', seats:52,
        meetings:[
          {days:['Tuesday','Thursday'], startH:9, startM:0, endH:9, endM:20, room:'PHYS 104', component:'Lecture (Sec 002)'},
          {days:['Tuesday','Thursday'], startH:10,startM:20,endH:11,endM:15, room:'SAGE 358', component:'Recitation (Sec 206)'},
        ],
      },
      {
        id:'phys1710-opt5', num:'Opt 5: Sec 002 + Rec 207', crn:'1816 / 1786',
        instructor:'Staff', type:'inperson', seats:34,
        meetings:[
          {days:['Tuesday','Thursday'], startH:9, startM:0, endH:9, endM:20, room:'PHYS 104', component:'Lecture (Sec 002)'},
          {days:['Tuesday','Thursday'], startH:11,startM:30,endH:12,endM:25, room:'PHYS 115', component:'Recitation (Sec 207)'},
        ],
      },
      // ── Options using Sec 003 (MWF 11:15–12:05, PHYS 102, CRN 6452, Alexander Barr) ───
      {
        id:'phys1710-opt6', num:'Opt 6: Sec 003 + Rec 219', crn:'6452 / 7522',
        instructor:'Alexander Barr', type:'inperson', seats:28, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:11,startM:15,endH:12,endM:5,  room:'PHYS 102', component:'Lecture (Sec 003)'},
          {days:['Monday','Wednesday'],          startH:15,startM:0, endH:15,endM:55, room:'PHYS 115', component:'Recitation (Sec 219)'},
        ],
      },
      {
        id:'phys1710-opt7', num:'Opt 7: Sec 003 + Rec 220', crn:'6452 / 9773',
        instructor:'Alexander Barr', type:'inperson', seats:34, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:11,startM:15,endH:12,endM:5,  room:'PHYS 102', component:'Lecture (Sec 003)'},
          {days:['Tuesday','Thursday'],          startH:13,startM:50,endH:14,endM:45, room:'PHYS 115', component:'Recitation (Sec 220)'},
        ],
      },
      {
        id:'phys1710-opt8', num:'Opt 8: Sec 003 + Rec 216a', crn:'6452 / 10459',
        instructor:'Alexander Barr', type:'inperson', seats:28, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:11,startM:15,endH:12,endM:5,  room:'PHYS 102', component:'Lecture (Sec 003)'},
          {days:['Monday','Wednesday'],          startH:12,startM:40,endH:13,endM:35, room:'PHYS 311', component:'Recitation (Sec 216)'},
        ],
      },
      {
        id:'phys1710-opt9', num:'Opt 9: Sec 003 + Rec 216b', crn:'6452 / 6185',
        instructor:'Alexander Barr', type:'inperson', seats:52, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:11,startM:15,endH:12,endM:5,  room:'PHYS 102', component:'Lecture (Sec 003)'},
          {days:['Monday','Wednesday'],          startH:13,startM:50,endH:14,endM:45, room:'SAGE 358', component:'Recitation (Sec 216)'},
        ],
      },
      {
        id:'phys1710-opt10', num:'Opt 10: Sec 003 + Rec 217', crn:'6452 / 6184',
        instructor:'Alexander Barr', type:'inperson', seats:28, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:11,startM:15,endH:12,endM:5,  room:'PHYS 102', component:'Lecture (Sec 003)'},
          {days:['Monday','Wednesday'],          startH:12,startM:40,endH:13,endM:35, room:'PHYS 115', component:'Recitation (Sec 217)'},
        ],
      },
      // ── Sec 001 remaining recitation options ─────────────────────────────
      {
        id:'phys1710-opt11', num:'Opt 11: Sec 001 + Rec 205', crn:'1763 / 1731',
        instructor:'Alexander Barr', type:'inperson', seats:28, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'PHYS 102', component:'Lecture (Sec 001)'},
          {days:['Tuesday','Thursday'],          startH:12,startM:40,endH:13,endM:35, room:'PHYS 115', component:'Recitation (Sec 205)'},
        ],
      },
      {
        id:'phys1710-opt12', num:'Opt 12: Sec 001 + Rec 204', crn:'1763 / 1730',
        instructor:'Alexander Barr', type:'inperson', seats:34, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'PHYS 102', component:'Lecture (Sec 001)'},
          {days:['Monday','Wednesday'],          startH:12,startM:40,endH:13,endM:35, room:'PHYS 115', component:'Recitation (Sec 204)'},
        ],
      },
      {
        id:'phys1710-opt13', num:'Opt 13: Sec 001 + Rec 202', crn:'1763 / 1764',
        instructor:'Alexander Barr', type:'inperson', seats:34, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'PHYS 102', component:'Lecture (Sec 001)'},
          {days:['Monday','Wednesday'],          startH:10,startM:20,endH:11,endM:15, room:'PHYS 115', component:'Recitation (Sec 202)'},
        ],
      },
      {
        id:'phys1710-opt14', num:'Opt 14: Sec 001 + Rec 203', crn:'1763 / 1577',
        instructor:'Alexander Barr', type:'inperson', seats:52, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'PHYS 102', component:'Lecture (Sec 001)'},
          {days:['Monday','Wednesday'],          startH:11,startM:30,endH:12,endM:25, room:'SAGE 358', component:'Recitation (Sec 203)'},
        ],
      },
      {
        id:'phys1710-opt15', num:'Opt 15: Sec 001 + Rec 201', crn:'1763 / 1729',
        instructor:'Alexander Barr', type:'inperson', seats:28, tamsDesignated:true, tamsOnly:true,
        meetings:[
          {days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'PHYS 102', component:'Lecture (Sec 001)'},
          {days:['Monday','Wednesday'],          startH:10,startM:20,endH:11,endM:15, room:'PHYS 115', component:'Recitation (Sec 201)'},
        ],
      },
      // ── Frisco section ────────────────────────────────────────────────────
      {
        id:'phys1710-501', num:'501', crn:'13047',
        instructor:'Andrea Citati', type:'inperson', seats:40,
        notes:'Frisco campus — not available to TAMS students.',
        meetings:[{days:['Monday','Wednesday'], startH:11,startM:0,endH:12,endM:20, room:'FRLD 310', component:'Lecture'}],
      },
    ],
  },

  // ── PHYS 1730 — Verified from myUNT screenshot 3/16/2026 ─────────────────────
  // Lab in Mechanics — must enroll with PHYS 1710
  // All sections: Abbott,Matthew Ryan | HKRY 274 | 40 seats each
  'PHYS 1730': {
    name: 'Laboratory in Mechanics',
    credits: 1,
    verified: true,
    notes: 'Must also enroll in PHYS 1710 lecture + recitation. Any section that does not conflict with Seminar works.',
    sections: [
      { id:'phys1730-501', num:'501', crn:'1578', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Tuesday'],   startH:8,  startM:0, endH:10,endM:50, room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-502', num:'502', crn:'2107', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Tuesday'],   startH:11, startM:10,endH:14,endM:0,  room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-503', num:'503', crn:'2114', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Tuesday'],   startH:17, startM:30,endH:20,endM:20, room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-504', num:'504', crn:'2115', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Wednesday'], startH:8,  startM:0, endH:10,endM:50, room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-505', num:'505', crn:'2116', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Wednesday'], startH:11, startM:10,endH:14,endM:0,  room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-506', num:'506', crn:'2117', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Wednesday'], startH:14, startM:25,endH:17,endM:15, room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-508', num:'508', crn:'2118', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Thursday'],  startH:8,  startM:0, endH:10,endM:50, room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-511', num:'511', crn:'2119', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Thursday'],  startH:14, startM:25,endH:17,endM:15, room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-509', num:'509', crn:'2120', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Thursday'],  startH:11, startM:10,endH:14,endM:0,  room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-512', num:'512', crn:'2121', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Thursday'],  startH:17, startM:30,endH:20,endM:20, room:'HKRY 274', component:'Lab'}] },
      { id:'phys1730-507', num:'507', crn:'2189', instructor:'Matthew Ryan Abbott', type:'inperson', seats:40, maxSeats:40, meetings:[{days:['Wednesday'], startH:17, startM:30,endH:20,endM:20, room:'HKRY 274', component:'Lab'}] },
    ],
  },

  'PHYS 2220': {
    name: 'Physics I for Science and Engineering',
    credits: 4,
    verified: false,
    notes: '⚠ Verify in myUNT.',
    sections: [
      { id:'phys2220-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:8,  startM:0, endH:8, endM:50, room:'PHY 115',component:'Lecture'}] },
      { id:'phys2220-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:9,  startM:5, endH:9, endM:55, room:'PHY 115',component:'Lecture'}] },
      { id:'phys2220-003', num:'003', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:9,  startM:30,endH:10,endM:50, room:'PHY 115',component:'Lecture'}] },
      { id:'phys2220-004', num:'004', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:11, startM:0, endH:12,endM:20, room:'PHY 115',component:'Lecture'}] },
    ],
  },

  'BIOL 1710': {
    name: 'Biological Sciences I',
    credits: 4,
    verified: false,
    notes: '⚠ Verify in myUNT — instructor names not confirmed.',
    sections: [
      { id:'biol1710-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:8,  startM:0, endH:8, endM:50, room:'BIO 100',component:'Lecture'}] },
      { id:'biol1710-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:10, startM:10,endH:11,endM:0,  room:'BIO 100',component:'Lecture'}] },
      { id:'biol1710-003', num:'003', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:9,  startM:30,endH:10,endM:50, room:'BIO 100',component:'Lecture'}] },
      { id:'biol1710-004', num:'004', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:12, startM:30,endH:13,endM:50, room:'BIO 100',component:'Lecture'}] },
    ],
  },

  'BIOL 1720': {
    name: 'Biological Sciences II',
    credits: 4,
    verified: false,
    notes: '⚠ Verify in myUNT.',
    sections: [
      { id:'biol1720-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:9,  startM:5, endH:9, endM:55, room:'BIO 100',component:'Lecture'}] },
      { id:'biol1720-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:11, startM:0, endH:12,endM:20, room:'BIO 100',component:'Lecture'}] },
    ],
  },

  'CSCE 1030': {
    name: 'Computer Science I',
    credits: 3,
    verified: false,
    notes: '⚠ Verify in myUNT.',
    sections: [
      { id:'csce1030-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:8,  startM:0, endH:8, endM:50, room:'DISC 203',component:'Lecture'}] },
      { id:'csce1030-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:10, startM:10,endH:11,endM:0,  room:'DISC 203',component:'Lecture'}] },
      { id:'csce1030-003', num:'003', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:9,  startM:30,endH:10,endM:50, room:'DISC 205',component:'Lecture'}] },
      { id:'csce1030-004', num:'004', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:14, startM:0, endH:15,endM:20, room:'DISC 205',component:'Lecture'}] },
    ],
  },

  'CSCE 1040': {
    name: 'Computer Science II',
    credits: 3,
    verified: false,
    notes: '⚠ Verify in myUNT.',
    sections: [
      { id:'csce1040-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:9, startM:5, endH:9, endM:55, room:'DISC 203',component:'Lecture'}] },
      { id:'csce1040-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:11,startM:0, endH:12,endM:20, room:'DISC 205',component:'Lecture'}] },
    ],
  },

  // ── CSCE 1045 — Verified from myUNT screenshot 3/16/2026 ──────────────────────
  'CSCE 1045': {
    name: 'Computer Programming II',
    credits: 3,
    verified: true,
    sections: [
      // Option 1: Sec 001 (CRN 6826, online/no facility) + Sec 309 (CRN 9809, Wed 10:40-1:30, NTDP F222, Maharjan,Amar)
      {
        id:'csce1045-opt1', num:'001+309', crn:'6826/9809', instructor:'Amar Maharjan',
        type:'flipped', seats:24, maxSeats:24,
        meetings:[
          {days:[],startH:0,startM:0,endH:0,endM:0,room:'No Facility Assigned',component:'Online Lecture (Sec 001)'},
          {days:['Wednesday'],startH:10,startM:40,endH:13,endM:30,room:'NTDP F222',component:'In-Person Lab (Sec 309)'},
        ],
      },
      // Option 2: Sec 001 (CRN 6826) + Sec 306 (CRN 7114, None/None)
      {
        id:'csce1045-opt2', num:'001+306', crn:'6826/7114', instructor:'Staff',
        type:'online', seats:10, maxSeats:10,
        notes:'Both sections have no facility — fully online.',
        meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'None',component:'Online'}],
      },
      // Option 3: Sec 501 (CRN 13187, TR 5-6:20PM, FRLD 346) + Sec 551 (CRN 13172, Thu 2-4:50PM, FRLD 480)
      {
        id:'csce1045-opt3', num:'501+551', crn:'13187/13172', instructor:'James Edward Freedle II',
        type:'inperson', seats:10, maxSeats:10,
        notes:'Frisco campus — not available to TAMS students.',
        meetings:[
          {days:['Tuesday','Thursday'],startH:17,startM:0,endH:18,endM:20,room:'FRLD 346',component:'Lecture (Sec 501)'},
          {days:['Thursday'],           startH:14,startM:0,endH:16,endM:50,room:'FRLD 480',component:'Lab (Sec 551)'},
        ],
      },
    ],
  },

  'ENGL 1310': {
    name: 'Composition I',
    credits: 3,
    verified: false,
    notes: '⚠ Verify in myUNT. Many sections available — times shown are approximate.',
    sections: [
      { id:'engl1310-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:8,  startM:0, endH:8, endM:50, room:'LANG 109',component:'Lecture'}] },
      { id:'engl1310-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:9,  startM:5, endH:9, endM:55, room:'LANG 109',component:'Lecture'}] },
      { id:'engl1310-003', num:'003', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:9,  startM:30,endH:10,endM:50, room:'LANG 112',component:'Lecture'}] },
      { id:'engl1310-004', num:'004', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:12, startM:30,endH:13,endM:50, room:'LANG 112',component:'Lecture'}] },
    ],
  },

  'ENGL 1320': {
    name: 'Composition II',
    credits: 3,
    verified: false,
    notes: '⚠ Verify in myUNT.',
    sections: [
      { id:'engl1320-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:10, startM:10,endH:11,endM:0,  room:'LANG 109',component:'Lecture'}] },
      { id:'engl1320-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:14, startM:0, endH:15,endM:20, room:'LANG 112',component:'Lecture'}] },
    ],
  },

  'HIST 2610': {
    // Verified from myUNT screenshots 3/16/2026 — 45 options
    // Flipped model: online lecture + in-person recitation
    // TAMS rules: use CRE 402-414 (NOT 431/432) + REC 201-239
    name: 'United States to 1865',
    credits: 3,
    verified: true,
    notes: 'Flipped model. TAMS: use an online CRE section (402-414, NOT 431/432 which are 100% online) paired with an in-person REC (201-239). CRE 431/432 are prohibited for TAMS.',
    sections: [
      // ── PROHIBITED: 100% Online (TAMS cannot use these) ─────────────────────
      { id:'hist2610-431', num:'431', crn:'11582', instructor:'Martha Courtney Welch', type:'online', seats:450, maxSeats:450, notes:'100% online — PROHIBITED for TAMS.', meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      { id:'hist2610-432', num:'432', crn:'11747', instructor:'Kerry Lauren Goldmann',  type:'online', seats:450, maxSeats:450, notes:'100% online — PROHIBITED for TAMS.', meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },

      // ── Flipped pairs: Sec 402 (CRN 14125, Mitchener) + various recitations ──
      // Recitation 203 — Friday 8:00-8:50, WH 215
      { id:'hist2610-402-203', num:'402+203', crn:'14125/14073', instructor:'Donald Mitchener', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 402)'},{days:['Friday'],startH:8,startM:0,endH:8,endM:50,room:'WH 215',component:'In-Person Recitation (REC 203)'}] },
      // Recitation 209 — Friday 10:10-11:00, WH 215
      { id:'hist2610-402-209', num:'402+209', crn:'14125/14079', instructor:'Donald Mitchener', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 402)'},{days:['Friday'],startH:10,startM:10,endH:11,endM:0,room:'WH 215',component:'In-Person Recitation (REC 209)'}] },
      // Recitation 206 — Friday 9:05-9:55, WH 215
      { id:'hist2610-402-206', num:'402+206', crn:'14125/14076', instructor:'Donald Mitchener', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 402)'},{days:['Friday'],startH:9,startM:5,endH:9,endM:55,room:'WH 215',component:'In-Person Recitation (REC 206)'}] },
      // Recitation 207 — Monday 10:10-11:00, WH 221
      { id:'hist2610-402-207', num:'402+207', crn:'14125/14077', instructor:'Donald Mitchener', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 402)'},{days:['Monday'],startH:10,startM:10,endH:11,endM:0,room:'WH 221',component:'In-Person Recitation (REC 207)'}] },
      // Recitation 201 — Monday 8:00-8:50, WH 221
      { id:'hist2610-402-201', num:'402+201', crn:'14125/14071', instructor:'Donald Mitchener', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 402)'},{days:['Monday'],startH:8,startM:0,endH:8,endM:50,room:'WH 221',component:'In-Person Recitation (REC 201)'}] },
      // Recitation 202 — Wednesday 8:00-8:50, WH 221
      { id:'hist2610-402-202', num:'402+202', crn:'14125/14072', instructor:'Donald Mitchener', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 402)'},{days:['Wednesday'],startH:8,startM:0,endH:8,endM:50,room:'WH 221',component:'In-Person Recitation (REC 202)'}] },
      // Recitation 205 — Wednesday 9:05-9:55, WH 221
      { id:'hist2610-402-205', num:'402+205', crn:'14125/14075', instructor:'Donald Mitchener', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 402)'},{days:['Wednesday'],startH:9,startM:5,endH:9,endM:55,room:'WH 221',component:'In-Person Recitation (REC 205)'}] },
      // Recitation 204 — Monday 9:05-9:55, WH 221
      { id:'hist2610-402-204', num:'402+204', crn:'14125/14074', instructor:'Donald Mitchener', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 402)'},{days:['Monday'],startH:9,startM:5,endH:9,endM:55,room:'WH 221',component:'In-Person Recitation (REC 204)'}] },
      // Recitation 208 — Wednesday 10:10-11:00, WH 221
      { id:'hist2610-402-208', num:'402+208', crn:'14125/14078', instructor:'Donald Mitchener', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 402)'},{days:['Wednesday'],startH:10,startM:10,endH:11,endM:0,room:'WH 221',component:'In-Person Recitation (REC 208)'}] },

      // ── Sec 405 (CRN 14126, Todd) + recitations ──────────────────────────────
      // Recitation 210 — Tuesday 1:25-2:15, CHEM 109
      { id:'hist2610-405-210', num:'405+210', crn:'14126/14080', instructor:'Christopher Todd', type:'flipped', seats:50, maxSeats:50, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 405)'},{days:['Tuesday'],startH:13,startM:25,endH:14,endM:15,room:'CHEM 109',component:'In-Person Recitation (REC 210)'}] },
      // Recitation 212 — Thursday 1:25-2:15, BLB 070
      { id:'hist2610-405-212', num:'405+212', crn:'14126/14087', instructor:'Christopher Todd', type:'flipped', seats:50, maxSeats:50, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 405)'},{days:['Thursday'],startH:13,startM:25,endH:14,endM:15,room:'BLB 070',component:'In-Person Recitation (REC 212)'}] },
      // Recitation 211 — Tuesday 2:30-3:20, CHEM 109
      { id:'hist2610-405-211', num:'405+211', crn:'14126/14086', instructor:'Christopher Todd', type:'flipped', seats:50, maxSeats:50, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 405)'},{days:['Tuesday'],startH:14,startM:30,endH:15,endM:20,room:'CHEM 109',component:'In-Person Recitation (REC 211)'}] },

      // ── Sec 406 (CRN 14127, None/Staff) + recitations ────────────────────────
      // Recitation 215 — Tuesday 9:05-9:55, WH 312
      { id:'hist2610-406-215', num:'406+215', crn:'14127/14091', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 406)'},{days:['Tuesday'],startH:9,startM:5,endH:9,endM:55,room:'WH 312',component:'In-Person Recitation (REC 215)'}] },
      // Recitation 213 — Tuesday 8:00-8:50, WH 212
      { id:'hist2610-406-213', num:'406+213', crn:'14127/14088', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 406)'},{days:['Tuesday'],startH:8,startM:0,endH:8,endM:50,room:'WH 212',component:'In-Person Recitation (REC 213)'}] },
      // Recitation 214 — Thursday 9:05-9:55, CHIL 245
      { id:'hist2610-406-214', num:'406+214', crn:'14127/14090', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 406)'},{days:['Thursday'],startH:9,startM:5,endH:9,endM:55,room:'CHIL 245',component:'In-Person Recitation (REC 214)'}] },

      // ── Sec 407 (CRN 14128, Rex galindo,David) + recitations ─────────────────
      // Recitation 218 — Tuesday 11:15-12:05, LIFE A304
      { id:'hist2610-407-218', num:'407+218', crn:'14128/14099', instructor:'David Rex Galindo', type:'flipped', seats:50, maxSeats:50, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 407)'},{days:['Tuesday'],startH:11,startM:15,endH:12,endM:5,room:'LIFE A304',component:'In-Person Recitation (REC 218)'}] },
      // Recitation 216 — Tuesday 10:10-11:00, CURY 204
      { id:'hist2610-407-216', num:'407+216', crn:'14128/14094', instructor:'David Rex Galindo', type:'flipped', seats:50, maxSeats:50, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 407)'},{days:['Tuesday'],startH:10,startM:10,endH:11,endM:0,room:'CURY 204',component:'In-Person Recitation (REC 216)'}] },
      // Recitation 217 — Thursday 10:10-11:00, CURY 204
      { id:'hist2610-407-217', num:'407+217', crn:'14128/14097', instructor:'David Rex Galindo', type:'flipped', seats:50, maxSeats:50, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 407)'},{days:['Thursday'],startH:10,startM:10,endH:11,endM:0,room:'CURY 204',component:'In-Person Recitation (REC 217)'}] },

      // ── Sec 408 (CRN 14129, Todd) + recitations ──────────────────────────────
      // Recitation 219 — Monday 11:15-12:05, WH 212
      { id:'hist2610-408-219', num:'408+219', crn:'14129/14101', instructor:'Christopher Todd', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 408)'},{days:['Monday'],startH:11,startM:15,endH:12,endM:5,room:'WH 212',component:'In-Person Recitation (REC 219)'}] },
      // Recitation 221 — Friday 11:15-12:05, WH 121
      { id:'hist2610-408-221', num:'408+221', crn:'14129/14104', instructor:'Christopher Todd', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 408)'},{days:['Friday'],startH:11,startM:15,endH:12,endM:5,room:'WH 121',component:'In-Person Recitation (REC 221)'}] },
      // Recitation 220 — Wednesday 11:15-12:05, WH 212
      { id:'hist2610-408-220', num:'408+220', crn:'14129/14102', instructor:'Christopher Todd', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 408)'},{days:['Wednesday'],startH:11,startM:15,endH:12,endM:5,room:'WH 212',component:'In-Person Recitation (REC 220)'}] },

      // ── Sec 409 (CRN 14130, Staff) + recitations ─────────────────────────────
      { id:'hist2610-409-222', num:'409+222', crn:'14130/14105', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 409)'},{days:['Monday'],startH:13,startM:25,endH:14,endM:15,room:'WH 321',component:'In-Person Recitation (REC 222)'}] },
      { id:'hist2610-409-223', num:'409+223', crn:'14130/14106', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 409)'},{days:['Wednesday'],startH:13,startM:25,endH:14,endM:15,room:'WH 315',component:'In-Person Recitation (REC 223)'}] },

      // ── Sec 410 (CRN 14131, Staff) + recitations ─────────────────────────────
      { id:'hist2610-410-227', num:'410+227', crn:'14131/14110', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 410)'},{days:['Friday'],startH:14,startM:30,endH:15,endM:20,room:'WH 121',component:'In-Person Recitation (REC 227)'}] },
      { id:'hist2610-410-228', num:'410+228', crn:'14131/14109', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 410)'},{days:['Wednesday'],startH:14,startM:30,endH:15,endM:20,room:'WH 312',component:'In-Person Recitation (REC 228)'}] },

      // ── Sec 411 (CRN 14132, Staff) + recitations ─────────────────────────────
      { id:'hist2610-411-228b', num:'411+228', crn:'14132/14111', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 411)'},{days:['Monday'],startH:15,startM:35,endH:16,endM:25,room:'WH 112',component:'In-Person Recitation (REC 228)'}] },
      { id:'hist2610-411-229', num:'411+229', crn:'14132/14112', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 411)'},{days:['Wednesday'],startH:15,startM:35,endH:16,endM:25,room:'WH 121',component:'In-Person Recitation (REC 229)'}] },
      { id:'hist2610-411-230', num:'411+230', crn:'14132/14113', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 411)'},{days:['Friday'],startH:15,startM:35,endH:16,endM:25,room:'WH 112',component:'In-Person Recitation (REC 230)'}] },

      // ── Sec 412 (CRN 14133, Staff) + recitations ─────────────────────────────
      { id:'hist2610-412-233', num:'412+233', crn:'14133/14116', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 412)'},{days:['Thursday'],startH:14,startM:30,endH:15,endM:20,room:'ART 219',component:'In-Person Recitation (REC 233)'}] },
      { id:'hist2610-412-232', num:'412+232', crn:'14133/14115', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 412)'},{days:['Thursday'],startH:15,startM:35,endH:16,endM:25,room:'PEB 219',component:'In-Person Recitation (REC 232)'}] },
      { id:'hist2610-412-231', num:'412+231', crn:'14133/14114', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 412)'},{days:['Tuesday'],startH:15,startM:35,endH:16,endM:25,room:'PEB 219',component:'In-Person Recitation (REC 231)'}] },

      // ── Sec 413 (CRN 14134, Staff) + recitations ─────────────────────────────
      { id:'hist2610-413-234', num:'413+234', crn:'14134/14117', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 413)'},{days:['Tuesday'],startH:14,startM:20,endH:15,endM:10,room:'WH 217',component:'In-Person Recitation (REC 234)'}] },
      { id:'hist2610-413-236', num:'413+236', crn:'14134/14119', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 413)'},{days:['Thursday'],startH:11,startM:15,endH:12,endM:5,room:'MATT 113',component:'In-Person Recitation (REC 236)'}] },
      { id:'hist2610-413-235', num:'413+235', crn:'14134/14118', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 413)'},{days:['Thursday'],startH:14,startM:20,endH:15,endM:10,room:'WH 217',component:'In-Person Recitation (REC 235)'}] },

      // ── Sec 414 (CRN 14135, Staff) + recitations ─────────────────────────────
      { id:'hist2610-414-238', num:'414+238', crn:'14135/14121', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 414)'},{days:['Wednesday'],startH:12,startM:20,endH:13,endM:10,room:'WH 315',component:'In-Person Recitation (REC 238)'}] },
      { id:'hist2610-414-237', num:'414+237', crn:'14135/14120', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 414)'},{days:['Monday'],startH:12,startM:20,endH:13,endM:10,room:'MATT 102',component:'In-Person Recitation (REC 237)'}] },
      { id:'hist2610-414-239', num:'414+239', crn:'14135/14122', instructor:'Staff', type:'flipped', seats:34, maxSeats:34, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture (CRE 414)'},{days:['Friday'],startH:12,startM:20,endH:13,endM:10,room:'WH 121',component:'In-Person Recitation (REC 239)'}] },
    ],
  },

  'HIST 2620': {
    name: 'United States since 1865',
    credits: 3,
    verified: false,
    notes: 'Flipped model available. Pair online CRE (not 431/432) with in-person REC. ⚠ Verify in myUNT.',
    sections: [
      {
        id:'hist2620-cre-rec-mon', num:'CRE + REC (Mon)', crn:'TBD', instructor:'TBD — verify in myUNT',
        type:'flipped', seats:null,
        meetings:[
          {days:[],startH:0,startM:0,endH:0,endM:0,room:'Online (Canvas)',component:'Online Lecture'},
          {days:['Monday'],startH:11,startM:10,endH:12,endM:0,room:'WH 114',component:'In-Person Recitation'},
        ],
      },
      {
        id:'hist2620-cre-rec-tue', num:'CRE + REC (Tue)', crn:'TBD', instructor:'TBD — verify in myUNT',
        type:'flipped', seats:null,
        meetings:[
          {days:[],startH:0,startM:0,endH:0,endM:0,room:'Online (Canvas)',component:'Online Lecture'},
          {days:['Tuesday'],startH:11,startM:0,endH:11,endM:50,room:'WH 120',component:'In-Person Recitation'},
        ],
      },
    ],
  },

  'PSYC 1000': {
    name: 'Introduction to Psychology',
    credits: 3,
    verified: false,
    notes: '⚠ Verify in myUNT.',
    sections: [
      { id:'psyc1000-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:9,  startM:5, endH:9, endM:55, room:'CHIL 110',component:'Lecture'}] },
      { id:'psyc1000-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:9,  startM:30,endH:10,endM:50, room:'CHIL 110',component:'Lecture'}] },
    ],
  },

  'PSCI 2305': {
    name: 'National Government',
    credits: 3,
    verified: false,
    notes: 'TAMS requires PSCI 2305 or 2306. Cannot take Honors 2315/2316. ⚠ Verify in myUNT.',
    sections: [
      { id:'psci2305-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:9,  startM:5, endH:9, endM:55, room:'WH 220',component:'Lecture'}] },
      { id:'psci2305-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:9,  startM:30,endH:10,endM:50, room:'WH 220',component:'Lecture'}] },
    ],
  },

  'PSCI 2306': {
    // Verified from myUNT screenshots 3/16/2026 — 18 options
    // Note: the screenshot shows PSCI 2306 "US and Texas Constitutions and Institutions"
    name: 'US and Texas Constitutions and Institutions',
    credits: 3,
    verified: true,
    notes: 'TAMS requires PSCI 2305 or 2306. Cannot take Honors 2315/2316.',
    sections: [
      // 100% Online sections (prohibited for TAMS unless required and no other format available)
      { id:'psci2306-401', num:'401', crn:'12300', instructor:'Chad Michael King',      type:'online', seats:200, maxSeats:200, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      { id:'psci2306-402', num:'402', crn:'12347', instructor:'Leo Moradi',             type:'online', seats:200, maxSeats:200, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      { id:'psci2306-403', num:'403', crn:'12694', instructor:'Staff',                  type:'online', seats:200, maxSeats:200, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      { id:'psci2306-405', num:'405', crn:'13672', instructor:'Yu-hsien Sung',          type:'online', seats:200, maxSeats:200, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      { id:'psci2306-406', num:'406', crn:'5878',  instructor:'Staff',                  type:'online', seats:125, maxSeats:125, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      // In-person sections (Frisco)
      { id:'psci2306-501', num:'501', crn:'13829', instructor:'Staff', type:'inperson', seats:40, maxSeats:40, notes:'Frisco — not for TAMS.', meetings:[{days:['Tuesday','Thursday'],startH:12,startM:30,endH:13,endM:50,room:'No Facility Assigned',component:'Lecture'}] },
      { id:'psci2306-502', num:'502', crn:'13830', instructor:'Staff', type:'inperson', seats:40, maxSeats:40, notes:'Frisco — not for TAMS.', meetings:[{days:['Tuesday','Thursday'],startH:14,startM:0, endH:15,endM:20,room:'No Facility Assigned',component:'Lecture'}] },
      // 8-week sections (prohibited for TAMS)
      { id:'psci2306-404', num:'404', crn:'12897', instructor:'Staff',                  type:'online', seats:200, maxSeats:200, notes:'8-week section — prohibited for TAMS.', meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      { id:'psci2306-482', num:'482', crn:'12695', instructor:'Staff',                  type:'online', seats:200, maxSeats:200, notes:'8-week section — prohibited for TAMS.', meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online'}] },
      // Flipped pairs: Sec 450 (CRN 13976, online, Cox,Gloria S.) + various in-person recitations
      { id:'psci2306-450-706', num:'450+706', crn:'13976/13972', instructor:'Chad Michael King',     type:'flipped', seats:70, maxSeats:70, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture'},{days:['Thursday'],startH:13,startM:25,endH:14,endM:15,room:'ART 223',component:'In-Person Recitation'}] },
      { id:'psci2306-450-703', num:'450+703', crn:'13976/13969', instructor:'Leo Moradi',            type:'flipped', seats:70, maxSeats:70, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture'},{days:['Friday'],   startH:10,startM:10,endH:11,endM:0, room:'ENV 130',component:'In-Person Recitation'}] },
      { id:'psci2306-450-701', num:'450+701', crn:'13976/13967', instructor:'Leo Moradi',            type:'flipped', seats:70, maxSeats:70, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture'},{days:['Monday'],  startH:10,startM:10,endH:11,endM:0, room:'ENV 130',component:'In-Person Recitation'}] },
      { id:'psci2306-450-708', num:'450+708', crn:'13976/13974', instructor:'Kimi Lynn King',        type:'flipped', seats:70, maxSeats:70, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture'},{days:['Wednesday'],startH:10,startM:10,endH:11,endM:0, room:'ENV 110',component:'In-Person Recitation'}] },
      { id:'psci2306-450-705', num:'450+705', crn:'13976/13971', instructor:'Chad Michael King',     type:'flipped', seats:70, maxSeats:70, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture'},{days:['Thursday'],startH:12,startM:20,endH:13,endM:10,room:'ART 223',component:'In-Person Recitation'}] },
      { id:'psci2306-450-702', num:'450+702', crn:'13976/13968', instructor:'Leo Moradi',            type:'flipped', seats:70, maxSeats:70, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture'},{days:['Wednesday'],startH:10,startM:10,endH:11,endM:0, room:'ENV 130',component:'In-Person Recitation'}] },
      { id:'psci2306-450-707', num:'450+707', crn:'13976/13973', instructor:'Kimi Lynn King',        type:'flipped', seats:70, maxSeats:70, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture'},{days:['Monday'],  startH:10,startM:10,endH:11,endM:0, room:'ENV 110',component:'In-Person Recitation'}] },
      { id:'psci2306-450-704', num:'450+704', crn:'13976/13970', instructor:'Chad Michael King',     type:'flipped', seats:70, maxSeats:70, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture'},{days:['Tuesday'],  startH:12,startM:20,endH:13,endM:10,room:'ART 223',component:'In-Person Recitation'}] },
      { id:'psci2306-450-709', num:'450+709', crn:'13976/13975', instructor:'Kimi Lynn King',        type:'flipped', seats:70, maxSeats:70, meetings:[{days:[],startH:0,startM:0,endH:0,endM:0,room:'UNT Internet Course',component:'Online Lecture'},{days:['Wednesday'],startH:11,startM:15,endH:12,endM:5, room:'ENV 130',component:'In-Person Recitation'}] },
    ],
  },

  'ECON 1100': {
    name: 'Introduction to Economics',
    credits: 3,
    verified: false,
    notes: '⚠ Verify in myUNT.',
    sections: [
      { id:'econ1100-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'BUS 130',component:'Lecture'}] },
      { id:'econ1100-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:12,startM:30,endH:13,endM:50, room:'BUS 130',component:'Lecture'}] },
    ],
  },

  'PHIL 1010': {
    name: 'Introduction to Philosophy',
    credits: 3,
    verified: false,
    notes: '⚠ Verify in myUNT.',
    sections: [
      { id:'phil1010-001', num:'001', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Monday','Wednesday','Friday'], startH:10,startM:10,endH:11,endM:0,  room:'WH 102',component:'Lecture'}] },
      { id:'phil1010-002', num:'002', crn:'', instructor:'TBD — verify in myUNT', type:'inperson', seats:null, meetings:[{days:['Tuesday','Thursday'],          startH:14,startM:0, endH:15,endM:20, room:'WH 102',component:'Lecture'}] },
    ],
  },

  'TAMS 1000': {
    name: 'TAMS Seminar',
    credits: 1,
    verified: true,
    notes: 'Required. Monday 5:00–6:00 PM. Keep this block free.',
    sections: [
      {
        id:'tams1000-001', num:'001', crn:'', instructor:'TAMS Staff',
        type:'inperson', seats:250, tamsDesignated:true,
        meetings:[{days:['Monday'],startH:17,startM:0,endH:18,endM:0,room:'Inspire',component:'Seminar'}],
      },
    ],
  },

};

// ─── HELPERS ─────────────────────────────────────────────────────────────────

export function lookupCourse(key) {
  return REAL_COURSES[key.trim().toUpperCase()] || null;
}

export function searchCourses(query) {
  const q = query.trim().toUpperCase();
  return Object.entries(REAL_COURSES)
    .filter(([k,v]) => k.includes(q) || v.name.toUpperCase().includes(q))
    .map(([k,v]) => ({ key:k, name:v.name, credits:v.credits, verified:v.verified!==false }))
    .slice(0, 10);
}

export function fmtTime(h, m) {
  if (!h && !m) return '';
  const ap = h >= 12 ? 'PM' : 'AM';
  const hh = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return `${hh}:${m < 10 ? '0' : ''}${m}${ap}`;
}
