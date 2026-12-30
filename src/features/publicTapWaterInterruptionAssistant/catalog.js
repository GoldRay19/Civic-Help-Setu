/**
 * @file catalog.js
 * @description Verified authoritative Indian government water supply portals
 * (HTTPS .gov.in / .nic.in only, checked on 2026-12-30), multi-jurisdiction
 * service-area profiles, interruption & evidence prompt catalogs, escalation
 * ladders, and clearly labelled synthetic edge-case source records demonstrating
 * stale, unavailable, missing-date, and unverified-jurisdiction handling (#7864).
 *
 * Notice: No fee amounts, SLA promises, turnaround guarantees, or unverified
 * deep portal paths are invented here.
 */

import { DEFAULT_REFERENCE_DATE } from './schema.js';

export const GUIDE_META = Object.freeze({
  issueNumber: 7864,
  routePath: '/learn/public-tap-water-interruption-complaint-assistant',
  title: 'Public Tap Water Interruption Notice and Complaint Assistant',
  eyebrow: 'Piped Water Supply Guide • Issue #7864',
  badgeText: 'Independent Civic Guide',
  referenceDate: DEFAULT_REFERENCE_DATE,
  lastVerifiedSummary: '2026-12-30',
  disclaimerHeadline:
    'Independent civic preparation tool — NOT a government portal, complaint gateway, or live supply status feed.',
  disclaimerPoints: Object.freeze([
    'This tool does NOT file complaints, dispatch water tankers, confirm live outage status, or guarantee restoration timelines.',
    'Do NOT enter Aadhaar, PAN, OTPs, passwords, bank/UPI details, consumer/meter IDs, phone numbers, or flat/house numbers.',
    'Photo/file uploads are intentionally disabled so EXIF GPS data or personal documents stay off this tool; attach evidence directly on the official portal if required.',
    'Missing notice information never means piped supply is normal or safe to drink.',
    'All official links below are HTTPS .gov.in / .nic.in portals checked against the recorded last-verified date.',
  ]),
  safetyAlertTitle: 'Possible health or contamination emergency?',
  safetyAlertBody:
    'If water looks muddy, smells like sewage or fuel/chemicals, or anyone has acute illness, stop drinking or cooking with that tap water immediately. Contact 112 (or local public health services) and notify your local water authority directly.',
});

export const AREA_TYPE_OPTIONS = Object.freeze([
  {
    id: 'urban_metro',
    label: 'Metro city water board area',
    description: 'Dedicated city water & sewerage board (e.g., DJB, BWSSB, CMWSSB, HMWSSB).',
  },
  {
    id: 'municipal_ulb',
    label: 'Municipal corporation / municipality (ULB)',
    description: 'City or town water works wing under a local municipal body.',
  },
  {
    id: 'rural_gp',
    label: 'Rural village / Gram Panchayat (JJM / PHED)',
    description: 'Piped rural household tap scheme overseen by Gram Panchayat / VWSC or State PHED.',
  },
  {
    id: 'cantonment_parastatal',
    label: 'Cantonment Board / township / parastatal zone',
    description: 'Special area utility whose water pipes are separate from the surrounding city corporation.',
  },
  {
    id: 'unsure',
    label: 'Not sure who supplies my lane',
    description: 'Use boundary checks before submitting so your complaint does not go to the wrong body.',
  },
]);

export const STATE_OPTIONS = Object.freeze([
  { code: 'DL', name: 'Delhi (NCT)' },
  { code: 'KA', name: 'Karnataka' },
  { code: 'TN', name: 'Tamil Nadu' },
  { code: 'TS', name: 'Telangana' },
  { code: 'MH', name: 'Maharashtra' },
  { code: 'UP', name: 'Uttar Pradesh' },
  { code: 'GJ', name: 'Gujarat' },
  { code: 'OTHER', name: 'Other State / Union Territory' },
]);

export const INTERRUPTION_TYPE_OPTIONS = Object.freeze([
  {
    id: 'intermittent_supply',
    label: 'Intermittent / skipped supply slots',
    help: 'Water arrives irregularly or misses scheduled days/hours.',
  },
  {
    id: 'complete_outage',
    label: 'Complete outage (no piped water)',
    help: 'No piped water received during the expected supply window.',
  },
  {
    id: 'low_pressure',
    label: 'Very low pressure / tail-end shortage',
    help: 'Water trickles or does not reach shared/ground outlets during supply hours.',
  },
  {
    id: 'quality_or_odour',
    label: 'Discolouration, odour, or suspected contamination',
    help: 'Tap water looks turbid/muddy or smells unusual alongside disruption.',
    isUrgentSafety: true,
  },
  {
    id: 'post_repair_not_restored',
    label: 'Not restored after repair / shutdown window',
    help: 'A planned shutdown or repair window passed without supply resuming.',
  },
]);

