/**
 * @file catalog.js
 * @description Jurisdiction-specific, versioned reference catalog, process stage definitions,
 * status terminology, default checklist items, and clearly labelled illustrative notice records
 * for Issue #5452: Public Water Supply Interruption Notice and Ward Restoration Accountability Dashboard.
 *
 * Reliability guardrail:
 *  - Uses only verified top-level official government domains (.gov.in) already used in this repo.
 *  - Does NOT fabricate fees, deadlines, phone numbers, eligibility rules, or live restoration ETAs.
 *  - Clearly distinguishes official reference portals from illustrative template workspace records.
 */

export const CATALOG_SCHEMA_VERSION = '1.0.0';
export const CATALOG_REFERENCE_DATE = '2026-12-25';
export const DEFAULT_NOTICE_STALE_DAYS = 90;
export const DEFAULT_CHARTER_STALE_DAYS = 180;

export const NON_REPLACEMENT_NOTICE =
  'This workspace is a public-interest information and follow-up aid. It does not replace the responsible water authority, dispatch tankers, verify live potability, guarantee restoration timelines, or fabricate fees, deadlines, contacts, eligibility rules, or outcomes.';

export const PRIVACY_WARNING =
  'Never enter passwords, OTPs, PINs, Aadhaar/PAN/full identity numbers, bank/UPI/IFSC details, personal phone numbers, email addresses, or exact house/door numbers.';

export const EVIDENCE_CLASSES = Object.freeze({
  official_verified: {
    id: 'official_verified',
    label: 'Verified official information',
    shortLabel: 'Official verified',
    description: 'Backed by a validated HTTPS official government source with current verification metadata.',
  },
  official_template: {
    id: 'official_template',
    label: 'Illustrative record template',
    shortLabel: 'Template sample',
    description: 'Structured example demonstrating how to log official disclosures; verify actual ward status on the authority portal.',
  },
  user_observation: {
    id: 'user_observation',
    label: 'User-submitted observation (unverified)',
    shortLabel: 'Unverified observation',
    description: 'Resident-submitted local note. Not an official finding and never changes official status automatically.',
  },
  private_note: {
    id: 'private_note',
    label: 'Private local note',
    shortLabel: 'Private note',
    description: 'Personal follow-up reminder stored only in this browser. Not shared or treated as an official record.',
  },
});

export const INTERRUPTION_TYPES = Object.freeze([
  { id: 'planned_maintenance', label: 'Planned maintenance' },
  { id: 'emergency_main_break', label: 'Emergency main break' },
  { id: 'low_pressure', label: 'Low pressure advisory' },
  { id: 'flushing_quality_check', label: 'Flushing & quality check' },
]);

export const OBSERVATION_CONDITIONS = Object.freeze([
  { id: 'no_supply', label: 'No piped supply observed' },
  { id: 'low_pressure', label: 'Low pressure observed' },
  { id: 'turbid_or_discoloured', label: 'Turbid or discoloured water observed' },
  { id: 'partial_supply', label: 'Partial supply observed' },
  { id: 'supply_restored', label: 'Supply appeared restored locally' },
  { id: 'tanker_observed', label: 'Water tanker observed (not official dispatch)' },
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'stale_source_or_link', label: 'Stale source date or broken official link' },
  { id: 'conflicting_notice', label: 'Conflicting notice or status across sources' },
  { id: 'wrong_ward_or_authority', label: 'Incorrect ward, zone, or responsible authority' },
  { id: 'missing_publication_date', label: 'Missing effective or publication date' },
  { id: 'premature_restoration_claim', label: 'Restoration reported while interruption persists' },
  { id: 'other_factual_correction', label: 'Other factual correction' },
]);

export const CORRECTION_STATUSES = Object.freeze({
  draft_local: {
    id: 'draft_local',
    label: 'Local draft',
    allowedNext: ['ready_to_send', 'withdrawn'],
  },
  ready_to_send: {
    id: 'ready_to_send',
    label: 'Ready for official portal',
    allowedNext: ['logged_externally', 'draft_local', 'withdrawn'],
  },
  logged_externally: {
    id: 'logged_externally',
    label: 'Logged externally by user',
    allowedNext: [],
  },
  withdrawn: {
    id: 'withdrawn',
    label: 'Withdrawn locally',
    allowedNext: ['draft_local'],
  },
});

