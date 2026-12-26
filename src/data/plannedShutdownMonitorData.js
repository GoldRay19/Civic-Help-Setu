/**
 * Data catalog for Issue #6125:
 * Public Utility Planned Shutdown Notice Accuracy and Restoration Timeline Monitor
 *
 * IMPORTANT:
 * - Civic Help Setu is an independent civic-information platform, NOT a government authority.
 * - Shutdown notices below marked `isIllustrativeFixture: true` are clearly labelled sample
 *   records demonstrating normal, amended/superseded, conflicting, stale, incomplete, and
 *   unavailable states. They are NOT live outage alerts.
 * - Official authority portal references reuse existing verified repository metadata
 *   (UPPCL_DISCOMS, WATER_BOARD_AUTHORITIES) and official statutory portals (.gov.in / .nic.in
 *   and licensed utility portals).
 * - Zero personal data: no phone numbers, emails, Aadhaar, PAN, consumer IDs, or house numbers.
 */

import { UPPCL_DISCOMS } from '../services/upElectricityOutageService.js';
import { WATER_BOARD_AUTHORITIES } from '../services/waterMeterDisputeService.js';

export const PLANNED_SHUTDOWN_STORAGE_KEY = 'chs_planned_shutdown_monitor_v1';

export const DATA_CATALOG_VERSION = '2026.12.1';

export const SHUTDOWN_UTILITY_TYPES = Object.freeze([
  {
    id: 'electricity',
    label: 'Electricity Supply',
    shortLabel: 'Electricity',
    emergencyHelpline: '112 / 1912',
    emergencyNote:
      'For fallen wires, sparking transformers, or flooded meter boxes, move to a safe distance and contact emergency services immediately.',
  },
  {
    id: 'water',
    label: 'Municipal Water Supply',
    shortLabel: 'Water',
    emergencyHelpline: '112 / 1916',
    emergencyNote:
      'For burst high-pressure mains or suspected contamination, avoid drinking unboiled water and report to the local water board helpline.',
  },
  {
    id: 'piped_gas',
    label: 'Piped Natural Gas (PNG)',
    shortLabel: 'Piped Gas',
    emergencyHelpline: '1906 / 112',
    emergencyNote:
      'If you smell gas, do NOT operate switches or lighters indoors. Ventilate, close the meter isolation valve if safe, and call 1906 from outdoors.',
  },
]);

export const AUTHORITY_LEVEL_OPTIONS = Object.freeze([
  { id: 'national', label: 'National Policy / Framework' },
  { id: 'state', label: 'State / UT Regulator or Utility' },
  { id: 'district', label: 'District Administration / Division' },
  { id: 'municipal', label: 'Municipal / Local Body (ULB)' },
  { id: 'agency', label: 'Licensed Utility Agency / Discom' },
]);

export const VERIFICATION_STATUS_META = Object.freeze({
  verified: {
    label: 'Verified Source',
    tone: 'verified',
    description: 'Checked against the linked issuing authority source within the freshness window.',
  },
  partial: {
    label: 'Partially Verified',
    tone: 'warning',
    description: 'Notice exists, but restoration confirmation or amendment detail is incomplete.',
  },
  unverified: {
    label: 'Unverified',
    tone: 'warning',
    description: 'Not yet checked against an official authority notice; treat as informational only.',
  },
  stale: {
    label: 'Stale — Needs Recheck',
    tone: 'stale',
    description: 'Last verification timestamp exceeds the freshness threshold; recheck the official portal.',
  },
  conflicting: {
    label: 'Conflicting Notices',
    tone: 'danger',
    description: 'Two or more overlapping notices list mismatched shutdown or restoration times.',
  },
  superseded: {
    label: 'Superseded Version',
    tone: 'neutral',
    description: 'Replaced by a newer amendment. Kept for audit history only.',
  },
  incomplete: {
    label: 'Incomplete Record',
    tone: 'warning',
    description: 'Missing required metadata such as effective date, source URL, or planned window.',
  },
  unavailable: {
    label: 'Source Unavailable',
    tone: 'danger',
    description: 'The issuing authority source could not be retrieved or confirmed during last review.',
  },
});

