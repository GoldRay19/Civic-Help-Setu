/**
 * @file catalog.js
 * @description Jurisdiction-specific, versioned sample catalog for the District Public
 * Cremation and Burial Facility Service Standards Disclosure Monitor (#5455).
 *
 * RELIABILITY POLICY:
 * - No fabricated fees, statutory deadlines, phone numbers, email addresses, person names,
 *   eligibility criteria, or guaranteed outcomes appear anywhere in this catalog.
 * - Official URLs point strictly to verified root government portals already documented in
 *   this repository (.gov.in / .nic.in).
 * - Entries demonstrate real-world disclosure states (current, stale, conflicting, superseded,
 *   and unverified pending notices) for civic-interest monitoring and workflow preparation.
 */

export const SCHEMA_VERSION = '2026.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-25';
export const DEFAULT_STALE_AFTER_DAYS = 180;

export const FACILITY_TYPES = Object.freeze({
  electric_crematorium: {
    id: 'electric_crematorium',
    label: 'Electric Crematorium',
  },
  cng_crematorium: {
    id: 'cng_crematorium',
    label: 'CNG Crematorium',
  },
  traditional_wood_crematorium: {
    id: 'traditional_wood_crematorium',
    label: 'Traditional Wood Crematorium',
  },
  burial_ground: {
    id: 'burial_ground',
    label: 'Public Burial Ground',
  },
  cemetery: {
    id: 'cemetery',
    label: 'Public Cemetery',
  },
  composite_facility: {
    id: 'composite_facility',
    label: 'Composite Facility (Cremation & Burial)',
  },
});

export const PROCESS_STAGES = Object.freeze({
  draft_disclosure: {
    id: 'draft_disclosure',
    label: 'Draft Disclosure',
    description:
      'Preliminary disclosure entry being compiled from published local-body documents. Not yet ready for resident reliance as a current standard.',
    tone: 'neutral',
  },
  published_standard: {
    id: 'published_standard',
    label: 'Published Standard',
    description:
      'Service standard disclosure linked to an official authority portal with recorded effective and verification dates. Still verify live status directly with the authority.',
    tone: 'ok',
  },
  under_review: {
    id: 'under_review',
    label: 'Under Review',
    description:
      'A disclosure or reported discrepancy is queued for verification against the responsible authority portal. Do not treat pending review items as confirmed findings.',
    tone: 'info',
  },
  conflict_flagged: {
    id: 'conflict_flagged',
    label: 'Conflict Flagged',
    description:
      'Two or more active official sources or notices appear to state different standards for the same jurisdiction or facility. Confirm the controlling order directly with the authority.',
    tone: 'warn',
  },
  superseded: {
    id: 'superseded',
    label: 'Superseded',
    description:
      'Replaced by a newer published version. Retained strictly for audit history and version comparison.',
    tone: 'muted',
  },
  archived: {
    id: 'archived',
    label: 'Archived',
    description:
      'Closed historical record kept for transparency. No active service standard reliance should be placed on an archived record.',
    tone: 'muted',
  },
});

/**
 * Allowed workflow transitions for disclosure monitor review state.
 * Enforces auditable progression and prevents silently resurrecting archived records.
 */
export const ALLOWED_STAGE_TRANSITIONS = Object.freeze({
  draft_disclosure: ['under_review', 'published_standard', 'archived'],
  published_standard: ['under_review', 'conflict_flagged', 'superseded', 'archived'],
  under_review: ['published_standard', 'conflict_flagged', 'superseded', 'archived'],
  conflict_flagged: ['under_review', 'published_standard', 'superseded', 'archived'],
  superseded: ['archived'],
  archived: [],
});

export const INFORMATION_LAYERS = Object.freeze({
  official: {
    id: 'official',
    label: 'Verified Official Information',
    badge: 'Official Source',
    notice:
      'Read-only disclosure metadata linked to official public-sector portals. Always confirm live notices and schedules directly on the authority portal.',
  },
  observation: {
    id: 'observation',
    label: 'User-Submitted Observations',
    badge: 'Unverified — Not Official',
    notice:
      'Community observations and discrepancy reports submitted locally. Unverified reports are never labeled as official findings and never modify official records.',
  },
  private_note: {
    id: 'private_note',
    label: 'Private Local Notes',
    badge: 'Private — Local Only',
    notice:
      'Personal enquiry reminders stored strictly in this browser session. Never published, never transmitted, and redacted by default when exporting.',
  },
});

