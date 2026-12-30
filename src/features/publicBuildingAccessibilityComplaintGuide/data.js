import { INDIAN_STATE_UT_OPTIONS } from '../../data/crematoriumEnvironmentalComplianceData.js';

export const GUIDE_META = Object.freeze({
  issueNumber: 7894,
  slug: 'public-building-accessibility-complaint-guide',
  referenceDate: '2026-12-30',
  staleAfterDays: 90,
  outdatedAfterDays: 180,
  storageKey: 'chs_public_building_accessibility_complaint_guide_v1',
  schemaVersion: 1,
  disclaimer:
    'This guide helps you prepare a complaint draft locally before filing on an official government portal or at a public office. It does not file complaints automatically, verify building compliance, or guarantee a response timeline or outcome.',
});

export const STATES_AND_UTS = INDIAN_STATE_UT_OPTIONS;

export const BARRIER_TYPES = Object.freeze([
  {
    id: 'entrance',
    label: 'Entrance or approach path',
    shortLabel: 'Entrance',
    examples: 'Steps without a ramp, steep or broken ramp, missing handrail, blocked path, narrow door, or heavy unassisted door.',
    safetyNote: 'Do not block active doorways or stand in traffic lanes while noting the barrier.',
  },
  {
    id: 'building',
    label: 'Public building circulation (lifts, stairs, or corridors)',
    shortLabel: 'Building / route',
    examples: 'Broken or missing lift, no Braille/audio lift cues, uneven floors, narrow corridors, poor lighting, or obstructed walkways.',
    safetyNote: 'Stay out of restricted maintenance areas or construction zones.',
  },
  {
    id: 'toilet',
    label: 'Accessible toilet or washroom',
    shortLabel: 'Toilet',
    examples: 'Locked or missing accessible stall, narrow door, no grab rails, insufficient turning space, broken flush/water, or slippery floor.',
    safetyNote: 'Only note empty public conditions; never photograph other visitors or inside occupied stalls.',
  },
  {
    id: 'service_counter',
    label: 'Service counter or public desk',
    shortLabel: 'Service counter',
    examples: 'Counter too high for wheelchair users, no lowered desk, no seating, missing hearing-support or plain-language signage.',
    safetyNote: 'Avoid recording staff names, ID badges, or other visitors’ paperwork.',
  },
  {
    id: 'signage',
    label: 'Signage, wayfinding, or communication access',
    shortLabel: 'Signage / info',
    examples: 'Missing tactile paths, no high-contrast/large-print/Braille signs, no captioned announcements, or unclear accessible route signs.',
    safetyNote: 'Note the general area and missing cue rather than photographing people.',
  },
]);

export const OPERATOR_TYPES = Object.freeze([
  {
    id: 'central',
    label: 'Central Government office or building',
    description: 'Ministries, central departments, post offices, central courts, or central agencies.',
  },
  {
    id: 'state',
    label: 'State or UT Government office or building',
    description: 'Collectorates, state directorates, tehsil/taluka offices, state hospitals, or state schools.',
  },
  {
    id: 'municipal',
    label: 'Municipal or local body facility',
    description: 'Municipal corporation offices, ward centres, public toilets, libraries, or community halls.',
  },
  {
    id: 'psu_statutory',
    label: 'Public sector undertaking or statutory body',
    description: 'Public banks, state/central utilities, transport terminals, or government-run institutions.',
  },
  {
    id: 'unsure',
    label: 'Not sure who operates the building',
    description: 'Start with the building’s front desk notice board and confirm the operator before filing formally.',
  },
]);

export const EVIDENCE_OPTIONS = Object.freeze([
  {
    id: 'date_location',
    label: 'Date, approximate time, and public area noted',
    detail: 'Example: “28 Dec 2026, morning, main public entrance facing the bus stop”.',
  },
  {
    id: 'wide_photo_no_people',
    label: 'Non-identifying photo of the physical barrier (optional)',
    detail: 'Keep people, faces, number plates, identity documents, and staff badges out of the frame. Do not upload files here.',
  },
  {
    id: 'barrier_impact',
    label: 'Plain description of who is blocked and how',
    detail: 'Describe the obstruction factually (e.g., “3 steps with no ramp”) without sharing medical records or diagnoses.',
  },
  {
    id: 'prior_enquiry',
    label: 'Whether you already alerted the front desk (optional)',
    detail: 'Record the date and role spoken to (e.g., “reception desk”) rather than personal phone numbers or employee names.',
  },
  {
    id: 'rough_measurement',
    label: 'Approximate measurement if safely observed (optional)',
    detail: 'Only note a rough clearance or step count when safe to observe without obstructing others.',
  },
]);

