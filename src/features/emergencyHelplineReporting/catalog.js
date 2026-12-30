/**
 * @file catalog.js
 * @description Read-only provenance overlay over src/data/emergencyHelplines.js,
 * plus urgent fallback guidance and source-ownership metadata for Issue #8100.
 *
 * IMPORTANT: Never mutates src/data/emergencyHelplines.js (which intentionally keeps
 * baseline records marked needs-review until verified). All URLs below were verified
 * online against official .gov.in/.nic.in domains on 2026-12-30, or explicitly marked
 * unavailable/stale/conflicting where no single authoritative source could be confirmed.
 */

import { EMERGENCY_HELPLINES } from '../../data/emergencyHelplines.js';
import { CATALOG_VERSION, SOURCE_STATUSES } from './schema.js';

export const REFERENCE_VERIFIED_DATE = '2026-12-30';

export const BASELINE_HELPLINES = Object.freeze(
  EMERGENCY_HELPLINES.map((record) => Object.freeze({ ...record }))
);

export const PROVENANCE_OVERLAY = Object.freeze({
  'national-emergency-112': Object.freeze({
    sourceUrl: 'https://112.gov.in/',
    sourceLabel: 'Emergency Response Support System (112.gov.in)',
    sourceOwner: 'Ministry of Home Affairs (MHA), Government of India',
    jurisdictionScope: 'National — all States and Union Territories',
    jurisdictionType: 'national',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Official portal reference checked online (2026-12-30); live call routing not call-tested by Civic Help Setu.',
    sourceStatus: SOURCE_STATUSES.VERIFIED,
    uncertaintyNote: 'Response times and local dispatch coverage depend on State/UT call centres and telecom connectivity.',
    generalFallbackUrl: null,
  }),
  'cybercrime-1930': Object.freeze({
    sourceUrl: 'https://cybercrime.gov.in/',
    sourceLabel: 'National Cyber Crime Reporting Portal (cybercrime.gov.in)',
    sourceOwner: 'Indian Cyber Crime Coordination Centre (I4C), MHA',
    jurisdictionScope: 'National — all States and Union Territories',
    jurisdictionType: 'national',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Official portal reference checked online (2026-12-30); live call routing not call-tested.',
    sourceStatus: SOURCE_STATUSES.VERIFIED,
    uncertaintyNote: 'For online financial fraud, residents can also file directly on cybercrime.gov.in if the line is busy.',
    generalFallbackUrl: null,
  }),
  'women-distress-1091': Object.freeze({
    sourceUrl: 'https://www.ncw.gov.in/',
    sourceLabel: 'National Commission for Women (ncw.gov.in)',
    sourceOwner: 'State/UT Police & National Commission for Women (reference)',
    jurisdictionScope: 'State/UT police jurisdiction (local routing varies)',
    jurisdictionType: 'state_ut',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Reference domain checked online (2026-12-30); 1091 is routed by State/UT police and not centrally uniform.',
    sourceStatus: SOURCE_STATUSES.PARTIAL,
    uncertaintyNote: 'Some States/UTs route emergency women-safety calls through 181 or 112 instead of 1091. Confirm on your State Police portal.',
    generalFallbackUrl: 'https://112.gov.in/',
  }),
  'women-helpline-181': Object.freeze({
    sourceUrl: 'https://wcd.gov.in/',
    sourceLabel: 'Ministry of Women and Child Development (wcd.gov.in)',
    sourceOwner: 'Ministry of Women and Child Development / State WCD Departments',
    jurisdictionScope: 'National framework, State/UT operated',
    jurisdictionType: 'national_framework_state_operated',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Central ministry portal checked online (2026-12-30); local operations vary by State/UT.',
    sourceStatus: SOURCE_STATUSES.PARTIAL,
    uncertaintyNote: 'Operated at the State/UT level under Mission Shakti. Verify availability and languages on your State WCD portal.',
    generalFallbackUrl: 'https://112.gov.in/',
  }),
  'childline-1098': Object.freeze({
    sourceUrl: 'https://wcd.gov.in/',
    sourceLabel: 'Ministry of Women and Child Development (wcd.gov.in)',
    sourceOwner: 'Ministry of Women and Child Development / State WCD Departments',
    jurisdictionScope: 'National framework, State/UT operated',
    jurisdictionType: 'national_framework_state_operated',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Central ministry portal checked online (2026-12-30); integration with ERSS-112 varies across States/UTs.',
    sourceStatus: SOURCE_STATUSES.PARTIAL,
    uncertaintyNote: 'Child Helpline 1098 is being integrated with ERSS-112 in participating States/UTs. Check your State WCD portal if calls fail.',
    generalFallbackUrl: 'https://112.gov.in/',
  }),
  'medical-ambulance-108': Object.freeze({
    sourceUrl: null,
    sourceLabel: 'No single national official URL verified',
    sourceOwner: 'State/UT Health Departments under National Health Mission (NHM)',
    jurisdictionScope: 'State/UT operated (no single national dispatch portal)',
    jurisdictionType: 'state_ut',
    lastVerifiedDate: null,
    verificationBasis: 'Source unavailable at national level; individual States operate 108/102 ambulances separately.',
    sourceStatus: SOURCE_STATUSES.UNAVAILABLE,
    uncertaintyNote: 'Some States/UTs use 102 or dispatch ambulances through 112 instead of 108. Confirm on your State NHM portal.',
    generalFallbackUrl: 'https://www.india.gov.in/',
  }),
  'senior-citizens-14567': Object.freeze({
    sourceUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1960241',
    sourceLabel: 'PIB Release — Elderline 14567 (pib.gov.in)',
    sourceOwner: 'Ministry of Social Justice and Empowerment / NISD',
    jurisdictionScope: 'National (State/UT Elderline centres)',
    jurisdictionType: 'national',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Official PIB reference checked online (2026-12-30); published hours listed as 8:00 AM – 8:00 PM; live line not call-tested.',
    sourceStatus: SOURCE_STATUSES.VERIFIED,
    uncertaintyNote: 'Field rescue and hours may vary by State/UT. For immediate physical danger, use 112.',
    generalFallbackUrl: null,
  }),
  'disaster-management-1070': Object.freeze({
    sourceUrl: 'https://sachet.ndma.gov.in/',
    sourceLabel: 'SACHET National Disaster Alert Portal (sachet.ndma.gov.in)',
    sourceOwner: 'State Emergency Operations Centres (SEOC) / NDMA',
    jurisdictionScope: 'Ambiguous: 1070 is commonly SEOC (State), while 1078 is NDMA Control Room',
    jurisdictionType: 'state_ut',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Conflict flagged online (2026-12-30): baseline directory labels 1070 as NDMA, but official sources list 1070 as SEOC and 1078 as NDMA.',
    sourceStatus: SOURCE_STATUSES.CONFLICTING,
    uncertaintyNote: 'Potential routing/label conflict detected. Public listing stays unchanged until a reviewer verifies the exact State/National circular. Check sachet.ndma.gov.in or your State SDMA.',
    generalFallbackUrl: 'https://112.gov.in/',
  }),
  'mental-health-kiran': Object.freeze({
    sourceUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1651352',
    sourceLabel: 'PIB Historical Launch Release — KIRAN (pib.gov.in)',
    sourceOwner: 'DEPwD, Ministry of Social Justice and Empowerment',
    jurisdictionScope: 'National (requires current re-verification)',
    jurisdictionType: 'national',
    lastVerifiedDate: null,
    verificationBasis: 'Based on historical launch announcement only; current operational status and hours have not been re-verified.',
    sourceStatus: SOURCE_STATUSES.STALE,
    uncertaintyNote: 'Listing may be stale. India also operates Tele-MANAS (14416) under MoHFW. Confirm active mental health helpline numbers on official .gov.in portals before relying on them.',
    generalFallbackUrl: 'https://mohfw.gov.in/',
  }),
  'anti-corruption-1064': Object.freeze({
    sourceUrl: null,
    sourceLabel: 'No single national official URL verified',
    sourceOwner: 'State/UT Anti-Corruption Bureaus / Vigilance Departments',
    jurisdictionScope: 'State/UT operated (no single national 1064 portal)',
    jurisdictionType: 'state_ut',
    lastVerifiedDate: null,
    verificationBasis: 'Source unavailable at national level; each State/UT vigilance department publishes its own complaint number and hours.',
    sourceStatus: SOURCE_STATUSES.UNAVAILABLE,
    uncertaintyNote: 'Confirm your State/UT ACB or vigilance helpline on an official .gov.in portal. Hours vary by jurisdiction.',
    generalFallbackUrl: 'https://www.india.gov.in/',
  }),
});

