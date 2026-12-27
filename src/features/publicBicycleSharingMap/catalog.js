/**
 * @file catalog.js
 * @description Source-provenance catalog for Public Bicycle Sharing Dock Availability
 * and Safety Defect Reporting Map (#6108).
 *
 * STRICT PROVENANCE RULES:
 * 1. `dataKind: 'official_reference'` holds ONLY verified top-level official portals
 *    without fabricated fees, deadlines, phone numbers, emails, or live bike counts.
 * 2. `dataKind: 'illustrative_demo'` holds synthetic example docks, sample rule states
 *    (superseded, stale, conflicting, incomplete, unavailable), and redacted demo
 *    defect notes to exercise workflows safely without real personal data.
 */

export const DEFAULT_AS_OF_DATE = '2026-12-27';
export const STALE_AFTER_DAYS = 180;

export const JURISDICTION_TIERS = ['national', 'state', 'district', 'municipal', 'agency'];

export const VERIFICATION_STATUSES = [
  'verified',
  'stale',
  'unverified',
  'unavailable',
  'conflicting',
  'superseded',
  'incomplete',
];

export const DEFECT_CATEGORIES = [
  { id: 'brake_or_steering', label: 'Brake, handlebar, or steering fault', highSafety: true },
  { id: 'dock_lock_failure', label: 'Dock locking latch stuck or failing', highSafety: false },
  { id: 'sharp_edge_or_frame', label: 'Damaged frame, sharp metal, or loose wheel', highSafety: true },
  { id: 'lighting_or_surface', label: 'Dark dock area, broken lighting, or slippery approach', highSafety: true },
  { id: 'blocked_access', label: 'Ramp, footpath, or dock obstructed', highSafety: false },
  { id: 'missing_signage', label: 'Missing station rules, tariff board, or helpdesk notice', highSafety: false },
  { id: 'other_defect', label: 'Other safety or maintenance issue', highSafety: false },
];

export const OFFICIAL_SOURCE_REFERENCES = [
  {
    id: 'src-mohua',
    title: 'Ministry of Housing and Urban Affairs (MoHUA) Portal',
    issuingAuthority: 'Ministry of Housing and Urban Affairs, Government of India',
    jurisdiction: 'national',
    jurisdictionLabel: 'National — India',
    sourceUrl: 'https://mohua.gov.in',
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'verified',
    dataKind: 'official_reference',
    version: '1.0',
    scopeNote:
      'National urban mobility and non-motorised transport policy portal. Publishes general framework documents; individual dock rules are set locally.',
  },
  {
    id: 'src-smart-cities',
    title: 'Smart Cities Mission (MoHUA)',
    issuingAuthority: 'Smart Cities Mission, MoHUA',
    jurisdiction: 'national',
    jurisdictionLabel: 'National — India',
    sourceUrl: 'https://smartcities.gov.in',
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'verified',
    dataKind: 'official_reference',
    version: '1.0',
    scopeNote:
      'National programme reference for city SPVs that may procure public bicycle sharing systems. Does not publish live dock availability.',
  },
  {
    id: 'src-iut',
    title: 'Institute of Urban Transport (India) — Guidance',
    issuingAuthority: 'Institute of Urban Transport (India)',
    jurisdiction: 'national',
    jurisdictionLabel: 'National — India',
    sourceUrl: 'https://www.iutindia.org',
    publicationDate: '2025-07-01',
    effectiveDate: '2025-07-01',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'verified',
    dataKind: 'official_reference',
    version: '1.0',
    scopeNote:
      'Technical urban transport institution hosting non-motorised transport and public bicycle sharing planning guidance.',
  },
  {
    id: 'src-irc',
    title: 'Indian Roads Congress (IRC) Technical Portal',
    issuingAuthority: 'Indian Roads Congress',
    jurisdiction: 'national',
    jurisdictionLabel: 'National — India',
    sourceUrl: 'https://www.irc.nic.in',
    publicationDate: '2025-04-01',
    effectiveDate: '2025-04-01',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'verified',
    dataKind: 'official_reference',
    version: '1.0',
    scopeNote:
      'Technical standards portal for road geometry, cycle track guidance, and signage. Enforceable rules require state or municipal adoption.',
  },
  {
    id: 'src-morth',
    title: 'Ministry of Road Transport and Highways (MoRTH)',
    issuingAuthority: 'Ministry of Road Transport and Highways, Government of India',
    jurisdiction: 'national',
    jurisdictionLabel: 'National — India',
    sourceUrl: 'https://morth.nic.in',
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'verified',
    dataKind: 'official_reference',
    version: '1.0',
    scopeNote:
      'National road safety and highway regulation portal. Municipal street and PBS dock operations remain under local authorities.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS Public Grievance Portal',
    issuingAuthority: 'DARPG, Government of India',
    jurisdiction: 'national',
    jurisdictionLabel: 'National — India',
    sourceUrl: 'https://pgportal.gov.in',
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'verified',
    dataKind: 'official_reference',
    version: '1.0',
    scopeNote:
      'Central public grievance portal for eligible departments after local operator/municipal channels. Does not replace immediate hazard reporting.',
  },
];

