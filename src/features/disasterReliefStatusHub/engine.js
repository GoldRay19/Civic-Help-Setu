import { inspectStringForPII } from '../../services/piiLeakageGuardService';
import { sanitizePlainText } from '../../utils/safeContent';
import {
  COMPENSATION_CHANNELS,
  DISTRICT_OPTIONS,
  SOURCE_RECORDS,
  findSourceByOrderRef,
  getApplicableSources,
  getDistrictMeta,
  getPrimaryAuthorityOrder,
  getSourceFreshness,
  getSupersededOrderReferences,
  isValidIsoDate,
  todayIso,
} from './catalog';

export const DRAFT_SCHEMA_VERSION = 1;
export const ALLOW_COMPENSATION_CALCULATION = false;
export const ALLOW_ELIGIBILITY_DETERMINATION = false;
export const ALLOW_PAYOUT_PROMISE = false;

export const INCIDENT_PATHWAYS = [
  {
    id: 'flood',
    label: 'Flood / Inundation',
    summary: 'Waterlogging, riverine flood, flash flood, or embankment breach affecting household, livelihood, or crops.',
  },
  {
    id: 'fire',
    label: 'Fire / Structural Burn',
    summary: 'Domestic, settlement, shop/livelihood, or rural fire incident causing loss or structural damage.',
  },
  {
    id: 'storm',
    label: 'Storm / Cyclone / High Wind',
    summary: 'Cyclone, hailstorm, gale, lightning, or severe squall damaging dwellings, roofs, or standing crops.',
  },
  {
    id: 'crop_damage',
    label: 'Crop / Agricultural Damage',
    summary: 'Standing crop loss, siltation, or harvest-stage damage tracked across relief and/or crop insurance channels.',
  },
  {
    id: 'dwelling_damage',
    label: 'Dwelling / Housing Damage',
    summary: 'Partial, severe, or total damage to a residential structure requiring spot survey and occupancy/ownership records.',
  },
];

export const SURVEY_STAGES = [
  { id: 'not_requested', label: 'Not yet requested' },
  { id: 'requested', label: 'Inspection requested (awaiting visit)' },
  { id: 'scheduled', label: 'Survey visit scheduled' },
  { id: 'completed', label: 'Survey / inspection completed' },
  { id: 'disputed', label: 'Survey report disputed / re-inspection requested' },
  { id: 'unavailable', label: 'Unknown / no written update yet' },
];

export const DAMAGE_SEVERITY_OPTIONS = [
  { id: 'not_assessed', label: 'Not recorded / awaiting assessment' },
  { id: 'minor', label: 'Minor / partial' },
  { id: 'moderate', label: 'Moderate / substantial' },
  { id: 'severe', label: 'Severe / major' },
  { id: 'total', label: 'Total loss / fully damaged' },
];

export const APPLICATION_STATUS_OPTIONS = [
  { id: 'draft', label: 'Draft — not submitted yet' },
  { id: 'submitted', label: 'Submitted (acknowledgement held)' },
  { id: 'under_verification', label: 'Under document / survey verification' },
  { id: 'deficiency_notice', label: 'Correction / deficiency notice issued' },
  { id: 'approved_pending_order', label: 'Approved / pending written order' },
  { id: 'closed_rejected', label: 'Rejected / closed (appeal check needed)' },
];

export const DOCUMENT_STATUS_OPTIONS = [
  { id: 'missing', label: 'Missing' },
  { id: 'have', label: 'Have copy' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'needs_correction', label: 'Needs correction' },
  { id: 'inconsistent', label: 'Inconsistent with record' },
  { id: 'not_applicable', label: 'Not applicable' },
];

export const OWNERSHIP_SHARE_STATES = [
  { id: 'not_applicable', label: 'Single applicant / not applicable' },
  { id: 'consistent', label: 'Ownership / tenancy shares match records' },
  { id: 'mismatch', label: 'Names or shares differ across records' },
  { id: 'unclear', label: 'Pending confirmation from authority' },
];

export const CO_APPLICANT_CONSENT_STATES = [
  { id: 'not_applicable', label: 'Single applicant' },
  { id: 'all_confirmed', label: 'Written confirmation from all co-applicants' },
  { id: 'pending', label: 'Some co-applicant confirmations pending' },
  { id: 'disputed', label: 'Dispute or unreachable co-applicant' },
];

