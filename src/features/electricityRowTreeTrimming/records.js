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
    title:
      'Electricity Act, 2003 (Sections 67, 68, 164) & Telecommunications Act, 2023 (Section 60(3) savings for Telegraph Act Part III)',
    scope:
      'Statutory basis for overhead electric lines, Section 68 prior approval, Section 164 telegraphic-authority powers (with Part III of the Indian Telegraph Act, 1885 — Sections 10–19B — saved for s. 164 transmission lines under Section 60(3) of the Telecommunications Act, 2023), minimal damage obligation, and District Magistrate / District Judge dispute forums.',
    sourceUrl: 'https://www.indiacode.nic.in/handle/123456789/15362',
    secondarySourceUrl: 'https://www.indiacode.nic.in/handle/123456789/20101',
    effectiveDate: '2003-06-10',
    effectiveDateNote:
      'Electricity Act, 2003 commenced 2003-06-10 for most provisions incl. ss. 67, 68, 164; Telecommunications Act, 2023 s. 60(3) preserves Indian Telegraph Act, 1885 Part III for s. 164 lines.',
    lastCheckedDate: '2026-12-26',
    verificationStatus: 'verified_official_portal',
    permissionHint:
      'Confirm whether Section 68 prior approval and Section 164 authorisation apply to the specific line voltage and licensee.',
    consultationHint:
      'Check state Works of Licensees rules notified under Section 67 and local order conditions for notice or objection windows.',
  },
  {
    id: 'central-mop-row',
    jurisdiction: 'India (Central — >=66 kV ISTS & State-Adopted Advisory)',
    jurisdictionType: 'central',
    authority: 'Ministry of Power (MoP), Government of India',
    title:
      'Revised Guidelines for Payment of Compensation in regard to Right of Way (RoW) for Transmission Lines (F. No. 3/4/2016-Trans-Part(4))',
    scope:
      'Consolidated 2026 framework for >=66 kV tower-based Inter-State Transmission System lines: 200% of land value for tower base area and 30% (rural), 45% (municipalities/urban planning areas), or 60% (municipal corporations/metropolitan areas) for corridor diminution, alongside crop and tree damage assessments and Market Rate Committee valuation when circle rates are lower.',
    sourceUrl: 'https://powermin.gov.in/en/content/transmission',
    effectiveDate: '2026-10-06',
    effectiveDateNote:
      'Issued 2026-10-06 (superseding 2024-06-14, 2025-03-21, and 2025-12-15 circulars); State Governments may adopt or issue separate state RoW orders.',
    lastCheckedDate: '2026-12-26',
    verificationStatus: 'verify_local_update',
    permissionHint:
      'Check the latest MoP transmission circulars on the portal and verify whether your State Energy Department adopted them or notified a state-specific RoW schedule.',
    consultationHint:
      'Request the corridor execution plan, Market Rate Committee determination (if triggered), and written damage assessment sheet from the District Magistrate / Collector office.',
  },
  {
    id: 'central-cea-safety',
    jurisdiction: 'India (Central)',
    jurisdictionType: 'central',
    authority: 'Central Electricity Authority (CEA)',
    title: 'CEA (Measures relating to Safety and Electric Supply) Regulations, 2023',
    scope:
      'Technical electrical safety clearances, line maintenance requirements, and hazard prevention rules for overhead lines and electrical supply systems.',
    sourceUrl:
      'https://cea.nic.in/wp-content/uploads/notification/2023/06/CEA_Safety_Regulations_2023.pdf',
    effectiveDate: '2023-06-12',
    effectiveDateNote:
      'Notified 2023-06-08; effective on Gazette of India publication date 2023-06-12 under Regulation 1(2).',
    lastCheckedDate: '2026-12-26',
    verificationStatus: 'verified_official_portal',
    permissionHint:
      'Safety clearances may be cited for branch trimming; confirm whether the work is routine clearance trimming or full tree removal requiring Tree Authority sanction.',
    consultationHint:
      'Emergency fault or live-wire hazard responses prioritise immediate public safety and are documented post-action rather than via prior consultation.',
  },
  {
    id: 'delhi-dpta',
    jurisdiction: 'NCT of Delhi',
    jurisdictionType: 'state',
    authority: 'Department of Forests and Wildlife, GNCTD / Tree Authority',
    title: 'Delhi Preservation of Trees Act, 1994 (DPTA) & Tree Pruning SOP',
    scope:
      'Governs felling, heavy lopping, pruning permissions on the e-Forest portal, Tree Officer inspections, and public notices issued by the Tree Officer and Tree Authority.',
    sourceUrl: 'https://forest.delhi.gov.in/',
    effectiveDate: '1994-10-12',
    effectiveDateNote:
      'DPTA 1994 commenced 1994-10-12 (Section 1(3)); check the portal for current Tree Pruning SOP and e-Forest circulars.',
    lastCheckedDate: '2026-12-26',
    verificationStatus: 'verified_official_portal',
    permissionHint:
      'Check the DCF / Tree Officer order number, tree count, species, branch-girth scope, and trimming vs felling terms on the Delhi Forest Department / e-Forest portal.',
    consultationHint:
      'Search published felling notices and public objection records before concluding whether consultation occurred.',
  },
  {
    id: 'maharashtra-tree-act',
    jurisdiction: 'Maharashtra (Urban Local Bodies — Example Portal)',
    jurisdictionType: 'state',
    authority: 'Municipal Tree Authority (example: Pune Municipal Corporation)',
    title: 'Maharashtra (Urban Areas) Protection and Preservation of Trees Act, 1975',
    scope:
      'Requires urban local body Tree Authority / Tree Officer review for non-exempt tree cutting, heritage-tree scrutiny, and public notice practices in notified municipal limits.',
    sourceUrl: 'https://www.pmc.gov.in/',
    effectiveDate: '1975-09-16',
    effectiveDateNote:
      'Act published in Maharashtra Gazette on 1975-09-16 (Section 1(3) area-wise commencement by notification; amended 2021). PMC link is a single-ULB portal example — check your own municipality.',
    lastCheckedDate: '2026-12-26',
    verificationStatus: 'verify_local_update',
    permissionHint:
      'Verify your own municipal corporation or council Tree Authority portal; PMC is linked only as a municipal portal example.',
    consultationHint:
      'Look for Tree Authority meeting agendas, citizen objection windows, and compensatory plantation conditions.',
  },
  {
    id: 'karnataka-tree-act',
    jurisdiction: 'Karnataka (Urban & Rural — Example Portal)',
    jurisdictionType: 'state',
    authority: 'State Forest Department / BBMP Forest Cell (Bengaluru example)',
    title: 'Karnataka Preservation of Trees Act, 1976',
    scope:
      'Regulates felling permissions (Form 1), exempted species lists, and zonal Tree Officer orders within municipal and state jurisdictions.',
    sourceUrl: 'https://bbmp.gov.in/',
    effectiveDate: '1976-07-17',
    effectiveDateNote:
      'Section 1 deemed effective 1976-07-17 (Act published 1976-12-04; remaining provisions notified area-wise). BBMP link is Bengaluru-specific — verify local DCF/Forest Cell.',
    lastCheckedDate: '2026-12-26',
    verificationStatus: 'verify_local_update',
    permissionHint:
      'Confirm species exemptions and signed zonal Tree Officer permit numbers directly with the local Forest Cell or district DCF office.',
    consultationHint:
      'Check published inspection/public notice postings and objection records for non-emergency removals.',
  },
];

export const COMPLAINT_CHANNELS = [
  { id: 'utility_grievance' },
  { id: 'tree_authority' },
  { id: 'district_magistrate_row' },
  { id: 'public_records_rti' },
];

export const RECORD_LOCATOR_STEPS = [
  { id: 'locator_step_1' },
  { id: 'locator_step_2' },
  { id: 'locator_step_3' },
  { id: 'locator_step_4' },
];

export const NOTICE_CHANNEL_OPTIONS = [
  'site_board',
  'newspaper',
  'portal_circular',
  'door_handbill',
  'verbal_only',
  'none_posted',
];

export const CORRIDOR_LINE_OPTIONS = [
  'distribution_low_medium',
  'transmission_66kv_plus',
  'unknown',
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
  corridorLineType: 'unknown',
  noticeChannel: 'site_board',
  noticeIssueDate: '',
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
  missingInventoryFields: [],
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
      corridorLineType: 'distribution_low_medium',
      noticeChannel: 'site_board',
      noticeIssueDate: '2026-12-20',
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
      corridorLineType: 'distribution_low_medium',
      noticeChannel: 'none_posted',
      noticeIssueDate: '',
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
      corridorLineType: 'transmission_66kv_plus',
      noticeChannel: 'site_board',
      noticeIssueDate: '2026-12-22',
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
      corridorLineType: 'distribution_low_medium',
      noticeChannel: 'portal_circular',
      noticeIssueDate: '2026-12-14',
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
      corridorLineType: 'transmission_66kv_plus',
      noticeChannel: 'newspaper',
      noticeIssueDate: '2026-12-15',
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
      corridorLineType: 'distribution_low_medium',
      noticeChannel: 'site_board',
      noticeIssueDate: '2026-12-23',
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
      notes: 'Example row: requested copy of maintenance work order and revised shutdown schedule.',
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
      notes: 'Example row: requested published Tree Officer order and public consultation notice number.',
    },
  ],
};

// Linear-time patterns without nested quantifiers to redact coordinates, contact info, IDs, and private property details.
const LABELED_COORDS_PATTERN =
  /\b(?:lat(?:itude)?|lon(?:gitude)?|lng)\s*[:=]?\s*-?(?:90(?:\.0+)?|[1-8]?\d(?:\.\d{2,}))(?:\s*[°]?\s*[NS])?(?:[\s,;/]+(?:lon(?:gitude)?|lng)\s*[:=]?\s*-?(?:180(?:\.0+)?|(?:1[0-7]\d|[1-9]?\d)(?:\.\d{2,}))(?:\s*[°]?\s*[EW])?)?/gi;
const COORDINATE_PATTERN =
  /\b-?(?:90(?:\.0+)?|[1-8]?\d(?:\.\d{2,}))\s*[°]?\s*[NS]?\s*,\s*-?(?:180(?:\.0+)?|(?:1[0-7]\d|[1-9]?\d)(?:\.\d{2,}))\s*[°]?\s*[EW]?\b/gi;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const MOBILE_PHONE_PATTERN = /(?<![A-Za-z0-9])(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![A-Za-z0-9])/g;
