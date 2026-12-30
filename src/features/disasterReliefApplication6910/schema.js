/**
 * @file schema.js
 * @description Domain schemas, constants, tier comparison data, freshness thresholds,
 * and validation helpers for Issue #6910: Disaster Relief Application and Multi-Agency
 * Benefit Coordination.
 */

export const ISSUE_NUMBER = '6910';
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_VERSION = '2026.12.30-1';
export const STORAGE_KEY = 'chs_disaster_relief_6910_v1';
export const CATALOG_VERIFIED_BASELINE = '2026-12-30';

export const OUT_OF_SCOPE_NOTICE =
  'Information and navigation aid only. Civic Help Setu is not a government service, disaster relief authority, legal determination, emergency dispatch system, or guarantee of eligibility, approval, disbursement, or outcome. Verify active orders, deadlines, and claim statuses directly on linked official government portals.';

export const EMERGENCY_NOTICE =
  'For immediate life-safety emergencies, contact official emergency services (112) or follow live official CAP alerts on Sachet (sachet.ndma.gov.in). Civic Help Setu does not dispatch rescue, medical, or relief teams.';

export const FRESHNESS_STATUSES = Object.freeze([
  'verified',
  'aging',
  'outdated',
  'conflicting',
  'unavailable',
  'partial',
  'out_of_scope',
  'unverified',
]);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  district_notice: Object.freeze({ agingDays: 14, outdatedDays: 30 }),
  alert_portal: Object.freeze({ agingDays: 30, outdatedDays: 60 }),
  disbursement_portal: Object.freeze({ agingDays: 30, outdatedDays: 60 }),
  state_sdma: Object.freeze({ agingDays: 45, outdatedDays: 90 }),
  benefit_portal: Object.freeze({ agingDays: 45, outdatedDays: 90 }),
  local_body_desk: Object.freeze({ agingDays: 30, outdatedDays: 60 }),
  grievance_portal: Object.freeze({ agingDays: 60, outdatedDays: 120 }),
  scientific_warning: Object.freeze({ agingDays: 45, outdatedDays: 90 }),
  banking_regulator: Object.freeze({ agingDays: 90, outdatedDays: 180 }),
  legal_aid_portal: Object.freeze({ agingDays: 90, outdatedDays: 180 }),
  statutory_framework: Object.freeze({ agingDays: 120, outdatedDays: 240 }),
});

export const AUTHORITY_TIERS = Object.freeze([
  { id: 'central', label: 'Central / National' },
  { id: 'state', label: 'State / UT' },
  { id: 'district', label: 'District' },
  { id: 'local', label: 'Local Body / Field' },
]);