export const DOCUMENT_CATALOG = {
  event_notification_copy: {
    id: 'event_notification_copy',
    label: 'District disaster notification / GO reference',
    detail: 'Confirm the event date, affected area, and operative order reference number.',
    required: true,
  },
  application_acknowledgement: {
    id: 'application_acknowledgement',
    label: 'Application submission receipt / acknowledgement',
    detail: 'Keep the official portal/office reference number and date (do not store passwords or OTPs).',
    required: true,
  },
  incident_date_proof: {
    id: 'incident_date_proof',
    label: 'Incident date & location record',
    detail: 'Dated notes, local authority intimation, weather alert reference, or witness record.',
    required: true,
  },
  occupancy_or_address_record: {
    id: 'occupancy_or_address_record',
    label: 'Occupancy, tenancy, or local residence record',
    detail: 'Record showing household residence or occupancy status (keep numbers redacted locally).',
    required: true,
  },
  damage_photo_log: {
    id: 'damage_photo_log',
    label: 'Dated damage photo checklist log',
    detail: 'Note that photos exist offline with dates — do not upload unredacted household photos here.',
    required: true,
  },
  survey_acknowledgement: {
    id: 'survey_acknowledgement',
    label: 'Spot survey / panchnama / inspection acknowledgement',
    detail: 'Written slip or reference confirming officer inspection date, category, and finding.',
    required: true,
  },
  fire_incident_report: {
    id: 'fire_incident_report',
    label: 'Fire service / police / local authority incident memo',
    detail: 'Official memo confirming fire event date, cause category, and premises affected.',
    required: true,
  },
  weather_alert_note: {
    id: 'weather_alert_note',
    label: 'Storm / cyclone / wind advisory reference',
    detail: 'Local bulletin or SACHET/IMD alert reference matching the incident window.',
    required: true,
  },
  land_holding_record: {
    id: 'land_holding_record',
    label: 'Landholding / cultivation / tenancy record',
    detail: 'Latest revenue/khatauni/cultivation extract confirming affected survey/plot area (reference only).',
    required: true,
  },
  crop_loss_intimation: {
    id: 'crop_loss_intimation',
    label: 'Crop loss intimation acknowledgement',
    detail: 'Proof of notifying the agriculture office, bank/CSC, or insurer within the notified window.',
    required: true,
  },
  dwelling_ownership_or_rent: {
    id: 'dwelling_ownership_or_rent',
    label: 'Dwelling ownership, allotment, or tenancy document',
    detail: 'Title, allotment, municipal tax receipt, or rental record linking applicant to the unit.',
    required: true,
  },
  structural_damage_notes: {
    id: 'structural_damage_notes',
    label: 'Structural damage description (rooms/roof/walls)',
    detail: 'Plain-language comparison between reported damage and spot survey description.',
    required: true,
  },
  joint_applicant_consent: {
    id: 'joint_applicant_consent',
    label: 'Joint applicant / co-owner written consent',
    detail: 'Signed authorization from all listed co-owners, co-tenants, or joint cultivators.',
    required: true,
  },
  heirship_or_succession_note: {
    id: 'heirship_or_succession_note',
    label: 'Heirship / succession record (if owner deceased)',
    detail: 'Required where joint applicants claim on behalf of a deceased recorded owner.',
    required: false,
  },
  insurance_policy_copy: {
    id: 'insurance_policy_copy',
    label: 'Insurance policy / enrolment summary (redacted)',
    detail: 'Policy type and insurer reference only — keep separate from government relief paperwork.',
    required: true,
  },
  insurance_disclosure_note: {
    id: 'insurance_disclosure_note',
    label: 'Separate channel disclosure note (relief vs insurance)',
    detail: 'Record whether an insurance claim is also filed so relief and insurance tracks stay clearly separated.',
    required: true,
  },
  written_deficiency_reply: {
    id: 'written_deficiency_reply',
    label: 'Written correction / deficiency response',
    detail: 'Point-by-point written reply tied to the exact notice reference and revised scheme order.',
    required: false,
  },
  flood_depth_context: {
    id: 'flood_depth_context',
    label: 'Water-level / inundation duration record',
    detail: 'Local water-mark note, date inundation began/receded, and whether household items were affected.',
    required: true,
  },
  non_sensitive_payout_readiness: {
    id: 'non_sensitive_payout_readiness',
    label: 'Verified authority payment-channel check (outside app)',
    detail: 'Confirm directly at the official office whether passbook/DBT verification is required. Never enter account numbers, IFSC, UPI, or OTPs here.',
    required: false,
  },
  relief_camp_or_ward_slip: {
    id: 'relief_camp_or_ward_slip',
    label: 'Immediate relief camp / ward distribution slip',
    detail: 'Reference slip or camp register note if emergency shelter, dry rations, or urgent safety support were provided.',
    required: true,
  },
};

const PATHWAY_BASE_DOCS = {
  flood: [
    'event_notification_copy',
    'application_acknowledgement',
    'incident_date_proof',
    'flood_depth_context',
    'occupancy_or_address_record',
    'damage_photo_log',
    'survey_acknowledgement',
  ],
  fire: [
    'event_notification_copy',
    'application_acknowledgement',
    'incident_date_proof',
    'fire_incident_report',
    'occupancy_or_address_record',
    'damage_photo_log',
    'survey_acknowledgement',
  ],
  storm: [
    'event_notification_copy',
    'application_acknowledgement',
    'incident_date_proof',
    'weather_alert_note',
    'occupancy_or_address_record',
    'damage_photo_log',
    'survey_acknowledgement',
  ],
  crop_damage: [
    'event_notification_copy',
    'application_acknowledgement',
    'incident_date_proof',
    'land_holding_record',
    'crop_loss_intimation',
    'damage_photo_log',
    'survey_acknowledgement',
  ],
  dwelling_damage: [
    'event_notification_copy',
    'application_acknowledgement',
    'incident_date_proof',
    'dwelling_ownership_or_rent',
    'structural_damage_notes',
    'damage_photo_log',
    'survey_acknowledgement',
  ],
};

// Targeted sensitive-credential patterns on top of repo's inspectStringForPII.
const SENSITIVE_PATTERNS = [
  {
    type: 'BANK_ACCOUNT_NUMBER',
    regex: /(?<!\d)\d{9,18}(?!\d)/,
    message: 'Remove long numeric sequences (such as bank account, phone, or ID numbers).',
  },
  {
    type: 'SPACED_CARD_OR_AADHAAR',
    regex: /(?<!\d)\d{4}[\s-]\d{4}[\s-]\d{4}(?:[\s-]\d{4})?(?!\d)/,
    message: 'Remove 12-to-16 digit card or Aadhaar-like number sequences.',
  },
  {
    type: 'IFSC_CODE',
    regex: /\b[a-zA-Z]{4}0[a-zA-Z0-9]{6}\b/,
    message: 'Remove IFSC bank branch codes.',
  },
  {
    type: 'UPI_ID',
    regex: /\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}(?:\.[a-zA-Z]{2,})?\b/,
    message: 'Remove UPI IDs or email addresses.',
  },
  {
    type: 'OTP_OR_PIN',
    regex: /\b(?:otp|mpin|atm\s*pin|upi\s*pin|cvv|cvc|password|passcode|netbanking|debit\s*card|credit\s*card)\b|\bpin\b(?!\s*code)/i,
    message: 'Do not enter OTPs, PINs, CVVs, passwords, card details, or netbanking references.',
  },
  {
    type: 'AADHAAR_OR_BANK_KEYWORD',
    regex: /\b(?:aadhaar|aadhar|pan\s*card|account\s*no\.?|a\/c\s*no\.?|iban|swift\s*code|micr|routing\s*number|card\s*number|passbook|ration\s*card|bpl\s*card|house\s*no\.?|door\s*no\.?|flat\s*no\.?)\b/i,
    message: 'Remove sensitive household or banking identifiers (Aadhaar, PAN, ration/BPL, door/house, account, or card details).',
  },
];

