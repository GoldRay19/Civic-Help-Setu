/**
 * @file sources.js
 * @description Single place to update official drinking-water testing portals,
 * report repositories, local supply authorities, and complaint channels for
 * Issue #8353. Keep every URL as HTTPS with explicit authority and review date.
 */

export const SOURCES_META = Object.freeze({
  issueNumber: 8353,
  lastReviewedDate: '2026-12-30',
  updateNote:
    'To update, add, or retire an official link, edit OFFICIAL_SOURCES or LOCAL_AUTHORITIES in this file only. Every record requires a unique id, HTTPS URL, authority name, scope, and YYYY-MM-DD lastChecked date.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  Object.freeze({
    id: 'jjm-wqmis-portal',
    title: 'JJM Water Quality Management Information System (WQMIS) — Reports & Lab Locator',
    authority: 'Department of Drinking Water and Sanitation, Ministry of Jal Shakti',
    jurisdiction: 'national',
    category: 'reports-and-testing',
    url: 'https://ejalshakti.gov.in/WQMIS/Main/report',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Look up public state/UT drinking-water quality reports and locate government or NABL-linked water testing laboratories. Coverage is strongest in rural areas; confirm urban ward availability directly.',
  }),
  Object.freeze({
    id: 'jjm-wqmis-manual',
    title: 'JJM-WQMIS User Manual',
    authority: 'Department of Drinking Water and Sanitation, Ministry of Jal Shakti',
    jurisdiction: 'national',
    category: 'reports',
    url: 'https://ejalshakti.gov.in/WQMIS/Home/DownloadUserManualPDF',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Explains how laboratories enter test results and how public report fields are structured in WQMIS. Check the downloaded PDF header for revision date.',
  }),
  Object.freeze({
    id: 'jjm-wqms-framework',
    title: 'Drinking Water Quality Monitoring & Surveillance (WQMS) Framework',
    authority: 'Jal Jeevan Mission, Ministry of Jal Shakti',
    jurisdiction: 'national',
    category: 'testing',
    url: 'https://jaljeevanmission.gov.in/sites/default/files/guideline/WQMS-Framework.pdf',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'National reference describing Field Test Kit (FTK) screening versus laboratory confirmation, parameters, and reporting units.',
  }),
  Object.freeze({
    id: 'nabl-directory',
    title: 'NABL Directory — Accredited Testing Laboratories',
    authority: 'National Accreditation Board for Testing and Calibration Laboratories (NABL)',
    jurisdiction: 'national',
    category: 'testing',
    url: 'https://nabl-india.org/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Check that a laboratory holds active accreditation and that drinking water (IS 10500) parameters are inside its approved scope before paying.',
  }),
  Object.freeze({
    id: 'bis-standards',
    title: 'BIS Standards Portal (IS 10500:2012 Drinking Water Specification)',
    authority: 'Bureau of Indian Standards (BIS)',
    jurisdiction: 'national',
    category: 'reports',
    url: 'https://standards.bis.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Reference portal to confirm current IS 10500:2012 limits and amendments when reading laboratory report values.',
  }),
  Object.freeze({
    id: 'cpgrams-grievance',
    title: 'CPGRAMS — Public Grievance Redressal Portal',
    authority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
    jurisdiction: 'national',
    category: 'complaints',
    url: 'https://pgportal.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Escalation channel if a local water authority does not respond to a testing request, report request, or quality complaint.',
  }),
  Object.freeze({
    id: 'cpcb-portal',
    title: 'Central Pollution Control Board (CPCB) — Ambient Water & Effluent Monitoring',
    authority: 'Central Pollution Control Board (CPCB)',
    jurisdiction: 'national',
    category: 'complaints',
    url: 'https://cpcb.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'For suspected industrial effluent, river/lake pollution, or groundwater dumping near a public supply source. Household tap potability still requires municipal or NABL testing.',
  }),
  Object.freeze({
    id: 'ncdc-health',
    title: 'National Centre for Disease Control (NCDC) — Public Health Surveillance',
    authority: 'Ministry of Health and Family Welfare (MoHFW)',
    jurisdiction: 'national',
    category: 'complaints',
    url: 'https://ncdc.mohfw.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Reference for public-health surveillance guidance. For suspected illness clusters, contact your local PHC, District Health Officer/CMO, or emergency services (108 / 112).',
  }),
  Object.freeze({
    id: 'djb-reports',
    title: 'Delhi Jal Board — Daily Drinking Water Quality Reports',
    authority: 'Delhi Jal Board (DJB)',
    jurisdiction: 'delhi',
    category: 'reports',
    url: 'https://delhijalboard.delhi.gov.in/daily-drinking-water-quality',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Published sample collection reports with separate posting dates across DJB supply zones. Confirm DJB serves your area (NDMC and Delhi Cantonment are separate).',
  }),
  Object.freeze({
    id: 'djb-contact',
    title: 'Delhi Jal Board — Water Complaints & Helpline (1916)',
    authority: 'Delhi Jal Board (DJB)',
    jurisdiction: 'delhi',
    category: 'complaints',
    url: 'https://delhijalboard.delhi.gov.in/jalboard/contact-us',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Official complaint channel listing helpline 1916 for DJB water supply and quality issues. Confirm current resident testing fees directly with DJB.',
  }),
  Object.freeze({
    id: 'bmc-portal',
    title: 'BMC (Brihanmumbai Municipal Corporation) — Water & Civic Portal',
    authority: 'Brihanmumbai Municipal Corporation (BMC)',
    jurisdiction: 'maharashtra',
    category: 'complaints',
    url: 'https://portal.mcgm.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Covers BMC Mumbai wards (civic helpline 1916). Other cities in Maharashtra have separate municipal water departments.',
  }),
  Object.freeze({
    id: 'mjp-portal',
    title: 'Maharashtra Jeevan Pradhikaran (MJP)',
    authority: 'Maharashtra Jeevan Pradhikaran (MJP)',
    jurisdiction: 'maharashtra',
    category: 'testing',
    url: 'https://mjp.maharashtra.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Regional and district drinking-water schemes outside BMC Mumbai jurisdiction.',
  }),
  Object.freeze({
    id: 'bwssb-portal',
    title: 'Bangalore Water Supply and Sewerage Board (BWSSB)',
    authority: 'BWSSB',
    jurisdiction: 'karnataka',
    category: 'reports-and-testing',
    url: 'https://www.bwssb.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Bengaluru piped water utility. Confirm current complaint helpline, lab fees, and report access steps on the portal.',
  }),
  Object.freeze({
    id: 'cmwssb-portal',
    title: 'Chennai Metropolitan Water Supply and Sewerage Board (CMWSSB)',
    authority: 'CMWSSB',
    jurisdiction: 'tamil_nadu',
    category: 'reports-and-testing',
    url: 'https://chennaimetrowater.tn.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Chennai metropolitan area utility. Outside Chennai, contact TWAD Board or your local urban body.',
  }),
  Object.freeze({
    id: 'twad-portal',
    title: 'Tamil Nadu Water Supply and Drainage Board (TWAD)',
    authority: 'TWAD Board',
    jurisdiction: 'tamil_nadu',
    category: 'testing',
    url: 'https://www.twadboard.tn.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Water-supply schemes and district testing laboratories across Tamil Nadu outside Chennai metro limits.',
  }),
  Object.freeze({
    id: 'hmwssb-portal',
    title: 'Hyderabad Metropolitan Water Supply and Sewerage Board (HMWSSB)',
    authority: 'HMWSSB',
    jurisdiction: 'telangana',
    category: 'reports-and-testing',
    url: 'https://www.hyderabadwater.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Hyderabad metro drinking-water supply, quality notices, and complaint desk.',
  }),
  Object.freeze({
    id: 'kwa-portal',
    title: 'Kerala Water Authority (KWA)',
    authority: 'Kerala Water Authority',
    jurisdiction: 'kerala',
    category: 'reports-and-testing',
    url: 'https://kwa.kerala.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'State authority for piped water supply, quality testing labs, and consumer complaints in Kerala.',
  }),
  Object.freeze({
    id: 'phed-rajasthan',
    title: 'PHED Rajasthan — Water Supply & Labs',
    authority: 'Public Health Engineering Department, Rajasthan',
    jurisdiction: 'rajasthan',
    category: 'reports-and-testing',
    url: 'https://phedwater.rajasthan.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Urban and rural drinking-water supply and district water-testing laboratories across Rajasthan.',
  }),
  Object.freeze({
    id: 'gwssb-portal',
    title: 'Gujarat Water Supply and Sewerage Board (GWSSB)',
    authority: 'GWSSB Gujarat',
    jurisdiction: 'gujarat',
    category: 'testing',
    url: 'https://gwssb.gujarat.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Regional and rural schemes in Gujarat; major municipal corporations run separate urban water departments.',
  }),
  Object.freeze({
    id: 'wbphed-portal',
    title: 'West Bengal Public Health Engineering Department (WB PHED)',
    authority: 'WB PHED',
    jurisdiction: 'west_bengal',
    category: 'reports-and-testing',
    url: 'https://wbphed.gov.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Drinking-water supply and public testing laboratories in West Bengal. Confirm whether KMC or a local municipality serves your ward.',
  }),
  Object.freeze({
    id: 'watco-odisha',
    title: 'Water Corporation of Odisha (WATCO)',
    authority: 'WATCO Odisha',
    jurisdiction: 'odisha',
    category: 'reports-and-testing',
    url: 'https://www.watcoodisha.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'Urban piped water supply utility for covered Odisha cities. Rural areas are covered via RWSS / JJM-WQMIS.',
  }),
  Object.freeze({
    id: 'mpphed-portal',
    title: 'Madhya Pradesh PHED',
    authority: 'MP PHED',
    jurisdiction: 'madhya_pradesh',
    category: 'reports-and-testing',
    url: 'https://mpphed.nic.in/',
    lastChecked: '2026-12-30',
    status: 'verified',
    note: 'District and block drinking-water testing labs and rural supply schemes across Madhya Pradesh.',
  }),
]);