/**
 * Jurisdiction-separated rule records. Clearly marks official framework references
 * vs illustrative demo examples for state, district, municipal, and agency tiers.
 */
export const JURISDICTION_RULES = [
  {
    id: 'rule-nat-nmt-2026',
    title: 'National Urban Mobility & Non-Motorised Transport Framework',
    issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA)',
    jurisdiction: 'national',
    jurisdictionLabel: 'National — India',
    sourceUrl: 'https://mohua.gov.in',
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'verified',
    dataKind: 'official_reference',
    version: '2.0',
    supersedesId: 'rule-nat-nmt-2023-v1',
    supersededById: null,
    summary:
      'Sets high-level policy direction encouraging safe cycling corridors and city-level public bicycle sharing. Specific fares, dock rules, and operator penalties are NOT decided at national level.',
    guidanceKind: 'official_policy_summary',
    amendmentHistory: [
      {
        version: '2.0',
        date: '2026-01-01',
        summary: 'Refreshed portal reference; confirmed national framework remains advisory rather than dock-level ticketing.',
      },
      {
        version: '1.0',
        date: '2023-06-01',
        summary: 'Initial baseline portal reference archived for audit trail.',
      },
    ],
    reviewerNotes: 'Portal link verified; individual city bye-laws must be checked separately.',
    changeHistory: [
      {
        id: 'chg-nat-1',
        timestamp: '2026-12-27T09:00:00Z',
        actorRole: 'reviewer',
        action: 'verified',
        field: 'lastVerifiedAt',
        summary: 'Confirmed MoHUA portal URL reachable and scoped as national policy only.',
      },
    ],
  },
  {
    id: 'rule-nat-nmt-2023-v1',
    title: 'National Urban Mobility Framework (Archived 2023 Reference)',
    issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA)',
    jurisdiction: 'national',
    jurisdictionLabel: 'National — India',
    sourceUrl: 'https://mohua.gov.in',
    publicationDate: '2023-06-01',
    effectiveDate: '2023-06-01',
    lastVerifiedAt: '2024-02-10',
    verificationStatus: 'superseded',
    dataKind: 'official_reference',
    version: '1.0',
    supersedesId: null,
    supersededById: 'rule-nat-nmt-2026',
    summary:
      'Superseded reference retained strictly to preserve amendment history. Use rule-nat-nmt-2026 instead.',
    guidanceKind: 'official_policy_summary',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2023-06-01',
        summary: 'Archived after version 2.0 verification refresh.',
      },
    ],
    reviewerNotes: 'Superseded by rule-nat-nmt-2026. Do not cite as current policy.',
    changeHistory: [
      {
        id: 'chg-nat-old-1',
        timestamp: '2026-12-27T09:01:00Z',
        actorRole: 'reviewer',
        action: 'superseded',
        field: 'verificationStatus',
        summary: 'Marked superseded pointing to rule-nat-nmt-2026.',
      },
    ],
  },
  {
    id: 'rule-state-pbs-template',
    title: 'State Urban Transport & PBS Enabling Policy (Illustrative Slot)',
    issuingAuthority: 'State Urban Development Department (Demo Jurisdiction)',
    jurisdiction: 'state',
    jurisdictionLabel: 'State — Example State (Demo)',
    sourceUrl: 'https://smartcities.gov.in',
    publicationDate: '2025-05-15',
    effectiveDate: '2025-06-01',
    lastVerifiedAt: '2026-03-01',
    verificationStatus: 'stale',
    dataKind: 'illustrative_demo',
    version: '1.0',
    supersedesId: null,
    supersededById: null,
    summary:
      'Illustrative state-level placeholder showing how state helmet, road-safety, and municipal grant rules stay separated from national policy. Stale timestamp (>180 days) triggers re-verification warning.',
    guidanceKind: 'general_guidance',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2025-05-15',
        summary: 'Demo record created to demonstrate stale-source review flagging.',
      },
    ],
    reviewerNotes: 'Last verified more than 180 days ago. Replace with a real state notification before relying on terms.',
    changeHistory: [
      {
        id: 'chg-state-1',
        timestamp: '2026-03-01T10:00:00Z',
        actorRole: 'reviewer',
        action: 'flagged_stale',
        field: 'lastVerifiedAt',
        summary: 'Awaiting current state urban transport circular verification.',
      },
    ],
  },
  {
    id: 'rule-dist-safety-demo',
    title: 'District Road Safety & Traffic Enforcement Boundary (Illustrative)',
    issuingAuthority: 'District Road Safety Committee (Demo District)',
    jurisdiction: 'district',
    jurisdictionLabel: 'District — Example District (Demo)',
    sourceUrl: 'https://morth.nic.in',
    publicationDate: '2025-11-10',
    effectiveDate: '2025-12-01',
    lastVerifiedAt: '2026-10-15',
    verificationStatus: 'incomplete',
    dataKind: 'illustrative_demo',
    version: '1.0',
    supersedesId: null,
    supersededById: null,
    summary:
      'Illustrative boundary separating district traffic enforcement (obstructed carriageways, crash hazards) from municipal dock hardware maintenance. Local gazette citation missing — flagged incomplete.',
    guidanceKind: 'general_guidance',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2025-11-10',
        summary: 'Placeholder entry missing district gazette section reference.',
      },
    ],
    reviewerNotes: 'Incomplete: attach verified district notification URL and specific section number before publishing.',
    changeHistory: [
      {
        id: 'chg-dist-1',
        timestamp: '2026-10-15T11:30:00Z',
        actorRole: 'reviewer',
        action: 'flagged_incomplete',
        field: 'sourceSection',
        summary: 'Missing local gazette order reference and district escalation page.',
      },
    ],
  },
  {
    id: 'rule-muni-dock-hours-demo',
    title: 'Municipal Footpath Clearance & Dock Notice Display Rule (Illustrative)',
    issuingAuthority: 'Municipal Corporation / Smart City SPV (Demo City)',
    jurisdiction: 'municipal',
    jurisdictionLabel: 'Municipal — Ward 12 & 14 (Demo)',
    sourceUrl: 'https://smartcities.gov.in',
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-15',
    lastVerifiedAt: '2026-12-10',
    verificationStatus: 'conflicting',
    dataKind: 'illustrative_demo',
    version: '1.1',
    supersedesId: null,
    supersededById: null,
    conflictWithId: 'rule-agency-return-demo',
    summary:
      'Illustrative municipal notice requiring unobstructed pedestrian ramps and posted operator rules at every dock. Conflicting draft notice lists 24x7 access while an operator notice lists reduced overnight hours — flagged for human review.',
    guidanceKind: 'general_guidance',
    amendmentHistory: [
      {
        version: '1.1',
        date: '2026-04-01',
        summary: 'Conflict detected against agency operating-hours notice.',
      },
    ],
    reviewerNotes: 'Conflicting hours statement between municipal notice and operator dock board. Do not assume overnight access.',
    changeHistory: [
      {
        id: 'chg-muni-1',
        timestamp: '2026-12-10T08:15:00Z',
        actorRole: 'reviewer',
        action: 'flagged_conflict',
        field: 'summary',
        summary: 'Conflict recorded with rule-agency-return-demo regarding dock operating hours.',
      },
    ],
  },
  {
    id: 'rule-agency-return-demo',
    title: 'Agency / Transit Feeder Dock Return & Defect Reporting Rule (Illustrative)',
    issuingAuthority: 'City Transit Feeder PBS Operator (Demo Agency)',
    jurisdiction: 'agency',
    jurisdictionLabel: 'Agency — Metro Feeder Zone (Demo)',
    sourceUrl: 'https://www.iutindia.org',
    publicationDate: '2026-06-01',
    effectiveDate: '2026-06-15',
    lastVerifiedAt: '2026-12-10',
    verificationStatus: 'unavailable',
    dataKind: 'illustrative_demo',
    version: '1.0',
    supersedesId: null,
    supersededById: null,
    conflictWithId: 'rule-muni-dock-hours-demo',
    summary:
      'Illustrative operator-level terms showing how station docking locks, overnight hours, and defect reporting differ from city-wide policy. Upstream agency PDF is currently marked unavailable.',
    guidanceKind: 'general_guidance',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-06-01',
        summary: 'Initial demo entry; upstream schedule sheet unreachable on last check.',
      },
    ],
    reviewerNotes: 'Source unavailable: verify current operating hours and fee board directly at the physical dock.',
    changeHistory: [
      {
        id: 'chg-agency-1',
        timestamp: '2026-12-10T08:20:00Z',
        actorRole: 'reviewer',
        action: 'flagged_unavailable',
        field: 'sourceUrl',
        summary: 'Agency station tariff sheet unavailable; citizens advised to check posted board.',
      },
    ],
  },
];

