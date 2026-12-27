/**
 * @file catalog.js
 * @description Structured catalog, jurisdiction boundaries, authoritative source metadata,
 * amendment histories, plain-language steps, evidence checklists, glossary, and synthetic
 * demonstration records for Issue #6089:
 * "Public Playground Safety Inspection and Equipment Repair Accountability Tracker".
 *
 * GOVERNANCE & INTEGRITY RULES:
 * - Civic Help Setu is an independent civic-information platform, NOT a government authority.
 * - Authoritative source entries cite only verified HTTPS .gov.in / .nic.in portal domains
 *   and carry explicit issuing authority, jurisdiction, effective/publication dates,
 *   last-verified timestamps, and verification/change-management statuses.
 * - No fabricated live portal statuses, notification numbers, SLA deadlines, fees, phone
 *   numbers, or personal contact details are included.
 * - Demonstration case records (defects, inspection records, work orders, closure evidence)
 *   are synthetic examples (`isSyntheticExample: true`) illustrating the accountability model.
 * - Zero personal data, zero child names/ages/schools, and zero images appear in fixtures.
 */

export const TRACKER_SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-27';
export const DEFAULT_STALE_THRESHOLD_DAYS = 180;

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'cpwd.gov.in',
  'mohua.gov.in',
  'services.india.gov.in',
  'www.india.gov.in',
  'horticulture.karnataka.gov.in',
  'bbmp.gov.in',
  'www.ndmc.gov.in',
  'ndmc.gov.in',
  'pgportal.gov.in',
]);

export const RECORD_ORIGINS = Object.freeze({
  USER_ENTERED: 'user_entered',
  OFFICIAL_SOURCE_REF: 'official_source_reference',
  SYNTHETIC_EXAMPLE: 'synthetic_example',
  REVIEWER_NOTE: 'reviewer_note',
});

export const VERIFICATION_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  STALE: 'stale',
  SUPERSEDED: 'superseded',
  CONFLICTING: 'conflicting',
  INCOMPLETE: 'incomplete',
  UNAVAILABLE: 'unavailable',
});

export const ACCOUNTABILITY_STAGES = Object.freeze({
  REPORTED: 'reported',
  CORDONED_AWAITING_INSPECTION: 'cordoned_awaiting_inspection',
  INSPECTED: 'inspected',
  WORK_ORDER_ISSUED: 'work_order_issued',
  CLOSED_WITH_EVIDENCE: 'closed_with_evidence',
});

export const STAGE_SEQUENCE = Object.freeze([
  ACCOUNTABILITY_STAGES.REPORTED,
  ACCOUNTABILITY_STAGES.CORDONED_AWAITING_INSPECTION,
  ACCOUNTABILITY_STAGES.INSPECTED,
  ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED,
  ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE,
]);

export const STAGE_TRANSITIONS = Object.freeze({
  [ACCOUNTABILITY_STAGES.REPORTED]: [
    ACCOUNTABILITY_STAGES.CORDONED_AWAITING_INSPECTION,
    ACCOUNTABILITY_STAGES.INSPECTED,
  ],
  [ACCOUNTABILITY_STAGES.CORDONED_AWAITING_INSPECTION]: [
    ACCOUNTABILITY_STAGES.INSPECTED,
  ],
  [ACCOUNTABILITY_STAGES.INSPECTED]: [
    ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED,
    ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE,
  ],
  [ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED]: [
    ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE,
  ],
  [ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE]: [],
});

export const STAGE_META = Object.freeze({
  [ACCOUNTABILITY_STAGES.REPORTED]: Object.freeze({
    id: ACCOUNTABILITY_STAGES.REPORTED,
    label: 'Defect Logged',
    plainLabel: 'Hazard noted by resident',
    description:
      'Resident-entered observation awaiting review or official acknowledgement. This is NOT an official complaint status.',
    tone: 'warning',
    requiresOfficialRef: false,
  }),
  [ACCOUNTABILITY_STAGES.CORDONED_AWAITING_INSPECTION]: Object.freeze({
    id: ACCOUNTABILITY_STAGES.CORDONED_AWAITING_INSPECTION,
    label: 'Isolated / Awaiting Inspection',
    plainLabel: 'Marked unsafe; waiting for safety check',
    description:
      'Safety precaution noted or cordon reported while awaiting a formal inspection record from the maintaining authority.',
    tone: 'info',
    requiresOfficialRef: false,
  }),
  [ACCOUNTABILITY_STAGES.INSPECTED]: Object.freeze({
    id: ACCOUNTABILITY_STAGES.INSPECTED,
    label: 'Inspection Recorded',
    plainLabel: 'Safety check written down',
    description:
      'Links a structured inspection record reference, findings summary, and hazard decision.',
    tone: 'info',
    requiresOfficialRef: true,
  }),
  [ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED]: Object.freeze({
    id: ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED,
    label: 'Repair Work Order Issued',
    plainLabel: 'Fix assigned to maintenance team',
    description:
      'Tracks a published or cited repair work order reference and scope without guaranteeing completion dates.',
    tone: 'accent',
    requiresOfficialRef: true,
  }),
  [ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE]: Object.freeze({
    id: ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE,
    label: 'Closed with Evidence',
    plainLabel: 'Fixed and checked safe again',
    description:
      'Terminal state requiring post-repair inspection reference and closure evidence checklist confirmation.',
    tone: 'success',
    requiresOfficialRef: true,
  }),
});