export const TIER_COMPARISON_MATRIX = Object.freeze([
  {
    tier: 'central',
    level: 'Central / National',
    typicalAuthority: 'MHA (DM Division), NDMA, NDRF, IMD/CWC/INCOIS, line ministries',
    coreRole: 'Indicative SDRF/NDRF norm ceilings, statutory framework, early warnings, central schemes (PMFBY, PMAY, PM-JAY, NFSA, e-Shram), CPGRAMS, PFMS',
    sanctionsHouseholdClaim: 'No for SDRF (central schemes follow respective ministry/insurer rules)',
    typicalChannel: 'Official ministry/regulator portals (HTTPS) & CAP alert feeds',
    variationNote: 'DM (Amendment) Act, 2025 Sec. 41A UDMA rollout differs across states; Delhi NCT and Chandigarh are excluded.',
  },
  {
    tier: 'state',
    level: 'State / UT',
    typicalAuthority: 'SDMA, Relief Commissioner / Revenue & DM Department',
    coreRole: 'Event notifications, state-specific relief orders and top-ups, panchnama circulars, state grievance portals, treasury disbursement rules',
    sanctionsHouseholdClaim: 'Sets state sanction rules & releases funds via treasury',
    typicalChannel: 'State SDMA / Revenue portals & published Government Orders (GOs)',
    variationNote: 'Coverage varies: some states host claim tracking (e.g., UP Rahat), others post preparedness only (e.g., BSDMA), and MPSDMA HTTPS could not be confirmed.',
  },
  {
    tier: 'district',
    level: 'District',
    typicalAuthority: 'District Collector / District Magistrate / DDMA / SDM / Tahsildar',
    coreRole: 'Local disaster notification, camp schedules, damage survey supervision, claim scrutiny, sanction orders, duplicate checks, first administrative review',
    sanctionsHouseholdClaim: 'Yes — primary sanctioning authority for most SDRF household claims',
    typicalChannel: 'District Collectorate / SDM / Tahsil relief branches & local NIC notices',
    variationNote: 'Live event orders, deadlines, and camp lists change per disaster and are not centrally indexed here.',
  },
  {
    tier: 'local',
    level: 'Local Body / Field',
    typicalAuthority: 'Ward/ULB/UDMA Desk (urban), Gram Panchayat/BDO/Patwari/Lekhpal (rural), Cantonment/UT desk',
    coreRole: 'Evacuation shelter logs, preliminary household listing, onsite panchnama field inspection, forwarding packets to Tahsil/District office',
    sanctionsHouseholdClaim: 'No — field verification & forwarding only',
    typicalChannel: 'In-person ward/village relief desks, camp registers, and assisted CSC kiosks',
    variationNote: 'Local bodies cannot approve final SDRF disbursements or waive state documentary rules.',
  },
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  {
    id: 'urban_municipal',
    label: 'Urban Local Body (Municipal Corp. / Municipality / Ward Office)',
    fieldDesk: 'Ward Officer / Municipal Relief Cell / UDMA Coordination Desk',
    scopeNote:
      'Coordinates evacuation shelters, urban drainage/safety logs, and preliminary resident verification. Final ex-gratia or SDRF fund sanction generally rests with the District Collector / Revenue Department.',
  },
  {
    id: 'rural_panchayat',
    label: 'Rural Local Body (Gram Panchayat / Block / Village Revenue)',
    fieldDesk: 'Gram Panchayat Secretary / BDO / Patwari / Lekhpal / Village Revenue Officer',
    scopeNote:
      'Supports preliminary damage listing, panchnama field inspection, and forwarding household lists to the Tahsil / District office. Local bodies do not directly sanction or disburse SDRF funds.',
  },
  {
    id: 'cantonment_ut',
    label: 'Cantonment / Union Territory Administration',
    fieldDesk: 'Cantonment Board / UT Sub-Divisional Relief Desk / DDMA Office',
    scopeNote:
      'Follows UT or Cantonment-specific administrative orders alongside MHA/NDMA frameworks. Note that Section 41A UDMA provisions under the 2025 Amendment Act exclude Delhi NCT and Chandigarh.',
  },
]);

export const HAZARD_TYPES = Object.freeze([
  { id: 'flood_cloudburst', label: 'Flood / Cloudburst / Flash Flood' },
  { id: 'cyclone_storm', label: 'Cyclone / Storm Surge / Heavy Winds' },
  { id: 'landslide_avalanche', label: 'Landslide / Mudslide / Avalanche' },
  { id: 'earthquake', label: 'Earthquake / Structural Collapse' },
  { id: 'drought_hail', label: 'Drought / Hailstorm / Unseasonal Rain' },
  { id: 'heatwave_coldwave', label: 'Severe Heatwave / Cold Wave' },
  { id: 'fire_lightning', label: 'Lightning / Wildfire / Notified Local Hazard' },
]);

export const LOSS_CATEGORIES = Object.freeze([
  {
    id: 'ex_gratia_injury',
    label: 'Ex-gratia (bereavement) / disability / hospitalization',
    description: 'Life loss, permanent disability, or grievous injury requiring hospital admission.',
  },
  {
    id: 'house_shelter',
    label: 'House damage / shelter displacement',
    description: 'Fully or partially damaged dwelling, washed-away structure, or temporary camp stay.',
  },
  {
    id: 'crop_agri',
    label: 'Crop / agricultural / horticulture loss',
    description: 'Standing crop damage, sand casting, land erosion, or insured crop loss.',
  },
  {
    id: 'livelihood_worker',
    label: 'Livelihood / livestock / tools / unorganized worker loss',
    description: 'Artisan tools, fishing boats/nets, micro-business stock, or cattle/poultry loss.',
  },
  {
    id: 'household_food',
    label: 'Immediate rations / clothing / utensils / gratuitous relief',
    description: 'Essential household items washed away, displaced family rations, or temporary subsistence.',
  },
  {
    id: 'docs_banking',
    label: 'Lost identity/bank documents or failed DBT payment',
    description: 'Damaged ID proofs, passbooks, land records, or returned/pending relief DBT transfer.',
  },
]);

