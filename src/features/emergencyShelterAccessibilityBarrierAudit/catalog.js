/**
 * Official statutory sources, barrier taxonomy, routing rules, and privacy-safe
 * illustrative records for the Emergency Shelter Accessibility Barrier Audit
 * and Escalation Workflow (#8052).
 *
 * Grounding & separation policy:
 * - `dataKind: 'official_reference'` -> Curated public government/statutory
 *   portals already verified in this repository (no invented phone numbers,
 *   emails, officer names, bed counts, or SLA timelines).
 * - `dataKind: 'official_authority_inspection'` -> Illustrative official
 *   inspection snapshot demonstrating strict separation from unverified
 *   community/volunteer self-reports.
 * - `dataKind: 'unverified_report'` / `dataKind: 'illustrative_demo'` ->
 *   Privacy-safe sample records illustrating single self-reports, duplicate
 *   clusters, contradictory reports, stale data, and unavailable sources.
 */

export const WORKFLOW_META = Object.freeze({
  issueNumber: 8052,
  referenceDate: '2026-12-30',
  ruleVersion: '2026.12-v1',
  reportAgingAfterDays: 3,
  reportStaleAfterDays: 7,
  sourceAgingAfterDays: 90,
  sourceStaleAfterDays: 180,
  disclaimer:
    'This workflow helps document accessibility barriers and prepare redacted escalation packets for local disaster-management authorities. It uses illustrative demo shelter records, never submits reports to government servers automatically, never confirms live shelter availability, and never certifies any shelter as accessible from a single self-report.',
});

export const DATA_KIND_META = Object.freeze({
  official_reference: {
    label: 'Official government reference',
    shortLabel: 'Official source',
    tone: 'info',
  },
  official_authority_inspection: {
    label: 'Confirmed official inspection record (illustrative demo)',
    shortLabel: 'Official record',
    tone: 'success',
  },
  unverified_report: {
    label: 'Unverified report — not an official fact',
    shortLabel: 'Unverified report',
    tone: 'warning',
  },
  illustrative_demo: {
    label: 'Illustrative demo shelter record (not live status)',
    shortLabel: 'Demo record',
    tone: 'neutral',
  },
});

export const BARRIER_CATEGORIES = Object.freeze([
  {
    id: 'entrance_access',
    label: 'Inaccessible entrance',
    plainSummary: 'Missing, steep, broken, or blocked ramp; steps without rail; narrow doorway; poor lighting or slippery threshold.',
    priorityHint: 'Immediate life-safety entry barrier during evacuations.',
  },
  {
    id: 'communication_support',
    label: 'Missing communication support',
    plainSummary: 'No sign-language (ISL) option, missing audio or captioned alerts, no large-print/Braille/plain-language signage.',
    priorityHint: 'Prevents deaf, hard-of-hearing, blind, or low-literacy residents from receiving warnings.',
  },
  {
    id: 'accessible_sanitation',
    label: 'Unavailable accessible sanitation',
    plainSummary: 'No step-free toilet, missing grab rails, insufficient turning space, unlit/unsafe wash path, or missing caregiver/hygiene support.',
    priorityHint: 'Creates urgent health, dignity, and safety risk inside shelters.',
  },
  {
    id: 'evacuation_transport',
    label: 'Evacuation & drop-off barrier',
    plainSummary: 'No level drop-off point for wheelchairs or stretchers, obstructed approach path, or missing transfer assistance note.',
    priorityHint: 'Blocks arrival and safe emergency egress.',
  },
  {
    id: 'power_assistive_support',
    label: 'Power & assistive-device support',
    plainSummary: 'No backup charging for power chairs, hearing aids, or essential assistive devices; no quiet/low-sensory resting zone.',
    priorityHint: 'Can render assistive devices unusable during outages.',
  },
  {
    id: 'wayfinding_service_animals',
    label: 'Wayfinding & service-animal access',
    plainSummary: 'Missing tactile/contrast cues, blocked guide paths, or unclear/refused entry for guide or service animals.',
    priorityHint: 'Limits independent movement for blind and assistance-animal users.',
  },
]);