export const JURISDICTION_LEVELS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  MUNICIPAL: 'municipal',
  AGENCY: 'agency',
  UNSPECIFIED: 'unspecified',
});

/**
 * Strictly separated jurisdiction boundaries.
 * Rules from one authority are never merged into an unqualified single checklist.
 */
export const JURISDICTIONS = Object.freeze([
  {
    id: 'IN-KA-BLR-BBMP',
    parkJurisdictionCode: 'IN-KA-BLR',
    level: JURISDICTION_LEVELS.MUNICIPAL,
    label: 'Bengaluru — BBMP Ward Parks (Municipal)',
    shortLabel: 'BBMP Municipal',
    authorityName: 'Bruhat Bengaluru Mahanagara Palike (BBMP) — Parks / Engineering Wing',
    officialPortalUrl: 'https://bbmp.gov.in/',
    grievanceHint: 'Use the published BBMP ward maintenance or official grievance portal.',
    inspectionRegisterNote:
      'Public ward-level playground inspection registers may not be published online in real time; confirm directly with the ward engineer.',
    boundaryRule:
      'Applies only to municipal parks maintained by BBMP. Do not apply BBMP checklists to state horticulture parks (e.g., Cubbon Park) or private layouts.',
    linkedParkIds: ['park_ka_blr_002'],
  },
  {
    id: 'IN-KA-HORT',
    parkJurisdictionCode: 'IN-KA-BLR',
    level: JURISDICTION_LEVELS.STATE,
    label: 'Karnataka — State Horticulture Parks',
    shortLabel: 'KA State Horticulture',
    authorityName: 'Department of Horticulture, Government of Karnataka',
    officialPortalUrl: 'https://horticulture.karnataka.gov.in/',
    grievanceHint: 'Confirm the active maintenance desk with the Horticulture Division managing the park.',
    inspectionRegisterNote:
      'Inspection logs for state-managed heritage/regional parks are governed by the Department of Horticulture, not municipal wards.',
    boundaryRule:
      'Applies only to parks managed by the Karnataka Department of Horticulture. Do not mix with BBMP ward-level work order rules.',
    linkedParkIds: ['park_ka_blr_001'],
  },
  {
    id: 'IN-DL-NDMC',
    parkJurisdictionCode: 'IN-DL-ND',
    level: JURISDICTION_LEVELS.MUNICIPAL,
    label: 'New Delhi — NDMC Parks & Gardens',
    shortLabel: 'NDMC Municipal Council',
    authorityName: 'New Delhi Municipal Council (NDMC) — Horticulture Wing',
    officialPortalUrl: 'https://www.ndmc.gov.in/',
    grievanceHint: 'Check the NDMC Horticulture Wing notice or official service portal.',
    inspectionRegisterNote:
      'No verified live playground inspection feed is connected in this tracker; records marked unverified must be confirmed on the official NDMC portal.',
    boundaryRule:
      'Applies only within NDMC territorial limits. Do not apply NDMC rules to DDA, MCD, or Cantonment parks.',
    linkedParkIds: ['park_dl_nd_001'],
  },
  {
    id: 'IN-CENTRAL',
    parkJurisdictionCode: 'IN',
    level: JURISDICTION_LEVELS.CENTRAL,
    label: 'India — Central Maintenance Reference (Baseline Only)',
    shortLabel: 'Central Baseline',
    authorityName: 'CPWD / Ministry of Housing and Urban Affairs (Reference Baseline)',
    officialPortalUrl: 'https://cpwd.gov.in/',
    grievanceHint:
      'Central portals provide general public infrastructure guidance only. Route local playground defects to the park’s actual maintaining authority.',
    inspectionRegisterNote:
      'Central baseline documents do not list local ward playground repair status or live work orders.',
    boundaryRule:
      'General reference only. Never treat a central guidance page as the local municipal complaint rule or repair SLA.',
    linkedParkIds: [],
  },
  {
    id: 'OTHER-UNSPECIFIED',
    parkJurisdictionCode: 'UNSPECIFIED',
    level: JURISDICTION_LEVELS.UNSPECIFIED,
    label: 'Other City / District / Agency (Rules Unverified)',
    shortLabel: 'Other / Unverified',
    authorityName: 'Local maintaining authority (check park entrance signage)',
    officialPortalUrl: 'https://services.india.gov.in/',
    grievanceHint:
      'Verify who owns and maintains the park—municipal corporation, development authority, gram panchayat, school, or cantonment board—before filing.',
    inspectionRegisterNote:
      'No authority-specific inspection schedule is verified for this selection. Do not assume timelines, fees, or escalation channels.',
    boundaryRule:
      'General preparation framework only. Confirm every jurisdiction-specific requirement with the responsible local office.',
    linkedParkIds: [],
  },
]);

