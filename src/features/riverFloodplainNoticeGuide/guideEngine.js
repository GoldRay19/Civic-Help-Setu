/**
 * @file guideEngine.js
 * @description Pure domain logic for the River Floodplain Development Notice and
 * Public-Objection Preparation Guide (#3313): source freshness evaluation, map scale
 * and survey-date uncertainty diagnostics, notification/consultation record filtering,
 * privacy- and safety-checked representation & hearing notes generation, and safe CSV export.
 */

import {
  CATALOG_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS,
  MISSING_FIELD_LABEL,
  NON_DETERMINATION_GUARDRAIL,
  NOTICE_STAGES,
  OBJECTION_EVIDENCE_CHECKLIST,
  OBJECTION_GROUNDS,
  SURVEY_STALE_YEARS,
} from './catalog.js';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

export const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh (Verified within 90 days)',
  aging: 'Aging (Verified 91–180 days ago)',
  stale: 'Stale (Last verified >180 days ago — re-check portal)',
  unverified: 'Unverified / Missing verification date',
});

export const MAP_PRECISION_LABELS = Object.freeze({
  parcel_scale: 'Detailed / Cadastral Range (< 1:5,000) — still requires datum & field verification',
  zonal_corridor_only: 'Zonal Corridor Scale (1:5,000 – 1:19,999) — NOT parcel-boundary accurate',
  basin_index_only: 'Macro Basin / Regional Scale (≥ 1:20,000) — CANNOT resolve individual plots',
  scale_unknown: 'Map Scale Unstated / Missing — request scale bar and base sheet before relying',
});

export const MAP_NON_PREDICTION_NOTICE =
  'Cartographic reading limitation only: this check does NOT predict flood depth, flood extent, inundation risk, or structural safety, and does NOT confirm whether any parcel is legally restricted or exempt.';

/**
 * Checks whether a value is a strict YYYY-MM-DD calendar date.
 * @param {string | null | undefined} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Computes signed day difference (endDate - startDate) for strict ISO dates.
 * @param {string | null | undefined} startDate
 * @param {string | null | undefined} endDate
 * @returns {number | null}
 */
