/**
 * @file guideEngine.js
 * @description Pure domain logic for the Wetland Boundary Notification and Citizen
 * Objection Preparation Guide (#3311): source freshness evaluation, mapped indication vs
 * legally notified boundary evaluation, map-scale ground uncertainty calculations,
 * State/UT authority filtering, structured objection checklist & draft validation,
 * and CWE-1236-safe CSV export.
 */

import {
  AUTHORITY_DIRECTORY,
  BOUNDARY_RECORD_STATUSES,
  CATALOG_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS,
  MISSING_FIELD_LABEL,
  NON_ILLEGALITY_GUARDRAIL,
  OBJECTION_CHECKLIST,
  OBJECTION_GROUNDS,
  STATE_AUTHORITY_PROFILES,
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
  stale: 'Stale (Last verified >180 days ago — re-check official portal)',
  unverified: 'Unverified / Missing verification date',
});

export const MAP_PRECISION_LABELS = Object.freeze({
  cadastral_scale: 'Cadastral / Detailed Range (< 1:5,000) — still requires Gazette & pillar check',
  corridor_scale: 'Intermediate Planning Scale (1:5,000 – 1:19,999) — NOT survey-plot accurate',
  macro_atlas_scale: 'Macro Inventory / Atlas Scale (≥ 1:20,000) — CANNOT resolve individual plots',
  scale_unknown: 'Map Scale Unstated / Missing — obtain certified base sheet before comparing',
});

export const NON_INFERENCE_VERDICT =
  'Cannot infer illegality from map overlays or unverified citizen reports. Confirm Gazette notification status, cadastral schedule, and official activity permissions with the competent authority.';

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
 * Evaluates a wetland boundary source or overlay against statutory notification status,
 * map scale ground resolution, imagery currency, and cadastral completeness without
 * ever inferring illegality.
 * @param {object} [params]
 * @returns {object}
 */
export function evaluateBoundaryRecord({
  recordStatus = 'nwia_inventory_atlas',
  scaleDenominator = null,
  imageryOrSurveyYear = null,
  hasRevenueSchedule = 'missing',
  hasGeoCoordinates = 'missing',
  seasonalCoverage = '',
  statutoryOverlap = '',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const statusMeta =
    BOUNDARY_RECORD_STATUSES.find((item) => item.id === recordStatus) ||
    BOUNDARY_RECORD_STATUSES[0];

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
    if (validScale < 5000) precisionBand = 'cadastral_scale';
    else if (validScale < 20000) precisionBand = 'corridor_scale';
    else precisionBand = 'macro_atlas_scale';
  }

  const parsedYear =
    typeof imageryOrSurveyYear === 'number'
      ? imageryOrSurveyYear
      : typeof imageryOrSurveyYear === 'string' && imageryOrSurveyYear.trim()
        ? Number(imageryOrSurveyYear)
        : null;
  const validYear =
    typeof parsedYear === 'number' &&
    Number.isInteger(parsedYear) &&
    parsedYear >= 1900 &&
    parsedYear <= referenceYear
      ? parsedYear
      : null;

  const surveyAgeYears = validYear !== null ? referenceYear - validYear : null;
  const isSurveyStale = surveyAgeYears !== null && surveyAgeYears >= SURVEY_STALE_YEARS;

  const findings = [];
  if (!statusMeta.legallyNotified) {
    findings.push(
      `Record status is "${statusMeta.label}": it is a mapped indication, technical draft, or unverified input — NOT a legally notified Rule 7 boundary.`,
    );
  } else {
    findings.push(
      'Record status indicates a final notified schedule; exact parcel applicability still requires checking the published survey/khasra schedule, 50m Mean-HFL setback, and physical boundary pillars.',
    );
  }

  if (validScale === null) {
    findings.push(
      'Map scale is unstated or unavailable; ground uncertainty of drawn boundaries cannot be quantified.',
    );
  } else if (precisionBand === 'macro_atlas_scale') {
    findings.push(
      `At 1:${validScale.toLocaleString('en-US')}, a 0.5 mm stroke spans ${halfMmLineWidthMetres} m on the ground (${oneMmUncertaintyMetres} m at 1 mm). Macro atlas polygons cannot establish parcel-level boundaries or encroachment.`,
    );
  } else if (precisionBand === 'corridor_scale') {
    findings.push(
      `At 1:${validScale.toLocaleString('en-US')}, a 0.5 mm stroke spans ${halfMmLineWidthMetres} m on the ground. Superimposition on a certified revenue cadastral map is required before evaluating plot edges.`,
    );
  } else {
    findings.push(
      `At 1:${validScale.toLocaleString('en-US')}, a 0.5 mm stroke spans ${halfMmLineWidthMetres} m on the ground. Verify CRS datum and field demarcation pillars alongside the revenue map.`,
    );
  }

  if (validYear === null) {
    findings.push(
      'Imagery or survey year is unstated; confirm whether seasonal monsoon margins and post-survey changes are reflected.',
    );
  } else if (isSurveyStale) {
    findings.push(
      `Survey/imagery year (${validYear}) is ${surveyAgeYears} years old (≥ ${SURVEY_STALE_YEARS} years). Seasonal siltation, inlet changes, or restoration works may not be captured.`,
    );
  }

  if (hasRevenueSchedule !== 'available') {
    findings.push(
      `Village revenue / survey-khasra schedule status is "${hasRevenueSchedule}". Request certified revenue overlap records before assuming parcel coverage.`,
    );
  }
  if (hasGeoCoordinates !== 'available') {
    findings.push(
      `Geo-tagged boundary coordinates status is "${hasGeoCoordinates}". Consumer GPS or web map pins cannot substitute for official coordinates.`,
    );
  }
  if (typeof seasonalCoverage === 'string' && seasonalCoverage.trim()) {
    findings.push(`Seasonal / HFL baseline note: ${seasonalCoverage.trim()}`);
  }
  if (typeof statutoryOverlap === 'string' && statutoryOverlap.trim()) {
    findings.push(`Statutory overlap / Rule 3 note: ${statutoryOverlap.trim()}`);
  }

  return {
    recordStatus,
    statusLabel: statusMeta.label,
    legallyNotified: statusMeta.legallyNotified,
    canInferIllegality: false,
    scaleDenominator: validScale,
    groundPerMmMetres,
    halfMmLineWidthMetres,
    oneMmUncertaintyMetres,
    precisionBand,
    precisionLabel: MAP_PRECISION_LABELS[precisionBand],
    imageryOrSurveyYear: validYear,
    surveyAgeYears,
    isSurveyStale,
    hasDiscrepancyOrUncertainty:
      !statusMeta.legallyNotified ||
      validScale === null ||
      precisionBand !== 'cadastral_scale' ||
      validYear === null ||
      isSurveyStale ||
      hasRevenueSchedule !== 'available' ||
      hasGeoCoordinates !== 'available',
    findings,
    nonInferenceVerdict: NON_INFERENCE_VERDICT,
  };
}