export const URGENT_FALLBACK_GUIDANCE = Object.freeze([
  Object.freeze({
    id: 'fallback-112',
    label: 'National Emergency Response (Police, Fire, Ambulance)',
    number: '112',
    jurisdiction: 'National — India',
    sourceLabel: '112.gov.in',
    sourceUrl: 'https://112.gov.in/',
    lastVerifiedDate: '2026-12-30',
    note: 'Dial manually on your phone if you face immediate danger. Civic Help Setu never places calls automatically.',
  }),
  Object.freeze({
    id: 'fallback-cyber',
    label: 'Online Cyber Financial Fraud Portal',
    number: '1930',
    jurisdiction: 'National — India',
    sourceLabel: 'cybercrime.gov.in',
    sourceUrl: 'https://cybercrime.gov.in/',
    lastVerifiedDate: '2026-12-30',
    note: 'If a call does not connect, submit the complaint directly on the official portal.',
  }),
  Object.freeze({
    id: 'fallback-disaster',
    label: 'Official Disaster Alert Portal',
    number: null,
    jurisdiction: 'National — India',
    sourceLabel: 'sachet.ndma.gov.in',
    sourceUrl: 'https://sachet.ndma.gov.in/',
    lastVerifiedDate: '2026-12-30',
    note: 'Check official alerts and State Disaster Management contacts if 1070 or local lines fail.',
  }),
  Object.freeze({
    id: 'fallback-in-person',
    label: 'In-person emergency help',
    number: null,
    jurisdiction: 'Local',
    sourceLabel: 'Physical civic facilities',
    sourceUrl: null,
    lastVerifiedDate: null,
    note: 'If telecom networks or helplines are unavailable, go to the nearest police station, government hospital emergency room, fire station, or district control room.',
  }),
]);

