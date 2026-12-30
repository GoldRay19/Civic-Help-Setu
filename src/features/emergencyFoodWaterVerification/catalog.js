/**
 * Official sources, jurisdictions, illustrative emergency food/water distribution
 * records, illustrative review-queue reports, citizen steps, and plain-language
 * glossary for the Emergency Food and Drinking-Water Distribution Verification
 * Directory (#8040).
 *
 * IMPORTANT:
 * - Official source records (`dataKind: 'official_reference'`) point only to
 *   genuine public government / statutory portals with no invented phone numbers,
 *   emails, or personal contacts.
 * - Distribution points and seed reports (`dataKind: 'illustrative_demo'`) use
 *   generic ward-level descriptions strictly for framework demonstration and
 *   automated verification — never live availability during an actual disaster.
 */

export const DIRECTORY_META = {
  referenceTimestamp: '2026-12-30T11:30:00+05:30',
  referenceDate: '2026-12-30',
  pointAgingAfterHours: 24,
  pointStaleAfterHours: 48,
  policyStaleAfterDays: 180,
  disclaimer:
    'Sample distribution points and review-queue items on this page are illustrative demonstrations, NOT live disaster food or drinking-water availability. Always verify active locations, timings, and potable-water safety through official SACHET, State/District Disaster Management Authority (SDMA/DDMA), or municipal advisories before travelling.',
};

export const DATA_KIND_LABELS = {
  official_reference: 'Official government source',
  illustrative_demo: 'Illustrative sample (not live status)',
};

export const SERVICE_TYPE_LABELS = {
  food_distribution: 'Emergency food distribution',
  community_kitchen: 'Community kitchen',
  drinking_water: 'Drinking-water support',
  combined_relief_hub: 'Combined food & drinking-water hub',
};

export const RECORD_STATUS_META = {
  verified: {
    label: 'Officially announced (sample)',
    tone: 'success',
    symbol: '✓',
    countsAsConfirmed: true,
    description:
      'Matches the latest cited official notice in this sample dataset within the confirmation window.',
  },
  stale: {
    label: 'Stale — re-verification needed',
    tone: 'warning',
    symbol: '⏱',
    countsAsConfirmed: false,
    description:
      'Last confirmation is older than the 48-hour emergency food/water freshness window. Do not rely on it without checking official updates.',
  },
  conflicting: {
    label: 'Conflicting notices — hold travel',
    tone: 'danger',
    symbol: '⚠',
    countsAsConfirmed: false,
    description:
      'Two official notices or official updates disagree on open status, service window, or location.',
  },
  incomplete: {
    label: 'Incomplete official details',
    tone: 'warning',
    symbol: '◌',
    countsAsConfirmed: false,
    description:
      'Provider announced the point, but service window, accessibility, or eligibility details are missing.',
  },
  unavailable: {
    label: 'Official source unavailable',
    tone: 'neutral',
    symbol: '⊘',
    countsAsConfirmed: false,
    description:
      'Upstream official bulletin could not be retrieved or verified at the last check. Use fallback official portals.',
  },
  superseded: {
    label: 'Superseded — moved or closed',
    tone: 'neutral',
    symbol: '↪',
    countsAsConfirmed: false,
    description:
      'Replaced by a newer official notice pointing to a relocated or updated site.',
  },
};

export const REPORT_TYPE_LABELS = {
  closed: 'Reported closed or paused',
  inaccessible: 'Inaccessible (barrier / flooding / no ramp)',
  timing_changed: 'Timing appears changed',
  water_depleted: 'Drinking water empty or advisory issue',
  provider_mismatch: 'Provider or eligibility mismatch',
  reopened_claim: 'Claims reopened (unverified)',
};

export const QUEUE_STATUS_META = {
  pending_review: {
    label: 'Pending review (unverified)',
    tone: 'warning',
  },
  needs_field_check: {
    label: 'Needs official field check',
    tone: 'info',
  },
  escalated_to_authority: {
    label: 'Prepared for DDMA / utility hand-off',
    tone: 'danger',
  },
  dismissed: {
    label: 'Dismissed (local note)',
    tone: 'neutral',
  },
};