export const CLAIM_TYPES = Object.freeze([
  {
    id: 'barrier_present',
    label: 'Barrier observed (present)',
    polarity: 'barrier',
    note: 'Treated as unverified until confirmed by the responsible authority.',
  },
  {
    id: 'barrier_worsened',
    label: 'Barrier worsened or newly blocked',
    polarity: 'barrier',
    note: 'Flagged for urgent review; remains unverified until inspected.',
  },
  {
    id: 'barrier_resolved',
    label: 'Barrier reported fixed / cleared',
    polarity: 'clear',
    note: 'Does not close or certify the barrier without independent authority verification.',
  },
  {
    id: 'no_barrier_observed',
    label: 'No barrier observed (self-report)',
    polarity: 'clear',
    note: 'Never certifies a shelter as accessible on its own.',
  },
]);

export const SEVERITY_LEVELS = Object.freeze([
  { id: 'critical_safety', label: 'Critical — blocks safe entry or urgent safety' },
  { id: 'high_exclusion', label: 'High — excludes disabled or older residents' },
  { id: 'moderate_workaround', label: 'Moderate — difficult workaround currently needed' },
  { id: 'unknown', label: 'Unknown — needs authority inspection' },
]);

export const LOCATION_PRECISION_OPTIONS = Object.freeze([
  {
    id: 'ward_zone',
    label: 'Ward / Zone / Panchayat only (recommended)',
    guidance: 'Example: "Ward 4 cyclone shelter area". Never enter home or door numbers.',
  },
  {
    id: 'block_landmark',
    label: 'Public shelter block or entrance side',
    guidance: 'Example: "West entrance ramp of school relief block". No flat or plot numbers.',
  },
  {
    id: 'coarse_grid',
    label: 'Coarse area band (~500m–1 km)',
    guidance: 'Example: "North market zone (approx. 1 km band)". Exact GPS coordinates are stripped.',
  },
]);

export const FOLLOWUP_STATUS_META = Object.freeze({
  draft_local: {
    label: 'Draft (local only)',
    tone: 'neutral',
  },
  ready_to_submit: {
    label: 'Ready to submit on official portal',
    tone: 'info',
  },
  submitted_externally: {
    label: 'Submitted externally (user reported)',
    tone: 'warning',
  },
  awaiting_verification: {
    label: 'Awaiting authority inspection',
    tone: 'warning',
  },
  escalated_higher_authority: {
    label: 'Escalated to higher authority',
    tone: 'danger',
  },
  confirmed_by_authority: {
    label: 'Authority outcome logged by user',
    tone: 'success',
  },
  closed_unresolved: {
    label: 'Closed — unresolved / verify again',
    tone: 'muted',
  },
});