export const SOURCE_STATUS_OPTIONS = Object.freeze([
  { id: 'available', label: 'Available when checked' },
  { id: 'unavailable', label: 'Unavailable when checked' },
  { id: 'outdated', label: 'Outdated or superseded notice' },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'depwd-harmonised-2021',
    title: 'Harmonised Guidelines and Space Standard for Universal Accessibility in India – 2021',
    authority: 'Department of Empowerment of Persons with Disabilities (DEPwD), Government of India',
    jurisdiction: 'India (national reference standard)',
    url: 'https://depwd.gov.in/en/document/harmonised-guidelines-and-space-standard-for-universal-accessibility-in-india-2021/',
    publishedAt: '',
    effectiveAt: '',
    lastVerified: '2026-12-26',
    availability: 'available',
    category: 'standard',
    scopeNote: 'Technical accessibility standard referenced for public buildings; confirm current amendments on the official portal.',
  },
  {
    id: 'ccpd-online-portal',
    title: 'Office of the Chief Commissioner for Persons with Disabilities (CCPD) — Online Case Management Portal',
    authority: 'Office of the Chief Commissioner for Persons with Disabilities, Government of India',
    jurisdiction: 'India (central establishments and RPwD Act matters)',
    url: 'https://ccpdcourt.gov.in/',
    publishedAt: '',
    effectiveAt: '',
    lastVerified: '2026-12-30',
    availability: 'available',
    category: 'statutory_portal',
    scopeNote: 'Official portal for filing RPwD Act complaints against central establishments and related authorities. Confirm Rule 38 filing requirements before submitting.',
  },
  {
    id: 'ccpd-info',
    title: 'Chief Commissioner for Persons with Disabilities (CCPD) Information Portal',
    authority: 'Office of the Chief Commissioner for Persons with Disabilities, Government of India',
    jurisdiction: 'India (national complaint guidance)',
    url: 'https://ccpd.nic.in/',
    publishedAt: '',
    effectiveAt: '',
    lastVerified: '2026-12-30',
    availability: 'available',
    category: 'statutory_info',
    scopeNote: 'Published statutory guidance and contact notice. Verify current rules and filing checklist directly on the site.',
  },
  {
    id: 'cpgrams-pgportal',
    title: 'Centralised Public Grievance Redress and Monitoring System (CPGRAMS)',
    authority: 'Department of Administrative Reforms and Public Grievances, Government of India',
    jurisdiction: 'India (central ministries/departments; state forwarding varies)',
    url: 'https://pgportal.gov.in/',
    publishedAt: '',
    effectiveAt: '',
    lastVerified: '2026-12-30',
    availability: 'available',
    category: 'grievance_portal',
    scopeNote: 'General 24×7 grievance portal for administrative complaints. Confirm whether the building operator is listed under the relevant ministry or state.',
  },
  {
    id: 'depwd-main',
    title: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    authority: 'Ministry of Social Justice and Empowerment, Government of India',
    jurisdiction: 'India (national policy & Sugamya Bharat overview)',
    url: 'https://depwd.gov.in/',
    publishedAt: '',
    effectiveAt: '',
    lastVerified: '2026-12-30',
    availability: 'available',
    category: 'department',
    scopeNote: 'Central department website referencing accessibility programmes and the Sugamya Bharat mobile app.',
  },
  {
    id: 'sugamya-bharat-web-status',
    title: 'Sugamya Bharat direct web-form filing endpoint',
    authority: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    jurisdiction: 'India (availability unverified)',
    url: '',
    publishedAt: '',
    effectiveAt: '',
    lastVerified: '2026-12-30',
    availability: 'unavailable',
    category: 'channel_notice',
    scopeNote: 'No verified standalone web complaint form URL is listed in this guide. Check the official DEPwD website for current Sugamya Bharat app availability before relying on it.',
  },
]);

// Only verified state-level discovery URLs are listed. All other states show an honest unconfirmed-jurisdiction notice.
export const STATE_SOURCES = Object.freeze({
  Maharashtra: Object.freeze([
    {
      id: 'mh-commissioner-pwd',
      title: 'Commissionerate for Persons with Disabilities, Maharashtra',
      authority: 'Department of Empowerment of Persons with Disabilities, Government of Maharashtra',
      jurisdiction: 'Maharashtra (state authority)',
      url: 'https://depwd.maharashtra.gov.in/en/organization/commissionerate-for-persons-with-disabilities-maharashtra-state-pune/',
      publishedAt: '',
      effectiveAt: '',
      lastVerified: '2026-12-26',
      availability: 'available',
      category: 'state_commissioner',
      scopeNote: 'Official Maharashtra authority information page. Confirm complaint submission method and district jurisdiction directly.',
    },
    {
      id: 'mh-aaple-sarkar',
      title: 'Aaple Sarkar Grievance Redressal Portal',
      authority: 'Chief Minister’s Office, Government of Maharashtra',
      jurisdiction: 'Maharashtra (general state grievance portal)',
      url: 'https://grievances.maharashtra.gov.in/en/',
      publishedAt: '',
      effectiveAt: '',
      lastVerified: '2026-12-26',
      availability: 'available',
      category: 'state_grievance',
      scopeNote: 'General state grievance channel. Confirm the appropriate department and grievance category before submitting.',
    },
  ]),
});

export const PLAIN_LANGUAGE_STEPS = Object.freeze([
  {
    step: 1,
    id: 'barrier',
    title: 'Choose the barrier and building',
    shortLabel: '1. Barrier & building',
    description: 'Select what is inaccessible, who operates the building, and the state or UT.',
  },
  {
    step: 2,
    id: 'details',
    title: 'Describe facts and optional evidence',
    shortLabel: '2. Facts & evidence',
    description: 'Record a factual summary without personal IDs, phone numbers, or photos of people.',
  },
  {
    step: 3,
    id: 'authority',
    title: 'Review authorities and official sources',
    shortLabel: '3. Authority & links',
    description: 'See which public office to approach first, with official links and verification dates.',
  },
  {
    step: 4,
    id: 'review',
    title: 'Review and export your draft',
    shortLabel: '4. Review & export',
    description: 'Confirm your text is free of sensitive data, then copy, download, or save locally.',
  },
]);
