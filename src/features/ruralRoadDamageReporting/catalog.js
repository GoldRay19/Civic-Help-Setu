/**
 * @file catalog.js
 * @description Authoritative government sources, plain-language steps, location &
 * photo evidence guidance, duplicate-handling guidance, and status limitations
 * for Issue #7863: Rural Road Damage Reporting and Maintenance Follow-Up Guide.
 *
 * VERIFICATION POLICY:
 * - Only verified HTTPS .gov.in / .nic.in URLs listed in ALLOWED_OFFICIAL_HOSTS.
 * - Never invent publication dates, circular numbers, state portal URLs, officer
 *   names, phone numbers (other than national ERSS 112 and NHAI 1033 for NH stretches),
 *   or guaranteed repair turnaround SLAs.
 * - Use null for publishedDate when not established by the snapshot.
 */

import { DEFAULT_REFERENCE_DATE, RULE_VERSION, SCHEMA_VERSION } from './schema.js';

export const CATALOG_METADATA = Object.freeze({
  issueNumber: 7863,
  schemaVersion: SCHEMA_VERSION,
  ruleVersion: RULE_VERSION,
  defaultReferenceDate: DEFAULT_REFERENCE_DATE,
  scopeNotice:
    'Preparation and navigation guide only. Civic Help Setu is NOT a government agency, does NOT submit complaints to any authority, does NOT store uploaded photos or live GPS coordinates, cannot verify official ticket statuses, and does NOT guarantee repairs or response timelines.',
  privacyNotice:
    'Local-only workspace: checklists, masked reference reminders, and complaint drafts stay on this device (or in session memory if browser storage is blocked). Zero data is sent to any server.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'pmgsy-portal',
    tier: 'central',
    authority: 'National Rural Infrastructure Development Agency (NRIDA) / Ministry of Rural Development',
    title: 'Pradhan Mantri Gram Sadak Yojana (PMGSY) Portal',
    sourceUrl: 'https://pmgsy.nic.in/',
    jurisdictionLabel: 'All India — PMGSY rural roads',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'PMGSY-ROOT-2026.12',
    summary:
      'Official national portal for PMGSY programme frameworks, policy documents, and links to rural road monitoring systems.',
    caveat:
      'Applies to PMGSY-sanctioned works. Confirm whether your specific road is under PMGSY using the roadside Citizen Information Board or local PIU.',
    fallbackChannel:
      'Visit the District or Block Programme Implementation Unit (PIU) or check the roadside Citizen Information Board.',
    topics: ['pmgsy', 'rural-road', 'programme', 'authority'],
  },
  {
    id: 'nrida-annual-report-2024-25',
    tier: 'central',
    authority: 'National Rural Infrastructure Development Agency (NRIDA)',
    title: 'NRIDA Annual Report 2024-25 (Meri Sadak overview)',
    sourceUrl: 'https://pmgsy.nic.in/sites/default/files/annual_report/Annual%20Report%202024-25English.pdf',
    jurisdictionLabel: 'All India — PMGSY & non-PMGSY citizen feedback overview',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    availability: 'available',
    ruleVersion: 'NRIDA-AR-2024-25',
    summary:
      'Describes the Meri Sadak mobile app as a citizen feedback and complaint channel for PMGSY and non-PMGSY rural roads, routed to State Quality Coordinators (SQCs).',
    caveat:
      'Historical annual report (2024-25) reviewed in the repository snapshot. Exact publication date and PDF checksum are not recorded here; it does not guarantee a response timeline for a new complaint.',
    fallbackChannel:
      'Confirm current Meri Sadak instructions on dord.gov.in or inside the official app store listing before filing.',
    topics: ['meri-sadak', 'complaint', 'reporting', 'non-pmgsy', 'pmgsy'],
  },
  {
    id: 'dord-meri-sadak',
    tier: 'central',
    authority: 'Department of Rural Development (MoRD), Government of India',
    title: 'Department of Rural Development — PMGSY & Meri Sadak Information',
    sourceUrl: 'https://dord.gov.in/',
    jurisdictionLabel: 'All India — Central rural road policy & Meri Sadak',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'DORD-2026.12',
    summary:
      'Department portal publishing PMGSY information and describing Meri Sadak complaint submission with site photos, SQC routing, and status tracking.',
    caveat:
      'Mobile app availability and reopen windows (such as reopening an unsatisfactory closure) can change between app releases. Check the current instructions inside the official app.',
    fallbackChannel:
      'If the app is unavailable on your device or network, submit a written representation to the Block/District PIU or use your state grievance portal.',
    topics: ['meri-sadak', 'tracking', 'photo', 'reporting', 'pmgsy'],
  },
  {
    id: 'gov-appstore-meri-sadak',
    tier: 'central',
    authority: 'National Informatics Centre — Gov.in AppStore',
    title: 'Gov.in AppStore (official repository listing Meri Sadak)',
    sourceUrl: 'https://apps.gov.in/',
    jurisdictionLabel: 'All India — Official government app directory',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'APPS-GOV-2026.12',
    summary:
      'Official repository hosting verified government mobile apps, including Meri Sadak published by the Department of Rural Development.',
    caveat:
      'Search for "Meri Sadak" inside the directory to confirm publisher details; avoid downloading APK files from unofficial third-party sites.',
    fallbackChannel:
      'Use a written complaint at the local engineering office or the official state grievance portal if you cannot install the app.',
    topics: ['meri-sadak', 'mobile-app', 'download', 'official'],
  },
  {
    id: 'pmgsy-ommas',
    tier: 'central',
    authority: 'NRIDA / Ministry of Rural Development — OMMAS',
    title: 'OMMAS — Online Management, Monitoring & Accounting System',
    sourceUrl: 'https://omms.nic.in/',
    jurisdictionLabel: 'All India — PMGSY sanctioned works & quality records',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'OMMAS-2026.12',
    summary:
      'Tracks PMGSY road sanctions, construction progress, expenditure, and quality-monitoring summaries by state, district, and block.',
    caveat:
      'Data completeness depends on uploads by State Rural Roads Development Agencies (SRRDA) and district PIUs. Missing records do not prove a road does not exist.',
    fallbackChannel:
      'Request the work package ID and Citizen Information Board details directly from the district/block PIU.',
    topics: ['ommas', 'lookup', 'records', 'pmgsy', 'inspection'],
  },
  {
    id: 'emarg-portal',
    tier: 'central',
    authority: 'NRIDA / NIC — eMARG',
    title: 'eMARG — Electronic Maintenance of Rural Roads under PMGSY',
    sourceUrl: 'https://emarg.gov.in/',
    jurisdictionLabel: 'All India — PMGSY post-construction maintenance (DLP)',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'EMARG-2026.12',
    summary:
      'Enterprise portal monitoring routine post-construction maintenance and Defect Liability Period (DLP) performance for PMGSY roads, including the "Know Your Road" (KYR) lookup.',
    caveat:
      'Built for PMGSY maintenance contracts (typically covering a 5-year post-construction DLP in scheme guidance). Confirm the exact active maintenance period for your specific road stretch; non-PMGSY village roads are not tracked here.',
    fallbackChannel:
      'Check the physical maintenance board at the start/end of the stretch or ask the district PIU whether eMARG covers it.',
    topics: ['emarg', 'maintenance', 'dlp', 'pmgsy', 'lookup'],
  },
  {
    id: 'nrida-pbmc-sop',
    tier: 'central',
    authority: 'National Rural Infrastructure Development Agency (NRIDA)',
    title: 'SOP for Rural Road Maintenance — Performance Based Maintenance Contract',
    sourceUrl: 'https://www.pmgsy.nic.in/sites/default/files/SOP_PBMC.pdf',
    jurisdictionLabel: 'All India — Technical maintenance guidance',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    availability: 'available',
    ruleVersion: 'NRIDA-PBMC-SOP',
    summary:
      'Outlines routine and periodic maintenance duties, inspections, and eMARG record-keeping for performance-based rural road maintenance contracts.',
    caveat:
      'Exact publication date and PDF checksum are not recorded in this snapshot. Always confirm whether your state issued a newer circular or state-specific contract schedule.',
    fallbackChannel:
      'Ask the district PIU or State Rural Roads Development Agency (SRRDA) for the current applicable maintenance clause.',
    topics: ['sop', 'maintenance', 'contract', 'inspection'],
  },
  {
    id: 'egramswaraj-portal',
    tier: 'central',
    authority: 'Ministry of Panchayati Raj (MoPR), Government of India',
    title: 'eGramSwaraj — Panchayat Development Plans & Public Works Portal',
    sourceUrl: 'https://egramswaraj.gov.in/',
    jurisdictionLabel: 'All India — Gram, Block & District Panchayats',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'EGRAMSWARAJ-2026.12',
    summary:
      'Public portal showing approved Gram Panchayat Development Plans (GPDP), local internal road works, budgets, and physical/financial progress across three-tier Panchayats.',
    caveat:
      'Displays planned/reported works rather than serving as a live pothole complaint desk. Reporting completeness varies by Gram Panchayat and state.',
    fallbackChannel:
      'Check the Gram Panchayat office notice board or raise the road issue at the next Gram Sabha meeting.',
    topics: ['panchayat', 'village-road', 'works', 'budget', 'authority'],
  },
  {
    id: 'lgd-directory',
    tier: 'central',
    authority: 'Ministry of Panchayati Raj / NIC — Local Government Directory',
    title: 'Local Government Directory (LGD)',
    sourceUrl: 'https://lgdirectory.gov.in/',
    jurisdictionLabel: 'All India — Village, Block, GP & District codes',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'LGD-2026.12',
    summary:
      'Authoritative reference of village, Gram Panchayat, block, and district names and standard codes to avoid filing complaints against the wrong local body.',
    caveat:
      'Administrative boundaries can change after delimitation or village bifurcation. Confirm the current Gram Panchayat with the Block office if a boundary is disputed.',
    fallbackChannel:
      'Confirm the village/GP boundary at the Block Development Office (BDO) or Tehsil office.',
    topics: ['location', 'jurisdiction', 'village', 'panchayat'],
  },
  {
    id: 'cpgrams-portal',
    tier: 'central',
    authority: 'DARPG, Government of India — CPGRAMS',
    title: 'CPGRAMS Public Grievance Redress & Appeal Portal',
    sourceUrl: 'https://pgportal.gov.in/',
    jurisdictionLabel: 'All India — Central ministries & state-forwarded matters',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'CPGRAMS-2026.12',
    summary:
      'Official public grievance portal for central schemes (such as PMGSY under the Ministry of Rural Development) with appeal filing when a closure is unsatisfactory. Note: RTI queries are not processed through CPGRAMS.',
    caveat:
      'Purely local Gram Panchayat or state PWD road repairs are generally routed to state governments and may move faster through the state grievance portal or district office.',
    fallbackChannel:
      'Send a signed written complaint with photo printouts and stretch landmark to the concerned district engineering office or Collectorate.',
    topics: ['escalation', 'grievance', 'appeal', 'tracking'],
  },
  {
    id: 'rti-online-central',
    tier: 'central',
    authority: 'Department of Personnel & Training — RTI Online',
    title: 'RTI Online Portal (Central Public Authorities)',
    sourceUrl: 'https://rtionline.gov.in/',
    jurisdictionLabel: 'All India — Central public authorities only',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'RTI-CENTRAL-2026.12',
    summary:
      'Request official records (such as inspection reports, sanction dates, or maintenance status) held by central public authorities when routine complaints go unanswered.',
    caveat:
      'Does NOT accept RTI applications for state PWDs, Zilla Parishads, or Gram Panchayats. For state/local authorities, use your state RTI portal or submit a written RTI request to the designated Public Information Officer (PIO).',
    fallbackChannel:
      'File a written RTI request under Section 6(1) directly with the executing division PIO (ask at the office counter or check IGOD).',
    topics: ['rti', 'escalation', 'records', 'follow-up'],
  },
  {
    id: 'igod-directory',
    tier: 'central',
    authority: 'National Informatics Centre — IGOD',
    title: 'Integrated Government Online Directory (IGOD)',
    sourceUrl: 'https://igod.gov.in/',
    jurisdictionLabel: 'All India — Official directory for State PWD & District portals',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'IGOD-2026.12',
    summary:
      'Verified directory to locate your State PWD, State Rural Roads Development Agency (SRRDA), Rural Engineering Department, State Grievance Portal, and District Collectorate.',
    caveat:
      'State portal domains occasionally migrate. Before submitting any complaint, check that the address uses HTTPS and ends in .gov.in or .nic.in.',
    fallbackChannel:
      'Check the District Collectorate notice board or Block office for the current official state helpline and portal URL.',
    topics: ['directory', 'state-portal', 'authority', 'jurisdiction'],
  },
  {
    id: 'nhai-portal',
    tier: 'central',
    authority: 'National Highways Authority of India (NHAI)',
    title: 'NHAI Portal (if rural stretch is a National Highway)',
    sourceUrl: 'https://nhai.gov.in/',
    jurisdictionLabel: 'All India — Entrusted National Highways only',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'NHAI-2026.12',
    summary:
      'Applicable ONLY when a damaged stretch running through a rural area is an NHAI-entrusted National Highway rather than a village or district road.',
    caveat:
      'Some National Highways are entrusted to State PWD NH Wings rather than NHAI. Check the roadside kilometre stone and project board first. NHAI also runs the national highway helpline 1033.',
    fallbackChannel:
      'Visit the nearest NHAI Project Implementation Unit (PIU) or check the State PWD NH Wing listed on IGOD.',
    topics: ['highway', 'nhai', 'authority'],
  },
  {
    id: 'erss-112',
    tier: 'emergency',
    authority: 'Ministry of Home Affairs — ERSS 112',
    title: 'Emergency Response Support System (112)',
    sourceUrl: 'https://112.gov.in/',
    jurisdictionLabel: 'All India — Active life-safety emergencies only',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    ruleVersion: 'ERSS-112-2026.12',
    summary:
      'Unified emergency response service for immediate life-safety danger — such as a collapsed culvert, deep unbarricaded washout, or fallen power line on a live road.',
    caveat:
      'NOT for routine potholes or maintenance follow-up. Civic Help Setu cannot contact 112 or dispatch help on your behalf.',
    fallbackChannel:
      'Dial 112 directly from any phone or alert the nearest police station / district control room.',
    topics: ['emergency', 'safety', 'hazard'],
  },
  {
    id: 'state-pwd-directory-unavailable',
    tier: 'state',
    authority: 'State / UT Rural Engineering & PWD Departments (not bundled)',
    title: 'State-specific road grievance portals & repair SLAs',
    sourceUrl: 'https://igod.gov.in/',
    jurisdictionLabel: 'Jurisdiction-specific — varies by State / UT',
    publishedDate: null,
    lastVerifiedDate: '2026-12-30',
    availability: 'unavailable',
    ruleVersion: 'STATE-UNBUNDLED-2026.12',
    summary:
      'Individual state/UT rural road portals, department names (PWD, Rural Engineering Service, Panchayati Raj Engineering, SRRDA), local phone numbers, and citizen-charter timelines are NOT bundled in this snapshot to avoid inventing or showing outdated details.',
    caveat:
      'Unavailable here by design. Look up your exact state department and grievance portal through IGOD, or verify at your Block/District office.',
    fallbackChannel:
      'Confirm the active state portal, department name, and citizen charter at the Block Development Office (BDO) or District Collectorate.',
    topics: ['state-portal', 'unavailable', 'jurisdiction', 'sla'],
  },
]);

