/**
 * @file catalog.js
 * @description Structured catalog for the Emergency Electricity and Water Outage
 * Impact Reporting Hub (#8041).
 *
 * Reuses verified contacts and safety guidance from repository services
 * (utilityOutageAssistanceService, upElectricityOutageService,
 * waterMeterDisputeService) so no helpline numbers, portals, availability, or
 * restoration timelines are invented.
 *
 * All incident/notice entries are clearly labeled illustrative sample records
 * demonstrating confirmed estimates, unverified observations, duplicate
 * incidents, conflicting ETAs, and stale/unavailable data feeds.
 */

import {
  EMERGENCY_SAFETY_GUIDANCE,
  UTILITY_CONTACTS_CATALOG,
} from '../../services/utilityOutageAssistanceService.js';
import { UPPCL_DISCOMS } from '../../services/upElectricityOutageService.js';
import { WATER_BOARD_AUTHORITIES } from '../../services/waterMeterDisputeService.js';

export const HUB_META = {
  id: 'emergency-electricity-water-outage-impact-hub',
  title: 'Emergency Electricity & Water Outage Impact Reporting Hub',
  eyebrow: 'Civic Help Setu · Multi-Utility Disruption Guide',
  subtitle:
    'Find official outage notices, complaint channels, emergency supply announcements, and restoration updates for electricity and water disruptions. Confirmed estimates are separated from unverified observations.',
  dataModeLabel: 'Illustrative sample feed (not a live government outage stream)',
  schemaVersion: '1.0.0',
  referenceAsOf: '2026-12-30T10:00:00Z',
  staleThresholdDays: 90,
  noticeStaleHours: 6,
};

export const UTILITY_FILTERS = [
  { id: 'ALL', label: 'Electricity & Water' },
  { id: 'electricity', label: 'Electricity' },
  { id: 'water', label: 'Water Supply' },
];

export const NOTICE_TYPES = [
  { id: 'ALL', label: 'All notice types' },
  { id: 'outage_notice', label: 'Outage notice' },
  { id: 'emergency_supply', label: 'Emergency supply announcement' },
  { id: 'restoration_update', label: 'Restoration update' },
  { id: 'observation', label: 'Unverified observation' },
];

export const IMPACT_SCOPES = [
  { id: 'single_street', label: 'Single street or lane' },
  { id: 'multiple_blocks', label: 'Multiple blocks or housing pockets' },
  { id: 'ward_wide', label: 'Broad ward or sector area' },
  { id: 'public_facility', label: 'Shared public facility area (no personal details)' },
];

export const DISRUPTION_CATEGORIES = {
  electricity: [
    { id: 'power_cut', label: 'Unplanned power interruption' },
    { id: 'voltage_issue', label: 'Low voltage / phase loss' },
    { id: 'feeder_trip', label: 'Feeder or transformer fault' },
    { id: 'streetlight_dark', label: 'Streetlight corridor out' },
  ],
  water: [
    { id: 'no_supply', label: 'No piped water supply' },
    { id: 'low_pressure', label: 'Very low pressure' },
    { id: 'water_quality', label: 'Discolouration or odour concern' },
    { id: 'main_leak', label: 'Suspected road/main leakage' },
  ],
};

export const JURISDICTIONS = [
  {
    id: 'IN-DL',
    label: 'Delhi (NCT)',
    localities: ['Central Delhi · Karol Bagh Corridor', 'South Delhi · Lajpat Nagar Ward', 'North Delhi · Rohini Sector 7'],
    authorityNote: 'Power distribution via BSES / TPDDL; water supply via Delhi Jal Board (DJB).',
  },
  {
    id: 'IN-KA',
    label: 'Bengaluru, Karnataka',
    localities: ['East Zone · Indiranagar Ward', 'South Zone · Jayanagar Ward'],
    authorityNote: 'Water supply via BWSSB; electricity feed not indexed in this hub.',
  },
  {
    id: 'IN-MH',
    label: 'Pune, Maharashtra',
    localities: ['Shivajinagar Ward', 'Kothrud Ward'],
    authorityNote: 'Water supply via Pune Municipal Corporation (PMC); electricity feed unavailable here.',
  },
  {
    id: 'IN-UP',
    label: 'Uttar Pradesh',
    localities: ['Lucknow · Gomti Nagar Feeder', 'Kanpur · Civil Lines Zone'],
    authorityNote: `Power distribution via UPPCL discoms (${UPPCL_DISCOMS.MVVNL.code}, ${UPPCL_DISCOMS.KESCO.code}); source timestamp is stale for verification testing.`,
  },
  {
    id: 'IN-UNINDEXED',
    label: 'Other / Unindexed District',
    localities: ['Locality not indexed'],
    authorityNote: 'No verified local outage feed indexed here. Use emergency helpline 112 for hazards and check your state utility website.',
  },
];