export const HOUSEHOLD_IMPACT_OPTIONS = Object.freeze([
  { id: 'single_household', label: 'Single tap / household' },
  { id: 'building_or_lane', label: 'One building or lane (several homes)' },
  { id: 'multiple_lanes_or_ward', label: 'Multiple lanes or wider ward/zone' },
  { id: 'unknown', label: 'Not yet checked with neighbours' },
]);

export const NOTICE_CHECK_OPTIONS = Object.freeze([
  { id: 'notice_found', label: 'Yes — official notice found for this area' },
  { id: 'no_notice_found', label: 'Checked — no notice found for this area' },
  { id: 'notice_expired_or_conflicting', label: 'Notice looks expired or conflicts with actual supply' },
  { id: 'not_checked_yet', label: 'Have not checked official notice yet' },
]);

export const EVIDENCE_PROMPTS = Object.freeze([
  {
    id: 'supply_window_logged',
    label: 'Expected supply day/hours vs actual water received noted',
    detail: 'Write down exact dates and start/end times across at least one missed or cut slot (more slots help show intermittent patterns).',
    required: true,
  },
  {
    id: 'public_landmark_only',
    label: 'Ward/zone and public landmark noted (no flat or house number in draft)',
    detail: 'Keep exact door/flat number and consumer ID only for the official government portal form, not this preparation draft.',
    required: true,
  },
  {
    id: 'neighbour_check',
    label: 'Checked whether nearby homes/standposts are also affected',
    detail: 'Helps the local depot separate an internal house-valve/pump issue from a street main or ward supply outage.',
    required: false,
  },
  {
    id: 'official_notice_reviewed',
    label: 'Checked official notice board, SMS/portal bulletin, or circular date',
    detail: 'Record the notice reference or date if published. Absence of a notice does not prove supply is normal.',
    required: true,
  },
  {
    id: 'local_photo_ready',
    label: 'Kept any meter/dry-tap/turbidity photo on your own device only',
    detail: 'If your local authority asks for proof, attach it directly on the official portal and review image metadata first.',
    required: false,
  },
  {
    id: 'quality_safety_checked',
    label: 'Noted appearance/odour (and stopped drinking if visibly contaminated)',
    detail: 'For turbid, discoloured, or foul-smelling water, flag it separately as a possible quality issue — do not wait for a routine outage ticket.',
    required: false,
  },
  {
    id: 'previous_ref_saved',
    label: 'Saved any prior complaint acknowledgement number (masked in draft)',
    detail: 'Essential before escalating to a zonal engineer, state grievance portal, RTI, or CPGRAMS.',
    required: false,
  },
]);

export const PLAIN_LANGUAGE_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Confirm which local body owns your water line',
    detail: 'Match your State/UT, area type (metro board, municipal ULB, rural Gram Panchayat/PHED, or cantonment/parastatal), and last water bill or Panchayat notice. Do not assume the nearest city corporation runs your pipes.',
  },
  {
    step: 2,
    title: 'Check official interruption notices first',
    detail: 'Look for a dated maintenance or emergency notice covering your exact ward or village. Remember that missing notices do not guarantee supply is normal.',
  },
  {
    step: 3,
    title: 'Log dates, times, and pattern clearly',
    detail: 'Record whether supply stopped completely, arrived intermittently, dropped to low pressure, or had turbidity/odour. Use public ward/corridor labels instead of sensitive IDs.',
  },
  {
    step: 4,
    title: 'Review evidence prompts before lodging on the official portal',
    detail: 'Check neighbour impact and notice dates, keep photos on your own device, and copy the redacted summary into the official portal or helpline call script.',
  },
  {
    step: 5,
    title: 'Save your docket ID and escalate in order',
    detail: 'Wait for official confirmation of your complaint number, then follow the authority-specific escalation ladder (local engineer → zonal/district office → state grievance portal → RTI / CPGRAMS where applicable).',
  },
]);