export function inspectSensitiveText(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return { clean: true, reasons: [] };
  }
  const reasons = [];
  const pii = inspectStringForPII(value);
  if (!pii.clean) {
    reasons.push('Personal identifier detected (Aadhaar/PAN/phone/voter ID/email/token). Remove it before saving.');
  }
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.regex.test(value)) {
      reasons.push(rule.message);
    }
  }
  return {
    clean: reasons.length === 0,
    reasons: [...new Set(reasons)],
  };
}

export function hasSensitiveDraftContent(draft) {
  if (!draft || typeof draft !== 'object') return false;
  const scalars = [
    draft.title,
    draft.applicationRef,
    draft.surveyRef,
    draft.citedSchemeOrderRef,
    draft.privateNotes,
  ];
  if (scalars.some((val) => typeof val === 'string' && !inspectSensitiveText(val).clean)) {
    return true;
  }
  for (const [entries, keys] of [
    [draft.statusUpdates, ['summary', 'reference']],
    [draft.inspectionRequests, ['office', 'reference', 'status']],
    [draft.correctionNotices, ['reference', 'summary']],
  ]) {
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') continue;
      if (keys.some((k) => typeof entry[k] === 'string' && !inspectSensitiveText(entry[k]).clean)) {
        return true;
      }
    }
  }
  return false;
}

