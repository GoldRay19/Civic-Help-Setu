/**
 * @file sources.js
 * @description Single maintainable registry of verified official channels and
 * guidance sources for the Government School Building Damage Reporting and
 * Repair Follow-up Guide (Issue #8352).
 *
 * Maintenance instructions:
 * - Add, edit, or retire links ONLY in `OFFICIAL_SOURCES` or `STATE_PORTALS`.
 * - Every record must include a unique `id`, `title`, `authority`,
 *   `jurisdiction`, `category`, HTTPS `.gov.in`/`.nic.in` `url`,
 *   `lastChecked` (`YYYY-MM-DD`), `status`, and plain-language `note`.
 * - Do not add unverified third-party links, phone numbers, or invented SLAs.
 */

export const SOURCES_META = Object.freeze({
  issueNumber: 8352,
  lastReviewedDate: '2026-12-30',
  updateGuide:
    'To update, verify, or retire an official authority link, edit OFFICIAL_SOURCES or STATE_PORTALS in src/features/schoolBuildingDamageGuide/sources.js. Keep every link as HTTPS on an official .gov.in or .nic.in domain with a YYYY-MM-DD lastChecked date.',
});

export function isSafeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500 || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      !parsed.port &&
      /\.(gov|nic)\.in$/i.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export const OFFICIAL_SOURCES = Object.freeze([
  Object.freeze({
    id: 'udise-kys',
    title: 'Know Your School (UDISE+)',
    authority: 'Department of School Education & Literacy, Ministry of Education',
    jurisdiction: 'national',
    category: 'school-lookup',
    url: 'https://kys.udiseplus.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Confirm the official school name, UDISE code, location, and management type (State/Local body/Aided/Central) before choosing where to report.',
  }),
  Object.freeze({
    id: 'samagra-shiksha',
    title: 'Samagra Shiksha Portal',
    authority: 'Ministry of Education, Government of India',
    jurisdiction: 'national',
    category: 'guidance',
    url: 'https://samagra.education.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'National school education programme covering school infrastructure, repairs, toilets, drinking water, and accessibility norms.',
  }),
  Object.freeze({
    id: 'moe-portal',
    title: 'Ministry of Education — Official Website',
    authority: 'Ministry of Education, Government of India',
    jurisdiction: 'national',
    category: 'guidance',
    url: 'https://www.education.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Central circulars, safety advisories, and directory links to State/UT education departments and central school bodies (KVS/NVS).',
  }),
  Object.freeze({
    id: 'cpgrams',
    title: 'CPGRAMS Public Grievance Portal',
    authority: 'DARPG, Government of India',
    jurisdiction: 'national',
    category: 'grievance',
    url: 'https://pgportal.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Central grievance portal useful for Central Government schools (KVS, NVS, EMRS) or escalated unresolved complaints with an existing reference.',
  }),
  Object.freeze({
    id: 'ndma-safety',
    title: 'NDMA School Safety Guidelines & Resources',
    authority: 'National Disaster Management Authority (NDMA)',
    jurisdiction: 'national',
    category: 'safety',
    url: 'https://ndma.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'National guidance on structural safety, evacuation readiness, and disaster risk reduction for school buildings.',
  }),
  Object.freeze({
    id: 'jjm-schools',
    title: 'Jal Jeevan Mission (Safe School Water & Sanitation)',
    authority: 'Ministry of Jal Shakti, Government of India',
    jurisdiction: 'national',
    category: 'water-sanitation',
    url: 'https://jaljeevanmission.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Reference guidance for safe drinking water supply, storage, and water-related infrastructure at government schools.',
  }),
  Object.freeze({
    id: 'depwd-access',
    title: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    authority: 'Ministry of Social Justice & Empowerment',
    jurisdiction: 'national',
    category: 'accessibility',
    url: 'https://disabilityaffairs.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Accessibility norms supporting ramps, handrails, accessible toilets, and barrier-free school entrances under RPwD Act guidance.',
  }),
]);