export function diffDays(startDate, endDate) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return null;
  const a = new Date(`${startDate}T00:00:00Z`).getTime();
  const b = new Date(`${endDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates source verification freshness relative to referenceDate.
 * @param {string | null | undefined} lastVerifiedDate
 * @param {string} [referenceDate]
 * @returns {{ status: 'fresh' | 'aging' | 'stale' | 'unverified', label: string, ageDays: number | null }}
 */
export function evaluateSourceFreshness(lastVerifiedDate, referenceDate = CATALOG_REFERENCE_DATE) {
  const ageDays = diffDays(lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'unverified', label: FRESHNESS_LABELS.unverified, ageDays: null };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.agingDays) {
    return { status: 'fresh', label: FRESHNESS_LABELS.fresh, ageDays };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.staleDays) {
    return { status: 'aging', label: FRESHNESS_LABELS.aging, ageDays };
  }
  return { status: 'stale', label: FRESHNESS_LABELS.stale, ageDays };
}

/**
 * Evaluates cartographic scale, survey currency, and metadata gaps without predicting
 * flood behaviour or claiming legal parcel restriction.
 * @param {object} [params]
 * @returns {object}
 */
export function evaluateMapUncertainty({
  scaleDenominator = null,
  surveyYear = null,
  datumOrCrs = null,
  hflReturnPeriod = null,
  fileStatus = 'available',
  postSurveyWorksOrChannelShift = '',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const referenceYear = isValidIsoDate(referenceDate)
    ? Number(referenceDate.slice(0, 4))
    : Number(CATALOG_REFERENCE_DATE.slice(0, 4));

  const parsedScale =
    typeof scaleDenominator === 'number'
      ? scaleDenominator
      : typeof scaleDenominator === 'string' && scaleDenominator.trim()
        ? Number(scaleDenominator)
        : null;

  const validScale =
    typeof parsedScale === 'number' &&
    Number.isFinite(parsedScale) &&
    parsedScale >= 100 &&
    parsedScale <= 10000000
      ? Math.round(parsedScale)
      : null;

  const groundPerMmMetres = validScale ? Number((validScale / 1000).toFixed(2)) : null;
  const halfMmLineWidthMetres = validScale ? Number((0.5 * (validScale / 1000)).toFixed(2)) : null;
  const oneMmUncertaintyMetres = validScale ? Number((validScale / 1000).toFixed(2)) : null;

  let precisionBand = 'scale_unknown';
  if (validScale !== null) {
    if (validScale < 5000) precisionBand = 'parcel_scale';
    else if (validScale < 20000) precisionBand = 'zonal_corridor_only';
    else precisionBand = 'basin_index_only';
  }

  const parsedYear =
    typeof surveyYear === 'number'
      ? surveyYear
      : typeof surveyYear === 'string' && surveyYear.trim()
        ? Number(surveyYear)
        : null;
  const validSurveyYear =
    typeof parsedYear === 'number' &&
    Number.isInteger(parsedYear) &&
    parsedYear >= 1900 &&
    parsedYear <= referenceYear
      ? parsedYear
      : null;

  const surveyAgeYears = validSurveyYear !== null ? referenceYear - validSurveyYear : null;
  const isSurveyStale = surveyAgeYears !== null && surveyAgeYears >= SURVEY_STALE_YEARS;

  const findings = [];
  if (fileStatus === 'missing' || fileStatus === 'unreadable') {
    findings.push(
      'Published map sheet is missing or unreadable. Request a clear certified map sheet before assessing any boundary overlap.',
    );
  }
  if (validScale === null) {
    findings.push(
      'Map scale is unstated or unavailable; ground width represented by boundary lines cannot be determined.',
    );
  } else if (precisionBand === 'basin_index_only') {
    findings.push(
      `At 1:${validScale.toLocaleString('en-US')}, a 0.5 mm boundary stroke spans ${halfMmLineWidthMetres} m on the ground (${oneMmUncertaintyMetres} m at 1 mm). This scale cannot resolve individual survey/khasra plots.`,
    );
  } else if (precisionBand === 'zonal_corridor_only') {
    findings.push(
      `At 1:${validScale.toLocaleString('en-US')}, a 0.5 mm line spans ${halfMmLineWidthMetres} m on the ground. Overlay onto a certified village cadastral map and field pillars is needed before checking plot boundaries.`,
    );
  } else {
    findings.push(
      `At 1:${validScale.toLocaleString('en-US')}, a 0.5 mm line spans ${halfMmLineWidthMetres} m on the ground. Even detailed sheets require matching CRS/datum and official field demarcation.`,
    );
  }

  if (validSurveyYear === null) {
    findings.push(
      'Base survey or imagery year is unstated; verify whether the map reflects recent river channel changes or embankments.',
    );
  } else if (isSurveyStale) {
    findings.push(
      `Base survey year (${validSurveyYear}) is ${surveyAgeYears} years old (≥ ${SURVEY_STALE_YEARS} years). River migration, siltation, or post-survey embankments may not appear.`,
    );
  }

  if (!datumOrCrs || /missing|unstated/i.test(String(datumOrCrs))) {
    findings.push(
      'Coordinate Reference System (CRS) or vertical datum (MSL/GTS) is missing or unstated, creating georeferencing and elevation-comparison uncertainty.',
    );
  }

  if (!hflReturnPeriod) {
    findings.push(
      'Flood return period or High Flood Level (HFL) basis is not specified in the summary; inspect the hydrological annexure.',
    );
  }

  if (typeof postSurveyWorksOrChannelShift === 'string' && postSurveyWorksOrChannelShift.trim()) {
    findings.push(`Reported post-survey change / note: ${postSurveyWorksOrChannelShift.trim()}`);
  }

  return {
    scaleDenominator: validScale,
    groundPerMmMetres,
    halfMmLineWidthMetres,
    oneMmUncertaintyMetres,
    precisionBand,
    precisionLabel: MAP_PRECISION_LABELS[precisionBand],
    surveyYear: validSurveyYear,
    surveyAgeYears,
    isSurveyStale,
    hasUncertaintyWarnings:
      findings.length > 0 &&
      (validScale === null ||
        precisionBand !== 'parcel_scale' ||
        validSurveyYear === null ||
        isSurveyStale ||
        fileStatus !== 'available' ||
        !datumOrCrs ||
        /missing|unstated/i.test(String(datumOrCrs))),
    findings,
    nonPredictionDisclaimer: MAP_NON_PREDICTION_NOTICE,
  };
}

/**
 * Resolves a catalog notice entry with validated links, freshness, deadline status,
 * and cartographic uncertainty metadata.
 * @param {object} rawRecord
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function resolveFloodplainRecord(rawRecord, referenceDate = CATALOG_REFERENCE_DATE) {
  const stageMeta =
    NOTICE_STAGES.find((item) => item.id === rawRecord.stage) || NOTICE_STAGES[0];
  const freshness = evaluateSourceFreshness(rawRecord.lastVerifiedDate, referenceDate);

  const primaryCheck = isSafeAuthorityUrl(rawRecord.sourceUrl);
  const consultationCheck = isSafeAuthorityUrl(rawRecord.consultationRecordUrl);

  const safeSecondaryLinks = (Array.isArray(rawRecord.secondaryLinks) ? rawRecord.secondaryLinks : [])
    .map((entry) => {
      const check = isSafeAuthorityUrl(entry?.url);
      return {
        label: entry?.label || MISSING_FIELD_LABEL,
        url: check.valid ? check.normalizedUrl : '',
        status: check.status,
        host: check.host,
      };
    });

  const safeConsultations = (Array.isArray(rawRecord.consultationRecords)
    ? rawRecord.consultationRecords
    : []
  ).map((ev) => {
    const check = isSafeAuthorityUrl(ev?.sourceUrl);
    return {
      ...ev,
      safeSourceUrl: check.valid ? check.normalizedUrl : '',
      sourceLinkStatus: check.status,
    };
  });

  const mapUncertainty = evaluateMapUncertainty({
    ...(rawRecord.mapMetadata || {}),
    referenceDate,
  });

  let deadlineStatus = 'not_published';
  let deadlineDaysRemaining = null;
  if (isValidIsoDate(rawRecord.submissionDeadline)) {
    const delta = diffDays(referenceDate, rawRecord.submissionDeadline);
    deadlineDaysRemaining = delta;
    if (delta > 0) deadlineStatus = 'open_future';
    else if (delta === 0) deadlineStatus = 'deadline_today';
    else deadlineStatus = 'past_deadline';
  }

  return {
    ...rawRecord,
    stageLabel: stageMeta.label,
    stageExplanation: stageMeta.explanation,
    isOperativeRestriction: stageMeta.isOperativeRestriction,
    freshness,
    safeSourceUrl: primaryCheck.valid ? primaryCheck.normalizedUrl : '',
    sourceLinkStatus: primaryCheck.status,
    safeConsultationRecordUrl: consultationCheck.valid ? consultationCheck.normalizedUrl : '',
    consultationLinkStatus: consultationCheck.status,
    safeSecondaryLinks,
    safeConsultations,
    mapUncertainty,
    deadlineStatus,
    deadlineDaysRemaining,
    legalDeterminationDisclaimer:
      'Not a legal parcel determination or flood prediction — confirm operative notification and official demarcation with the competent authority.',
  };
}

/**
 * Filters resolved floodplain notification and portal records deterministically.
 * @param {readonly object[]} records
 * @param {object} [filters]
 * @returns {object[]}
 */
export function filterFloodplainRecords(
  records,
  {
    jurisdiction = 'all',
    stage = 'all',
    freshness = 'all',
    provenanceType = 'all',
    query = '',
  } = {},
) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return (Array.isArray(records) ? records : []).filter((rec) => {
    if (jurisdiction !== 'all' && rec.jurisdiction !== jurisdiction) return false;
    if (stage !== 'all' && rec.stage !== stage) return false;
    if (freshness !== 'all' && rec.freshness?.status !== freshness) return false;
    if (provenanceType !== 'all' && rec.provenanceType !== provenanceType) return false;
    if (normalizedQuery) {
      const haystack = [
        rec.title,
        rec.jurisdiction,
        rec.basinOrZone,
        rec.issuingAuthority,
        rec.noticeNumber,
        rec.gazetteReference,
        rec.legalStatusNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Validates a citizen-prepared representation and hearing note draft against completeness,
 * PII-protection, and non-prediction / non-legal-determination guardrails.
 * @param {object} draft
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateRepresentationDraft(draft = {}) {
  const errors = [];
  const noticeReference = typeof draft.noticeReference === 'string' ? draft.noticeReference.trim() : '';
  const parcelReference = typeof draft.parcelReference === 'string' ? draft.parcelReference.trim() : '';
  const factualSummary = typeof draft.factualSummary === 'string' ? draft.factualSummary.trim() : '';
  const hearingQuestions = typeof draft.hearingQuestions === 'string' ? draft.hearingQuestions.trim() : '';
  const selectedGrounds = Array.isArray(draft.selectedGrounds) ? draft.selectedGrounds : [];

  if (!noticeReference) {
    errors.push('Enter the official notice reference, notification number, or portal name you are responding to.');
  }
  if (!parcelReference) {
    errors.push(
      'Enter a non-identifying locality/survey reference (e.g., Village/Ward + Survey/Khasra No.) without personal phone, Aadhaar, or home contact details.',
    );
  }
  if (selectedGrounds.length === 0 && factualSummary.length < 15) {
    errors.push('Select at least one factual objection ground or enter a factual summary (15+ characters).');
  }

  const combinedText = [noticeReference, parcelReference, factualSummary, hearingQuestions].join('\n');
  const piiCheck = scanSensitiveInput(combinedText);
  if (piiCheck.hasSensitive) {
    errors.push(
      `Personal/sensitive identifiers detected (${piiCheck.categories.join(', ')}). Remove phone numbers, emails, Aadhaar, PAN, IFSC, UPI, or credentials before generating a representation note.`,
    );
  }

  const unsafeCheck = scanUnsafeClaims(combinedText);
  if (unsafeCheck.hasUnsafeClaim) {
    errors.push(...unsafeCheck.reasons);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds a structured plain-text representation outline and hearing preparation brief.
 * @param {object} draft
 * @param {object | null} [selectedRecord]
 * @returns {string}
 */
export function buildRepresentationPacket(draft = {}, selectedRecord = null) {
  const noticeRef = redactSensitiveText((draft.noticeReference || '').trim()) || MISSING_FIELD_LABEL;
  const parcelRef = redactSensitiveText((draft.parcelReference || '').trim()) || MISSING_FIELD_LABEL;
  const summary = redactSensitiveText((draft.factualSummary || '').trim()) || 'None entered.';
  const questions = redactSensitiveText((draft.hearingQuestions || '').trim()) || 'None entered.';
  const selectedGroundIds = Array.isArray(draft.selectedGrounds) ? draft.selectedGrounds : [];
  const attachedIds = Array.isArray(draft.attachedEvidenceIds) ? draft.attachedEvidenceIds : [];

  const groundsText = selectedGroundIds.length
    ? selectedGroundIds
        .map((id) => OBJECTION_GROUNDS.find((g) => g.id === id)?.label || id)
        .map((label) => `- ${label}`)
    : ['- None selected'];

  const evidenceText = attachedIds.length
    ? attachedIds
        .map((id) => OBJECTION_EVIDENCE_CHECKLIST.find((e) => e.id === id))
        .filter(Boolean)
        .map((item) => `- [${item.category}] ${item.label}`)
    : ['- None ticked yet'];

  const lines = [
    '====================================================================',
    'CITIZEN PUBLIC-OBJECTION & HEARING PREPARATION BRIEF (DRAFT ONLY)',
    '====================================================================',
    'IMPORTANT: This document is a private preparation note. It is NOT an official',
    'filing, legal opinion, flood prediction, or confirmation of parcel status.',
    '',
    `1. TARGET NOTICE / PROPOSAL: ${noticeRef}`,
    `   Issuing Authority: ${selectedRecord?.issuingAuthority || 'Confirm from published official notice'}`,
    `   Stage: ${selectedRecord?.stageLabel || 'Confirm whether draft proposal or final notified order'}`,
    `   Official Portal Link: ${selectedRecord?.safeSourceUrl || MISSING_FIELD_LABEL}`,
    `   Consultation Record Link: ${selectedRecord?.safeConsultationRecordUrl || MISSING_FIELD_LABEL}`,
    '',
    `2. LOCALITY / SURVEY REFERENCE (NON-IDENTIFYING): ${parcelRef}`,
    '',
    '3. FACTUAL OBJECTION GROUNDS:',
    ...groundsText,
    '',
    '4. FACTUAL OBSERVATIONS & MAP / SURVEY UNCERTAINTY NOTES:',
    summary,
  ];

  if (selectedRecord?.mapUncertainty) {
    lines.push(
      '',
      '5. RECORDED MAP SCALE & SURVEY CURRENCY NOTES:',
      `   Scale Class: ${selectedRecord.mapUncertainty.precisionLabel}`,
      `   Survey Year: ${selectedRecord.mapUncertainty.surveyYear ?? 'Unstated'}`,
      `   Summary: ${selectedRecord.mapMetadata?.uncertaintyNote || selectedRecord.mapUncertainty.findings[0] || ''}`,
    );
  }

  lines.push(
    '',
    '6. SUPPORTING EVIDENCE CHECKLIST ITEMS PREPARED:',
    ...evidenceText,
    '',
    '7. HEARING QUESTIONS & INSPECTION REQUESTS FOR THE AUTHORITY:',
    questions,
    '',
    '8. REMINDERS BEFORE SUBMISSION OR HEARING:',
    '- Confirm the valid statutory deadline, authorised office, and permitted filing format.',
    '- Request a dated/stamped acknowledgement or portal docket number upon submission.',
    '- Do not treat a draft zoning map as a flood-safety guarantee or final legal order.',
    `- ${NON_DETERMINATION_GUARDRAIL}`,
    '====================================================================',
  );

  return lines.join('\n');
}

/**
 * Exports resolved notification/portal entries to a CWE-1236-safe CSV string.
 * @param {readonly object[]} resolvedRecords
 * @returns {string}
 */
export function exportRecordsToCsv(resolvedRecords) {
  const headers = [
    'ID',
    'Title',
    'Jurisdiction',
    'Provenance',
    'Stage',
    'Issuing Authority',
    'Publication Date',
    'Submission Deadline',
    'Last Verified Date',
    'Freshness',
    'Map Scale Label',
    'Survey Year',
    'Official Source URL',
    'Consultation Record URL',
  ];

  const rows = (Array.isArray(resolvedRecords) ? resolvedRecords : []).map((rec) =>
    [
      rec.id,
      rec.title,
      rec.jurisdiction,
      rec.isIllustrativeDemo ? 'Illustrative Workflow Demo' : 'Official Portal Reference',
      rec.stageLabel,
      rec.issuingAuthority,
      rec.publicationDate || MISSING_FIELD_LABEL,
      rec.submissionDeadline || MISSING_FIELD_LABEL,
      rec.lastVerifiedDate || MISSING_FIELD_LABEL,
      rec.freshness?.label || '',
      rec.mapMetadata?.scaleLabel || MISSING_FIELD_LABEL,
      rec.mapUncertainty?.surveyYear ?? MISSING_FIELD_LABEL,
      rec.safeSourceUrl || MISSING_FIELD_LABEL,
      rec.safeConsultationRecordUrl || MISSING_FIELD_LABEL,
    ]
      .map(sanitizeCsvCell)
      .join(','),
  );

  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}