export function createBlankDraft(overrides = {}) {
  const districtId = overrides.districtId || 'UP-PRAYAGRAJ';
  const pathway = overrides.pathway || 'flood';
  const channelType = overrides.channelType || 'ex_gratia';
  const primaryOrder = getPrimaryAuthorityOrder(districtId, pathway, channelType);

  return {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    id: overrides.id || `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: overrides.title || 'Relief follow-up draft',
    districtId,
    pathway,
    channelType,
    applicationRef: '',
    applicationStatus: 'draft',
    incidentDate: '',
    applicationDate: '',
    citedSchemeOrderRef: primaryOrder ? primaryOrder.schemeOrderRef : '',
    applicantMode: 'single',
    jointApplicantCount: 1,
    jointConsentStatus: 'not_applicable',
    ownershipShareStatus: 'not_applicable',
    hasDuplicateIndividualRef: false,
    hasDeceasedCoOwner: false,
    surveyStage: 'not_requested',
    surveyDate: '',
    surveyRef: '',
    surveyPathwayRecorded: '',
    reportedSeverity: 'moderate',
    surveySeverity: 'not_assessed',
    reportedUnitCount: 1,
    surveyUnitCount: '',
    documents: {},
    statusUpdates: [],
    inspectionRequests: [],
    correctionNotices: [],
    privateNotes: '',
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

export function generateChecklist(draft, rows = SOURCE_RECORDS) {
  const baseIds = [...(PATHWAY_BASE_DOCS[draft?.pathway] || PATHWAY_BASE_DOCS.flood)];
  const docIds = new Set(baseIds);

  if (draft?.channelType === 'immediate_relief') {
    docIds.add('relief_camp_or_ward_slip');
    docIds.add('insurance_disclosure_note');
  } else if (draft?.channelType === 'insurance') {
    docIds.add('insurance_policy_copy');
    docIds.add('insurance_disclosure_note');
  } else {
    docIds.add('insurance_disclosure_note');
    docIds.add('non_sensitive_payout_readiness');
  }

  if (draft?.applicantMode === 'joint') {
    docIds.add('joint_applicant_consent');
    if (draft?.hasDeceasedCoOwner) {
      docIds.add('heirship_or_succession_note');
    }
  }

  if ((draft?.correctionNotices || []).length > 0 || draft?.applicationStatus === 'deficiency_notice') {
    docIds.add('written_deficiency_reply');
  }

  const applicableSources = getApplicableSources(draft?.districtId, draft?.pathway, '', rows);
  for (const src of applicableSources) {
    if (src.channelType === draft?.channelType || (!src.districtScope.includes('*') && draft?.channelType === 'ex_gratia')) {
      for (const docId of src.revisedAddedDocs || []) {
        if (DOCUMENT_CATALOG[docId]) docIds.add(docId);
      }
    }
  }

  const docStates = draft?.documents || {};
  return [...docIds].map((id) => {
    const meta = DOCUMENT_CATALOG[id];
    const status = DOCUMENT_STATUS_OPTIONS.some((o) => o.id === docStates[id])
      ? docStates[id]
      : 'missing';
    const isRequired =
      id === 'written_deficiency_reply'
        ? (draft?.correctionNotices || []).length > 0 || draft?.applicationStatus === 'deficiency_notice'
        : id === 'heirship_or_succession_note'
          ? Boolean(draft?.hasDeceasedCoOwner)
          : id === 'survey_acknowledgement' && draft?.channelType === 'immediate_relief'
            ? false
            : Boolean(meta.required);
    return {
      ...meta,
      required: isRequired,
      status,
      sourceTagged: applicableSources.some((src) => (src.revisedAddedDocs || []).includes(id)),
    };
  });
}

export function detectSurveyMismatches(draft) {
  const issues = [];
  if (!draft) return issues;

  if (draft.surveyPathwayRecorded && draft.surveyPathwayRecorded !== draft.pathway) {
    const reported = INCIDENT_PATHWAYS.find((p) => p.id === draft.pathway)?.label || draft.pathway;
    const surveyed =
      INCIDENT_PATHWAYS.find((p) => p.id === draft.surveyPathwayRecorded)?.label ||
      draft.surveyPathwayRecorded;
    issues.push({
      id: 'survey-pathway-mismatch',
      severity: 'high',
      title: 'Incident category differs from survey record',
      detail: `Draft lists "${reported}" but survey record lists "${surveyed}". Request written correction of the inspection category before final review.`,
    });
  }

  if (
    draft.reportedSeverity &&
    draft.reportedSeverity !== 'not_assessed' &&
    draft.surveySeverity &&
    draft.surveySeverity !== 'not_assessed' &&
    draft.reportedSeverity !== draft.surveySeverity
  ) {
    const rank = { minor: 1, moderate: 2, severe: 3, total: 4 };
    const delta = Math.abs((rank[draft.reportedSeverity] || 0) - (rank[draft.surveySeverity] || 0));
    issues.push({
      id: 'survey-severity-mismatch',
      severity: delta >= 2 ? 'high' : 'medium',
      title: 'Damage severity differs from survey assessment',
      detail: `Reported damage is "${draft.reportedSeverity}" while the survey recorded "${draft.surveySeverity}". Do not assume eligibility or payment; document dated evidence and request written reasons or re-inspection.`,
    });
  }

  const reportedCount = Number(draft.reportedUnitCount);
  const surveyCount =
    draft.surveyUnitCount === '' || draft.surveyUnitCount === null || draft.surveyUnitCount === undefined
      ? null
      : Number(draft.surveyUnitCount);
  if (
    surveyCount !== null &&
    Number.isFinite(reportedCount) &&
    Number.isFinite(surveyCount) &&
    reportedCount > 0 &&
    surveyCount >= 0 &&
    reportedCount !== surveyCount
  ) {
    issues.push({
      id: 'survey-unit-mismatch',
      severity: 'high',
      title: 'Affected unit / plot count differs from survey',
      detail: `Application records ${reportedCount} unit(s)/plot(s), but the survey recorded ${surveyCount}. Ask the inspecting office to clarify in writing which plots or rooms were covered.`,
    });
  }

  if (draft.incidentDate && draft.applicationDate && draft.applicationDate < draft.incidentDate) {
    issues.push({
      id: 'date-app-before-incident',
      severity: 'high',
      title: 'Application date is earlier than incident date',
      detail: 'Compare the original incident record and application acknowledgement to fix the date mismatch.',
    });
  }

  if (draft.incidentDate && draft.surveyDate && draft.surveyDate < draft.incidentDate) {
    issues.push({
      id: 'date-survey-before-incident',
      severity: 'high',
      title: 'Survey date is earlier than incident date',
      detail: 'Check whether an earlier unrelated survey slip was attached by mistake.',
    });
  }

  if (draft.surveyStage === 'completed' && !draft.surveyDate && !draft.surveyRef.trim()) {
    issues.push({
      id: 'survey-completed-no-proof',
      severity: 'medium',
      title: 'Survey marked completed without date or reference',
      detail: 'Ask the district office or insurer for a written inspection acknowledgement reference and date.',
    });
  }

  if (
    (draft.correctionNotices || []).length > 0 &&
    (draft.surveyStage === 'not_requested' || draft.surveyStage === 'unavailable')
  ) {
    issues.push({
      id: 'deficiency-without-survey-status',
      severity: 'medium',
      title: 'Correction notice recorded while survey status is unconfirmed',
      detail: 'Verify with the issuing office whether a spot inspection is pending or already completed internally.',
    });
  }

  if (draft.applicationStatus === 'closed_rejected' && (draft.statusUpdates || []).length === 0) {
    issues.push({
      id: 'rejected-without-written-update',
      severity: 'medium',
      title: 'Application marked rejected without written update logged',
      detail: 'Request the written rejection order citing the operative scheme rule before preparing an appeal.',
    });
  }

  return issues;
}

export function detectJointApplicantIssues(draft) {
  const issues = [];
  if (!draft || draft.applicantMode !== 'joint') return issues;

  const count = Number(draft.jointApplicantCount);
  if (!Number.isInteger(count) || count < 2) {
    issues.push({
      id: 'joint-count-invalid',
      severity: 'high',
      title: 'Joint application lists fewer than 2 co-applicants',
      detail: 'Switch to single applicant mode or confirm the total number of co-owners/co-applicants on the official record.',
    });
  }

  if (draft.jointConsentStatus === 'pending') {
    issues.push({
      id: 'joint-consent-pending',
      severity: 'high',
      title: 'Co-applicant written consent is incomplete',
      detail: 'Missing written confirmation from one or more co-applicants commonly triggers deficiency notices.',
    });
  } else if (draft.jointConsentStatus === 'disputed') {
    issues.push({
      id: 'joint-consent-disputed',
      severity: 'high',
      title: 'Co-applicant consent is disputed or unreachable',
      detail: 'Ask the district authority for written guidance on partition/dispute handling before resubmitting.',
    });
  }

  if (draft.ownershipShareStatus === 'mismatch') {
    issues.push({
      id: 'joint-share-mismatch',
      severity: 'high',
      title: 'Co-ownership or tenancy shares do not match records',
      detail: 'Reconcile land/dwelling ownership extracts with the names recorded on the application form.',
    });
  } else if (draft.ownershipShareStatus === 'unclear') {
    issues.push({
      id: 'joint-share-unclear',
      severity: 'medium',
      title: 'Ownership share verification pending',
      detail: 'Keep a written query asking the revenue/issuing office how joint claims are recorded.',
    });
  }

  if (draft.hasDuplicateIndividualRef) {
    issues.push({
      id: 'joint-duplicate-risk',
      severity: 'high',
      title: 'Possible duplicate individual + joint application',
      detail: 'Disclose all related reference numbers in writing so the office reconciles them instead of rejecting both as duplicates.',
    });
  }

  if (draft.hasDeceasedCoOwner) {
    const heirDoc = draft.documents?.heirship_or_succession_note;
    if (!heirDoc || heirDoc === 'missing' || heirDoc === 'needs_correction' || heirDoc === 'inconsistent') {
      issues.push({
        id: 'joint-heirship-gap',
        severity: 'high',
        title: 'Heirship / succession documentation needed',
        detail: 'Where a co-owner is deceased, ask the authority which legal-heir or succession record is required.',
      });
    }
  }

  return issues;
}

export function checkRevisedSchemeOrder(draft, rows = SOURCE_RECORDS, asOfDate = todayIso()) {
  if (!draft) return { hasRevisionAlert: false, alerts: [], activeOrder: null };

  const activeOrder = getPrimaryAuthorityOrder(draft.districtId, draft.pathway, draft.channelType, rows);
  const alerts = [];
  const cited = (draft.citedSchemeOrderRef || '').trim();
  const matchedOrderSource = cited ? findSourceByOrderRef(cited, rows) : null;

  if (matchedOrderSource && matchedOrderSource.channelType !== draft.channelType) {
    const expectedChannel =
      COMPENSATION_CHANNELS.find((c) => c.id === matchedOrderSource.channelType)?.label ||
      matchedOrderSource.channelType;
    const selectedChannel =
      COMPENSATION_CHANNELS.find((c) => c.id === draft.channelType)?.label || draft.channelType;
    alerts.push({
      id: 'cross-channel-order',
      severity: 'high',
      title: `Cited order (${cited}) belongs to a different compensation channel`,
      detail: `"${cited}" is issued under ${expectedChannel} (${matchedOrderSource.authority}), whereas this draft is tracking ${selectedChannel}. Keep government relief orders and insurance schemes strictly separate.`,
      newOrderRef: activeOrder?.schemeOrderRef || '',
      oldOrderRef: cited,
      effectiveDate: matchedOrderSource.effectiveDate,
      lastVerified: matchedOrderSource.lastVerified,
      authority: matchedOrderSource.authority,
      addedDocs: [],
    });
  } else if (activeOrder) {
    const knownSuperseded = cited
      ? getSupersededOrderReferences(rows).find(
          (item) => item.oldOrderRef.toUpperCase() === cited.toUpperCase(),
        )
      : null;

    if (
      cited &&
      activeOrder.supersedesOrderRef &&
      cited.toUpperCase() === activeOrder.supersedesOrderRef.toUpperCase()
    ) {
      alerts.push({
        id: 'superseded-order',
        severity: 'high',
        title: `Draft cites superseded order (${cited})`,
        detail: `Current verified reference is ${activeOrder.schemeOrderRef} (effective ${activeOrder.effectiveDate}, last verified ${activeOrder.lastVerified}). ${activeOrder.orderChangeSummary || 'Re-verify your checklist with the issuing authority.'}`,
        newOrderRef: activeOrder.schemeOrderRef,
        oldOrderRef: cited,
        effectiveDate: activeOrder.effectiveDate,
        lastVerified: activeOrder.lastVerified,
        authority: activeOrder.authority,
        addedDocs: activeOrder.revisedAddedDocs || [],
      });
    } else if (knownSuperseded) {
      alerts.push({
        id: 'superseded-order',
        severity: 'high',
        title: `Draft cites superseded order (${cited})`,
        detail: `${knownSuperseded.oldOrderRef} was replaced by ${knownSuperseded.newOrderRef} (${knownSuperseded.authority}, effective ${knownSuperseded.effectiveDate}, last verified ${knownSuperseded.lastVerified}). ${knownSuperseded.changeSummary || 'Confirm the active order for your district.'}`,
        newOrderRef: knownSuperseded.newOrderRef,
        oldOrderRef: cited,
        effectiveDate: knownSuperseded.effectiveDate,
        lastVerified: knownSuperseded.lastVerified,
        authority: knownSuperseded.authority,
        addedDocs: knownSuperseded.addedDocs || [],
      });
    } else if (cited && cited.toUpperCase() !== activeOrder.schemeOrderRef.toUpperCase()) {
      alerts.push({
        id: 'different-order-ref',
        severity: 'medium',
        title: 'Draft references a different order number',
        detail: `Draft cites "${cited}", while the latest verified reference in this hub is "${activeOrder.schemeOrderRef}" (effective ${activeOrder.effectiveDate}). Confirm with the district authority which event-specific order governs your application.`,
        newOrderRef: activeOrder.schemeOrderRef,
        oldOrderRef: cited,
        effectiveDate: activeOrder.effectiveDate,
        lastVerified: activeOrder.lastVerified,
        authority: activeOrder.authority,
        addedDocs: activeOrder.revisedAddedDocs || [],
      });
    }
  }

  if (activeOrder) {
    const freshness = getSourceFreshness(activeOrder, asOfDate);
    if (freshness.code !== 'verified') {
      alerts.push({
        id: 'stale-authority-source',
        severity: 'medium',
        title: `Authority source needs re-verification (${freshness.code})`,
        detail: `${activeOrder.authority} was last verified on ${activeOrder.lastVerified}. ${freshness.label}`,
        newOrderRef: activeOrder.schemeOrderRef,
        effectiveDate: activeOrder.effectiveDate,
        lastVerified: activeOrder.lastVerified,
        authority: activeOrder.authority,
        addedDocs: [],
      });
    }
  }

  return {
    hasRevisionAlert: alerts.length > 0,
    alerts,
    activeOrder,
  };
}

export function detectRecordInconsistencies(draft, checklist = []) {
  const issues = [];
  if (!draft) return issues;

  const docMap = draft.documents || {};
  const hasAppRef = Boolean((draft.applicationRef || '').trim());
  const hasSurveyRef = Boolean((draft.surveyRef || '').trim());

  if (draft.applicationStatus !== 'draft' && !hasAppRef) {
    issues.push({
      id: 'status-without-app-ref',
      severity: 'medium',
      title: 'Application status is active without an application reference',
      detail: 'Record the official acknowledgement token from your receipt (never enter passwords or OTPs) so follow-ups can be matched.',
    });
  }

  if (draft.applicationStatus !== 'draft' && hasAppRef && docMap.application_acknowledgement === 'missing') {
    issues.push({
      id: 'ack-doc-contradiction',
      severity: 'medium',
      title: 'Application reference entered while acknowledgement receipt is marked Missing',
      detail: 'Update the application acknowledgement checklist item to "Have copy" or "Submitted", or verify whether your written slip is missing.',
    });
  }

  if (draft.surveyStage === 'not_requested' && (Boolean(draft.surveyDate) || hasSurveyRef)) {
    issues.push({
      id: 'survey-date-when-not-requested',
      severity: 'high',
      title: 'Survey date or reference entered while survey stage is "Not yet requested"',
      detail: 'Update the survey/inspection stage or remove an unrelated reference before sharing your follow-up summary.',
    });
  }

  if (
    draft.surveyStage === 'completed' &&
    draft.channelType !== 'immediate_relief' &&
    docMap.survey_acknowledgement === 'missing'
  ) {
    issues.push({
      id: 'survey-doc-contradiction',
      severity: 'medium',
      title: 'Survey marked completed while spot survey acknowledgement is marked Missing',
      detail: 'Obtain a dated copy or acknowledgement reference of the panchnama/spot inspection from the inspecting office.',
    });
  }

  if (draft.applicationStatus === 'deficiency_notice' && (draft.correctionNotices || []).length === 0) {
    issues.push({
      id: 'deficiency-status-without-notice',
      severity: 'medium',
      title: 'Status is "Correction / deficiency notice issued" with no notice logged',
      detail: 'Log the notice reference, date, due date, and exact deficiency summary in Section 4 so required reply items stay tracked.',
    });
  }

  if (draft.surveyStage === 'disputed' && (draft.inspectionRequests || []).length === 0) {
    issues.push({
      id: 'disputed-survey-without-request',
      severity: 'medium',
      title: 'Survey marked disputed without a logged re-inspection request',
      detail: 'Log your written re-inspection request office and acknowledgement reference in Section 4.',
    });
  }

  if (
    draft.applicationStatus === 'approved_pending_order' &&
    checklist.some((doc) => doc.required && (doc.status === 'missing' || doc.status === 'inconsistent'))
  ) {
    issues.push({
      id: 'approved-with-missing-docs',
      severity: 'medium',
      title: 'Application marked approved while required checklist records remain missing or inconsistent',
      detail: 'Confirm whether remaining checklist items were already submitted and update their status to match your written order.',
    });
  }

  if (
    draft.channelType === 'insurance' &&
    draft.applicationStatus !== 'draft' &&
    docMap.insurance_policy_copy === 'missing'
  ) {
    issues.push({
      id: 'insurance-policy-missing-on-active',
      severity: 'high',
      title: 'Active insurance claim is missing the redacted policy / enrolment record',
      detail: 'Confirm your policy/PMFBY enrolment copy separately from any government relief application.',
    });
  }

  if (
    draft.applicantMode === 'joint' &&
    draft.jointConsentStatus === 'all_confirmed' &&
    (docMap.joint_applicant_consent === 'inconsistent' || docMap.joint_applicant_consent === 'needs_correction')
  ) {
    issues.push({
      id: 'joint-doc-contradiction',
      severity: 'high',
      title: 'Joint consent marked confirmed while consent document needs correction or is inconsistent',
      detail: 'Reconcile co-applicant consent status with the signed joint authorization document.',
    });
  }

  return issues;
}

export function getGrievanceAndAppealPlan(draft, rows = SOURCE_RECORDS) {
  const channel = COMPENSATION_CHANNELS.find((c) => c.id === draft?.channelType) || COMPENSATION_CHANNELS[1];
  const isInsurance = channel.id === 'insurance';
  const primary = getPrimaryAuthorityOrder(draft?.districtId, draft?.pathway, draft?.channelType, rows);

  let steps;
  if (isInsurance) {
    steps = [
      'Keep your policy/enrolment reference and written surveyor report separate from government relief records.',
      'Submit a written representation to the Insurer Grievance Redressal Officer with your claim intimation reference.',
      'If unresolved within the policy grievance window, escalate via IRDAI Bima Bharosa (irdai.gov.in) or the Insurance Ombudsman.',
      'Note: District relief offices cannot overturn a private insurance contract decision.',
    ];
  } else if (channel.id === 'immediate_relief') {
    steps = [
      'Keep your camp/ward relief slip or emergency helpline acknowledgement reference ready.',
      `Contact the District Control Room / SDM office or ${primary?.authority || 'NDMA guidance desk'} if immediate shelter, rations, or safety relief were missed.`,
      `Follow the immediate relief contact channel: ${primary?.grievanceRoute || channel.grievanceChannel}.`,
      'For longer-term housing or crop damage assistance after emergency relief, track a separate Ex-Gratia or Insurance record.',
    ];
  } else {
    steps = [
      'Confirm your written acknowledgement, inspection/panchnama reference, and any deficiency notice number.',
      `Submit a written clarification or re-inspection request to the responsible office listed under ${primary?.authority || 'your District Administration'}.`,
      `Follow the official escalation route: ${primary?.grievanceRoute || channel.grievanceChannel}.`,
      'If administrative delay persists without written response, keep a record of dates and escalate through the State portal or CPGRAMS (pgportal.gov.in).',
    ];
  }

  return {
    channelId: channel.id,
    channelLabel: channel.label,
    payerKind: channel.payerKind,
    isInsurance,
    distinctionWarning: isInsurance
      ? 'This is a regulated insurance claim pathway — NOT a government ex-gratia relief application.'
      : channel.id === 'immediate_relief'
        ? 'This is immediate emergency relief — separate from ex-gratia damage compensation and private insurance.'
        : 'This is a government/statutory relief pathway — separate from any private or crop insurance claim.',
    primaryAuthority: primary?.authority || 'District Administration / Competent Authority',
    routeSummary: primary?.grievanceRoute || channel.grievanceChannel,
    officialUrl: primary?.grievanceUrl || primary?.url || 'https://pgportal.gov.in/',
    steps,
  };
}

export function validateDraft(draft, asOfDate = todayIso()) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return ['Draft is missing or unreadable.'];
  }
  if (draft.schemaVersion !== DRAFT_SCHEMA_VERSION) {
    errors.push('Unsupported draft version.');
  }
  if (draft.districtId && !DISTRICT_OPTIONS.some((d) => d.id === draft.districtId)) {
    errors.push('Choose a valid district / jurisdiction option.');
  }
  if (!INCIDENT_PATHWAYS.some((p) => p.id === draft.pathway)) {
    errors.push('Choose a valid incident category.');
  }
  if (!COMPENSATION_CHANNELS.some((c) => c.id === draft.channelType)) {
    errors.push('Choose a valid compensation channel.');
  }
  if (!SURVEY_STAGES.some((s) => s.id === draft.surveyStage)) {
    errors.push('Choose a valid survey stage.');
  }
  if (!APPLICATION_STATUS_OPTIONS.some((s) => s.id === draft.applicationStatus)) {
    errors.push('Choose a valid application status.');
  }
  if (draft.applicantMode && draft.applicantMode !== 'single' && draft.applicantMode !== 'joint') {
    errors.push('Choose a valid applicant mode.');
  }
  if (draft.reportedSeverity && !DAMAGE_SEVERITY_OPTIONS.some((s) => s.id === draft.reportedSeverity)) {
    errors.push('Choose a valid reported severity.');
  }
  if (draft.surveySeverity && !DAMAGE_SEVERITY_OPTIONS.some((s) => s.id === draft.surveySeverity)) {
    errors.push('Choose a valid survey severity.');
  }

  for (const [label, dateVal] of [
    ['Incident date', draft.incidentDate],
    ['Application date', draft.applicationDate],
    ['Survey date', draft.surveyDate],
  ]) {
    if (dateVal !== '' && dateVal !== undefined && dateVal !== null) {
      if (!isValidIsoDate(dateVal)) {
        errors.push(`${label} must be a valid YYYY-MM-DD date.`);
      } else if (dateVal > asOfDate) {
        errors.push(`${label} cannot be in the future.`);
      }
    }
  }

  const textFields = [
    ['Draft title', draft.title, 120],
    ['Application reference', draft.applicationRef, 60],
    ['Survey reference', draft.surveyRef, 60],
    ['Scheme order reference', draft.citedSchemeOrderRef, 80],
    ['Private notes', draft.privateNotes, 1000],
  ];

  for (const [label, val, maxLen] of textFields) {
    if (val === undefined || val === null || val === '') continue;
    if (typeof val !== 'string') {
      errors.push(`${label} must be text.`);
      continue;
    }
    if (val.length > maxLen) {
      errors.push(`${label} must be ${maxLen} characters or fewer.`);
    }
    const check = inspectSensitiveText(val);
    if (!check.clean) {
      errors.push(`${label}: ${check.reasons.join(' ')}`);
    }
  }

  for (const [listLabel, entries, fieldKeys] of [
    ['Status updates', draft.statusUpdates || [], ['summary', 'reference']],
    ['Inspection requests', draft.inspectionRequests || [], ['office', 'reference', 'status']],
    ['Correction notices', draft.correctionNotices || [], ['reference', 'summary']],
  ]) {
    if (!Array.isArray(entries)) {
      errors.push(`${listLabel} must be a list.`);
      continue;
    }
    entries.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') {
        errors.push(`${listLabel} item #${idx + 1} is invalid.`);
        return;
      }
      for (const key of fieldKeys) {
        const val = entry[key];
        if (typeof val === 'string' && val.trim()) {
          const check = inspectSensitiveText(val);
          if (!check.clean) {
            errors.push(`${listLabel} item #${idx + 1}: ${check.reasons.join(' ')}`);
          }
        }
      }
      if (entry.date) {
        if (!isValidIsoDate(entry.date)) {
          errors.push(`${listLabel} item #${idx + 1} has an invalid date.`);
        } else if (entry.date > asOfDate) {
          errors.push(`${listLabel} item #${idx + 1} date cannot be in the future.`);
        }
      }
      if (entry.dueDate && !isValidIsoDate(entry.dueDate)) {
        errors.push(`${listLabel} item #${idx + 1} has an invalid due date.`);
      }
    });
  }

  return [...new Set(errors)];
}