export const PREPARATION_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Check safety first',
    detail:
      'Never step into active traffic or stand on a collapsing shoulder. If the damage poses immediate danger to life, call 112 directly before preparing a complaint.',
  },
  {
    step: 2,
    title: 'Identify who owns the road',
    detail:
      'Look for a roadside Citizen Information Board (for PMGSY work code, scheme, and maintenance dates) or kilometre stone. If missing, check OMMAS, eMARG, or eGramSwaraj, or confirm with your Gram Panchayat / Block office.',
  },
  {
    step: 3,
    title: 'Record clear location & safe evidence',
    detail:
      'Note the District, Block, Village/Gram Panchayat, road name, and two fixed landmarks (for example, culvert number, bus stop, or school gate). Take clear daylight photos only from a safe spot and remove faces, vehicle plates, and exact house details before sharing externally.',
  },
  {
    step: 4,
    title: 'Check for duplicate reports before filing',
    detail:
      'Compare your draft against any earlier complaint you (or your household/village) recorded for the same stretch. Adding a follow-up update to an open complaint usually keeps the history clearer than filing repeated identical tickets.',
  },
  {
    step: 5,
    title: 'Submit through the official channel & save proof',
    detail:
      'File directly through the responsible official channel (such as Meri Sadak, the Block/District PIU, Gram Panchayat office, or your state grievance portal). Save the official acknowledgement number, filing date, and a copy of what you submitted.',
  },
  {
    step: 6,
    title: 'Track follow-up and escalate calmly if needed',
    detail:
      'Civic Help Setu cannot sync with government systems. Check the official portal or office directly. If a complaint is closed without repair, follow the portal reopen option or escalate to the higher engineering division, CPGRAMS (for central/PMGSY schemes), or an RTI request for records.',
  },
]);

