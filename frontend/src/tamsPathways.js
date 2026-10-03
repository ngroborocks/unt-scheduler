// ─── TAMS ACADEMIC TRACKS ────────────────────────────────────────────────────
// The two TAMS years of every track on the official page:
//   https://tams.unt.edu/academics/academic-tracks/index.html (Classes of 2027 & 2028)
// Only the TAMS years are here (UNT junior/senior years aren't scheduled as TAMS).
//
// A slot is one line of the page:
//   c('MATH 1710')                       a required course
//   any('CHEM 1420', 'CHEM 1423')        equivalent options; the builder picks whichever fits
//   pick('MATH 1710', 'MATH 1720')       the student chooses (placement etc.); first is the default
//   other('Elective', '1–4 hrs')         not a specific course; listed, never added
// `note` carries the page's caveats. Credit hours come from the page too (CREDITS below).

const c = (key, note) => ({ kind: 'course', options: [key], note });
const any = (...args) => { const note = typeof args.at(-1) === 'object' ? args.pop().note : undefined; return { kind: 'any', options: args, note }; };
const pick = (...args) => { const note = typeof args.at(-1) === 'object' ? args.pop().note : undefined; return { kind: 'pick', options: args, note }; };
const other = (label, note) => ({ kind: 'other', options: [], label, note });

const ENGL_LIT = ['ENGL 2331', 'ENGL 2321', 'ENGL 2326', 'ENGL 2341', 'ENGL 2351'];
const SEMINAR = other('TAMS Seminar', '0 hrs');
const PLACEMENT = { note: 'Depends on your math placement' };

// Year-one rows shared by most engineering / computing tracks.
const ENG_FALL1 = (third) => [c('MATH 1710'), c('ENGL 1315'), third, any('CHEM 1410', 'CHEM 1413'), c('CHEM 1430'), SEMINAR];
const ENG_SPRING1 = (...third) => [c('MATH 1720', 'Placed into MATH 1650? Take MATH 1720 in the summer'), c('ENGL 1325'), ...third, any('CHEM 1420', 'CHEM 1423'), c('CHEM 1440'), SEMINAR];
const SCI_FALL1 = [c('BIOL 1711'), c('BIOL 1760'), c('CHEM 1410'), c('CHEM 1430'), c('ENGL 1315'), c('MATH 1710'), SEMINAR];
const SCI_SPRING1 = [c('BIOL 1722'), c('CHEM 1420'), c('CHEM 1440'), c('ENGL 1325'), c('MATH 1720'), c('HIST 2610'), SEMINAR];