export const LOCAL_AUTHORITIES = Object.freeze([
  Object.freeze({
    id: 'delhi',
    label: 'NCT of Delhi',
    supplyAuthority: 'Delhi Jal Board (DJB) — Zonal Office / Quality Control Lab',
    ruralAuthority: 'DJB Rural / Block Water Desk & JJM-WQMIS linked labs',
    helpline: '1916',
    helplineNote: 'Verified for DJB supply areas only; NDMC and Delhi Cantonment have separate authorities.',
    reportRequestNote: 'Check DJB daily drinking-water quality postings first, then ask the zonal office for the specific sampling point report.',
    sourceIds: ['djb-reports', 'djb-contact', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'maharashtra',
    label: 'Maharashtra',
    supplyAuthority: 'BMC Hydraulic Engineer Dept. (Mumbai) / Local Municipal Corporation (other cities)',
    ruralAuthority: 'Zilla Parishad / MJP / Gram Panchayat & JJM-WQMIS District Lab',
    helpline: '1916',
    helplineNote: 'Verified for BMC Mumbai only; verify the local helpline number outside Mumbai.',
    reportRequestNote: 'Request the ward-level water quality summary or latest sample date from the ward water office or MJP lab.',
    sourceIds: ['bmc-portal', 'mjp-portal', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'karnataka',
    label: 'Karnataka',
    supplyAuthority: 'BWSSB (Bengaluru) / Local City Corporation or KUWSDB',
    ruralAuthority: 'RDPR / Gram Panchayat & JJM-WQMIS District Lab',
    helpline: null,
    helplineNote: 'Verify the active helpline and testing fee schedule on the official utility portal.',
    reportRequestNote: 'Ask the service station or water quality lab for the latest report matching your ward and supply point.',
    sourceIds: ['bwssb-portal', 'jjm-wqmis-portal', 'nabl-directory'],
  }),
  Object.freeze({
    id: 'tamil_nadu',
    label: 'Tamil Nadu',
    supplyAuthority: 'CMWSSB (Chennai Metro) / Local ULB or TWAD Board',
    ruralAuthority: 'TWAD Board / Rural Development & JJM-WQMIS District/Block Lab',
    helpline: null,
    helplineNote: 'Confirm the active depot helpline and current lab fee chart on CMWSSB/TWAD portals.',
    reportRequestNote: 'Submit your ward, depot, and street standpost name to locate available test records.',
    sourceIds: ['cmwssb-portal', 'twad-portal', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'telangana',
    label: 'Telangana',
    supplyAuthority: 'HMWSSB (Hyderabad) / Local Municipal Water Wing',
    ruralAuthority: 'Rural Water Supply / Mission Bhagiratha & JJM-WQMIS linked labs',
    helpline: null,
    helplineNote: 'Check the official utility portal for active complaint numbers and turnaround windows.',
    reportRequestNote: 'Note your division/section and reservoir or distribution point when asking for prior reports.',
    sourceIds: ['hmwssb-portal', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'kerala',
    label: 'Kerala',
    supplyAuthority: 'Kerala Water Authority (KWA) Section Office',
    ruralAuthority: 'KWA / Gram Panchayat & JJM-WQMIS Quality Lab',
    helpline: null,
    helplineNote: 'Confirm current lab testing tariff and office hours directly on kwa.kerala.gov.in.',
    reportRequestNote: 'Ask the KWA section office or regional quality lab for copies of routine monitoring results.',
    sourceIds: ['kwa-portal', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'rajasthan',
    label: 'Rajasthan',
    supplyAuthority: 'PHED Rajasthan / Local Municipal Water Desk',
    ruralAuthority: 'PHED Rajasthan District/Block Lab & Gram Panchayat (JJM-WQMIS)',
    helpline: null,
    helplineNote: 'Verify district lab hours, fees, and helpline numbers on phedwater.rajasthan.gov.in.',
    reportRequestNote: 'Specify whether you need fluoride, nitrate, TDS, or bacteriological test records for the source.',
    sourceIds: ['phed-rajasthan', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'gujarat',
    label: 'Gujarat',
    supplyAuthority: 'Municipal Corporation Water Dept. / GWSSB',
    ruralAuthority: 'GWSSB / Gram Panchayat & JJM-WQMIS linked labs',
    helpline: null,
    helplineNote: 'Confirm local municipal water office contacts separately from GWSSB regional schemes.',
    reportRequestNote: 'Check published ward/zone reports on your city corporation portal or district lab office.',
    sourceIds: ['gwssb-portal', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'west_bengal',
    label: 'West Bengal',
    supplyAuthority: 'Local Municipality / KMC / WB PHED',
    ruralAuthority: 'WB PHED District/Sub-Divisional Lab & Gram Panchayat (JJM-WQMIS)',
    helpline: null,
    helplineNote: 'Confirm whether KMC, a local municipality, or WB PHED supplies your ward.',
    reportRequestNote: 'Ask for the lab certificate covering the exact source and note any arsenic/iron testing scope.',
    sourceIds: ['wbphed-portal', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'odisha',
    label: 'Odisha',
    supplyAuthority: 'WATCO (covered cities) / Local Urban Body Water Wing',
    ruralAuthority: 'RWSS / Gram Panchayat & JJM-WQMIS District/Block Lab',
    helpline: null,
    helplineNote: 'Verify local city coverage and lab submission timings on watcoodisha.in.',
    reportRequestNote: 'Share your zone, ward, and public tap landmark to request the matching quality report.',
    sourceIds: ['watco-odisha', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'madhya_pradesh',
    label: 'Madhya Pradesh',
    supplyAuthority: 'Local Municipal Corporation / Nagar Palika & MP PHED',
    ruralAuthority: 'MP PHED District/Block Lab & Gram Panchayat (JJM-WQMIS)',
    helpline: null,
    helplineNote: 'Verify current fee chart and helpline on mpphed.nic.in or your local civic office.',
    reportRequestNote: 'Ask the district or block PHED lab for existing test logs for your public source.',
    sourceIds: ['mpphed-portal', 'jjm-wqmis-portal'],
  }),
  Object.freeze({
    id: 'other',
    label: 'Other State / Union Territory',
    supplyAuthority: 'Local Urban Local Body (ULB) / State Water Board / PHED',
    ruralAuthority: 'State PHED / Rural Water Supply Dept. & Gram Panchayat (JJM-WQMIS)',
    helpline: null,
    helplineNote: 'Helpline, fees, and turnaround times are not listed here — verify on your water bill or official state portal.',
    reportRequestNote: 'Start with JJM-WQMIS public reports, then submit a written request to your ward water office or district lab.',
    sourceIds: ['jjm-wqmis-portal', 'nabl-directory', 'cpgrams-grievance'],
  }),
]);

export const COMPANION_TOOLS = Object.freeze([
  Object.freeze({
    path: '/learn/drinking-water-quality-navigator',
    label: 'Drinking Water Quality & Contamination Response',
  }),
  Object.freeze({
    path: '/learn/drinking-water-quality-testing-contamination-navigator',
    label: 'Drinking Water Testing & IS 10500 Reference Navigator',
  }),
  Object.freeze({
    path: '/learn/drinking-water-lab-report-provenance',
    label: 'Drinking-Water Lab Report Provenance Explorer',
  }),
]);

export const NATIONAL_COMPLAINT_SOURCE_IDS = Object.freeze([
  'cpgrams-grievance',
  'cpcb-portal',
  'ncdc-health',
]);

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((source) => source.id === sourceId) || null;
}

export function getAuthorityById(authorityId) {
  return (
    LOCAL_AUTHORITIES.find((authority) => authority.id === authorityId) ||
    LOCAL_AUTHORITIES.find((authority) => authority.id === 'other')
  );
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

export function validateOfficialSources(
  sources = OFFICIAL_SOURCES,
  authorities = LOCAL_AUTHORITIES,
) {
  const issues = [];
  const seenIds = new Set();

  for (const source of sources) {
    if (!source || !/^[a-z0-9-]+$/.test(source.id || '') || seenIds.has(source.id)) {
      issues.push({ id: source?.id || 'unknown', reason: 'Missing or duplicate source id' });
      continue;
    }
    seenIds.add(source.id);

    try {
      const parsedUrl = new URL(source.url);
      if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) {
        throw new Error('Insecure or credentialed URL');
      }
    } catch {
      issues.push({ id: source.id, reason: 'URL must be a valid HTTPS link without credentials' });
    }

    if (!source.title?.trim() || !source.authority?.trim() || !source.note?.trim()) {
      issues.push({ id: source.id, reason: 'Missing title, authority, or note' });
    }

    if (!isValidCalendarDate(source.lastChecked)) {
      issues.push({ id: source.id, reason: 'lastChecked must be a valid YYYY-MM-DD date' });
    }
  }

  for (const authority of authorities) {
    for (const sourceId of authority.sourceIds || []) {
      if (!seenIds.has(sourceId)) {
        issues.push({
          id: authority.id,
          reason: `Authority references unknown source id: ${sourceId}`,
        });
      }
    }
  }

  return issues;
}