export const CITIZEN_JOURNEY_STEPS = Object.freeze([
  {
    id: 'scope',
    number: 1,
    title: 'Pick utility and area',
    description:
      'Choose electricity, water, or piped gas and select your State/UT and authority level so rules from other jurisdictions are never mixed.',
  },
  {
    id: 'verify',
    number: 2,
    title: 'Check the official notice',
    description:
      'Look at the issuing authority, source link, last-verified date, and flags for stale, conflicting, incomplete, superseded, or unavailable records.',
  },
  {
    id: 'compare',
    number: 3,
    title: 'Compare notice vs restoration',
    description:
      'Compare the published end time against official restoration updates and keep your own observations clearly separate from official status.',
  },
  {
    id: 'evidence',
    number: 4,
    title: 'Prepare your checklist',
    description:
      'Tick required and optional items (no passwords, OTPs, bank details, or full ID numbers). Your progress saves locally only if you turn on draft saving.',
  },
  {
    id: 'route',
    number: 5,
    title: 'Use the official complaint route',
    description:
      'Follow the authority-specific escalation ladder, export or print your neutral summary, and lodge complaints directly on the official portal.',
  },
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-notice-copy',
    required: true,
    label: 'Copy or screenshot of the published planned shutdown notice (showing date and issuing authority)',
    helper: 'If no advance notice was published, record that observation as a user-entered note instead.',
  },
  {
    id: 'chk-area-corridor',
    required: true,
    label: 'Affected ward, zone, feeder, or street corridor name (avoid writing full house/flat numbers)',
    helper: 'Helps match your locality against the official notice boundary.',
  },
  {
    id: 'chk-actual-times',
    required: true,
    label: 'Date and time supply actually stopped and resumed (your local observation)',
    helper: 'Clearly mark these as resident-observed times, separate from official portal timestamps.',
  },
  {
    id: 'chk-complaint-ref',
    required: true,
    label: 'Official complaint/docket number obtained from the utility helpline or portal',
    helper: 'Keep only the ticket reference needed for follow-up; do not store OTPs or login passwords.',
  },
  {
    id: 'chk-amendment-check',
    required: false,
    label: 'Check whether an amendment or extension notice was issued before the original end time',
    helper: 'Optional, useful when comparing notice accuracy across multiple revisions.',
  },
  {
    id: 'chk-official-reply',
    required: false,
    label: 'Summary of written reply or SMS update from the official utility (redacting personal details)',
    helper: 'Optional evidence if escalating to a higher grievance forum such as CGRF or municipal commissioner.',
  },
  {
    id: 'chk-essential-impact',
    required: false,
    label: 'Note on shared civic impact (for example, clinic, school, or drinking-water pump affected)',
    helper: 'Optional context; avoid naming individuals or sharing sensitive medical details.',
  },
]);

export const SHUTDOWN_GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Planned Shutdown',
    plainMeaning:
      'A scheduled pause in electricity, water, or gas supply announced in advance by the responsible authority for maintenance, repairs, or network upgrades.',
  },
  {
    term: 'Restoration Window',
    plainMeaning:
      'The date and time range published by the authority showing when supply is expected to resume. Actual restoration can differ if field work takes longer.',
  },
  {
    term: 'Amendment / Superseded Notice',
    plainMeaning:
      'A later official notice that changes the timing or affected area of an earlier notice. The earlier version is marked "superseded" and kept only as history.',
  },
  {
    term: 'Feeder / Distribution Zone',
    plainMeaning:
      'A group of streets or neighbourhoods supplied from the same electricity line, water reservoir zone, or gas network valve.',
  },
  {
    term: 'Discom',
    plainMeaning:
      'Electricity Distribution Company — the licensed utility responsible for delivering power to homes and handling local outages in a specific area.',
  },
  {
    term: 'ULB (Urban Local Body)',
    plainMeaning:
      'A municipal corporation, municipality, or town panchayat that may run local water supply and civic grievance desks.',
  },
  {
    term: 'SoP (Standards of Performance)',
    plainMeaning:
      'Published service standards set by a regulator (such as a State Electricity Regulatory Commission) describing expected notice and restoration rules. Exact timelines vary by jurisdiction.',
  },
  {
    term: 'CGRF / Ombudsman',
    plainMeaning:
      'Consumer Grievance Redressal Forum and Electricity Ombudsman — formal statutory bodies for escalating unresolved electricity service complaints under the relevant state rules.',
  },
]);