export const PATHWAYS = [
  { id: 'general', name: 'General Math and Science', terms: {
    fall1:   [c('BIOL 1711'), c('BIOL 1761'), any('CHEM 1410', 'CHEM 1413'), c('CHEM 1430'), c('ENGL 1315'), pick('MATH 1710', 'MATH 1650', PLACEMENT)],
    spring1: [c('BIOL 1722'), any('CHEM 1420', 'CHEM 1423'), c('CHEM 1440'), c('ENGL 1325'), pick('MATH 1720', 'MATH 1710', PLACEMENT), other('Elective(s)', '1–4 hrs')],
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), any(...ENGL_LIT), c('HIST 2610'), c('MATH 1720', 'MATH 1720 or higher'), other('Elective(s)', '3–4 hrs')],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), any(...ENGL_LIT), c('HIST 2620'), any('PSCI 2305', 'PSCI 2306'), other('Elective(s)', '3–4 hrs')],
  } },
  { id: 'math', name: 'Mathematics 2+2 with Grad Track', terms: {
    fall1:   [any('CHEM 1410', 'CHEM 1413'), c('CHEM 1430'), c('CSCE 1030'), c('MATH 1710'), c('ENGL 1315')],
    spring1: [any('CHEM 1420', 'CHEM 1423'), c('CHEM 1440'), c('CSCE 1040'), c('MATH 1720'), c('MATH 2000'), c('ENGL 1325'), other('Elective(s)', '0–3 hrs')],
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), c('MATH 2700'), c('HIST 2610'), c('ENGL 2331'), any('PSCI 2305', 'PSCI 2306'), other('Elective(s)', '0–3 hrs')],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), c('MATH 2730'), c('HIST 2620'), c('TECM 2700'), pick('MATH 3000', { note: 'Optional — can be taken in the summer' }), other('Elective(s)', '0–3 hrs')],
  } },
  { id: 'chem', name: 'Chemistry 2+2 with Grad Track', note: 'Requires a minor in mathematics, computer science, physics, biology, geology, or materials science.', terms: {
    fall1: SCI_FALL1,
    spring1: SCI_SPRING1,
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), any(...ENGL_LIT), c('HIST 2620'), c('MATH 2730'), c('CHEM 2370', 'Requires a 3.70 GPA and Associate Dean approval'), c('CHEM 3210'), c('CHEM 1400'), SEMINAR],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), any(...ENGL_LIT), any('PSCI 2305', 'PSCI 2306'), c('MATH 2700'), c('CHEM 2380'), c('CHEM 3220'), SEMINAR],
  } },
  { id: 'phys', name: 'Physics with Grad Track', terms: {
    fall1: SCI_FALL1,
    spring1: SCI_SPRING1,
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), any(...ENGL_LIT), c('HIST 2620'), c('MATH 2730'), c('MATH 3410'), SEMINAR],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), other('Social and Behavioral Sciences', '3 hrs'), any('PSCI 2305', 'PSCI 2306'), c('MATH 2700'), any(...ENGL_LIT), SEMINAR],
  } },
  { id: 'cs-cs', name: 'Computer Science → Computer Science', terms: {
    fall1: ENG_FALL1(c('CSCE 1010')),
    spring1: ENG_SPRING1(c('CSCE 1030'), c('CSCE 1015'), other('Elective', '1–4 hrs')),
    fall2:   [c('MATH 2700'), c('PHYS 1710'), c('PHYS 1730'), c('ENGL 2331'), any('HIST 2610', 'HIST 2620'), c('CSCE 1040'), SEMINAR],
    spring2: [any('PSCI 2305', 'PSCI 2306'), c('PHYS 2220'), c('PHYS 2240'), c('TECM 2700'), any('HIST 2610', 'HIST 2620'), c('CSCE 2100'), SEMINAR],
  } },
  { id: 'cs-ce', name: 'Computer Science → Computer Engineering', terms: {
    fall1: ENG_FALL1(c('CSCE 1010')),
    spring1: ENG_SPRING1(c('CSCE 1030'), c('CSCE 1015'), other('Elective', '1–4 hrs')),
    fall2:   [c('MATH 2730'), c('PHYS 1710'), c('PHYS 1730'), c('ENGL 2331'), any('HIST 2610', 'HIST 2620'), c('CSCE 1040'), SEMINAR],
    spring2: [c('MATH 2700'), c('PHYS 2220'), c('PHYS 2240'), any('PSCI 2305', 'PSCI 2306'), any('HIST 2610', 'HIST 2620'), c('CSCE 2100'), SEMINAR],
  } },
  { id: 'cs-it', name: 'Computer Science → Information Technology', terms: {
    fall1: ENG_FALL1(c('CSCE 1010')),
    spring1: ENG_SPRING1(c('CSCE 1030'), other('Elective', '1–4 hrs'), c('CSCE 1015')),
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), c('ENGL 2331'), any('HIST 2610', 'HIST 2620'), c('CSCE 1040'), any('PSCI 2305', 'PSCI 2306'), any('MATH 1680', 'MATH 3370'), SEMINAR],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), c('TECM 2700'), any('HIST 2610', 'HIST 2620'), c('CSCE 2100'), any('PSCI 2305', 'PSCI 2306'), SEMINAR],
  } },
  { id: 'ds', name: 'Data Science', terms: {
    fall1:   [c('MATH 1710'), c('ENGL 1315'), c('CSCE 1030'), c('CSCE 1015'), any('CHEM 1410', 'CHEM 1413'), c('CHEM 1430'), SEMINAR],
    spring1: [c('MATH 1720', 'Placed into MATH 1650? You may need MATH 1720 in the summer'), c('ENGL 1325'), c('DTSC 3020'), any('CHEM 1420', 'CHEM 1423'), c('CHEM 1440'), c('DTSC 3010'), SEMINAR],
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), c('ENGL 2331'), c('HIST 2610'), c('MATH 2730'), c('CSCE 1040'), SEMINAR],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), c('MATH 3680'), c('HIST 2620'), c('MATH 2700'), any('PSCI 2305', 'PSCI 2306'), SEMINAR],
  } },
  { id: 'meen', name: 'Mechanical and Energy Engineering', terms: {
    fall1: ENG_FALL1(c('MEEN 1000')),
    spring1: ENG_SPRING1(c('ENGR 1304'), other('Elective', '1–4 hrs')),
    fall2:   [c('MATH 2730'), c('PHYS 1710'), c('PHYS 1730'), c('ENGL 2331'), any('HIST 2610', 'HIST 2620'), any('PSCI 2305', 'PSCI 2306'), SEMINAR],
    spring2: [c('MATH 2700'), c('PHYS 2220'), c('PHYS 2240'), c('TECM 2700'), any('HIST 2610', 'HIST 2620'), c('ENGR 2301'), SEMINAR],
  } },
  { id: 'mtse', name: 'Materials Science and Engineering', terms: {
    fall1: ENG_FALL1(c('MTSE 1100')),
    spring1: ENG_SPRING1(c('MTSE 3000')),
    fall2:   [c('MATH 2730'), c('PHYS 1710'), c('PHYS 1730'), c('ENGL 2331'), any('HIST 2610', 'HIST 2620'), c('MTSE 3003'), any('PSCI 2305', 'PSCI 2306'), SEMINAR],
    spring2: [c('MATH 3410'), c('PHYS 2220'), c('PHYS 2240'), c('TECM 2700'), any('HIST 2610', 'HIST 2620'), c('MTSE 3001'), SEMINAR],
  } },
  { id: 'eeng', name: 'Electrical Engineering', terms: {
    fall1: ENG_FALL1(c('CSCE 1030')),
    spring1: ENG_SPRING1(c('EENG 1910'), other('Elective', '1–4 hrs')),
    fall2:   [c('MATH 2730'), c('PHYS 1710'), c('PHYS 1730'), c('ENGL 2331'), c('HIST 2610'), c('EENG 2710'), c('EENG 2711', 'The page lists it as "EENG lab"'), SEMINAR],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), c('HIST 2620'), any('PSCI 2305', 'PSCI 2306'), c('MATH 3410'), c('TECM 2700'), SEMINAR],
  } },
  { id: 'meet', name: 'Mechanical Engineering Technology', terms: {
    fall1: ENG_FALL1(c('CSCE 1030')),
    spring1: ENG_SPRING1(c('ENGR 1030'), other('Elective', '1–4 hrs')),
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), c('ENGL 2331'), any('HIST 2610', 'HIST 2620'), c('ENGR 1304'), any('PSCI 2305', 'PSCI 2306'), SEMINAR],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), c('TECM 2700'), any('HIST 2610', 'HIST 2620'), c('ENGR 2301'), any('PSCI 2305', 'PSCI 2306'), SEMINAR],
  } },
  { id: 'cnet', name: 'Construction Engineering Technology', terms: {
    fall1:   [pick('MATH 1710', 'MATH 1650', 'MATH 1720', PLACEMENT), c('ENGL 1315'), c('CNET 1160'), any('CHEM 1410', 'CHEM 1413'), c('CHEM 1430'), SEMINAR],
    spring1: [c('MATH 1720'), c('ENGL 1325'), c('ENGR 1030'), any('CHEM 1420', 'CHEM 1423'), c('CHEM 1440'), other('Elective', '1–4 hrs'), SEMINAR],
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), c('ENGL 2331'), any('HIST 2610', 'HIST 2620'), any('CNET 1160', 'CNET 2300'), c('TECM 2700'), SEMINAR],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), any('HIST 2610', 'HIST 2620'), any('PSCI 2305', 'PSCI 2306'), c('ENGR 2301'), any('CNET 2180', 'CNET 2300'), SEMINAR],
  } },
  { id: 'do', name: '3+4 Pathway to Doctor of Osteopathy', note: 'TAMS does not recommend the 3+4 pathway unless you have a health-profession connection or a year of volunteering/shadowing. Students starting in MATH 1650 can\'t formally pursue it.', terms: {
    fall1:   [c('BIOL 1711'), c('BIOL 1761'), any('CHEM 1410', 'CHEM 1413'), c('CHEM 1430'), c('ENGL 1315'), c('MATH 1710'), SEMINAR],
    spring1: [c('BIOL 1722'), any('CHEM 1420', 'CHEM 1423'), c('CHEM 1440'), any('PSCI 2305', 'PSCI 2306', { note: 'Or take it in Summer 1' }), c('ENGL 1325'), c('MATH 1720'), SEMINAR],
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), c('CHEM 2370'), c('CHEM 3210'), c('BIOL 2301'), c('BIOL 2311'), any('HIST 2610', 'HIST 2620'), SEMINAR],
    spring2: [c('PHYS 2220'), c('PHYS 2240'), c('CHEM 2380'), c('CHEM 3220'), c('BIOL 2302'), c('BIOL 2312'), any('HIST 2610', 'HIST 2620'), any('ENGL 2321', 'ENGL 2326', 'ENGL 2341', 'ENGL 2351'), SEMINAR],
  } },
  { id: 'pubh', name: 'BS in Public Health', terms: {
    fall1:   [c('BIOL 1711'), c('BIOL 1761'), c('ENGL 1315'), c('PUBH 1010'), pick('MATH 1650', 'MATH 1710', 'MATH 1720', { note: 'MATH 1650 or higher, by placement' }), SEMINAR],
    spring1: [c('BIOL 1722'), c('ENGL 1325'), pick('MATH 1710', 'MATH 1720', PLACEMENT), c('MATH 1680'), SEMINAR],
    fall2:   [any('CHEM 1410', 'CHEM 1413'), c('CHEM 1430'), any('ENGL 2210', 'ENGL 2220', ...ENGL_LIT), c('HIST 2610'), c('PUBH 3010', 'Online on the TAMS page — TAMS mode hides online sections'), c('PSCI 2305'), SEMINAR],
    spring2: [any('CHEM 1420', 'CHEM 1423'), c('CHEM 1440'), c('HIST 2620'), c('PUBH 4015'), c('PUBH 2010', 'Online on the TAMS page — TAMS mode hides online sections'), c('PSYC 1630'), SEMINAR],
  } },
  { id: 'music', name: 'Music Track', note: 'A math course every semester of the first year (by placement). MUAM/MUAC lessons are arranged with the College of Music, so they aren\'t added here.', terms: {
    fall1:   [pick('MATH 1710', 'MATH 1650', PLACEMENT), any('BIOL 1711', 'BIOL 1710'), any('BIOL 1761', 'BIOL 1760'), c('ENGL 1315'), other('MUAM/MUAC Lessons', '2–3 hrs'), any('MULB 1810', 'MULB 1815')],
    spring1: [pick('MATH 1720', 'MATH 1710', PLACEMENT), c('CHEM 1410'), c('CHEM 1430'), c('ENGL 1325'), other('MUAM/MUAC Lessons', '2–3 hrs'), any('MULB 1810', 'MULB 1815'), c('MUMH 1610'), other('Elective(s)', '1–3 hrs')],
    fall2:   [pick('MATH 1720', 'CSCE 1030', { note: 'CSCE 1030 if you finished Calculus II in year one' }), c('HIST 2610'), c('PHYS 1270'), c('MUTH 1400'), c('MUTH 1410'), other('MUAM/MUAC Lessons', '2–3 hrs'), any('MULB 1810', 'MULB 1815'), c('MUAG 1011'), other('Elective(s)', '1–3 hrs')],
    spring2: [any('PSCI 2305', 'PSCI 2306'), c('HIST 2620'), c('MUTH 1500'), c('MUTH 1510'), other('MUAM/MUAC Lessons', '2–3 hrs'), any('MULB 1810', 'MULB 1815'), c('MUAG 1012'), other('Elective(s)', '1–3 hrs')],
  } },
  { id: 'art', name: 'Visual Arts and Design Track', note: 'A math course every semester of the first year (by placement). Take either the biology sequence or the chemistry sequence.', terms: {
    fall1:   [pick('MATH 1710', 'MATH 1650', PLACEMENT), pick('BIOL 1711', 'CHEM 1410', { note: 'Biology (with BIOL 1761 lab) or chemistry (with CHEM 1430 lab)' }), pick('BIOL 1761', 'CHEM 1430', { note: 'The lab for the sequence you chose' }), c('ENGL 1315'), c('ART 1600'), SEMINAR],
    spring1: [pick('MATH 1720', 'MATH 1710', PLACEMENT), pick('BIOL 1722', 'CHEM 1420', { note: 'Continue the sequence you started; chemistry also needs CHEM 1440' }), c('ENGL 1325'), c('ART 1700'), c('ART 1301'), SEMINAR],
    fall2:   [c('PHYS 1710'), c('PHYS 1730'), pick('MATH 1720', 'CSCE 1030', 'CNET 2300', 'ENGR 1304'), any('HIST 2610', 'HIST 2620'), c('ART 1800'), other('ENGL literature (2000–4000 level)', '3 hrs'), SEMINAR],
    spring2: [any('PSCI 2305', 'PSCI 2306'), pick('CSCE 1030', 'CSCE 1040', 'CNET 2300', 'ENGR 1304'), any('HIST 2610', 'HIST 2620'), c('ART 1900'), other('ENGL literature (2000–4000 level)', '3 hrs'), SEMINAR],
  } },
];