/**
 * Resolves a State/UT Wetland Authority profile with strictly allowlisted HTTPS links
 * and verification freshness status.
 * @param {object} profile
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function resolveStateProfile(profile, referenceDate = CATALOG_REFERENCE_DATE) {
  const inventoryCheck = isSafeAuthorityUrl(profile?.inventoryPortalUrl);
  const atlasCheck = isSafeAuthorityUrl(profile?.atlasPortalUrl);
  const notificationCheck = isSafeAuthorityUrl(profile?.notificationPortalUrl);
  return {
    ...profile,
    safeInventoryUrl: inventoryCheck.valid ? inventoryCheck.normalizedUrl : '',
    safeAtlasUrl: atlasCheck.valid ? atlasCheck.normalizedUrl : '',
    safeNotificationUrl: notificationCheck.valid ? notificationCheck.normalizedUrl : '',
    freshness: evaluateSourceFreshness(profile?.lastVerifiedDate, referenceDate),
  };
}

/**
 * Resolves an inventory/notification catalog record safely with URL checks, freshness,
 * deadline tracking, and boundary-status diagnostics.
 * @param {object} rawRecord
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function resolveWetlandRecord(rawRecord, referenceDate = CATALOG_REFERENCE_DATE) {
  const primaryCheck = isSafeAuthorityUrl(rawRecord.sourceUrl);
  const notificationCheck = isSafeAuthorityUrl(rawRecord.notificationRecordUrl);
  const freshness = evaluateSourceFreshness(rawRecord.lastVerifiedDate, referenceDate);

  const boundaryAssessment = evaluateBoundaryRecord({
    recordStatus: rawRecord.recordStatus,
    scaleDenominator: rawRecord.scaleDenominator,
    imageryOrSurveyYear: rawRecord.imageryOrSurveyYear,
    hasRevenueSchedule: rawRecord.hasRevenueSchedule,
    hasGeoCoordinates: rawRecord.hasGeoCoordinates,
    seasonalCoverage: rawRecord.seasonalCoverage,
    statutoryOverlap: rawRecord.statutoryOverlap,
    referenceDate,
  });

  let deadlineStatus = 'not_published';
  let deadlineDaysRemaining = null;
  if (isValidIsoDate(rawRecord.objectionDeadline)) {
    const delta = diffDays(referenceDate, rawRecord.objectionDeadline);
    deadlineDaysRemaining = delta;
    if (delta > 0) deadlineStatus = 'open_future';
    else if (delta === 0) deadlineStatus = 'deadline_today';
    else deadlineStatus = 'past_deadline';
  }

  return {
    ...rawRecord,
    freshness,
    safeSourceUrl: primaryCheck.valid ? primaryCheck.normalizedUrl : '',
    sourceLinkStatus: primaryCheck.status,
    safeNotificationRecordUrl: notificationCheck.valid ? notificationCheck.normalizedUrl : '',
    notificationLinkStatus: notificationCheck.status,
    boundaryAssessment,
    deadlineStatus,
    deadlineDaysRemaining,
    nonIllegalityNotice: NON_INFERENCE_VERDICT,
  };
}

/**
 * Filters resolved wetland records deterministically.
 * @param {readonly object[]} records
 * @param {object} [filters]
 * @returns {object[]}
 */