/**
 * Authoritative government source records (HTTPS .gov.in / .nic.in only).
 * Root portals were checked on 2026-12-30. Synthetic edge-case records are
 * explicitly flagged so the UI can demonstrate unavailable, outdated, and
 * missing-date safeguards without fabricating government details.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Central Public Grievance Redress and Monitoring System',
    publisher: 'DARPG, Government of India',
    url: 'https://pgportal.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'National',
    statusNote: 'Use for central ministries (e.g., DDWS / MoHUA) or after noting local/state complaint details; local water boards usually respond first via their own portal.',
  },
  {
    id: 'src-ddws',
    title: 'Department of Drinking Water and Sanitation (DDWS)',
    publisher: 'Ministry of Jal Shakti, Government of India',
    url: 'https://jalshakti-ddws.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'National (Rural Policy)',
    statusNote: 'Policy and national oversight for rural drinking water supply and sanitation programmes.',
  },
  {
    id: 'src-jjm',
    title: 'Jal Jeevan Mission (Har Ghar Jal)',
    publisher: 'Ministry of Jal Shakti, Government of India',
    url: 'https://jaljeevanmission.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'National (Rural Piped Supply)',
    statusNote: 'Rural household tap connection dashboards and programme information; local repair complaints go to the Gram Panchayat/VWSC or state PHED.',
  },
  {
    id: 'src-mohua',
    title: 'Ministry of Housing and Urban Affairs (MoHUA)',
    publisher: 'Government of India',
    url: 'https://mohua.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'National (Urban Policy)',
    statusNote: 'National urban water policy context. Day-to-day urban supply complaints belong with your municipal corporation or water board.',
  },
  {
    id: 'src-igod',
    title: 'Integrated Government Online Directory (IGOD)',
    publisher: 'Government of India',
    url: 'https://igod.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'National Directory',
    statusNote: 'Use to locate official state departments, district portals, and urban/rural local bodies when your authority is not listed here.',
  },
  {
    id: 'src-services-india',
    title: 'National Government Services Portal',
    publisher: 'Government of India',
    url: 'https://services.india.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'National Services Finder',
    statusNote: 'Search official state and municipal water supply complaint services across India.',
  },
  {
    id: 'src-rti',
    title: 'RTI Online Portal (Central Public Authorities)',
    publisher: 'DoPT, Government of India',
    url: 'https://rtionline.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Central Authorities Only',
    statusNote: 'Applies to Central public authorities. Most state/municipal water boards use their own state RTI portals or offline PIO addresses.',
  },
  {
    id: 'src-djb',
    title: 'Delhi Jal Board (DJB) Official Portal',
    publisher: 'Government of NCT of Delhi',
    url: 'https://delhijalboard.delhi.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Delhi (NCT)',
  },
  {
    id: 'src-pgms-delhi',
    title: 'PGMS Delhi (Public Grievance Monitoring System)',
    publisher: 'Government of NCT of Delhi',
    url: 'https://pgms.delhi.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Delhi (NCT)',
  },
  {
    id: 'src-bwssb-cms',
    title: 'BWSSB Complaints Management System (CMS)',
    publisher: 'Bangalore Water Supply and Sewerage Board',
    url: 'https://cms.bwssb.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Bengaluru, Karnataka',
  },
  {
    id: 'src-ipgrs-ka',
    title: 'Karnataka Integrated Public Grievance Redressal System (IPGRS)',
    publisher: 'Government of Karnataka',
    url: 'https://ipgrs.karnataka.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Karnataka',
  },
  {
    id: 'src-cmwssb',
    title: 'Chennai Metropolitan Water Supply and Sewerage Board (CMWSSB)',
    publisher: 'Government of Tamil Nadu',
    url: 'https://www.chennaimetrowater.tn.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Chennai, Tamil Nadu',
  },
  {
    id: 'src-cmwssb-cms',
    title: 'CMWSSB Grievance Redressal / CMS Portal',
    publisher: 'Government of Tamil Nadu',
    url: 'https://cms-cmwssb.tn.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Chennai, Tamil Nadu',
  },
  {
    id: 'src-hmwssb',
    title: 'Hyderabad Metropolitan Water Supply and Sewerage Board (HMWSSB)',
    publisher: 'Government of Telangana',
    url: 'https://www.hyderabadwater.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Hyderabad, Telangana',
  },
  {
    id: 'src-prajavani-ts',
    title: 'Telangana Prajavani Grievance Portal',
    publisher: 'Government of Telangana',
    url: 'https://prajavani.cgg.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Telangana',
    statusNote: 'State-level grievance intake; confirm current online vs in-person submission windows on the portal.',
  },
  {
    id: 'src-mcgm',
    title: 'MyBMC — Brihanmumbai Municipal Corporation (MCGM)',
    publisher: 'Municipal Corporation of Greater Mumbai',
    url: 'https://portal.mcgm.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Mumbai, Maharashtra',
  },
  {
    id: 'src-pmc',
    title: 'Pune Municipal Corporation (PMC)',
    publisher: 'Pune Municipal Corporation',
    url: 'https://pmc.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Pune, Maharashtra',
  },
  {
    id: 'src-aaple-sarkar',
    title: 'Aaple Sarkar — Maharashtra Grievance Redressal Portal',
    publisher: 'Government of Maharashtra',
    url: 'https://aaplesarkar.mahaonline.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Maharashtra',
  },
  {
    id: 'src-lmc',
    title: 'Lucknow Municipal Corporation (Nagar Nigam Lucknow)',
    publisher: 'NIC Uttar Pradesh',
    url: 'https://lmc.up.nic.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Lucknow, Uttar Pradesh',
  },
  {
    id: 'src-jansunwai-up',
    title: 'Jansunwai-Samadhan — UP Integrated Grievance Redressal System',
    publisher: 'Government of Uttar Pradesh',
    url: 'https://jansunwai.up.nic.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Uttar Pradesh',
  },
  {
    id: 'src-jjm-up',
    title: 'Uttar Pradesh Jal Jeevan Mission Portal',
    publisher: 'Government of Uttar Pradesh',
    url: 'https://jjm.up.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Rural Uttar Pradesh',
  },
  {
    id: 'src-amc',
    title: 'Ahmedabad Municipal Corporation (AMC)',
    publisher: 'Ahmedabad Municipal Corporation',
    url: 'https://ahmedabadcity.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Ahmedabad, Gujarat',
  },
  // Clearly labelled synthetic edge-case records for validating failure / stale / missing-date states
  {
    id: 'src-edge-stale',
    title: 'Illustrative Outdated Ward Circular Record (Synthetic Example)',
    publisher: 'Synthetic QA fixture — NOT a live government circular',
    url: 'https://services.india.gov.in',
    lastVerifiedDate: '2026-06-15',
    availability: 'available',
    jurisdictionScope: 'Synthetic QA Edge Case',
    isSyntheticExample: true,
    statusNote: 'Demonstrates outdated-source handling when lastVerifiedDate is more than 90 days old. Do not rely on stale ward timings.',
  },
  {
    id: 'src-edge-unavailable',
    title: 'Illustrative Unavailable Local Water Board Feed (Synthetic Example)',
    publisher: 'Synthetic QA fixture — NOT a live government feed',
    url: 'https://services.india.gov.in',
    lastVerifiedDate: '2026-12-10',
    availability: 'unavailable',
    jurisdictionScope: 'Synthetic QA Edge Case',
    isSyntheticExample: true,
    statusNote: 'Simulated upstream portal outage: clickable link is suppressed rather than inventing a replacement helpline or SLA.',
  },
  {
    id: 'src-edge-missing-date',
    title: 'Illustrative Undated Department Notice (Synthetic Example)',
    publisher: 'Synthetic QA fixture — NOT a live government notice',
    url: 'https://igod.gov.in',
    lastVerifiedDate: null,
    availability: 'available',
    jurisdictionScope: 'Synthetic QA Edge Case',
    isSyntheticExample: true,
    statusNote: 'Demonstrates missing verification date handling without fabricating a verification timestamp.',
  },
  {
    id: 'src-edge-local-unverified',
    title: 'Local Cantonment / Special-Area Water Wing (Verify Directly)',
    publisher: 'Jurisdiction-specific — confirm local board via IGOD',
    url: 'https://igod.gov.in',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    jurisdictionScope: 'Cantonment / Parastatal',
    jurisdictionSpecific: true,
    jurisdictionVerified: false,
    statusNote: 'Separate water utilities operate inside cantonments and industrial townships; exact contacts and portals vary locally and are not pre-filled here.',
  },
]);

export const SOURCE_BY_ID = Object.freeze(
  Object.fromEntries(OFFICIAL_SOURCES.map((source) => [source.id, source]))
);

/**
 * Local body / water authority profiles.
 * matchKeywords help detect when a resident types a different city/area into
 * the ward/corridor label than the selected authority.
 */