export const CORRECTION_REPORT_TYPES = Object.freeze([
  { id: 'stale_source', label: 'Stale or outdated disclosure' },
  { id: 'broken_url', label: 'Broken or moved official source URL' },
  { id: 'conflicting_info', label: 'Conflicting official notice or version' },
  { id: 'wrong_authority', label: 'Incorrect managing authority ownership' },
  { id: 'missing_notice', label: 'Missing recent revision or maintenance notice' },
  { id: 'terminology_unclear', label: 'Unclear status terminology or wording' },
  { id: 'other', label: 'Other factual discrepancy' },
]);

export const DEPENDENCY_STATUSES = Object.freeze({
  recorded: { id: 'recorded', label: 'Reference Recorded' },
  pending_verification: { id: 'pending_verification', label: 'Pending Authority Verification' },
  not_disclosed: { id: 'not_disclosed', label: 'Not Disclosed Publicly' },
  not_applicable: { id: 'not_applicable', label: 'Not Applicable in Jurisdiction' },
});

export const MILESTONE_STATUSES = Object.freeze({
  pending: { id: 'pending', label: 'Pending' },
  in_progress: { id: 'in_progress', label: 'In Progress' },
  blocked_dependency: { id: 'blocked_dependency', label: 'Waiting on Dependency' },
  completed: { id: 'completed', label: 'Completed' },
});

export const JURISDICTIONS = Object.freeze([
  {
    id: 'mh-bmc',
    name: 'Maharashtra — Brihanmumbai Municipal Corporation (BMC)',
    shortLabel: 'Maharashtra (BMC)',
    state: 'Maharashtra',
    localBodyType: 'Municipal Corporation',
    governingFramework:
      'Published municipal bylaws and Public Health Department facility operating disclosures (verify current text directly on the portal).',
    officialPortalUrl: 'https://portal.mcgm.gov.in/',
    officialPortalTitle: 'Brihanmumbai Municipal Corporation Official Portal',
    terminologyNotes: [
      {
        term: 'Smshanbhoomi / Electric & CNG Crematorium',
        meaning:
          'Public cremation facility administered at ward level under the municipal Public Health Department.',
      },
      {
        term: 'Published Fee & Service Board',
        meaning:
          'On-site display board mandated by local resolution; verify active rates directly at the facility or official portal.',
      },
    ],
  },
  {
    id: 'ka-bbmp',
    name: 'Karnataka — Bruhat Bengaluru Mahanagara Palike (BBMP)',
    shortLabel: 'Karnataka (BBMP)',
    state: 'Karnataka',
    localBodyType: 'Municipal Corporation',
    governingFramework:
      'Municipal corporation citizen-charter disclosures and zonal facility standards (rules vary by ward and managing agency).',
    officialPortalUrl: 'https://bbmp.gov.in/',
    officialPortalTitle: 'BBMP Official Municipal Portal',
    terminologyNotes: [
      {
        term: 'Zonal Public Crematorium / Burial Register',
        meaning:
          'Facility-level service and maintenance records overseen through zonal health and engineering wings.',
      },
      {
        term: 'Citizen Charter Disclosure',
        meaning:
          'Public statement of expected facility services and enquiry channels published by the municipal body.',
      },
    ],
  },
  {
    id: 'dl-mcd',
    name: 'NCT of Delhi — Municipal Corporation of Delhi (MCD)',
    shortLabel: 'Delhi (MCD)',
    state: 'Delhi',
    localBodyType: 'Municipal Corporation',
    governingFramework:
      'Municipal public-health cremation and burial facility disclosures and online grievance routing.',
    officialPortalUrl: 'https://mcdonline.nic.in/',
    officialPortalTitle: 'Municipal Corporation of Delhi Official Portal',
    terminologyNotes: [
      {
        term: 'CNG / Electric / Wood Platform Allocation',
        meaning:
          'Facility-specific chamber or platform type governed by local operating notices; availability may change during maintenance.',
      },
      {
        term: 'Maintenance Suspension Notice',
        meaning:
          'Temporary public notice issued when a furnace, utility line, or burial section is under repair or inspection.',
      },
    ],
  },
  {
    id: 'up-ulb',
    name: 'Uttar Pradesh — Urban Local Body Framework (Lucknow Reference)',
    shortLabel: 'Uttar Pradesh (ULB)',
    state: 'Uttar Pradesh',
    localBodyType: 'Municipal Corporation (Nagar Nigam)',
    governingFramework:
      'Municipal service standards disclosures published at city level with state-level public grievance portal cross-reference.',
    officialPortalUrl: 'https://lmc.up.nic.in/',
    officialPortalTitle: 'Lucknow Municipal Corporation Official Portal',
    terminologyNotes: [
      {
        term: 'Mokshadham / Antyeshti Sthal / Kabristan',
        meaning:
          'Local terminology for public cremation grounds and burial sites; management custody varies between ULB, board, and registered bodies.',
      },
      {
        term: 'JanSunwai Reference',
        meaning:
          'State-level grievance filing platform for civic service follow-up when local-body responses are delayed.',
      },
    ],
  },
  {
    id: 'in-national',
    name: 'National Reference — General Municipal & Panchayati Raj Directory',
    shortLabel: 'National Reference',
    state: 'All States & UTs',
    localBodyType: 'Cross-Jurisdiction Directory',
    governingFramework:
      'Rules, charges, operating hours, and maintenance oversight for cremation and burial grounds are set locally — no single national rule applies everywhere.',
    officialPortalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    officialPortalTitle: 'National Portal of India — State and UT Websites',
    terminologyNotes: [
      {
        term: 'Managing Authority vs. Land Record Custodian',
        meaning:
          'Site maintenance and registers are managed by the ULB/Panchayat/board, while underlying land records may sit with District Revenue or Municipal Estate.',
      },
    ],
  },
]);