/**
 * Rules kept strictly separate by level: national, state, district, municipal, agency.
 * Civic Help Setu never merges or generalizes a rule from one jurisdiction into another.
 */
export const JURISDICTION_RULES_CATALOG = Object.freeze([
  {
    id: 'rule-nat-electricity-framework',
    authorityLevel: 'national',
    utilityType: 'electricity',
    issuingAuthority: 'Ministry of Power / Central Electricity Authority (Framework)',
    jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
    title: 'National Consumer Rights Framework (General Reference)',
    summary:
      'National electricity rules set baseline consumer-service principles, including advance intimation concepts and grievance redressal forums. Exact notice periods, outage exemptions, and compensation rules are determined by each State Electricity Regulatory Commission (SERC).',
    sourceUrl: 'https://powermin.gov.in/',
    publicationDate: '2024-02-22',
    effectiveDate: '2024-02-22',
    lastVerifiedAt: '2026-11-20T09:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'official_published',
  },
  {
    id: 'rule-nat-water-advisory',
    authorityLevel: 'national',
    utilityType: 'water',
    issuingAuthority: 'Ministry of Housing & Urban Affairs / DDWS (Guidance)',
    jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
    title: 'National Water Supply Service Guidance (Non-Binding Reference)',
    summary:
      'Water supply is primarily managed by state agencies and urban/rural local bodies. Check your city water board or municipal authority for binding shutdown notice and tanker rules.',
    sourceUrl: 'https://mohua.gov.in/',
    publicationDate: '2025-01-15',
    effectiveDate: '2025-01-15',
    lastVerifiedAt: '2026-11-18T09:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'general_guidance',
  },
  {
    id: 'rule-nat-png-safety',
    authorityLevel: 'national',
    utilityType: 'piped_gas',
    issuingAuthority: 'Petroleum and Natural Gas Regulatory Board (PNGRB)',
    jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
    title: 'City Gas Distribution Safety & Emergency Standard Reference',
    summary:
      'PNGRB publishes regulatory frameworks for City Gas Distribution (CGD) networks, while individual licensed CGD operators handle planned maintenance schedules and emergency response (1906).',
    sourceUrl: 'https://www.pngrb.gov.in/',
    publicationDate: '2025-03-01',
    effectiveDate: '2025-03-01',
    lastVerifiedAt: '2026-11-12T09:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'official_published',
  },
  {
    id: 'rule-state-dl-power',
    authorityLevel: 'state',
    utilityType: 'electricity',
    issuingAuthority: 'Delhi Electricity Regulatory Commission (DERC) / Power Department',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    title: 'Delhi State Supply Code & Notice Practice',
    summary:
      'Applies only within Delhi. Verify the current DERC Supply Code and scheduled maintenance circulars for exact advance-notice rules and complaint escalation timelines.',
    sourceUrl: 'https://power.delhi.gov.in',
    publicationDate: '2025-04-01',
    effectiveDate: '2025-04-01',
    lastVerifiedAt: '2026-11-22T09:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'official_published',
  },
  {
    id: 'rule-state-up-power',
    authorityLevel: 'state',
    utilityType: 'electricity',
    issuingAuthority: 'UP Electricity Regulatory Commission (UPERC) / UPPCL',
    jurisdiction: { level: 'state', states: ['Uttar Pradesh'], districts: [], localBody: '' },
    title: 'Uttar Pradesh Standards of Performance Reference',
    summary:
      'Applies only within Uttar Pradesh. Verify the current UPERC Standards of Performance order for planned shutdown intimation and restoration categories. Cached verification date is older than 90 days and marked stale.',
    sourceUrl: 'https://uppcl.org',
    publicationDate: '2025-01-01',
    effectiveDate: '2025-01-01',
    lastVerifiedAt: '2025-02-01T09:00:00Z',
    verificationStatus: 'stale',
    recordOrigin: 'official_published',
  },
  {
    id: 'rule-district-pune-coordination',
    authorityLevel: 'district',
    utilityType: 'water',
    issuingAuthority: 'District Disaster & Civic Coordination Desk (Illustrative Scope)',
    jurisdiction: { level: 'district', states: ['Maharashtra'], districts: ['Pune'], localBody: '' },
    title: 'District-Level Coordination Notice Scope (Not Municipal Rule)',
    summary:
      'District coordination advisories apply only to inter-agency emergency disruptions in Pune district and do not replace ward-level Pune Municipal Corporation water notices.',
    sourceUrl: 'https://pune.gov.in/',
    publicationDate: '2025-06-10',
    effectiveDate: '2025-06-10',
    lastVerifiedAt: '2026-11-01T09:00:00Z',
    verificationStatus: 'partial',
    recordOrigin: 'general_guidance',
  },
  {
    id: 'rule-mun-dl-djb',
    authorityLevel: 'municipal',
    utilityType: 'water',
    issuingAuthority: WATER_BOARD_AUTHORITIES.DJB_DELHI.boardName,
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    title: 'Delhi Jal Board Water Interruption Press-Notice Channel',
    summary:
      'Applies to DJB-served areas in Delhi. Planned maintenance shutoffs are announced through DJB official notices and zonal offices; check the specific affected zone list directly.',
    sourceUrl: WATER_BOARD_AUTHORITIES.DJB_DELHI.sourceUrl,
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-11-18T10:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'official_published',
  },
  {
    id: 'rule-mun-pmc-water',
    authorityLevel: 'municipal',
    utilityType: 'water',
    issuingAuthority: WATER_BOARD_AUTHORITIES.PMC_PUNE.boardName,
    jurisdiction: { level: 'local', states: ['Maharashtra'], districts: ['Pune'], localBody: 'Pune Municipal Corporation' },
    title: 'PMC Water Supply Ward Shutdown Notice Channel',
    summary:
      'Applies strictly to areas within Pune Municipal Corporation limits. Confirm whether your area is under PMC or a neighbouring local body before relying on a notice.',
    sourceUrl: WATER_BOARD_AUTHORITIES.PMC_PUNE.sourceUrl,
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-11-16T10:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'official_published',
  },
  {
    id: 'rule-mun-ka-bwssb',
    authorityLevel: 'municipal',
    utilityType: 'water',
    issuingAuthority: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.boardName,
    jurisdiction: { level: 'local', states: ['Karnataka'], districts: ['Bengaluru Urban'], localBody: 'Bengaluru (BWSSB Service Area)' },
    title: 'BWSSB Water Supply Shutdown & Interruption Notice Channel',
    summary:
      'Applies only to BWSSB-serviced wards in Bengaluru. Verify the latest sub-division notice directly on the official portal.',
    sourceUrl: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.sourceUrl,
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-11-15T10:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'official_published',
  },
  {
    id: 'rule-agency-dl-bses',
    authorityLevel: 'agency',
    utilityType: 'electricity',
    issuingAuthority: 'BSES / Licensed Delhi Discom (Area-Specific)',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    title: 'Discom Scheduled Maintenance Portal Reference',
    summary:
      'Licensed Delhi Discoms publish feeder-level planned maintenance schedules separately by division. Always verify which Discom serves your locality.',
    sourceUrl: 'https://www.bsesdelhi.com',
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-11-20T09:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'official_published',
  },
  {
    id: 'rule-agency-up-mvvnl',
    authorityLevel: 'agency',
    utilityType: 'electricity',
    issuingAuthority: UPPCL_DISCOMS.MVVNL.name,
    jurisdiction: { level: 'state', states: ['Uttar Pradesh'], districts: [], localBody: '' },
    title: 'MVVNL Divisional Maintenance & Complaint Reference',
    summary:
      'Applies only within MVVNL service divisions in Uttar Pradesh. Do not apply to PVVNL, PuVVNL, DVVNL, or KESCO areas. Verification date is stale (>90 days).',
    sourceUrl: 'https://uppcl.org',
    publicationDate: '2025-01-01',
    effectiveDate: '2025-01-01',
    lastVerifiedAt: '2025-02-01T09:00:00Z',
    verificationStatus: 'stale',
    recordOrigin: 'official_published',
  },
  {
    id: 'rule-agency-dl-igl',
    authorityLevel: 'agency',
    utilityType: 'piped_gas',
    issuingAuthority: 'Indraprastha Gas Limited (IGL)',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    title: 'IGL Piped Gas Planned Maintenance Notice Reference',
    summary:
      'Applies to IGL CGD network areas only. Emergency gas leaks must always go to 1906 before any routine portal enquiry.',
    sourceUrl: 'https://www.iglonline.net',
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-11-18T10:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'official_published',
  },
]);