export const VERIFICATION_STATE_META = Object.freeze({
  no_reports: {
    label: 'No reports recorded',
    tone: 'neutral',
    description: 'Absence of reports does not mean the shelter is accessible.',
  },
  unverified_single_report: {
    label: 'Unverified (single report — not certified)',
    tone: 'warning',
    description:
      'A single self-report cannot verify a barrier or certify a shelter as accessible.',
  },
  unverified_duplicate_only: {
    label: 'Unverified (duplicate cluster only)',
    tone: 'warning',
    description:
      'Multiple similar submissions were grouped as duplicates so they do not count as independent verification.',
  },
  unverified_corroborated_pending_authority: {
    label: 'Multiple unverified reports — needs authority check',
    tone: 'warning',
    description:
      'Two or more distinct unverified reports align. Still requires official inspection; not certified accessible.',
  },
  contradictory: {
    label: 'Contradictory reports — disputed',
    tone: 'danger',
    description:
      'Reports make opposing claims (for example, barrier present vs resolved). Kept separate for on-site verification.',
  },
  stale_unverified: {
    label: 'Stale unverified report',
    tone: 'warning',
    description:
      'Latest report is older than the 7-day emergency audit freshness window. Re-check locally.',
  },
  authority_confirmed_barrier: {
    label: 'Confirmed barrier (official inspection record)',
    tone: 'danger',
    description:
      'Backed by an official inspection snapshot. Unverified reports remain listed separately.',
  },
  authority_confirmed_no_barrier: {
    label: 'Authority inspection recorded (re-check live)',
    tone: 'success',
    description:
      'Backed by an official inspection snapshot for this specific barrier only. Field conditions can change quickly during disasters.',
  },
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'ndma-main',
    title: 'National Disaster Management Authority (NDMA)',
    url: 'https://ndma.gov.in/',
    jurisdiction: 'National',
    ownerRole: 'NDMA (Ministry of Home Affairs)',
    category: 'Shelter Standards & Inclusive Relief',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'National guidelines on minimum standards of relief, inclusive evacuation, and emergency shelter preparedness.',
  },
  {
    id: 'ndmindia-mha',
    title: 'MHA Disaster Management Division (NDM India)',
    url: 'https://ndmindia.mha.gov.in/',
    jurisdiction: 'National',
    ownerRole: 'Ministry of Home Affairs',
    category: 'Disaster Management Framework',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Official Disaster Management Division portal for statutory frameworks and advisories.',
  },
  {
    id: 'sachet-ndma',
    title: 'SACHET — Common Alerting Protocol (CAP) Portal',
    url: 'https://sachet.ndma.gov.in/',
    jurisdiction: 'National',
    ownerRole: 'NDMA / State SDMAs',
    category: 'Official Alerts & Evacuation Notices',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 30,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Official geo-targeted disaster alert portal publishing verified warnings from NDMA, IMD, and SDMAs.',
  },
  {
    id: 'depwd-barrier-free',
    title: 'DEPwD — Creation of Barrier-Free Environment',
    url: 'https://depwd.gov.in/en/creation-of-barrier-free-environment/',
    jurisdiction: 'National',
    ownerRole: 'Department of Empowerment of Persons with Disabilities (MSJE)',
    category: 'Accessibility Standards',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Statutory reference on accessible ramps, toilets, signage, and barrier-free public facilities.',
  },
  {
    id: 'disability-affairs-main',
    title: 'DEPwD Official Portal (Disability Affairs)',
    url: 'https://disabilityaffairs.gov.in/',
    jurisdiction: 'National',
    ownerRole: 'Department of Empowerment of Persons with Disabilities',
    category: 'Disability Rights & Institutional Directory',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Official portal for statutory disability rights references and linked commissioner/accessibility resources.',
  },
  {
    id: 'osdma-shelters',
    title: 'Odisha SDMA (OSDMA) — Shelter Locations',
    url: 'https://www.osdma.org/shelter-locations/',
    jurisdiction: 'State — Odisha',
    ownerRole: 'Odisha State Disaster Management Authority',
    category: 'Designated Shelters',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Official state portal listing cyclone and flood shelter location references across Odisha districts.',
  },
  {
    id: 'ksdma-main',
    title: 'Kerala SDMA (KSDMA)',
    url: 'https://sdma.kerala.gov.in/',
    jurisdiction: 'State — Kerala',
    ownerRole: 'Kerala State Disaster Management Authority',
    category: 'State Disaster Management',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Official Kerala SDMA portal for state relief advisories, hazard alerts, and district coordination links.',
  },
  {
    id: 'asdma-main',
    title: 'Assam SDMA (ASDMA)',
    url: 'https://asdma.assam.gov.in/',
    jurisdiction: 'State — Assam',
    ownerRole: 'Assam State Disaster Management Authority',
    category: 'State Disaster Management',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Official Assam SDMA portal for flood preparedness advisories and official state updates.',
  },
  {
    id: 'janasunani-odisha',
    title: 'Odisha Jana Sunani Grievance Portal',
    url: 'https://janasunani.odisha.gov.in/',
    jurisdiction: 'State — Odisha',
    ownerRole: 'Government of Odisha',
    category: 'State Grievance Escalation',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Official Odisha public grievance portal for escalating unresolved local shelter barriers.',
  },
  {
    id: 'pgportal-cpgrams',
    title: 'CPGRAMS Public Grievance Portal',
    url: 'https://pgportal.gov.in/',
    jurisdiction: 'National',
    ownerRole: 'DARPG, Government of India',
    category: 'Escalation & Grievance Redressal',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Central public grievance redressal portal for escalating systemic accessibility barriers beyond local desks.',
  },
  {
    id: 'rtionline-main',
    title: 'RTI Online Portal',
    url: 'https://rtionline.gov.in/',
    jurisdiction: 'National',
    ownerRole: 'DoPT, Government of India',
    category: 'Inspection Record Requests',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Official portal for requesting copies of central public accessibility audit or inspection records (state bodies use state RTI portals).',
  },
  {
    id: 'india-gov-states',
    title: 'National Portal of India — States & UTs',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    jurisdiction: 'National',
    ownerRole: 'National Informatics Centre (NIC)',
    category: 'Official District & State Directory',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    status: 'active',
    dataKind: 'official_reference',
    summary:
      'Official directory for locating District Collector / DDMA, Municipal, and State Disability Commissioner portals.',
  },
  {
    id: 'archived-audit-checklist',
    title: 'Archived Relief Shelter Accessibility Checklist (stale reference demo)',
    url: 'https://ndma.gov.in/',
    jurisdiction: 'National',
    ownerRole: 'NDMA (archived snapshot reference)',
    category: 'Historical Reference (Stale)',
    lastVerifiedAt: '2026-03-15',
    freshnessSlaDays: 180,
    status: 'stale',
    dataKind: 'official_reference',
    summary:
      'Included deliberately to show stale-data detection when a linked source exceeds the 180-day review window.',
  },
  {
    id: 'district-feed-unavailable',
    title: 'Illustrative District Shelter Status Feed (unavailable demo)',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    jurisdiction: 'District (upstream feed demo)',
    ownerRole: 'District Disaster Management Authority (DDMA)',
    category: 'Upstream Status Feed',
    lastVerifiedAt: '2026-12-10',
    freshnessSlaDays: 7,
    status: 'unavailable',
    dataKind: 'illustrative_demo',
    summary:
      'Simulates an unreachable or temporarily offline district bulletin feed so users see fallback official portals.',
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    id: 'odisha',
    name: 'Odisha',
    districts: [
      { id: 'balasore', name: 'Balasore' },
    ],
    primaryAuthority: 'District Disaster Management Authority (DDMA), Balasore & local ULB/PRI shelter desk',
    stateAuthority: 'Odisha State Disaster Management Authority (OSDMA)',
    statePortalId: 'osdma-shelters',
    stateGrievancePortalId: 'janasunani-odisha',
    escalationNote:
      'Report physical/service barriers to the local shelter nodal desk first; escalate unresolved or contradictory cases to DDMA, OSDMA, or Jana Sunani. Do not assume timelines not published on the official portal.',
  },
  {
    id: 'kerala',
    name: 'Kerala',
    districts: [
      { id: 'wayanad', name: 'Wayanad' },
    ],
    primaryAuthority: 'District Disaster Management Authority (DDMA), Wayanad & Local Self-Government desk',
    stateAuthority: 'Kerala State Disaster Management Authority (KSDMA)',
    statePortalId: 'ksdma-main',
    stateGrievancePortalId: 'india-gov-states',
    escalationNote:
      'Route barrier documentation to the local relief camp nodal officer and DDMA; check KSDMA and official district portals for current escalation channels.',
  },
  {
    id: 'assam',
    name: 'Assam',
    districts: [
      { id: 'kamrup-metro', name: 'Kamrup Metropolitan' },
    ],
    primaryAuthority: 'District Disaster Management Authority (DDMA), Kamrup Metropolitan & ULB/circle desk',
    stateAuthority: 'Assam State Disaster Management Authority (ASDMA)',
    statePortalId: 'asdma-main',
    stateGrievancePortalId: 'india-gov-states',
    escalationNote:
      'Submit redacted barrier records to the circle/ULB desk and DDMA; escalate persistent barriers via ASDMA or official state portals listed on india.gov.in.',
  },
]);