export const AUTHORITY_PROFILES = Object.freeze([
  {
    id: 'djb-delhi',
    name: 'Delhi Jal Board (DJB)',
    stateCode: 'DL',
    stateName: 'Delhi (NCT)',
    cityLabel: 'Delhi (DJB service zones)',
    areaTypes: ['urban_metro'],
    jurisdictionLabel: 'Urban Metro Water Board • NCT of Delhi (excludes NDMC / Delhi Cantt areas where separate agencies supply water)',
    boundaryWarning:
      'If your lane is inside NDMC, Delhi Cantonment, or a private/DDA enclave not billed by DJB, confirm your supplier before lodging a DJB complaint.',
    helpline: '1916',
    helplineNote: 'Published DJB water helpline (verify current hours on the official portal).',
    sourceIds: ['src-djb', 'src-pgms-delhi', 'src-mohua'],
    matchKeywords: ['delhi', 'djb', 'karol bagh', 'rohini', 'dwarka', 'lajpat nagar', 'saket', 'pahar ganj'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'DJB Helpline / Area Maintenance Depot (Junior Engineer)',
        action: 'Log the interruption with zone/ward, affected supply slot, and landmark; save the official docket ID.',
        sourceId: 'src-djb',
      },
      {
        level: 'Level 2',
        role: 'Executive Engineer / Zonal Office',
        action: 'If supply stays interrupted or intermittent beyond the communicated maintenance window, cite your prior docket ID when following up.',
        sourceId: 'src-djb',
      },
      {
        level: 'Level 3',
        role: 'PGMS Delhi (CM Jan Sunwai) / State Grievance',
        action: 'Escalate unresolved complaints with dates logged, notice status, and masked prior docket reference.',
        sourceId: 'src-pgms-delhi',
      },
    ],
  },
  {
    id: 'bwssb-bengaluru',
    name: 'Bangalore Water Supply and Sewerage Board (BWSSB)',
    stateCode: 'KA',
    stateName: 'Karnataka',
    cityLabel: 'Bengaluru (BWSSB service area)',
    areaTypes: ['urban_metro'],
    jurisdictionLabel: 'Urban Metro Water Board • Bengaluru (BWSSB-connected areas)',
    boundaryWarning:
      'Confirm whether your street is served by BWSSB Cauvery supply or a local Gram Panchayat / layout borewell outside BWSSB limits.',
    helpline: '1916',
    helplineNote: 'Published BWSSB helpline (verify current status on CMS portal).',
    sourceIds: ['src-bwssb-cms', 'src-ipgrs-ka', 'src-mohua'],
    matchKeywords: ['bengaluru', 'bangalore', 'bwssb', 'indiranagar', 'jayanagar', 'whitefield', 'koramangala'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'BWSSB CMS Portal / Helpline 1916 (Service Station)',
        action: 'Report the skipped slot or outage under the appropriate ward/area service station and keep the complaint number.',
        sourceId: 'src-bwssb-cms',
      },
      {
        level: 'Level 2',
        role: 'Sub-Division Assistant Executive Engineer (AEE)',
        action: 'Follow up with your CMS docket ID and logged dates if supply remains intermittent.',
        sourceId: 'src-bwssb-cms',
      },
      {
        level: 'Level 3',
        role: 'Karnataka IPGRS State Grievance Portal',
        action: 'Submit an escalation citing prior complaint number and supply-log dates.',
        sourceId: 'src-ipgrs-ka',
      },
    ],
  },
  {
    id: 'cmwssb-chennai',
    name: 'Chennai Metropolitan Water Supply and Sewerage Board (CMWSSB)',
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    cityLabel: 'Chennai (CMWSSB / Metro Water)',
    areaTypes: ['urban_metro'],
    jurisdictionLabel: 'Urban Metro Water Board • Chennai Metropolitan Area',
    boundaryWarning:
      'Suburban municipalities or village panchayats outside CMWSSB limits are handled by their respective local bodies, not Metro Water.',
    helpline: '1916 / 044-45674567',
    helplineNote: 'Published CMWSSB helpline numbers (confirm updates on the CMS portal).',
    sourceIds: ['src-cmwssb', 'src-cmwssb-cms', 'src-mohua'],
    matchKeywords: ['chennai', 'cmwssb', 'adyar', 't nagar', 'velachery', 'mylapore', 'anna nagar'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'CMWSSB Depot / CMS Grievance Portal',
        action: 'Register the outage or low-pressure report for your Metro Water area/depot and retain the acknowledgement number.',
        sourceId: 'src-cmwssb-cms',
      },
      {
        level: 'Level 2',
        role: 'Area Engineer (CMWSSB)',
        action: 'Cite your CMS number and documented skipped supply days when requesting restoration confirmation.',
        sourceId: 'src-cmwssb',
      },
      {
        level: 'Level 3',
        role: 'Senior Board Grievance / State Public Grievance Cell',
        action: 'Keep dated records ready if moving beyond the depot/area office; confirm state escalation link via IGOD.',
        sourceId: 'src-igod',
      },
    ],
  },
  {
    id: 'hmwssb-hyderabad',
    name: 'Hyderabad Metropolitan Water Supply and Sewerage Board (HMWSSB)',
    stateCode: 'TS',
    stateName: 'Telangana',
    cityLabel: 'Hyderabad (HMWSSB service area)',
    areaTypes: ['urban_metro'],
    jurisdictionLabel: 'Urban Metro Water Board • Hyderabad Metropolitan Region',
    boundaryWarning:
      'Verify on your water bill whether your locality falls under HMWSSB or a separate municipal/cantonment water wing (e.g., Secunderabad Cantonment).',
    helpline: '155313',
    helplineNote: 'Published HMWSSB helpline (confirm current options on the official portal).',
    sourceIds: ['src-hmwssb', 'src-prajavani-ts', 'src-mohua'],
    matchKeywords: ['hyderabad', 'hmwssb', 'banjara hills', 'kukatpally', 'gachibowli', 'madhapur'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'HMWSSB Customer Care / Helpline 155313',
        action: 'Document missed supply timings or low pressure and save the official ticket ID.',
        sourceId: 'src-hmwssb',
      },
      {
        level: 'Level 2',
        role: 'HMWSSB Section Manager / DGM (Operation & Maintenance)',
        action: 'Escalate repeated or unaddressed outages using the saved ticket ID and dates log.',
        sourceId: 'src-hmwssb',
      },
      {
        level: 'Level 3',
        role: 'Telangana Prajavani Grievance Portal',
        action: 'Raise a state-level grievance attaching dates and prior ticket reference; confirm submission window directly.',
        sourceId: 'src-prajavani-ts',
      },
    ],
  },
  {
    id: 'bmc-mumbai',
    name: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    stateCode: 'MH',
    stateName: 'Maharashtra',
    cityLabel: 'Mumbai (MCGM wards)',
    areaTypes: ['municipal_ulb'],
    jurisdictionLabel: 'Urban Local Body • Hydraulic Engineer Dept, MCGM (Mumbai)',
    boundaryWarning:
      'Adjacent cities (Thane, Navi Mumbai, Kalyan-Dombivli, Mira-Bhayandar) are outside BMC limits and have separate municipal corporations.',
    helpline: '1916',
    helplineNote: 'Published MCGM civic helpline (verify ward-specific numbers on MyBMC).',
    sourceIds: ['src-mcgm', 'src-aaple-sarkar', 'src-mohua'],
    matchKeywords: ['mumbai', 'mcgm', 'bmc', 'andheri', 'bandra', 'dadar', 'borivali', 'chembur'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'MyBMC CCRS / Helpline 1916 (Ward Water Works)',
        action: 'Log the ward code, affected slot, and public landmark via MyBMC Central Complaint Registration System.',
        sourceId: 'src-mcgm',
      },
      {
        level: 'Level 2',
        role: 'Ward Assistant Engineer (Water Works) / Hydraulic Engineer Dept',
        action: 'Reference your CCRS complaint ID when escalating recurring low-pressure or post-repair failures.',
        sourceId: 'src-mcgm',
      },
      {
        level: 'Level 3',
        role: 'Aaple Sarkar Grievance Portal (Maharashtra)',
        action: 'Use the state grievance platform if the municipal complaint remains unresolved; verify department mapping directly.',
        sourceId: 'src-aaple-sarkar',
      },
    ],
  },
  {
    id: 'pmc-pune',
    name: 'Pune Municipal Corporation (PMC)',
    stateCode: 'MH',
    stateName: 'Maharashtra',
    cityLabel: 'Pune (PMC Water Supply Dept)',
    areaTypes: ['municipal_ulb'],
    jurisdictionLabel: 'Urban Local Body • Pune Municipal Corporation',
    boundaryWarning:
      'Pimpri-Chinchwad (PCMC), Pune Cantonment, and Khadki Cantonment are separate jurisdictions outside PMC water supply routing.',
    helpline: null,
    helplineNote: 'No single helpline number pre-filled here — check PMC official portal for your ward contact.',
    sourceIds: ['src-pmc', 'src-aaple-sarkar', 'src-mohua'],
    matchKeywords: ['pune', 'pmc', 'kothrud', 'shivajinagar', 'hadapsar', 'baner'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'PMC Water Supply Department / Ward Office',
        action: 'Check published alternate-day or shutdown schedules on pmc.gov.in and lodge the issue with your ward water office.',
        sourceId: 'src-pmc',
      },
      {
        level: 'Level 2',
        role: 'Executive Engineer (Water Supply)',
        action: 'Share your saved complaint reference and multi-day supply interruption log.',
        sourceId: 'src-pmc',
      },
      {
        level: 'Level 3',
        role: 'Aaple Sarkar Grievance Portal (Maharashtra)',
        action: 'Escalate unresolved civic complaints with dates and prior reference number.',
        sourceId: 'src-aaple-sarkar',
      },
    ],
  },
  {
    id: 'lmc-lucknow',
    name: 'Lucknow Municipal Corporation (Nagar Nigam Lucknow)',
    stateCode: 'UP',
    stateName: 'Uttar Pradesh',
    cityLabel: 'Lucknow (ULB / Jal Kal)',
    areaTypes: ['municipal_ulb'],
    jurisdictionLabel: 'Urban Local Body • Lucknow Municipal Corporation area',
    boundaryWarning:
      'Confirm whether your urban colony is served by Nagar Nigam / Jal Kal, Lucknow Cantonment Board, or rural Gram Panchayat (JJM UP).',
    helpline: null,
    helplineNote: 'Verify current Jal Kal / Nagar Nigam helpline directly on the LMC or Jansunwai portal.',
    sourceIds: ['src-lmc', 'src-jansunwai-up', 'src-mohua'],
    matchKeywords: ['lucknow', 'lmc', 'gomti nagar', 'hazratganj', 'indira nagar', 'alambagh'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'Local ULB / Jal Kal Water Works Desk',
        action: 'Report ward-level piped supply disruption using non-sensitive location notes and retain the receipt/token.',
        sourceId: 'src-lmc',
      },
      {
        level: 'Level 2',
        role: 'Zonal Executive Engineer / Municipal Commissioner Office',
        action: 'Submit follow-up with date/time evidence if supply remains irregular.',
        sourceId: 'src-lmc',
      },
      {
        level: 'Level 3',
        role: 'Jansunwai-Samadhan (UP IGRS)',
        action: 'Register a tracked state-level grievance referencing any prior local docket.',
        sourceId: 'src-jansunwai-up',
      },
    ],
  },
  {
    id: 'amc-ahmedabad',
    name: 'Ahmedabad Municipal Corporation (AMC)',
    stateCode: 'GJ',
    stateName: 'Gujarat',
    cityLabel: 'Ahmedabad (AMC WCMS / CCRS)',
    areaTypes: ['municipal_ulb'],
    jurisdictionLabel: 'Urban Local Body • Ahmedabad Municipal Corporation',
    boundaryWarning:
      'Areas outside AMC corporation boundaries fall under their respective municipality, development authority, or Gram Panchayat.',
    helpline: null,
    helplineNote: 'Confirm the active CCRS complaint phone/channel directly on ahmedabadcity.gov.in.',
    sourceIds: ['src-amc', 'src-services-india', 'src-mohua'],
    matchKeywords: ['ahmedabad', 'amc', 'navrangpura', 'maninagar', 'satellite', 'bopal'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'AMC Ward Office / Water Management Portal',
        action: 'Use AMC’s official portal for piped supply complaints and record the complaint ticket ID.',
        sourceId: 'src-amc',
      },
      {
        level: 'Level 2',
        role: 'Zonal Water Works / Assistant Municipal Commissioner',
        action: 'Escalate persistent skipped supply slots or post-repair failures with logged dates.',
        sourceId: 'src-amc',
      },
      {
        level: 'Level 3',
        role: 'State Grievance Channel (discover via Services India / IGOD)',
        action: 'Verify Gujarat’s active state grievance link on official .gov.in directories before escalating.',
        sourceId: 'src-services-india',
      },
    ],
  },
  {
    id: 'rural-gp-jjm',
    name: 'Gram Panchayat / VWSC & State PHED (Rural Piped Supply)',
    stateCode: 'ALL',
    stateName: 'Any State / UT (Rural)',
    cityLabel: 'Rural village / habitation (JJM / Har Ghar Jal)',
    areaTypes: ['rural_gp'],
    jurisdictionLabel: 'Rural Local Body • Gram Panchayat / VWSC with State PHED / Rural Water Mission',
    boundaryWarning:
      'Do not route rural village tap interruptions to an urban municipal corporation or metro water board unless the habitation was formally merged into city limits.',
    helpline: null,
    helplineNote: 'Helplines vary by state rural water mission; check Jal Jeevan Mission or your state portal (e.g., jjm.up.gov.in in UP).',
    sourceIds: ['src-jjm', 'src-ddws', 'src-jjm-up', 'src-cpgrams'],
    matchKeywords: ['village', 'gram panchayat', 'vwsc', 'habitation', 'block', 'tehsil', 'rural'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'Village Water & Sanitation Committee (VWSC) / Panchayat Secretary',
        action: 'Report the dry standpost, pump fault, or intermittent scheme slot and note the date logged in the Panchayat register.',
        sourceId: 'src-jjm',
      },
      {
        level: 'Level 2',
        role: 'Block / Sub-Divisional PHED or Rural Water Engineer',
        action: 'Share habitation name, scheme name, and missed supply dates if local repairs stall.',
        sourceId: 'src-ddws',
      },
      {
        level: 'Level 3',
        role: 'District Collector / State Rural Water Portal / CPGRAMS',
        action: 'Escalate unresolved rural piped-water gaps with prior acknowledgement details; CPGRAMS routes central DDWS policy-level grievances.',
        sourceId: 'src-cpgrams',
      },
    ],
  },
  {
    id: 'cantonment-parastatal-check',
    name: 'Cantonment Board / Township / Special-Area Utility (Confirm Locally)',
    stateCode: 'ALL',
    stateName: 'Any State / UT (Special Area)',
    cityLabel: 'Cantonment / industrial township / parastatal boundary',
    areaTypes: ['cantonment_parastatal'],
    jurisdictionLabel: 'Jurisdiction-Specific Utility • Verify Boundary Before Filing',
    boundaryWarning:
      'Cantonment boards, port/rail townships, and industrial estates often run separate piped-water networks from surrounding city corporations.',
    helpline: null,
    helplineNote: 'No universal helpline exists across cantonments or parastatal utilities; look up the exact body on IGOD.',
    sourceIds: ['src-edge-local-unverified', 'src-igod', 'src-cpgrams', 'src-rti'],
    matchKeywords: ['cantonment', 'cantt', 'ndmc', 'township', 'industrial estate', 'defence colony', 'railway colony'],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'Confirm Local Utility Owner via Water Bill / IGOD Directory',
        action: 'Check the issuer name on your water bill, lease notice, or IGOD directory so the complaint reaches the correct engineering wing.',
        sourceId: 'src-igod',
      },
      {
        level: 'Level 2',
        role: 'Board CEO / Utility Water Engineering Office',
        action: 'Send the dated supply interruption log with public landmark details and retain an acknowledgement.',
        sourceId: 'src-edge-local-unverified',
      },
      {
        level: 'Level 3',
        role: 'CPGRAMS / RTI Online (where Central authority applies)',
        action: 'For Central bodies (such as Cantonment Boards under Defence Estates), check applicability on CPGRAMS and RTI Online.',
        sourceId: 'src-cpgrams',
      },
    ],
  },
  {
    id: 'national-other-fallback',
    name: 'Other Local Body / Municipal Water Works (Find Official Portal)',
    stateCode: 'ALL',
    stateName: 'Other State / UT or Unlisted City',
    cityLabel: 'Unlisted municipality, town, or unsure boundary',
    areaTypes: ['urban_metro', 'municipal_ulb', 'rural_gp', 'cantonment_parastatal', 'unsure'],
    jurisdictionLabel: 'National Fallback • Confirm Exact Local Body Before Submitting',
    boundaryWarning:
      'This guide does not invent contacts for unlisted cities or towns. Verify your exact water supplier on IGOD or Services India before filing.',
    helpline: null,
    helplineNote: 'Do not guess a 1916 helpline — not every municipality uses 1916.',
    sourceIds: ['src-igod', 'src-services-india', 'src-cpgrams', 'src-mohua'],
    matchKeywords: [],
    escalationLadder: [
      {
        level: 'Level 1',
        role: 'Identify Your Local Body via Water Bill, Notice Board, or IGOD',
        action: 'Look up your district and local body on igod.gov.in or services.india.gov.in to obtain the genuine official URL and helpline.',
        sourceId: 'src-igod',
      },
      {
        level: 'Level 2',
        role: 'Local Water Works / Sub-Division Engineer Office',
        action: 'Lodge your documented supply log directly with the confirmed local body and keep the acknowledgement number.',
        sourceId: 'src-services-india',
      },
      {
        level: 'Level 3',
        role: 'State Grievance Portal or CPGRAMS',
        action: 'Use your state’s official grievance platform first; use CPGRAMS if the authority falls under Central oversight or policy review.',
        sourceId: 'src-cpgrams',
      },
    ],
  },
]);