export const OFFICIAL_SOURCES = [
  {
    id: 'ndma-main',
    title: 'National Disaster Management Authority (NDMA)',
    url: 'https://ndma.gov.in/',
    jurisdiction: 'National',
    owner: 'NDMA, Government of India',
    updateCadence: 'Reviewed every 180 days or upon guideline updates',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'National disaster relief guidelines, minimum standards for food, water, and relief camps.',
  },
  {
    id: 'sachet-ndma',
    title: 'SACHET — Common Alerting Protocol (CAP) Portal',
    url: 'https://sachet.ndma.gov.in/',
    jurisdiction: 'National',
    owner: 'NDMA / Integrated Alert System',
    updateCadence: 'Real-time official disaster alerts during active events',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Authoritative geo-targeted emergency alerts issued by authorised state and national agencies.',
  },
  {
    id: 'ndmindia-mha',
    title: 'MHA Disaster Management Division (NDM India)',
    url: 'https://ndmindia.mha.gov.in/',
    jurisdiction: 'National',
    owner: 'Ministry of Home Affairs',
    updateCadence: 'Daily situation reports during emergencies; periodic policy updates',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'National situation reports and emergency response coordination notices.',
  },
  {
    id: 'ndrf-main',
    title: 'National Disaster Response Force (NDRF)',
    url: 'https://ndrf.gov.in/',
    jurisdiction: 'National',
    owner: 'NDRF, Ministry of Home Affairs',
    updateCadence: 'Periodic advisories and deployment updates',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Public safety advisories and response coordination guidance.',
  },
  {
    id: 'nfsa-gov',
    title: 'National Food Security Portal (NFSA / DFPD)',
    url: 'https://nfsa.gov.in/',
    jurisdiction: 'National',
    owner: 'Department of Food and Public Distribution',
    updateCadence: 'Reviewed every 180 days or upon PDS notification changes',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Public Distribution System (PDS) policy, ration portability, and food-grain entitlement references.',
  },
  {
    id: 'jalshakti-jjm',
    title: 'Jal Jeevan Mission — Drinking Water Portal',
    url: 'https://jaljeevanmission.gov.in/',
    jurisdiction: 'National',
    owner: 'Department of Drinking Water & Sanitation, Ministry of Jal Shakti',
    updateCadence: 'Reviewed every 180 days or upon quality-norm updates',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Potable drinking-water supply frameworks, testing programmes, and rural water governance.',
  },
  {
    id: 'fssai-main',
    title: 'Food Safety and Standards Authority of India (FSSAI)',
    url: 'https://www.fssai.gov.in/',
    jurisdiction: 'National',
    owner: 'FSSAI, Ministry of Health & Family Welfare',
    updateCadence: 'Reviewed every 180 days',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Safe food handling, hygiene, and emergency water/food safety advisories.',
  },
  {
    id: 'depwd-accessibility',
    title: 'DEPwD — Barrier-Free Environment Guidelines',
    url: 'https://depwd.gov.in/en/creation-of-barrier-free-environment/',
    jurisdiction: 'National',
    owner: 'Dept. of Empowerment of Persons with Disabilities',
    updateCadence: 'Reviewed every 180 days',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Step-free access, ramps, accessible counters, and inclusive public service norms.',
  },
  {
    id: 'osdma-main',
    title: 'Odisha State Disaster Management Authority (OSDMA)',
    url: 'https://www.osdma.org/emergency-contacts/',
    jurisdiction: 'State — Odisha',
    owner: 'OSDMA, Government of Odisha',
    updateCadence: 'Updated by state EOC during cyclones/floods; 180-day link audit',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'State emergency operation centre links, relief directives, and district contact portals.',
  },
  {
    id: 'ksdma-main',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    url: 'https://sdma.kerala.gov.in/',
    jurisdiction: 'State — Kerala',
    owner: 'KSDMA, Government of Kerala',
    updateCadence: 'Updated by state EOC during active warnings; 180-day link audit',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'State disaster relief notices, community kitchen advisories, and district control room portals.',
  },
  {
    id: 'asdma-main',
    title: 'Assam State Disaster Management Authority (ASDMA)',
    url: 'https://asdma.assam.gov.in/',
    jurisdiction: 'State — Assam',
    owner: 'ASDMA, Government of Assam',
    updateCadence: 'Updated daily during monsoon floods; 180-day link audit',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Flood relief bulletins, ration distribution announcements, and district EOC links.',
  },
  {
    id: 'cpgrams-main',
    title: 'CPGRAMS Public Grievance Portal',
    url: 'https://pgportal.gov.in/',
    jurisdiction: 'National',
    owner: 'DARPG, Government of India',
    updateCadence: 'Official grievance intake portal; 180-day link audit',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Escalation portal when relief access, potable water, or food distribution issues persist.',
  },
  {
    id: 'india-gov-states',
    title: 'National Portal of India — States & UTs Directory',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    jurisdiction: 'National',
    owner: 'NIC, Government of India',
    updateCadence: 'Reviewed every 180 days',
    lastVerifiedAt: '2026-12-27',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Official directory to locate district administration and municipal websites.',
  },
  {
    id: 'archived-relief-ration-norms',
    title: 'Archived Emergency Food & Water Standards Notice (stale demo)',
    url: 'https://ndma.gov.in/',
    jurisdiction: 'National',
    owner: 'NDMA (demonstration stale-link audit record)',
    updateCadence: 'Annual archival audit (intentionally dated old to demonstrate stale detection)',
    lastVerifiedAt: '2026-03-10',
    freshnessSlaDays: 180,
    dataKind: 'official_reference',
    scope: 'Demonstrates automatic stale-source propagation when a linked policy reference expires.',
  },
];