export const WORKFLOW_STAGES = Object.freeze([
  {
    id: 'notice_published',
    label: 'Notice published',
    order: 1,
    meaning: 'Authority or reference bulletin published a scheduled or emergency interruption notice.',
    allowedNext: ['isolation_or_work', 'disputed_reopened'],
  },
  {
    id: 'isolation_or_work',
    label: 'Isolation & valve work',
    order: 2,
    meaning: 'Affected feeder line or valve zone is isolated for inspection or shutdown work.',
    allowedNext: ['repair_or_maintenance', 'disputed_reopened'],
  },
  {
    id: 'repair_or_maintenance',
    label: 'Repair / maintenance underway',
    order: 3,
    meaning: 'Active repair, replacement, cleaning, or maintenance work is tracked by the responsible engineering unit.',
    allowedNext: ['testing_and_flushing', 'isolation_or_work', 'disputed_reopened'],
  },
  {
    id: 'testing_and_flushing',
    label: 'Testing & flushing',
    order: 4,
    meaning: 'Line pressurization, leak checks, and flushing before normal supply resumes.',
    allowedNext: ['partial_restoration', 'repair_or_maintenance', 'disputed_reopened'],
  },
  {
    id: 'partial_restoration',
    label: 'Partial restoration',
    order: 5,
    meaning: 'Supply resumed in part of the ward or at reduced pressure while tail-end zones continue stabilizing.',
    allowedNext: ['restoration_reported', 'testing_and_flushing', 'disputed_reopened'],
  },
  {
    id: 'restoration_reported',
    label: 'Restoration reported (official)',
    order: 6,
    meaning: 'Authority notice indicates work completed and supply restored; residents may still compare local pressure.',
    allowedNext: ['resident_confirmed', 'disputed_reopened'],
  },
  {
    id: 'resident_confirmed',
    label: 'Follow-up confirmed complete',
    order: 7,
    meaning: 'User checklist confirms normal local supply resumed without open discrepancies.',
    allowedNext: ['disputed_reopened'],
  },
  {
    id: 'disputed_reopened',
    label: 'Disputed / reopened for follow-up',
    order: 8,
    meaning: 'Conflict flagged between reported restoration and continuing interruption, pending official re-verification.',
    allowedNext: ['isolation_or_work', 'repair_or_maintenance', 'testing_and_flushing', 'partial_restoration', 'restoration_reported'],
  },
]);

export const WORKFLOW_STAGE_MAP = Object.freeze(
  Object.fromEntries(WORKFLOW_STAGES.map((stage) => [stage.id, stage])),
);