export const AUTHORITY_BY_ID = Object.freeze(
  Object.fromEntries(AUTHORITY_PROFILES.map((a) => [a.id, a]))
);

/**
 * Sample non-PII edge-case sources displayed inside the Source Reliability &
 * Safeguards section so residents see how outdated, unavailable, and undated
 * information is handled honestly without inventing details.
 */
export const EDGE_CASE_SOURCE_IDS = Object.freeze([
  'src-edge-stale',
  'src-edge-unavailable',
  'src-edge-missing-date',
  'src-edge-local-unverified',
]);

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'Intermittent supply',
    meaning: 'Piped water is scheduled only on certain hours/days or keeps skipping expected slots without steady pressure.',
  },
  {
    term: 'Jurisdiction',
    meaning: 'The exact local body, water board, Gram Panchayat, or cantonment authority legally responsible for the pipes serving your street.',
  },
  {
    term: 'Tail-end household',
    meaning: 'Homes farthest from an overhead tank or main line that receive lower pressure or shorter supply windows.',
  },
  {
    term: 'Docket / acknowledgement ID',
    meaning: 'The tracking number given by an official portal or helpline after you submit a complaint; keep it safe for escalation.',
  },
  {
    term: 'CPGRAMS',
    meaning: 'The Government of India centralised public grievance portal (pgportal.gov.in), useful after local options or for Central ministries.',
  },
  {
    term: 'VWSC',
    meaning: 'Village Water & Sanitation Committee — the local committee under a Gram Panchayat overseeing rural piped water schemes.',
  },
]);