export function evaluateDraft(draft, rows = SOURCE_RECORDS, asOfDate = todayIso()) {
  const checklist = generateChecklist(draft, rows);
  const missingDocuments = checklist.filter(
    (doc) => doc.required && (doc.status === 'missing' || doc.status === 'needs_correction'),
  );
  const inconsistentDocuments = checklist.filter((doc) => doc.status === 'inconsistent');
  const surveyMismatches = detectSurveyMismatches(draft);
  const jointIssues = detectJointApplicantIssues(draft);
  const recordInconsistencies = detectRecordInconsistencies(draft, checklist);
  const schemeOrder = checkRevisedSchemeOrder(draft, rows, asOfDate);
  const validationErrors = validateDraft(draft, asOfDate);
  const grievancePlan = getGrievanceAndAppealPlan(draft, rows);
  const applicableSources = getApplicableSources(draft?.districtId, draft?.pathway, '', rows);

  const openCorrectionNotices = (draft?.correctionNotices || []).filter((n) => !n.resolved);
  const openInspectionRequests = (draft?.inspectionRequests || []).filter((r) => r.status !== 'completed');

  return {
    allowsCompensationCalculation: ALLOW_COMPENSATION_CALCULATION,
    eligibilityDetermined: ALLOW_ELIGIBILITY_DETERMINATION,
    payoutPromised: ALLOW_PAYOUT_PROMISE,
    district: getDistrictMeta(draft?.districtId),
    checklist,
    missingDocuments,
    inconsistentDocuments,
    surveyMismatches,
    jointIssues,
    recordInconsistencies,
    schemeOrder,
    openCorrectionNotices,
    openInspectionRequests,
    validationErrors,
    grievancePlan,
    applicableSources,
    readyForExport: validationErrors.length === 0,
    totalFindings:
      missingDocuments.length +
      inconsistentDocuments.length +
      surveyMismatches.length +
      jointIssues.length +
      recordInconsistencies.length +
      schemeOrder.alerts.length +
      openCorrectionNotices.length,
  };
}