/**
 * Jurisdiction-scoped official complaint routing ladder.
 * Never claims Civic Help Setu submits complaints or guarantees compensation/resolution.
 */
export const OFFICIAL_COMPLAINT_ROUTES = Object.freeze([
  {
    id: 'route-elec-dl-1',
    utilityType: 'electricity',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    authorityLevel: 'agency',
    tier: 1,
    channelName: 'Licensed Discom Helpline & Maintenance Portal (BSES / TPDDL)',
    issuingAuthority: 'Delhi Power Department / Licensed Discoms',
    helpline: '19122 / 19123 / 19124',
    sourceUrl: 'https://power.delhi.gov.in',
    whenToUse: 'Planned shutdown ran past the published end time or no advance notice was visible for your feeder.',
    lastVerifiedAt: '2026-11-20T09:00:00Z',
    verificationStatus: 'verified',
  },
  {
    id: 'route-elec-dl-2',
    utilityType: 'electricity',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    authorityLevel: 'state',
    tier: 2,
    channelName: 'Consumer Grievance Redressal Forum (CGRF) / Electricity Ombudsman',
    issuingAuthority: 'DERC Statutory Redressal Framework',
    helpline: 'Verify current desk details on official portal',
    sourceUrl: 'https://www.derc.gov.in',
    whenToUse: 'Unresolved shutdown notice or restoration delay complaint after obtaining a Tier 1 docket number.',
    lastVerifiedAt: '2026-11-10T09:00:00Z',
    verificationStatus: 'verified',
  },
  {
    id: 'route-elec-up-1',
    utilityType: 'electricity',
    jurisdiction: { level: 'state', states: ['Uttar Pradesh'], districts: [], localBody: '' },
    authorityLevel: 'agency',
    tier: 1,
    channelName: `UPPCL Discom Helpline (${UPPCL_DISCOMS.MVVNL.code} / Area Discom)`,
    issuingAuthority: 'Uttar Pradesh Power Corporation Limited (UPPCL)',
    helpline: '1912',
    sourceUrl: 'https://uppcl.org',
    whenToUse: 'Register a local feeder outage or extended planned shutdown complaint; record the docket number.',
    lastVerifiedAt: '2025-02-01T09:00:00Z',
    verificationStatus: 'stale',
  },
  {
    id: 'route-water-dl-1',
    utilityType: 'water',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    authorityLevel: 'municipal',
    tier: 1,
    channelName: 'Delhi Jal Board Helpline & Zonal Office',
    issuingAuthority: WATER_BOARD_AUTHORITIES.DJB_DELHI.boardName,
    helpline: '1916',
    sourceUrl: WATER_BOARD_AUTHORITIES.DJB_DELHI.sourceUrl,
    whenToUse: 'Confirm whether your zone is under a published shutdown and request a complaint reference number.',
    lastVerifiedAt: '2026-11-18T10:00:00Z',
    verificationStatus: 'verified',
  },
  {
    id: 'route-water-mh-pune-1',
    utilityType: 'water',
    jurisdiction: { level: 'local', states: ['Maharashtra'], districts: ['Pune'], localBody: 'Pune Municipal Corporation' },
    authorityLevel: 'municipal',
    tier: 1,
    channelName: WATER_BOARD_AUTHORITIES.PMC_PUNE.grievanceChannel,
    issuingAuthority: WATER_BOARD_AUTHORITIES.PMC_PUNE.boardName,
    helpline: 'Verify current PMC helpline on official portal',
    sourceUrl: WATER_BOARD_AUTHORITIES.PMC_PUNE.sourceUrl,
    whenToUse: 'Report restoration delays after a published PMC ward shutdown notice.',
    lastVerifiedAt: '2026-11-16T10:00:00Z',
    verificationStatus: 'verified',
  },
  {
    id: 'route-water-ka-blr-1',
    utilityType: 'water',
    jurisdiction: { level: 'local', states: ['Karnataka'], districts: ['Bengaluru Urban'], localBody: 'Bengaluru (BWSSB Service Area)' },
    authorityLevel: 'municipal',
    tier: 1,
    channelName: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.grievanceChannel,
    issuingAuthority: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.boardName,
    helpline: '1916',
    sourceUrl: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.sourceUrl,
    whenToUse: 'Check BWSSB ward shutdown confirmation and log a restoration delay enquiry.',
    lastVerifiedAt: '2026-11-15T10:00:00Z',
    verificationStatus: 'verified',
  },
  {
    id: 'route-gas-dl-1',
    utilityType: 'piped_gas',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    authorityLevel: 'agency',
    tier: 1,
    channelName: 'IGL Customer Care & Gas Emergency Desk',
    issuingAuthority: 'Indraprastha Gas Limited (IGL)',
    helpline: '1906 (emergency only)',
    sourceUrl: 'https://www.iglonline.net',
    whenToUse: 'Gas leak smells go to 1906 immediately. For delayed restoration after planned pipeline maintenance, use the official portal.',
    lastVerifiedAt: '2026-11-18T10:00:00Z',
    verificationStatus: 'verified',
  },
  {
    id: 'route-national-pgportal',
    utilityType: 'all',
    jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
    authorityLevel: 'national',
    tier: 3,
    channelName: 'CPGRAMS Public Grievance Portal (Central Ministries / Referrals)',
    issuingAuthority: 'DARPG, Government of India',
    helpline: 'Online portal only',
    sourceUrl: 'https://pgportal.gov.in/',
    whenToUse: 'General escalation reference only after exhausting the local utility and state regulator grievance channels. Local state/municipal issues may be forwarded to the concerned state department.',
    lastVerifiedAt: '2026-11-20T09:00:00Z',
    verificationStatus: 'verified',
  },
]);