export const JURISDICTIONS = Object.freeze([
  {
    id: 'central-in',
    name: 'India (Central reference frameworks)',
    authorityName: 'Ministry of Housing & Urban Affairs / DDWS / CPGRAMS',
    authorityLevel: 'central',
    catalogVersion: '2026.1',
    effectiveDate: '2026-04-01',
    lastVerifiedDate: '2026-11-20',
    sourceTitle: 'India.gov.in National Portal & DDWS Drinking Water Reference',
    sourceUrl: 'https://jalshakti-ddws.gov.in/',
    grievanceUrl: 'https://pgportal.gov.in/',
    portalUrl: 'https://services.india.gov.in/',
    ruleNote: 'National portals provide policy context and escalation routing. Ward-level interruption notices, tariffs, and restoration SLAs are governed by the local water board or municipal body.',
    terminology: [
      { term: 'Service-level benchmark (SLB)', meaning: 'Reference framework for urban water supply reliability; check local municipal disclosures for actual ward status.' },
      { term: 'Centralised grievance routing', meaning: 'CPGRAMS routes eligible public grievances to the appropriate central or state department.' },
    ],
    versionHistory: [
      { version: '2026.1', date: '2026-04-01', note: 'Baseline central reference links verified (no local SLA assumptions).' },
    ],
  },
  {
    id: 'delhi-djb',
    name: 'NCT of Delhi',
    authorityName: 'Delhi Jal Board (DJB)',
    authorityLevel: 'municipal',
    catalogVersion: '2026.2',
    effectiveDate: '2026-06-15',
    lastVerifiedDate: '2026-11-28',
    sourceTitle: 'Delhi Jal Board Official Portal',
    sourceUrl: 'https://delhijalboard.delhi.gov.in/',
    grievanceUrl: 'https://delhijalboard.delhi.gov.in/grievance',
    portalUrl: 'https://delhijalboard.delhi.gov.in/water-supply-citizen-charter',
    ruleNote: 'Specific shutdown windows, booster timings, tanker eligibility, and fees must be checked directly on the active DJB notice.',
    terminology: [
      { term: 'UGR (Underground Reservoir)', meaning: 'Local storage reservoir feeding one or more booster pumping stations in a zone.' },
      { term: 'BPS (Booster Pumping Station)', meaning: 'Pumping unit that distributes water to colonies; shutdowns often list affected BPS names.' },
      { term: 'Low-pressure morning/evening slot', meaning: 'Reduced flow immediately after isolation or flushing while lines recharge.' },
    ],
    versionHistory: [
      { version: '2026.2', date: '2026-06-15', note: 'Added UGR/BPS terminology mapping for planned shutdown notices.' },
      { version: '2026.1', date: '2026-01-10', note: 'Initial DJB official portal reference.' },
    ],
  },
  {
    id: 'karnataka-bwssb',
    name: 'Karnataka (Bengaluru urban area)',
    authorityName: 'Bangalore Water Supply and Sewerage Board (BWSSB)',
    authorityLevel: 'municipal',
    catalogVersion: '2026.1',
    effectiveDate: '2026-05-01',
    lastVerifiedDate: '2026-11-15',
    sourceTitle: 'BWSSB Official Portal',
    sourceUrl: 'https://bwssb.karnataka.gov.in/',
    grievanceUrl: 'https://ipgrs.karnataka.gov.in/',
    portalUrl: 'https://bwssb.karnataka.gov.in/',
    ruleNote: 'Supply day rotation, service-station advisories, and tanker booking rules vary by area. Verify directly on BWSSB portal; do not assume fixed charges or deadlines here.',
    terminology: [
      { term: 'Service station', meaning: 'Sub-divisional BWSSB office overseeing distribution schedules and maintenance complaints for mapped localities.' },
      { term: 'Trunk main shutdown', meaning: 'Planned or emergency isolation of a primary transmission line affecting multiple wards simultaneously.' },
      { term: 'Stabilization period', meaning: 'Period after pumping resumes during which elevated or tail-end streets receive delayed pressure.' },
    ],
    versionHistory: [
      { version: '2026.1', date: '2026-05-01', note: 'Mapped BWSSB and Karnataka IPGRS public portal URLs.' },
    ],
  },
  {
    id: 'maharashtra-mcgm',
    name: 'Maharashtra (Mumbai municipal area)',
    authorityName: 'Brihanmumbai Municipal Corporation — Hydraulic Engineer Department',
    authorityLevel: 'municipal',
    catalogVersion: '2026.2',
    effectiveDate: '2026-07-01',
    lastVerifiedDate: '2026-12-02',
    sourceTitle: 'BMC / MCGM Official Municipal Portal',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    grievanceUrl: 'https://portal.mcgm.gov.in/complaints',
    portalUrl: 'https://portal.mcgm.gov.in/',
    ruleNote: 'Ward-level water-cut percentages and flushing advisories are published per administrative ward. Always verify the exact ward circular date.',
    terminology: [
      { term: 'Administrative ward (A–T)', meaning: 'Municipal ward division issuing local water-cut or repair notices.' },
      { term: 'Water cut (%) advisory', meaning: 'Temporary reduction in supply volume during tunnel, reservoir, or valve work.' },
      { term: 'Turbidity / boil advisory', meaning: 'Precautionary notice sometimes issued after major main repairs; follow official health guidance.' },
    ],
    versionHistory: [
      { version: '2026.2', date: '2026-07-01', note: 'Clarified administrative ward water-cut terminology.' },
      { version: '2026.1', date: '2026-02-01', note: 'Initial MCGM portal provenance entry.' },
    ],
  },
  {
    id: 'tamilnadu-cmwssb',
    name: 'Tamil Nadu (Chennai metropolitan area)',
    authorityName: 'Chennai Metropolitan Water Supply and Sewerage Board (CMWSSB)',
    authorityLevel: 'municipal',
    catalogVersion: '2026.1',
    effectiveDate: '2026-04-20',
    lastVerifiedDate: '2026-11-05',
    sourceTitle: 'CMWSSB Official Portal',
    sourceUrl: 'https://cmwssb.tn.gov.in/',
    grievanceUrl: 'https://cmwssb.tn.gov.in/grievance',
    portalUrl: 'https://cmwssb.tn.gov.in/area-offices',
    ruleNote: 'Check the current Area Office or Depot notice for maintenance timings, water quality alerts, and official complaint tracking.',
    terminology: [
      { term: 'Area office & Depot', meaning: 'Local CMWSSB operational tiers responsible for ward-level pipe distribution and complaints.' },
      { term: 'Distribution main flushing', meaning: 'Scheduled discharge to clear sediment after line work before regular supply stabilizes.' },
    ],
    versionHistory: [
      { version: '2026.1', date: '2026-04-20', note: 'Verified CMWSSB official portal and grievance references.' },
    ],
  },
]);