export const STATE_PROFILES = [
  {
    id: 'odisha',
    name: 'Odisha',
    sdmaSourceId: 'osdma-main',
    authorityNote:
      'Relief kitchens, dry-ration distribution, and water tanker deployment are announced by District Collectors / DEOC and municipal bodies.',
    districts: [
      { id: 'balasore', name: 'Balasore', eocLabel: 'Balasore DEOC (verify on OSDMA portal)' },
      { id: 'puri', name: 'Puri', eocLabel: 'Puri DEOC (verify on OSDMA portal)' },
    ],
  },
  {
    id: 'kerala',
    name: 'Kerala',
    sdmaSourceId: 'ksdma-main',
    authorityNote:
      'Community kitchens and emergency drinking-water tankers are coordinated via local self-governments (LSGD), DDMA, and Civil Supplies advisories.',
    districts: [
      { id: 'wayanad', name: 'Wayanad', eocLabel: 'Wayanad DEOC (verify on KSDMA portal)' },
      { id: 'ernakulam', name: 'Ernakulam', eocLabel: 'Ernakulam DEOC (verify on KSDMA portal)' },
    ],
  },
  {
    id: 'assam',
    name: 'Assam',
    sdmaSourceId: 'asdma-main',
    authorityNote:
      'Flood relief distribution points and potable water support are published in ASDMA daily bulletins and district circle office orders.',
    districts: [
      { id: 'kamrup-metro', name: 'Kamrup Metropolitan', eocLabel: 'Kamrup Metro DEOC (verify on ASDMA portal)' },
      { id: 'dibrugarh', name: 'Dibrugarh', eocLabel: 'Dibrugarh DEOC (verify on ASDMA portal)' },
    ],
  },
];

export const DEPARTMENTS = [
  {
    id: 'ddma-revenue',
    shortLabel: 'SDMA / DDMA Relief Wing',
    responsibility: 'Notifies emergency food distribution centres, relief kitchens, and relocation notices.',
  },
  {
    id: 'civil-supplies',
    shortLabel: 'Civil Supplies / PDS',
    responsibility: 'Coordinates dry-ration packets, temporary PDS distribution rules, and stock advisories.',
  },
  {
    id: 'water-utility',
    shortLabel: 'PHED / Municipal Water Utility',
    responsibility: 'Operates potable-water tankers, chlorination checks, and emergency drinking-water points.',
  },
  {
    id: 'lsgd-municipal',
    shortLabel: 'Municipal / Local Body',
    responsibility: 'Supports community kitchens, site accessibility ramps, and sanitation around food queues.',
  },
];