/**
 * Schematic dock directory records.
 * `liveFeedStatus` is strictly `'not_connected'` — no live bike/slot availability is ever fabricated.
 */
export const DEMO_DOCK_STATIONS = [
  {
    id: 'dock-d01',
    dockCode: 'PBS-DEMO-01',
    name: 'Civic Library Square Dock (Demo)',
    corridor: 'Central Corridor',
    wardLabel: 'Ward 12 (Demo)',
    jurisdiction: 'municipal',
    issuingAuthority: 'Demo Municipal PBS Cell',
    sourceUrl: 'https://smartcities.gov.in',
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-15',
    lastVerifiedAt: '2026-12-10',
    verificationStatus: 'verified',
    dataKind: 'illustrative_demo',
    version: '1.0',
    liveFeedStatus: 'not_connected',
    publishedCapacity: 16,
    coords: { x: 20, y: 20 },
    accessibility: {
      stepFreeApproach: true,
      tactilePaving: true,
      lightingListed: true,
    },
    accessNotes:
      'Published design notes list a step-free side ramp. Live bike and empty-slot counts are NOT connected.',
    ruleIds: ['rule-nat-nmt-2026', 'rule-muni-dock-hours-demo'],
    reviewerNotes: 'Illustrative station demonstrating verified layout metadata with no live feed.',
    changeHistory: [
      {
        id: 'dchg-1',
        timestamp: '2026-12-10T09:00:00Z',
        actorRole: 'reviewer',
        action: 'created',
        field: 'station',
        summary: 'Seeded illustrative station metadata.',
      },
    ],
  },
  {
    id: 'dock-d02',
    dockCode: 'PBS-DEMO-02',
    name: 'East Metro Gate 2 Feeder Dock (Demo)',
    corridor: 'Metro Feeder',
    wardLabel: 'Ward 14 (Demo)',
    jurisdiction: 'agency',
    issuingAuthority: 'Demo Metro Feeder PBS Agency',
    sourceUrl: 'https://www.iutindia.org',
    publicationDate: '2026-06-01',
    effectiveDate: '2026-06-15',
    lastVerifiedAt: '2026-12-10',
    verificationStatus: 'conflicting',
    dataKind: 'illustrative_demo',
    version: '1.1',
    liveFeedStatus: 'not_connected',
    publishedCapacity: 24,
    coords: { x: 52, y: 15 },
    accessibility: {
      stepFreeApproach: true,
      tactilePaving: false,
      lightingListed: true,
    },
    accessNotes:
      'Hours conflict flagged between municipal notice and agency feeder board. Verify posted rules on site.',
    ruleIds: ['rule-muni-dock-hours-demo', 'rule-agency-return-demo'],
    reviewerNotes: 'Needs reconciliation of overnight docking policy.',
    changeHistory: [
      {
        id: 'dchg-2',
        timestamp: '2026-12-10T09:10:00Z',
        actorRole: 'reviewer',
        action: 'flagged_conflict',
        field: 'accessNotes',
        summary: 'Overnight access discrepancy flagged for human review.',
      },
    ],
  },
  {
    id: 'dock-d03',
    dockCode: 'PBS-DEMO-03',
    name: 'Old Market West Entrance Dock (Demo)',
    corridor: 'Market Loop',
    wardLabel: 'Ward 08 (Demo)',
    jurisdiction: 'municipal',
    issuingAuthority: 'Demo Municipal PBS Cell',
    sourceUrl: 'https://smartcities.gov.in',
    publicationDate: '2025-03-10',
    effectiveDate: '2025-03-20',
    lastVerifiedAt: '2026-02-15',
    verificationStatus: 'stale',
    dataKind: 'illustrative_demo',
    version: '1.0',
    liveFeedStatus: 'not_connected',
    publishedCapacity: 12,
    coords: { x: 78, y: 26 },
    accessibility: {
      stepFreeApproach: false,
      tactilePaving: false,
      lightingListed: false,
    },
    accessNotes:
      'Verification date is older than 180 days. Footpath clearance and evening lighting must be re-checked.',
    ruleIds: ['rule-state-pbs-template', 'rule-muni-dock-hours-demo'],
    reviewerNotes: 'Stale (>180 days) — scheduled for field re-check.',
    changeHistory: [
      {
        id: 'dchg-3',
        timestamp: '2026-02-15T12:00:00Z',
        actorRole: 'reviewer',
        action: 'verified',
        field: 'lastVerifiedAt',
        summary: 'Prior review completed; now exceeds 180-day freshness window.',
      },
    ],
  },
  {
    id: 'dock-d04',
    dockCode: 'PBS-DEMO-04',
    name: 'University South Gate Dock (Demo)',
    corridor: 'University Edge',
    wardLabel: 'Ward 19 (Demo)',
    jurisdiction: 'agency',
    issuingAuthority: 'Demo Campus-Adjacent Feeder Agency',
    sourceUrl: 'https://www.iutindia.org',
    publicationDate: '2026-05-01',
    effectiveDate: '2026-05-15',
    lastVerifiedAt: '2026-11-20',
    verificationStatus: 'unavailable',
    dataKind: 'illustrative_demo',
    version: '1.0',
    liveFeedStatus: 'not_connected',
    publishedCapacity: 20,
    coords: { x: 30, y: 44 },
    accessibility: {
      stepFreeApproach: true,
      tactilePaving: true,
      lightingListed: true,
    },
    accessNotes:
      'Operator status page unavailable on last check. Distinct from campus-only student loan schemes (#4800).',
    ruleIds: ['rule-agency-return-demo'],
    reviewerNotes: 'Upstream operator notice unreachable.',
    changeHistory: [
      {
        id: 'dchg-4',
        timestamp: '2026-11-20T14:00:00Z',
        actorRole: 'reviewer',
        action: 'flagged_unavailable',
        field: 'sourceUrl',
        summary: 'Operator dock bulletin unavailable during verification.',
      },
    ],
  },
  {
    id: 'dock-d05',
    dockCode: 'PBS-DEMO-05',
    name: 'District Hospital North Bay Dock (Demo)',
    corridor: 'Central Corridor',
    wardLabel: 'Ward 05 (Demo)',
    jurisdiction: 'district',
    issuingAuthority: 'Demo District Road Safety Committee',
    sourceUrl: 'https://morth.nic.in',
    publicationDate: '2025-11-10',
    effectiveDate: '2025-12-01',
    lastVerifiedAt: '2026-10-15',
    verificationStatus: 'incomplete',
    dataKind: 'illustrative_demo',
    version: '1.0',
    liveFeedStatus: 'not_connected',
    publishedCapacity: null,
    coords: { x: 64, y: 46 },
    accessibility: {
      stepFreeApproach: true,
      tactilePaving: false,
      lightingListed: true,
    },
    accessNotes:
      'Published capacity missing from current source sheet; record flagged incomplete until confirmed.',
    ruleIds: ['rule-dist-safety-demo'],
    reviewerNotes: 'Incomplete: rack count not published on authoritative sheet.',
    changeHistory: [
      {
        id: 'dchg-5',
        timestamp: '2026-10-15T15:00:00Z',
        actorRole: 'reviewer',
        action: 'flagged_incomplete',
        field: 'publishedCapacity',
        summary: 'Capacity value intentionally left null rather than guessed.',
      },
    ],
  },
  {
    id: 'dock-d06',
    dockCode: 'PBS-DEMO-06',
    name: 'Old Bus Stand Former Dock (Demo)',
    corridor: 'Market Loop',
    wardLabel: 'Ward 08 (Demo)',
    jurisdiction: 'municipal',
    issuingAuthority: 'Demo Municipal PBS Cell',
    sourceUrl: 'https://smartcities.gov.in',
    publicationDate: '2024-01-01',
    effectiveDate: '2024-01-15',
    lastVerifiedAt: '2025-01-10',
    verificationStatus: 'superseded',
    dataKind: 'illustrative_demo',
    version: '1.0',
    supersedesId: null,
    supersededById: 'dock-d03',
    liveFeedStatus: 'not_connected',
    publishedCapacity: 10,
    coords: { x: 86, y: 48 },
    accessibility: {
      stepFreeApproach: false,
      tactilePaving: false,
      lightingListed: false,
    },
    accessNotes:
      'Superseded demonstration station kept for amendment history. Check PBS-DEMO-03 instead.',
    ruleIds: ['rule-nat-nmt-2023-v1'],
    reviewerNotes: 'Superseded by PBS-DEMO-03 in demo catalog.',
    changeHistory: [
      {
        id: 'dchg-6',
        timestamp: '2025-01-10T16:00:00Z',
        actorRole: 'reviewer',
        action: 'superseded',
        field: 'supersededById',
        summary: 'Redirected citizens to PBS-DEMO-03.',
      },
    ],
  },
];