export const CLAIM_STAGES = Object.freeze([
  { id: 'immediate_safety', label: '1. Immediate life safety & alert verification' },
  { id: 'notification_check', label: '2. Official disaster notification & desk check' },
  { id: 'field_survey', label: '3. Field verification / panchnama / damage survey' },
  { id: 'application_packet', label: '4. Multi-agency application & non-duplication packet' },
  { id: 'scrutiny_status', label: '5. Acknowledgement, scrutiny & sanction status' },
  { id: 'dbt_reconciliation', label: '6. DBT disbursement & PFMS/bank reconciliation' },
  { id: 'escalation_appeal', label: '7. Appeal, grievance & free legal aid escalation' },
]);

export const HOUSEHOLD_FLAGS = Object.freeze([
  {
    id: 'tenant_non_titleholder',
    label: 'Tenant, sharecropper, or informal dwelling resident (no land title in name)',
  },
  {
    id: 'migrant_displaced',
    label: 'Inter-state migrant or displaced across district/state lines',
  },
  {
    id: 'crop_insured_pmfby',
    label: 'Crop enrolled under PMFBY / loanee insurance scheme',
  },
  {
    id: 'unorganized_worker',
    label: 'Registered (or eligible) unorganized / gig / construction worker',
  },
  {
    id: 'pwd_elderly',
    label: 'Person with disability, older adult, or homebound household member',
  },
  {
    id: 'documents_lost',
    label: 'Key ID, bank passbook, or property records lost/damaged in the disaster',
  },
]);

export const DECISION_OPTIONS = Object.freeze({
  disasterNotified: Object.freeze([
    { id: 'yes', label: 'Yes — officially notified by State/District' },
    { id: 'no', label: 'No — not listed as notified yet' },
    { id: 'unsure', label: 'Unsure — need to check official notice' },
  ]),
  surveyCompleted: Object.freeze([
    { id: 'yes', label: 'Yes — panchnama/survey done with receipt or log' },
    { id: 'no', label: 'No — waiting for or missed field survey' },
    { id: 'disputed', label: 'Done, but damage category/listing looks wrong' },
  ]),
  priorBenefitFiled: Object.freeze([
    { id: 'none', label: 'No — no other claim filed yet' },
    { id: 'yes', label: 'Yes — already filed with another scheme/insurer' },
    { id: 'unsure', label: 'Unsure — checking household or insurer filing' },
  ]),
  dbtIssue: Object.freeze([
    { id: 'none', label: 'Not at payment stage yet' },
    { id: 'pending', label: 'Sanctioned/pending at Treasury or PFMS' },
    { id: 'failed', label: 'Payment failed, returned, or account mismatch' },
  ]),
});