export const DISTRIBUTION_POINTS = [
  {
    id: 'pt-bls-kitchen-01',
    name: 'Ward 4 Municipal Relief Kitchen (Sample)',
    serviceType: 'community_kitchen',
    providerName: 'Municipal Relief Wing (announced via DDMA)',
    providerType: 'Government / Local Body',
    stateId: 'odisha',
    districtId: 'balasore',
    departmentId: 'lsgd-municipal',
    wardLabel: 'Ward 4 Community Hall Precinct (general area)',
    jurisdiction: 'Odisha / Balasore',
    status: 'verified',
    dataKind: 'illustrative_demo',
    noticeVersion: 'Notice v3',
    lastConfirmedAt: '2026-12-30T09:15:00+05:30',
    lastVerifiedAt: '2026-12-30',
    serviceWindow: '07:30–10:30, 12:30–15:30, 18:30–20:30',
    scheduleChanges: [
      {
        changedAt: '2026-12-30T07:00:00+05:30',
        previousWindow: '08:00–10:00, 13:00–15:00, 19:00–20:30',
        updatedWindow: '07:30–10:30, 12:30–15:30, 18:30–20:30',
        reason: 'Extended hot-meal window announced for waterlogging access delays.',
        sourceId: 'osdma-main',
      },
    ],
    accessibility: {
      stepFreeAccess: 'yes',
      accessibleCounter: 'yes',
      priorityQueue: 'yes',
      seatingAvailable: 'yes',
      notes: 'Temporary ramped entry and shaded priority seating for older adults and persons with disabilities.',
    },
    eligibility: {
      summary: 'Open to all affected residents; no ration card or ID document required for cooked meals.',
      idRequired: 'no',
      specialNotes: 'Household dry-ration kits are distributed separately at Civil Supplies points.',
    },
    waterSafety: {
      drinkingWaterOnSite: 'yes',
      qualityCheckStatus: 'Municipal chlorine-check logged with morning batch (sample note)',
    },
    conflictSummary: '',
    sourceIds: ['osdma-main', 'sachet-ndma', 'fssai-main'],
  },
  {
    id: 'pt-bls-water-02',
    name: 'Ward 7 Elevated Tanker Drinking-Water Point (Sample)',
    serviceType: 'drinking_water',
    providerName: 'Municipal Water Utility / PHED',
    providerType: 'Public Water Utility',
    stateId: 'odisha',
    districtId: 'balasore',
    departmentId: 'water-utility',
    wardLabel: 'Ward 7 Public Ground Gate (general area)',
    jurisdiction: 'Odisha / Balasore',
    status: 'verified',
    dataKind: 'illustrative_demo',
    noticeVersion: 'Notice v2',
    lastConfirmedAt: '2026-12-30T08:00:00+05:30',
    lastVerifiedAt: '2026-12-30',
    serviceWindow: '06:30–11:00, 16:00–19:30',
    scheduleChanges: [],
    accessibility: {
      stepFreeAccess: 'yes',
      accessibleCounter: 'partial',
      priorityQueue: 'yes',
      seatingAvailable: 'no',
      notes: 'Paved kerb access; volunteers assist with lifting 5L–10L containers on request.',
    },
    eligibility: {
      summary: 'Public emergency drinking water — no registration, fee, or ID required.',
      idRequired: 'no',
      specialNotes: 'Bring clean covered containers where possible; boil advisory applies only if officially notified.',
    },
    waterSafety: {
      drinkingWaterOnSite: 'yes',
      qualityCheckStatus: 'Chlorination checked before morning dispatch (sample)',
    },
    conflictSummary: '',
    sourceIds: ['osdma-main', 'jalshakti-jjm', 'sachet-ndma'],
  },
  {
    id: 'pt-wyd-hub-03',
    name: 'Block Relief Food & Water Hub — Zone B (Sample)',
    serviceType: 'combined_relief_hub',
    providerName: 'District Civil Supplies & LSGD Joint Team',
    providerType: 'Government Joint Relief Team',
    stateId: 'kerala',
    districtId: 'wayanad',
    departmentId: 'civil-supplies',
    wardLabel: 'Zone B School Courtyard (general area)',
    jurisdiction: 'Kerala / Wayanad',
    status: 'conflicting',
    dataKind: 'illustrative_demo',
    noticeVersion: 'Notice v4 vs v5',
    lastConfirmedAt: '2026-12-29T18:00:00+05:30',
    lastVerifiedAt: '2026-12-29',
    serviceWindow: 'Conflicting: 08:00–17:00 (Notice v4) vs 10:00–15:00 (Notice v5)',
    scheduleChanges: [
      {
        changedAt: '2026-12-29T16:30:00+05:30',
        previousWindow: '08:00–17:00',
        updatedWindow: '10:00–15:00 (contested by older district memo)',
        reason: 'Two official bulletins published different closing hours and water-refill windows.',
        sourceId: 'ksdma-main',
      },
    ],
    accessibility: {
      stepFreeAccess: 'partial',
      accessibleCounter: 'unknown',
      priorityQueue: 'yes',
      seatingAvailable: 'yes',
      notes: 'Main gate ramp exists; secondary afternoon entrance reports steps.',
    },
    eligibility: {
      summary: 'Cooked meals: open to all affected persons. Dry-ration kits: check official ward relief-list announcement.',
      idRequired: 'verify',
      specialNotes: 'Do not assume kit eligibility without confirming the latest DDMA order.',
    },
    waterSafety: {
      drinkingWaterOnSite: 'yes',
      qualityCheckStatus: 'Conflicting refill schedule — verify potable status before relying on afternoon tank.',
    },
    conflictSummary:
      'Official Notice v4 lists 08:00–17:00 continuous distribution while Notice v5 lists 10:00–15:00 only. Do not treat afternoon availability as confirmed until reconciled.',
    sourceIds: ['ksdma-main', 'nfsa-gov', 'depwd-accessibility'],
  },
  {
    id: 'pt-kmr-food-04',
    name: 'East Circle Dry-Ration Distribution Desk (Sample)',
    serviceType: 'food_distribution',
    providerName: 'District Food & Civil Supplies Office',
    providerType: 'Civil Supplies / PDS',
    stateId: 'assam',
    districtId: 'kamrup-metro',
    departmentId: 'civil-supplies',
    wardLabel: 'East Circle Relief Depot (general area)',
    jurisdiction: 'Assam / Kamrup Metropolitan',
    status: 'stale',
    dataKind: 'illustrative_demo',
    noticeVersion: 'Notice v1',
    lastConfirmedAt: '2026-12-26T10:00:00+05:30',
    lastVerifiedAt: '2026-12-26',
    serviceWindow: '09:30–16:00 (last confirmed >96h ago)',
    scheduleChanges: [],
    accessibility: {
      stepFreeAccess: 'unknown',
      accessibleCounter: 'unknown',
      priorityQueue: 'unknown',
      seatingAvailable: 'unknown',
      notes: 'No recent accessibility update attached to the 26 Dec notice.',
    },
    eligibility: {
      summary: 'Declared flood-affected households per district relief bulletin; confirm current batch rules.',
      idRequired: 'verify',
      specialNotes: 'Freshness window expired — confirm whether depot is still active or relocated.',
    },
    waterSafety: {
      drinkingWaterOnSite: 'unknown',
      qualityCheckStatus: 'Not published in latest notice.',
    },
    conflictSummary: '',
    sourceIds: ['asdma-main', 'archived-relief-ration-norms'],
  },
  {
    id: 'pt-pur-water-05',
    name: 'Coastal Ward 2 Mobile Potable-Water Standpost (Sample)',
    serviceType: 'drinking_water',
    providerName: 'District Water Supply Taskforce',
    providerType: 'Public Water Utility',
    stateId: 'odisha',
    districtId: 'puri',
    departmentId: 'water-utility',
    wardLabel: 'Ward 2 Bus Stand Approach (general area)',
    jurisdiction: 'Odisha / Puri',
    status: 'incomplete',
    dataKind: 'illustrative_demo',
    noticeVersion: 'Notice v1 (partial)',
    lastConfirmedAt: '2026-12-30T06:00:00+05:30',
    lastVerifiedAt: '2026-12-30',
    serviceWindow: 'Not published — confirm tanker slot with utility notice',
    scheduleChanges: [],
    accessibility: {
      stepFreeAccess: 'unknown',
      accessibleCounter: 'no',
      priorityQueue: 'unknown',
      seatingAvailable: 'no',
      notes: 'Exact parking kerb and container-lift support details are not yet published.',
    },
    eligibility: {
      summary: 'Emergency drinking water (official notice omits refill cap details).',
      idRequired: 'no',
      specialNotes: 'Verify timing and water testing status before sending vulnerable household members alone.',
    },
    waterSafety: {
      drinkingWaterOnSite: 'yes',
      qualityCheckStatus: 'Testing log timestamp missing from bulletin.',
    },
    conflictSummary: '',
    sourceIds: ['osdma-main', 'jalshakti-jjm'],
  },
  {
    id: 'pt-ekm-kitchen-06',
    name: 'Riverfront Community Kitchen — South Annex (Sample)',
    serviceType: 'community_kitchen',
    providerName: 'Local Body Relief Committee',
    providerType: 'Government / Local Body',
    stateId: 'kerala',
    districtId: 'ernakulam',
    departmentId: 'lsgd-municipal',
    wardLabel: 'South Annex Municipal Yard (general area)',
    jurisdiction: 'Kerala / Ernakulam',
    status: 'unavailable',
    dataKind: 'illustrative_demo',
    noticeVersion: 'Feed unreachable',
    lastConfirmedAt: '',
    lastVerifiedAt: '',
    serviceWindow: 'Unavailable — upstream official bulletin could not be retrieved',
    scheduleChanges: [],
    accessibility: {
      stepFreeAccess: 'unknown',
      accessibleCounter: 'unknown',
      priorityQueue: 'unknown',
      seatingAvailable: 'unknown',
      notes: 'Source feed offline during last check; accessibility cannot be confirmed.',
    },
    eligibility: {
      summary: 'Unavailable — check KSDMA or municipal portal directly before travelling.',
      idRequired: 'verify',
      specialNotes: 'Do not assume open or closed based on an unavailable feed.',
    },
    waterSafety: {
      drinkingWaterOnSite: 'unknown',
      qualityCheckStatus: 'Source feed unavailable.',
    },
    conflictSummary: '',
    sourceIds: ['ksdma-main', 'sachet-ndma'],
  },
  {
    id: 'pt-dbr-hub-07',
    name: 'Old Ferry Road Relief Ration Point (Relocated Sample)',
    serviceType: 'food_distribution',
    providerName: 'District Relief Wing (former location)',
    providerType: 'Government / DDMA',
    stateId: 'assam',
    districtId: 'dibrugarh',
    departmentId: 'ddma-revenue',
    wardLabel: 'Old Ferry Road Shed (general area — closed)',
    jurisdiction: 'Assam / Dibrugarh',
    status: 'superseded',
    supersededById: 'pt-bls-kitchen-01',
    dataKind: 'illustrative_demo',
    noticeVersion: 'Notice v1 (superseded)',
    lastConfirmedAt: '2026-12-27T12:00:00+05:30',
    lastVerifiedAt: '2026-12-27',
    serviceWindow: 'Closed / relocated — see replacement notice',
    scheduleChanges: [
      {
        changedAt: '2026-12-28T11:00:00+05:30',
        previousWindow: '08:00–14:00',
        updatedWindow: 'Closed — operations shifted to higher-ground relief precinct',
        reason: 'Access road inundated; relocated to safer precinct per district order.',
        sourceId: 'asdma-main',
      },
    ],
    accessibility: {
      stepFreeAccess: 'no',
      accessibleCounter: 'no',
      priorityQueue: 'no',
      seatingAvailable: 'no',
      notes: 'Approach road flooded; do not travel to this superseded location.',
    },
    eligibility: {
      summary: 'No longer serving at this address. Check latest official DDMA bulletin.',
      idRequired: 'verify',
      specialNotes: 'Kept visible only to prevent wasted journeys to an outdated address.',
    },
    waterSafety: {
      drinkingWaterOnSite: 'no',
      qualityCheckStatus: 'Site closed.',
    },
    conflictSummary: '',
    sourceIds: ['asdma-main', 'ndmindia-mha'],
  },
];