export const AUTHORITIES = Object.freeze([
  {
    id: 'auth-bmc-health',
    jurisdictionId: 'mh-bmc',
    name: 'Municipal Public Health Department (Site Oversight Role)',
    ownershipLayer: 'Facility standards disclosure & ward maintenance custody',
    escalationAuthority: 'Ward / Zonal Municipal Commissioner Office (verify current designation on portal)',
    portalUrl: 'https://portal.mcgm.gov.in/',
    contactDisclosureNote:
      'Contact details are not hardcoded here. Verify current ward desk details on the official portal.',
  },
  {
    id: 'auth-bbmp-zone',
    jurisdictionId: 'ka-bbmp',
    name: 'Zonal Municipal Health & Engineering Wing',
    ownershipLayer: 'Zonal facility operations, utility uptime, and public display board disclosures',
    escalationAuthority: 'Zonal Commissioner / Municipal Grievance Redressal Desk',
    portalUrl: 'https://bbmp.gov.in/',
    contactDisclosureNote:
      'Contact details are not hardcoded here. Check the current zonal directory on bbmp.gov.in.',
  },
  {
    id: 'auth-mcd-health',
    jurisdictionId: 'dl-mcd',
    name: 'Municipal Corporation Public Health Wing',
    ownershipLayer: 'Cremation/burial facility standards disclosure & online grievance intake',
    escalationAuthority: 'MCD Public Grievance Portal / Deputy Commissioner (Zone)',
    portalUrl: 'https://mcdonline.nic.in/portal/grievance',
    contactDisclosureNote:
      'Contact details are not hardcoded here. Use the official MCD grievance portal to confirm active office routing.',
  },
  {
    id: 'auth-up-ulb',
    jurisdictionId: 'up-ulb',
    name: 'Nagar Nigam Health & Civic Works Section',
    ownershipLayer: 'City-level facility sanitation, water supply, and register maintenance oversight',
    escalationAuthority: 'UP JanSunwai Public Grievance Portal (jansunwai.up.nic.in)',
    portalUrl: 'https://jansunwai.up.nic.in/',
    contactDisclosureNote:
      'Contact details are not hardcoded here. Verify active municipal officer details on lmc.up.nic.in or jansunwai.up.nic.in.',
  },
  {
    id: 'auth-local-directory',
    jurisdictionId: 'in-national',
    name: 'Responsible State / District Local Body (Locate via Official Directory)',
    ownershipLayer: 'Jurisdiction-specific ownership — Urban Local Body, Cantonment Board, or Gram Panchayat',
    escalationAuthority: 'District Administration / State Urban or Panchayati Raj Department',
    portalUrl: 'https://mohua.gov.in/',
    contactDisclosureNote:
      'Locate the responsible municipal or panchayat office via india.gov.in before filing an enquiry.',
  },
]);

/**
 * Sample facility service standards disclosure records.
 * Every record uses clearly framed illustrative disclosure codes (never pretending to be
 * a real individual's record or fabricated fee schedule).
 */
