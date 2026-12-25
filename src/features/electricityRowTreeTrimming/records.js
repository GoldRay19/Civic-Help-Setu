export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
];

export const VERIFICATION_STATUS_META = {
  verified_official_portal: {
    key: 'verified_official_portal',
    badgeClass: 'ert-badge-verified',
  },
  verify_local_update: {
    key: 'verify_local_update',
    badgeClass: 'ert-badge-pending',
  },
};

export const OFFICIAL_SOURCES = [
  {
    id: 'central-electricity-act',
    jurisdiction: 'India (Central)',
    jurisdictionType: 'central',
    authority: 'Parliament of India / India Code',
    title: 'Electricity Act, 2003 (Sections 67, 68, 164) & Indian Telegraph Act, 1885 (Sections 10, 16)',
    scope: 'Statutory basis for overhead electric lines, telegraph-authority powers, minimal damage obligation, and District Magistrate / District Judge dispute mechanisms.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    effectiveDate: '2003-06-10',
    lastCheckedDate: '2026-12-25',
    verificationStatus: 'verified_official_portal',
    permissionHint: 'Confirm whether Section 68 prior approval and Section 164 authorisation apply to the specific line voltage and licensee.',
    consultationHint: 'Check state rules notified under Section 67 and local order conditions for notice or objection windows.',
  },
  {
    id: 'central-mop-row',
    jurisdiction: 'India (Central — Inter-State & Advisory)',
    jurisdictionType: 'central',
    authority: 'Ministry of Power (MoP), Government of India',
    title: 'Right-of-Way (RoW) Compensation Guidelines for Transmission Lines',
    scope: 'Framework for tower footing and corridor diminution compensation in addition to crop and tree damage assessments. State governments adopt or notify local schedules.',
    sourceUrl: 'https://powermin.gov.in/',
    effectiveDate: '2024-06-14',
    lastCheckedDate: '2026-12-25',
    verificationStatus: 'verify_local_update',
    permissionHint: 'Review the latest MoP circular and your state energy department adoption order before referencing compensation percentages.',
    consultationHint: 'Request the line stretch execution plan and damage assessment sheet from the District Magistrate / Collector office if compensation is disputed.',
  },
  {
    id: 'central-cea-safety',
    jurisdiction: 'India (Central)',
    jurisdictionType: 'central',
    authority: 'Central Electricity Authority (CEA)',
    title: 'Measures relating to Safety and Electric Supply Regulations, 2023',
    scope: 'Technical safety clearances, maintenance requirements, and hazard prevention rules for overhead lines and electrical supply systems.',
    sourceUrl: 'https://cea.nic.in/',
    effectiveDate: '2023-06-08',
    lastCheckedDate: '2026-12-25',
    verificationStatus: 'verified_official_portal',
    permissionHint: 'Clearance maintenance may be cited for trimming; confirm whether the cited work is routine clearance trimming or full tree removal.',
    consultationHint: 'Emergency fault or live-wire hazard responses prioritise immediate public safety and are documented post-action.',
  },
  {
    id: 'delhi-dpta',
    jurisdiction: 'NCT of Delhi',
    jurisdictionType: 'state',
    authority: 'Department of Forests and Wildlife, GNCTD / Tree Authority',
    title: 'Delhi Preservation of Trees Act, 1994 & Tree Pruning SOP',
    scope: 'Governs felling, lopping, pruning permissions, and public notices issued by the Tree Officer and Tree Authority.',
    sourceUrl: 'https://forest.delhi.gov.in/',
    effectiveDate: '1994-10-12',
    lastCheckedDate: '2026-12-25',
    verificationStatus: 'verified_official_portal',
    permissionHint: 'Check the DCF / Tree Officer order number, tree count, species, and exact trimming vs felling permission on the Forest Department portal.',
    consultationHint: 'Search published felling notices and public hearing/objection records before concluding whether consultation occurred.',
  },
  {
    id: 'maharashtra-tree-act',
    jurisdiction: 'Maharashtra (Urban Local Bodies)',
    jurisdictionType: 'state',
    authority: 'Municipal Tree Authority (example: Pune Municipal Corporation)',
    title: 'Maharashtra (Urban Areas) Protection and Preservation of Trees Act, 1975',
    scope: 'Requires urban local body Tree Authority / Tree Officer review for non-exempt tree cutting and specifies public notice practices in municipal limits.',
    sourceUrl: 'https://www.pmc.gov.in/',
    effectiveDate: '1975-10-14',
    lastCheckedDate: '2026-12-25',
    verificationStatus: 'verify_local_update',
    permissionHint: 'Verify your own municipal corporation or council Tree Authority portal; PMC is linked only as a verified municipal portal example.',
    consultationHint: 'Look for Tree Authority meeting agendas, citizen objection windows, and compensatory plantation conditions.',
  },
  {
    id: 'karnataka-tree-act',
    jurisdiction: 'Karnataka (Urban & Rural)',
    jurisdictionType: 'state',
    authority: 'Forest Department / BBMP Forest Cell (Bengaluru)',
    title: 'Karnataka Preservation of Trees Act, 1976',
    scope: 'Regulates felling permissions (Form 1), exempted species lists, and zonal Tree Officer orders within municipal and state jurisdictions.',
    sourceUrl: 'https://bbmp.gov.in/',
    effectiveDate: '1976-12-17',
    lastCheckedDate: '2026-12-25',
    verificationStatus: 'verify_local_update',
    permissionHint: 'Confirm species exemptions and signed zonal Tree Officer permit numbers directly with the local Forest Cell or district DCF office.',
    consultationHint: 'Check published inspection/public notice postings and objection records for non-emergency removals.',
  },
];

export const MISSING_INVENTORY_OPTIONS = [
  'species',
  'girth_diameter',
  'tree_count',
  'tag_id',
  'trim_vs_fell_scope',
  'compensatory_plan',
];

export const CHECKLIST_ITEMS = [
  { id: 'notice_copy', category: 'request_docs' },
  { id: 'permit_record', category: 'request_docs' },
  { id: 'consultation_record', category: 'request_docs' },
  { id: 'tree_inventory', category: 'request_docs' },
  { id: 'work_schedule', category: 'request_docs' },
  { id: 'compensation_sheet', category: 'request_docs' },
  { id: 'public_corridor_photos', category: 'report_mismatch' },
  { id: 'redacted_location', category: 'report_mismatch' },
  { id: 'date_mismatch_log', category: 'report_mismatch' },
  { id: 'agency_reference_numbers', category: 'report_mismatch' },
];

export const RESPONSE_STATUS_OPTIONS = [
  'not_sent',
  'sent_awaiting',
  'acknowledged',
  'records_provided',
  'partial_response',
  'referred_other_agency',
  'escalated',
];

export const EMPTY_DRAFT = {
  noticeRef: '',
  utilityName: '',
  localAuthority: '',
  jurisdictionId: 'central-electricity-act',
  affectedPublicArea: '',
  proposedWorkDate: '',
  actualWorkDate: '',
  workType: 'routine_trimming',
  isEmergency: false,
  hasLiveHazard: false,
  statedReason: '',
  permitRef: '',
  permitRecordStatus: 'missing',
  consultationRecordStatus: 'unknown',
  noticeTreeCount: '',
  observedTreeCount: '',
  inventoryDetailsComplete: false,
  missingInventoryFields: ['species', 'tag_id'],
  multipleAgencies: false,
  otherAgencies: '',
  compensationRelevant: false,
  privateDetailsConfirmedRemoved: false,
};