/**
 * Seed illustrative reports inside the Review Queue.
 * None of these are allowed to appear as confirmed availability.
 */
export const SEED_REVIEW_REPORTS = [
  {
    id: 'rev-seed-001',
    pointId: 'pt-bls-kitchen-01',
    pointName: 'Ward 4 Municipal Relief Kitchen (Sample)',
    reportType: 'closed',
    queueStatus: 'pending_review',
    observedAt: '2026-12-30T10:45:00+05:30',
    summary:
      'Sample report: Gate shutter was down around 10:45 after breakfast batch cleared; volunteer note unclear whether afternoon meal will resume.',
    accessibilityImpact: 'No shelter/shade outside gate while waiting.',
    evidenceUrl: '',
    referenceIdMasked: '••••1045',
    dataKind: 'illustrative_demo',
    verifiedByAuthority: false,
  },
  {
    id: 'rev-seed-002',
    pointId: 'pt-bls-kitchen-01',
    pointName: 'Ward 4 Municipal Relief Kitchen (Sample)',
    reportType: 'reopened_claim',
    queueStatus: 'pending_review',
    observedAt: '2026-12-30T11:05:00+05:30',
    summary:
      'Sample opposing report: Says prep staff arrived and lunch may open at 12:30. Kept unverified — conflicting with closed report until official notice confirms.',
    accessibilityImpact: 'Ramp entrance clear at 11:05 (unverified report).',
    evidenceUrl: '',
    referenceIdMasked: '••••1105',
    dataKind: 'illustrative_demo',
    verifiedByAuthority: false,
  },
  {
    id: 'rev-seed-003',
    pointId: 'pt-bls-water-02',
    pointName: 'Ward 7 Elevated Tanker Drinking-Water Point (Sample)',
    reportType: 'inaccessible',
    queueStatus: 'needs_field_check',
    observedAt: '2026-12-30T09:50:00+05:30',
    summary:
      'Sample report: Temporary trenching cones block wheelchair approach at the south kerb near tanker hose.',
    accessibilityImpact: 'Blocks step-free route until cones are shifted.',
    evidenceUrl: '',
    referenceIdMasked: '••••0950',
    dataKind: 'illustrative_demo',
    verifiedByAuthority: false,
  },
  {
    id: 'rev-seed-004',
    pointId: 'pt-wyd-hub-03',
    pointName: 'Block Relief Food & Water Hub — Zone B (Sample)',
    reportType: 'timing_changed',
    queueStatus: 'escalated_to_authority',
    observedAt: '2026-12-30T08:30:00+05:30',
    summary:
      'Sample report: Chalkboard outside gate shows 10:00–15:00 instead of 08:00–17:00 listed on earlier notice.',
    accessibilityImpact: 'Morning visitors waiting without drinking-water tap.',
    evidenceUrl: '',
    referenceIdMasked: '••••0830',
    dataKind: 'illustrative_demo',
    verifiedByAuthority: false,
  },
];