export const INITIAL_DISCLOSURE_RECORDS = Object.freeze([
  {
    id: 'cbsm-mh-001',
    publicCode: 'DISCL-MH-ELEC-01',
    jurisdictionId: 'mh-bmc',
    authorityId: 'auth-bmc-health',
    facilityLabel: 'District Electric Crematorium — Standards Disclosure Profile (Sample)',
    facilityType: 'electric_crematorium',
    processStage: 'published_standard',
    currentVersion: 'v2',
    serviceStandardSummary:
      'Tracks public availability of on-site service standard boards, published fee-schedule references, accessibility ramps, running water, and furnace-maintenance notices. Exact charges, hours, and documentation rules must be confirmed directly on the official municipal portal.',
    disclosedFeeNote:
      'Not specified in this monitor — verify the active board resolution and fee schedule on portal.mcgm.gov.in.',
    disclosedDeadlineNote:
      'No statutory turnaround deadline hardcoded — confirm published citizen-charter timelines directly with the authority.',
    disclosedContactNote:
      'Not stored here — verify the active ward health office channel on portal.mcgm.gov.in.',
    officialSource: {
      title: 'Brihanmumbai Municipal Corporation Official Portal — Public Health Disclosures',
      url: 'https://portal.mcgm.gov.in/',
      jurisdiction: 'Maharashtra (BMC)',
      publicationDate: '2026-07-10',
      effectiveDate: '2026-08-01',
      lastVerifiedDate: '2026-11-15',
      schemaVersion: SCHEMA_VERSION,
      statementFingerprint: 'hours:portal-verify|board:required|accessibility:tracked',
    },
    secondarySources: [],
    versionHistory: [
      {
        version: 'v1',
        effectiveDate: '2025-04-01',
        publicationDate: '2025-03-18',
        lastVerifiedDate: '2025-10-05',
        sourceTitle: 'BMC Official Portal (Archived Prior Disclosure Reference)',
        sourceUrl: 'https://portal.mcgm.gov.in/',
        status: 'superseded',
        summary: 'Initial service-standard disclosure tracking entry (sanitation, water, and signage checklist).',
        fields: {
          accessibilityCheck: 'Not explicitly listed',
          maintenanceNoticeField: 'Manual board notice only',
          feeScheduleReference: 'Portal verification required',
        },
      },
      {
        version: 'v2',
        effectiveDate: '2026-08-01',
        publicationDate: '2026-07-10',
        lastVerifiedDate: '2026-11-15',
        sourceTitle: 'Brihanmumbai Municipal Corporation Official Portal — Public Health Disclosures',
        sourceUrl: 'https://portal.mcgm.gov.in/',
        status: 'published_standard',
        summary: 'Added accessibility ramp verification prompt, water/sanitation inspection dependency, and online notice linkage.',
        fields: {
          accessibilityCheck: 'Tracked as explicit disclosure item',
          maintenanceNoticeField: 'On-site board + portal verification prompt',
          feeScheduleReference: 'Portal verification required',
        },
      },
    ],
    notices: [
      {
        id: 'not-mh-01',
        title: 'Annual disclosure re-verification reminder (sample tracking entry)',
        kind: 'verification_notice',
        publishedDate: '2026-11-15',
        effectiveDate: '2026-11-15',
        status: 'active',
        sourceUrl: 'https://portal.mcgm.gov.in/',
        summary:
          'Residents preparing an enquiry should re-check current ward-level operating hours and maintenance bulletins on the official portal.',
      },
    ],
    dependencies: [
      {
        id: 'dep-mh-01',
        label: 'Municipal public-health board display verification',
        ownerRole: 'Ward Health Oversight',
        status: 'recorded',
        note: 'Confirm whether the physical notice board matches the current portal disclosure.',
      },
      {
        id: 'dep-mh-02',
        label: 'Furnace & emission-stack compliance disclosure reference',
        ownerRole: 'Municipal Engineering / State Pollution Control Board',
        status: 'pending_verification',
        note: 'Verify latest publicly released compliance summary before drawing conclusions.',
      },
      {
        id: 'dep-mh-03',
        label: 'Accessibility, seating, drinking water & sanitation inspection note',
        ownerRole: 'Zonal Maintenance Wing',
        status: 'recorded',
        note: 'Confirm step-free approach, clean restrooms, and potable water availability.',
      },
    ],
    followUpMilestones: [
      {
        id: 'ms-mh-01',
        title: 'Confirm current official notice board & fee-schedule link',
        ownerRole: 'Resident / Community Reviewer',
        status: 'completed',
        dependsOnDependencyId: 'dep-mh-01',
        notes: 'Portal URL checked against official .gov.in directory.',
      },
      {
        id: 'ms-mh-02',
        title: 'Record verification status of emission/stack compliance reference',
        ownerRole: 'Public-Interest Monitor',
        status: 'pending',
        dependsOnDependencyId: 'dep-mh-02',
        notes: 'Awaiting published authority reference; do not assume compliance or violation.',
      },
    ],
    statusHistory: [
      {
        id: 'hist-mh-01',
        timestamp: '2025-04-01T09:00:00Z',
        fromStage: 'draft_disclosure',
        toStage: 'published_standard',
        actorRole: 'Catalog Maintainer',
        note: 'Initial v1 disclosure entry recorded with portal.mcgm.gov.in reference.',
      },
      {
        id: 'hist-mh-02',
        timestamp: '2026-08-01T10:30:00Z',
        fromStage: 'published_standard',
        toStage: 'published_standard',
        actorRole: 'Catalog Maintainer',
        note: 'Version updated from v1 to v2 to include accessibility and maintenance-notice tracking fields.',
      },
    ],
  },
  {
    id: 'cbsm-dl-002',
    publicCode: 'DISCL-DL-CNG-02',
    jurisdictionId: 'dl-mcd',
    authorityId: 'auth-mcd-health',
    facilityLabel: 'Zonal CNG Crematorium — Notice Conflict Profile (Sample)',
    facilityType: 'cng_crematorium',
    processStage: 'conflict_flagged',
    currentVersion: 'v2',
    serviceStandardSummary:
      'Demonstrates conflict flagging when two active official references contain mismatched operational status disclosures (e.g., an active portal listing vs. an active temporary maintenance notice). Confirm controlling status directly with the responsible authority.',
    disclosedFeeNote:
      'Not specified in this monitor — verify current authorised schedule on mcdonline.nic.in.',
    disclosedDeadlineNote:
      'No statutory turnaround deadline hardcoded — confirm published redressal timelines on the official grievance portal.',
    disclosedContactNote:
      'Not stored here — route enquiries through mcdonline.nic.in/portal/grievance.',
    officialSource: {
      title: 'MCD Official Portal — Public Health Facility Standards',
      url: 'https://mcdonline.nic.in/',
      jurisdiction: 'Delhi (MCD)',
      publicationDate: '2026-09-01',
      effectiveDate: '2026-09-10',
      lastVerifiedDate: '2026-10-20',
      schemaVersion: SCHEMA_VERSION,
      statementFingerprint: 'chamber-status:operational|notice-check:normal',
    },
    secondarySources: [
      {
        title: 'MCD Online Grievance & Notice Reference (Sample Conflict Entry)',
        url: 'https://mcdonline.nic.in/portal/grievance',
        jurisdiction: 'Delhi (MCD)',
        publicationDate: '2026-10-12',
        effectiveDate: '2026-10-15',
        lastVerifiedDate: '2026-10-21',
        schemaVersion: SCHEMA_VERSION,
        statementFingerprint: 'chamber-status:partial-maintenance|notice-check:verify-alternate',
      },
    ],
    versionHistory: [
      {
        version: 'v1',
        effectiveDate: '2026-01-15',
        publicationDate: '2026-01-05',
        lastVerifiedDate: '2026-02-01',
        sourceTitle: 'MCD Official Portal — Baseline Disclosure',
        sourceUrl: 'https://mcdonline.nic.in/',
        status: 'superseded',
        summary: 'Baseline service standard tracking entry for CNG chambers.',
        fields: {
          chamberStatus: 'Operational (verify live)',
          maintenanceNoticeField: 'None recorded',
          feeScheduleReference: 'Portal verification required',
        },
      },
      {
        version: 'v2',
        effectiveDate: '2026-09-10',
        publicationDate: '2026-09-01',
        lastVerifiedDate: '2026-10-20',
        sourceTitle: 'MCD Official Portal — Public Health Facility Standards',
        sourceUrl: 'https://mcdonline.nic.in/',
        status: 'conflict_flagged',
        summary: 'Flagged for conflicting operational status statement across two active portal references.',
        fields: {
          chamberStatus: 'Conflicting active references (re-verify)',
          maintenanceNoticeField: 'Check alternate facility notice',
          feeScheduleReference: 'Portal verification required',
        },
      },
    ],
    notices: [
      {
        id: 'not-dl-01',
        title: 'Active source discrepancy requires authority confirmation',
        kind: 'conflict_notice',
        publishedDate: '2026-10-21',
        effectiveDate: '2026-10-21',
        status: 'active',
        sourceUrl: 'https://mcdonline.nic.in/portal/grievance',
        summary:
          'One active reference lists normal status while a secondary reference indicates partial maintenance. Treat neither as final until confirmed by the managing office.',
      },
    ],
    dependencies: [
      {
        id: 'dep-dl-01',
        label: 'Authoritative furnace-availability confirmation order',
        ownerRole: 'Zonal Public Health Office',
        status: 'pending_verification',
        note: 'Required to clear the conflict flag between active references.',
      },
      {
        id: 'dep-dl-02',
        label: 'Alternate nearby facility routing notice',
        ownerRole: 'Municipal Control / Public Health Wing',
        status: 'not_disclosed',
        note: 'Confirm whether an official alternate facility notice is published during repairs.',
      },
    ],
    followUpMilestones: [
      {
        id: 'ms-dl-01',
        title: 'Reconcile conflicting chamber status against current MCD notice',
        ownerRole: 'Public-Interest Monitor',
        status: 'blocked_dependency',
        dependsOnDependencyId: 'dep-dl-01',
        notes: 'Waiting on confirmed authority clarification before transitioning to Published Standard.',
      },
    ],
    statusHistory: [
      {
        id: 'hist-dl-01',
        timestamp: '2026-01-15T09:00:00Z',
        fromStage: 'draft_disclosure',
        toStage: 'published_standard',
        actorRole: 'Catalog Maintainer',
        note: 'Initial baseline v1 entry added.',
      },
      {
        id: 'hist-dl-02',
        timestamp: '2026-10-21T14:15:00Z',
        fromStage: 'published_standard',
        toStage: 'conflict_flagged',
        actorRole: 'Source Validation Engine',
        note: 'Flagged mismatch between two active official portal references.',
      },
    ],
  },
  {
    id: 'cbsm-ka-003',
    publicCode: 'DISCL-KA-BUR-03',
    jurisdictionId: 'ka-bbmp',
    authorityId: 'auth-bbmp-zone',
    facilityLabel: 'Public Burial Ground & Cemetery Register — Stale Source Profile (Sample)',
    facilityType: 'burial_ground',
    processStage: 'under_review',
    currentVersion: 'v1',
    serviceStandardSummary:
      'Monitors public disclosure of burial-ground boundary upkeep, water/lighting/pathway standards, and register-enquiry instructions. Marked stale because the recorded last-verified date exceeds the 180-day review window.',
    disclosedFeeNote:
      'Not specified in this monitor — verify authorised burial/plot charges directly via bbmp.gov.in or the managing office.',
    disclosedDeadlineNote:
      'No statutory turnaround deadline hardcoded — confirm current citizen-charter expectations directly with the zonal office.',
    disclosedContactNote:
      'Not stored here — locate the zonal office via bbmp.gov.in.',
    officialSource: {
      title: 'BBMP Official Municipal Portal — Zonal Civic Disclosures',
      url: 'https://bbmp.gov.in/',
      jurisdiction: 'Karnataka (BBMP)',
      publicationDate: '2025-11-10',
      effectiveDate: '2025-12-01',
      lastVerifiedDate: '2026-03-10',
      schemaVersion: SCHEMA_VERSION,
      statementFingerprint: 'register:zonal-verify|water:tracked|lighting:tracked',
    },
    secondarySources: [],
    versionHistory: [
      {
        version: 'v1',
        effectiveDate: '2025-12-01',
        publicationDate: '2025-11-10',
        lastVerifiedDate: '2026-03-10',
        sourceTitle: 'BBMP Official Municipal Portal — Zonal Civic Disclosures',
        sourceUrl: 'https://bbmp.gov.in/',
        status: 'under_review',
        summary: 'Initial zonal burial-ground standards disclosure tracking record; due for re-verification.',
        fields: {
          accessibilityCheck: 'Pathway & seating status pending re-verification',
          registerAccessNote: 'Verify custody (ULB vs. board/trust)',
          feeScheduleReference: 'Portal verification required',
        },
      },
    ],
    notices: [
      {
        id: 'not-ka-01',
        title: 'Stale verification window — re-check official portal',
        kind: 'stale_notice',
        publishedDate: '2026-09-07',
        effectiveDate: '2026-09-07',
        status: 'active',
        sourceUrl: 'https://bbmp.gov.in/',
        summary:
          'Last verification date is more than 180 days old relative to the reference date. Verify latest zonal circulars directly before relying on this profile.',
      },
    ],
    dependencies: [
      {
        id: 'dep-ka-01',
        label: 'Custody confirmation (ULB vs. Cantonment / Board / Registered Trust)',
        ownerRole: 'Zonal Municipal Office / Land Record Custodian',
        status: 'pending_verification',
        note: 'Underlying land survey/title custody may differ from day-to-day burial register custody.',
      },
      {
        id: 'dep-ka-02',
        label: 'Lighting, perimeter safety & drainage disclosure update',
        ownerRole: 'Zonal Engineering Wing',
        status: 'not_disclosed',
        note: 'No recent public maintenance disclosure recorded in this sample monitor.',
      },
    ],
    followUpMilestones: [
      {
        id: 'ms-ka-01',
        title: 'Re-verify bbmp.gov.in zonal notice and update verification date',
        ownerRole: 'Public-Interest Monitor',
        status: 'in_progress',
        dependsOnDependencyId: 'dep-ka-01',
        notes: 'Check whether a newer circular supersedes the 2025-12-01 baseline.',
      },
    ],
    statusHistory: [
      {
        id: 'hist-ka-01',
        timestamp: '2025-12-01T08:00:00Z',
        fromStage: 'draft_disclosure',
        toStage: 'published_standard',
        actorRole: 'Catalog Maintainer',
        note: 'Initial v1 disclosure record published.',
      },
      {
        id: 'hist-ka-02',
        timestamp: '2026-09-10T11:00:00Z',
        fromStage: 'published_standard',
        toStage: 'under_review',
        actorRole: 'Freshness Review Policy',
        note: 'Moved to Under Review after crossing the 180-day re-verification threshold.',
      },
    ],
  },
  {
    id: 'cbsm-up-004',
    publicCode: 'DISCL-UP-CMP-04',
    jurisdictionId: 'up-ulb',
    authorityId: 'auth-up-ulb',
    facilityLabel: 'Composite Cremation & Burial Facility — Sanitation & Water Standards (Sample)',
    facilityType: 'composite_facility',
    processStage: 'published_standard',
    currentVersion: 'v1',
    serviceStandardSummary:
      'Tracks disclosure of essential amenities (running water, shelter, accessible approach, waste/sanitation upkeep) and grievance-portal routing for urban local body facilities in Uttar Pradesh.',
    disclosedFeeNote:
      'Not specified in this monitor — verify active Nagar Nigam resolutions and official rate boards on lmc.up.nic.in.',
    disclosedDeadlineNote:
      'No statutory turnaround deadline hardcoded — check active JanSunwai tracking expectations on jansunwai.up.nic.in.',
    disclosedContactNote:
      'Not stored here — route formal service enquiries via jansunwai.up.nic.in or the municipal office.',
    officialSource: {
      title: 'Lucknow Municipal Corporation Official Portal',
      url: 'https://lmc.up.nic.in/',
      jurisdiction: 'Uttar Pradesh (ULB)',
      publicationDate: '2026-08-20',
      effectiveDate: '2026-09-01',
      lastVerifiedDate: '2026-12-01',
      schemaVersion: SCHEMA_VERSION,
      statementFingerprint: 'water:tracked|sanitation:tracked|grievance:jansunwai',
    },
    secondarySources: [],
    versionHistory: [
      {
        version: 'v1',
        effectiveDate: '2026-09-01',
        publicationDate: '2026-08-20',
        lastVerifiedDate: '2026-12-01',
        sourceTitle: 'Lucknow Municipal Corporation Official Portal',
        sourceUrl: 'https://lmc.up.nic.in/',
        status: 'published_standard',
        summary: 'Current composite facility amenities and official grievance-routing tracking entry.',
        fields: {
          accessibilityCheck: 'Step-free approach & shelter tracked',
          maintenanceNoticeField: 'Cross-referenced with JanSunwai portal',
          feeScheduleReference: 'Portal verification required',
        },
      },
    ],
    notices: [
      {
        id: 'not-up-01',
        title: 'Jurisdiction reminder: verify exact local-body rules',
        kind: 'info_notice',
        publishedDate: '2026-12-01',
        effectiveDate: '2026-12-01',
        status: 'active',
        sourceUrl: 'https://jansunwai.up.nic.in/',
        summary:
          'Rural Antyeshti Sthal / Gram Panchayat facilities and urban Nagar Nigam facilities follow separate local rules and oversight departments.',
      },
    ],
    dependencies: [
      {
        id: 'dep-up-01',
        label: 'Running water & sanitation maintenance responsibility record',
        ownerRole: 'Nagar Nigam Civic Works / Health Section',
        status: 'recorded',
        note: 'Confirm responsible local wing before submitting a maintenance enquiry.',
      },
      {
        id: 'dep-up-02',
        label: 'Wood-supply / fuel disclosure reference (for wood-based platforms)',
        ownerRole: 'Managing Local Body',
        status: 'not_disclosed',
        note: 'Do not assume rates; verify authorised notices at the facility.',
      },
    ],
    followUpMilestones: [
      {
        id: 'ms-up-01',
        title: 'Verify official portal and JanSunwai grievance routing URL',
        ownerRole: 'Resident / Community Reviewer',
        status: 'completed',
        dependsOnDependencyId: 'dep-up-01',
        notes: 'Both .nic.in portal references validated.',
      },
    ],
    statusHistory: [
      {
        id: 'hist-up-01',
        timestamp: '2026-09-01T10:00:00Z',
        fromStage: 'draft_disclosure',
        toStage: 'published_standard',
        actorRole: 'Catalog Maintainer',
        note: 'Composite facility disclosure profile published with verified .nic.in source.',
      },
    ],
  },
  {
    id: 'cbsm-nat-005',
    publicCode: 'DISCL-NAT-WOOD-05',
    jurisdictionId: 'in-national',
    authorityId: 'auth-local-directory',
    facilityLabel: 'Traditional Wood Crematorium — Prior Baseline (Superseded Example)',
    facilityType: 'traditional_wood_crematorium',
    processStage: 'superseded',
    currentVersion: 'v1',
    supersededById: 'cbsm-mh-001',
    serviceStandardSummary:
      'Retained purely to demonstrate superseded disclosure history and cross-jurisdiction non-assumption: residents must switch to their exact municipal corporation, council, cantonment, or panchayat record.',
    disclosedFeeNote: 'Superseded placeholder — do not cite for any active fee enquiry.',
    disclosedDeadlineNote: 'Superseded placeholder — do not cite for any active timeline.',
    disclosedContactNote:
      'Use https://www.india.gov.in/official-website-states-and-union-territories to locate your local body.',
    officialSource: {
      title: 'National Portal of India — State and UT Websites',
      url: 'https://www.india.gov.in/official-website-states-and-union-territories',
      jurisdiction: 'All States & UTs',
      publicationDate: '2025-01-15',
      effectiveDate: '2025-02-01',
      lastVerifiedDate: '2026-01-10',
      schemaVersion: SCHEMA_VERSION,
      statementFingerprint: 'scope:national-directory-only',
    },
    secondarySources: [],
    versionHistory: [
      {
        version: 'v1',
        effectiveDate: '2025-02-01',
        publicationDate: '2025-01-15',
        lastVerifiedDate: '2026-01-10',
        sourceTitle: 'National Portal of India — State and UT Websites',
        sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
        status: 'superseded',
        summary: 'Superseded general directory entry pointing residents to jurisdiction-specific local bodies.',
        fields: {
          scope: 'National directory only',
          feeScheduleReference: 'Set locally by ULB / Panchayat',
        },
      },
    ],
    notices: [
      {
        id: 'not-nat-01',
        title: 'Superseded general baseline',
        kind: 'superseded_notice',
        publishedDate: '2026-08-01',
        effectiveDate: '2026-08-01',
        status: 'superseded',
        sourceUrl: 'https://mohua.gov.in/',
        summary:
          'Do not rely on a generic baseline for facility rules. Select your exact state/municipal jurisdiction.',
      },
    ],
    dependencies: [
      {
        id: 'dep-nat-01',
        label: 'Identify controlling municipal corporation, council, or Gram Panchayat',
        ownerRole: 'Resident / Enquiry Preparer',
        status: 'recorded',
        note: 'Required before documenting any facility-level enquiry.',
      },
    ],
    followUpMilestones: [],
    statusHistory: [
      {
        id: 'hist-nat-01',
        timestamp: '2025-02-01T08:00:00Z',
        fromStage: 'draft_disclosure',
        toStage: 'published_standard',
        actorRole: 'Catalog Maintainer',
        note: 'Initial cross-jurisdiction directory entry created.',
      },
      {
        id: 'hist-nat-02',
        timestamp: '2026-08-01T12:00:00Z',
        fromStage: 'published_standard',
        toStage: 'superseded',
        actorRole: 'Catalog Maintainer',
        note: 'Superseded in favor of jurisdiction-specific disclosure profiles.',
      },
    ],
  },
]);