export const SAMPLE_SCENARIOS = [
  {
    id: 'routine_with_permit',
    labelKey: 'scenarioRoutine',
    draft: {
      noticeRef: 'SAMPLE-UTIL-2026-104',
      utilityName: 'Example City Electricity Discom',
      localAuthority: 'Municipal Tree Officer (Sample Zone B)',
      jurisdictionId: 'delhi-dpta',
      affectedPublicArea: 'Public service road strip opposite Ward 12 Community Park, Sector Market Road',
      proposedWorkDate: '2026-12-28',
      actualWorkDate: '2026-12-28',
      workType: 'routine_trimming',
      isEmergency: false,
      hasLiveHazard: false,
      statedReason: 'Pre-winter clearance pruning of branches touching 11 kV overhead distribution conductor.',
      permitRef: 'SAMPLE-TO-PRUNE-88/2026',
      permitRecordStatus: 'attached',
      consultationRecordStatus: 'published',
      noticeTreeCount: '6',
      observedTreeCount: '6',
      inventoryDetailsComplete: true,
      missingInventoryFields: [],
      multipleAgencies: false,
      otherAgencies: '',
      compensationRelevant: false,
      privateDetailsConfirmedRemoved: true,
    },
  },
  {
    id: 'emergency_hazard',
    labelKey: 'scenarioEmergency',
    draft: {
      noticeRef: 'SAMPLE-EMG-2026-21',
      utilityName: 'Example State Transmission Utility',
      localAuthority: 'District Control Room & Municipal Forest Cell',
      jurisdictionId: 'central-cea-safety',
      affectedPublicArea: 'Public footpath near Bus Stop 4, Ring Road West corridor',
      proposedWorkDate: '2026-12-25',
      actualWorkDate: '2026-12-25',
      workType: 'emergency_hazard',
      isEmergency: true,
      hasLiveHazard: true,
      statedReason: 'Storm-damaged limb leaning on energised overhead feeder; immediate make-safe clearance.',
      permitRef: '',
      permitRecordStatus: 'missing',
      consultationRecordStatus: 'not_applicable',
      noticeTreeCount: '',
      observedTreeCount: '1',
      inventoryDetailsComplete: false,
      missingInventoryFields: ['species', 'girth_diameter', 'tag_id'],
      multipleAgencies: true,
      otherAgencies: 'Municipal Disaster Cell, Local Traffic Police',
      compensationRelevant: false,
      privateDetailsConfirmedRemoved: true,
    },
  },
  {
    id: 'missing_permit',
    labelKey: 'scenarioMissingPermit',
    draft: {
      noticeRef: 'SAMPLE-ROW-2026-312',
      utilityName: 'Example Regional Power Utility',
      localAuthority: 'Urban Local Body Tree Authority',
      jurisdictionId: 'maharashtra-tree-act',
      affectedPublicArea: 'Public median along Station Link Road, North Corridor',
      proposedWorkDate: '2026-12-30',
      actualWorkDate: '',
      workType: 'tree_removal',
      isEmergency: false,
      hasLiveHazard: false,
      statedReason: 'Proposed full removal of corridor trees for overhead feeder realignment.',
      permitRef: '',
      permitRecordStatus: 'missing',
      consultationRecordStatus: 'missing',
      noticeTreeCount: '4',
      observedTreeCount: '4',
      inventoryDetailsComplete: false,
      missingInventoryFields: ['compensatory_plan', 'tag_id'],
      multipleAgencies: false,
      otherAgencies: '',
      compensationRelevant: true,
      privateDetailsConfirmedRemoved: true,
    },
  },
  {
    id: 'changed_date',
    labelKey: 'scenarioChangedDate',
    draft: {
      noticeRef: 'SAMPLE-ROW-2026-419',
      utilityName: 'Example Metro Distribution Co.',
      localAuthority: 'Municipal Tree Officer (Sample North Zone)',
      jurisdictionId: 'karnataka-tree-act',
      affectedPublicArea: 'Public avenue adjoining Lake View Promenade, East Gate',
      proposedWorkDate: '2026-12-20',
      actualWorkDate: '2026-12-27',
      workType: 'routine_trimming',
      isEmergency: false,
      hasLiveHazard: false,
      statedReason: 'Scheduled vegetation clearance delayed after feeder shutdown window changed.',
      permitRef: 'SAMPLE-FC-2026-77',
      permitRecordStatus: 'pending_verification',
      consultationRecordStatus: 'unknown',
      noticeTreeCount: '8',
      observedTreeCount: '8',
      inventoryDetailsComplete: true,
      missingInventoryFields: [],
      multipleAgencies: false,
      otherAgencies: '',
      compensationRelevant: false,
      privateDetailsConfirmedRemoved: true,
    },
  },
  {
    id: 'multi_agency',
    labelKey: 'scenarioMultiAgency',
    draft: {
      noticeRef: 'SAMPLE-TRANS-2026-502',
      utilityName: 'Example High-Voltage Transmission Licensee',
      localAuthority: 'District Collector / Municipal Tree Authority',
      jurisdictionId: 'central-mop-row',
      affectedPublicArea: 'Public canal embankment road adjacent to Industrial Link Crossing',
      proposedWorkDate: '2027-01-05',
      actualWorkDate: '2027-01-08',
      workType: 'tree_removal',
      isEmergency: false,
      hasLiveHazard: false,
      statedReason: '66 kV RoW corridor widening and tower maintenance access.',
      permitRef: 'SAMPLE-TA-2026-19',
      permitRecordStatus: 'pending_verification',
      consultationRecordStatus: 'published',
      noticeTreeCount: '12',
      observedTreeCount: '15',
      inventoryDetailsComplete: false,
      missingInventoryFields: ['species', 'trim_vs_fell_scope', 'compensatory_plan'],
      multipleAgencies: true,
      otherAgencies: 'State Forest Division, District Magistrate (Compensation), Public Works Road Wing',
      compensationRelevant: true,
      privateDetailsConfirmedRemoved: true,
    },
  },
  {
    id: 'incomplete_inventory',
    labelKey: 'scenarioIncompleteInventory',
    draft: {
      noticeRef: 'SAMPLE-UTIL-2026-615',
      utilityName: 'Example Urban Discom',
      localAuthority: 'Municipal Garden & Tree Cell',
      jurisdictionId: 'maharashtra-tree-act',
      affectedPublicArea: 'Public market lane footpath between Bus Bay 2 and Library Square',
      proposedWorkDate: '2026-12-29',
      actualWorkDate: '2026-12-29',
      workType: 'tree_removal',
      isEmergency: false,
      hasLiveHazard: false,
      statedReason: 'Public notice states "miscellaneous trees obstructing lines" without tree count or species.',
      permitRef: '',
      permitRecordStatus: 'exempt_claimed',
      consultationRecordStatus: 'missing',
      noticeTreeCount: '5',
      observedTreeCount: '9',
      inventoryDetailsComplete: false,
      missingInventoryFields: ['species', 'girth_diameter', 'tree_count', 'tag_id', 'trim_vs_fell_scope'],
      multipleAgencies: false,
      otherAgencies: '',
      compensationRelevant: false,
      privateDetailsConfirmedRemoved: true,
    },
  },
];

export const INITIAL_TRACKER_ENTRIES = {
  utility: [
    {
      id: 'util-sample-1',
      reference: 'SAMPLE-UTIL-REQ-01',
      dateSent: '2026-12-24',
      channel: 'portal',
      status: 'sent_awaiting',
      followUpDate: '2027-01-03',
      notes: 'Requested copy of maintenance work order and revised shutdown schedule (example entry).',
    },
  ],
  localAuthority: [
    {
      id: 'auth-sample-1',
      reference: 'SAMPLE-TA-REQ-01',
      dateSent: '2026-12-24',
      channel: 'email',
      status: 'acknowledged',
      followUpDate: '2027-01-05',
      notes: 'Requested published Tree Officer order and public consultation notice number (example entry).',
    },
  ],
};