export const CITIZEN_STEPS = [
  {
    step: 1,
    title: 'Check official alerts first',
    detail:
      'Confirm active emergency notices on SACHET (sachet.ndma.gov.in) or your State/District Disaster Management Authority portal before travelling.',
  },
  {
    step: 2,
    title: 'Check last confirmation time and conflict warnings',
    detail:
      'Skip points flagged as stale (>48 hours), conflicting, unavailable, or superseded unless confirmed by an official bulletin.',
  },
  {
    step: 3,
    title: 'Save a low-bandwidth copy offline',
    detail:
      'Download the plain-text (.txt) or CSV list before mobile data drops. These files avoid heavy scripts, maps, and images.',
  },
  {
    step: 4,
    title: 'Verify accessibility and drinking-water safety notes',
    detail:
      'Look for step-free entry, priority queues, container-lift help, and any official boil-water or chlorination advisories.',
  },
  {
    step: 5,
    title: 'Report closures or barriers responsibly',
    detail:
      'Use the Review Queue to log closed or inaccessible points without sharing resident names, phone numbers, ration card numbers, or private addresses. Reports remain unverified until confirmed by an official source.',
  },
];

export const PLAIN_LANGUAGE_GLOSSARY = [
  {
    term: 'Officially announced (sample)',
    meaning:
      'In this demonstration directory, the record matches the cited official notice within the 48-hour window. Always check live DDMA/SACHET updates in a real emergency.',
  },
  {
    term: 'Stale data',
    meaning:
      'The last confirmation is older than 48 hours for a distribution point (or older than 180 days for a linked statutory reference). Treat availability as uncertain.',
  },
  {
    term: 'Conflicting reports',
    meaning:
      'Either two official notices disagree on timings/location, or unverified reports contradict an official open notice (or each other). Never treat conflicts as confirmed open.',
  },
  {
    term: 'Review queue (unverified)',
    meaning:
      'A holding list for reports of closures, barriers, changed timings, or empty water tankers. Items here are NEVER shown as confirmed availability.',
  },
  {
    term: 'Low-bandwidth download',
    meaning:
      'Compact text (.txt), CSV, or JSON files with zero images or tracking scripts so they open quickly on slow connections or print cleanly.',
  },
  {
    term: 'Data minimisation',
    meaning:
      'Personal names, phone numbers, ration/UDID/ABHA numbers, emails, OTPs, and exact GPS coordinates are automatically masked before local save or export.',
  },
];