export const LOCATION_GUIDANCE = Object.freeze([
  {
    id: 'loc-admin',
    title: 'Start with administrative names',
    body: 'Always list State, District, Block/Taluka/Mandal, and Gram Panchayat or Village name. Spelling should match the Local Government Directory (LGD) so it reaches the right office.',
  },
  {
    id: 'loc-landmarks',
    title: 'Use two fixed public landmarks',
    body: 'Mention permanent points such as a primary school gate, culvert number, bridge approach, handpump, or junction — avoid private house numbers or personal names.',
  },
  {
    id: 'loc-board',
    title: 'Copy the roadside board if present',
    body: 'PMGSY and state works often display a Citizen Information Board with the package/work ID, implementing agency, and maintenance dates. Recording it speeds up jurisdiction checks.',
  },
  {
    id: 'loc-no-gps',
    title: 'If GPS or mobile signal is unavailable',
    body: 'Do not wait on the roadside for a GPS lock. Write down the direction from the nearest village junction (e.g., "about 300 m east of the market culvert") and approximate stretch length. Note that exact GPS is optional for most written filings.',
  },
  {
    id: 'loc-privacy',
    title: 'Keep location coarse in shared drafts',
    body: 'This browser guide intentionally does not save exact home addresses or full GPS coordinates. Save only the broad stretch description locally and provide precise site location directly inside the official government app or office form if required.',
  },
]);