// Regex patterns designed to avoid catastrophic backtracking while masking private location/contact markers.
const COORDINATE_PATTERN = /\b-?(?:90(?:\.0+)?|[1-8]?\d(?:\.\d{2,}))\s*,\s*-?(?:180(?:\.0+)?|(?:1[0-7]\d|[1-9]?\d)(?:\.\d{2,}))\b/g;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_PATTERN = /\b\d{4}\s\d{4}\s\d{4}\b/g;
const PRIVATE_PROPERTY_REF_PATTERN =
  /\b(?:house|flat|apt|apartment|plot|door|holding|survey|khasra|khata|gat|bungalow|villa|h\.?no)\s*(?:no\.?|number|#|:)?\s*[A-Za-z0-9][A-Za-z0-9/-]{0,14}/gi;

export function redactPrivateLocationDetails(input = '') {
  const source = String(input ?? '');
  if (!source) {
    return { redactedText: '', redactedCount: 0, detectedTypes: [] };
  }

  let redactedText = source;
  let redactedCount = 0;
  const detectedTypes = [];

  const applyMask = (pattern, token, type) => {
    redactedText = redactedText.replace(pattern, () => {
      redactedCount += 1;
      if (!detectedTypes.includes(type)) {
        detectedTypes.push(type);
      }
      return token;
    });
  };

  applyMask(COORDINATE_PATTERN, '[REDACTED-COORDS]', 'coordinates');
  applyMask(EMAIL_PATTERN, '[REDACTED-EMAIL]', 'email');
  applyMask(PHONE_PATTERN, '[REDACTED-PHONE]', 'phone');
  applyMask(AADHAAR_PATTERN, '[REDACTED-ID]', 'id_number');
  applyMask(PRIVATE_PROPERTY_REF_PATTERN, '[REDACTED-PRIVATE-REF]', 'private_property_ref');

  return { redactedText, redactedCount, detectedTypes };
}

function parseIsoDateUtc(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date.getTime();
}

function parseCount(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

export function isValidOfficialHttpsUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function evaluateNotice(rawDraft = {}) {
  const draft = { ...EMPTY_DRAFT, ...rawDraft };
  const flags = [];

  const emergencyMode =
    draft.workType === 'emergency_hazard' ||
    Boolean(draft.isEmergency) ||
    Boolean(draft.hasLiveHazard);

  // Always preserve safety guidance; never advise obstructing utility crews.
  const safetyDirectiveKey = emergencyMode
    ? 'emergency_do_not_obstruct'
    : 'general_do_not_obstruct';

  if (emergencyMode) {
    flags.push({
      code: 'EMERGENCY_HAZARD_WORK',
      severity: 'critical',
      titleKey: 'flagEmergencyTitle',
      detailKey: 'flagEmergencyDetail',
      values: [],
    });
  }

  // Never conclude that a tree removal or trimming is authorized or unauthorized without a verified permit record.
  const hasPermitRef = Boolean(String(draft.permitRef || '').trim());
  let authorizationStatus = 'cannot_determine_without_permit';
  if (draft.permitRecordStatus === 'attached' && hasPermitRef) {
    authorizationStatus = 'permit_referenced_verify_original';
  } else if (draft.permitRecordStatus === 'exempt_claimed') {
    authorizationStatus = 'exemption_claimed_verify_record';
    flags.push({
      code: 'EXEMPTION_CLAIMED_UNVERIFIED',
      severity: 'warning',
      titleKey: 'flagExemptionTitle',
      detailKey: 'flagExemptionDetail',
      values: [],
    });
  } else if (draft.permitRecordStatus === 'pending_verification' || (draft.permitRecordStatus === 'attached' && !hasPermitRef)) {
    authorizationStatus = 'permit_unverified';
    flags.push({
      code: 'PERMIT_UNVERIFIED',
      severity: 'warning',
      titleKey: 'flagPermitUnverifiedTitle',
      detailKey: 'flagPermitUnverifiedDetail',
      values: hasPermitRef ? [draft.permitRef.trim()] : [],
    });
  } else {
    flags.push({
      code: 'MISSING_PERMIT_RECORD',
      severity: 'warning',
      titleKey: 'flagMissingPermitTitle',
      detailKey: 'flagMissingPermitDetail',
      values: [],
    });
  }

  // Proposed vs actual/revised work date check
  const proposedMs = parseIsoDateUtc(draft.proposedWorkDate);
  const actualMs = parseIsoDateUtc(draft.actualWorkDate);
  const dateChanged = proposedMs !== null && actualMs !== null && proposedMs !== actualMs;
  const dayDifference =
    proposedMs !== null && actualMs !== null
      ? Math.round((actualMs - proposedMs) / (24 * 60 * 60 * 1000))
      : null;

  if (!draft.proposedWorkDate) {
    flags.push({
      code: 'MISSING_PROPOSED_DATE',
      severity: 'info',
      titleKey: 'flagMissingProposedDateTitle',
      detailKey: 'flagMissingProposedDateDetail',
      values: [],
    });
  } else if (dateChanged) {
    flags.push({
      code: 'WORK_DATE_CHANGED',
      severity: 'warning',
      titleKey: 'flagChangedDateTitle',
      detailKey: 'flagChangedDateDetail',
      values: [draft.proposedWorkDate, draft.actualWorkDate],
    });
  }

  // Tree inventory completeness check
  const noticeCount = parseCount(draft.noticeTreeCount);
  const observedCount = parseCount(draft.observedTreeCount);
  const countMismatch =
    noticeCount !== null && observedCount !== null && noticeCount !== observedCount;
  const missingFields = Array.isArray(draft.missingInventoryFields)
    ? draft.missingInventoryFields.filter(Boolean)
    : [];
  const inventoryIncomplete =
    !draft.inventoryDetailsComplete ||
    missingFields.length > 0 ||
    countMismatch ||
    noticeCount === null;

  if (inventoryIncomplete) {
    const details = [];
    if (countMismatch) {
      details.push(`notice=${noticeCount}`, `observed=${observedCount}`);
    } else if (noticeCount === null) {
      details.push('count_missing');
    }
    flags.push({
      code: 'INCOMPLETE_TREE_INVENTORY',
      severity: 'warning',
      titleKey: 'flagIncompleteInventoryTitle',
      detailKey: 'flagIncompleteInventoryDetail',
      values: [...details, ...missingFields],
    });
  }

  // Public consultation record check
  if (
    !emergencyMode &&
    (draft.consultationRecordStatus === 'missing' || draft.consultationRecordStatus === 'unknown')
  ) {
    flags.push({
      code: 'CONSULTATION_RECORD_MISSING',
      severity: 'info',
      titleKey: 'flagConsultationMissingTitle',
      detailKey: 'flagConsultationMissingDetail',
      values: [draft.consultationRecordStatus],
    });
  }

  // Multiple agency coordination check
  const otherAgencyList = String(draft.otherAgencies || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const agencies = [
    draft.utilityName.trim() || 'Utility / Licensee',
    draft.localAuthority.trim() || 'Competent Local / Tree Authority',
    ...otherAgencyList,
  ];
  const hasMultipleAgencies = Boolean(draft.multipleAgencies) || otherAgencyList.length > 0;
  if (hasMultipleAgencies) {
    flags.push({
      code: 'MULTIPLE_AGENCIES_INVOLVED',
      severity: 'info',
      titleKey: 'flagMultipleAgenciesTitle',
      detailKey: 'flagMultipleAgenciesDetail',
      values: agencies,
    });
  }

  // Privacy redaction for private property details & contact info
  const areaRedaction = redactPrivateLocationDetails(draft.affectedPublicArea);
  const reasonRedaction = redactPrivateLocationDetails(draft.statedReason);
  const otherAgencyRedaction = redactPrivateLocationDetails(draft.otherAgencies);
  const totalRedactedCount =
    areaRedaction.redactedCount +
    reasonRedaction.redactedCount +
    otherAgencyRedaction.redactedCount;
  const detectedTypes = [
    ...new Set([
      ...areaRedaction.detectedTypes,
      ...reasonRedaction.detectedTypes,
      ...otherAgencyRedaction.detectedTypes,
    ]),
  ];

  if (totalRedactedCount > 0) {
    flags.push({
      code: 'PRIVATE_LOCATION_DETECTED',
      severity: 'info',
      titleKey: 'flagPrivateLocationTitle',
      detailKey: 'flagPrivateLocationDetail',
      values: detectedTypes,
    });
  }

  const jurisdictionSource =
    OFFICIAL_SOURCES.find((src) => src.id === draft.jurisdictionId) || OFFICIAL_SOURCES[0];

  const compensationFocusKeys = draft.compensationRelevant
    ? ['compFocusDamageSheet', 'compFocusBasis', 'compFocusForum']
    : ['compFocusPublicCorridorNote'];

  return {
    emergencyMode,
    safetyDirectiveKey,
    authorizationStatus,
    authorizationConclusionForbidden: true,
    flags,
    dateComparison: {
      proposedWorkDate: draft.proposedWorkDate,
      actualWorkDate: draft.actualWorkDate,
      changed: dateChanged,
      dayDifference,
    },
    inventoryCheck: {
      noticeCount,
      observedCount,
      countMismatch,
      missingFields,
      incomplete: inventoryIncomplete,
    },
    agencyRouting: {
      separateTrackingRequired: true,
      hasMultipleAgencies,
      agencies,
    },
    compensationNotes: {
      relevant: Boolean(draft.compensationRelevant),
      suggestedFocusKeys: compensationFocusKeys,
    },
    jurisdictionSource,
    redaction: {
      affectedPublicArea: areaRedaction.redactedText,
      statedReason: reasonRedaction.redactedText,
      otherAgencies: otherAgencyRedaction.redactedText,
      redactedCount: totalRedactedCount,
      detectedTypes,
    },
  };
}

export function buildRedactedSummaryText(draft, result, tracker, t) {
  const safeArea = result.redaction.affectedPublicArea || t.notSpecified;
  const safeReason = result.redaction.statedReason || t.notSpecified;
  const lines = [
    `${t.title}`,
    `${t.summaryNoticeRef}: ${draft.noticeRef || t.notSpecified}`,
    `${t.summaryUtility}: ${draft.utilityName || t.notSpecified}`,
    `${t.summaryLocalAuthority}: ${draft.localAuthority || t.notSpecified}`,
    `${t.summaryJurisdiction}: ${result.jurisdictionSource.jurisdiction}`,
    `${t.summarySourceUrl}: ${result.jurisdictionSource.sourceUrl}`,
    `${t.summaryEffectiveDate}: ${result.jurisdictionSource.effectiveDate}`,
    `${t.summaryVerification}: ${t.verificationLabels[result.jurisdictionSource.verificationStatus]}`,
    `${t.summaryPublicArea}: ${safeArea}`,
    `${t.summaryProposedDate}: ${draft.proposedWorkDate || t.notSpecified}`,
    `${t.summaryActualDate}: ${draft.actualWorkDate || t.notSpecified}`,
    `${t.summaryReason}: ${safeReason}`,
    `${t.summaryAuthStatus}: ${t.authStatusLabels[result.authorizationStatus]}`,
    `${t.summarySafetyNote}: ${t.safetyDirectives[result.safetyDirectiveKey]}`,
    `${t.summaryUtilityResponses}: ${tracker.utility.length}`,
    `${t.summaryAuthorityResponses}: ${tracker.localAuthority.length}`,
  ];
  return lines.join('\n');
}

export const TRANSLATIONS = {
  en: {
    backToLearn: '← Learn',
    title: 'Public Electricity Right-of-Way Tree Trimming Notice & Compensation Query Guide',
    subtitle:
      'Helps residents understand official electricity corridor notices, locate Tree Authority permissions and public consultation records, prepare document requests, and track utility and local authority responses separately. Runs only in page memory — nothing is uploaded or saved to browser storage.',
    languageLabel: 'Display language',
    safetyBannerHeading: 'Safety First — Never Obstruct Emergency or Hazardous Utility Work',
    safetyDirectives: {
      emergency_do_not_obstruct:
        'Emergency or live-hazard work is indicated. Keep a safe distance from overhead lines, falling branches, and utility crews. Never obstruct emergency repairs or hazardous work. Record public-corridor details safely only after crews secure the area.',
      general_do_not_obstruct:
        'Never obstruct utility crews, climb structures, or approach energised conductors — even if a permit or date appears unclear. Use written document requests and official complaint channels instead.',
    },
    scenariosHeading: 'Load an invented practice scenario',
    scenariosHint: 'These sample scenarios use fictional references so you can explore each case type.',
    scenarioRoutine: 'Routine trimming (permit referenced)',
    scenarioEmergency: 'Emergency hazard repair',
    scenarioMissingPermit: 'Missing permit record',
    scenarioChangedDate: 'Changed work date',
    scenarioMultiAgency: 'Multiple agencies involved',
    scenarioIncompleteInventory: 'Incomplete tree inventory',
    formHeading: '1. Capture Notice & Public Corridor Details',
    privacyNote:
      'Privacy protection: Describe public corridors only (e.g., road name, park side, ward). Avoid house/flat/plot/survey numbers, GPS coordinates, owner names, phone numbers, or emails. The tool masks common private markers automatically in the preview and summary.',
    noticeRefLabel: 'Utility notice reference number',
    utilityNameLabel: 'Utility / Discom / Transmission licensee name',
    localAuthorityLabel: 'Competent local authority / Tree Officer office',
    jurisdictionLabel: 'Jurisdiction reference',
    affectedPublicAreaLabel: 'Affected public area (do not enter private address details)',
    proposedWorkDateLabel: 'Proposed work date (on notice)',
    actualWorkDateLabel: 'Revised or observed work date (if any)',
    workTypeLabel: 'Work category',
    workTypes: {
      routine_trimming: 'Routine branch trimming / clearance pruning',
      tree_removal: 'Full tree removal / felling',
      emergency_hazard: 'Emergency repair / immediate hazard make-safe',
    },
    isEmergencyLabel: 'Notice or crew states emergency repair / power restoration',
    hasLiveHazardLabel: 'Active electrical or falling-branch hazard observed',
    statedReasonLabel: 'Stated reason on notice',
    permitRefLabel: 'Tree Authority permit / order reference (if shown)',
    permitRecordStatusLabel: 'Permit record status',
    permitStatuses: {
      attached: 'Permit copy / order number attached',
      pending_verification: 'Referenced but copy not verified yet',
      missing: 'Missing / not provided',
      exempt_claimed: 'Exemption claimed (needs verification)',
    },
    consultationStatusLabel: 'Public consultation / objection notice record',
    consultationStatuses: {
      published: 'Published notice / record located',
      missing: 'No published notice / record found',
      not_applicable: 'Emergency / not marked applicable',
      unknown: 'Not checked yet',
    },
    noticeTreeCountLabel: 'Tree count stated on notice',
    observedTreeCountLabel: 'Tree count observed in public area',
    inventoryCompleteLabel: 'Notice lists species, girth, tag IDs, and trimming vs removal scope',
    missingInventoryLegend: 'Missing tree inventory details (check all that apply)',
    missingInventoryLabels: {
      species: 'Species names',
      girth_diameter: 'Girth / trunk diameter',
      tree_count: 'Exact tree count',
      tag_id: 'Tree tag / serial numbers',
      trim_vs_fell_scope: 'Trimming vs felling scope',
      compensatory_plan: 'Compensatory plantation plan',
    },
    multipleAgenciesLabel: 'Multiple agencies involved (e.g., forest, road/PWD, district magistrate)',
    otherAgenciesLabel: 'Other agencies involved (comma-separated)',
    compensationRelevantLabel: 'Query involves Right-of-Way / tree / crop damage compensation',
    privateRemovedLabel: 'I confirm private property location details and personal contact info are excluded',
    evaluateBtn: 'Review notice & generate query notes',
    clearBtn: 'Clear form',
    evaluatedStatus: 'Review updated below. Always verify original signed records.',
    resultsHeading: '2. Structured Notice Review & Verification Flags',
    noConclusionBanner:
      'No authorization verdict: This tool never concludes that tree trimming or removal is authorized or unauthorized without the relevant signed permit record and statutory verification.',
    authStatusHeading: 'Permit verification state',
    authStatusLabels: {
      cannot_determine_without_permit:
        'Cannot determine authorization — relevant permit record is missing. Request the signed order before drawing any conclusion.',
      permit_referenced_verify_original:
        'Permit reference supplied — still requires checking the signed original order, scope, tree count, species, and validity dates.',
      permit_unverified:
        'Permit unverified — do not conclude authorized or unauthorized until the competent Tree Authority confirms the issued order.',
      exemption_claimed_verify_record:
        'Exemption claimed — verify the exact statutory species/area exemption schedule directly with the competent authority.',
    },
    flagsHeading: 'Checks & items needing clarification',
    noFlagsText: 'No discrepancy flags raised from entered fields. Still confirm originals.',
    flagEmergencyTitle: 'Emergency / hazardous work — do not obstruct',
    flagEmergencyDetail:
      'Prioritise personal and public safety. Stay clear of electrical work zones. Ask for post-action incident and tree-clearance records in writing once the area is safe.',
    flagMissingPermitTitle: 'Missing permit record',
    flagMissingPermitDetail:
      'No Tree Authority permit record is attached. This tool does not conclude the work is authorized or unauthorized. Request the signed record or written statutory basis from both the utility and local authority.',
    flagPermitUnverifiedTitle: 'Permit record needs verification',
    flagPermitUnverifiedDetail:
      'A permit was mentioned or marked pending. Obtain and match the signed order number, date, location, tree count, and trimming/felling limits.',
    flagExemptionTitle: 'Claimed exemption requires official check',
    flagExemptionDetail:
      'Verify whether the species, tree size, or corridor condition genuinely falls under a notified statutory exemption in your state or municipality.',
    flagMissingProposedDateTitle: 'Proposed work date not captured',
    flagMissingProposedDateDetail:
      'Record the proposed date printed on the notice or note that no written advance date was provided.',
    flagChangedDateTitle: 'Work date changed from published notice',
    flagChangedDateDetail:
      'Proposed and revised/observed dates differ. Ask for the amended notice or outage schedule reference explaining the change.',
    flagIncompleteInventoryTitle: 'Incomplete tree inventory',
    flagIncompleteInventoryDetail:
      'Notice lacks complete tree inventory fields or tree counts do not match. Request the full numbered inventory before drawing conclusions.',
    flagConsultationMissingTitle: 'Public consultation record not confirmed',
    flagConsultationMissingDetail:
      'Ask the competent Tree Authority whether a public notice, objection window, or Tree Authority agenda applied to this corridor work.',
    flagMultipleAgenciesTitle: 'Multiple agencies involved — track separately',
    flagMultipleAgenciesDetail:
      'Route permit, safety, road, forest, and compensation questions to each responsible office and log each response in its own row.',
    flagPrivateLocationTitle: 'Private property or contact markers masked',
    flagPrivateLocationDetail:
      'Detected patterns were automatically masked in the redacted preview below to protect private property location details.',
    redactedPreviewHeading: 'Redacted public-corridor summary preview',
    redactedCountText: 'Redacted marker(s) masked',
    redactedNoneText: 'No common private markers detected in free-text fields.',
    copySummaryBtn: 'Copy redacted summary',
    copiedNotice: 'Redacted summary copied.',
    copyFailedNotice: 'Copy unavailable in this browser. Select the text manually.',
    sourcesHeading: '3. Locate Tree Authority Permissions, Consultation Records & Official Sources',
    sourcesIntro:
      'Permissions and public consultation records depend on your state or municipal Tree Preservation Act and line voltage. Check jurisdiction, source URL, effective date, and verification status below.',
    sourceJurisdictionLabel: 'Jurisdiction',
    sourceAuthorityLabel: 'Authority',
    sourceEffectiveDateLabel: 'Effective date',
    sourceLastCheckedLabel: 'Link checked',
    sourceVerificationLabel: 'Verification status',
    verificationLabels: {
      verified_official_portal: 'Verified official portal',
      verify_local_update: 'Verify latest local notification',
    },
    sourcePermissionLabel: 'How to locate permission records',
    sourceConsultationLabel: 'Public consultation records',
    compensationHeading: '4. Right-of-Way (RoW) Compensation Query Guide',
    compensationIntro:
      'Compensation rules differ sharply between routine public-road safety trimming and overhead transmission corridor works affecting land use, standing crops, or privately owned trees.',
    compFocusDamageSheet:
      'Ask the utility or District Magistrate office for the written damage assessment sheet listing tree count, species/category, and crop or corridor impact.',
    compFocusBasis:
      'Check the latest Ministry of Power RoW Guidelines and your state adoption order (circle rate vs market rate valuation rules and effective dates).',
    compFocusForum:
      'Under Section 16(3) of the Indian Telegraph Act, 1885 (where conferred under Section 164 of the Electricity Act, 2003), compensation sufficiency disputes are generally resolved by the designated District Judge / Collector forum. Confirm jurisdiction with qualified legal advice.',
    compFocusPublicCorridorNote:
      'For routine public-road branch trimming on municipal land, compensation usually does not apply unless private crops, structures, or trees are damaged. Confirm status directly with the utility and District office.',
    checklistHeading: '5. Checklist: Request Documents or Report Inconsistencies',
    checklistIntro:
      'Use this checklist when requesting missing records or reporting work that appears inconsistent with a published notice. Keep originals privately and submit only redacted public-corridor descriptions.',
    checklistRequestTitle: 'Documents to request',
    checklistReportTitle: 'Details to prepare if reporting an inconsistency',
    checklistItems: {
      notice_copy: 'Full published utility notice, reference number, issue date, and amendments.',
      permit_record: 'Signed Tree Authority / Tree Officer permission order (or written exemption basis).',
      consultation_record: 'Public notice posting, objection window dates, or Tree Authority meeting minutes (if applicable).',
      tree_inventory: 'Numbered tree inventory (species, girth/diameter, trim vs removal scope, compensatory planting).',
      work_schedule: 'Revised shutdown/outage notice if the work date or time changed.',
      compensation_sheet: 'Written tree/crop/corridor damage assessment worksheet, if compensation is involved.',
      public_corridor_photos: 'Safe, distant photos taken from a public road showing corridor signage or work zone (never enter danger zones).',
      redacted_location: 'Public landmark or corridor stretch description with private house/plot numbers removed.',
      date_mismatch_log: 'Log comparing the proposed notice date with the revised or observed work date.',
      agency_reference_numbers: 'Separate acknowledgement numbers from the utility and the competent local/tree authority.',
    },
    checklistStatusSuffix: 'items checked. Progress is stored only in page memory.',
    resetChecklistBtn: 'Reset checklist',
    trackerHeading: '6. Track Utility & Local Authority Responses Separately',
    trackerIntro:
      'Utilities and Tree/Local Authorities have distinct mandates and timelines. Track their acknowledgements, reference numbers, and follow-up dates in separate tables below.',
    utilityTrackerTitle: 'Utility / Discom / Transmission Licensee Responses',
    authorityTrackerTitle: 'Competent Local / Tree Authority Responses',
    trackerRefLabel: 'Reference / ticket number',
    trackerDateLabel: 'Date sent',
    trackerChannelLabel: 'Channel',
    trackerChannels: {
      portal: 'Official portal',
      email: 'Official email',
      post: 'Registered post / counter',
      rti: 'RTI application',
      helpline: 'Helpline (note ticket ID)',
    },
    trackerStatusLabel: 'Response status',
    trackerStatuses: {
      not_sent: 'Draft / not sent',
      sent_awaiting: 'Sent — awaiting reply',
      acknowledged: 'Acknowledged',
      records_provided: 'Records provided',
      partial_response: 'Partial response',
      referred_other_agency: 'Referred to another agency',
      escalated: 'Escalated',
    },
    trackerFollowUpLabel: 'Next follow-up date',
    trackerNotesLabel: 'Summary notes (redact private details)',
    addUtilityBtn: 'Add utility response entry',
    addAuthorityBtn: 'Add local authority response entry',
    removeBtn: 'Remove',
    emptyTrackerText: 'No entries yet.',
    summaryNoticeRef: 'Notice ref',
    summaryUtility: 'Utility',
    summaryLocalAuthority: 'Local authority',
    summaryJurisdiction: 'Jurisdiction',
    summarySourceUrl: 'Official source URL',
    summaryEffectiveDate: 'Effective date',
    summaryVerification: 'Verification status',
    summaryPublicArea: 'Public corridor (redacted)',
    summaryProposedDate: 'Proposed work date',
    summaryActualDate: 'Revised / observed date',
    summaryReason: 'Stated reason (redacted)',
    summaryAuthStatus: 'Authorization assessment',
    summarySafetyNote: 'Safety directive',
    summaryUtilityResponses: 'Utility response entries tracked',
    summaryAuthorityResponses: 'Local authority response entries tracked',
    notSpecified: 'Not specified',
  },
  hi: {
    backToLearn: '← सीखें',
    title: 'सार्वजनिक विद्युत राइट-ऑफ-वे वृक्ष छंटाई सूचना एवं मुआवजा प्रश्न मार्गदर्शिका',
    subtitle:
      'यह मार्गदर्शिका निवासियों को आधिकारिक बिजली कॉरिडोर सूचनाओं को समझने, वृक्ष प्राधिकरण की अनुमति व सार्वजनिक परामर्श रिकॉर्ड खोजने, दस्तावेज़ मांगने और यूटिलिटी व स्थानीय प्राधिकरण की प्रतिक्रियाएँ अलग-अलग ट्रैक करने में मदद करती है। यह केवल पेज मेमोरी में चलती है — कुछ भी अपलोड या सहेजा नहीं जाता।',
    languageLabel: 'भाषा चुनें',
    safetyBannerHeading: 'सुरक्षा सर्वप्रथम — आपातकालीन या खतरनाक विद्युत कार्य में बाधा न डालें',
    safetyDirectives: {
      emergency_do_not_obstruct:
        'आपातकालीन या तात्कालिक खतरे का कार्य दर्शाया गया है। बिजली के तारों, गिरती शाखाओं और टीम से सुरक्षित दूरी रखें। आपातकालीन मरम्मत या खतरनाक कार्य में कभी बाधा न डालें। क्षेत्र सुरक्षित होने के बाद ही सार्वजनिक कॉरिडोर विवरण दर्ज करें।',
      general_do_not_obstruct:
        'अनुमति या तिथि स्पष्ट न होने पर भी कभी विद्युत टीम को न रोकें, खंभों पर न चढ़ें और जीवित तारों के पास न जाएँ। इसके बजाय लिखित दस्तावेज़ अनुरोध और आधिकारिक शिकायत माध्यमों का उपयोग करें।',
    },
    scenariosHeading: 'काल्पनिक अभ्यास परिदृश्य लोड करें',
    scenariosHint: 'प्रत्येक स्थिति को समझने के लिए इन उदाहरणों में काल्पनिक संदर्भ दिए गए हैं।',
    scenarioRoutine: 'नियमित छंटाई (अनुमति संदर्भ सहित)',
    scenarioEmergency: 'आपातकालीन खतरा मरम्मत',
    scenarioMissingPermit: 'अनुमति रिकॉर्ड अनुपस्थित',
    scenarioChangedDate: 'बदली हुई कार्य तिथि',
    scenarioMultiAgency: 'एकाधिक एजेंसियाँ शामिल',
    scenarioIncompleteInventory: 'अधूरी वृक्ष सूची',
    formHeading: '1. सूचना एवं सार्वजनिक कॉरिडोर विवरण दर्ज करें',
    privacyNote:
      'गोपनीयता सुरक्षा: केवल सार्वजनिक कॉरिडोर (जैसे सड़क, पार्क के पास, वार्ड) का वर्णन करें। मकान/फ्लैट/प्लॉट/सर्वे नंबर, GPS निर्देशांक, नाम, फोन या ईमेल न लिखें। संक्षिप्त विवरण में सामान्य निजी जानकारी स्वतः छिपाई जाती है।',
    noticeRefLabel: 'यूटिलिटी सूचना संदर्भ संख्या',
    utilityNameLabel: 'यूटिलिटी / डिस्कॉम / ट्रांसमिशन कंपनी का नाम',
    localAuthorityLabel: 'सक्षम स्थानीय प्राधिकरण / ट्री ऑफिसर कार्यालय',
    jurisdictionLabel: 'क्षेत्राधिकार संदर्भ',
    affectedPublicAreaLabel: 'प्रभावित सार्वजनिक क्षेत्र (निजी पता न लिखें)',
    proposedWorkDateLabel: 'प्रस्तावित कार्य तिथि (सूचना पर)',
    actualWorkDateLabel: 'संशोधित या देखी गई कार्य तिथि (यदि हो)',
    workTypeLabel: 'कार्य श्रेणी',
    workTypes: {
      routine_trimming: 'नियमित शाखा छंटाई / क्लीयरेंस प्रूनिंग',
      tree_removal: 'पूर्ण वृक्ष हटाना / कटाई',
      emergency_hazard: 'आपातकालीन मरम्मत / तात्कालिक सुरक्षा कार्य',
    },
    isEmergencyLabel: 'सूचना या टीम आपातकालीन मरम्मत / आपूर्ति बहाली बताती है',
    hasLiveHazardLabel: 'सक्रिय विद्युत या गिरती शाखा का खतरा दिखाई दे रहा है',
    statedReasonLabel: 'सूचना में उल्लिखित कारण',
    permitRefLabel: 'ट्री अथॉरिटी अनुमति / आदेश संदर्भ (यदि उपलब्ध हो)',
    permitRecordStatusLabel: 'अनुमति रिकॉर्ड स्थिति',
    permitStatuses: {
      attached: 'अनुमति प्रति / आदेश संख्या संलग्न',
      pending_verification: 'उल्लेखित है पर प्रति सत्यापित नहीं',
      missing: 'अनुपस्थित / प्रदान नहीं किया गया',
      exempt_claimed: 'छूट का दावा (सत्यापन आवश्यक)',
    },
    consultationStatusLabel: 'सार्वजनिक परामर्श / आपत्ति सूचना रिकॉर्ड',
    consultationStatuses: {
      published: 'प्रकाशित सूचना / रिकॉर्ड मिला',
      missing: 'कोई प्रकाशित सूचना / रिकॉर्ड नहीं मिला',
      not_applicable: 'आपातकालीन / लागू नहीं चिह्नित',
      unknown: 'अभी जाँचा नहीं गया',
    },
    noticeTreeCountLabel: 'सूचना में दर्ज पेड़ों की संख्या',
    observedTreeCountLabel: 'सार्वजनिक क्षेत्र में देखी गई संख्या',
    inventoryCompleteLabel: 'सूचना में प्रजाति, मोटाई, टैग आईडी और छंटाई/कटाई का दायरा स्पष्ट है',
    missingInventoryLegend: 'अधूरे वृक्ष सूची विवरण (जो लागू हों चुनें)',
    missingInventoryLabels: {
      species: 'प्रजातियों के नाम',
      girth_diameter: 'तना मोटाई / व्यास',
      tree_count: 'सटीक वृक्ष संख्या',
      tag_id: 'टैग / क्रमांक संख्या',
      trim_vs_fell_scope: 'छंटाई बनाम कटाई दायरा',
      compensatory_plan: 'प्रतिपूरक वृक्षारोपण योजना',
    },
    multipleAgenciesLabel: 'एकाधिक एजेंसियाँ शामिल (वन, सड़क/पीडब्ल्यूडी, जिला मजिस्ट्रेट आदि)',
    otherAgenciesLabel: 'अन्य शामिल एजेंसियाँ (कॉमा से अलग करें)',
    compensationRelevantLabel: 'प्रश्न राइट-ऑफ-वे / पेड़ / फसल क्षति मुआवजे से जुड़ा है',
    privateRemovedLabel: 'मैं पुष्टि करता/करती हूँ कि निजी संपत्ति स्थान व व्यक्तिगत संपर्क जानकारी हटा दी गई है',
    evaluateBtn: 'सूचना समीक्षा करें व नोट्स बनाएँ',
    clearBtn: 'फ़ॉर्म साफ़ करें',
    evaluatedStatus: 'नीचे समीक्षा अपडेट हो गई है। हमेशा मूल हस्ताक्षरित रिकॉर्ड सत्यापित करें।',
    resultsHeading: '2. संरचित सूचना समीक्षा एवं सत्यापन संकेत',
    noConclusionBanner:
      'कोई वैधता निर्णय नहीं: यह टूल संबंधित हस्ताक्षरित अनुमति रिकॉर्ड और वैधानिक सत्यापन के बिना कभी यह निष्कर्ष नहीं निकालता कि वृक्ष कटाई या छंटाई अधिकृत है या अनधिकृत।',
    authStatusHeading: 'अनुमति सत्यापन स्थिति',
    authStatusLabels: {
      cannot_determine_without_permit:
        'वैधता निर्धारित नहीं की जा सकती — संबंधित अनुमति रिकॉर्ड अनुपस्थित है। किसी भी निष्कर्ष से पहले हस्ताक्षरित आदेश माँगें।',
      permit_referenced_verify_original:
        'अनुमति संदर्भ दिया गया है — फिर भी मूल हस्ताक्षरित आदेश, दायरा, संख्या, प्रजाति और वैधता तिथियाँ जाँचें।',
      permit_unverified:
        'अनुमति असत्यापित है — सक्षम वृक्ष प्राधिकरण की पुष्टि तक अधिकृत या अनधिकृत निष्कर्ष न निकालें।',
      exemption_claimed_verify_record:
        'छूट का दावा किया गया है — राज्य/नगर निगम की अधिसूचित छूट सूची की सीधे आधिकारिक पुष्टि करें।',
    },
    flagsHeading: 'जाँच व स्पष्टीकरण योग्य बिंदु',
    noFlagsText: 'दर्ज जानकारी से कोई विशेष संकेत नहीं मिला। फिर भी मूल रिकॉर्ड सत्यापित करें।',
    flagEmergencyTitle: 'आपातकालीन / खतरनाक कार्य — बाधा न डालें',
    flagEmergencyDetail:
      'व्यक्तिगत व सार्वजनिक सुरक्षा को प्राथमिकता दें। विद्युत कार्य क्षेत्र से दूर रहें। क्षेत्र सुरक्षित होने के बाद ही लिखित रिपोर्ट माँगें।',
    flagMissingPermitTitle: 'अनुमति रिकॉर्ड अनुपस्थित',
    flagMissingPermitDetail:
      'कोई वृक्ष प्राधिकरण अनुमति रिकॉर्ड संलग्न नहीं है। यह टूल अधिकृत/अनधिकृत निष्कर्ष नहीं निकालता। यूटिलिटी व स्थानीय प्राधिकरण दोनों से लिखित आधार माँगें।',
    flagPermitUnverifiedTitle: 'अनुमति रिकॉर्ड का सत्यापन आवश्यक',
    flagPermitUnverifiedDetail:
      'अनुमति का उल्लेख है पर सत्यापन लंबित है। मूल हस्ताक्षरित आदेश संख्या, तिथि, स्थान और छंटाई/कटाई सीमा की पुष्टि करें।',
    flagExemptionTitle: 'छूट दावे की आधिकारिक जाँच आवश्यक',
    flagExemptionDetail:
      'पुष्टि करें कि प्रजाति, आकार या कॉरिडोर स्थिति वास्तव में आपके क्षेत्र में लागू वैधानिक छूट में आती है।',
    flagMissingProposedDateTitle: 'प्रस्तावित कार्य तिथि दर्ज नहीं',
    flagMissingProposedDateDetail:
      'सूचना पर छपी प्रस्तावित तिथि दर्ज करें या लिखें कि पूर्व लिखित तिथि उपलब्ध नहीं थी।',
    flagChangedDateTitle: 'प्रस्तावित कार्य तिथि बदली हुई है',
    flagChangedDateDetail:
      'प्रस्तावित और संशोधित/देखी गई तिथियाँ अलग हैं। संशोधित सूचना या शटडाउन शेड्यूल संदर्भ माँगें।',
    flagIncompleteInventoryTitle: 'अधूरी वृक्ष सूची',
    flagIncompleteInventoryDetail:
      'वृक्ष सूची के आवश्यक विवरण अधूरे हैं या संख्या मेल नहीं खाती। निष्कर्ष से पहले पूर्ण क्रमांकित सूची माँगें।',
    flagConsultationMissingTitle: 'सार्वजनिक परामर्श रिकॉर्ड की पुष्टि नहीं',
    flagConsultationMissingDetail:
      'सक्षम वृक्ष प्राधिकरण से पूछें कि क्या सार्वजनिक सूचना, आपत्ति अवधि या बैठक कार्यसूची लागू थी।',
    flagMultipleAgenciesTitle: 'एकाधिक एजेंसियाँ — अलग-अलग ट्रैक करें',
    flagMultipleAgenciesDetail:
      'अनुमति, सुरक्षा, सड़क, वन और मुआवजे से जुड़े प्रश्न प्रत्येक जिम्मेदार कार्यालय को अलग से भेजें व रिकॉर्ड रखें।',
    flagPrivateLocationTitle: 'निजी स्थान / संपर्क विवरण छिपाए गए',
    flagPrivateLocationDetail:
      'निजी संपत्ति स्थान की सुरक्षा के लिए नीचे दिए गए पूर्वावलोकन में सामान्य निजी संकेत स्वतः छिपा दिए गए हैं।',
    redactedPreviewHeading: 'छिपे विवरण वाला सार्वजनिक कॉरिडोर सारांश',
    redactedCountText: 'निजी संकेत छिपाए गए',
    redactedNoneText: 'टेक्स्ट फ़ील्ड में कोई सामान्य निजी संकेत नहीं मिला।',
    copySummaryBtn: 'सारांश कॉपी करें',
    copiedNotice: 'गोपनीयता-सुरक्षित सारांश कॉपी हो गया।',
    copyFailedNotice: 'इस ब्राउज़र में कॉपी उपलब्ध नहीं है। टेक्स्ट मैन्युअल चुनें।',
    sourcesHeading: '3. वृक्ष प्राधिकरण अनुमति, परामर्श रिकॉर्ड एवं आधिकारिक स्रोत',
    sourcesIntro:
      'अनुमति व परामर्श नियम राज्य/नगर पालिका वृक्ष संरक्षण अधिनियम और लाइन वोल्टेज पर निर्भर करते हैं। क्षेत्राधिकार, स्रोत URL, प्रभावी तिथि और सत्यापन स्थिति नीचे देखें।',
    sourceJurisdictionLabel: 'क्षेत्राधिकार',
    sourceAuthorityLabel: 'प्राधिकरण',
    sourceEffectiveDateLabel: 'प्रभावी तिथि',
    sourceLastCheckedLabel: 'लिंक जाँच तिथि',
    sourceVerificationLabel: 'सत्यापन स्थिति',
    verificationLabels: {
      verified_official_portal: 'सत्यापित आधिकारिक पोर्टल',
      verify_local_update: 'नवीनतम स्थानीय अधिसूचना सत्यापित करें',
    },
    sourcePermissionLabel: 'अनुमति रिकॉर्ड कैसे खोजें',
    sourceConsultationLabel: 'सार्वजनिक परामर्श रिकॉर्ड',
    compensationHeading: '4. राइट-ऑफ-वे (RoW) मुआवजा प्रश्न मार्गदर्शिका',
    compensationIntro:
      'नियमित सार्वजनिक सड़क सुरक्षा छंटाई और भूमि/फसल/निजी पेड़ों को प्रभावित करने वाली ट्रांसमिशन कॉरिडोर परियोजनाओं के मुआवजा नियम अलग होते हैं।',
    compFocusDamageSheet:
      'यूटिलिटी या जिला मजिस्ट्रेट कार्यालय से वृक्ष संख्या, प्रजाति/श्रेणी और फसल/कॉरिडोर प्रभाव दर्शाने वाली लिखित क्षति आकलन शीट माँगें।',
    compFocusBasis:
      'नवीनतम विद्युत मंत्रालय (MoP) RoW दिशानिर्देश और राज्य सरकार के स्वीकृति आदेश (सर्किल रेट बनाम बाजार दर) की जाँच करें।',
    compFocusForum:
      'इंडियन टेलीग्राफ एक्ट 1885 की धारा 16(3) (जहाँ इलेक्ट्रिसिटी एक्ट 2003 की धारा 164 लागू हो) के अंतर्गत मुआवजा राशि विवाद सामान्यतः नामित जिला न्यायाधीश / कलेक्टर मंच द्वारा सुने जाते हैं।',
    compFocusPublicCorridorNote:
      'नगर निगम भूमि पर नियमित शाखा छंटाई के लिए सामान्यतः मुआवजा लागू नहीं होता जब तक निजी फसल, ढाँचे या पेड़ों को क्षति न हो। सीधे संबंधित कार्यालय से पुष्टि करें।',
    checklistHeading: '5. चेकलिस्ट: दस्तावेज़ माँगें या विसंगति दर्ज करें',
    checklistIntro:
      'गुम रिकॉर्ड माँगने या प्रकाशित सूचना से भिन्न कार्य की सूचना देने हेतु इस चेकलिस्ट का उपयोग करें।',
    checklistRequestTitle: 'माँगने योग्य दस्तावेज़',
    checklistReportTitle: 'विसंगति सूचना के लिए तैयार रखें',
    checklistItems: {
      notice_copy: 'पूर्ण प्रकाशित यूटिलिटी सूचना, संदर्भ संख्या, जारी तिथि और संशोधन।',
      permit_record: 'हस्ताक्षरित ट्री अथॉरिटी / ट्री ऑफिसर अनुमति आदेश (या लिखित छूट आधार)।',
      consultation_record: 'सार्वजनिक सूचना, आपत्ति अवधि तिथियाँ या बैठक कार्यवृत्त (यदि लागू हो)।',
      tree_inventory: 'क्रमांकित वृक्ष सूची (प्रजाति, मोटाई, छंटाई/कटाई दायरा, प्रतिपूरक रोपण)।',
      work_schedule: 'कार्य तिथि बदलने पर संशोधित शटडाउन/कार्य सूचना।',
      compensation_sheet: 'मुआवजा लागू होने पर लिखित क्षति आकलन शीट।',
      public_corridor_photos: 'सुरक्षित दूरी से सार्वजनिक सड़क से ली गई तस्वीरें (खतरनाक क्षेत्र में प्रवेश न करें)।',
      redacted_location: 'निजी मकान/प्लॉट संख्या हटाकर सार्वजनिक स्थल/कॉरिडोर का विवरण।',
      date_mismatch_log: 'प्रस्तावित और संशोधित/देखी गई कार्य तिथि की तुलना।',
      agency_reference_numbers: 'यूटिलिटी और स्थानीय/वृक्ष प्राधिकरण की अलग-अलग पावती संख्याएँ।',
    },
    checklistStatusSuffix: 'बिंदु चिह्नित। यह प्रगति केवल पेज मेमोरी में रहती है।',
    resetChecklistBtn: 'चेकलिस्ट रीसेट करें',
    trackerHeading: '6. यूटिलिटी एवं स्थानीय प्राधिकरण प्रतिक्रियाएँ अलग-अलग ट्रैक करें',
    trackerIntro:
      'यूटिलिटी और वृक्ष/स्थानीय प्राधिकरण की जिम्मेदारियाँ व समयसीमा अलग होती हैं। दोनों की पावती और फॉलो-अप नीचे अलग तालिकाओं में रखें।',
    utilityTrackerTitle: 'यूटिलिटी / डिस्कॉम / ट्रांसमिशन कंपनी प्रतिक्रियाएँ',
    authorityTrackerTitle: 'सक्षम स्थानीय / वृक्ष प्राधिकरण प्रतिक्रियाएँ',
    trackerRefLabel: 'संदर्भ / टिकट संख्या',
    trackerDateLabel: 'भेजने की तिथि',
    trackerChannelLabel: 'माध्यम',
    trackerChannels: {
      portal: 'आधिकारिक पोर्टल',
      email: 'आधिकारिक ईमेल',
      post: 'पंजीकृत डाक / काउंटर',
      rti: 'आरटीआई आवेदन',
      helpline: 'हेल्पलाइन (टिकट आईडी नोट करें)',
    },
    trackerStatusLabel: 'प्रतिक्रिया स्थिति',
    trackerStatuses: {
      not_sent: 'ड्राफ्ट / नहीं भेजा',
      sent_awaiting: 'भेजा गया — उत्तर प्रतीक्षित',
      acknowledged: 'पावती प्राप्त',
      records_provided: 'रिकॉर्ड प्राप्त',
      partial_response: 'आंशिक उत्तर',
      referred_other_agency: 'अन्य एजेंसी को भेजा गया',
      escalated: 'उच्च स्तर पर बढ़ाया गया',
    },
    trackerFollowUpLabel: 'अगली फॉलो-अप तिथि',
    trackerNotesLabel: 'सारांश नोट्स (निजी विवरण हटाएँ)',
    addUtilityBtn: 'यूटिलिटी प्रविष्टि जोड़ें',
    addAuthorityBtn: 'स्थानीय प्राधिकरण प्रविष्टि जोड़ें',
    removeBtn: 'हटाएँ',
    emptyTrackerText: 'अभी कोई प्रविष्टि नहीं है।',
    summaryNoticeRef: 'सूचना संदर्भ',
    summaryUtility: 'यूटिलिटी',
    summaryLocalAuthority: 'स्थानीय प्राधिकरण',
    summaryJurisdiction: 'क्षेत्राधिकार',
    summarySourceUrl: 'आधिकारिक स्रोत URL',
    summaryEffectiveDate: 'प्रभावी तिथि',
    summaryVerification: 'सत्यापन स्थिति',
    summaryPublicArea: 'सार्वजनिक कॉरिडोर (छिपाया गया)',
    summaryProposedDate: 'प्रस्तावित तिथि',
    summaryActualDate: 'संशोधित / देखी गई तिथि',
    summaryReason: 'उल्लिखित कारण (छिपाया गया)',
    summaryAuthStatus: 'अनुमति स्थिति',
    summarySafetyNote: 'सुरक्षा निर्देश',
    summaryUtilityResponses: 'यूटिलिटी प्रविष्टियाँ',
    summaryAuthorityResponses: 'स्थानीय प्राधिकरण प्रविष्टियाँ',
    notSpecified: 'उल्लेखित नहीं',
  },
  mr: {
    backToLearn: '← शिका',
    title: 'सार्वजनिक वीज राईट-ऑफ-वे वृक्ष छाटणी सूचना व भरपाई प्रश्न मार्गदर्शिका',
    subtitle:
      'अधिकृत वीज कॉरिडॉर सूचना समजून घेण्यासाठी, वृक्ष प्राधिकरणाच्या परवानग्या व सार्वजनिक सल्लामसलत नोंदी शोधण्यासाठी, कागदपत्रे मागवण्यासाठी आणि वीज कंपनी व स्थानिक प्राधिकरणाचे प्रतिसाद स्वतंत्रपणे ट्रॅक करण्यासाठी ही मार्गदर्शिका आहे. ही केवळ पेज मेमरीमध्ये चालते — काहीही अपलोड किंवा जतन केले जात नाही.',
    languageLabel: 'भाषा निवडा',
    safetyBannerHeading: 'सुरक्षा प्रथम — आपत्कालीन किंवा धोकादायक वीज कामात अडथळा आणू नका',
    safetyDirectives: {
      emergency_do_not_obstruct:
        'आपत्कालीन किंवा तातडीच्या धोक्याचे काम नोंदवले आहे. वीज तारा, पडणाऱ्या फांद्या आणि पथकापासून सुरक्षित अंतर ठेवा. आपत्कालीन दुरुस्ती किंवा धोकादायक कामात कधीही अडथळा आणू नका. परिसर सुरक्षित झाल्यावरच सार्वजनिक कॉरिडॉर तपशील नोंदवा.',
      general_do_not_obstruct:
        'परवानगी किंवा तारीख अस्पष्ट वाटली तरीही कधीही वीज पथकाला अडवू नका, खांबावर चढू नका किंवा जिवंत तारांजवळ जाऊ नका. त्याऐवजी लेखी कागदपत्र विनंती आणि अधिकृत तक्रार माध्यमांचा वापर करा.',
    },
    scenariosHeading: 'काल्पनिक सराव उदाहरणे लोड करा',
    scenariosHint: 'प्रत्येक परिस्थिती समजून घेण्यासाठी या उदाहरणांमध्ये काल्पनिक संदर्भ दिले आहेत.',
    scenarioRoutine: 'नियमित छाटणी (परवानगी संदर्भित)',
    scenarioEmergency: 'आपत्कालीन धोका दुरुस्ती',
    scenarioMissingPermit: 'परवानगी नोंद अनुपलब्ध',
    scenarioChangedDate: 'बदललेली कामाची तारीख',
    scenarioMultiAgency: 'एकापेक्षा अधिक यंत्रणा सहभागी',
    scenarioIncompleteInventory: 'अपूर्ण वृक्ष यादी',
    formHeading: '1. सूचना व सार्वजनिक कॉरिडॉर तपशील नोंदवा',
    privacyNote:
      'गोपनीयता संरक्षण: केवळ सार्वजनिक कॉरिडॉर (उदा. रस्ता, उद्यानाजवळ, प्रभाग) नमूद करा. घर/फ्लॅट/प्लॉट/सर्वे क्रमांक, GPS निर्देशांक, नाव, फोन किंवा ईमेल टाकू नका. सारांशामध्ये सामान्य वैयक्तिक खुणा आपोआप लपवल्या जातात.',
    noticeRefLabel: 'वीज कंपनी सूचना संदर्भ क्रमांक',
    utilityNameLabel: 'वीज कंपनी / वितरण / पारेषण परवानाधारक नाव',
    localAuthorityLabel: 'सक्षम स्थानिक प्राधिकरण / वृक्ष अधिकारी कार्यालय',
    jurisdictionLabel: 'अधिकारक्षेत्र संदर्भ',
    affectedPublicAreaLabel: 'प्रभावित सार्वजनिक क्षेत्र (खाजगी पत्ता टाकू नका)',
    proposedWorkDateLabel: 'प्रस्तावित कामाची तारीख (सूचनेनुसार)',
    actualWorkDateLabel: 'सुधारित किंवा प्रत्यक्ष पाहिलेली तारीख (असल्यास)',
    workTypeLabel: 'कामाचा प्रकार',
    workTypes: {
      routine_trimming: 'नियमित फांद्या छाटणी / क्लिअरन्स प्रूनिंग',
      tree_removal: 'पूर्ण वृक्ष तोडणे / काढणे',
      emergency_hazard: 'आपत्कालीन दुरुस्ती / तातडीचे सुरक्षा काम',
    },
    isEmergencyLabel: 'सूचना किंवा पथक आपत्कालीन दुरुस्ती / वीज पूर्ववत करणे सांगत आहे',
    hasLiveHazardLabel: 'सक्रिय वीज किंवा पडणाऱ्या फांदीचा धोका दिसत आहे',
    statedReasonLabel: 'सूचनेतील नमूद कारण',
    permitRefLabel: 'वृक्ष प्राधिकरण परवानगी / आदेश संदर्भ (असल्यास)',
    permitRecordStatusLabel: 'परवानगी नोंद स्थिती',
    permitStatuses: {
      attached: 'परवानगी प्रत / आदेश क्रमांक जोडलेला',
      pending_verification: 'उल्लेख आहे पण प्रत पडताळली नाही',
      missing: 'अनुपलब्ध / दिलेला नाही',
      exempt_claimed: 'सवलतीचा दावा (पडताळणी आवश्यक)',
    },
    consultationStatusLabel: 'सार्वजनिक सल्लामसलत / हरकत सूचना नोंद',
    consultationStatuses: {
      published: 'प्रसिद्ध सूचना / नोंद आढळली',
      missing: 'प्रसिद्ध सूचना / नोंद आढळली नाही',
      not_applicable: 'आपत्कालीन / लागू नाही म्हणून चिन्हांकित',
      unknown: 'अद्याप तपासलेले नाही',
    },
    noticeTreeCountLabel: 'सूचनेवरील झाडांची संख्या',
    observedTreeCountLabel: 'सार्वजनिक परिसरात दिसलेली संख्या',
    inventoryCompleteLabel: 'सूचनेत प्रजाती, घेर, टॅग क्रमांक आणि छाटणी/तोडणीची मर्यादा स्पष्ट आहे',
    missingInventoryLegend: 'अपूर्ण वृक्ष यादी तपशील (लागू असलेले निवडा)',
    missingInventoryLabels: {
      species: 'प्रजातींची नावे',
      girth_diameter: 'बुंध्याचा घेर / व्यास',
      tree_count: 'अचूक वृक्ष संख्या',
      tag_id: 'टॅग / अनुक्रमांक',
      trim_vs_fell_scope: 'छाटणी विरुद्ध तोडणी मर्यादा',
      compensatory_plan: 'पर्यायी वृक्षारोपण योजना',
    },
    multipleAgenciesLabel: 'एकापेक्षा अधिक यंत्रणा (वन, रस्ते/सार्वजनिक बांधकाम, जिल्हाधिकारी इ.)',
    otherAgenciesLabel: 'इतर सहभागी यंत्रणा (स्वल्पविरामाने वेगळे करा)',
    compensationRelevantLabel: 'प्रश्न राईट-ऑफ-वे / झाडे / पीक नुकसान भरपाईशी संबंधित आहे',
    privateRemovedLabel: 'खाजगी मालमत्ता ठिकाण व वैयक्तिक संपर्क तपशील वगळले असल्याची मी पुष्टी करतो/करते',
    evaluateBtn: 'सूचना तपासा व टिपणे तयार करा',
    clearBtn: 'फॉर्म साफ करा',
    evaluatedStatus: 'खालील आढावा अद्ययावत झाला आहे. नेहमी मूळ स्वाक्षरीकृत नोंदी तपासा.',
    resultsHeading: '2. संरचित सूचना आढावा व पडताळणी सूचना',
    noConclusionBanner:
      'अधिकृततेचा निष्कर्ष नाही: संबंधित स्वाक्षरीकृत परवानगी नोंद आणि वैधानिक पडताळणीशिवाय हे साधन वृक्ष तोडणी किंवा छाटणी अधिकृत आहे की अनधिकृत असा निष्कर्ष कधीही काढत नाही.',
    authStatusHeading: 'परवानगी पडताळणी स्थिती',
    authStatusLabels: {
      cannot_determine_without_permit:
        'अधिकृतता ठरवता येत नाही — संबंधित परवानगी नोंद अनुपलब्ध आहे. कोणताही निष्कर्ष काढण्यापूर्वी स्वाक्षरीकृत आदेश मागवा.',
      permit_referenced_verify_original:
        'परवानगी संदर्भ दिलेला आहे — तरीही मूळ स्वाक्षरीकृत आदेश, मर्यादा, संख्या, प्रजाती व मुदत तपासा.',
      permit_unverified:
        'परवानगी अपडताळलेली आहे — सक्षम वृक्ष प्राधिकरणाची खात्री होईपर्यंत निष्कर्ष काढू नका.',
      exemption_claimed_verify_record:
        'सवलतीचा दावा केला आहे — राज्य/महापालिकेची अधिसूचित सवलत यादी थेट अधिकृतपणे तपासा.',
    },
    flagsHeading: 'तपासणी व स्पष्टीकरणासाठी मुद्दे',
    noFlagsText: 'नोंदवलेल्या माहितीतून कोणतीही त्रुटी आढळली नाही. तरीही मूळ नोंदी तपासा.',
    flagEmergencyTitle: 'आपत्कालीन / धोकादायक काम — अडथळा आणू नका',
    flagEmergencyDetail:
      'वैयक्तिक व सार्वजनिक सुरक्षिततेला प्राधान्य द्या. परिसर सुरक्षित झाल्यानंतरच लेखी नोंदी मागवा.',
    flagMissingPermitTitle: 'परवानगी नोंद अनुपलब्ध',
    flagMissingPermitDetail:
      'वृक्ष प्राधिकरण परवानगी नोंद जोडलेली नाही. हे साधन अधिकृत/अनधिकृत निष्कर्ष काढत नाही. दोन्ही कार्यालयांकडून लेखी आधार मागवा.',
    flagPermitUnverifiedTitle: 'परवानगी नोंदीची पडताळणी आवश्यक',
    flagPermitUnverifiedDetail:
      'परवानगीचा उल्लेख आहे पण पडताळणी प्रलंबित आहे. आदेश क्रमांक, तारीख व झाडांची मर्यादा जुळवून पहा.',
    flagExemptionTitle: 'सवलत दाव्याची अधिकृत तपासणी आवश्यक',
    flagExemptionDetail:
      'संबंधित प्रजाती किंवा आकार खरोखरच तुमच्या अधिकारक्षेत्रातील सवलत यादीत आहे का याची खात्री करा.',
    flagMissingProposedDateTitle: 'प्रस्तावित कामाची तारीख नोंदवलेली नाही',
    flagMissingProposedDateDetail:
      'सूचनेवरील तारीख नोंदवा किंवा लेखी पूर्वतारीख नव्हती असे नमूद करा.',
    flagChangedDateTitle: 'कामाची तारीख बदललेली आहे',
    flagChangedDateDetail:
      'प्रस्तावित आणि सुधारित/प्रत्यक्ष तारीख वेगळी आहे. सुधारित सूचना किंवा शटडाऊन वेळापत्रक मागवा.',
    flagIncompleteInventoryTitle: 'अपूर्ण वृक्ष यादी',
    flagIncompleteInventoryDetail:
      'वृक्ष यादीतील आवश्यक तपशील अपूर्ण आहेत किंवा संख्या जुळत नाही. पूर्ण क्रमांकित यादी मागवा.',
    flagConsultationMissingTitle: 'सार्वजनिक सल्लामसलत नोंद निश्चित नाही',
    flagConsultationMissingDetail:
      'सार्वजनिक सूचना, हरकत कालावधी किंवा बैठक इतिवृत्त लागू होते का याची सक्षम प्राधिकरणाकडून खात्री करा.',
    flagMultipleAgenciesTitle: 'एकापेक्षा अधिक यंत्रणा — स्वतंत्रपणे ट्रॅक करा',
    flagMultipleAgenciesDetail:
      'परवानगी, सुरक्षा, रस्ते, वन व भरपाई प्रश्न संबंधित कार्यालयांकडे स्वतंत्रपणे पाठवा व नोंदी ठेवा.',
    flagPrivateLocationTitle: 'खाजगी ठिकाण / संपर्क तपशील लपवले',
    flagPrivateLocationDetail:
      'गोपनीयतेसाठी खालील सारांशामध्ये सामान्य खाजगी खुणा आपोआप लपवल्या गेल्या आहेत.',
    redactedPreviewHeading: 'खाजगी तपशील वगळलेला सार्वजनिक कॉरिडॉर सारांश',
    redactedCountText: 'खाजगी खुणा लपवल्या',
    redactedNoneText: 'मजकूर रकान्यात कोणतीही सामान्य खाजगी खूण आढळली नाही.',
    copySummaryBtn: 'सारांश कॉपी करा',
    copiedNotice: 'गोपनीयता-सुरक्षित सारांश कॉपी झाला.',
    copyFailedNotice: 'या ब्राउझरमध्ये कॉपी उपलब्ध नाही. मजकूर स्वतः निवडा.',
    sourcesHeading: '3. वृक्ष प्राधिकरण परवानग्या, सल्लामसलत नोंदी व अधिकृत स्रोत',
    sourcesIntro:
      'परवानगी व सल्लामसलत नियम राज्य/महापालिका वृक्ष संरक्षण कायदा आणि लाईन व्होल्टेजवर अवलंबून असतात. अधिकारक्षेत्र, स्रोत URL, प्रभावी तारीख व पडताळणी स्थिती खाली पहा.',
    sourceJurisdictionLabel: 'अधिकारक्षेत्र',
    sourceAuthorityLabel: 'प्राधिकरण',
    sourceEffectiveDateLabel: 'प्रभावी तारीख',
    sourceLastCheckedLabel: 'लिंक तपासणी तारीख',
    sourceVerificationLabel: 'पडताळणी स्थिती',
    verificationLabels: {
      verified_official_portal: 'पडताळलेले अधिकृत पोर्टल',
      verify_local_update: 'नवीनतम स्थानिक अधिसूचना तपासा',
    },
    sourcePermissionLabel: 'परवानगी नोंदी कशा शोधाव्यात',
    sourceConsultationLabel: 'सार्वजनिक सल्लामसलत नोंदी',
    compensationHeading: '4. राईट-ऑफ-वे (RoW) भरपाई प्रश्न मार्गदर्शिका',
    compensationIntro:
      'सार्वजनिक रस्त्यावरील नियमित छाटणी आणि जमीन/पीक/खाजगी झाडांवर परिणाम करणाऱ्या पारेषण कॉरिडॉर कामांचे भरपाई नियम वेगळे असतात.',
    compFocusDamageSheet:
      'वीज कंपनी किंवा जिल्हाधिकारी कार्यालयाकडून झाडांची संख्या, प्रजाती व नुकसान दाखवणारी लेखी मूल्यमापन पत्रिका मागवा.',
    compFocusBasis:
      'नवीनतम ऊर्जा मंत्रालय (MoP) RoW मार्गदर्शक तत्त्वे आणि राज्य शासनाचे स्वीकृती आदेश तपासा.',
    compFocusForum:
      'इंडियन टेलिग्राफ कायदा 1885 चे कलम 16(3) (जिथे वीज कायदा 2003 चे कलम 164 लागू आहे) अंतर्गत भरपाई वाद सामान्यतः जिल्हा न्यायाधीश / जिल्हाधिकारी मंचावर सोडवले जातात.',
    compFocusPublicCorridorNote:
      'महापालिका जागेवरील नियमित फांद्या छाटणीसाठी सामान्यतः भरपाई लागू नसते जोपर्यंत खाजगी पीक, बांधकाम किंवा झाडांना नुकसान होत नाही.',
    checklistHeading: '5. चेकलिस्ट: कागदपत्रे मागवा किंवा विसंगती कळवा',
    checklistIntro:
      'अपूर्ण नोंदी मागवण्यासाठी किंवा प्रसिद्ध सूचनेशी विसंगत काम कळवण्यासाठी या चेकलिस्टचा वापर करा.',
    checklistRequestTitle: 'मागवावयाची कागदपत्रे',
    checklistReportTitle: 'विसंगती तक्रारीसाठी तयारी',
    checklistItems: {
      notice_copy: 'संपूर्ण प्रसिद्ध वीज सूचना, संदर्भ क्रमांक, तारीख आणि सुधारणा.',
      permit_record: 'स्वाक्षरीकृत वृक्ष प्राधिकरण / वृक्ष अधिकारी परवानगी आदेश (किंवा लेखी सवलत आधार).',
      consultation_record: 'सार्वजनिक सूचना, हरकत कालावधी तारखा किंवा बैठक इतिवृत्त (लागू असल्यास).',
      tree_inventory: 'क्रमांकित वृक्ष यादी (प्रजाती, घेर, छाटणी/तोडणी मर्यादा, पर्यायी रोपण).',
      work_schedule: 'कामाची तारीख बदलल्यास सुधारित शटडाऊन/वेळापत्रक सूचना.',
      compensation_sheet: 'भरपाई लागू असल्यास लेखी नुकसान मूल्यमापन पत्रिका.',
      public_corridor_photos: 'सार्वजनिक रस्त्यावरून सुरक्षित अंतरावरून काढलेले फोटो (धोकादायक क्षेत्रात जाऊ नका).',
      redacted_location: 'खाजगी घर/प्लॉट क्रमांक वगळून सार्वजनिक ठिकाणाचे वर्णन.',
      date_mismatch_log: 'प्रस्तावित आणि सुधारित/पाहिल्या तारखेची तुलना.',
      agency_reference_numbers: 'वीज कंपनी आणि स्थानिक/वृक्ष प्राधिकरणाचे स्वतंत्र पोचपावती क्रमांक.',
    },
    checklistStatusSuffix: 'मुद्दे तपासले. ही माहिती केवळ पेज मेमरीमध्ये राहते.',
    resetChecklistBtn: 'चेकलिस्ट रीसेट करा',
    trackerHeading: '6. वीज कंपनी व स्थानिक प्राधिकरणाचे प्रतिसाद स्वतंत्र ट्रॅक करा',
    trackerIntro:
      'वीज कंपनी आणि वृक्ष/स्थानिक प्राधिकरणाची जबाबदारी व कालमर्यादा वेगळी असते. दोघांच्या नोंदी खाली स्वतंत्र तक्त्यांमध्ये ठेवा.',
    utilityTrackerTitle: 'वीज कंपनी / वितरण / पारेषण प्रतिसाद',
    authorityTrackerTitle: 'सक्षम स्थानिक / वृक्ष प्राधिकरण प्रतिसाद',
    trackerRefLabel: 'संदर्भ / तिकीट क्रमांक',
    trackerDateLabel: 'पाठवण्याची तारीख',
    trackerChannelLabel: 'माध्यम',
    trackerChannels: {
      portal: 'अधिकृत पोर्टल',
      email: 'अधिकृत ईमेल',
      post: 'नोंदणीकृत टपाल / काऊंटर',
      rti: 'माहितीचा अधिकार (RTI)',
      helpline: 'हेल्पलाईन (तिकीट क्रमांक नोंदवा)',
    },
    trackerStatusLabel: 'प्रतिसाद स्थिती',
    trackerStatuses: {
      not_sent: 'मसुदा / पाठवलेले नाही',
      sent_awaiting: 'पाठवले — उत्तराची प्रतीक्षा',
      acknowledged: 'पोचपावती मिळाली',
      records_provided: 'नोंदी प्राप्त',
      partial_response: 'अंशतः उत्तर',
      referred_other_agency: 'इतर यंत्रणेकडे पाठवले',
      escalated: 'वरिष्ठ स्तरावर पाठवले',
    },
    trackerFollowUpLabel: 'पुढील पाठपुरावा तारीख',
    trackerNotesLabel: 'सारांश टिपण (खाजगी तपशील वगळा)',
    addUtilityBtn: 'वीज कंपनी नोंद जोडा',
    addAuthorityBtn: 'स्थानिक प्राधिकरण नोंद जोडा',
    removeBtn: 'काढा',
    emptyTrackerText: 'अद्याप कोणतीही नोंद नाही.',
    summaryNoticeRef: 'सूचना संदर्भ',
    summaryUtility: 'वीज कंपनी',
    summaryLocalAuthority: 'स्थानिक प्राधिकरण',
    summaryJurisdiction: 'अधिकारक्षेत्र',
    summarySourceUrl: 'अधिकृत स्रोत URL',
    summaryEffectiveDate: 'प्रभावी तारीख',
    summaryVerification: 'पडताळणी स्थिती',
    summaryPublicArea: 'सार्वजनिक कॉरिडॉर (लपवलेला)',
    summaryProposedDate: 'प्रस्तावित तारीख',
    summaryActualDate: 'सुधारित / पाहिलेली तारीख',
    summaryReason: 'नमूद कारण (लपवलेले)',
    summaryAuthStatus: 'परवानगी स्थिती',
    summarySafetyNote: 'सुरक्षा सूचना',
    summaryUtilityResponses: 'वीज कंपनी नोंदी',
    summaryAuthorityResponses: 'स्थानिक प्राधिकरण नोंदी',
    notSpecified: 'नमूद नाही',
  },
};