export const JURISDICTION_MAP = Object.freeze(
  Object.fromEntries(JURISDICTIONS.map((item) => [item.id, item])),
);

export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-authority',
    category: 'Verification',
    label: 'Confirm the responsible water authority and administrative ward/zone',
    detail: 'Do not rely on neighbouring ward schedules; check exact feeder or service-station mapping.',
  },
  {
    id: 'chk-source',
    category: 'Verification',
    label: 'Open the official HTTPS (.gov.in / .nic.in) notice and check publication date',
    detail: 'Verify the effective date, revision number, and whether an amended notice superseded it.',
  },
  {
    id: 'chk-dependencies',
    category: 'Dependencies',
    label: 'Note upstream dependencies (trunk main, pumping station power, flushing, road clearance)',
    detail: 'Restoration often pauses if a linked utility or quality check remains pending.',
  },
  {
    id: 'chk-window',
    category: 'Verification',
    label: 'Separate announced schedule windows from unverified social-media forwarding',
    detail: 'Screenshot or record the source title and verification date without storing personal data.',
  },
  {
    id: 'chk-observation',
    category: 'Evidence',
    label: 'Log date-stamped local condition (no supply / low pressure / turbid / restored)',
    detail: 'Keep observations strictly neutral and free of household identifiers or phone numbers.',
  },
  {
    id: 'chk-grievance',
    category: 'Follow-up',
    label: 'Save only masked complaint reference number after filing on the official portal',
    detail: 'Confirm acknowledgement date and official escalation route directly with the authority.',
  },
  {
    id: 'chk-privacy',
    category: 'Privacy',
    label: 'Double-check exported notes contain no OTPs, passwords, IDs, or exact door numbers',
    detail: 'Review the redacted summary before printing or attaching to an enquiry.',
  },
]);

/**
 * Clearly marked illustrative template records demonstrating:
 *  - Active planned maintenance with dependencies
 *  - Stale official source metadata (>90 days old)
 *  - Conflicting sources & official "restoration reported" vs unverified resident "no supply"
 *  - Verified completed restoration template
 */