export const PHOTO_GUIDANCE = Object.freeze([
  {
    id: 'photo-safety',
    title: 'Stand safely off the carriageway',
    body: 'Stand on the berm or safe side of the road in daylight. Do not photograph during heavy rain, low visibility, or moving traffic.',
  },
  {
    id: 'photo-angles',
    title: 'Take up to three clear views (if safe)',
    body: '1) Wide shot showing road context and a fixed landmark; 2) Medium shot showing how much of the lane or drain is affected; 3) Closer shot showing depth/surface breakup with an everyday scale reference (such as a footpath curb or safe non-valuables object — do not place hands or feet in traffic).',
  },
  {
    id: 'photo-privacy',
    title: 'Avoid capturing people or private data',
    body: 'Crop or blur bystanders (especially children), vehicle number plates, house interiors, and personal documents before uploading to an official portal or sharing in community groups.',
  },
  {
    id: 'photo-exif',
    title: 'Know about photo metadata (EXIF)',
    body: 'Some official apps (like Meri Sadak) ask for live geo-tagged photos directly inside the app. For separate copies shared in community groups or printouts, review whether your phone attaches exact GPS coordinates or device info.',
  },
  {
    id: 'photo-no-upload',
    title: 'No photo uploads happen here',
    body: 'Civic Help Setu does NOT upload, inspect, or store image files. Keep original photos securely on your own device and submit them only through the official government channel.',
  },
  {
    id: 'photo-fallback',
    title: 'If you have no camera or photos are blurry',
    body: 'You can still prepare a written report. Describe approximate damage size, affected road width, waterlogging depth only if visible from a safe distance, date/time seen, and whether school/bus/emergency access is blocked.',
  },
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk_safety_first',
    group: 'Safety & Authority',
    label: 'Confirmed no immediate life-safety danger (or called 112 first)',
    critical: true,
  },
  {
    id: 'chk_road_owner',
    group: 'Safety & Authority',
    label: 'Checked roadside Citizen Information Board or recorded ownership as "Unknown"',
    critical: true,
  },
  {
    id: 'chk_admin_names',
    group: 'Location',
    label: 'Recorded State, District, Block, and Village / Gram Panchayat name',
    critical: true,
  },
  {
    id: 'chk_landmarks',
    group: 'Location',
    label: 'Noted two fixed public landmarks or direction/distance (no home address)',
    critical: true,
  },
  {
    id: 'chk_date_seen',
    group: 'Location',
    label: 'Recorded the date the damage was observed (not a future date)',
    critical: false,
  },
  {
    id: 'chk_photo_angles',
    group: 'Photo Evidence',
    label: 'Captured safe wide + closer photo on my device (or wrote a clear text description)',
    critical: false,
  },
  {
    id: 'chk_photo_privacy',
    group: 'Photo Evidence',
    label: 'Checked photos to exclude faces, minors, number plates, and private documents',
    critical: true,
  },
  {
    id: 'chk_duplicate_check',
    group: 'Submission Readiness',
    label: 'Checked for an earlier complaint on the same stretch before creating a new ticket',
    critical: true,
  },
  {
    id: 'chk_no_sensitive_data',
    group: 'Submission Readiness',
    label: 'Removed phone numbers, email, Aadhaar/PAN, and personal identifiers from draft notes',
    critical: true,
  },
]);