/**
 * Clearly-labelled ILLUSTRATIVE fixture notices (NOT live outage feeds).
 * Designed to demonstrate every required monitoring state:
 * - verified & delayed restoration with amendment history (electricity, Delhi)
 * - superseded earlier version linked to the amended notice (electricity, Delhi)
 * - conflicting overlapping notice pair (water, Maharashtra / Pune Municipal Corporation)
 * - stale notice (electricity, Uttar Pradesh)
 * - verified on-time restoration (water, Karnataka / Bengaluru)
 * - incomplete notice missing planned end & source URL (water, Delhi)
 * - unavailable official source (piped gas, Delhi)
 */
export const ILLUSTRATIVE_SHUTDOWN_NOTICES = Object.freeze([
  {
    id: 'psn-dl-elec-2026-001-v1',
    noticeGroupId: 'grp-dl-elec-001',
    version: 1,
    isIllustrativeFixture: true,
    utilityType: 'electricity',
    issuingAuthority: 'Sample Licensed Discom (Delhi Division Reference)',
    authorityLevel: 'agency',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    areaScope: 'Illustrative South-Zone Feeder Corridor A',
    title: 'Sample Planned Feeder Maintenance (Original v1)',
    reasonSummary: 'Scheduled insulator replacement and transformer preventive check.',
    sourceUrl: 'https://power.delhi.gov.in',
    publicationDate: '2026-12-18',
    effectiveDate: '2026-12-20',
    plannedStart: '2026-12-20T09:00:00Z',
    plannedEnd: '2026-12-20T13:00:00Z',
    lastVerifiedAt: '2026-12-18T11:00:00Z',
    verificationStatus: 'superseded',
    supersededById: 'psn-dl-elec-2026-001-v2',
    recordOrigin: 'official_published',
    restorationUpdates: [
      {
        id: 'upd-dl-v1-1',
        sourceType: 'official_published',
        timestamp: '2026-12-20T11:30:00Z',
        status: 'extended',
        summary: 'Sample amendment issued extending planned end time to 15:00 UTC.',
        sourceUrl: 'https://power.delhi.gov.in',
      },
    ],
    amendmentHistory: [],
  },
  {
    id: 'psn-dl-elec-2026-001-v2',
    noticeGroupId: 'grp-dl-elec-001',
    version: 2,
    isIllustrativeFixture: true,
    utilityType: 'electricity',
    issuingAuthority: 'Sample Licensed Discom (Delhi Division Reference)',
    authorityLevel: 'agency',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    areaScope: 'Illustrative South-Zone Feeder Corridor A',
    title: 'Sample Planned Feeder Maintenance (Amended v2)',
    reasonSummary: 'Extended maintenance window for switchgear testing; original v1 preserved in history.',
    sourceUrl: 'https://power.delhi.gov.in',
    publicationDate: '2026-12-20',
    effectiveDate: '2026-12-20',
    plannedStart: '2026-12-20T09:00:00Z',
    plannedEnd: '2026-12-20T15:00:00Z',
    lastVerifiedAt: '2026-12-21T09:00:00Z',
    verificationStatus: 'verified',
    supersedesId: 'psn-dl-elec-2026-001-v1',
    recordOrigin: 'official_published',
    restorationUpdates: [
      {
        id: 'upd-dl-v2-1',
        sourceType: 'official_published',
        timestamp: '2026-12-20T16:15:00Z',
        status: 'restored',
        summary: 'Sample official update: supply restored after safety clearance (75 min past v2 end time).',
        sourceUrl: 'https://power.delhi.gov.in',
      },
    ],
    amendmentHistory: [
      {
        version: 1,
        noticeId: 'psn-dl-elec-2026-001-v1',
        changedAt: '2026-12-20T11:30:00Z',
        summary: 'Planned end extended from 13:00 UTC to 15:00 UTC.',
        reason: 'Additional switchgear testing required before re-energizing.',
      },
    ],
  },
  {
    id: 'psn-mh-pune-water-2026-002a',
    noticeGroupId: 'grp-mh-pune-water-002',
    version: 1,
    isIllustrativeFixture: true,
    utilityType: 'water',
    issuingAuthority: WATER_BOARD_AUTHORITIES.PMC_PUNE.boardName,
    authorityLevel: 'municipal',
    jurisdiction: { level: 'local', states: ['Maharashtra'], districts: ['Pune'], localBody: 'Pune Municipal Corporation' },
    areaScope: 'Illustrative Ward Zone W-4 Overhead Tank Sector',
    title: 'Sample Water Pumping Maintenance Bulletin A',
    reasonSummary: 'Sample valve replacement bulletin published on municipal notice page.',
    sourceUrl: WATER_BOARD_AUTHORITIES.PMC_PUNE.sourceUrl,
    publicationDate: '2026-12-19',
    effectiveDate: '2026-12-22',
    plannedStart: '2026-12-22T04:00:00Z',
    plannedEnd: '2026-12-22T12:00:00Z',
    lastVerifiedAt: '2026-12-22T08:00:00Z',
    verificationStatus: 'conflicting',
    recordOrigin: 'official_published',
    restorationUpdates: [],
    amendmentHistory: [],
  },
  {
    id: 'psn-mh-pune-water-2026-002b',
    noticeGroupId: 'grp-mh-pune-water-002',
    version: 1,
    isIllustrativeFixture: true,
    utilityType: 'water',
    issuingAuthority: WATER_BOARD_AUTHORITIES.PMC_PUNE.boardName,
    authorityLevel: 'municipal',
    jurisdiction: { level: 'local', states: ['Maharashtra'], districts: ['Pune'], localBody: 'Pune Municipal Corporation' },
    areaScope: 'Illustrative Ward Zone W-4 Overhead Tank Sector',
    title: 'Sample Water Pumping Maintenance Bulletin B (Mismatched Window)',
    reasonSummary: 'Overlapping sample notice citing a different end time without superseding Bulletin A.',
    sourceUrl: WATER_BOARD_AUTHORITIES.PMC_PUNE.sourceUrl,
    publicationDate: '2026-12-21',
    effectiveDate: '2026-12-22',
    plannedStart: '2026-12-22T04:00:00Z',
    plannedEnd: '2026-12-22T18:00:00Z',
    lastVerifiedAt: '2026-12-22T08:30:00Z',
    verificationStatus: 'conflicting',
    recordOrigin: 'official_published',
    restorationUpdates: [],
    amendmentHistory: [],
  },
  {
    id: 'psn-ka-blr-water-2026-003',
    noticeGroupId: 'grp-ka-blr-water-003',
    version: 1,
    isIllustrativeFixture: true,
    utilityType: 'water',
    issuingAuthority: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.boardName,
    authorityLevel: 'municipal',
    jurisdiction: { level: 'local', states: ['Karnataka'], districts: ['Bengaluru Urban'], localBody: 'Bengaluru (BWSSB Service Area)' },
    areaScope: 'Illustrative Sub-Division Pipeline Corridor B',
    title: 'Sample Pipeline Interconnection Shutdown',
    reasonSummary: 'Sample planned interconnection maintenance work.',
    sourceUrl: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.sourceUrl,
    publicationDate: '2026-12-15',
    effectiveDate: '2026-12-17',
    plannedStart: '2026-12-17T06:00:00Z',
    plannedEnd: '2026-12-17T14:00:00Z',
    lastVerifiedAt: '2026-12-18T10:00:00Z',
    verificationStatus: 'verified',
    recordOrigin: 'official_published',
    restorationUpdates: [
      {
        id: 'upd-ka-1',
        sourceType: 'official_published',
        timestamp: '2026-12-17T13:40:00Z',
        status: 'restored',
        summary: 'Sample official update: supply restored 20 minutes before planned end.',
        sourceUrl: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.sourceUrl,
      },
    ],
    amendmentHistory: [],
  },
  {
    id: 'psn-up-elec-2026-004',
    noticeGroupId: 'grp-up-elec-004',
    version: 1,
    isIllustrativeFixture: true,
    utilityType: 'electricity',
    issuingAuthority: UPPCL_DISCOMS.MVVNL.name,
    authorityLevel: 'agency',
    jurisdiction: { level: 'state', states: ['Uttar Pradesh'], districts: [], localBody: '' },
    areaScope: 'Illustrative 11 kV Maintenance Feeder Reference',
    title: 'Sample Substation Line Maintenance (Stale Verification)',
    reasonSummary: 'Sample older notice demonstrating stale-source expiry detection (>30 days unverified).',
    sourceUrl: 'https://uppcl.org',
    publicationDate: '2026-10-01',
    effectiveDate: '2026-10-03',
    plannedStart: '2026-10-03T05:00:00Z',
    plannedEnd: '2026-10-03T09:00:00Z',
    lastVerifiedAt: '2026-10-02T09:00:00Z',
    verificationStatus: 'stale',
    recordOrigin: 'official_published',
    restorationUpdates: [],
    amendmentHistory: [],
  },
  {
    id: 'psn-dl-water-2026-005',
    noticeGroupId: 'grp-dl-water-005',
    version: 1,
    isIllustrativeFixture: true,
    utilityType: 'water',
    issuingAuthority: WATER_BOARD_AUTHORITIES.DJB_DELHI.boardName,
    authorityLevel: 'municipal',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    areaScope: 'Illustrative Reservoir Zone C',
    title: 'Sample Incomplete Interruption Notice (Missing End Time & URL)',
    reasonSummary: 'Sample record missing planned restoration timestamp and direct notice URL; flagged incomplete.',
    sourceUrl: '',
    publicationDate: '2026-12-23',
    effectiveDate: '2026-12-24',
    plannedStart: '2026-12-24T07:00:00Z',
    plannedEnd: '',
    lastVerifiedAt: '2026-12-23T12:00:00Z',
    verificationStatus: 'incomplete',
    recordOrigin: 'general_guidance',
    restorationUpdates: [],
    amendmentHistory: [],
  },
  {
    id: 'psn-dl-gas-2026-006',
    noticeGroupId: 'grp-dl-gas-006',
    version: 1,
    isIllustrativeFixture: true,
    utilityType: 'piped_gas',
    issuingAuthority: 'Indraprastha Gas Limited (IGL)',
    authorityLevel: 'agency',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    areaScope: 'Illustrative PNG Valve Maintenance Sector',
    title: 'Sample Piped Gas Maintenance Notice (Source Unavailable)',
    reasonSummary: 'Sample record illustrating unavailable official source confirmation; never assume live gas status.',
    sourceUrl: 'https://www.iglonline.net',
    publicationDate: '2026-12-22',
    effectiveDate: '2026-12-25',
    plannedStart: '2026-12-25T08:00:00Z',
    plannedEnd: '2026-12-25T11:00:00Z',
    lastVerifiedAt: '2026-12-22T09:00:00Z',
    verificationStatus: 'unavailable',
    recordOrigin: 'official_published',
    restorationUpdates: [],
    amendmentHistory: [],
  },
]);