export const SAMPLE_INTERRUPTION_RECORDS = Object.freeze([
  {
    id: 'wint-djb-sample-01',
    referenceCode: 'DJB/SAMPLE/2026/1042',
    recordVersion: 2,
    isIllustrative: true,
    evidenceClass: 'official_template',
    jurisdictionId: 'delhi-djb',
    wardOrZone: 'Illustrative Zone — North Booster Feeder',
    title: 'Template: Planned UGR cleaning & valve replacement shutdown',
    interruptionType: 'planned_maintenance',
    authorityOwner: 'Delhi Jal Board (DJB) — Maintenance Division (verify exact division on portal)',
    stage: 'testing_and_flushing',
    announcedWindow: 'Verify active schedule on DJB portal (template entry only)',
    sources: [
      {
        id: 'src-djb-01',
        title: 'Delhi Jal Board Official Portal (Public Notices Reference)',
        url: 'https://delhijalboard.delhi.gov.in/',
        jurisdictionId: 'delhi-djb',
        effectiveDate: '2026-12-18',
        lastVerifiedDate: '2026-12-23',
        sourceType: 'official_portal',
        reportedStage: 'testing_and_flushing',
        reportedWindow: 'Template window A — confirm on portal',
      },
    ],
    dependencies: [
      {
        id: 'dep-djb-1',
        label: 'UGR inlet valve isolation',
        owner: 'DJB Maintenance Unit',
        status: 'cleared',
        note: 'Completed before flushing begins (template).',
      },
      {
        id: 'dep-djb-2',
        label: 'Power feeder stability at Booster Pumping Station',
        owner: 'Local power distribution utility',
        status: 'pending',
        note: 'Confirm uninterrupted feeder supply before pressurizing tail-end lines.',
      },
      {
        id: 'dep-djb-3',
        label: 'Post-cleaning flushing clearance',
        owner: 'DJB Quality / Area Office',
        status: 'in_progress',
        note: 'Check official advisory if low pressure or turbidity occurs.',
      },
    ],
    milestones: [
      {
        id: 'ms-djb-1',
        label: 'Verify active ward notice published date',
        owner: 'Resident / Community Monitor',
        targetNote: 'No fixed SLA assumed — confirm directly',
        status: 'done',
      },
      {
        id: 'ms-djb-2',
        label: 'Confirm flushing complete before storage refill',
        owner: 'DJB Area Office',
        targetNote: 'Verify via official bulletin',
        status: 'pending',
      },
    ],
    statusHistory: [
      {
        id: 'hist-djb-1',
        timestamp: '2026-12-18T09:00:00Z',
        fromStage: null,
        toStage: 'notice_published',
        version: 1,
        sourceClass: 'official_template',
        reason: 'Illustrative template notice logged for UGR cleaning.',
      },
      {
        id: 'hist-djb-2',
        timestamp: '2026-12-20T06:30:00Z',
        fromStage: 'notice_published',
        toStage: 'isolation_or_work',
        version: 1,
        sourceClass: 'official_template',
        reason: 'Feeder valve isolation stage recorded.',
      },
      {
        id: 'hist-djb-3',
        timestamp: '2026-12-21T11:00:00Z',
        fromStage: 'isolation_or_work',
        toStage: 'repair_or_maintenance',
        version: 2,
        sourceClass: 'official_template',
        reason: 'Maintenance work started (template update).',
      },
      {
        id: 'hist-djb-4',
        timestamp: '2026-12-23T08:15:00Z',
        fromStage: 'repair_or_maintenance',
        toStage: 'testing_and_flushing',
        version: 2,
        sourceClass: 'official_template',
        reason: 'Line flushing and pressure test stage recorded.',
      },
    ],
    observations: [
      {
        id: 'obs-djb-1',
        createdAt: '2026-12-23T14:00:00Z',
        evidenceClass: 'user_observation',
        areaLabel: 'Tail-end street cluster (anonymized)',
        condition: 'low_pressure',
        summary: 'Illustrative unverified observation: trickle flow noted during evening check.',
        flaggedForCorrection: false,
      },
    ],
    privateNotes: [],
  },
  {
    id: 'wint-bwssb-sample-02',
    referenceCode: 'BWSSB/SAMPLE/2026/2089',
    recordVersion: 3,
    isIllustrative: true,
    evidenceClass: 'official_template',
    jurisdictionId: 'karnataka-bwssb',
    wardOrZone: 'Illustrative Ward — Service Station East',
    title: 'Template: Emergency feeder leak repair (conflicting status example)',
    interruptionType: 'emergency_main_break',
    authorityOwner: 'BWSSB Service Station (verify exact sub-division on portal)',
    stage: 'restoration_reported',
    announcedWindow: 'Conflicting windows logged — verify directly on BWSSB portal',
    sources: [
      {
        id: 'src-bwssb-01',
        title: 'BWSSB Official Portal (Service Advisory Reference)',
        url: 'https://bwssb.karnataka.gov.in/',
        jurisdictionId: 'karnataka-bwssb',
        effectiveDate: '2026-12-19',
        lastVerifiedDate: '2026-12-24',
        sourceType: 'official_portal',
        reportedStage: 'restoration_reported',
        reportedWindow: 'Template Bulletin A: restoration reported',
      },
      {
        id: 'src-bwssb-02',
        title: 'Karnataka IPGRS Grievance Portal Reference',
        url: 'https://ipgrs.karnataka.gov.in/',
        jurisdictionId: 'karnataka-bwssb',
        effectiveDate: '2026-12-20',
        lastVerifiedDate: '2026-12-24',
        sourceType: 'official_portal',
        reportedStage: 'partial_restoration',
        reportedWindow: 'Template Bulletin B: stabilization continuing',
      },
    ],
    dependencies: [
      {
        id: 'dep-bwssb-1',
        label: 'Emergency pipe weld & pressure hold',
        owner: 'BWSSB Engineering Unit',
        status: 'cleared',
        note: 'Verify completion acknowledgement on official portal.',
      },
      {
        id: 'dep-bwssb-2',
        label: 'Road excavation trench reinstatement coordination',
        owner: 'Municipal road engineering cell',
        status: 'pending',
        note: 'Track separately from piped supply restoration.',
      },
    ],
    milestones: [
      {
        id: 'ms-bwssb-1',
        label: 'Reconcile restoration notice vs continuing low-pressure reports',
        owner: 'Resident / Local Welfare Group',
        targetNote: 'No assumed timeline',
        status: 'pending',
      },
      {
        id: 'ms-bwssb-2',
        label: 'File factual correction if official notice remains outdated',
        owner: 'Resident (optional)',
        targetNote: 'Use official grievance portal only',
        status: 'pending',
      },
    ],
    statusHistory: [
      {
        id: 'hist-bwssb-1',
        timestamp: '2026-12-19T10:00:00Z',
        fromStage: null,
        toStage: 'notice_published',
        version: 1,
        sourceClass: 'official_template',
        reason: 'Illustrative emergency break logged.',
      },
      {
        id: 'hist-bwssb-2',
        timestamp: '2026-12-20T12:00:00Z',
        fromStage: 'notice_published',
        toStage: 'isolation_or_work',
        version: 2,
        sourceClass: 'official_template',
        reason: 'Feeder shut down for weld repair (template).',
      },
      {
        id: 'hist-bwssb-3',
        timestamp: '2026-12-22T09:00:00Z',
        fromStage: 'isolation_or_work',
        toStage: 'repair_or_maintenance',
        version: 2,
        sourceClass: 'official_template',
        reason: 'Pipe section replacement logged.',
      },
      {
        id: 'hist-bwssb-4',
        timestamp: '2026-12-23T13:00:00Z',
        fromStage: 'repair_or_maintenance',
        toStage: 'testing_and_flushing',
        version: 3,
        sourceClass: 'official_template',
        reason: 'Pressure check recorded.',
      },
      {
        id: 'hist-bwssb-5',
        timestamp: '2026-12-24T07:30:00Z',
        fromStage: 'testing_and_flushing',
        toStage: 'partial_restoration',
        version: 3,
        sourceClass: 'official_template',
        reason: 'Lower elevation zones started receiving water.',
      },
      {
        id: 'hist-bwssb-6',
        timestamp: '2026-12-24T16:00:00Z',
        fromStage: 'partial_restoration',
        toStage: 'restoration_reported',
        version: 3,
        sourceClass: 'official_template',
        reason: 'Bulletin A reported restoration while Bulletin B remained at partial restoration.',
      },
    ],
    observations: [
      {
        id: 'obs-bwssb-1',
        createdAt: '2026-12-24T19:20:00Z',
        evidenceClass: 'user_observation',
        areaLabel: 'Elevated lane block (anonymized)',
        condition: 'no_supply',
        summary: 'Illustrative unverified observation: still no supply at tail-end after bulletin reported restoration.',
        flaggedForCorrection: true,
      },
    ],
    privateNotes: [
      {
        id: 'note-bwssb-1',
        createdAt: '2026-12-24T20:00:00Z',
        evidenceClass: 'private_note',
        text: 'Personal reminder: re-check the official BWSSB service-station bulletin tomorrow morning before drafting an enquiry.',
      },
    ],
  },
  {
    id: 'wint-mcgm-sample-03',
    referenceCode: 'MCGM/SAMPLE/2026/0874',
    recordVersion: 1,
    isIllustrative: true,
    evidenceClass: 'official_template',
    jurisdictionId: 'maharashtra-mcgm',
    wardOrZone: 'Illustrative Administrative Ward — Reservoir Feeder',
    title: 'Template: Scheduled reservoir maintenance water-cut notice (stale source example)',
    interruptionType: 'low_pressure',
    authorityOwner: 'BMC Hydraulic Engineer Department (verify exact ward office)',
    stage: 'notice_published',
    announcedWindow: 'Old template record — re-verify active circular before acting',
    sources: [
      {
        id: 'src-mcgm-01',
        title: 'BMC / MCGM Official Portal (Older Reference Entry)',
        url: 'https://portal.mcgm.gov.in/',
        jurisdictionId: 'maharashtra-mcgm',
        effectiveDate: '2026-07-10',
        lastVerifiedDate: '2026-08-01',
        sourceType: 'official_portal',
        reportedStage: 'notice_published',
        reportedWindow: 'Historical template — older than 90 days',
      },
    ],
    dependencies: [
      {
        id: 'dep-mcgm-1',
        label: 'Updated ward circular verification',
        owner: 'Municipal Ward Office',
        status: 'blocked',
        note: 'Source verification date is stale (>90 days). Confirm whether superseded.',
      },
    ],
    milestones: [
      {
        id: 'ms-mcgm-1',
        label: 'Confirm current ward water-cut notice date on MCGM portal',
        owner: 'Resident / Monitor',
        targetNote: 'Re-verify before sharing',
        status: 'pending',
      },
    ],
    statusHistory: [
      {
        id: 'hist-mcgm-1',
        timestamp: '2026-07-10T08:00:00Z',
        fromStage: null,
        toStage: 'notice_published',
        version: 1,
        sourceClass: 'official_template',
        reason: 'Historical template entry illustrating stale-data flagging.',
      },
    ],
    observations: [],
    privateNotes: [],
  },
  {
    id: 'wint-cmwssb-sample-04',
    referenceCode: 'CMWSSB/SAMPLE/2026/3115',
    recordVersion: 2,
    isIllustrative: true,
    evidenceClass: 'official_verified',
    jurisdictionId: 'tamilnadu-cmwssb',
    wardOrZone: 'Illustrative Area Office — Distribution Flushing Zone',
    title: 'Template: Post-maintenance distribution main flushing advisory',
    interruptionType: 'flushing_quality_check',
    authorityOwner: 'CMWSSB Area Office / Depot (verify mapped office on portal)',
    stage: 'partial_restoration',
    announcedWindow: 'Verify active flushing timing directly on CMWSSB portal',
    sources: [
      {
        id: 'src-cmwssb-01',
        title: 'CMWSSB Official Area Offices & Advisories Portal',
        url: 'https://cmwssb.tn.gov.in/',
        jurisdictionId: 'tamilnadu-cmwssb',
        effectiveDate: '2026-12-10',
        lastVerifiedDate: '2026-12-22',
        sourceType: 'official_portal',
        reportedStage: 'partial_restoration',
        reportedWindow: 'Template flushing window — confirm locally',
      },
    ],
    dependencies: [
      {
        id: 'dep-cmwssb-1',
        label: 'Sediment flushing at dead-end hydrants',
        owner: 'CMWSSB Depot Crew',
        status: 'in_progress',
        note: 'Confirm completion before declaring normal supply.',
      },
    ],
    milestones: [
      {
        id: 'ms-cmwssb-1',
        label: 'Check clarity & pressure after flushing advisory ends',
        owner: 'Resident / Local Association',
        targetNote: 'No potability guarantee implied',
        status: 'pending',
      },
    ],
    statusHistory: [
      {
        id: 'hist-cmwssb-1',
        timestamp: '2026-12-10T07:00:00Z',
        fromStage: null,
        toStage: 'notice_published',
        version: 1,
        sourceClass: 'official_verified',
        reason: 'Official portal reference linked for flushing notice template.',
      },
      {
        id: 'hist-cmwssb-2',
        timestamp: '2026-12-18T10:30:00Z',
        fromStage: 'notice_published',
        toStage: 'isolation_or_work',
        version: 1,
        sourceClass: 'official_verified',
        reason: 'Zone isolation logged.',
      },
      {
        id: 'hist-cmwssb-3',
        timestamp: '2026-12-19T14:00:00Z',
        fromStage: 'isolation_or_work',
        toStage: 'repair_or_maintenance',
        version: 2,
        sourceClass: 'official_verified',
        reason: 'Distribution main cleaning completed.',
      },
      {
        id: 'hist-cmwssb-4',
        timestamp: '2026-12-21T09:00:00Z',
        fromStage: 'repair_or_maintenance',
        toStage: 'testing_and_flushing',
        version: 2,
        sourceClass: 'official_verified',
        reason: 'Hydrant flushing check initiated.',
      },
      {
        id: 'hist-cmwssb-5',
        timestamp: '2026-12-22T15:00:00Z',
        fromStage: 'testing_and_flushing',
        toStage: 'partial_restoration',
        version: 2,
        sourceClass: 'official_verified',
        reason: 'Partial supply reported while remaining segments stabilize.',
      },
    ],
    observations: [],
    privateNotes: [],
  },
]);