/**
 * Authoritative source records with provenance, verification state, and amendment history.
 * Intentionally includes verified, stale, superseded, conflicting, incomplete, and unavailable
 * examples so change-management and review workflows are testable and transparent.
 */
export const AUTHORITATIVE_SOURCES = Object.freeze([
  {
    id: 'src-cpwd-maint-baseline',
    title: 'CPWD Public Infrastructure Maintenance Guidance',
    issuingAuthority: 'Central Public Works Department (CPWD), Government of India',
    jurisdictionId: 'IN-CENTRAL',
    jurisdictionLevel: JURISDICTION_LEVELS.CENTRAL,
    sourceUrl: 'https://cpwd.gov.in/',
    publicationDate: '2023-04-01',
    effectiveDate: '2023-04-01',
    lastVerifiedAt: '2026-12-20',
    staleAfterDays: 180,
    version: '2.0',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'General public works maintenance guidance reference for public parks, pathways, lighting, and civic assets. Does not assign municipal repair deadlines.',
    plainSummary:
      'General government maintenance guidance for public spaces. Check your city office for local park rules.',
    recordOrigin: RECORD_ORIGINS.OFFICIAL_SOURCE_REF,
    reviewFlag: null,
    amendmentHistory: [
      {
        version: '1.0',
        date: '2021-01-15',
        status: VERIFICATION_STATUSES.SUPERSEDED,
        note: 'Initial baseline reference archived after updated maintenance guidance portal review.',
      },
      {
        version: '2.0',
        date: '2026-12-20',
        status: VERIFICATION_STATUSES.VERIFIED,
        note: 'Portal URL and issuing authority re-checked as general reference only.',
      },
    ],
  },
  {
    id: 'src-mohua-urban-portal',
    title: 'Ministry of Housing and Urban Affairs (MoHUA) Portal',
    issuingAuthority: 'Ministry of Housing and Urban Affairs, Government of India',
    jurisdictionId: 'IN-CENTRAL',
    jurisdictionLevel: JURISDICTION_LEVELS.CENTRAL,
    sourceUrl: 'https://mohua.gov.in/',
    publicationDate: '2024-01-01',
    effectiveDate: '2024-01-01',
    lastVerifiedAt: '2026-12-18',
    staleAfterDays: 180,
    version: '1.1',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'National urban affairs reference portal for urban local body context and published public space policy links.',
    plainSummary:
      'National portal for city governance links. It does not handle single-park repair tickets.',
    recordOrigin: RECORD_ORIGINS.OFFICIAL_SOURCE_REF,
    reviewFlag: null,
    amendmentHistory: [
      {
        version: '1.0',
        date: '2024-01-01',
        status: VERIFICATION_STATUSES.SUPERSEDED,
        note: 'Original reference entry.',
      },
      {
        version: '1.1',
        date: '2026-12-18',
        status: VERIFICATION_STATUSES.VERIFIED,
        note: 'Re-verified link reachability metadata and clarified non-ticket scope.',
      },
    ],
  },
  {
    id: 'src-bbmp-parks-portal',
    title: 'BBMP Municipal Parks & Grievance Portal Link',
    issuingAuthority: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    jurisdictionId: 'IN-KA-BLR-BBMP',
    jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
    sourceUrl: 'https://bbmp.gov.in/',
    publicationDate: '2026-03-20',
    effectiveDate: '2026-03-20',
    lastVerifiedAt: '2026-12-10',
    staleAfterDays: 120,
    version: '1.2',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official municipal portal link for BBMP-maintained neighbourhood parks. Verify active ward engineering contacts and grievance categories on the portal.',
    plainSummary:
      'Official BBMP website for Bengaluru neighbourhood parks maintained by the city corporation.',
    recordOrigin: RECORD_ORIGINS.OFFICIAL_SOURCE_REF,
    reviewFlag: null,
    amendmentHistory: [
      {
        version: '1.0',
        date: '2025-06-01',
        status: VERIFICATION_STATUSES.SUPERSEDED,
        note: 'Older ward directory reference replaced during 2026 directory audit.',
      },
      {
        version: '1.2',
        date: '2026-12-10',
        status: VERIFICATION_STATUSES.VERIFIED,
        note: 'Aligned with existing Civic Help Setu park directory metadata.',
      },
    ],
  },
  {
    id: 'src-bbmp-inspection-cycle-conflict',
    title: 'BBMP Ward Park Inspection Frequency Note (Review Flagged)',
    issuingAuthority: 'BBMP South Zone Parks Wing (Needs Official Circular Confirmation)',
    jurisdictionId: 'IN-KA-BLR-BBMP',
    jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
    sourceUrl: 'https://bbmp.gov.in/',
    publicationDate: '2025-02-10',
    effectiveDate: '2025-02-10',
    lastVerifiedAt: '2025-09-01',
    staleAfterDays: 120,
    version: '0.9-draft',
    verificationStatus: VERIFICATION_STATUSES.CONFLICTING,
    summary:
      'Directory metadata cites a bi-weekly cycle for one ward park while another local summary references monthly checks. Flagged for reviewer confirmation; do not treat either as a guaranteed inspection schedule.',
    plainSummary:
      'Two records disagree on how often checks happen. Treat this as unconfirmed until the ward office publishes an official notice.',
    recordOrigin: RECORD_ORIGINS.OFFICIAL_SOURCE_REF,
    reviewFlag: 'Conflicting local notes on inspection frequency — verify with BBMP ward office.',
    amendmentHistory: [
      {
        version: '0.8-draft',
        date: '2025-02-10',
        status: VERIFICATION_STATUSES.SUPERSEDED,
        note: 'Monthly inspection schedule referenced in an older secondary summary.',
      },
      {
        version: '0.9-draft',
        date: '2025-09-01',
        status: VERIFICATION_STATUSES.CONFLICTING,
        note: 'Directory audit recorded bi-weekly; conflicting text preserved rather than overwritten.',
      },
    ],
  },
  {
    id: 'src-ka-horticulture-portal',
    title: 'Karnataka Department of Horticulture Portal',
    issuingAuthority: 'Department of Horticulture, Government of Karnataka',
    jurisdictionId: 'IN-KA-HORT',
    jurisdictionLevel: JURISDICTION_LEVELS.STATE,
    sourceUrl: 'https://horticulture.karnataka.gov.in/',
    publicationDate: '2026-03-15',
    effectiveDate: '2026-03-15',
    lastVerifiedAt: '2026-12-10',
    staleAfterDays: 120,
    version: '1.1',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'State department portal governing regional parks such as Cubbon Park. Distinct from municipal ward maintenance channels.',
    plainSummary:
      'Official Karnataka Horticulture site for state-managed parks like Cubbon Park.',
    recordOrigin: RECORD_ORIGINS.OFFICIAL_SOURCE_REF,
    reviewFlag: null,
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-03-15',
        status: VERIFICATION_STATUSES.SUPERSEDED,
        note: 'Initial state park source mapping.',
      },
      {
        version: '1.1',
        date: '2026-12-10',
        status: VERIFICATION_STATUSES.VERIFIED,
        note: 'Confirmed boundary separation from BBMP municipal parks.',
      },
    ],
  },
  {
    id: 'src-ndmc-horticulture-incomplete',
    title: 'NDMC Horticulture Wing Park Rules & Inspection Feed',
    issuingAuthority: 'New Delhi Municipal Council (NDMC)',
    jurisdictionId: 'IN-DL-NDMC',
    jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
    sourceUrl: 'https://www.ndmc.gov.in/',
    publicationDate: '2026-03-18',
    effectiveDate: '2026-03-18',
    lastVerifiedAt: '',
    staleAfterDays: 120,
    version: '0.5',
    verificationStatus: VERIFICATION_STATUSES.INCOMPLETE,
    summary:
      'Portal URL recorded from park directory, but last-verified timestamp and published playground inspection circular are missing. Requires reviewer verification.',
    plainSummary:
      'Official NDMC link is listed, but inspection rules are not yet verified. Check the portal directly.',
    recordOrigin: RECORD_ORIGINS.OFFICIAL_SOURCE_REF,
    reviewFlag: 'Missing last-verified timestamp and official inspection circular URL.',
    amendmentHistory: [
      {
        version: '0.5',
        date: '2026-03-18',
        status: VERIFICATION_STATUSES.INCOMPLETE,
        note: 'Placeholder created during directory import; awaiting manual verification.',
      },
    ],
  },
  {
    id: 'src-national-services-portal',
    title: 'National Government Services Portal (General Finder)',
    issuingAuthority: 'National Informatics Centre (NIC), Government of India',
    jurisdictionId: 'OTHER-UNSPECIFIED',
    jurisdictionLevel: JURISDICTION_LEVELS.UNSPECIFIED,
    sourceUrl: 'https://services.india.gov.in/',
    publicationDate: '2024-05-01',
    effectiveDate: '2024-05-01',
    lastVerifiedAt: '2025-02-15',
    staleAfterDays: 180,
    version: '1.0',
    verificationStatus: VERIFICATION_STATUSES.STALE,
    summary:
      'Starting point to locate local municipal or state portals when the park operator is not yet mapped. Last verification date is older than 180 days.',
    plainSummary:
      'General directory to find your local government site. Needs a fresh review check.',
    recordOrigin: RECORD_ORIGINS.OFFICIAL_SOURCE_REF,
    reviewFlag: 'Verification date exceeds 180-day freshness threshold.',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2025-02-15',
        status: VERIFICATION_STATUSES.STALE,
        note: 'Awaiting periodic re-verification of link and navigation instructions.',
      },
    ],
  },
  {
    id: 'src-public-work-order-feed-unavailable',
    title: 'Live Municipal Playground Work-Order API Feed',
    issuingAuthority: 'Various Municipal Corporations (Not Connected)',
    jurisdictionId: 'OTHER-UNSPECIFIED',
    jurisdictionLevel: JURISDICTION_LEVELS.UNSPECIFIED,
    sourceUrl: 'https://www.india.gov.in/',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    staleAfterDays: 90,
    version: '0.0',
    verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE,
    summary:
      'No unified public API or live repair work-order status feed exists across Indian municipalities. Civic Help Setu does not fabricate live ticket statuses.',
    plainSummary:
      'Live government repair tracking is not connected here. Keep your own acknowledgement copy.',
    recordOrigin: RECORD_ORIGINS.OFFICIAL_SOURCE_REF,
    reviewFlag: 'Official open feed unavailable; use manual citizen acknowledgement tracking.',
    amendmentHistory: [],
  },
]);