const LANDLINE_PHONE_PATTERN = /(?<![A-Za-z0-9])0\d{2,4}[\s-]\d{6,8}(?![A-Za-z0-9])/g;
const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const LABELED_PIN_PATTERN = /\b(?:pin(?:\s*code)?|pincode)\s*[:#-]?\s*[1-9]\d{5}\b/gi;
const PRIVATE_PROPERTY_REF_PATTERN =
  /\b(?:house|flat|apt|apartment|plot|door|holding|survey|khasra|khata|gat|patta|bungalow|villa|cottage|residence|owner|d\.?\s*no|h\.?\s*no|sy\.?\s*no|s\.?\s*no|cts(?:\s*no)?|c\.?\s*s\.?\s*no|c\/o|s\/o|d\/o|w\/o)\s*(?:no\.?|number|#|:)?\s*[A-Za-z0-9][A-Za-z0-9/.-]{0,14}/gi;
const DEVANAGARI_PROPERTY_REF_PATTERN =
  /(?:^|[\s,;.(])(?:मकान|घर|फ्लॅट|फ्लैट|प्लॉट|सर्वे|खसरा|खाता|गट|बंगला|निवास)\s*(?:क्र\.?|क्रमांक|नं\.?|नंबर|संख्या|#|:)?\s*(?:\p{Script=Devanagari}|[A-Za-z0-9/-]){1,16}/gu;

const HAZARD_KEYWORDS_PATTERN =
  /\b(live\s*wire|spark(?:ing|s)?|arc(?:ing)?|short\s*circuit|fallen\s*(?:tree|pole|line|cable|wire)|electrocution|broken\s*conductor)\b/i;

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

  applyMask(LABELED_COORDS_PATTERN, '[REDACTED-COORDS]', 'coordinates');
  applyMask(COORDINATE_PATTERN, '[REDACTED-COORDS]', 'coordinates');
  applyMask(EMAIL_PATTERN, '[REDACTED-EMAIL]', 'email');
  applyMask(MOBILE_PHONE_PATTERN, '[REDACTED-PHONE]', 'phone');
  applyMask(LANDLINE_PHONE_PATTERN, '[REDACTED-PHONE]', 'phone');
  applyMask(AADHAAR_PATTERN, '[REDACTED-ID]', 'id_number');
  applyMask(PAN_PATTERN, '[REDACTED-ID]', 'id_number');
  applyMask(LABELED_PIN_PATTERN, '[REDACTED-PIN]', 'pin_code');
  applyMask(PRIVATE_PROPERTY_REF_PATTERN, '[REDACTED-PRIVATE-REF]', 'private_property_ref');
  applyMask(DEVANAGARI_PROPERTY_REF_PATTERN, ' [REDACTED-PRIVATE-REF]', 'private_property_ref');

  redactedText = redactedText.replace(/^\s+\[REDACTED-PRIVATE-REF\]/, '[REDACTED-PRIVATE-REF]');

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
  if (!trimmed) return { parsed: null, invalid: false };
  if (!/^\d+$/.test(trimmed)) return { parsed: null, invalid: true };
  return { parsed: Number(trimmed), invalid: false };
}

export function isValidOfficialHttpsUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function getRecommendedChecklistIds(result, draft = {}) {
  const recommended = new Set(['notice_copy']);
  const flagCodes = new Set((result?.flags || []).map((flag) => flag.code));

  if (
    flagCodes.has('MISSING_PERMIT_RECORD') ||
    flagCodes.has('PERMIT_UNVERIFIED') ||
    flagCodes.has('EXEMPTION_CLAIMED_UNVERIFIED')
  ) {
    recommended.add('permit_record');
  }
  if (flagCodes.has('CONSULTATION_RECORD_MISSING')) {
    recommended.add('consultation_record');
  }
  if (flagCodes.has('INCOMPLETE_TREE_INVENTORY')) {
    recommended.add('tree_inventory');
  }
  if (
    flagCodes.has('WORK_DATE_CHANGED') ||
    flagCodes.has('MISSING_PROPOSED_DATE') ||
    flagCodes.has('NOTICE_DATED_AFTER_WORK')
  ) {
    recommended.add('work_schedule');
    recommended.add('date_mismatch_log');
  }
  if (flagCodes.has('MULTIPLE_AGENCIES_INVOLVED')) {
    recommended.add('agency_reference_numbers');
  }
  if (flagCodes.has('PRIVATE_LOCATION_DETECTED') || !draft.privateDetailsConfirmedRemoved) {
    recommended.add('redacted_location');
  }
  if (result?.compensationNotes?.relevant) {
    recommended.add('compensation_sheet');
  }
  if (result?.emergencyMode) {
    recommended.add('public_corridor_photos');
  }
  return [...recommended];
}

export function evaluateNotice(rawDraft = {}) {
  const draft = { ...EMPTY_DRAFT, ...rawDraft };
  const flags = [];

  const emergencyMode =
    draft.workType === 'emergency_hazard' ||
    Boolean(draft.isEmergency) ||
    Boolean(draft.hasLiveHazard);

  const hazardKeywordMatch =
    !emergencyMode &&
    (HAZARD_KEYWORDS_PATTERN.test(String(draft.statedReason || '')) ||
      HAZARD_KEYWORDS_PATTERN.test(String(draft.affectedPublicArea || '')));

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
  } else if (hazardKeywordMatch) {
    flags.push({
      code: 'HAZARD_KEYWORD_ADVISORY',
      severity: 'warning',
      titleKey: 'flagHazardKeywordTitle',
      detailKey: 'flagHazardKeywordDetail',
      values: [],
    });
  }

  // Never conclude that tree trimming or removal is authorized or unauthorized without a verified permit record.
  const hasPermitRef = Boolean(String(draft.permitRef || '').trim());
  let authorizationStatus = 'cannot_determine_without_permit';
  if (draft.permitRecordStatus === 'attached' && hasPermitRef) {
    authorizationStatus =
      draft.workType === 'tree_removal'
        ? 'permit_referenced_verify_felling_scope'
        : 'permit_referenced_verify_original';
  } else if (draft.permitRecordStatus === 'exempt_claimed') {
    authorizationStatus = 'exemption_claimed_verify_record';
    flags.push({
      code: 'EXEMPTION_CLAIMED_UNVERIFIED',
      severity: 'warning',
      titleKey: 'flagExemptionTitle',
      detailKey: emergencyMode ? 'flagEmergencyPostActionPermitDetail' : 'flagExemptionDetail',
      values: [],
    });
  } else if (
    draft.permitRecordStatus === 'pending_verification' ||
    (draft.permitRecordStatus === 'attached' && !hasPermitRef)
  ) {
    authorizationStatus = 'permit_unverified';
    flags.push({
      code: 'PERMIT_UNVERIFIED',
      severity: 'warning',
      titleKey: 'flagPermitUnverifiedTitle',
      detailKey: emergencyMode
        ? 'flagEmergencyPostActionPermitDetail'
        : 'flagPermitUnverifiedDetail',
      values: hasPermitRef ? [draft.permitRef.trim()] : [],
    });
  } else {
    flags.push({
      code: 'MISSING_PERMIT_RECORD',
      severity: 'warning',
      titleKey: 'flagMissingPermitTitle',
      detailKey: emergencyMode
        ? 'flagEmergencyPostActionPermitDetail'
        : 'flagMissingPermitDetail',
      values: [],
    });
  }

  if (
    !emergencyMode &&
    (draft.noticeChannel === 'verbal_only' || draft.noticeChannel === 'none_posted')
  ) {
    flags.push({
      code: 'NO_WRITTEN_NOTICE_POSTED',
      severity: 'warning',
      titleKey: 'flagNoWrittenNoticeTitle',
      detailKey: 'flagNoWrittenNoticeDetail',
      values: [draft.noticeChannel],
    });
  }

  // Date parsing & comparison (proposed vs actual/revised and notice issue date)
  const issueMs = parseIsoDateUtc(draft.noticeIssueDate);
  const proposedMs = parseIsoDateUtc(draft.proposedWorkDate);
  const actualMs = parseIsoDateUtc(draft.actualWorkDate);
  const invalidDateFields = [];
  if (draft.noticeIssueDate && issueMs === null) invalidDateFields.push('noticeIssueDate');
  if (draft.proposedWorkDate && proposedMs === null) invalidDateFields.push('proposedWorkDate');
  if (draft.actualWorkDate && actualMs === null) invalidDateFields.push('actualWorkDate');

  if (invalidDateFields.length > 0) {
    flags.push({
      code: 'INVALID_DATE_FORMAT',
      severity: 'warning',
      titleKey: 'flagInvalidDateTitle',
      detailKey: 'flagInvalidDateDetail',
      values: invalidDateFields,
    });
  }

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
      detailKey:
        dayDifference < 0 ? 'flagChangedDateEarlierDetail' : 'flagChangedDateDetail',
      values: [draft.proposedWorkDate, draft.actualWorkDate],
    });
  }

  if (
    !emergencyMode &&
    issueMs !== null &&
    ((proposedMs !== null && issueMs > proposedMs) ||
      (actualMs !== null && issueMs > actualMs))
  ) {
    flags.push({
      code: 'NOTICE_DATED_AFTER_WORK',
      severity: 'warning',
      titleKey: 'flagNoticeAfterWorkTitle',
      detailKey: 'flagNoticeAfterWorkDetail',
      values: [draft.noticeIssueDate],
    });
  }

  // Tree inventory completeness check
  const noticeCountParsed = parseCount(draft.noticeTreeCount);
  const observedCountParsed = parseCount(draft.observedTreeCount);
  const noticeCount = noticeCountParsed.parsed;
  const observedCount = observedCountParsed.parsed;
  const countMismatch =
    noticeCount !== null && observedCount !== null && noticeCount !== observedCount;
  const missingFields = Array.isArray(draft.missingInventoryFields)
    ? draft.missingInventoryFields.filter(Boolean)
    : [];
  const inventoryIncomplete =
    !draft.inventoryDetailsComplete ||
    missingFields.length > 0 ||
    countMismatch ||
    noticeCount === null ||
    noticeCountParsed.invalid ||
    observedCountParsed.invalid;

  if (inventoryIncomplete) {
    const details = [];
    if (noticeCountParsed.invalid || observedCountParsed.invalid) {
      details.push('invalid_count');
    } else if (countMismatch) {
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

  // Privacy redaction across all free-text fields
  const noticeRefRedaction = redactPrivateLocationDetails(draft.noticeRef);
  const utilityRedaction = redactPrivateLocationDetails(draft.utilityName);
  const localAuthRedaction = redactPrivateLocationDetails(draft.localAuthority);
  const permitRefRedaction = redactPrivateLocationDetails(draft.permitRef);
  const areaRedaction = redactPrivateLocationDetails(draft.affectedPublicArea);
  const reasonRedaction = redactPrivateLocationDetails(draft.statedReason);
  const otherAgencyRedaction = redactPrivateLocationDetails(draft.otherAgencies);
  const totalRedactedCount =
    noticeRefRedaction.redactedCount +
    utilityRedaction.redactedCount +
    localAuthRedaction.redactedCount +
    permitRefRedaction.redactedCount +
    areaRedaction.redactedCount +
    reasonRedaction.redactedCount +
    otherAgencyRedaction.redactedCount;
  const detectedTypes = [
    ...new Set([
      ...noticeRefRedaction.detectedTypes,
      ...utilityRedaction.detectedTypes,
      ...localAuthRedaction.detectedTypes,
      ...permitRefRedaction.detectedTypes,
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

  const isTransmissionCorridor =
    draft.corridorLineType === 'transmission_66kv_plus' ||
    draft.jurisdictionId === 'central-mop-row';
  const compensationRelevant = Boolean(draft.compensationRelevant);
  const compensationFocusKeys = compensationRelevant
    ? isTransmissionCorridor
      ? ['compFocusDamageSheet', 'compFocusBasis', 'compFocusMop2026Rates', 'compFocusForum']
      : ['compFocusDamageSheet', 'compFocusBasis', 'compFocusForum']
    : isTransmissionCorridor
      ? ['compFocusMop2026Rates', 'compFocusBasis', 'compFocusForum']
      : ['compFocusPublicCorridorNote'];

  return {
    emergencyMode,
    hazardKeywordMatch,
    safetyDirectiveKey,
    authorizationStatus,
    authorizationConclusionForbidden: true,
    flags,
    dateComparison: {
      noticeIssueDate: draft.noticeIssueDate,
      proposedWorkDate: draft.proposedWorkDate,
      actualWorkDate: draft.actualWorkDate,
      changed: dateChanged,
      dayDifference,
      earlierThanProposed: dayDifference !== null && dayDifference < 0,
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
      relevant: compensationRelevant,
      transmissionCorridor: isTransmissionCorridor,
      suggestedFocusKeys: compensationFocusKeys,
    },
    jurisdictionSource,
    redaction: {
      noticeRef: noticeRefRedaction.redactedText,
      utilityName: utilityRedaction.redactedText,
      localAuthority: localAuthRedaction.redactedText,
      permitRef: permitRefRedaction.redactedText,
      affectedPublicArea: areaRedaction.redactedText,
      statedReason: reasonRedaction.redactedText,
      otherAgencies: otherAgencyRedaction.redactedText,
      redactedCount: totalRedactedCount,
      detectedTypes,
    },
  };
}

function formatTrackerEntriesForSummary(entries = [], t) {
  if (!entries.length) return [`- ${t.emptyTrackerText}`];
  return entries.map((entry, idx) => {
    const safeRef = redactPrivateLocationDetails(entry.reference).redactedText || t.notSpecified;
    const safeNotes = redactPrivateLocationDetails(entry.notes).redactedText || t.notSpecified;
    const channelLabel = t.trackerChannels[entry.channel] || entry.channel;
    const statusLabel = t.trackerStatuses[entry.status] || entry.status;
    return `- #${idx + 1} [${statusLabel}] · ${t.trackerRefLabel}: ${safeRef} · ${t.trackerDateLabel}: ${entry.dateSent || t.notSpecified} · ${t.trackerChannelLabel}: ${channelLabel} · ${t.trackerFollowUpLabel}: ${entry.followUpDate || t.notSpecified} · ${t.trackerNotesLabel}: ${safeNotes}`;
  });
}

export function buildRedactedSummaryText(draft, result, tracker, t, checkedIds = []) {
  const safeNoticeRef = result.redaction.noticeRef || t.notSpecified;
  const safeUtility = result.redaction.utilityName || t.notSpecified;
  const safeLocalAuth = result.redaction.localAuthority || t.notSpecified;
  const safeArea = result.redaction.affectedPublicArea || t.notSpecified;
  const safeReason = result.redaction.statedReason || t.notSpecified;
  const sourceMeta = t.sources?.[result.jurisdictionSource.id] || result.jurisdictionSource;
  const utilityRows = tracker?.utility || [];
  const authorityRows = tracker?.localAuthority || [];

  const lines = [
    `${t.title}`,
    `${t.summaryNoticeRef}: ${safeNoticeRef}`,
    `${t.summaryUtility}: ${safeUtility}`,
    `${t.summaryLocalAuthority}: ${safeLocalAuth}`,
    `${t.summaryJurisdiction}: ${sourceMeta.jurisdiction}`,
    `${t.summarySourceUrl}: ${result.jurisdictionSource.sourceUrl}`,
    `${t.summaryEffectiveDate}: ${result.jurisdictionSource.effectiveDate}`,
    `${t.summaryVerification}: ${t.verificationLabels[result.jurisdictionSource.verificationStatus]}`,
    `${t.summaryPublicArea}: ${safeArea}`,
    `${t.summaryIssueDate}: ${draft.noticeIssueDate || t.notSpecified}`,
    `${t.summaryProposedDate}: ${draft.proposedWorkDate || t.notSpecified}`,
    `${t.summaryActualDate}: ${draft.actualWorkDate || t.notSpecified}`,
    `${t.summaryReason}: ${safeReason}`,
    `${t.summaryAuthStatus}: ${t.authStatusLabels[result.authorizationStatus]}`,
    `${t.summarySafetyNote}: ${t.safetyDirectives[result.safetyDirectiveKey]}`,
    `${t.summaryFlagsCount}: ${result.flags.length}`,
    ...result.flags.map((flag) => `  - ${t[flag.titleKey]}`),
    `${t.summaryUtilityResponses}: ${utilityRows.length}`,
    ...formatTrackerEntriesForSummary(utilityRows, t),
    `${t.summaryAuthorityResponses}: ${authorityRows.length}`,
    ...formatTrackerEntriesForSummary(authorityRows, t),
  ];

  if (Array.isArray(checkedIds) && checkedIds.length > 0) {
    lines.push(`${t.summaryChecklistChecked}: ${checkedIds.length} / ${CHECKLIST_ITEMS.length}`);
    for (const id of checkedIds) {
      if (t.checklistItems[id]) {
        lines.push(`  [x] ${t.checklistItems[id]}`);
      }
    }
  }

  return lines.join('\n');
}

export const TRANSLATIONS = {
  en: {
    backToLearn: '← Learn',
    title: 'Public Electricity Right-of-Way Tree Trimming Notice & Compensation Query Guide',
    subtitle:
      'Helps residents understand official electricity corridor notices and complaint channels, locate Tree Authority permissions and public consultation records, prepare document requests, and track utility and local authority responses separately. Runs only in page memory — nothing is uploaded or saved to browser storage.',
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
      'Privacy protection: Describe public corridors only (e.g., road name, park side, ward). Avoid house/flat/plot/survey numbers, PIN codes, GPS coordinates, owner names, phone numbers, or emails. Common private markers are automatically masked in live warnings and redacted summaries.',
    noticeRefLabel: 'Utility notice reference number',
    utilityNameLabel: 'Utility / Discom / Transmission licensee name',
    localAuthorityLabel: 'Competent local authority / Tree Officer office',
    jurisdictionLabel: 'Jurisdiction reference',
    corridorLineTypeLabel: 'Corridor / line type',
    corridorLineTypes: {
      unknown: 'Not known / not stated on notice',
      distribution_low_medium: 'Local distribution corridor (e.g., 11 kV / 33 kV street lines)',
      transmission_66kv_plus: 'High-voltage transmission corridor (66 kV and above)',
    },
    noticeChannelLabel: 'How the notice was published / shared',
    noticeChannels: {
      site_board: 'On-site public notice / tree tag board',
      newspaper: 'Newspaper / gazette public notice',
      portal_circular: 'Utility / municipal portal circular',
      door_handbill: 'Printed handbill / local circular',
      verbal_only: 'Verbal information only (no written notice seen)',
      none_posted: 'No advance notice seen at corridor',
    },
    noticeIssueDateLabel: 'Notice issue / publication date (if shown)',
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
      attached: 'Permit order number / copy cited (needs original check)',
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
      permit_referenced_verify_felling_scope:
        'Permit reference supplied for full removal — verify the signed Tree Officer order explicitly sanctions felling (not merely pruning), tree count, and species.',
      permit_unverified:
        'Permit unverified — do not conclude authorized or unauthorized until the competent Tree Authority confirms the issued order.',
      exemption_claimed_verify_record:
        'Exemption claimed — verify the exact statutory species/area exemption schedule directly with the competent authority.',
    },
    activeSourceMetaHeading: 'Selected jurisdiction provenance',
    flagsHeading: 'Checks & items needing clarification',
    noFlagsText: 'No discrepancy flags raised from entered fields. Still confirm originals.',
    flagEmergencyTitle: 'Emergency / hazardous work — do not obstruct',
    flagEmergencyDetail:
      'Prioritise personal and public safety. Stay clear of electrical work zones. Ask for post-action incident and tree-clearance records in writing once the area is safe.',
    flagHazardKeywordTitle: 'Potential live electrical or falling-tree hazard described',
    flagHazardKeywordDetail:
      'The description mentions live wires, sparking, or fallen limbs. Treat the corridor as a potential electrical hazard, keep a safe distance, never obstruct crews, and verify whether emergency response protocols apply.',
    flagEmergencyPostActionPermitDetail:
      'Emergency or life-safety work may proceed under safety rules without prior public consultation. Never obstruct crews; once the area is safe, request post-action emergency logs and any applicable Tree Authority report.',
    flagMissingPermitTitle: 'Missing permit record',
    flagMissingPermitDetail:
      'No Tree Authority permit record is attached. This tool does not conclude the work is authorized or unauthorized. Request the signed record or written statutory basis from both the utility and local authority.',
    flagPermitUnverifiedTitle: 'Permit record needs verification',
    flagPermitUnverifiedDetail:
      'A permit was mentioned or marked pending. Obtain and match the signed order number, date, location, tree count, and trimming/felling limits.',
    flagExemptionTitle: 'Claimed exemption requires official check',
    flagExemptionDetail:
      'Verify whether the species, tree size, or corridor condition genuinely falls under a notified statutory exemption in your state or municipality.',
    flagNoWrittenNoticeTitle: 'No written notice captured',
    flagNoWrittenNoticeDetail:
      'Verbal or unposted notices are difficult to verify. Note the date, time, public landmark, and utility office safely, and request a written notice copy in writing.',
    flagInvalidDateTitle: 'Unrecognized date format entered',
    flagInvalidDateDetail:
      'One or more dates could not be read as valid calendar dates (YYYY-MM-DD). Re-check notice and work dates before citing them.',
    flagMissingProposedDateTitle: 'Proposed work date not captured',
    flagMissingProposedDateDetail:
      'Record the proposed date printed on the notice or note that no written advance date was provided.',
    flagChangedDateTitle: 'Work date changed from published notice',
    flagChangedDateDetail:
      'Proposed and revised/observed dates differ. Ask for the amended notice or outage schedule reference explaining the change.',
    flagChangedDateEarlierDetail:
      'Observed or revised work date is earlier than the proposed notice date. Ask the utility and local authority for any amended schedule or pre-poned work order.',
    flagNoticeAfterWorkTitle: 'Notice issue date is later than proposed or observed work date',
    flagNoticeAfterWorkDetail:
      'Check whether an earlier notice existed or whether a post-dated circular was issued; request the dated distribution/posting record.',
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
    liveRedactionWarning: 'Private marker(s) detected — automatically masked in summary preview',
    redactedPreviewHeading: 'Redacted public-corridor summary preview',
    redactedCountText: 'Redacted marker(s) masked',
    redactedNoneText: 'No common private markers detected in free-text fields.',
    copySummaryBtn: 'Copy redacted summary',
    copiedNotice: 'Redacted summary copied.',
    copyFailedNotice: 'Copy unavailable in this browser. Select the text manually.',
    sourcesHeading: '3. Locate Tree Authority Permissions, Consultation Records & Official Sources',
    sourcesIntro:
      'Permissions and public consultation records depend on your state or municipal Tree Preservation Act and line voltage. Check jurisdiction, source URL, effective date, and verification status below.',
    locatorHeading: 'How to locate Tree Authority permissions & public consultation records',
    locatorSteps: {
      locator_step_1:
        'Check the notice or site board for a Tree Officer / DCF / Municipal Tree Authority order number, issue date, tree count, species, and whether only branch pruning or full felling is specified.',
      locator_step_2:
        'Search your state Forest Department / e-Forest portal or municipal Tree Authority web page by ward, road stretch, application ID, or meeting date to match the signed order.',
      locator_step_3:
        'Look for public consultation or objection records where applicable: non-emergency felling proposals often require published public notices, Tree Authority meeting agendas/minutes, or 7–15 day objection windows depending on state rules (emergency hazard make-safe work is documented post-action).',
      locator_step_4:
        'If no online record is posted, do not assume authorization or illegality — submit a written request (or RTI application for record inspection) to the Tree Officer / PIO and track the utility and authority separately.',
    },
    channelsHeading: 'Official Complaint & Grievance Channels by Issue Type',
    channelsIntro:
      'Different agencies handle line safety, tree felling permissions, and RoW compensation. Use the appropriate channel below — never confront or obstruct utility crews on site.',
    complaintChannels: {
      utility_grievance: {
        title: 'Utility / Discom / Transmission Licensee Grievance Cell & CGRF',
        handles:
          'Missing advance notice, changed outage/work dates, feeder maintenance scope, crew conduct, and line-damage / crop-tree assessment sheets.',
        howToUse:
          'Log the notice reference, feeder/corridor landmark, and written request via the licensee portal, nodal officer email, or Consumer Grievance Redressal Forum (CGRF).',
      },
      tree_authority: {
        title: 'Competent Local / Tree Authority & State Forest Cell',
        handles:
          'Verification of Tree Officer orders, pruning vs felling scope mismatches, missing tree tags/inventories, public consultation records, and compensatory plantation terms.',
        howToUse:
          'Contact the Municipal Tree Officer, Zonal Garden/Forest Cell, or Divisional Forest Officer (DCF) with redacted public corridor landmarks and photos taken safely from public roads.',
      },
      district_magistrate_row: {
        title: 'District Magistrate / Collector & Statutory Compensation Forum',
        handles:
          'Transmission RoW access disputes under Section 164 Electricity Act / Section 60(3) Telecommunications Act 2023 (saving Telegraph Act Part III), Market Rate Committee valuation, and crop/tree compensation sufficiency.',
        howToUse:
          'Request the written damage assessment sheet from the District Collector / Magistrate office; statutory compensation sufficiency disputes under s. 16(3) Telegraph Act go to the designated District Judge forum (confirm locally).',
      },
      public_records_rti: {
        title: 'Written Inspection / RTI / State Public Grievance Portals',
        handles:
          'Unanswered document requests, missing Tree Authority agendas, or multi-agency coordination deadlocks.',
        howToUse:
          'Request certified copies of the notice, permission order, tree inventory, and consultation log from the Public Information Officer (PIO) under RTI or file via the state/central grievance portal (e.g., CPGRAMS).',
      },
    },
    sourceJurisdictionLabel: 'Jurisdiction',
    sourceAuthorityLabel: 'Authority',
    sourceEffectiveDateLabel: 'Effective date',
    sourceDateNoteLabel: 'Date context',
    sourceLastCheckedLabel: 'Link checked',
    sourceVerificationLabel: 'Verification status',
    verificationLabels: {
      verified_official_portal: 'Verified official portal',
      verify_local_update: 'Verify latest local notification',
    },
    sourcePermissionLabel: 'How to locate permission records',
    sourceConsultationLabel: 'Public consultation records',
    secondarySourceLinkLabel: 'Telecommunications Act, 2023 (India Code)',
    sources: {
      'central-electricity-act': {
        jurisdiction: 'India (Central)',
        authority: 'Parliament of India / India Code',
        title:
          'Electricity Act, 2003 (Sections 67, 68, 164) & Telecommunications Act, 2023 (Section 60(3) savings for Telegraph Act Part III)',
        scope:
          'Statutory basis for overhead electric lines, Section 68 prior approval, Section 164 telegraphic-authority powers (with Part III of the Indian Telegraph Act, 1885 — Sections 10–19B — saved for s. 164 transmission lines under Section 60(3) of the Telecommunications Act, 2023), minimal damage obligation, and District Magistrate / District Judge dispute forums.',
        effectiveDateNote:
          'Electricity Act, 2003 commenced 2003-06-10 for most provisions incl. ss. 67, 68, 164; Telecommunications Act, 2023 s. 60(3) preserves Indian Telegraph Act, 1885 Part III for s. 164 lines.',
        permissionHint:
          'Confirm whether Section 68 prior approval and Section 164 authorisation apply to the specific line voltage and licensee.',
        consultationHint:
          'Check state Works of Licensees rules notified under Section 67 and local order conditions for notice or objection windows.',
      },
      'central-mop-row': {
        jurisdiction: 'India (Central — >=66 kV ISTS & State-Adopted Advisory)',
        authority: 'Ministry of Power (MoP), Government of India',
        title:
          'Revised Guidelines for Payment of Compensation in regard to Right of Way (RoW) for Transmission Lines (F. No. 3/4/2016-Trans-Part(4))',
        scope:
          'Consolidated 2026 framework for >=66 kV tower-based Inter-State Transmission System lines: 200% of land value for tower base area and 30% (rural), 45% (municipalities/urban planning areas), or 60% (municipal corporations/metropolitan areas) for corridor diminution, alongside crop and tree damage assessments and Market Rate Committee valuation when circle rates are lower.',
        effectiveDateNote:
          'Issued 2026-10-06 (superseding 2024-06-14, 2025-03-21, and 2025-12-15 circulars); State Governments may adopt or issue separate state RoW orders.',
        permissionHint:
          'Check the latest MoP transmission circulars on the portal and verify whether your State Energy Department adopted them or notified a state-specific RoW schedule.',
        consultationHint:
          'Request the corridor execution plan, Market Rate Committee determination (if triggered), and written damage assessment sheet from the District Magistrate / Collector office.',
      },
      'central-cea-safety': {
        jurisdiction: 'India (Central)',
        authority: 'Central Electricity Authority (CEA)',
        title: 'CEA (Measures relating to Safety and Electric Supply) Regulations, 2023',
        scope:
          'Technical electrical safety clearances, line maintenance requirements, and hazard prevention rules for overhead lines and electrical supply systems.',
        effectiveDateNote:
          'Notified 2023-06-08; effective on Gazette of India publication date 2023-06-12 under Regulation 1(2).',
        permissionHint:
          'Safety clearances may be cited for branch trimming; confirm whether the work is routine clearance trimming or full tree removal requiring Tree Authority sanction.',
        consultationHint:
          'Emergency fault or live-wire hazard responses prioritise immediate public safety and are documented post-action rather than via prior consultation.',
      },
      'delhi-dpta': {
        jurisdiction: 'NCT of Delhi',
        authority: 'Department of Forests and Wildlife, GNCTD / Tree Authority',
        title: 'Delhi Preservation of Trees Act, 1994 (DPTA) & Tree Pruning SOP',
        scope:
          'Governs felling, heavy lopping, pruning permissions on the e-Forest portal, Tree Officer inspections, and public notices issued by the Tree Officer and Tree Authority.',
        effectiveDateNote:
          'DPTA 1994 commenced 1994-10-12 (Section 1(3)); check the portal for current Tree Pruning SOP and e-Forest circulars.',
        permissionHint:
          'Check the DCF / Tree Officer order number, tree count, species, branch-girth scope, and trimming vs felling terms on the Delhi Forest Department / e-Forest portal.',
        consultationHint:
          'Search published felling notices and public objection records before concluding whether consultation occurred.',
      },
      'maharashtra-tree-act': {
        jurisdiction: 'Maharashtra (Urban Local Bodies — Example Portal)',
        authority: 'Municipal Tree Authority (example: Pune Municipal Corporation)',
        title: 'Maharashtra (Urban Areas) Protection and Preservation of Trees Act, 1975',
        scope:
          'Requires urban local body Tree Authority / Tree Officer review for non-exempt tree cutting, heritage-tree scrutiny, and public notice practices in notified municipal limits.',
        effectiveDateNote:
          'Act published in Maharashtra Gazette on 1975-09-16 (Section 1(3) area-wise commencement by notification; amended 2021). PMC link is a single-ULB portal example — check your own municipality.',
        permissionHint:
          'Verify your own municipal corporation or council Tree Authority portal; PMC is linked only as a municipal portal example.',
        consultationHint:
          'Look for Tree Authority meeting agendas, citizen objection windows, and compensatory plantation conditions.',
      },
      'karnataka-tree-act': {
        jurisdiction: 'Karnataka (Urban & Rural — Example Portal)',
        authority: 'State Forest Department / BBMP Forest Cell (Bengaluru example)',
        title: 'Karnataka Preservation of Trees Act, 1976',
        scope:
          'Regulates felling permissions (Form 1), exempted species lists, and zonal Tree Officer orders within municipal and state jurisdictions.',
        effectiveDateNote:
          'Section 1 deemed effective 1976-07-17 (Act published 1976-12-04; remaining provisions notified area-wise). BBMP link is Bengaluru-specific — verify local DCF/Forest Cell.',
        permissionHint:
          'Confirm species exemptions and signed zonal Tree Officer permit numbers directly with the local Forest Cell or district DCF office.',
        consultationHint:
          'Check published inspection/public notice postings and objection records for non-emergency removals.',
      },
    },
    compensationHeading: '4. Right-of-Way (RoW) Compensation Query Guide',
    compensationIntro:
      'Compensation rules differ sharply between routine public-road safety trimming and overhead transmission corridor works (66 kV+) affecting land use, standing crops, or privately owned trees.',
    compFocusDamageSheet:
      'Ask the utility or District Magistrate office for the written damage assessment sheet listing tree count, species/category, and crop or corridor impact.',
    compFocusBasis:
      'Check the latest Ministry of Power RoW Guidelines (updated October 6, 2026) and your state energy department adoption order (market rate / circle rate valuation rules and effective dates).',
    compFocusMop2026Rates:
      'For >=66 kV tower-based ISTS lines under the October 2026 MoP Guidelines, benchmark land diminution rates are 200% of land value for the tower base and 30% (rural), 45% (municipalities/urban planning areas), or 60% (municipal corporations/metropolitan areas) for the RoW corridor — in addition to crop and tree damage assessments. Appeals against Market Rate Committee valuations have a 30-day window and are conditioned on consenting to safe physical work.',
    compFocusForum:
      'Under Section 16(3) of the Indian Telegraph Act, 1885 (conferred under Section 164 of the Electricity Act, 2003 and saved by Section 60(3) of the Telecommunications Act, 2023), compensation sufficiency disputes are generally resolved by the designated District Judge / Collector forum. Confirm jurisdiction with qualified legal advice.',
    compFocusPublicCorridorNote:
      'For routine public-road branch trimming on municipal land, compensation usually does not apply unless private crops, structures, or trees are damaged. Confirm status directly with the utility and District office.',
    checklistHeading: '5. Checklist: Request Documents or Report Inconsistencies',
    checklistIntro:
      'Use this checklist when requesting missing records or reporting work that appears inconsistent with a published notice. Keep originals privately and submit only redacted public-corridor descriptions.',
    checklistRequestTitle: 'Documents to request',
    checklistReportTitle: 'Details to prepare if reporting an inconsistency',
    checklistRecommendedTag: 'Recommended for this case',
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
    trackerSampleNote:
      'Initial rows contain fictional example entries for demonstration; edit, remove, or add your own rows (stored in page memory only).',
    utilityTrackerTitle: 'Utility / Discom / Transmission Licensee Responses',
    authorityTrackerTitle: 'Competent Local / Tree Authority Responses',
    trackerScrollAriaSuffix: 'response tracking table',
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
    trackerActionLabel: 'Action',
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
    summaryIssueDate: 'Notice issue date',
    summaryProposedDate: 'Proposed work date',
    summaryActualDate: 'Revised / observed date',
    summaryReason: 'Stated reason (redacted)',
    summaryAuthStatus: 'Authorization assessment',
    summarySafetyNote: 'Safety directive',
    summaryFlagsCount: 'Clarification items flagged',
    summaryChecklistChecked: 'Checklist items checked',
    summaryUtilityResponses: 'Utility response entries tracked',
    summaryAuthorityResponses: 'Local authority response entries tracked',
    notSpecified: 'Not specified',
  },
  hi: {
    backToLearn: '← सीखें',
    title: 'सार्वजनिक विद्युत राइट-ऑफ-वे वृक्ष छंटाई सूचना एवं मुआवजा प्रश्न मार्गदर्शिका',
    subtitle:
      'यह मार्गदर्शिका निवासियों को आधिकारिक बिजली कॉरिडोर सूचनाओं व शिकायत माध्यमों को समझने, वृक्ष प्राधिकरण की अनुमति व सार्वजनिक परामर्श रिकॉर्ड खोजने, दस्तावेज़ मांगने और यूटिलिटी व स्थानीय प्राधिकरण की प्रतिक्रियाएँ अलग-अलग ट्रैक करने में मदद करती है। यह केवल पेज मेमोरी में चलती है — कुछ भी अपलोड या सहेजा नहीं जाता।',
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
      'गोपनीयता सुरक्षा: केवल सार्वजनिक कॉरिडोर (जैसे सड़क, पार्क के पास, वार्ड) का वर्णन करें। मकान/फ्लैट/प्लॉट/सर्वे नंबर, पिन कोड, GPS निर्देशांक, नाम, फोन या ईमेल न लिखें। संक्षिप्त विवरण व लाइव चेतावनी में सामान्य निजी जानकारी स्वतः छिपाई जाती है।',
    noticeRefLabel: 'यूटिलिटी सूचना संदर्भ संख्या',
    utilityNameLabel: 'यूटिलिटी / डिस्कॉम / ट्रांसमिशन कंपनी का नाम',
    localAuthorityLabel: 'सक्षम स्थानीय प्राधिकरण / ट्री ऑफिसर कार्यालय',
    jurisdictionLabel: 'क्षेत्राधिकार संदर्भ',
    corridorLineTypeLabel: 'कॉरिडोर / विद्युत लाइन का प्रकार',
    corridorLineTypes: {
      unknown: 'अज्ञात / सूचना में उल्लेखित नहीं',
      distribution_low_medium: 'स्थानीय वितरण कॉरिडोर (जैसे 11 kV / 33 kV स्ट्रीट लाइन)',
      transmission_66kv_plus: 'उच्च-वोल्टेज पारेषण कॉरिडोर (66 kV व अधिक)',
    },
    noticeChannelLabel: 'सूचना कैसे प्रकाशित / साझा की गई',
    noticeChannels: {
      site_board: 'कार्यस्थल पर सार्वजनिक बोर्ड / वृक्ष टैग',
      newspaper: 'समाचार पत्र / राजपत्र सार्वजनिक सूचना',
      portal_circular: 'यूटिलिटी / नगर निकाय पोर्टल परिपत्र',
      door_handbill: 'मुद्रित पर्चा / स्थानीय परिपत्र',
      verbal_only: 'केवल मौखिक सूचना (लिखित सूचना नहीं दिखी)',
      none_posted: 'कॉरिडोर पर कोई पूर्व सूचना नहीं दिखी',
    },
    noticeIssueDateLabel: 'सूचना जारी / प्रकाशन तिथि (यदि दिखती हो)',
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
      attached: 'अनुमति आदेश संख्या / प्रति उद्धृत (मूल प्रति जाँच आवश्यक)',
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
      permit_referenced_verify_felling_scope:
        'पूर्ण वृक्ष हटाने हेतु अनुमति संदर्भ दिया गया है — सत्यापित करें कि हस्ताक्षरित आदेश स्पष्ट रूप से कटाई की अनुमति देता है (केवल छंटाई की नहीं), और संख्या व प्रजाति मेल खाती हैं।',
      permit_unverified:
        'अनुमति असत्यापित है — सक्षम वृक्ष प्राधिकरण की पुष्टि तक अधिकृत या अनधिकृत निष्कर्ष न निकालें।',
      exemption_claimed_verify_record:
        'छूट का दावा किया गया है — राज्य/नगर निगम की अधिसूचित छूट सूची की सीधे आधिकारिक पुष्टि करें।',
    },
    activeSourceMetaHeading: 'चयनित क्षेत्राधिकार स्रोत विवरण',
    flagsHeading: 'जाँच व स्पष्टीकरण योग्य बिंदु',
    noFlagsText: 'दर्ज जानकारी से कोई विशेष संकेत नहीं मिला। फिर भी मूल रिकॉर्ड सत्यापित करें।',
    flagEmergencyTitle: 'आपातकालीन / खतरनाक कार्य — बाधा न डालें',
    flagEmergencyDetail:
      'व्यक्तिगत व सार्वजनिक सुरक्षा को प्राथमिकता दें। विद्युत कार्य क्षेत्र से दूर रहें। क्षेत्र सुरक्षित होने के बाद ही लिखित रिपोर्ट माँगें।',
    flagHazardKeywordTitle: 'संभावित जीवित तार या गिरते पेड़ का खतरा वर्णित',
    flagHazardKeywordDetail:
      'विवरण में जीवित तार, चिंगारी या गिरी शाखा का उल्लेख है। इसे संभावित विद्युत खतरा मानें, सुरक्षित दूरी रखें, टीम को न रोकें और आपात प्रक्रिया की पुष्टि करें।',
    flagEmergencyPostActionPermitDetail:
      'आपातकालीन या जीवन-सुरक्षा कार्य सुरक्षा नियमों के तहत पूर्व सार्वजनिक परामर्श के बिना किया जा सकता है। टीम को कभी न रोकें; क्षेत्र सुरक्षित होने के बाद कार्योत्तर लॉग व ट्री अथॉरिटी रिपोर्ट लिखित में माँगें।',
    flagMissingPermitTitle: 'अनुमति रिकॉर्ड अनुपस्थित',
    flagMissingPermitDetail:
      'कोई वृक्ष प्राधिकरण अनुमति रिकॉर्ड संलग्न नहीं है। यह टूल अधिकृत/अनधिकृत निष्कर्ष नहीं निकालता। यूटिलिटी व स्थानीय प्राधिकरण दोनों से लिखित आधार माँगें।',
    flagPermitUnverifiedTitle: 'अनुमति रिकॉर्ड का सत्यापन आवश्यक',
    flagPermitUnverifiedDetail:
      'अनुमति का उल्लेख है पर सत्यापन लंबित है। मूल हस्ताक्षरित आदेश संख्या, तिथि, स्थान और छंटाई/कटाई सीमा की पुष्टि करें।',
    flagExemptionTitle: 'छूट दावे की आधिकारिक जाँच आवश्यक',
    flagExemptionDetail:
      'पुष्टि करें कि प्रजाति, आकार या कॉरिडोर स्थिति वास्तव में आपके क्षेत्र में लागू वैधानिक छूट में आती है।',
    flagNoWrittenNoticeTitle: 'लिखित सूचना दर्ज नहीं',
    flagNoWrittenNoticeDetail:
      'मौखिक या बिना सूचना-पट्ट कार्य की पुष्टि कठिन होती है। सुरक्षित स्थान से तिथि, समय व स्थल नोट करें और लिखित सूचना की प्रति माँगें।',
    flagInvalidDateTitle: 'अमान्य तिथि प्रारूप दर्ज',
    flagInvalidDateDetail:
      'एक या अधिक तिथियाँ मान्य कैलेंडर तिथि (YYYY-MM-DD) के रूप में पढ़ी नहीं जा सकीं। संदर्भ देने से पहले तिथियाँ जाँचें।',
    flagMissingProposedDateTitle: 'प्रस्तावित कार्य तिथि दर्ज नहीं',
    flagMissingProposedDateDetail:
      'सूचना पर छपी प्रस्तावित तिथि दर्ज करें या लिखें कि पूर्व लिखित तिथि उपलब्ध नहीं थी।',
    flagChangedDateTitle: 'प्रस्तावित कार्य तिथि बदली हुई है',
    flagChangedDateDetail:
      'प्रस्तावित और संशोधित/देखी गई तिथियाँ अलग हैं। संशोधित सूचना या शटडाउन शेड्यूल संदर्भ माँगें।',
    flagChangedDateEarlierDetail:
      'देखी गई या संशोधित तिथि सूचना में दी गई प्रस्तावित तिथि से पहले है। यूटिलिटी व स्थानीय प्राधिकरण से संशोधित आदेश या समय-परिवर्तन का कारण माँगें।',
    flagNoticeAfterWorkTitle: 'सूचना जारी तिथि कार्य तिथि के बाद की है',
    flagNoticeAfterWorkDetail:
      'जाँचें कि क्या कोई पूर्व सूचना उपलब्ध थी या कार्य के बाद परिपत्र जारी हुआ; दिनांकित सूचना वितरण रिकॉर्ड माँगें।',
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
    liveRedactionWarning: 'निजी संकेत पहचाने गए — सारांश पूर्वावलोकन में स्वतः छिपाए जाएंगे',
    redactedPreviewHeading: 'छिपे विवरण वाला सार्वजनिक कॉरिडोर सारांश',
    redactedCountText: 'निजी संकेत छिपाए गए',
    redactedNoneText: 'टेक्स्ट फ़ील्ड में कोई सामान्य निजी संकेत नहीं मिला।',
    copySummaryBtn: 'सारांश कॉपी करें',
    copiedNotice: 'गोपनीयता-सुरक्षित सारांश कॉपी हो गया।',
    copyFailedNotice: 'इस ब्राउज़र में कॉपी उपलब्ध नहीं है। टेक्स्ट मैन्युअल चुनें।',
    sourcesHeading: '3. वृक्ष प्राधिकरण अनुमति, परामर्श रिकॉर्ड एवं आधिकारिक स्रोत',
    sourcesIntro:
      'अनुमति व परामर्श नियम राज्य/नगर पालिका वृक्ष संरक्षण अधिनियम और लाइन वोल्टेज पर निर्भर करते हैं। क्षेत्राधिकार, स्रोत URL, प्रभावी तिथि और सत्यापन स्थिति नीचे देखें।',
    locatorHeading: 'वृक्ष प्राधिकरण अनुमति व सार्वजनिक परामर्श रिकॉर्ड कैसे खोजें',
    locatorSteps: {
      locator_step_1:
        'सूचना या स्थल-बोर्ड पर ट्री ऑफिसर / डीसीएफ / नगर वृक्ष प्राधिकरण की आदेश संख्या, जारी तिथि, पेड़ों की संख्या, प्रजाति और छंटाई बनाम कटाई का दायरा जाँचें।',
      locator_step_2:
        'हस्ताक्षरित आदेश मिलाने के लिए अपने राज्य के वन विभाग / ई-फॉरेस्ट पोर्टल या नगर निगम वृक्ष प्राधिकरण पृष्ठ पर वार्ड, सड़क, आवेदन संख्या या बैठक तिथि से खोजें।',
      locator_step_3:
        'जहाँ लागू हो, सार्वजनिक परामर्श या आपत्ति रिकॉर्ड देखें: गैर-आपात कटाई प्रस्तावों में अक्सर प्रकाशित सूचना, बैठक कार्यसूची/कार्यवृत्त या 7–15 दिन की आपत्ति अवधि होती है (आपात सुरक्षा कार्य कार्योत्तर दर्ज होता है)।',
      locator_step_4:
        'यदि ऑनलाइन रिकॉर्ड उपलब्ध न हो, तो वैधता या अवैधता का निष्कर्ष न निकालें — ट्री ऑफिसर / जन सूचना अधिकारी को लिखित अनुरोध (या आरटीआई निरीक्षण आवेदन) भेजें व दोनों एजेंसियों को अलग ट्रैक करें।',
    },
    channelsHeading: 'मुद्दे के अनुसार आधिकारिक शिकायत एवं निवारण माध्यम',
    channelsIntro:
      'लाइन सुरक्षा, वृक्ष अनुमति और मुआवजे के लिए अलग-अलग कार्यालय जिम्मेदार होते हैं। नीचे दिए उपयुक्त माध्यम का उपयोग करें — कार्यस्थल पर टीम को कभी न रोकें।',
    complaintChannels: {
      utility_grievance: {
        title: 'यूटिलिटी / डिस्कॉम / ट्रांसमिशन कंपनी शिकायत प्रकोष्ठ व CGRF',
        handles:
          'पूर्व सूचना न मिलना, कार्य/शटडाउन तिथि बदलना, लाइन रखरखाव दायरा और फसल/वृक्ष क्षति आकलन शीट।',
        howToUse:
          'आधिकारिक पोर्टल, नोडल अधिकारी ईमेल या उपभोक्ता शिकायत निवारण फोरम (CGRF) पर सूचना संदर्भ व सार्वजनिक स्थल विवरण दर्ज करें।',
      },
      tree_authority: {
        title: 'सक्षम स्थानीय / वृक्ष प्राधिकरण व राज्य वन प्रकोष्ठ',
        handles:
          'ट्री ऑफिसर आदेश का सत्यापन, छंटाई बनाम कटाई विसंगति, अधूरी वृक्ष सूची/टैग, परामर्श रिकॉर्ड व प्रतिपूरक रोपण शर्तें।',
        howToUse:
          'सार्वजनिक सड़क से सुरक्षित दूरी से ली गई तस्वीरों व गोपनीयता-सुरक्षित स्थल विवरण के साथ नगर ट्री ऑफिसर या क्षेत्रीय वन अधिकारी (DCF) से संपर्क करें।',
      },
      district_magistrate_row: {
        title: 'जिला मजिस्ट्रेट / कलेक्टर एवं वैधानिक मुआवजा मंच',
        handles:
          'विद्युत अधिनियम धारा 164 / दूरसंचार अधिनियम 2023 धारा 60(3) (टेलीग्राफ अधिनियम भाग III बचत) के तहत RoW विवाद, बाजार दर समिति मूल्यांकन व मुआवजा पर्याप्तता।',
        howToUse:
          'जिला कलेक्टर / मजिस्ट्रेट कार्यालय से लिखित क्षति आकलन शीट माँगें; टेलीग्राफ अधिनियम धारा 16(3) के अंतर्गत मुआवजा राशि विवाद नामित जिला न्यायाधीश मंच पर तय होते हैं (स्थानीय पुष्टि करें)।',
      },
      public_records_rti: {
        title: 'लिखित अभिलेख निरीक्षण / आरटीआई / राज्य जन-शिकायत पोर्टल',
        handles:
          'अनुपस्थित दस्तावेज़ अनुरोध, लंबित परामर्श कार्यवृत्त या बहु-एजेंसी समन्वय गतिरोध।',
        howToUse:
          'सूचना, अनुमति आदेश, वृक्ष सूची व परामर्श लॉग की प्रमाणित प्रति के लिए जन सूचना अधिकारी (PIO) को आरटीआई दें या CPGRAMS / राज्य पोर्टल पर दर्ज करें।',
      },
    },
    sourceJurisdictionLabel: 'क्षेत्राधिकार',
    sourceAuthorityLabel: 'प्राधिकरण',
    sourceEffectiveDateLabel: 'प्रभावी तिथि',
    sourceDateNoteLabel: 'तिथि संदर्भ',
    sourceLastCheckedLabel: 'लिंक जाँच तिथि',
    sourceVerificationLabel: 'सत्यापन स्थिति',
    verificationLabels: {
      verified_official_portal: 'सत्यापित आधिकारिक पोर्टल',
      verify_local_update: 'नवीनतम स्थानीय अधिसूचना सत्यापित करें',
    },
    sourcePermissionLabel: 'अनुमति रिकॉर्ड कैसे खोजें',
    sourceConsultationLabel: 'सार्वजनिक परामर्श रिकॉर्ड',
    secondarySourceLinkLabel: 'दूरसंचार अधिनियम, 2023 (इंडिया कोड)',
    sources: {
      'central-electricity-act': {
        jurisdiction: 'भारत (केंद्रीय)',
        authority: 'भारत की संसद / इंडिया कोड',
        title:
          'विद्युत अधिनियम, 2003 (धारा 67, 68, 164) एवं दूरसंचार अधिनियम, 2023 (धारा 60(3) के अंतर्गत टेलीग्राफ अधिनियम भाग III बचत)',
        scope:
          'ओवरहेड विद्युत लाइनों का वैधानिक आधार, धारा 68 पूर्व स्वीकृति, धारा 164 शक्तियाँ (दूरसंचार अधिनियम 2023 की धारा 60(3) द्वारा भारतीय टेलीग्राफ अधिनियम 1885 के भाग III — धारा 10–19B — की निरंतरता), न्यूनतम क्षति दायित्व और जिला मजिस्ट्रेट / जिला न्यायाधीश विवाद मंच।',
        effectiveDateNote:
          'विद्युत अधिनियम 2003 के प्रमुख प्रावधान (धारा 67, 68, 164 सहित) 2003-06-10 से प्रभावी; दूरसंचार अधिनियम 2023 की धारा 60(3) धारा 164 लाइनों के लिए टेलीग्राफ अधिनियम भाग III को सुरक्षित रखती है।',
        permissionHint:
          'पुष्टि करें कि संबंधित लाइन वोल्टेज व लाइसेंसधारी पर धारा 68 की पूर्व स्वीकृति और धारा 164 अधिकार लागू हैं या नहीं।',
        consultationHint:
          'सूचना या आपत्ति अवधि के लिए धारा 67 के अंतर्गत राज्य नियमों और स्थानीय आदेश शर्तों की जाँच करें।',
      },
      'central-mop-row': {
        jurisdiction: 'भारत (केंद्रीय — >=66 kV ISTS व राज्य-स्वीकृत परामर्श)',
        authority: 'विद्युत मंत्रालय (MoP), भारत सरकार',
        title:
          'ट्रांसमिशन लाइनों के राइट ऑफ वे (RoW) मुआवजा भुगतान हेतु संशोधित दिशानिर्देश (F. No. 3/4/2016-Trans-Part(4))',
        scope:
          '>=66 kV टावर आधारित अंतर-राज्यीय पारेषण लाइनों के लिए समेकित 2026 ढाँचा: टावर आधार हेतु भूमि मूल्य का 200% और कॉरिडोर क्षति हेतु 30% (ग्रामीण), 45% (नगर पालिका/शहरी योजना) या 60% (नगर निगम/महानगर), फसल व वृक्ष क्षति के अतिरिक्त; सर्किल रेट कम होने पर बाजार दर समिति मूल्यांकन।',
        effectiveDateNote:
          '06 अक्टूबर 2026 को जारी (14 जून 2024, 21 मार्च 2025 व 15 दिसंबर 2025 के परिपत्रों के स्थान पर); राज्य सरकारें इन्हें अपनाकर या अलग राज्य अनुसूची अधिसूचित कर सकती हैं।',
        permissionHint:
          'पोर्टल पर नवीनतम विद्युत मंत्रालय परिपत्र देखें और सत्यापित करें कि आपके राज्य ऊर्जा विभाग ने इन्हें अपनाया है या अलग अनुसूची जारी की है।',
        consultationHint:
          'मुआवजा विवाद की स्थिति में जिला मजिस्ट्रेट / कलेक्टर कार्यालय से कॉरिडोर योजना, बाजार दर समिति निर्णय व लिखित क्षति आकलन शीट माँगें।',
      },
      'central-cea-safety': {
        jurisdiction: 'भारत (केंद्रीय)',
        authority: 'केंद्रीय विद्युत प्राधिकरण (CEA)',
        title: 'CEA (सुरक्षा एवं विद्युत आपूर्ति संबंधी उपाय) विनियम, 2023',
        scope:
          'ओवरहेड लाइनों व विद्युत प्रणाली के लिए तकनीकी सुरक्षा क्लीयरेंस, रखरखाव दायित्व और खतरा निवारण नियम।',
        effectiveDateNote:
          '08 जून 2023 को अधिसूचित; विनियम 1(2) के अनुसार भारत के राजपत्र प्रकाशन तिथि 12 जून 2023 से प्रभावी।',
        permissionHint:
          'सुरक्षा क्लीयरेंस का हवाला शाखा छंटाई के लिए दिया जा सकता है; पुष्टि करें कि कार्य केवल नियमित छंटाई है या पूर्ण वृक्ष कटाई जिसके लिए वृक्ष प्राधिकरण अनुमति आवश्यक है।',
        consultationHint:
          'आपातकालीन फॉल्ट या जीवित तार खतरे में तत्काल सुरक्षा को प्राथमिकता दी जाती है और विवरण कार्योत्तर दर्ज होता है।',
      },
      'delhi-dpta': {
        jurisdiction: 'राष्ट्रीय राजधानी क्षेत्र दिल्ली',
        authority: 'वन एवं वन्यजीव विभाग, दिल्ली सरकार / वृक्ष प्राधिकरण',
        title: 'दिल्ली वृक्ष संरक्षण अधिनियम, 1994 (DPTA) एवं वृक्ष छंटाई मानक प्रक्रिया (SOP)',
        scope:
          'ई-फॉरेस्ट पोर्टल के माध्यम से कटाई, भारी कटाई व छंटाई अनुमतियाँ, ट्री ऑफिसर निरीक्षण और सार्वजनिक सूचनाओं का नियमन।',
        effectiveDateNote:
          'DPTA 1994 धारा 1(3) के तहत 1994-10-12 से प्रभावी; नवीनतम छंटाई SOP व परिपत्रों के लिए पोर्टल देखें।',
        permissionHint:
          'दिल्ली वन विभाग / ई-फॉरेस्ट पोर्टल पर DCF / ट्री ऑफिसर आदेश संख्या, वृक्ष संख्या, प्रजाति, शाखा मोटाई और छंटाई बनाम कटाई शर्तें जाँचें।',
        consultationHint:
          'परामर्श हुआ या नहीं इसका निष्कर्ष निकालने से पहले प्रकाशित कटाई सूचनाएँ और सार्वजनिक आपत्ति रिकॉर्ड खोजें।',
      },
      'maharashtra-tree-act': {
        jurisdiction: 'महाराष्ट्र (शहरी स्थानीय निकाय — उदाहरण पोर्टल)',
        authority: 'नगर वृक्ष प्राधिकरण (उदाहरण: पुणे महानगरपालिका)',
        title: 'महाराष्ट्र (शहरी क्षेत्र) वृक्ष संरक्षण एवं संवर्धन अधिनियम, 1975',
        scope:
          'अधिसूचित शहरी सीमाओं में गैर-छूट वृक्ष कटाई हेतु नगर वृक्ष प्राधिकरण / ट्री ऑफिसर समीक्षा, विरासत वृक्ष जाँच व सार्वजनिक सूचना प्रक्रिया अनिवार्य करता है।',
        effectiveDateNote:
          'अधिनियम 1975-09-16 को महाराष्ट्र राजपत्र में प्रकाशित (धारा 1(3) के अनुसार क्षेत्रवार लागू; 2021 में संशोधित)। PMC लिंक केवल एक नगर निकाय उदाहरण है — अपनी नगर पालिका जाँचें।',
        permissionHint:
          'अपनी नगर निगम / नगर परिषद के वृक्ष प्राधिकरण पोर्टल की पुष्टि करें; PMC केवल उदाहरण के रूप में जुड़ा है।',
        consultationHint:
          'वृक्ष प्राधिकरण बैठक कार्यसूची, नागरिक आपत्ति अवधि और प्रतिपूरक रोपण शर्तें देखें।',
      },
      'karnataka-tree-act': {
        jurisdiction: 'कर्नाटक (शहरी व ग्रामीण — उदाहरण पोर्टल)',
        authority: 'राज्य वन विभाग / BBMP वन प्रकोष्ठ (बेंगलुरु उदाहरण)',
        title: 'कर्नाटक वृक्ष संरक्षण अधिनियम, 1976',
        scope:
          'नगर व राज्य क्षेत्रों में फॉर्म-1 कटाई अनुमतियाँ, छूट प्राप्त प्रजाति सूची और क्षेत्रीय ट्री ऑफिसर आदेशों को नियंत्रित करता है।',
        effectiveDateNote:
          'धारा 1 1976-07-17 से प्रभावी मानी गई (04 दिसंबर 1976 को प्रकाशित; अन्य प्रावधान क्षेत्रवार अधिसूचित)। BBMP लिंक बेंगलुरु-विशिष्ट है — स्थानीय DCF / वन प्रकोष्ठ से सत्यापित करें।',
        permissionHint:
          'प्रजाति छूट और हस्ताक्षरित क्षेत्रीय ट्री ऑफिसर अनुमति संख्या की सीधे स्थानीय वन प्रकोष्ठ या जिला DCF कार्यालय से पुष्टि करें।',
        consultationHint:
          'गैर-आपात कटाई के लिए प्रकाशित निरीक्षण / सार्वजनिक सूचना और आपत्ति रिकॉर्ड जाँचें।',
      },
    },
    compensationHeading: '4. राइट-ऑफ-वे (RoW) मुआवजा प्रश्न मार्गदर्शिका',
    compensationIntro:
      'नियमित सार्वजनिक सड़क सुरक्षा छंटाई और भूमि/फसल/निजी पेड़ों को प्रभावित करने वाली पारेषण कॉरिडोर (66 kV+) परियोजनाओं के मुआवजा नियम अलग होते हैं।',
    compFocusDamageSheet:
      'यूटिलिटी या जिला मजिस्ट्रेट कार्यालय से वृक्ष संख्या, प्रजाति/श्रेणी और फसल/कॉरिडोर प्रभाव दर्शाने वाली लिखित क्षति आकलन शीट माँगें।',
    compFocusBasis:
      'नवीनतम विद्युत मंत्रालय (MoP) RoW दिशानिर्देश (06 अक्टूबर 2026 को अद्यतन) और राज्य सरकार के स्वीकृति आदेश (बाजार दर बनाम सर्किल रेट) की जाँच करें।',
    compFocusMop2026Rates:
      'अक्टूबर 2026 MoP दिशानिर्देशों के तहत >=66 kV टावर आधारित ISTS लाइनों के लिए मानक भूमि मूल्य ह्रास दरें टावर आधार हेतु 200% और RoW कॉरिडोर हेतु 30% (ग्रामीण), 45% (नगर पालिका/शहरी योजना) या 60% (नगर निगम/महानगर) हैं — फसल व वृक्ष क्षति आकलन के अतिरिक्त। बाजार दर समिति निर्णय के विरुद्ध अपील के लिए 30 दिन की समयसीमा होती है और सुरक्षित निर्माण कार्य की सहमति आवश्यक होती है।',
    compFocusForum:
      'इंडियन टेलीग्राफ एक्ट 1885 की धारा 16(3) (विद्युत अधिनियम 2003 धारा 164 व दूरसंचार अधिनियम 2023 धारा 60(3) द्वारा सुरक्षित) के अंतर्गत मुआवजा राशि विवाद सामान्यतः नामित जिला न्यायाधीश / कलेक्टर मंच द्वारा सुने जाते हैं। सक्षम विधिक सलाह से पुष्टि करें।',
    compFocusPublicCorridorNote:
      'नगर निगम भूमि पर नियमित शाखा छंटाई के लिए सामान्यतः मुआवजा लागू नहीं होता जब तक निजी फसल, ढाँचे या पेड़ों को क्षति न हो। सीधे संबंधित कार्यालय से पुष्टि करें।',
    checklistHeading: '5. चेकलिस्ट: दस्तावेज़ माँगें या विसंगति दर्ज करें',
    checklistIntro:
      'गुम रिकॉर्ड माँगने या प्रकाशित सूचना से भिन्न कार्य की सूचना देने हेतु इस चेकलिस्ट का उपयोग करें।',
    checklistRequestTitle: 'माँगने योग्य दस्तावेज़',
    checklistReportTitle: 'विसंगति सूचना के लिए तैयार रखें',
    checklistRecommendedTag: 'इस मामले के लिए अनुशंसित',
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
    trackerSampleNote:
      'प्रारंभिक पंक्तियाँ केवल उदाहरण हैं; अपनी वास्तविक प्रविष्टियाँ जोड़ें, संपादित करें या हटाएँ (केवल पेज मेमोरी में)।',
    utilityTrackerTitle: 'यूटिलिटी / डिस्कॉम / ट्रांसमिशन कंपनी प्रतिक्रियाएँ',
    authorityTrackerTitle: 'सक्षम स्थानीय / वृक्ष प्राधिकरण प्रतिक्रियाएँ',
    trackerScrollAriaSuffix: 'प्रतिक्रिया ट्रैकिंग तालिका',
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
    trackerActionLabel: 'कार्रवाई',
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
    summaryIssueDate: 'सूचना जारी तिथि',
    summaryProposedDate: 'प्रस्तावित तिथि',
    summaryActualDate: 'संशोधित / देखी गई तिथि',
    summaryReason: 'उल्लिखित कारण (छिपाया गया)',
    summaryAuthStatus: 'अनुमति स्थिति',
    summarySafetyNote: 'सुरक्षा निर्देश',
    summaryFlagsCount: 'स्पष्टीकरण बिंदु',
    summaryChecklistChecked: 'चेकलिस्ट बिंदु पूर्ण',
    summaryUtilityResponses: 'यूटिलिटी प्रविष्टियाँ',
    summaryAuthorityResponses: 'स्थानीय प्राधिकरण प्रविष्टियाँ',
    notSpecified: 'उल्लेखित नहीं',
  },
  mr: {
    backToLearn: '← शिका',
    title: 'सार्वजनिक वीज राईट-ऑफ-वे वृक्ष छाटणी सूचना व भरपाई प्रश्न मार्गदर्शिका',
    subtitle:
      'अधिकृत वीज कॉरिडॉर सूचना आणि तक्रार माध्यमे समजून घेण्यासाठी, वृक्ष प्राधिकरणाच्या परवानग्या व सार्वजनिक सल्लामसलत नोंदी शोधण्यासाठी, कागदपत्रे मागवण्यासाठी आणि वीज कंपनी व स्थानिक प्राधिकरणाचे प्रतिसाद स्वतंत्रपणे ट्रॅक करण्यासाठी ही मार्गदर्शिका आहे. ही केवळ पेज मेमोरीमध्ये चालते — काहीही अपलोड किंवा जतन केले जात नाही.',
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
      'गोपनीयता संरक्षण: केवळ सार्वजनिक कॉरिडॉर (उदा. रस्ता, उद्यानाजवळ, प्रभाग) नमूद करा. घर/फ्लॅट/प्लॉट/सर्वे क्रमांक, पिन कोड, GPS निर्देशांक, नाव, फोन किंवा ईमेल टाकू नका. सारांश व थेट इशाऱ्यामध्ये सामान्य वैयक्तिक खुणा आपोआप लपवल्या जातात.',
    noticeRefLabel: 'वीज कंपनी सूचना संदर्भ क्रमांक',
    utilityNameLabel: 'वीज कंपनी / वितरण / पारेषण परवानाधारक नाव',
    localAuthorityLabel: 'सक्षम स्थानिक प्राधिकरण / वृक्ष अधिकारी कार्यालय',
    jurisdictionLabel: 'अधिकारक्षेत्र संदर्भ',
    corridorLineTypeLabel: 'कॉरिडॉर / वीज वाहिनी प्रकार',
    corridorLineTypes: {
      unknown: 'माहिती नाही / सूचनेत नमूद नाही',
      distribution_low_medium: 'स्थानिक वितरण कॉरिडॉर (उदा. 11 kV / 33 kV मार्ग)',
      transmission_66kv_plus: 'उच्च-दाब पारेषण कॉरिडॉर (66 kV व त्यापुढील)',
    },
    noticeChannelLabel: 'सूचना कशी प्रसिद्ध / कळवली गेली',
    noticeChannels: {
      site_board: 'कार्यस्थळी सार्वजनिक फलक / वृक्ष टॅग',
      newspaper: 'वृत्तपत्र / राजपत्र सार्वजनिक सूचना',
      portal_circular: 'वीज कंपनी / महापालिका पोर्टल परिपत्रक',
      door_handbill: 'छापील पत्रक / स्थानिक परिपत्रक',
      verbal_only: 'केवळ तोंडी माहिती (लेखी सूचना आढळली नाही)',
      none_posted: 'कॉरिडॉरवर कोणतीही पूर्वसूचना दिसली नाही',
    },
    noticeIssueDateLabel: 'सूचना जारी / प्रसिद्धी तारीख (असल्यास)',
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
      attached: 'परवानगी आदेश क्रमांक / प्रत उद्धृत (मूळ प्रत तपासणी आवश्यक)',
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
      permit_referenced_verify_felling_scope:
        'पूर्ण वृक्ष तोडण्यासाठी परवानगी संदर्भ दिलेला आहे — स्वाक्षरीकृत आदेशात स्पष्टपणे वृक्ष तोडणीची परवानगी (केवळ छाटणी नव्हे), संख्या व प्रजाती असल्याची खात्री करा.',
      permit_unverified:
        'परवानगी अपडताळलेली आहे — सक्षम वृक्ष प्राधिकरणाची खात्री होईपर्यंत निष्कर्ष काढू नका.',
      exemption_claimed_verify_record:
        'सवलतीचा दावा केला आहे — राज्य/महापालिकेची अधिसूचित सवलत यादी थेट अधिकृतपणे तपासा.',
    },
    activeSourceMetaHeading: 'निवडलेल्या अधिकारक्षेत्राचा स्रोत तपशील',
    flagsHeading: 'तपासणी व स्पष्टीकरणासाठी मुद्दे',
    noFlagsText: 'नोंदवलेल्या माहितीतून कोणतीही त्रुटी आढळली नाही. तरीही मूळ नोंदी तपासा.',
    flagEmergencyTitle: 'आपत्कालीन / धोकादायक काम — अडथळा आणू नका',
    flagEmergencyDetail:
      'वैयक्तिक व सार्वजनिक सुरक्षिततेला प्राधान्य द्या. परिसर सुरक्षित झाल्यानंतरच लेखी नोंदी मागवा.',
    flagHazardKeywordTitle: 'संभाव्य जिवंत वीज तार किंवा पडलेल्या झाडाचा धोका नमूद',
    flagHazardKeywordDetail:
      'वर्णनामध्ये जिवंत तार, ठिणग्या किंवा पडलेल्या फांदीचा उल्लेख आहे. सुरक्षित अंतर ठेवा, पथकाला अडवू नका आणि आपत्कालीन सुरक्षा नियम लागू आहेत का ते तपासा.',
    flagEmergencyPostActionPermitDetail:
      'आपत्कालीन किंवा जीवित-सुरक्षा काम पूर्व सार्वजनिक सल्लामसलतीशिवाय सुरक्षा नियमांनुसार केले जाऊ शकते. पथकाला कधीही अडवू नका; परिसर सुरक्षित झाल्यावर कार्योत्तर नोंदी व वृक्ष प्राधिकरण अहवाल लेखी मागवा.',
    flagMissingPermitTitle: 'परवानगी नोंद अनुपलब्ध',
    flagMissingPermitDetail:
      'वृक्ष प्राधिकरण परवानगी नोंद जोडलेली नाही. हे साधन अधिकृत/अनधिकृत निष्कर्ष काढत नाही. दोन्ही कार्यालयांकडून लेखी आधार मागवा.',
    flagPermitUnverifiedTitle: 'परवानगी नोंदीची पडताळणी आवश्यक',
    flagPermitUnverifiedDetail:
      'परवानगीचा उल्लेख आहे पण पडताळणी प्रलंबित आहे. आदेश क्रमांक, तारीख व झाडांची मर्यादा जुळवून पहा.',
    flagExemptionTitle: 'सवलत दाव्याची अधिकृत तपासणी आवश्यक',
    flagExemptionDetail:
      'संबंधित प्रजाती किंवा आकार खरोखरच तुमच्या अधिकारक्षेत्रातील सवलत यादीत आहे का याची खात्री करा.',
    flagNoWrittenNoticeTitle: 'लेखी सूचना नोंदवलेली नाही',
    flagNoWrittenNoticeDetail:
      'तोंडी किंवा फलकाशिवाय केलेल्या कामाची पडताळणी कठीण असते. सुरक्षित ठिकाणाहून तारीख, वेळ व खूण नोंदवा आणि लेखी सूचनेची प्रत मागवा.',
    flagInvalidDateTitle: 'अमान्य तारीख स्वरूप नोंदवले',
    flagInvalidDateDetail:
      'एक किंवा अधिक तारखा वैध कॅलेंडर तारीख (YYYY-MM-DD) म्हणून वाचता आल्या नाहीत. संदर्भ देण्यापूर्वी तारखा तपासा.',
    flagMissingProposedDateTitle: 'प्रस्तावित कामाची तारीख नोंदवलेली नाही',
    flagMissingProposedDateDetail:
      'सूचनेवरील तारीख नोंदवा किंवा लेखी पूर्वतारीख नव्हती असे नमूद करा.',
    flagChangedDateTitle: 'कामाची तारीख बदललेली आहे',
    flagChangedDateDetail:
      'प्रस्तावित आणि सुधारित/प्रत्यक्ष तारीख वेगळी आहे. सुधारित सूचना किंवा शटडाऊन वेळापत्रक मागवा.',
    flagChangedDateEarlierDetail:
      'प्रत्यक्ष किंवा सुधारित तारीख सूचनेतील प्रस्तावित तारखेपेक्षा आधीची आहे. वीज कंपनी व स्थानिक प्राधिकरणाकडे सुधारित वेळापत्रक व कारणाची लेखी प्रत मागवा.',
    flagNoticeAfterWorkTitle: 'सूचना जारी तारीख कामाच्या तारखेनंतरची आहे',
    flagNoticeAfterWorkDetail:
      'पूर्वीची सूचना होती का किंवा कामानंतर परिपत्रक काढले का ते तपासा; दिनांकित सूचना प्रसिद्धी नोंद मागवा.',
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
    liveRedactionWarning: 'खाजगी खुणा आढळल्या — सारांशामध्ये आपोआप लपवल्या जातील',
    redactedPreviewHeading: 'खाजगी तपशील वगळलेला सार्वजनिक कॉरिडॉर सारांश',
    redactedCountText: 'खाजगी खुणा लपवल्या',
    redactedNoneText: 'मजकूर रकान्यात कोणतीही सामान्य खाजगी खूण आढळली नाही.',
    copySummaryBtn: 'सारांश कॉपी करा',
    copiedNotice: 'गोपनीयता-सुरक्षित सारांश कॉपी झाला.',
    copyFailedNotice: 'या ब्राउझरमध्ये कॉपी उपलब्ध नाही. मजकूर स्वतः निवडा.',
    sourcesHeading: '3. वृक्ष प्राधिकरण परवानग्या, सल्लामसलत नोंदी व अधिकृत स्रोत',
    sourcesIntro:
      'परवानगी व सल्लामसलत नियम राज्य/महापालिका वृक्ष संरक्षण कायदा आणि लाईन व्होल्टेजवर अवलंबून असतात. अधिकारक्षेत्र, स्रोत URL, प्रभावी तारीख व पडताळणी स्थिती खाली पहा.',
    locatorHeading: 'वृक्ष प्राधिकरण परवानग्या व सार्वजनिक सल्लामसलत नोंदी कशा शोधाव्यात',
    locatorSteps: {
      locator_step_1:
        'सूचना किंवा फलकावर वृक्ष अधिकारी / DCF / महापालिका वृक्ष प्राधिकरणाचा आदेश क्रमांक, जारी तारीख, झाडांची संख्या, प्रजाती व केवळ फांद्या छाटणी की पूर्ण तोडणी याचा उल्लेख तपासा.',
      locator_step_2:
        'स्वाक्षरीकृत आदेश जुळवण्यासाठी राज्य वन विभाग / ई-फॉरेस्ट पोर्टल किंवा महापालिका वृक्ष प्राधिकरण पृष्ठावर प्रभाग, रस्ता, अर्ज क्रमांक किंवा बैठक तारखेनुसार शोधा.',
      locator_step_3:
        'लागू असल्यास सार्वजनिक सल्लामसलत व हरकत नोंदी पहा: गैर-आपत्कालीन वृक्ष तोडणीसाठी राज्य नियमांनुसार प्रसिद्ध सूचना, बैठक कार्यसूची/इतिवृत्त किंवा 7–15 दिवसांचा हरकत कालावधी असू शकतो (आपत्कालीन कामाच्या नोंदी कामानंतर केल्या जातात).',
      locator_step_4:
        'ऑनलाईन नोंद उपलब्ध नसल्यास वैध किंवा अवैध असा निष्कर्ष काढू नका — वृक्ष अधिकारी / जन माहिती अधिकाऱ्याकडे लेखी विनंती (किंवा माहितीचा अधिकार तपासणी अर्ज) सादर करा आणि दोन्ही कार्यालये स्वतंत्र ट्रॅक करा.',
    },
    channelsHeading: 'मुद्द्यानुसार अधिकृत तक्रार व निवारण माध्यमे',
    channelsIntro:
      'वीज सुरक्षा, वृक्ष परवानगी आणि भरपाईसाठी वेगवेगळी कार्यालये जबाबदार असतात. खालील योग्य माध्यम वापरा — कार्यस्थळी वीज पथकाला कधीही अडवू नका.',
    complaintChannels: {
      utility_grievance: {
        title: 'वीज कंपनी / वितरण / पारेषण तक्रार कक्ष व CGRF',
        handles:
          'पूर्वसूचना नसणे, कामाची/शटडाऊन तारीख बदलणे, लाईन देखभाल मर्यादा आणि पीक/झाड नुकसान मूल्यमापन पत्रिका.',
        howToUse:
          'अधिकृत पोर्टल, नोडल अधिकारी ईमेल किंवा ग्राहक तक्रार निवारण मंच (CGRF) वर सूचना संदर्भ व सार्वजनिक कॉरिडॉर तपशील नोंदवा.',
      },
      tree_authority: {
        title: 'सक्षम स्थानिक / वृक्ष प्राधिकरण व राज्य वन कक्ष',
        handles:
          'वृक्ष अधिकारी आदेश पडताळणी, छाटणी विरुद्ध तोडणी विसंगती, अपूर्ण वृक्ष यादी/टॅग, सल्लामसलत नोंदी व पर्यायी वृक्षारोपण अटी.',
        howToUse:
          'सार्वजनिक रस्त्यावरून सुरक्षित अंतरावरून काढलेल्या छायाचित्रांसह व गोपनीयता-सुरक्षित तपशीलांसह महापालिका वृक्ष अधिकारी किंवा विभागीय वन अधिकाऱ्यांशी (DCF) संपर्क साधा.',
      },
      district_magistrate_row: {
        title: 'जिल्हाधिकारी / जिल्हा दंडाधिकारी व वैधानिक भरपाई मंच',
        handles:
          'वीज कायदा कलम 164 / दूरसंचार कायदा 2023 कलम 60(3) (टेलीग्राफ कायदा भाग III बचत) अंतर्गत RoW वाद, बाजार दर समिती मूल्यांकन व भरपाई पुरेशीपणा.',
        howToUse:
          'जिल्हाधिकारी कार्यालयाकडून लेखी नुकसान मूल्यमापन पत्रिका मागवा; टेलीग्राफ कायदा कलम 16(3) अंतर्गत भरपाई रक्कम वाद नामित जिल्हा न्यायाधीश मंचाकडे जातात (स्थानिक खात्री करा).',
      },
      public_records_rti: {
        title: 'लेखी नोंद तपासणी / माहितीचा अधिकार (RTI) / राज्य तक्रार पोर्टल',
        handles:
          'अनुत्तरित कागदपत्र विनंत्या, न मिळालेले वृक्ष प्राधिकरण इतिवृत्त किंवा बहु-यंत्रणा समन्वय अडथळे.',
        howToUse:
          'सूचना, परवानगी आदेश, वृक्ष यादी व सल्लामसलत नोंदींच्या प्रमाणित प्रतींसाठी जन माहिती अधिकाऱ्याकडे (PIO) RTI अर्ज करा किंवा CPGRAMS / राज्य तक्रार पोर्टल वापरा.',
      },
    },
    sourceJurisdictionLabel: 'अधिकारक्षेत्र',
    sourceAuthorityLabel: 'प्राधिकरण',
    sourceEffectiveDateLabel: 'प्रभावी तारीख',
    sourceDateNoteLabel: 'तारीख संदर्भ',
    sourceLastCheckedLabel: 'लिंक तपासणी तारीख',
    sourceVerificationLabel: 'पडताळणी स्थिती',
    verificationLabels: {
      verified_official_portal: 'पडताळलेले अधिकृत पोर्टल',
      verify_local_update: 'नवीनतम स्थानिक अधिसूचना तपासा',
    },
    sourcePermissionLabel: 'परवानगी नोंदी कशा शोधाव्यात',
    sourceConsultationLabel: 'सार्वजनिक सल्लामसलत नोंदी',
    secondarySourceLinkLabel: 'दूरसंचार कायदा, 2023 (इंडिया कोड)',
    sources: {
      'central-electricity-act': {
        jurisdiction: 'भारत (केंद्रीय)',
        authority: 'भारतीय संसद / इंडिया कोड',
        title:
          'विद्युत कायदा, 2003 (कलम 67, 68, 164) व दूरसंचार कायदा, 2023 (कलम 60(3) अंतर्गत टेलीग्राफ कायदा भाग III बचत)',
        scope:
          'ओव्हरहेड वीज वाहिन्यांचा वैधानिक आधार, कलम 68 पूर्वपरवानगी, कलम 164 अधिकार (दूरसंचार कायदा 2023 च्या कलम 60(3) अन्वये भारतीय टेलीग्राफ कायदा 1885 चे भाग III — कलम 10–19B — कलम 164 वाहिन्यांसाठी अबाधित), किमान नुकसान बंधन व जिल्हाधिकारी / जिल्हा न्यायाधीश वाद मंच.',
        effectiveDateNote:
          'विद्युत कायदा 2003 चे मुख्य कलम (कलम 67, 68, 164 सह) 2003-06-10 पासून लागू; दूरसंचार कायदा 2023 चे कलम 60(3) कलम 164 वाहिन्यांसाठी टेलीग्राफ कायदा भाग III लागू ठेवते.',
        permissionHint:
          'संबंधित वाहिनीच्या व्होल्टेज व परवानाधारकास कलम 68 ची पूर्वपरवानगी व कलम 164 अधिकार लागू आहेत का याची खात्री करा.',
        consultationHint:
          'सूचना किंवा हरकत कालावधीसाठी कलम 67 अंतर्गत राज्य नियम व स्थानिक आदेशांच्या अटी तपासा.',
      },
      'central-mop-row': {
        jurisdiction: 'भारत (केंद्रीय — >=66 kV ISTS व राज्य-स्वीकृत मार्गदर्शन)',
        authority: 'ऊर्जा मंत्रालय (MoP), भारत सरकार',
        title:
          'पारेषण वाहिन्यांच्या राईट ऑफ वे (RoW) भरपाई वितरणासाठी सुधारित मार्गदर्शक तत्त्वे (F. No. 3/4/2016-Trans-Part(4))',
        scope:
          '>=66 kV टॉवर आधारित आंतर-राज्य पारेषण वाहिन्यांसाठी एकत्रित 2026 आराखडा: टॉवर तळासाठी जमीन मूल्याच्या 200% आणि कॉरिडॉरसाठी 30% (ग्रामीण), 45% (नगरपालिका/नागरी नियोजन क्षेत्र) किंवा 60% (महानगरपालिका/महानगर क्षेत्र), पीक व झाडांच्या नुकसानीव्यतिरिक्त; रेडी रेकनर दर कमी असल्यास बाजार दर समिती मूल्यांकन.',
        effectiveDateNote:
          '06 ऑक्टोबर 2026 रोजी जारी (14 जून 2024, 21 मार्च 2025 व 15 डिसेंबर 2025 परिपत्रकांच्या जागी); राज्य शासन हे निकष स्वीकारू शकते किंवा स्वतंत्र राज्य आदेश काढू शकते.',
        permissionHint:
          'पोर्टलवर नवीनतम ऊर्जा मंत्रालय परिपत्रके पहा आणि तुमच्या राज्य ऊर्जा विभागाने ती स्वीकारली आहेत का ते तपासा.',
        consultationHint:
          'भरपाई वादात जिल्हाधिकारी कार्यालयाकडून कॉरिडॉर आराखडा, बाजार दर समिती निर्णय व लेखी नुकसान पत्रिका मागवा.',
      },
      'central-cea-safety': {
        jurisdiction: 'भारत (केंद्रीय)',
        authority: 'केंद्रीय विद्युत प्राधिकरण (CEA)',
        title: 'CEA (सुरक्षा व वीज पुरवठा उपाय) विनियम, 2023',
        scope:
          'ओव्हरहेड वाहिन्या व वीज प्रणालीसाठी तांत्रिक सुरक्षा अंतर, देखभाल जबाबदाऱ्या आणि धोका प्रतिबंध नियम.',
        effectiveDateNote:
          '08 जून 2023 रोजी अधिसूचित; विनियम 1(2) नुसार राजपत्र प्रसिद्धी दिनांक 12 जून 2023 पासून लागू.',
        permissionHint:
          'सुरक्षा अंतराचा आधार फांद्या छाटणीसाठी दिला जाऊ शकतो; काम केवळ नियमित छाटणी आहे की पूर्ण वृक्ष तोडणी याची खात्री करा.',
        consultationHint:
          'आपत्कालीन बिघाड किंवा जिवंत तारेच्या धोक्यात तात्काळ सुरक्षेला प्राधान्य दिले जाते व नोंदी कामानंतर केल्या जातात.',
      },
      'delhi-dpta': {
        jurisdiction: 'राष्ट्रीय राजधानी क्षेत्र दिल्ली',
        authority: 'वन व वन्यजीव विभाग, दिल्ली शासन / वृक्ष प्राधिकरण',
        title: 'दिल्ली वृक्ष संरक्षण कायदा, 1994 (DPTA) व वृक्ष छाटणी मानक कार्यपद्धती (SOP)',
        scope:
          'ई-फॉरेस्ट पोर्टलद्वारे तोडणी व छाटणी परवानग्या, वृक्ष अधिकारी तपासणी आणि सार्वजनिक सूचनांचे नियमन करते.',
        effectiveDateNote:
          'DPTA 1994 कलम 1(3) अंतर्गत 1994-10-12 पासून लागू; अद्ययावत छाटणी SOP साठी पोर्टल पहा.',
        permissionHint:
          'दिल्ली वन विभाग / ई-फॉरेस्ट पोर्टलवर DCF / वृक्ष अधिकारी आदेश क्रमांक, झाडांची संख्या, प्रजाती व छाटणी विरुद्ध तोडणी अटी तपासा.',
        consultationHint:
          'सल्लामसलत झाली का हे ठरवण्यापूर्वी प्रसिद्ध तोडणी सूचना व हरकत नोंदी शोधा.',
      },
      'maharashtra-tree-act': {
        jurisdiction: 'महाराष्ट्र (नागरी स्थानिक स्वराज्य संस्था — उदाहरण पोर्टल)',
        authority: 'महापालिका वृक्ष प्राधिकरण (उदाहरण: पुणे महानगरपालिका)',
        title: 'महाराष्ट्र (नागरी क्षेत्र) वृक्ष संरक्षण व जतन कायदा, 1975',
        scope:
          'अधिसूचित नागरी हद्दीत सवलतीबाहेरील वृक्ष तोडणीसाठी महापालिका वृक्ष प्राधिकरण / वृक्ष अधिकारी मंजुरी, वारसा वृक्ष तपासणी व सार्वजनिक सूचना आवश्यक ठरवते.',
        effectiveDateNote:
          'कायदा 1975-09-16 रोजी महाराष्ट्र राजपत्रात प्रसिद्ध (कलम 1(3) नुसार क्षेत्रनिहाय लागू; 2021 मध्ये सुधारित). PMC लिंक केवळ एका शहराचे उदाहरण आहे — तुमची स्वतःची महापालिका/नगरपरिषद तपासा.',
        permissionHint:
          'तुमच्या स्वतःच्या महानगरपालिका किंवा नगरपरिषद वृक्ष प्राधिकरण पोर्टलवर खात्री करा; PMC केवळ उदाहरण म्हणून दिले आहे.',
        consultationHint:
          'वृक्ष प्राधिकरण सभेची कार्यसूची, नागरिक हरकत कालावधी व पर्यायी वृक्षारोपण अटी पहा.',
      },
      'karnataka-tree-act': {
        jurisdiction: 'कर्नाटक (नागरी व ग्रामीण — उदाहरण पोर्टल)',
        authority: 'राज्य वन विभाग / BBMP वन कक्ष (बेंगळुरू उदाहरण)',
        title: 'कर्नाटक वृक्ष संरक्षण कायदा, 1976',
        scope:
          'महापालिका व राज्य क्षेत्रांमध्ये फॉर्म-1 तोडणी परवानगी, सवलत प्रजाती यादी व क्षेत्रीय वृक्ष अधिकारी आदेश नियंत्रित करते.',
        effectiveDateNote:
          'कलम 1 1976-07-17 पासून लागू मानले गेले (04 डिसेंबर 1976 रोजी प्रसिद्ध; इतर तरतुदी क्षेत्रनिहाय लागू). BBMP लिंक बेंगळुरूपुरती आहे — स्थानिक DCF / वन कक्षाशी खात्री करा.',
        permissionHint:
          'प्रजाती सवलत आणि स्वाक्षरीकृत क्षेत्रीय वृक्ष अधिकारी परवानगी क्रमांकाची थेट स्थानिक वन कक्ष किंवा जिल्हा DCF कार्यालयात खात्री करा.',
        consultationHint:
          'गैर-आपत्कालीन तोडणीसाठी प्रसिद्ध तपासणी / सार्वजनिक सूचना व हरकत नोंदी पहा.',
      },
    },
    compensationHeading: '4. राईट-ऑफ-वे (RoW) भरपाई प्रश्न मार्गदर्शिका',
    compensationIntro:
      'सार्वजनिक रस्त्यावरील नियमित छाटणी आणि जमीन/पीक/खाजगी झाडांवर परिणाम करणाऱ्या पारेषण कॉरिडॉर (66 kV+) कामांचे भरपाई नियम वेगळे असतात.',
    compFocusDamageSheet:
      'वीज कंपनी किंवा जिल्हाधिकारी कार्यालयाकडून झाडांची संख्या, प्रजाती व नुकसान दाखवणारी लेखी मूल्यमापन पत्रिका मागवा.',
    compFocusBasis:
      'नवीनतम ऊर्जा मंत्रालय (MoP) RoW मार्गदर्शक तत्त्वे (06 ऑक्टोबर 2026 रोजी अद्यतनित) आणि राज्य शासनाचे स्वीकृती आदेश (बाजार दर विरुद्ध रेडी रेकनर) तपासा.',
    compFocusMop2026Rates:
      'ऑक्टोबर 2026 MoP मार्गदर्शक तत्त्वांनुसार >=66 kV टॉवर आधारित ISTS वाहिन्यांसाठी टॉवर तळावर जमीन मूल्याच्या 200% आणि RoW कॉरिडॉरसाठी 30% (ग्रामीण), 45% (नगरपालिका/नागरी नियोजन) किंवा 60% (महानगरपालिका/महानगर) दर दिले जातात — पीक व वृक्ष नुकसानीव्यतिरिक्त. बाजार दर समिती निर्णयावरील अपीलास 30 दिवसांची मुदत असते व सुरक्षित कामास संमती देणे आवश्यक असते.',
    compFocusForum:
      'इंडियन टेलीग्राफ कायदा 1885 चे कलम 16(3) (वीज कायदा 2003 कलम 164 व दूरसंचार कायदा 2023 कलम 60(3) द्वारे अबाधित) अंतर्गत भरपाई वाद सामान्यतः जिल्हा न्यायाधीश / जिल्हाधिकारी मंचावर सोडवले जातात. सक्षम कायदेशीर सल्ल्याद्वारे खात्री करा.',
    compFocusPublicCorridorNote:
      'महापालिका जागेवरील नियमित फांद्या छाटणीसाठी सामान्यतः भरपाई लागू नसते जोपर्यंत खाजगी पीक, बांधकाम किंवा झाडांना नुकसान होत नाही.',
    checklistHeading: '5. चेकलिस्ट: कागदपत्रे मागवा किंवा विसंगती कळवा',
    checklistIntro:
      'अपूर्ण नोंदी मागवण्यासाठी किंवा प्रसिद्ध सूचनेशी विसंगत काम कळवण्यासाठी या चेकलिस्टचा वापर करा.',
    checklistRequestTitle: 'मागवावयाची कागदपत्रे',
    checklistReportTitle: 'विसंगती तक्रारीसाठी तयारी',
    checklistRecommendedTag: 'या प्रकरणासाठी शिफारस केलेले',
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
    checklistStatusSuffix: 'मुद्दे तपासले. ही माहिती केवळ पेज मेमोरीमध्ये राहते.',
    resetChecklistBtn: 'चेकलिस्ट रीसेट करा',
    trackerHeading: '6. वीज कंपनी व स्थानिक प्राधिकरणाचे प्रतिसाद स्वतंत्र ट्रॅक करा',
    trackerIntro:
      'वीज कंपनी आणि वृक्ष/स्थानिक प्राधिकरणाची जबाबदारी व कालमर्यादा वेगळी असते. दोघांच्या नोंदी खाली स्वतंत्र तक्त्यांमध्ये ठेवा.',
    trackerSampleNote:
      'सुरुवातीच्या ओळी केवळ सरावासाठी काल्पनिक उदाहरणे आहेत; तुमच्या खऱ्या नोंदी जोडा, बदला किंवा काढा (केवळ पेज मेमोरीमध्ये).',
    utilityTrackerTitle: 'वीज कंपनी / वितरण / पारेषण प्रतिसाद',
    authorityTrackerTitle: 'सक्षम स्थानिक / वृक्ष प्राधिकरण प्रतिसाद',
    trackerScrollAriaSuffix: 'प्रतिसाद ट्रॅकिंग तक्ता',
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
    trackerActionLabel: 'कृती',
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
    summaryIssueDate: 'सूचना जारी तारीख',
    summaryProposedDate: 'प्रस्तावित तारीख',
    summaryActualDate: 'सुधारित / पाहिलेली तारीख',
    summaryReason: 'नमूद कारण (लपवलेले)',
    summaryAuthStatus: 'परवानगी स्थिती',
    summarySafetyNote: 'सुरक्षा सूचना',
    summaryFlagsCount: 'स्पष्टीकरणासाठी मुद्दे',
    summaryChecklistChecked: 'पूर्ण झालेले चेकलिस्ट मुद्दे',
    summaryUtilityResponses: 'वीज कंपनी नोंदी',
    summaryAuthorityResponses: 'स्थानिक प्राधिकरण नोंदी',
    notSpecified: 'नमूद नाही',
  },
};