export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-jurisdiction',
    group: 'Authority & Source',
    label: 'Confirm the exact managing authority (Municipal Corporation, Council, Cantonment, or Gram Panchayat) and jurisdiction.',
    requiredForEnquiry: true,
  },
  {
    id: 'chk-source-dates',
    group: 'Authority & Source',
    label: 'Record the official source title, HTTPS URL, effective/publication date, and last-verified date.',
    requiredForEnquiry: true,
  },
  {
    id: 'chk-stale-conflict',
    group: 'Authority & Source',
    label: 'Check whether the disclosure is flagged stale, conflicting, or superseded before relying on it.',
    requiredForEnquiry: true,
  },
  {
    id: 'chk-board-photo',
    group: 'Evidence Preparation',
    label: 'If documenting an on-site discrepancy, note date, time, and facility section without capturing bystanders or personal documents.',
    requiredForEnquiry: false,
  },
  {
    id: 'chk-amenities',
    group: 'Service Standards',
    label: 'Note observable facility basics separately as unverified observations (water, sanitation, lighting, shelter, accessibility ramp).',
    requiredForEnquiry: false,
  },
  {
    id: 'chk-privacy',
    group: 'Privacy Safety',
    label: 'Remove Aadhaar, PAN, phone numbers, email addresses, OTPs, bank/UPI details, and certificate numbers before sharing or exporting.',
    requiredForEnquiry: true,
  },
]);