/**
 * Sample defect log entries — strictly illustrative & anonymized.
 */
export const DEMO_DEFECT_REPORTS = [
  {
    id: 'def-demo-101',
    dockId: 'dock-d01',
    dockCode: 'PBS-DEMO-01',
    categoryId: 'dock_lock_failure',
    severity: 'moderate_safety',
    summary: 'Dock bay #4 latch fails to release cleanly without repeating unlock request.',
    observedAt: '2026-12-26',
    recordOrigin: 'user_reported_demo',
    officialStatus: 'not_confirmed_by_authority',
    reviewerNotes: 'Illustrative unverified observation — never displayed as live operator ticket status.',
    evidenceIncluded: ['dock_code', 'observed_date', 'bay_position'],
  },
  {
    id: 'def-demo-102',
    dockId: 'dock-d02',
    dockCode: 'PBS-DEMO-02',
    categoryId: 'lighting_or_surface',
    severity: 'critical_safety',
    summary: 'Overhead lighting near east ramp appears dim after dusk, reducing visibility of kerb edge.',
    observedAt: '2026-12-25',
    recordOrigin: 'user_reported_demo',
    officialStatus: 'not_confirmed_by_authority',
    reviewerNotes: 'High-safety category highlighted for faster citizen escalation to operator/municipal lighting desk.',
    evidenceIncluded: ['dock_code', 'observed_date', 'lighting_note'],
  },
];