export const STATUS_LIMITATIONS = Object.freeze([
  'Civic Help Setu does NOT connect to Meri Sadak, OMMAS, eMARG, eGramSwaraj, state portals, or CPGRAMS.',
  'Status labels you set in this tracker are self-recorded reminders only — never official acknowledgements, inspections, or completion certificates.',
  'No response deadline or repair turnaround guarantee is stated here because timelines depend on the scheme, state citizen charter, season, and contract.',
  'A missing record on OMMAS, eMARG, or eGramSwaraj does not mean a road is unauthorized or ineligible for repair — data uploads can lag or vary by state.',
  'Marking a repair as "observed on site" is a personal note, not an engineering quality or safety sign-off.',
]);

export const DUPLICATE_HANDLING_RULES = Object.freeze([
  'Before saving a new report, this guide compares your draft against locally saved entries using village/block/district, normalized road stretch keywords, damage category, and report dates within 30 days.',
  'A possible duplicate is only a prompt for review — this tool never silently deletes, hides, or auto-merges your report.',
  'Choose "Attach as follow-up update" when it is the same unresolved damage (keeps one clean history and reminds you to quote the original acknowledgement ID).',
  'Choose "Save as separate report" when it is a different stretch, a new hazard after a prior repair, or a distinct culvert/drain issue.',
]);