// Which semesters of the TAMS years match a term: Spring terms → spring1/spring2.
export function termsFor(termLabel) {
  const spring = /spring/i.test(termLabel || '');
  return spring
    ? [{ id: 'spring1', label: 'First year (Spring 1)' }, { id: 'spring2', label: 'Second year (Spring 2)' }]
    : [{ id: 'fall1', label: 'First year (Fall 1)' }, { id: 'fall2', label: 'Second year (Fall 2)' }];
}

// Official credit hours from the same page, where it gives them per course.
// backend/course-info.json carries these into the catalog.
export const CREDITS = {
  'BIOL 1710': 3, 'BIOL 1711': 3, 'BIOL 1720': 3, 'BIOL 1722': 3, 'BIOL 1760': 2, 'BIOL 1761': 2,
  'BIOL 2301': 3, 'BIOL 2302': 3, 'BIOL 2311': 1, 'BIOL 2312': 1,
  'CHEM 1400': 1, 'CHEM 1410': 3, 'CHEM 1413': 3, 'CHEM 1420': 3, 'CHEM 1423': 3, 'CHEM 1430': 1, 'CHEM 1440': 1,
  'CHEM 2370': 3, 'CHEM 2380': 3, 'CHEM 3210': 1, 'CHEM 3220': 1,
  'ENGL 1315': 3, 'ENGL 1325': 3, 'ENGL 2210': 3, 'ENGL 2220': 3, 'ENGL 2321': 3, 'ENGL 2326': 3, 'ENGL 2331': 3, 'ENGL 2341': 3, 'ENGL 2351': 3,
  'HIST 2610': 3, 'HIST 2620': 3, 'PSCI 2305': 3, 'PSCI 2306': 3,
  'MATH 1650': 5, 'MATH 1680': 3, 'MATH 1710': 4, 'MATH 1720': 3, 'MATH 2000': 3, 'MATH 2700': 3, 'MATH 2730': 3,
  'MATH 3000': 3, 'MATH 3370': 3, 'MATH 3410': 3, 'MATH 3680': 3,
  'PHYS 1270': 3, 'PHYS 1710': 3, 'PHYS 1730': 1, 'PHYS 2220': 3, 'PHYS 2240': 1,
  'CSCE 1010': 3, 'CSCE 1015': 1, 'CSCE 1030': 3, 'CSCE 1040': 3, 'CSCE 2100': 3,
  'DTSC 3010': 3, 'DTSC 3020': 3, 'TECM 2700': 3,
  'MEEN 1000': 2, 'ENGR 1030': 3, 'ENGR 1304': 3, 'ENGR 2301': 3,
  'MTSE 1100': 3, 'MTSE 3000': 3, 'MTSE 3001': 3, 'MTSE 3003': 1,
  'EENG 1910': 3, 'EENG 2710': 3, 'EENG 2711': 1, 'CNET 1160': 3, 'CNET 2180': 3, 'CNET 2300': 3,
  'PUBH 1010': 3, 'PUBH 2010': 3, 'PUBH 3010': 3, 'PUBH 4015': 3, 'PSYC 1630': 3,
  'MULB 1810': 1, 'MULB 1815': 1, 'MUMH 1610': 3, 'MUTH 1400': 2, 'MUTH 1410': 2, 'MUTH 1500': 2, 'MUTH 1510': 2,
  'MUAG 1011': 1, 'MUAG 1012': 1, 'ART 1301': 3, 'ART 1600': 3, 'ART 1700': 3, 'ART 1800': 3, 'ART 1900': 3,
};