export const CITIZEN_JOURNEY_STEPS = [
  {
    id: 'step-locate',
    title: '1. Confirm dock & authority',
    plainInstruction:
      'Pick the docking station on the map or list and check whether a municipal body, Smart City SPV, or transit agency manages it.',
    outcome: 'You know which tier owns the dock before writing a report.',
  },
  {
    id: 'step-rules',
    title: '2. Check rules & freshness warnings',
    plainInstruction:
      'Review the jurisdiction rules tab. Pay attention to stale (>180 days), conflicting, unavailable, or superseded labels.',
    outcome: 'You avoid relying on outdated hours, fees, or archived notices.',
  },
  {
    id: 'step-evidence',
    title: '3. Gather safe evidence',
    plainInstruction:
      'Record only what is needed: dock code, date/time, bay position or defect type, and whether it creates a safety hazard. Never photograph bystanders or ID cards.',
    outcome: 'You have clear, privacy-safe evidence without unnecessary personal documents.',
  },
  {
    id: 'step-draft',
    title: '4. Prepare a redacted defect draft',
    plainInstruction:
      'Describe the issue in plain language. This tool saves drafts only in your browser and automatically redacts phone numbers, emails, OTPs, passwords, and ID numbers.',
    outcome: 'A duplicate-checked local summary clearly marked as user-entered.',
  },
  {
    id: 'step-escalate',
    title: '5. Choose the official escalation channel',
    plainInstruction:
      'Print or copy your redacted summary and submit it through the official operator board, municipal grievance desk, or CPGRAMS where eligible.',
    outcome: 'You retain a clean record for follow-up without exposing sensitive data.',
  },
];