/**
 * Jurisdiction-scoped required vs optional evidence checklist items.
 * Never combines authority-specific items into one unqualified checklist.
 */
export const EVIDENCE_CHECKLIST_BY_JURISDICTION = Object.freeze({
  'IN-KA-BLR-BBMP': [
    {
      id: 'bbmp-park-ward',
      label: 'Confirm park name and BBMP ward number (e.g., from park signage)',
      required: true,
      plainTip: 'This confirms the issue belongs to BBMP rather than a state park or private layout.',
    },
    {
      id: 'bbmp-equipment-desc',
      label: 'Describe exact equipment part and visible safety risk (no child photos)',
      required: true,
      plainTip: 'Example: "Left swing chain hook worn thin" rather than naming or photographing anyone.',
    },
    {
      id: 'bbmp-channel-verify',
      label: 'Verify the active BBMP maintenance or grievance channel on bbmp.gov.in',
      required: true,
      plainTip: 'Portal menu labels change; check the official site before submitting.',
    },
    {
      id: 'bbmp-cordon-note',
      label: 'Note whether temporary caution tape or warning signage is in place',
      required: false,
      plainTip: 'Helps reviewers flag hazards that still need temporary isolation.',
    },
    {
      id: 'bbmp-ack-ref',
      label: 'Record masked complaint/work-order reference after official filing',
      required: false,
      plainTip: 'Only record the non-sensitive reference format you wish to track locally.',
    },
  ],
  'IN-KA-HORT': [
    {
      id: 'hort-park-zone',
      label: 'Confirm state-managed park name and nearest public landmark/gate',
      required: true,
      plainTip: 'Large regional parks have multiple maintenance gates and divisions.',
    },
    {
      id: 'hort-equipment-desc',
      label: 'Describe broken equipment and observable hazard without personal details',
      required: true,
      plainTip: 'Stick to visible metal, bolt, wood, chain, or surfacing facts.',
    },
    {
      id: 'hort-division-check',
      label: 'Confirm Department of Horticulture desk (not municipal ward office)',
      required: true,
      plainTip: 'State horticulture parks follow a separate maintenance authority from BBMP.',
    },
    {
      id: 'hort-inspection-ask',
      label: 'Ask whether a formal safety inspection entry or closure notice exists',
      required: false,
      plainTip: 'Write down the date and summary shared by the office.',
    },
  ],
  'IN-DL-NDMC': [
    {
      id: 'ndmc-park-id',
      label: 'Confirm the park is inside NDMC territory (not DDA, MCD, or Cantonment)',
      required: true,
      plainTip: 'Different agencies manage different Delhi parks; signage usually names the owner.',
    },
    {
      id: 'ndmc-hazard-desc',
      label: 'Record equipment category, visible defect, and date observed',
      required: true,
      plainTip: 'Never upload photos containing faces, children, or vehicle plates.',
    },
    {
      id: 'ndmc-portal-confirm',
      label: 'Re-verify current NDMC Horticulture Wing process on ndmc.gov.in',
      required: true,
      plainTip: 'Our source entry for NDMC is incomplete and must be checked directly.',
    },
    {
      id: 'ndmc-cordon-note',
      label: 'Note if unsafe equipment is still open for public use',
      required: false,
      plainTip: 'Helps document urgency when asking staff to cordon off the item.',
    },
  ],
  'IN-CENTRAL': [
    {
      id: 'central-find-owner',
      label: 'Identify the actual local agency that owns the playground',
      required: true,
      plainTip: 'Central portals give general guidance; a local body usually repairs the park.',
    },
    {
      id: 'central-defect-log',
      label: 'Record factual, non-identifying hazard notes',
      required: true,
      plainTip: 'Avoid child names, ages, schools, phone numbers, or ID numbers.',
    },
    {
      id: 'central-compare-rules',
      label: 'Verify local rules instead of relying on central baseline text',
      required: true,
      plainTip: 'Never assume one national timeline applies to every municipality.',
    },
  ],
  'OTHER-UNSPECIFIED': [
    {
      id: 'other-agency-check',
      label: 'Check park entrance board to identify owner (municipality, authority, or school)',
      required: true,
      plainTip: 'Knowing the exact owner avoids filing in the wrong place.',
    },
    {
      id: 'other-safety-step',
      label: 'Keep children clear of damaged equipment; do not attempt DIY repairs',
      required: true,
      plainTip: 'Call 112 immediately only for active injuries or medical emergencies.',
    },
    {
      id: 'other-evidence-log',
      label: 'Record equipment type, defect summary, public landmark, and observation date',
      required: true,
      plainTip: 'Keep entries privacy-safe with zero personal or child-identifying data.',
    },
    {
      id: 'other-ack-save',
      label: 'Save official acknowledgement date and reference after contacting the office',
      required: false,
      plainTip: 'Helpful if you need to request a written follow-up later.',
    },
  ],
});