export const STATE_PROFILES = Object.freeze([
  { code: 'OD', name: 'Odisha', udmaNote: 'OSDMA and Revenue & DM Department coordinate relief; Section 41A UDMA provisions apply to municipal corporation cities subject to state notification.' },
  { code: 'KL', name: 'Kerala', udmaNote: 'KSDMA coordinates with District Disaster Management Authorities and Local Self-Government Institutions.' },
  { code: 'AS', name: 'Assam', udmaNote: 'ASDMA publishes flood bulletins and coordinates relief orders with Circle Offices and District Administrations.' },
  { code: 'GJ', name: 'Gujarat', udmaNote: 'GSDMA and Revenue Department coordinate state relief; verify separate state vs. SDRF package orders.' },
  { code: 'UP', name: 'Uttar Pradesh', udmaNote: 'Office of the Relief Commissioner (UP Rahat) coordinates relief tracking with Tehsil/Lekhpal verification.' },
  { code: 'BR', name: 'Bihar', udmaNote: 'BSDMA provides policy/preparedness guidance while Disaster Management Department & District Collectors execute relief disbursement.' },
  { code: 'MH', name: 'Maharashtra', udmaNote: 'MSDMA and Relief & Rehabilitation / District Collector offices coordinate panchnama surveys and state-level assistance orders.' },
  { code: 'TN', name: 'Tamil Nadu', udmaNote: 'Revenue Administration & Disaster Management / TNSDMA coordinate relief alongside TN-SMART early-warning portals.' },
  { code: 'RJ', name: 'Rajasthan', udmaNote: 'Disaster Management, Relief & Civil Defence Department oversees relief claims with District Collector and Tehsil desks.' },
  { code: 'WB', name: 'West Bengal', udmaNote: 'Department of Disaster Management & Civil Defence coordinates with District Magistrates, BDOs, and Municipalities.' },
  { code: 'DL', name: 'Delhi (NCT)', udmaNote: 'Explicitly excluded from Section 41A Urban Disaster Management Authority (UDMA) creation under the DM (Amendment) Act, 2025; DDMA remains the nodal authority.' },
  { code: 'KA', name: 'Karnataka', udmaNote: 'KSNDMC provides hazard monitoring; Revenue Department & DDMAs handle relief surveys and claim approvals.' },
  { code: 'AP', name: 'Andhra Pradesh', udmaNote: 'APSDMA coordinates early warning and response with District Collectors and Ward/Village Secretariats.' },
  { code: 'UK', name: 'Uttarakhand', udmaNote: 'USDMA coordinates mountain hazard response with District Magistrates, SDM, and Patwari circles.' },
  { code: 'HP', name: 'Himachal Pradesh', udmaNote: 'HPSDMA coordinates landslide/flash-flood relief orders with Deputy Commissioners and Revenue field staff.' },
  { code: 'MP', name: 'Madhya Pradesh', udmaNote: 'MPSDMA HTTPS portal status could not be confirmed automatically; check District Collector / state revenue notices manually.' },
  { code: 'CG', name: 'Chhattisgarh', udmaNote: 'CGSDMA and Revenue & Disaster Management coordinate district relief and damage assessment orders.' },
  { code: 'PB', name: 'Punjab', udmaNote: 'Department of Revenue, Rehabilitation and Disaster Management handles relief policy alongside District Collectors.' },
  { code: 'TS', name: 'Telangana', udmaNote: 'Disaster Response and Fire Services Department leads emergency response; Revenue/District Administration handles compensation.' },
  { code: 'JH', name: 'Jharkhand', udmaNote: 'Department of Home, Jail & Disaster Management handles state framework; dedicated DM portal link requires manual verification.' },
  { code: 'OTHER', name: 'Other State / Union Territory', udmaNote: 'Fallback guidance using national NDMA/MHA frameworks. Verify your specific State/UT SDMA and District Collector order before filing.' },
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'broken_or_moved_url', label: 'Broken, redirected, or moved official URL' },
  { id: 'outdated_rule_version', label: 'Outdated rule, norm cycle, or government order' },
  { id: 'conflicting_guidance', label: 'Conflicting instructions between agencies/levels' },
  { id: 'wrong_authority_mapping', label: 'Wrong issuing authority or geography mapping' },
  { id: 'missing_local_desk', label: 'Missing state/district/local-body portal or desk' },
  { id: 'accessibility_issue', label: 'Accessibility, language, or clarity issue' },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    id: 'not_indexed_local',
    code: 'Not found / No online entry',
    stage: 'notification_check',
    category: 'intake',
    meaning:
      'Many district relief applications, camp registers, and offline panchnama sheets are logged in physical registers or batch-uploaded days after an event.',
    nextSafeAction:
      'Confirm receipt number format with the Ward/Block/Tahsil relief desk and keep a dated copy of your signed acknowledgement without sharing personal IDs publicly.',
    escalationHint: 'If unrecorded beyond the local notice window, write to the SDM / District Relief Branch citing submission date.',
  },
  {
    id: 'pending_panchnama',
    code: 'Pending field verification / Panchnama',
    stage: 'field_survey',
    category: 'survey',
    meaning:
      'The application is waiting for a Revenue Inspector, Patwari/Lekhpal, agriculture officer, or municipal engineer to verify damage onsite.',
    nextSafeAction:
      'Ask when the joint survey team will visit your ward/village and keep general site photos (without bystanders or ID cards visible) and utility/lease proof ready.',
    escalationHint: 'Request a written inspection acknowledgement if skipped during the initial survey round.',
  },
  {
    id: 'survey_discrepancy',
    code: 'Survey discrepancy / Lower damage category',
    stage: 'field_survey',
    category: 'survey',
    meaning:
      'Recorded damage tier (e.g., partial vs. fully damaged) or affected area differs from what occurred, which can alter which scheme or norm applies.',
    nextSafeAction:
      'Do not alter official sheets. Submit a factual re-verification request through the Tahsildar/SDM office attaching objective dated photos and prior notice references.',
    escalationHint: 'Escalate to the District Collector / DDMA grievance cell if re-inspection is not scheduled within the notified period.',
  },
  {
    id: 'returned_missing_doc',
    code: 'Returned / Defective (Missing document)',
    stage: 'application_packet',
    category: 'documents',
    meaning:
      'Scrutiny paused because a required certificate, affidavit, bank proof, death/medical summary, or joint-owner consent was absent or unreadable.',
    nextSafeAction:
      'Ask for the written defect list (memo). If records were lost in the disaster, request the official alternative route (camp certificate, DigiLocker copy, or Revenue attestation).',
    escalationHint: 'Use the State Public Grievance portal or District Legal Services Authority (DLSA) if an unavailable document is demanded without offering notified alternatives.',
  },
  {
    id: 'duplicate_check_hold',
    code: 'Hold — Duplicate or multi-agency overlap check',
    stage: 'scrutiny_status',
    category: 'coordination',
    meaning:
      'Officials are checking whether another household member applied or whether overlapping assistance (e.g., SDRF vs. PMFBY, or SDRF vs. PM-JAY) has already been claimed.',
    nextSafeAction:
      'Clarify which distinct loss component each application covers and provide written confirmation of prior receipts/non-receipts (exclude raw account numbers in open notes).',
    escalationHint: 'Ask the District Relief Officer for a written coordination note citing the applicable SDRF/state rule version.',
  },
  {
    id: 'sent_treasury_pfms',
    code: 'Sanctioned — Sent to Treasury / PFMS',
    stage: 'dbt_reconciliation',
    category: 'disbursement',
    meaning:
      'The competent authority approved a sanction order and pushed the payment file toward the state treasury or Public Financial Management System (PFMS) for batch release.',
    nextSafeAction:
      'Verify sanction order date and check only on official treasury/PFMS portals (pfms.nic.in). Batch clearing times vary by state budget window and bank clearing.',
    escalationHint: 'If stuck past the state order timeline, file a grievance citing the sanction order date and masked reference.',
  },
  {
    id: 'dbt_failed_inactive',
    code: 'DBT Failed / Account inactive / Name mismatch',
    stage: 'dbt_reconciliation',
    category: 'disbursement',
    meaning:
      'The bank rejected the electronic credit due to a dormant account, IFSC/branch merger, closed account, name spelling mismatch, or DBT-mapping issue.',
    nextSafeAction:
      'Request the exact rejection reason code from the sanctioning office and update bank details directly with your branch and the official relief office — never share OTPs or PINs.',
    escalationHint: 'For unresolved bank-side errors after 30 days of written bank complaint, consider the RBI Integrated Ombudsman (cms.rbi.org.in).',
  },
  {
    id: 'rejected_partial',
    code: 'Rejected or partially approved',
    stage: 'escalation_appeal',
    category: 'appeal',
    meaning:
      'The authority closed the claim or reduced assistance citing eligibility criteria, non-notified event scope, late filing, or norm ceilings.',
    nextSafeAction:
      'Obtain the written speaking order specifying the clause and notice version relied upon. Compare it against the active state/central order before deciding on review or appeal.',
    escalationHint: 'Follow the ordered escalation ladder (SDM/Collector -> State Relief Commissioner/SDMA -> CPGRAMS for central schemes) and consult NALSA/DLSA for free legal aid.',
  },
]);