export const SAFETY_GUIDANCE = {
  electricity: EMERGENCY_SAFETY_GUIDANCE.electricity,
  water: EMERGENCY_SAFETY_GUIDANCE.water,
};

function findRepoContact(contactId) {
  return UTILITY_CONTACTS_CATALOG.find((item) => item.contactId === contactId);
}

const dlElectric = findRepoContact('elec_dl_bses');
const upElectric = findRepoContact('elec_up_uppcl');
const dlWater = findRepoContact('water_dl_djb');
const kaWater = findRepoContact('water_ka_bwssb');

export const OFFICIAL_SOURCES = [
  {
    id: 'src-dl-power',
    utility: 'electricity',
    jurisdictionId: 'IN-DL',
    jurisdiction: dlElectric?.jurisdiction || 'Delhi',
    providerName: dlElectric?.providerName || 'Delhi Discoms (BSES / TPDDL)',
    channelType: 'Official helpline & portal',
    helpline: dlElectric?.emergencyHelpline || '19122 / 19123 / 19124',
    complaintPortalUrl: dlElectric?.routinePortalUrl || 'https://www.bsesdelhi.com',
    sourceUrl: dlElectric?.sourceUrl || 'https://power.delhi.gov.in',
    lastVerifiedDate: '2026-11-20',
    lastVerifiedAt: dlElectric?.lastVerifiedAt || '2026-11-20T09:00:00Z',
    owner: 'Department of Power, GNCTD / licensed Delhi discoms',
    feedStatus: 'available',
    notes: 'Reused from repository utilityOutageAssistanceService. Confirm ward-level outage status directly on the portal.',
  },
  {
    id: 'src-dl-water',
    utility: 'water',
    jurisdictionId: 'IN-DL',
    jurisdiction: dlWater?.jurisdiction || 'Delhi',
    providerName: dlWater?.providerName || WATER_BOARD_AUTHORITIES.DJB_DELHI.boardName,
    channelType: 'Official helpline & water board portal',
    helpline: dlWater?.emergencyHelpline || '1916',
    complaintPortalUrl: dlWater?.routinePortalUrl || WATER_BOARD_AUTHORITIES.DJB_DELHI.sourceUrl,
    sourceUrl: dlWater?.sourceUrl || WATER_BOARD_AUTHORITIES.DJB_DELHI.sourceUrl,
    lastVerifiedDate: '2026-11-18',
    lastVerifiedAt: dlWater?.lastVerifiedAt || '2026-11-18T10:00:00Z',
    owner: 'Delhi Jal Board (DJB)',
    feedStatus: 'available',
    notes: 'Check DJB official announcements for tanker schedules or shut-down notices; do not rely solely on forwarded messages.',
  },
  {
    id: 'src-ka-water',
    utility: 'water',
    jurisdictionId: 'IN-KA',
    jurisdiction: kaWater?.jurisdiction || 'Bengaluru, Karnataka',
    providerName: kaWater?.providerName || WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.boardName,
    channelType: 'Official helpline & water board portal',
    helpline: kaWater?.emergencyHelpline || '1916',
    complaintPortalUrl: kaWater?.routinePortalUrl || WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.sourceUrl,
    sourceUrl: kaWater?.sourceUrl || WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.sourceUrl,
    lastVerifiedDate: '2026-11-15',
    lastVerifiedAt: kaWater?.lastVerifiedAt || '2026-11-15T10:00:00Z',
    owner: 'Bangalore Water Supply and Sewerage Board (BWSSB)',
    feedStatus: 'available',
    notes: 'Reused from repository waterMeterDisputeService. Check official alerts before assuming restoration timing.',
  },
  {
    id: 'src-mh-water',
    utility: 'water',
    jurisdictionId: 'IN-MH',
    jurisdiction: WATER_BOARD_AUTHORITIES.PMC_PUNE.jurisdiction,
    providerName: WATER_BOARD_AUTHORITIES.PMC_PUNE.boardName,
    channelType: 'Municipal water works grievance desk',
    helpline: 'Not indexed — verify on official portal',
    complaintPortalUrl: WATER_BOARD_AUTHORITIES.PMC_PUNE.sourceUrl,
    sourceUrl: WATER_BOARD_AUTHORITIES.PMC_PUNE.sourceUrl,
    lastVerifiedDate: WATER_BOARD_AUTHORITIES.PMC_PUNE.lastVerifiedDate || '2026-11-10',
    lastVerifiedAt: '2026-11-10T09:00:00Z',
    owner: 'Pune Municipal Corporation (PMC) Water Supply Department',
    feedStatus: 'unavailable',
    notes: 'Portal reference is verified, but the structured outage feed is unavailable in this hub; verify directly at source.',
  },
  {
    id: 'src-up-power',
    utility: 'electricity',
    jurisdictionId: 'IN-UP',
    jurisdiction: upElectric?.jurisdiction || 'Uttar Pradesh',
    providerName: upElectric?.providerName || UPPCL_DISCOMS.MVVNL.name,
    channelType: 'Official discom helpline & portal',
    helpline: upElectric?.emergencyHelpline || UPPCL_DISCOMS.MVVNL.helpline,
    complaintPortalUrl: upElectric?.routinePortalUrl || 'https://uppcl.org',
    sourceUrl: upElectric?.sourceUrl || 'https://uppcl.org',
    lastVerifiedDate: '2025-02-01',
    lastVerifiedAt: upElectric?.lastVerifiedAt || '2025-02-01T09:00:00Z',
    owner: 'Uttar Pradesh Power Corporation Limited (UPPCL)',
    feedStatus: 'stale',
    notes: 'Intentionally stale reference timestamp (>90 days) so the UI demonstrates stale-source warnings honestly.',
  },
  {
    id: 'src-national-disaster',
    utility: 'both',
    jurisdictionId: 'ALL',
    jurisdiction: 'India (National)',
    providerName: 'National Disaster Management Authority (NDMA)',
    channelType: 'National emergency guidance',
    helpline: '112 (Emergency) / 1077 (District Control Room)',
    complaintPortalUrl: 'https://pgportal.gov.in',
    sourceUrl: 'https://ndma.gov.in',
    lastVerifiedDate: '2026-11-01',
    lastVerifiedAt: '2026-11-01T08:00:00Z',
    owner: 'NDMA / Central Public Grievance Portal (CPGRAMS)',
    feedStatus: 'available',
    notes: 'Use 112 for immediate life-safety hazards. Use CPGRAMS only for formal unresolved public grievances after utility desk escalation.',
  },
];