export const EVIDENCE_CHECKLIST_ITEMS = [
  {
    id: 'ev-dock-code',
    label: 'Dock code or nearest landmark (e.g., PBS-DEMO-01)',
    required: true,
    helper: 'Helps the operator locate the exact station without sharing your home address.',
  },
  {
    id: 'ev-date-time',
    label: 'Date and approximate time observed',
    required: true,
    helper: 'Useful when checking shift inspections or lighting schedules.',
  },
  {
    id: 'ev-category',
    label: 'Defect category and whether it is an immediate safety hazard',
    required: true,
    helper: 'Separates brake/frame/lighting hazards from minor signage gaps.',
  },
  {
    id: 'ev-description',
    label: 'Short plain-language description of what failed',
    required: true,
    helper: 'Example: "Bay 4 latch stuck" or "Ramp blocked by debris".',
  },
  {
    id: 'ev-photo-note',
    label: 'Optional note about a redacted photo (equipment only)',
    required: false,
    helper: 'Avoid faces, vehicle plates, QR payment screens, or personal ID cards.',
  },
  {
    id: 'ev-operator-ref',
    label: 'Optional existing operator ticket reference',
    required: false,
    helper: 'Keep references minimal; personal reference IDs are redacted in exports.',
  },
];

export const ESCALATION_CHANNELS = [
  {
    tier: 'agency',
    order: 1,
    name: 'Posted PBS Operator Helpdesk (On-Site Board / Official App)',
    whenToUse: 'First step for broken bicycle latches, brake/steering faults, or empty/full dock issues.',
    verifyTip: 'Use only the official notice board printed at the dock or the verified municipal portal.',
    sourceUrl: 'https://www.iutindia.org',
    slaNote: 'No guaranteed SLA is assumed here — check your operator’s published service charter.',
  },
  {
    tier: 'municipal',
    order: 2,
    name: 'Municipal Corporation / Smart City SPV Grievance Desk',
    whenToUse: 'Use for blocked footpaths, missing dock lighting, unsafe kerb ramps, or repeated unaddressed operator faults.',
    verifyTip: 'Confirm your city’s official Smart City SPV or municipal portal domain (`.gov.in` / `.nic.in` where applicable).',
    sourceUrl: 'https://smartcities.gov.in',
    slaNote: 'Response timelines vary by municipal citizen charter.',
  },
  {
    tier: 'district',
    order: 3,
    name: 'District Road Safety / Local Traffic Authority',
    whenToUse: 'Use when a dock defect spills into live carriageway traffic or creates a roadway collision hazard.',
    verifyTip: 'Keep the report factual and separate carriageway risk from bike-share billing disputes.',
    sourceUrl: 'https://morth.nic.in',
    slaNote: 'Follow official local emergency guidance for active road crashes.',
  },
  {
    tier: 'national',
    order: 4,
    name: 'CPGRAMS (Centralized Public Grievance Portal)',
    whenToUse: 'Last-tier formal portal only for eligible public bodies after trying operator and city channels.',
    verifyTip: 'Attach your redacted summary and dates of prior attempts; never include passwords or OTPs.',
    sourceUrl: 'https://pgportal.gov.in',
    slaNote: 'Jurisdiction depends on whether the authority is onboarded to CPGRAMS.',
  },
];