export function buildRedactedSummary(draft, evaluation, asOfDate = todayIso()) {
  const pathwayLabel = INCIDENT_PATHWAYS.find((p) => p.id === draft.pathway)?.label || draft.pathway;
  const channelLabel =
    COMPENSATION_CHANNELS.find((c) => c.id === draft.channelType)?.label || draft.channelType;
  const statusLabel =
    APPLICATION_STATUS_OPTIONS.find((s) => s.id === draft.applicationStatus)?.label ||
    draft.applicationStatus;
  const surveyLabel =
    SURVEY_STAGES.find((s) => s.id === draft.surveyStage)?.label || draft.surveyStage;

  const lines = [
    `District Disaster Relief Status & Document Summary · ${asOfDate}`,
    'NOTICE: Local planning draft only. Does NOT calculate or promise compensation, determine eligibility, or submit an application.',
    'PRIVACY: Do not add bank account numbers, IFSC, UPI IDs, OTPs, Aadhaar, PAN, or unredacted personal documents.',
    '',
    `District / Jurisdiction: ${evaluation.district.districtName}, ${evaluation.district.stateName}`,
    `Incident Category: ${pathwayLabel}`,
    `Channel: ${channelLabel} (${evaluation.grievancePlan.isInsurance ? 'Private / Regulated Insurance — NOT government relief' : 'Government / Statutory Pathway'})`,
    `Application Ref: ${sanitizePlainText(draft.applicationRef || '', { max: 60, multiline: false }) || 'Not recorded'}`,
    `Application Status: ${statusLabel}`,
    `Incident Date: ${draft.incidentDate || 'Not recorded'} | Application Date: ${draft.applicationDate || 'Not recorded'}`,
    `Cited Scheme Order: ${sanitizePlainText(draft.citedSchemeOrderRef || '', { max: 80, multiline: false }) || 'Not recorded'}`,
    `Applicant Type: ${draft.applicantMode === 'joint' ? `Joint (${draft.jointApplicantCount} applicants)` : 'Single'}`,
    `Survey Stage: ${surveyLabel} | Date: ${draft.surveyDate || 'Not recorded'} | Ref: ${sanitizePlainText(draft.surveyRef || '', { max: 60, multiline: false }) || 'Not recorded'}`,
    '',
    'DOCUMENT CHECKLIST',
    ...evaluation.checklist.map(
      (doc) => `- [${doc.status.toUpperCase()}] ${doc.label}${doc.required ? ' (Required)' : ' (If applicable)'}`,
    ),
  ];

  if (evaluation.surveyMismatches.length > 0) {
    lines.push('', 'SURVEY MISMATCHES');
    evaluation.surveyMismatches.forEach((m) => lines.push(`- [${m.severity.toUpperCase()}] ${m.title}: ${m.detail}`));
  }

  if (evaluation.jointIssues.length > 0) {
    lines.push('', 'JOINT APPLICANT CHECKS');
    evaluation.jointIssues.forEach((j) => lines.push(`- [${j.severity.toUpperCase()}] ${j.title}: ${j.detail}`));
  }

  if ((evaluation.recordInconsistencies || []).length > 0) {
    lines.push('', 'RECORD INCONSISTENCIES');
    evaluation.recordInconsistencies.forEach((r) =>
      lines.push(`- [${r.severity.toUpperCase()}] ${r.title}: ${r.detail}`),
    );
  }

  if (evaluation.schemeOrder.alerts.length > 0) {
    lines.push('', 'REVISED SCHEME ORDER / VERIFICATION ALERTS');
    evaluation.schemeOrder.alerts.forEach((a) => lines.push(`- [${a.severity.toUpperCase()}] ${a.title}: ${a.detail}`));
  }

  if ((draft.statusUpdates || []).length > 0) {
    lines.push('', 'WRITTEN STATUS UPDATES');
    draft.statusUpdates.forEach((u) =>
      lines.push(`- ${u.date || 'No date'} · ${u.reference || 'No ref'} · ${u.summary}${u.writtenCopy ? ' (written copy saved)' : ' (verbal only)'}`),
    );
  }

  if ((draft.inspectionRequests || []).length > 0) {
    lines.push('', 'INSPECTION REQUESTS');
    draft.inspectionRequests.forEach((r) =>
      lines.push(`- ${r.date || 'No date'} · ${r.office || 'Authority office'} · ${r.status} · Ref: ${r.reference || 'None'}`),
    );
  }

  if ((draft.correctionNotices || []).length > 0) {
    lines.push('', 'CORRECTION / DEFICIENCY NOTICES');
    draft.correctionNotices.forEach((n) =>
      lines.push(`- ${n.date || 'No date'} · Ref: ${n.reference || 'None'} · Due: ${n.dueDate || 'Not listed'} · [${n.resolved ? 'Resolved' : 'Open'}] ${n.summary}`),
    );
  }

  lines.push(
    '',
    'APPEAL / GRIEVANCE ROUTE',
    evaluation.grievancePlan.distinctionWarning,
    `Authority: ${evaluation.grievancePlan.primaryAuthority}`,
    `Route: ${evaluation.grievancePlan.routeSummary}`,
    `Official link: ${evaluation.grievancePlan.officialUrl}`,
    '',
    'VERIFIED SOURCE REFERENCES',
    ...evaluation.applicableSources.map(
      (s) => `- ${s.authority} | ${s.jurisdiction} | Order ${s.schemeOrderRef} | Effective ${s.effectiveDate} | Verified ${s.lastVerified} | ${s.url}`,
    ),
  );

  const safeNotes = sanitizePlainText(draft.privateNotes || '', { max: 1000, multiline: true });
  if (safeNotes) {
    lines.push('', 'PRIVATE NOTES (check for redaction before sharing)', safeNotes);
  }

  return lines.join('\n');
}