export const DATA_FEEDS = [
  {
    feedId: 'feed-dl-elec',
    label: 'Delhi Electricity Outage Bulletins',
    utility: 'electricity',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    status: 'available',
    sourceId: 'src-dl-power',
    sourceUrl: 'https://power.delhi.gov.in',
    lastFetchedAt: '2026-12-30T09:30:00Z',
    lastVerifiedDate: '2026-11-20',
    message: 'Illustrative sample snapshot loaded. No live polling is performed.',
  },
  {
    feedId: 'feed-dl-water',
    label: 'Delhi Water Shutdown & Tanker Notices',
    utility: 'water',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    status: 'available',
    sourceId: 'src-dl-water',
    sourceUrl: 'https://delhijalboard.delhi.gov.in',
    lastFetchedAt: '2026-12-30T09:15:00Z',
    lastVerifiedDate: '2026-11-18',
    message: 'Illustrative sample snapshot loaded. Verify tanker availability on DJB official channels.',
  },
  {
    feedId: 'feed-ka-water',
    label: 'Bengaluru Water Supply Disruption Notices',
    utility: 'water',
    jurisdictionId: 'IN-KA',
    jurisdiction: 'Bengaluru, Karnataka',
    status: 'stale',
    sourceId: 'src-ka-water',
    sourceUrl: 'https://bwssb.karnataka.gov.in',
    lastFetchedAt: '2026-12-29T18:00:00Z',
    lastVerifiedDate: '2026-11-15',
    message: 'Snapshot is older than 6 hours. Treat timings as unconfirmed until checked with BWSSB.',
  },
  {
    feedId: 'feed-mh-water',
    label: 'Pune Municipal Water Disruption Feed',
    utility: 'water',
    jurisdictionId: 'IN-MH',
    jurisdiction: 'Pune, Maharashtra',
    status: 'unavailable',
    sourceId: 'src-mh-water',
    sourceUrl: 'https://www.pmc.gov.in/en/water-supply',
    lastFetchedAt: null,
    lastVerifiedDate: '2026-11-10',
    message: 'Structured feed is currently unavailable. Check the linked PMC official page directly.',
  },
  {
    feedId: 'feed-up-elec',
    label: 'UPPCL Feeder Restoration Bulletin Feed',
    utility: 'electricity',
    jurisdictionId: 'IN-UP',
    jurisdiction: 'Uttar Pradesh',
    status: 'missing_feed',
    sourceId: 'src-up-power',
    sourceUrl: 'https://uppcl.org',
    lastFetchedAt: null,
    lastVerifiedDate: '2025-02-01',
    message: 'No structured notice feed connected and source verification date is stale (>90 days).',
  },
];