export const SHELTERS = Object.freeze([
  {
    id: 'shl-balasore-w4',
    name: 'Ward 4 Multipurpose Cyclone Shelter',
    stateId: 'odisha',
    districtId: 'balasore',
    approximateZone: 'Ward 4 coastal relief zone',
    managingBody: 'Local ULB / PRI Shelter Committee under DDMA Balasore',
    designationStatus: 'Designated shelter (illustrative demo)',
    lastVerifiedAt: '2026-12-29',
    sourceIds: ['osdma-shelters', 'depwd-barrier-free', 'ndma-main'],
    dataKind: 'illustrative_demo',
  },
  {
    id: 'shl-balasore-w9',
    name: 'Ward 9 High School Flood Relief Block',
    stateId: 'odisha',
    districtId: 'balasore',
    approximateZone: 'Ward 9 north school zone',
    managingBody: 'Block Administration & DDMA Balasore',
    designationStatus: 'Designated shelter (illustrative demo)',
    lastVerifiedAt: '2026-12-18',
    sourceIds: ['osdma-shelters', 'archived-audit-checklist', 'janasunani-odisha'],
    dataKind: 'illustrative_demo',
  },
  {
    id: 'shl-wayanad-m2',
    name: 'Kalpetta Zone Community Relief Hall',
    stateId: 'kerala',
    districtId: 'wayanad',
    approximateZone: 'Central town municipal zone',
    managingBody: 'Local Self-Government Body & DDMA Wayanad',
    designationStatus: 'Designated shelter (illustrative demo)',
    lastVerifiedAt: '2026-12-28',
    sourceIds: ['ksdma-main', 'depwd-barrier-free', 'sachet-ndma'],
    dataKind: 'illustrative_demo',
  },
  {
    id: 'shl-kamrup-g6',
    name: 'Zone 6 Riverbank Flood Shelter',
    stateId: 'assam',
    districtId: 'kamrup-metro',
    approximateZone: 'Zone 6 east embankment band (~1 km)',
    managingBody: 'Circle Office & DDMA Kamrup Metropolitan',
    designationStatus: 'Designated shelter (illustrative demo)',
    lastVerifiedAt: '2026-12-10',
    sourceIds: ['asdma-main', 'district-feed-unavailable', 'pgportal-cpgrams'],
    dataKind: 'illustrative_demo',
  },
]);

