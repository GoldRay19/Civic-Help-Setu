/**
 * Official sources behind the guidance. Refresh process:
 * docs/issue-5832-hospital-feedback-recovery.md
 */
export const SOURCES = Object.freeze({
  meraLaunch: {
    title: 'The Health Minister launches "Mera Aspataal / My Hospital" initiative',
    publisher: 'Press Information Bureau, Ministry of Health and Family Welfare',
    url: 'https://www.pib.gov.in/newsite/PrintRelease.aspx?relid=149307',
    published: '2016-08-29',
    checked: '2026-12-26',
  },
  meraNote: {
    title: 'Mera Asptaal (programme note)',
    publisher: 'National Health Systems Resource Centre',
    url: 'https://qps.nhsrcindia.org/sites/default/files/2022-04/Mera_Asptaal.pdf',
    published: null,
    checked: '2026-12-26',
  },
  meraPortal: {
    title: 'Mera Aspataal feedback portal',
    publisher: 'Ministry of Health and Family Welfare',
    url: 'https://meraaspataal.mohfw.gov.in/',
    published: null,
    checked: '2026-12-26',
    unreachable: true,
  },
  charter: {
    title: "Charter of Patients' Rights and Responsibilities",
    publisher: 'National Council for Clinical Establishments (MoHFW)',
    url: 'https://clinicalestablishments.mohfw.gov.in/sites/default/files/2023-06/3181.pdf',
    published: '2021-08-23',
    checked: '2026-12-26',
  },
  cpgrams: {
    title: 'CPGRAMS public grievance portal',
    publisher: 'Department of Administrative Reforms and Public Grievances',
    url: 'https://pgportal.gov.in/',
    published: '2026-12-24',
    checked: '2026-12-26',
  },
  pmjay: {
    title: 'Steps taken to Strengthen Healthcare access under AB-PMJAY',
    publisher: 'Press Information Bureau, Ministry of Health and Family Welfare',
    url: 'https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2099547&reg=48&lang=2',
    published: '2025-02-04',
    checked: '2026-12-26',
  },
});

export const GUIDE_STEPS = Object.freeze([
  {
    id: 'feedback',
    title: 'Give feedback on your visit',
    text: 'Mera Aspataal (My Hospital) is the national patient feedback system for public and empanelled private hospitals. It was set up to work by SMS, outbound calls, a mobile app and a web portal.',
    sourceIds: ['meraLaunch', 'meraNote', 'meraPortal'],
  },
  {
    id: 'hospital',
    title: 'Complain to the hospital first',
    text: "The 2021 patients' rights charter of the National Council for Clinical Establishments says every hospital shall have a time-bound grievance system, with a grievance officer whose contact details are displayed. It also says the district registering authority's details are displayed, for when you are not satisfied. It reaches hospitals through State and Union Territory adoption, so check what applies where you are.",
    sourceIds: ['charter'],
  },
  {
    id: 'records',
    title: 'Ask for your records',
    text: 'The charter lists a right to a copy of your case papers, records, investigation reports and itemised bill.',
    sourceIds: ['charter'],
  },
  {
    id: 'pmjay',
    title: 'If you were treated under Ayushman Bharat PM-JAY',
    text: 'Beneficiaries can file a grievance on the Centralized Grievance Redressal Management System (CGRMS), by calling 14555, by email, or by letter to the State Health Agency.',
    sourceIds: ['pmjay'],
  },
  {
    id: 'cpgrams',
    title: 'Escalate on the public grievance portal',
    text: 'CPGRAMS takes grievances about service delivery by public authorities. You need to register, there is no fee, you can track a registration ID and appeal. It does not take up RTI matters, matters in court, religious matters or most service matters of government employees.',
    sourceIds: ['cpgrams'],
  },
]);

export const NOT_PUBLISHED = Object.freeze([
  'A national time limit for a hospital to reply to a complaint: not found in the sources above.',
  'State and district rules, officers and phone numbers: not available on this page. Ask the hospital or your State health department.',
  'Whether your feedback changed anything at a particular hospital: not published in the sources above.',
]);

const REGISTER = 'Register on the CPGRAMS portal (only if you use that route)';

export const CHECKLIST_ITEMS = Object.freeze([
  REGISTER,
  'Note the date of your visit and the department',
  'Write what happened in your own words, without other patients\' details',
  'Ask for a copy of your records and itemised bill',
  'Note the grievance officer\'s name shown at the hospital',
  'Keep the acknowledgement or registration number',
]);

export const CHECKLIST_REQUIREMENTS = Object.freeze({
  [REGISTER]: {
    type: 'conditional',
    condition: 'you complain through CPGRAMS, which only accepts grievances from registered users.',
  },
  ...Object.fromEntries(CHECKLIST_ITEMS.slice(1).map((label) => [label, { type: 'optional' }])),
});

const YEAR = 365.25 * 86400000;

// Reasons to double-check a source. The age limits are this page's own rule.
export function sourceFlags(source, today = new Date()) {
  const flags = [];
  if (source.unreachable) flags.push('The page did not respond when last checked.');
  if (!source.published) flags.push('No date is shown on the source.');
  else {
    const years = Math.floor((today - new Date(source.published)) / YEAR);
    if (years >= 5) flags.push(`${years} years old: details may have changed.`);
  }
  if (today - new Date(source.checked) > YEAR / 2) flags.push('Has not been re-checked for over six months.');
  return flags;
}