export const DEFAULT_GUIDE_INPUT = Object.freeze({
  stateCode: 'OD',
  localBodyType: 'rural_panchayat',
  hazardType: 'flood_cloudburst',
  lossCategories: Object.freeze(['house_shelter', 'household_food']),
  claimStage: 'notification_check',
  householdFlags: Object.freeze([]),
  disasterNotified: 'unsure',
  surveyCompleted: 'no',
  priorBenefitFiled: 'none',
  dbtIssue: 'none',
});

const VALID_STATE_CODES = new Set(STATE_PROFILES.map((s) => s.code));
const VALID_LOCAL_BODY_TYPES = new Set(LOCAL_BODY_TYPES.map((l) => l.id));
const VALID_HAZARD_TYPES = new Set(HAZARD_TYPES.map((h) => h.id));
const VALID_LOSS_CATEGORIES = new Set(LOSS_CATEGORIES.map((c) => c.id));
const VALID_CLAIM_STAGES = new Set(CLAIM_STAGES.map((s) => s.id));
const VALID_HOUSEHOLD_FLAGS = new Set(HOUSEHOLD_FLAGS.map((f) => f.id));
const VALID_CORRECTION_CATEGORIES = new Set(CORRECTION_CATEGORIES.map((c) => c.id));
const VALID_NOTIFIED = new Set(DECISION_OPTIONS.disasterNotified.map((o) => o.id));
const VALID_SURVEY = new Set(DECISION_OPTIONS.surveyCompleted.map((o) => o.id));
const VALID_PRIOR_BENEFIT = new Set(DECISION_OPTIONS.priorBenefitFiled.map((o) => o.id));
const VALID_DBT = new Set(DECISION_OPTIONS.dbtIssue.map((o) => o.id));