export const SEED_AUDIT_REPORTS = Object.freeze([
  {
    id: 'rep-seed-001',
    referenceCode: 'DEMO-ESAB-1001',
    shelterId: 'shl-balasore-w4',
    barrierCategory: 'entrance_access',
    claimType: 'barrier_present',
    severity: 'critical_safety',
    sourceKind: 'unverified_report',
    reporterRole: 'Community volunteer',
    observedDate: '2026-12-28',
    locationPrecision: 'block_landmark',
    approximateArea: 'West entrance ramp side, Ward 4 shelter',
    summary: 'West entrance concrete ramp edge is cracked and blocked by sandbags preventing wheelchair entry.',
    evidenceNote: 'Observation note only; no photos containing residents uploaded.',
    sourceId: 'osdma-shelters',
    dataKind: 'illustrative_demo',
  },
  {
    id: 'rep-seed-002',
    referenceCode: 'DEMO-ESAB-1002',
    shelterId: 'shl-balasore-w4',
    barrierCategory: 'entrance_access',
    claimType: 'barrier_present',
    severity: 'critical_safety',
    sourceKind: 'unverified_report',
    reporterRole: 'Resident observer',
    observedDate: '2026-12-29',
    locationPrecision: 'block_landmark',
    approximateArea: 'West entrance ramp side, Ward 4 shelter',
    summary: 'West entrance ramp edge is cracked and blocked by sandbags stopping wheelchair access.',
    evidenceNote: 'Second similar report demonstrating duplicate-cluster grouping.',
    sourceId: 'osdma-shelters',
    dataKind: 'illustrative_demo',
  },
  {
    id: 'rep-seed-003',
    referenceCode: 'DEMO-ESAB-1003',
    shelterId: 'shl-balasore-w4',
    barrierCategory: 'accessible_sanitation',
    claimType: 'barrier_present',
    severity: 'high_exclusion',
    sourceKind: 'unverified_report',
    reporterRole: 'Accessibility auditor (volunteer)',
    observedDate: '2026-12-28',
    locationPrecision: 'ward_zone',
    approximateArea: 'Ward 4 ground-floor sanitation block',
    summary: 'Ground-floor accessible toilet door was locked and grab rail appeared loose during walkthrough.',
    evidenceNote: 'No personal details recorded.',
    sourceId: 'depwd-barrier-free',
    dataKind: 'illustrative_demo',
  },
  {
    id: 'rep-seed-004',
    referenceCode: 'DEMO-ESAB-1004',
    shelterId: 'shl-balasore-w4',
    barrierCategory: 'accessible_sanitation',
    claimType: 'barrier_resolved',
    severity: 'unknown',
    sourceKind: 'unverified_report',
    reporterRole: 'Local committee member (unverified post)',
    observedDate: '2026-12-29',
    locationPrecision: 'ward_zone',
    approximateArea: 'Ward 4 ground-floor sanitation block',
    summary: 'Reported informally that ground-floor accessible toilet was unlocked and available after cleaning.',
    evidenceNote: 'No official inspection memo attached; kept separate as contradictory claim.',
    sourceId: 'osdma-shelters',
    dataKind: 'illustrative_demo',
  },
  {
    id: 'rep-seed-005',
    referenceCode: 'DEMO-OFF-2001',
    shelterId: 'shl-balasore-w4',
    barrierCategory: 'communication_support',
    claimType: 'barrier_present',
    severity: 'high_exclusion',
    sourceKind: 'official_authority_inspection',
    reporterRole: 'Official inspection snapshot (illustrative)',
    observedDate: '2026-12-29',
    locationPrecision: 'ward_zone',
    approximateArea: 'Ward 4 main assembly hall',
    summary: 'Pre-cyclone official checklist notes visual alert display board and ISL roster are pending installation.',
    evidenceNote: 'Tagged official_authority_inspection (demo) to show separation from unverified reports.',
    sourceId: 'ndma-main',
    dataKind: 'official_authority_inspection',
  },
  {
    id: 'rep-seed-006',
    referenceCode: 'DEMO-ESAB-1005',
    shelterId: 'shl-wayanad-m2',
    barrierCategory: 'entrance_access',
    claimType: 'no_barrier_observed',
    severity: 'unknown',
    sourceKind: 'unverified_report',
    reporterRole: 'Resident self-report',
    observedDate: '2026-12-28',
    locationPrecision: 'ward_zone',
    approximateArea: 'Central town municipal zone',
    summary: 'Visitor reported front porch looked flat and easy to enter with a walker on a dry afternoon.',
    evidenceNote: 'Single self-report: must NEVER certify shelter as accessible.',
    sourceId: 'ksdma-main',
    dataKind: 'illustrative_demo',
  },
  {
    id: 'rep-seed-007',
    referenceCode: 'DEMO-ESAB-1006',
    shelterId: 'shl-balasore-w9',
    barrierCategory: 'power_assistive_support',
    claimType: 'barrier_present',
    severity: 'high_exclusion',
    sourceKind: 'unverified_report',
    reporterRole: 'Community volunteer',
    observedDate: '2026-12-12',
    locationPrecision: 'ward_zone',
    approximateArea: 'Ward 9 north school zone',
    summary: 'No labelled backup socket area found for charging hearing aids or powered mobility batteries.',
    evidenceNote: 'Older than 7-day window — demonstrates stale unverified report badge.',
    sourceId: 'archived-audit-checklist',
    dataKind: 'illustrative_demo',
  },
  {
    id: 'rep-seed-008',
    referenceCode: 'DEMO-ESAB-1007',
    shelterId: 'shl-kamrup-g6',
    barrierCategory: 'evacuation_transport',
    claimType: 'barrier_worsened',
    severity: 'critical_safety',
    sourceKind: 'unverified_report',
    reporterRole: 'Volunteer coordinator',
    observedDate: '2026-12-27',
    locationPrecision: 'coarse_grid',
    approximateArea: 'Zone 6 east embankment band (~1 km)',
    summary: 'Approach road mud rutting blocked level ambulance and wheelchair drop-off near embankment gate.',
    evidenceNote: 'Linked upstream district feed is unavailable; route via official SDMA / CPGRAMS fallback.',
    sourceId: 'district-feed-unavailable',
    dataKind: 'illustrative_demo',
  },
]);