/**
 * Sample outage records clearly marked as illustrative (`isIllustrative: true`).
 * Includes:
 * - Confirmed notices, emergency supply announcement, restoration update
 * - Unverified observations kept separate from confirmed estimates
 * - Duplicate incident pair (same reference/locality/window)
 * - Conflicting ETA pair (same utility + locality, different confirmed ETAs)
 */
export const SAMPLE_NOTICES = [
  {
    id: 'ntc-dl-elec-01',
    referenceCode: 'DL-PWR-2026-410',
    utility: 'electricity',
    noticeType: 'outage_notice',
    verificationStatus: 'confirmed',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    locality: 'Central Delhi · Karol Bagh Corridor',
    title: 'Feeder inspection shutdown (sample bulletin)',
    summary:
      'Scheduled emergency isolation on a sample distribution feeder following storm damage. Affected blocks are advised to treat timings as estimates.',
    issuedAt: '2026-12-30T07:00:00Z',
    updatedAt: '2026-12-30T08:45:00Z',
    etaAt: '2026-12-30T14:00:00Z',
    etaLabel: 'Estimated restoration: 14:00 IST (sample)',
    sourceId: 'src-dl-power',
    sourceUrl: 'https://power.delhi.gov.in',
    lastVerifiedDate: '2026-11-20',
    isIllustrative: true,
    tags: ['feeder', 'scheduled-emergency'],
  },
  {
    id: 'ntc-dl-elec-01-dup',
    referenceCode: 'DL-PWR-2026-410',
    utility: 'electricity',
    noticeType: 'outage_notice',
    verificationStatus: 'confirmed',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    locality: 'Central Delhi · Karol Bagh Corridor',
    title: 'Reposted feeder isolation advisory (duplicate sample)',
    summary:
      'Mirrored copy of bulletin DL-PWR-2026-410 received through a second bulletin index. Grouped so residents do not count it as a separate outage.',
    issuedAt: '2026-12-30T07:12:00Z',
    updatedAt: '2026-12-30T08:45:00Z',
    etaAt: '2026-12-30T14:00:00Z',
    etaLabel: 'Estimated restoration: 14:00 IST (sample)',
    sourceId: 'src-dl-power',
    sourceUrl: 'https://www.bsesdelhi.com',
    lastVerifiedDate: '2026-11-20',
    isIllustrative: true,
    tags: ['duplicate-mirror'],
  },
  {
    id: 'ntc-dl-elec-02',
    referenceCode: 'DL-PWR-2026-411',
    utility: 'electricity',
    noticeType: 'restoration_update',
    verificationStatus: 'confirmed',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    locality: 'Central Delhi · Karol Bagh Corridor',
    title: 'Updated restoration estimate from alternate bulletin (conflicting sample)',
    summary:
      'A later field note lists an extended restoration estimate pending line-clearance checks. Shown side-by-side with the earlier estimate because sources conflict.',
    issuedAt: '2026-12-30T09:10:00Z',
    updatedAt: '2026-12-30T09:20:00Z',
    etaAt: '2026-12-30T17:30:00Z',
    etaLabel: 'Estimated restoration: 17:30 IST (sample)',
    sourceId: 'src-dl-power',
    sourceUrl: 'https://power.delhi.gov.in',
    lastVerifiedDate: '2026-11-20',
    isIllustrative: true,
    tags: ['restoration-update', 'eta-conflict-demo'],
  },
  {
    id: 'ntc-dl-water-01',
    referenceCode: 'DL-WTR-2026-205',
    utility: 'water',
    noticeType: 'emergency_supply',
    verificationStatus: 'confirmed',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    locality: 'South Delhi · Lajpat Nagar Ward',
    title: 'Emergency water tanker staging notice (sample)',
    summary:
      'Example announcement showing how verified emergency supply points and hours are published when piped pressure is reduced. Actual tanker dispatch must be confirmed via DJB 1916.',
    issuedAt: '2026-12-30T06:30:00Z',
    updatedAt: '2026-12-30T08:15:00Z',
    etaAt: '2026-12-30T16:00:00Z',
    etaLabel: 'Piped pressure check estimated: 16:00 IST (sample)',
    sourceId: 'src-dl-water',
    sourceUrl: 'https://delhijalboard.delhi.gov.in',
    lastVerifiedDate: '2026-11-18',
    isIllustrative: true,
    tags: ['emergency-supply', 'tanker'],
  },
  {
    id: 'ntc-dl-water-02',
    referenceCode: 'DL-WTR-2026-208',
    utility: 'water',
    noticeType: 'restoration_update',
    verificationStatus: 'confirmed',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    locality: 'North Delhi · Rohini Sector 7',
    title: 'Pumping station restart update (sample)',
    summary:
      'Example restoration bulletin noting staged pressure recovery after valve repair. First-floor and tail-end blocks may experience delayed flow.',
    issuedAt: '2026-12-30T07:40:00Z',
    updatedAt: '2026-12-30T09:05:00Z',
    etaAt: '2026-12-30T12:30:00Z',
    etaLabel: 'Staged pressure recovery estimated: 12:30 IST (sample)',
    sourceId: 'src-dl-water',
    sourceUrl: 'https://delhijalboard.delhi.gov.in',
    lastVerifiedDate: '2026-11-18',
    isIllustrative: true,
    tags: ['restoration-update'],
  },
  {
    id: 'ntc-ka-water-01',
    referenceCode: 'KA-WTR-2026-089',
    utility: 'water',
    noticeType: 'outage_notice',
    verificationStatus: 'confirmed',
    jurisdictionId: 'IN-KA',
    jurisdiction: 'Bengaluru, Karnataka',
    locality: 'East Zone · Indiranagar Ward',
    title: 'Delayed supply update (stale sample snapshot)',
    summary:
      'Illustrative water supply interruption notice retained past the 6-hour freshness window so the stale-data warning is clearly demonstrated.',
    issuedAt: '2026-12-29T16:00:00Z',
    updatedAt: '2026-12-29T18:00:00Z',
    etaAt: null,
    etaLabel: 'No confirmed ETA published in snapshot',
    sourceId: 'src-ka-water',
    sourceUrl: 'https://bwssb.karnataka.gov.in',
    lastVerifiedDate: '2026-11-15',
    isIllustrative: true,
    tags: ['stale-demo'],
  },
  {
    id: 'obs-dl-elec-01',
    referenceCode: null,
    utility: 'electricity',
    noticeType: 'observation',
    verificationStatus: 'unverified',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    locality: 'Central Delhi · Karol Bagh Corridor',
    title: 'Unverified resident note: supply fluctuations across two lanes',
    summary:
      'Crowd observation describing intermittent flicker near a commercial junction. Not confirmed by the discom; do not treat as an official restoration timeline.',
    issuedAt: '2026-12-30T09:18:00Z',
    updatedAt: '2026-12-30T09:18:00Z',
    etaAt: '2026-12-30T20:00:00Z',
    etaLabel: 'Unverified rumour ETA: 20:00 IST (unconfirmed)',
    sourceId: 'src-dl-power',
    sourceUrl: 'https://power.delhi.gov.in',
    lastVerifiedDate: '2026-11-20',
    isIllustrative: true,
    tags: ['community-observation'],
  },
  {
    id: 'obs-dl-water-01',
    referenceCode: null,
    utility: 'water',
    noticeType: 'observation',
    verificationStatus: 'unverified',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    locality: 'South Delhi · Lajpat Nagar Ward',
    title: 'Unverified resident note: low pressure reported after morning cycle',
    summary:
      'Unconfirmed local observation of low pressure after 08:30 IST. Residents should verify tanker dispatch and pipeline repairs directly with DJB.',
    issuedAt: '2026-12-30T08:50:00Z',
    updatedAt: '2026-12-30T08:50:00Z',
    etaAt: null,
    etaLabel: 'No official estimate attached',
    sourceId: 'src-dl-water',
    sourceUrl: 'https://delhijalboard.delhi.gov.in',
    lastVerifiedDate: '2026-11-18',
    isIllustrative: true,
    tags: ['community-observation'],
  },
  {
    id: 'obs-dl-water-02',
    referenceCode: null,
    utility: 'water',
    noticeType: 'observation',
    verificationStatus: 'unverified',
    jurisdictionId: 'IN-DL',
    jurisdiction: 'Delhi (NCT)',
    locality: 'South Delhi · Lajpat Nagar Ward',
    title: 'Repeated unverified observation: low pressure on adjoining block',
    summary:
      'Second unverified report within 30 minutes for the same utility and ward. Grouped as a probable duplicate observation rather than a second incident.',
    issuedAt: '2026-12-30T09:10:00Z',
    updatedAt: '2026-12-30T09:10:00Z',
    etaAt: null,
    etaLabel: 'No official estimate attached',
    sourceId: 'src-dl-water',
    sourceUrl: 'https://delhijalboard.delhi.gov.in',
    lastVerifiedDate: '2026-11-18',
    isIllustrative: true,
    tags: ['community-observation', 'duplicate-demo'],
  },
];

export const GLOSSARY_ITEMS = [
  {
    term: 'Confirmed estimate',
    definition:
      'A restoration or supply bulletin linked to an official utility notice or verified source. Estimates can still change due to safety or fault-clearing delays.',
  },
  {
    term: 'Unverified observation',
    definition:
      'A resident or informal note not yet confirmed by the responsible utility or municipal authority. Kept separate so rumours are never mixed with official notices.',
  },
  {
    term: 'Conflicting ETA',
    definition:
      'Two or more active notices for the same utility and locality quoting different restoration times. Both timestamps are shown honestly without averaging them.',
  },
  {
    term: 'Duplicate incident',
    definition:
      'A reposted bulletin sharing a reference code, or overlapping reports for the same utility, locality, and short time window. Grouped for clarity without silently discarding entries.',
  },
  {
    term: 'Unavailable or missing feed',
    definition:
      'A jurisdiction where no live or structured notice feed is connected or reachable. Residents are directed to the official source URL and national emergency helpline 112.',
  },
  {
    term: 'Data minimisation',
    definition:
      'This hub refuses health conditions, household vulnerability details, exact door/flat addresses, Aadhaar, PAN, phone, email, UPI, and utility account numbers.',
  },
];