/**
 * Validates strict YYYY-MM-DD calendar dates (rejecting impossible dates like 2026-02-30).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates and normalizes guided workflow inputs, returning structured errors when invalid.
 * @param {Record<string, unknown>} rawInput
 */
export function validateGuideInput(rawInput = {}) {
  const errors = {};
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};

  const stateCode = typeof input.stateCode === 'string' && VALID_STATE_CODES.has(input.stateCode)
    ? input.stateCode
    : '';
  if (!stateCode) errors.stateCode = 'Select a valid State or Union Territory.';

  const localBodyType = typeof input.localBodyType === 'string' && VALID_LOCAL_BODY_TYPES.has(input.localBodyType)
    ? input.localBodyType
    : '';
  if (!localBodyType) errors.localBodyType = 'Select a local body type.';

  const hazardType = typeof input.hazardType === 'string' && VALID_HAZARD_TYPES.has(input.hazardType)
    ? input.hazardType
    : '';
  if (!hazardType) errors.hazardType = 'Select a hazard type.';

  const claimStage = typeof input.claimStage === 'string' && VALID_CLAIM_STAGES.has(input.claimStage)
    ? input.claimStage
    : '';
  if (!claimStage) errors.claimStage = 'Select your current stage.';

  const rawLosses = Array.isArray(input.lossCategories) ? input.lossCategories : [];
  const lossCategories = [...new Set(rawLosses.filter((id) => VALID_LOSS_CATEGORIES.has(id)))];
  if (lossCategories.length === 0) {
    errors.lossCategories = 'Select at least one impact or benefit category.';
  }

  const rawFlags = Array.isArray(input.householdFlags) ? input.householdFlags : [];
  const householdFlags = [...new Set(rawFlags.filter((id) => VALID_HOUSEHOLD_FLAGS.has(id)))];

  const disasterNotified = VALID_NOTIFIED.has(input.disasterNotified)
    ? input.disasterNotified
    : 'unsure';
  const surveyCompleted = VALID_SURVEY.has(input.surveyCompleted)
    ? input.surveyCompleted
    : 'no';
  const priorBenefitFiled = VALID_PRIOR_BENEFIT.has(input.priorBenefitFiled)
    ? input.priorBenefitFiled
    : 'none';
  const dbtIssue = VALID_DBT.has(input.dbtIssue) ? input.dbtIssue : 'none';

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      stateCode: stateCode || DEFAULT_GUIDE_INPUT.stateCode,
      localBodyType: localBodyType || DEFAULT_GUIDE_INPUT.localBodyType,
      hazardType: hazardType || DEFAULT_GUIDE_INPUT.hazardType,
      lossCategories: lossCategories.length > 0 ? lossCategories : [...DEFAULT_GUIDE_INPUT.lossCategories],
      claimStage: claimStage || DEFAULT_GUIDE_INPUT.claimStage,
      householdFlags,
      disasterNotified,
      surveyCompleted,
      priorBenefitFiled,
      dbtIssue,
    },
  };
}

/**
 * Validates the local correction-report draft form.
 * @param {Record<string, unknown>} rawDraft
 * @param {Set<string>} validSourceIds
 */
export function validateCorrectionDraftInput(rawDraft = {}, validSourceIds = new Set()) {
  const errors = {};
  const draft = rawDraft && typeof rawDraft === 'object' ? rawDraft : {};

  const sourceId = typeof draft.sourceId === 'string' ? draft.sourceId.trim() : '';
  if (!sourceId || (validSourceIds.size > 0 && !validSourceIds.has(sourceId))) {
    errors.sourceId = 'Choose a valid source entry from the catalog.';
  }

  const category = typeof draft.category === 'string' ? draft.category.trim() : '';
  if (!VALID_CORRECTION_CATEGORIES.has(category)) {
    errors.category = 'Choose an issue category.';
  }

  const description = typeof draft.description === 'string' ? draft.description.trim() : '';
  if (description.length < 15) {
    errors.description = 'Describe what needs correction (at least 15 characters, no personal data).';
  } else if (description.length > 1500) {
    errors.description = 'Keep the description under 1,500 characters.';
  }

  const observedDate = typeof draft.observedDate === 'string' ? draft.observedDate.trim() : '';
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.observedDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }

  const officialReferenceUrl =
    typeof draft.officialReferenceUrl === 'string' ? draft.officialReferenceUrl.trim() : '';

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      sourceId,
      category,
      description,
      observedDate,
      officialReferenceUrl,
    },
  };
}