export const SOURCE_OWNERSHIP_METADATA = Object.freeze({
  catalogVersion: CATALOG_VERSION,
  maintainerRole: 'Civic Help Setu Directory Maintainers (volunteer open-source stewards)',
  updateCadence: 'Re-check official sources every 90 days (warning starts at 45 days), or immediately when a verified report is staged.',
  reviewProcess: Object.freeze([
    'Residents submit reports with optional evidence URLs. Public listings stay unchanged.',
    'Reviewers screen out duplicates, personal staff details, and malicious or spam payloads.',
    'A correction can be staged only with an HTTPS .gov.in or .nic.in source URL, a non-future verification date, and a plain-language reviewer note.',
    'Every action records an append-only audit entry with role-only actor labels and before/after diffs.',
  ]),
  limitations: Object.freeze([
    'This tool is a browser-based feedback workflow prototype; reports and audit logs are not yet stored on a shared government or Civic Help Setu backend.',
    'Switching to the Reviewer role demonstrates the review workflow locally and is not real server-side authentication.',
    'Online domain checks confirm official references only — Civic Help Setu does not automatically dial or live call-test phone numbers.',
    'State-specific helplines (such as 108, 1064, and 1091) have local variations and require confirmation on your State/UT official portal.',
    'No guaranteed response or resolution timeline is promised for submitted reports.',
  ]),
});