/**
 * Plain-language journey steps guiding citizens through accountability tracking.
 */
export const CITIZEN_WORKFLOW_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Pick the correct park authority',
    plainDetail:
      'Parks can belong to a city ward, a state horticulture department, a development authority, or another agency. Always match the authority on the park signage.',
  },
  {
    step: 2,
    title: 'Prioritise immediate child safety',
    plainDetail:
      'Keep children away from visibly loose, sharp, rusted, or broken items. For active injury or emergency, call 112 instead of filling out a tracker form.',
  },
  {
    step: 3,
    title: 'Draft a privacy-safe defect log',
    plainDetail:
      'Record only the park landmark, equipment type, visible defect, and date observed. Check for duplicate logs first and never include names, photos of children, or IDs.',
  },
  {
    step: 4,
    title: 'Submit through the official channel & save reference',
    plainDetail:
      'This tracker does NOT send complaints to government offices. File on the verified official portal, then log the date and masked acknowledgement here.',
  },
  {
    step: 5,
    title: 'Track inspection, work order, and closure evidence',
    plainDetail:
      'Ask the authority for written confirmation of safety inspection, any repair work order, and post-repair check before treating the issue as closed.',
  },
]);

/**
 * Plain-language glossary explaining official civic/maintenance terminology.
 */