export const STATE_PORTALS = Object.freeze({
  DL: Object.freeze({
    code: 'DL',
    label: { en: 'Delhi (NCT)', hi: 'दिल्ली (राष्ट्रीय राजधानी क्षेत्र)' },
    portalId: 'dl-edudel-complaint',
    title: 'Directorate of Education — Online Complaint / Grievance',
    authority: 'Directorate of Education, Government of NCT of Delhi',
    url: 'https://edudel.nic.in/mis/schoolplant/FrmComplaintMaster.aspx',
    lastChecked: '2026-12-30',
    status: 'verified',
    localOfficeHint: {
      en: 'Zone Deputy Director of Education (DDE) / District DDE / School Plant Branch',
      hi: 'ज़ोनल उप शिक्षा निदेशक (DDE) / ज़िला DDE / स्कूल प्लांट शाखा',
    },
    note: 'Verify your school appears in the official Directorate of Education form before submitting.',
  }),
  UP: Object.freeze({
    code: 'UP',
    label: { en: 'Uttar Pradesh', hi: 'उत्तर प्रदेश' },
    portalId: 'up-jansunwai',
    title: 'Jansunwai — Integrated Grievance Redressal System',
    authority: 'Government of Uttar Pradesh',
    url: 'https://jansunwai.up.nic.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    localOfficeHint: {
      en: 'Block Education Officer (BEO) / District Basic Shiksha Adhikari (BSA) or DIOS',
      hi: 'खंड शिक्षा अधिकारी (BEO) / ज़िला बेसिक शिक्षा अधिकारी (BSA) या DIOS',
    },
    note: 'File under School Education / Basic Education and save the generated complaint number for follow-up.',
  }),
  MH: Object.freeze({
    code: 'MH',
    label: { en: 'Maharashtra', hi: 'महाराष्ट्र' },
    portalId: 'mh-aaple-sarkar',
    title: 'Aaple Sarkar Grievance Redressal Portal',
    authority: 'Government of Maharashtra',
    url: 'https://grievances.maharashtra.gov.in/en/',
    lastChecked: '2026-12-30',
    status: 'verified',
    localOfficeHint: {
      en: 'Block Education Officer (BEO) / Zilla Parishad Education Officer / Municipal School Board',
      hi: 'खंड शिक्षा अधिकारी (BEO) / ज़िला परिषद शिक्षा अधिकारी / नगर निगम शिक्षा बोर्ड',
    },
    note: 'Select the School Education department and district office; use the portal tracking ID for reminders.',
  }),
  TN: Object.freeze({
    code: 'TN',
    label: { en: 'Tamil Nadu', hi: 'तमिलनाडु' },
    portalId: 'tn-cmcell',
    title: 'Chief Minister Special Cell / Grievance Portal',
    authority: 'Government of Tamil Nadu',
    url: 'https://cmcell.tn.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    localOfficeHint: {
      en: 'Block Educational Officer (BEO) / District Educational Officer (DEO) / Chief Educational Officer (CEO)',
      hi: 'खंड शिक्षा अधिकारी (BEO) / ज़िला शिक्षा अधिकारी (DEO) / मुख्य शिक्षा अधिकारी (CEO)',
    },
    note: 'Include the school name, block, and UDISE code (if known) to help route the grievance to the right CEO office.',
  }),
  KA: Object.freeze({
    code: 'KA',
    label: { en: 'Karnataka', hi: 'कर्नाटक' },
    portalId: 'ka-ipgrs',
    title: 'Janaspandana — Integrated Public Grievance Redressal',
    authority: 'Government of Karnataka',
    url: 'https://ipgrs.karnataka.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    localOfficeHint: {
      en: 'Block Education Officer (BEO) / Deputy Director of Public Instruction (DDPI)',
      hi: 'खंड शिक्षा अधिकारी (BEO) / उप निदेशक लोक शिक्षण (DDPI)',
    },
    note: 'Choose the Public Instruction / School Education department and retain the acknowledgement receipt number.',
  }),
  HP: Object.freeze({
    code: 'HP',
    label: { en: 'Himachal Pradesh', hi: 'हिमाचल प्रदेश' },
    portalId: 'hp-cmhelpline',
    title: 'CM Helpline Grievance Portal',
    authority: 'Government of Himachal Pradesh',
    url: 'https://cmhelpline.hp.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    localOfficeHint: {
      en: 'Block Elementary Education Officer (BEEO) / Deputy Director Elementary or Higher Education',
      hi: 'खंड प्रारंभिक शिक्षा अधिकारी (BEEO) / उप निदेशक प्रारंभिक या उच्च शिक्षा',
    },
    note: 'Record the ticket ID provided after registration to check repair status and escalate if delayed.',
  }),
  OTHER: Object.freeze({
    code: 'OTHER',
    label: { en: 'Other State / Union Territory', hi: 'अन्य राज्य / केंद्र शासित प्रदेश' },
    portalId: null,
    title: 'State Education Department / District Office',
    authority: 'Respective State / UT Education Department',
    url: '',
    lastChecked: '2026-12-30',
    status: 'check-locally',
    localOfficeHint: {
      en: 'Block Education Officer (BEO) / District Education Officer (DEO) / Municipal School Wing',
      hi: 'खंड शिक्षा अधिकारी (BEO) / ज़िला शिक्षा अधिकारी (DEO) / नगर निगम शिक्षा विभाग',
    },
    note: 'State portal link is not listed here yet. Check the school notice board, Know Your School (UDISE+), or your State/UT education portal.',
  }),
});

export function getAllMaintainableSources() {
  const stateEntries = Object.values(STATE_PORTALS)
    .filter((entry) => entry.portalId && isSafeOfficialUrl(entry.url))
    .map((entry) =>
      Object.freeze({
        id: entry.portalId,
        title: entry.title,
        authority: entry.authority,
        jurisdiction: entry.label.en,
        category: 'state-grievance',
        url: entry.url,
        lastChecked: entry.lastChecked,
        status: entry.status,
        note: entry.note,
      })
    );

  return Object.freeze([
    ...OFFICIAL_SOURCES.filter((entry) => isSafeOfficialUrl(entry.url)),
    ...stateEntries,
  ]);
}