export const EVIDENCE_PRIVACY_RULES = Object.freeze([
  {
    id: 'no-people-ids',
    heading: 'Do not capture people or personal IDs',
    guidance: 'Avoid faces of evacuees, minors, medical patients, Aadhaar/UDID/ration cards, vehicle plates, or signed registers.',
  },
  {
    id: 'strip-metadata',
    heading: 'Strip photo and audio metadata before sharing externally',
    guidance: 'If attaching photos directly to an official government portal, remove EXIF GPS location and device identifiers first.',
  },
  {
    id: 'approximate-only',
    heading: 'Use approximate public location only',
    guidance: 'Describe the shelter ward, block, or public entrance side (for example, "West ramp side"). Exact coordinates and home/flat numbers are redacted automatically.',
  },
  {
    id: 'no-uploads-here',
    heading: 'No files are uploaded by this tool',
    guidance: 'Civic Help Setu stores only redacted text notes locally in your browser. It never transmits photos, audio, or personal data to any server.',
  },
  {
    id: 'safety-first',
    heading: 'Personal safety comes first',
    guidance: 'During active hazards, do not enter unsafe structures just to document a barrier. Prioritize safe evacuation and emergency alerts via SACHET.',
  },
]);

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'Unverified report',
    definition: 'An observation submitted by a resident, volunteer, or committee member that has not yet been confirmed by an official authority inspection.',
  },
  {
    term: 'Duplicate cluster',
    definition: 'Two or more very similar reports describing the same shelter, barrier, and location band. They are grouped so one issue is not wrongly counted as independent proof.',
  },
  {
    term: 'Contradictory report',
    definition: 'Reports that disagree on the same shelter barrier (for example, one says the accessible toilet is locked while another says it is open). Both remain visible until verified officially.',
  },
  {
    term: 'Approximate location',
    definition: 'A general public area label such as a ward, zone, or shelter entrance side instead of exact GPS coordinates or a home address.',
  },
  {
    term: 'Local-only tracking reference',
    definition: 'A code starting with LOCAL-ESAB- created on your device to track your notes. It is NOT an official government docket or complaint number.',
  },
  {
    term: 'Accessibility certification',
    definition: 'A formal assessment by an authorized public body. A single self-report — or this tool — can never certify a shelter as accessible.',
  },
]);