export const OFFICIAL_TERMS_GLOSSARY = Object.freeze([
  {
    term: 'Work Order',
    plain: 'An official instruction giving a repair crew permission and scope to fix a broken asset.',
  },
  {
    term: 'Cordoning / Temporary Isolation',
    plain: 'Putting caution tape, barricades, or warning signs around broken equipment so nobody uses it while waiting for repair.',
  },
  {
    term: 'Inspection Record',
    plain: 'A dated written check by an engineer or inspector describing whether equipment is safe, needs repair, or must be closed.',
  },
  {
    term: 'Closure Evidence',
    plain: 'Proof after repair (such as a post-repair inspection reference and findings note) showing the hazard was fixed before reopening.',
  },
  {
    term: 'Jurisdiction Boundary',
    plain: 'The specific government body responsible for a park. One city or department rule does not automatically apply to another.',
  },
  {
    term: 'Superseded / Stale Source',
    plain: 'A source that has either been replaced by a newer version (superseded) or has not been checked recently (stale).',
  },
]);

/**
 * Synthetic demonstration records illustrating the complete accountability chain:
 * defect -> cordon/isolation -> inspection record -> repair work order -> closure evidence.
 * Zero real personal data or live government claims.
 */
export const SYNTHETIC_SEED_RECORDS = Object.freeze([
  {
    recordId: 'PSA-DEMO-201',
    jurisdictionId: 'IN-KA-BLR-BBMP',
    parkId: 'park_ka_blr_002',
    parkName: 'Madhavan Park (Ward 143)',
    landmark: 'North-east children play bay near walking loop',
    equipmentCategory: 'slides',
    defectSummary: 'Top ladder guardrail bolt loose and shaking when lightly tested.',
    observedDate: '2026-12-08',
    stage: ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE,
    origin: RECORD_ORIGINS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    safetyIsolated: true,
    sourceId: 'src-bbmp-parks-portal',
    inspectionRecord: {
      inspectionRef: 'DEMO-INSP-BLR-089',
      inspectedDate: '2026-12-10',
      authorityUnit: 'BBMP South Zone Parks Engineering (Example)',
      outcome: 'hazard_confirmed',
      findings: 'Guardrail fastener threads stripped; temporary caution tape applied.',
      origin: RECORD_ORIGINS.SYNTHETIC_EXAMPLE,
    },
    workOrder: {
      workOrderRef: 'DEMO-WO-BLR-041',
      issuedDate: '2026-12-11',
      scope: 'Replace guardrail carriage bolts with corrosion-resistant fasteners and torque check.',
      contractorLabel: 'Ward Maintenance Crew (Example)',
      status: 'completed_example',
      origin: RECORD_ORIGINS.SYNTHETIC_EXAMPLE,
    },
    closureEvidence: {
      closureRef: 'DEMO-CLOSE-BLR-019',
      closedDate: '2026-12-13',
      verifiedByUnit: 'BBMP South Zone Parks Engineering (Example)',
      checklistConfirmed: [
        'Fasteners replaced and flush with frame',
        'No sharp exposed bolt ends remaining',
        'Caution tape removed only after post-repair check',
      ],
      notes: 'Synthetic walkthrough showing complete accountability closure evidence.',
      origin: RECORD_ORIGINS.SYNTHETIC_EXAMPLE,
    },
    reviewerNotes: [
      {
        id: 'rn-demo-1',
        timestamp: '2026-12-13T16:00:00.000Z',
        role: 'reviewer',
        note: 'All required example evidence references present. Labelled synthetic for demonstration.',
      },
    ],
    auditTrail: [
      {
        id: 'at-201-1',
        timestamp: '2026-12-08T08:00:00.000Z',
        actorRole: 'resident',
        action: 'created',
        fromStage: null,
        toStage: ACCOUNTABILITY_STAGES.REPORTED,
        note: 'Synthetic initial defect logged.',
      },
      {
        id: 'at-201-2',
        timestamp: '2026-12-10T10:30:00.000Z',
        actorRole: 'reviewer',
        action: 'stage_change',
        fromStage: ACCOUNTABILITY_STAGES.REPORTED,
        toStage: ACCOUNTABILITY_STAGES.INSPECTED,
        note: 'Linked synthetic inspection record DEMO-INSP-BLR-089.',
      },
      {
        id: 'at-201-3',
        timestamp: '2026-12-11T09:15:00.000Z',
        actorRole: 'reviewer',
        action: 'stage_change',
        fromStage: ACCOUNTABILITY_STAGES.INSPECTED,
        toStage: ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED,
        note: 'Linked synthetic repair work order DEMO-WO-BLR-041.',
      },
      {
        id: 'at-201-4',
        timestamp: '2026-12-13T15:30:00.000Z',
        actorRole: 'reviewer',
        action: 'stage_change',
        fromStage: ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED,
        toStage: ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE,
        note: 'Closure evidence DEMO-CLOSE-BLR-019 attached and verified in example flow.',
      },
    ],
    createdAt: '2026-12-08T08:00:00.000Z',
    updatedAt: '2026-12-13T16:00:00.000Z',
  },
  {
    recordId: 'PSA-DEMO-202',
    jurisdictionId: 'IN-KA-HORT',
    parkId: 'park_ka_blr_001',
    parkName: 'Cubbon Park (Sri Chamarajendra Park)',
    landmark: 'Children play corner near Bal Bhavan side pathway',
    equipmentCategory: 'swings',
    defectSummary: 'Left swing suspension S-hook visibly worn thin and seat plank cracked.',
    observedDate: '2026-12-16',
    stage: ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED,
    origin: RECORD_ORIGINS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    safetyIsolated: true,
    sourceId: 'src-ka-horticulture-portal',
    inspectionRecord: {
      inspectionRef: 'DEMO-INSP-HORT-412',
      inspectedDate: '2026-12-17',
      authorityUnit: 'Department of Horticulture Division (Example)',
      outcome: 'hazard_confirmed',
      findings: 'Swing bay removed from service with warning signage awaiting hardware replacement.',
      origin: RECORD_ORIGINS.SYNTHETIC_EXAMPLE,
    },
    workOrder: {
      workOrderRef: 'DEMO-WO-HORT-104',
      issuedDate: '2026-12-19',
      scope: 'Replace worn suspension chains, S-hooks, and cracked seat plank.',
      contractorLabel: 'Horticulture Hardware Team (Example)',
      status: 'open_example',
      origin: RECORD_ORIGINS.SYNTHETIC_EXAMPLE,
    },
    closureEvidence: null,
    reviewerNotes: [
      {
        id: 'rn-demo-2',
        timestamp: '2026-12-19T12:00:00.000Z',
        role: 'reviewer',
        note: 'Closure evidence not yet posted. Keep swing bay cordoned off in example scenario.',
      },
    ],
    auditTrail: [
      {
        id: 'at-202-1',
        timestamp: '2026-12-16T09:15:00.000Z',
        actorRole: 'resident',
        action: 'created',
        fromStage: null,
        toStage: ACCOUNTABILITY_STAGES.REPORTED,
        note: 'Synthetic defect logged.',
      },
      {
        id: 'at-202-2',
        timestamp: '2026-12-17T11:20:00.000Z',
        actorRole: 'reviewer',
        action: 'stage_change',
        fromStage: ACCOUNTABILITY_STAGES.REPORTED,
        toStage: ACCOUNTABILITY_STAGES.INSPECTED,
        note: 'Linked synthetic inspection DEMO-INSP-HORT-412.',
      },
      {
        id: 'at-202-3',
        timestamp: '2026-12-19T11:45:00.000Z',
        actorRole: 'reviewer',
        action: 'stage_change',
        fromStage: ACCOUNTABILITY_STAGES.INSPECTED,
        toStage: ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED,
        note: 'Linked synthetic work order DEMO-WO-HORT-104.',
      },
    ],
    createdAt: '2026-12-16T09:15:00.000Z',
    updatedAt: '2026-12-19T12:00:00.000Z',
  },
  {
    recordId: 'PSA-DEMO-203',
    jurisdictionId: 'IN-DL-NDMC',
    parkId: 'park_dl_nd_001',
    parkName: 'Lodhi Gardens',
    landmark: 'Outdoor fitness & family clearing off west track',
    equipmentCategory: 'pathway_surface',
    defectSummary: 'Impact-absorbing rubber mat edge lifted near climbing steps causing trip risk.',
    observedDate: '2026-12-22',
    stage: ACCOUNTABILITY_STAGES.CORDONED_AWAITING_INSPECTION,
    origin: RECORD_ORIGINS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    safetyIsolated: false,
    sourceId: 'src-ndmc-horticulture-incomplete',
    inspectionRecord: null,
    workOrder: null,
    closureEvidence: null,
    reviewerNotes: [
      {
        id: 'rn-demo-3',
        timestamp: '2026-12-22T14:00:00.000Z',
        role: 'reviewer',
        note: 'Flagged: NDMC source metadata is incomplete and no official inspection record is linked.',
      },
    ],
    auditTrail: [
      {
        id: 'at-203-1',
        timestamp: '2026-12-22T07:30:00.000Z',
        actorRole: 'resident',
        action: 'created',
        fromStage: null,
        toStage: ACCOUNTABILITY_STAGES.REPORTED,
        note: 'Synthetic defect logged.',
      },
      {
        id: 'at-203-2',
        timestamp: '2026-12-22T13:55:00.000Z',
        actorRole: 'reviewer',
        action: 'stage_change',
        fromStage: ACCOUNTABILITY_STAGES.REPORTED,
        toStage: ACCOUNTABILITY_STAGES.CORDONED_AWAITING_INSPECTION,
        note: 'Escalation precaution added; awaiting published inspection entry.',
      },
    ],
    createdAt: '2026-12-22T07:30:00.000Z',
    updatedAt: '2026-12-22T14:00:00.000Z',
  },
]);