export const RELATED_INTERNAL_GUIDES = Object.freeze([
  {
    path: '/learn/rural-road-maintenance-monitor',
    title: 'District rural road maintenance contract & seasonal access monitor',
    note: 'Link published NRIDA references with private road-segment document versions.',
  },
  {
    path: '/learn/public-road-work-quality-inspection-defect-liability-follow-up',
    title: 'Public road work quality inspection & defect liability follow-up',
    note: 'Jurisdiction guide for DLP quality checks, RTI records, and engineering escalation.',
  },
]);

export const SYNTHETIC_SAMPLE_REPORTS = Object.freeze([
  {
    id: 'sample-rrdr-1',
    isSynthetic: true,
    stateCode: 'MH',
    district: 'Sample District',
    block: 'Sample Block',
    village: 'Sample Gram Panchayat',
    stretchLabel: 'Market culvert to primary school approach road',
    landmark: 'Near east culvert wall and bus shelter',
    roadCategoryId: 'pmgsy_road',
    damageTypeId: 'potholes_surface_loss',
    observedDate: '2026-12-20',
    locationMode: 'landmark_only',
    photoStatus: 'ready_privacy_checked',
    channelId: 'meri_sadak',
    maskedReferenceId: 'DEMO-****-1042',
    statusId: 'ack_recorded',
    summary: 'Deep potholes forming across approx. 20 m stretch after rain; two-wheelers detour onto muddy shoulder.',
    boardInfo: 'SYNTHETIC DEMO — no real PMGSY work code',
    createdAt: '2026-12-20T10:00:00.000Z',
    updates: [
      {
        id: 'sample-upd-1',
        date: '2026-12-20',
        statusId: 'ack_recorded',
        note: 'SYNTHETIC EXAMPLE: User logged placeholder acknowledgement reminder locally.',
        sourceType: 'self_recorded',
      },
    ],
  },
]);