export function filterWetlandRecords(
  records,
  {
    recordStatus = 'all',
    freshness = 'all',
    provenanceType = 'all',
    query = '',
  } = {},
) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return (Array.isArray(records) ? records : []).filter((rec) => {
    if (recordStatus !== 'all' && rec.recordStatus !== recordStatus) return false;
    if (freshness !== 'all' && rec.freshness?.status !== freshness) return false;
    if (provenanceType !== 'all' && rec.provenanceType !== provenanceType) return false;
    if (q) {
      const haystack = [
        rec.title,
        rec.jurisdiction,
        rec.authorityName,
        rec.notificationNumber,
        rec.summary,
        rec.statutoryOverlap,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filters the competent authority directory by role category and search query.
 * @param {object} [filters]
 * @returns {object[]}
 */
export function filterAuthorities({ roleCategory = 'all', query = '' } = {}) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return AUTHORITY_DIRECTORY.filter((auth) => {
    if (roleCategory !== 'all' && auth.roleCategory !== roleCategory) return false;
    if (q) {
      const haystack = [auth.name, auth.jurisdiction, auth.roleSummary, auth.whenToContact]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  }).map((auth) => {
    const check = isSafeAuthorityUrl(auth.officialUrl);
    return {
      ...auth,
      safeOfficialUrl: check.valid ? check.normalizedUrl : '',
    };
  });
}

/**
 * Resolves checklist items with safe HTTPS source URLs.
 * @returns {object[]}
 */
export function resolveChecklistItems() {
  return OBJECTION_CHECKLIST.map((item) => {
    const check = isSafeAuthorityUrl(item.sourceUrl);
    return {
      ...item,
      safeSourceUrl: check.valid ? check.normalizedUrl : '',
    };
  });
}

/**
 * Validates a citizen-prepared representation draft against completeness, PII protection,
 * and anti-illegality-inference guardrails.
 * @param {object} draft
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateRepresentationDraft(draft = {}) {
  const errors = [];
  const noticeReference =
    typeof draft.noticeReference === 'string' ? draft.noticeReference.trim() : '';
  const wetlandAndLocation =
    typeof draft.wetlandAndLocation === 'string' ? draft.wetlandAndLocation.trim() : '';
  const factualObservation =
    typeof draft.factualObservation === 'string' ? draft.factualObservation.trim() : '';
  const authorityQuestions =
    typeof draft.authorityQuestions === 'string' ? draft.authorityQuestions.trim() : '';
  const selectedGrounds = Array.isArray(draft.selectedGrounds) ? draft.selectedGrounds : [];

  if (!noticeReference) {
    errors.push(
      'Enter the official notification reference, inventory code, or State Wetland Authority you are addressing.',
    );
  }
  if (!wetlandAndLocation) {
    errors.push(
      'Enter a non-identifying wetland name and Village/Ward/Survey reference without personal contact or home address details.',
    );
  }
  if (selectedGrounds.length === 0 && factualObservation.length < 15) {
    errors.push(
      'Select at least one factual ground or provide a factual boundary/document observation (15+ characters).',
    );
  }

  const combined = [
    noticeReference,
    wetlandAndLocation,
    factualObservation,
    authorityQuestions,
  ].join('\n');
  const piiCheck = scanSensitiveInput(combined);
  if (piiCheck.hasSensitive) {
    errors.push(
      `Personal/sensitive identifiers detected (${piiCheck.categories.join(', ')}). Remove phone numbers, emails, Aadhaar, PAN, IFSC, UPI, or credentials before generating a brief.`,
    );
  }

  const unsafeCheck = scanUnsafeClaims(combined);
  if (unsafeCheck.hasUnsafeClaim) {
    errors.push(...unsafeCheck.reasons);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds a structured, redacted, source-backed citizen representation & verification brief.
 * @param {object} draft
 * @param {object | null} [selectedRecord]
 * @returns {string}
 */
export function buildRepresentationBrief(draft = {}, selectedRecord = null) {
  const safeNotice = redactSensitiveText(String(draft.noticeReference || '').trim());
  const safeLocation = redactSensitiveText(String(draft.wetlandAndLocation || '').trim());
  const safeObservation = redactSensitiveText(String(draft.factualObservation || '').trim());
  const safeQuestions = redactSensitiveText(String(draft.authorityQuestions || '').trim());
  const selectedGroundIds = Array.isArray(draft.selectedGrounds) ? draft.selectedGrounds : [];
  const attachedIds = Array.isArray(draft.attachedEvidenceIds) ? draft.attachedEvidenceIds : [];

  const groundLines = OBJECTION_GROUNDS.filter((g) => selectedGroundIds.includes(g.id)).map(
    (g) => `- ${g.label} [Ref: ${g.documentRef}]`,
  );
  const checklistLines = OBJECTION_CHECKLIST.filter((c) => attachedIds.includes(c.id)).map(
    (c) => `- [Prepared] ${c.title} (Doc Ref: ${c.documentReference})`,
  );

  const lines = [
    'CITIZEN WETLAND REPRESENTATION & VERIFICATION BRIEF (DRAFT ONLY — NOT AN OFFICIAL FILING)',
    '============================================================================================',
    `Target Notice / Authority Reference: ${safeNotice}`,
    `Wetland & Survey/Locality Reference: ${safeLocation}`,
    '',
    '1. Linked Reference Context',
    ...(selectedRecord
      ? [
          `- Record: ${selectedRecord.title}`,
          `- Authority: ${selectedRecord.authorityName}`,
          `- Status Classification: ${selectedRecord.boundaryAssessment?.statusLabel || MISSING_FIELD_LABEL}`,
          `- Legally Notified Boundary?: ${selectedRecord.boundaryAssessment?.legallyNotified ? 'Yes (verify cadastral/pillar alignment)' : 'No / Draft / Unverified'}`,
          `- Notification / Atlas Reference: ${selectedRecord.notificationNumber || MISSING_FIELD_LABEL}`,
          `- Primary Official Link: ${selectedRecord.safeSourceUrl || MISSING_FIELD_LABEL}`,
          ...(selectedRecord.safeNotificationRecordUrl
            ? [`- Secondary Notification/Map Link: ${selectedRecord.safeNotificationRecordUrl}`]
            : []),
        ]
      : ['- No catalog entry selected; attach the State Gazette / Brief Document reference manually.']),
    '',
    '2. Factual Grounds for Representation or Verification',
    ...(groundLines.length ? groundLines : ['- No specific ground selected']),
    '',
    '3. Factual Document & Boundary Observation (No Inference of Illegality)',
    safeObservation || '- (None added)',
    '',
    '4. Checked Document & Source References',
    ...(checklistLines.length ? checklistLines : ['- No checklist documents marked prepared yet']),
    '',
    '5. Specific Clarifications / Records Requested from Competent Authority',
    safeQuestions ||
      '- Please confirm whether a Rule 7 Gazette notification and Brief Document exist, share the 1:4,000 cadastral map/geo-coordinates, and verify any proposed/ongoing activity permissions under Rule 4.',
    '',
    `Guardrail: ${NON_ILLEGALITY_GUARDRAIL}`,
  ];

  return lines.join('\n');
}

/**
 * Exports resolved wetland records to CWE-1236-safe CSV.
 * @param {readonly object[]} records
 * @returns {string}
 */
export function exportRecordsToCsv(records = []) {
  const headers = [
    'ID',
    'Title',
    'Jurisdiction',
    'Provenance',
    'Record Status',
    'Legally Notified',
    'Notification Ref',
    'Last Verified',
    'Freshness',
    'Official URL',
  ];
  const rows = [headers.map(sanitizeCsvCell).join(',')];

  for (const rec of records) {
    rows.push(
      [
        rec.id,
        rec.title,
        rec.jurisdiction,
        rec.isIllustrativeDemo ? 'Illustrative Demo' : 'Official Portal',
        rec.boundaryAssessment?.statusLabel || rec.recordStatus,
        rec.boundaryAssessment?.legallyNotified ? 'Yes (verify pillars)' : 'No / Draft / Screening',
        rec.notificationNumber || MISSING_FIELD_LABEL,
        rec.lastVerifiedDate || MISSING_FIELD_LABEL,
        rec.freshness?.status || 'unverified',
        rec.safeSourceUrl || MISSING_FIELD_LABEL,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}

export { STATE_AUTHORITY_PROFILES };
