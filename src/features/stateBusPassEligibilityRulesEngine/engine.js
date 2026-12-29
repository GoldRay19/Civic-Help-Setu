/**
 * @file engine.js
 * @description Pure deterministic rules engine for the State Bus Pass Eligibility
 * and Renewal Rules Engine (#7286). Evaluates jurisdiction/operator rules,
 * version history, operator exceptions, source freshness, renewal timelines,
 * document variants, rejection/correction paths, and privacy-safe exports.
 */

import {
  DOCUMENT_VARIANTS,
  ELIGIBILITY_RULES,
  ESCALATION_TIERS,
  NON_CONFLATION_NOTICE,
  OFFICIAL_SOURCES,
  OPERATOR_INDEX,
  OPERATORS,
  PASS_CATEGORY_META,
  REJECTION_AND_CORRECTION_CATALOG,
  REJECTION_INDEX,
  RULE_VERSION_HISTORY,
  RULES_ENGINE_META,
  SERVICE_CLASS_META,
  SOURCE_INDEX,
} from './catalog.js';
import { escapeCsvCell, redactPassNote, safeShareableHttpsUrl } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  diffIsoDays,
  isValidIsoDate,
  STALE_AFTER_DAYS,
  validateEligibilityInput,
} from './schema.js';

export const VERDICT_CODES = Object.freeze({
  POTENTIALLY_ELIGIBLE: 'potentially_eligible_verify_official',
  CONDITIONAL_WITH_EXCEPTIONS: 'conditionally_eligible_with_exceptions',
  NOT_ELIGIBLE_UNDER_RULE: 'not_eligible_under_rule',
  CANNOT_DETERMINE: 'cannot_determine_missing_or_conflicting_data',
  WRONG_MODE: 'wrong_mode_railway_or_metro',
  CHECK_STALE_OR_EXPIRED: 'check_operator_rule_expired_or_stale',
  VALIDATION_ERROR: 'validation_error',
});

/**
 * Evaluates a source record's freshness, validity window, URL safety, and data gaps.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      ageDays: null,
      isExpired: false,
      isStale: false,
      isConflicting: false,
      isMissingFields: false,
      isUnavailable: true,
      hasValidHttpsUrl: false,
      safeUrl: '',
      warnings: ['Source record is missing or unavailable.'],
    };
  }

  const safeUrl = safeShareableHttpsUrl(source.url || '');
  const hasValidHttpsUrl = Boolean(safeUrl);
  const ageDays = source.lastVerifiedDate ? diffIsoDays(source.lastVerifiedDate, refDate) : null;
  const expiredByDate = source.validUntil ? diffIsoDays(source.validUntil, refDate) > 0 : false;
  const isExpired = source.dataStatus === 'expired' || expiredByDate;
  const isUnavailable = source.dataStatus === 'unavailable' || !hasValidHttpsUrl;
  const isConflicting =
    source.dataStatus === 'conflicting' ||
    (Array.isArray(source.conflictsWith) && source.conflictsWith.length > 0);
  const isMissingFields =
    source.dataStatus === 'missing_fields' ||
    (Array.isArray(source.missingFields) && source.missingFields.length > 0);
  const isStale =
    source.dataStatus === 'stale' ||
    (ageDays !== null && ageDays > STALE_AFTER_DAYS) ||
    !source.lastVerifiedDate;

  const warnings = [];
  if (isExpired) {
    warnings.push(
      source.validUntil
        ? `Expired after ${source.validUntil}; verify whether a replacement circular exists.`
        : 'Marked expired; do not rely on this circular as active.',
    );
  }
  if (isUnavailable) {
    warnings.push(
      'Official URL is unavailable or invalid; no replacement URL is invented. Verify at the operator depot or national services directory.',
    );
  }
  if (isConflicting) {
    warnings.push(
      'Conflicting official notices exist for this rule; confirm directly on the official portal or depot before deadline.',
    );
  }
  if (isStale) {
    warnings.push(
      ageDays !== null
        ? `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day review window). Re-verify on the official portal.`
        : 'Last-verified date is missing; re-verify on the official portal.',
    );
  }
  if (isMissingFields && Array.isArray(source.missingFields) && source.missingFields.length > 0) {
    warnings.push(`Missing/unverified fields: ${source.missingFields.join(', ')}.`);
  }

  let status = 'verified';
  if (isUnavailable) status = 'unavailable';
  else if (isExpired) status = 'expired';
  else if (isConflicting) status = 'conflicting';
  else if (isStale) status = 'stale';
  else if (isMissingFields) status = 'missing_fields';

  return {
    status,
    ageDays,
    isExpired,
    isStale,
    isConflicting,
    isMissingFields,
    isUnavailable,
    hasValidHttpsUrl,
    safeUrl,
    warnings,
  };
}

function getOperatorById(operatorId) {
  return OPERATOR_INDEX[operatorId] || OPERATOR_INDEX.other_srtc;
}

function getSourceWithFreshness(sourceId, referenceDate) {
  const source = SOURCE_INDEX[sourceId] || null;
  if (!source) {
    return {
      id: sourceId || 'unknown',
      title: 'Unlinked official source',
      authority: 'Unknown',
      jurisdiction: 'Not specified',
      url: '',
      dataStatus: 'unavailable',
      dataKind: 'illustrative_edge_case',
      lastVerifiedDate: null,
      freshness: evaluateSourceFreshness(null, referenceDate),
    };
  }
  return {
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  };
}

/**
 * Returns document variants for a category, filtered or prioritized by workflow.
 */
export function getDocumentVariants(
  passCategory,
  workflow = 'new_application',
  operatorId = 'other_srtc',
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const variants = DOCUMENT_VARIANTS[passCategory] || DOCUMENT_VARIANTS.regular_commuter;
  const operator = getOperatorById(operatorId);
  const prioritized = [...variants].sort((a, b) => {
    const aMatch = a.workflow === workflow ? 0 : 1;
    const bMatch = b.workflow === workflow ? 0 : 1;
    return aMatch - bMatch;
  });

  const extraOperatorNote =
    operator.id === 'tamil_nadu_mtc' && passCategory === 'student'
      ? 'For Tamil Nadu schools, verify EMIS mapping with your school office.'
      : operator.id === 'karnataka_bmtc' && passCategory === 'student'
        ? 'BMTC smart passes are applied via Seva Sindhu and collected at notified TTMC counters.'
        : operator.id === 'telangana_tgsrtc' && passCategory === 'disability'
          ? 'TGSRTC verifies SADAREM / UDID details at designated pass counters.'
          : operator.id === 'andhra_pradesh_apsrtc' && passCategory === 'disability'
            ? 'Check current SADAREM / UDID verification steps on buspassonline.apsrtconline.in.'
            : operator.id === 'maharashtra_msrtc' && passCategory === 'senior_citizen'
              ? 'Carry accepted DOB proof and check NCMC/depot registration for 65–74 or 75+ Amrit Varishtha slabs.'
              : '';

  return prioritized.map((variant) => ({
    ...variant,
    source: getSourceWithFreshness(variant.sourceId, referenceDate),
    operatorSpecificNote: extraOperatorNote,
  }));
}

/**
 * Returns ordered version history for a rule family so citizens/reviewers can
 * inspect superseded versions and change summaries.
 */
export function compareRuleVersions(passCategory) {
  const entries = RULE_VERSION_HISTORY.filter((item) => item.ruleFamily === passCategory);
  if (entries.length === 0) {
    return { current: null, superseded: [], all: [] };
  }
  const current = entries.find((item) => !item.supersededBy) || entries[entries.length - 1];
  const superseded = entries.filter((item) => item.id !== current.id);
  return {
    current: { ...current, source: SOURCE_INDEX[current.sourceId] || null },
    superseded: superseded.map((item) => ({ ...item, source: SOURCE_INDEX[item.sourceId] || null })),
    all: entries.map((item) => ({
      ...item,
      isCurrent: item.id === current.id,
      source: SOURCE_INDEX[item.sourceId] || null,
    })),
  };
}

/**
 * Calculates renewal status, calendar day countdown, and operator-aware renewal path.
 */
export function buildRenewalPlan(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const operator = getOperatorById(input.operatorId);
  const operatorSource = getSourceWithFreshness(operator.sourceId, refDate);
  const expiryDate = input.expiryDate || '';

  if (expiryDate && !isValidIsoDate(expiryDate)) {
    return {
      status: 'invalid_date',
      daysRemaining: null,
      windowStatus: 'invalid_date',
      headline: 'Enter a valid expiry date in YYYY-MM-DD format.',
      recommendedChannel: operator.supportsOnlineRenewal
        ? `Official online portal (${operator.passPortalUrl}) or depot pass counter`
        : 'Issuing SRTC depot pass counter',
      warnings: ['Expiry date is not a valid calendar date.'],
      steps: [],
      source: operatorSource,
      conflict: operator.renewalWindowConflict || null,
    };
  }

  let daysRemaining = null;
  let status = 'expiry_not_provided';
  let headline = 'Expiry date not provided — check printed validity before travelling.';

  if (expiryDate) {
    daysRemaining = diffIsoDays(refDate, expiryDate);
    if (daysRemaining < 0) {
      status = 'expired';
      headline = `Pass expired ${Math.abs(daysRemaining)} day${Math.abs(daysRemaining) === 1 ? '' : 's'} ago (${expiryDate}). Renew before travelling on a concession fare.`;
    } else if (daysRemaining === 0) {
      status = 'expires_today';
      headline = `Pass expires today (${expiryDate}). Renew before end of validity to avoid full single-journey fares.`;
    } else if (daysRemaining <= 7) {
      status = 'due_within_7_days';
      headline = `Pass expires in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} (${expiryDate}). Check renewal window immediately.`;
    } else if (daysRemaining <= 30) {
      status = 'upcoming_30_days';
      headline = `Pass expires in ${daysRemaining} days (${expiryDate}). Prepare renewal documents ahead of deadline.`;
    } else {
      status = 'active_window';
      headline = `${daysRemaining} days remaining until ${expiryDate}. Check annual re-attestation rules before the expiry month.`;
    }
  }

  const warnings = [...operatorSource.freshness.warnings];
  let windowStatus = 'not_verified';
  if (operator.renewalWindowConflict) {
    windowStatus = 'conflicting';
    warnings.push(operator.renewalWindowConflict.note);
  } else if (operator.renewalAdvanceWindowDays === null) {
    warnings.push(
      'Exact advance renewal window (days before expiry) is NOT verified in this catalog. Confirm directly on the official portal or depot counter.',
    );
  } else {
    windowStatus = 'verified';
  }

  if (input.passCategory === 'disability' && input.disabilityCertType === 'temporary_udid_expired') {
    warnings.push(
      'Temporary disability certificate is marked expired — renew with the District Medical Board before applying for bus-pass renewal.',
    );
  }

  const recommendedChannel = operator.supportsOnlineRenewal
    ? `Online portal (${operator.passPortalUrl}) with depot counter fallback for card printing/biometrics`
    : `Issuing depot pass counter (check ${operator.officialPortalUrl} for any newly launched online workflow)`;

  const steps = [
    `Verify whether ${operator.code} requires online renewal or counter re-attestation for your category.`,
    input.passCategory === 'student'
      ? 'Confirm if a fresh academic-year Principal/Registrar attestation or EMIS check is required.'
      : input.passCategory === 'disability'
        ? 'Check whether your UDID / SADAREM certificate is permanent or expiring soon.'
        : 'Carry existing smart card/pass and accepted government ID proof.',
    operator.renewalWindowConflict
      ? `Resolve the conflicting window notice (${operator.renewalWindowConflict.portalDays}-day portal vs ${operator.renewalWindowConflict.depotDays}-day depot) directly with ${operator.code}.`
      : 'Confirm the exact advance renewal window and any renewal fees on the official portal before paying.',
    'Keep the renewal acknowledgement receipt until the renewed pass or smart card shows active validity.',
  ];

  return {
    status,
    daysRemaining,
    windowStatus,
    referenceDate: refDate,
    expiryDate: expiryDate || null,
    headline,
    recommendedChannel,
    warnings: Array.from(new Set(warnings)),
    steps,
    source: operatorSource,
    conflict: operator.renewalWindowConflict || null,
  };
}

/**
 * Resolves the 5-tier escalation ladder linked to verified official sources.
 */
export function resolveEscalationLadder(operatorId, rejectionCode = 'none', referenceDate = DEFAULT_REFERENCE_DATE) {
  const operator = getOperatorById(operatorId);
  const rejection = REJECTION_INDEX[rejectionCode] || REJECTION_INDEX.none;
  const preferredOrder = rejection.recommendedTierOrder || ['institutional', 'state', 'district', 'central'];

  const tiers = ESCALATION_TIERS.filter((tier) => {
    if (tier.level === 'municipal' && operator.authorityLevel !== 'municipal') return false;
    return true;
  }).map((tier) => {
    const channelUrl =
      tier.level === 'state'
        ? operator.grievancePortalUrl || operator.officialPortalUrl
        : tier.level === 'municipal'
          ? operator.officialPortalUrl
          : getSourceWithFreshness(tier.sourceId, referenceDate).freshness.safeUrl;
    const isRecommended = preferredOrder.includes(tier.level);
    return {
      ...tier,
      channelUrl: safeShareableHttpsUrl(channelUrl || ''),
      isRecommended,
      source: getSourceWithFreshness(
        tier.level === 'state' ? operator.grievanceSourceId || tier.sourceId : tier.sourceId,
        referenceDate,
      ),
    };
  });

  return tiers.sort((a, b) => a.order - b.order);
}

/**
 * Builds a structured rejection & correction plan with privacy-safe guidance.
 */
export function buildCorrectionPlan(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const operator = getOperatorById(input.operatorId);
  const issue = REJECTION_INDEX[input.issueCode] || REJECTION_INDEX.none;
  const docs = getDocumentVariants(
    input.passCategory || 'student',
    'correction',
    operator.id,
    referenceDate,
  );
  const escalation = resolveEscalationLadder(operator.id, issue.id, referenceDate);
  const source = getSourceWithFreshness(issue.sourceId, referenceDate);

  return {
    issue,
    operator,
    source,
    correctiveSteps: issue.correctiveSteps,
    documentVariants: docs,
    escalationLadder: escalation,
    safeguardReminder:
      'Never submit applications or grievances through Civic Help Setu. Save only masked notes here and file directly on the official operator or grievance portal.',
  };
}

/**
 * Main deterministic eligibility & rules evaluation entry point.
 */
export function evaluateEligibility(rawInput = {}, overrideReferenceDate = null) {
  const referenceDate = isValidIsoDate(overrideReferenceDate || rawInput.referenceDate)
    ? overrideReferenceDate || rawInput.referenceDate
    : DEFAULT_REFERENCE_DATE;

  const validOperatorIds = OPERATORS.map((op) => op.id);
  const validation = validateEligibilityInput({ ...rawInput, referenceDate }, validOperatorIds);

  if (!validation.valid) {
    return {
      ok: false,
      verdict: VERDICT_CODES.VALIDATION_ERROR,
      verdictLabel: 'Check highlighted form fields',
      plainExplanation:
        'Some required details are missing or invalid. Fix the highlighted inputs before evaluating eligibility rules.',
      validationErrors: validation.errors,
      ruleTrace: [],
      operatorExceptions: [],
      dataQualityAlerts: [],
      documentVariants: [],
      nextSteps: ['Resolve the validation errors above and run the rule check again.'],
      sources: [],
      feeInfo: null,
      deadlineInfo: null,
      ruleVersionInfo: null,
      renewalPlan: null,
      nonConflationNotice: NON_CONFLATION_NOTICE,
      referenceDate,
    };
  }

  const input = { ...rawInput, referenceDate };
  const operator = getOperatorById(input.operatorId);
  const rule = ELIGIBILITY_RULES.find((r) => r.category === input.passCategory) || ELIGIBILITY_RULES[0];
  const ruleSource = getSourceWithFreshness(rule.sourceId, referenceDate);
  const operatorSource = getSourceWithFreshness(operator.sourceId, referenceDate);
  const grievanceSource = getSourceWithFreshness(operator.grievanceSourceId, referenceDate);

  const ruleTrace = [];
  const dataQualityAlerts = [];
  const nextSteps = [];
  const exceptions = [...operator.operatorExceptions];
  let hasBlocker = false;
  let hasUncertainty = false;
  let hasExceptionFlag = false;

  // 1. Source freshness checks
  if (operatorSource.freshness.warnings.length > 0) {
    dataQualityAlerts.push(...operatorSource.freshness.warnings.map((w) => `${operator.code}: ${w}`));
    if (
      operatorSource.freshness.isConflicting ||
      operatorSource.freshness.isExpired ||
      operatorSource.freshness.isStale ||
      operatorSource.freshness.isUnavailable
    ) {
      hasUncertainty = true;
    }
  }
  if (ruleSource.freshness.warnings.length > 0) {
    dataQualityAlerts.push(...ruleSource.freshness.warnings.map((w) => `${rule.id}: ${w}`));
    if (ruleSource.freshness.isExpired || ruleSource.freshness.isStale || ruleSource.freshness.isConflicting) {
      hasUncertainty = true;
    }
  }

  ruleTrace.push({
    step: 'jurisdiction_and_source',
    outcome: operatorSource.freshness.status === 'verified' ? 'pass' : 'caution',
    label: `Operator matched: ${operator.code} (${operator.jurisdiction})`,
    detail: `Linked source status: ${operatorSource.freshness.status.replace(/_/g, ' ')} (last verified ${operatorSource.lastVerifiedDate || 'not recorded'}).`,
    sourceId: operatorSource.id,
  });

  // 2. Non-conflation Railway / Metro check
  if (input.serviceClass === 'railway_or_metro') {
    ruleTrace.push({
      step: 'transport_mode_check',
      outcome: 'block',
      label: 'Cross-mode mismatch: Indian Railways / Metro selected',
      detail: NON_CONFLATION_NOTICE,
      sourceId: 'src-railways-boundary',
    });
    return {
      ok: true,
      verdict: VERDICT_CODES.WRONG_MODE,
      verdictLabel: 'State bus passes do NOT apply to trains or metro',
      plainExplanation:
        'You selected Indian Railways or Metro rail. State Road-Transport Bus Passes cannot be used on trains or metro services, and railway passes cannot be used on state buses.',
      validationErrors: {},
      operator,
      matchedRule: rule,
      ruleTrace,
      operatorExceptions: exceptions,
      dataQualityAlerts,
      documentVariants: [],
      nextSteps: [
        'Choose Ordinary, Express, AC/Volvo, or Inter-State if you plan to travel on a state bus.',
        'For Indian Railways concessions or season tickets, check official railway channels directly (indianrailways.gov.in).',
      ],
      sources: [operatorSource, ruleSource, getSourceWithFreshness('src-railways-boundary', referenceDate)],
      feeInfo: { ...rule.feeInfo, source: operatorSource },
      deadlineInfo: { ...rule.deadlineInfo, source: operatorSource },
      ruleVersionInfo: compareRuleVersions(input.passCategory),
      renewalPlan: null,
      nonConflationNotice: NON_CONFLATION_NOTICE,
      referenceDate,
    };
  }

  // 3. Service class rules
  const classNote = operator.serviceClassRules[input.serviceClass] || 'Verify service-class coverage with the issuing operator.';
  if (input.serviceClass === 'ac_volvo' || input.serviceClass === 'interstate') {
    hasExceptionFlag = true;
    ruleTrace.push({
      step: 'service_class_check',
      outcome: 'caution',
      label: `Service class restriction check: ${SERVICE_CLASS_META[input.serviceClass].label}`,
      detail: classNote,
      sourceId: operatorSource.id,
    });
  } else {
    ruleTrace.push({
      step: 'service_class_check',
      outcome: input.serviceClass === 'express' ? 'caution' : 'pass',
      label: `Service class: ${SERVICE_CLASS_META[input.serviceClass].label}`,
      detail: classNote,
      sourceId: operatorSource.id,
    });
    if (input.serviceClass === 'express') hasExceptionFlag = true;
  }

  // 4. Category-specific branching
  if (input.passCategory === 'student') {
    if (input.studentMode === 'coaching_private') {
      hasBlocker = true;
      ruleTrace.push({
        step: 'student_institution_mode',
        outcome: 'block',
        label: 'Private coaching institute selected',
        detail:
          'Most SRTC student concession circulars cover recognized regular schools, colleges, ITIs, and universities—not private coaching institutes. Verify any rare local exception with the depot.',
        sourceId: rule.sourceId,
      });
    } else if (input.studentMode === 'distance_or_open') {
      hasUncertainty = true;
      ruleTrace.push({
        step: 'student_institution_mode',
        outcome: 'unknown',
        label: 'Distance / open-learning enrollment',
        detail:
          'Eligibility for distance/open students varies by operator and is NOT verified uniformly in this catalog. Confirm directly with the issuing SRTC circular.',
        sourceId: rule.sourceId,
      });
    } else if (input.studentMode === 'unknown') {
      hasUncertainty = true;
      ruleTrace.push({
        step: 'student_institution_mode',
        outcome: 'unknown',
        label: 'Institution recognition status unknown',
        detail: 'Cannot confirm student concession eligibility until regular/recognized enrollment is verified.',
        sourceId: rule.sourceId,
      });
    } else {
      ruleTrace.push({
        step: 'student_institution_mode',
        outcome: 'pass',
        label: 'Regular / recognized institution enrollment',
        detail: 'Matches baseline eligibility condition subject to current academic-year attestation.',
        sourceId: rule.sourceId,
      });
    }

    if (!input.hasInstitutionAttestation) {
      hasExceptionFlag = true;
      ruleTrace.push({
        step: 'student_attestation',
        outcome: 'caution',
        label: 'Institution attestation not yet ready',
        detail: 'Principal/Registrar signature & seal or digital portal mapping (e.g., EMIS / Seva Sindhu) will be required before issuance.',
        sourceId: operatorSource.id,
      });
      nextSteps.push('Obtain current academic-year Principal/Registrar attestation or check digital portal institution mapping.');
    }
  } else if (input.passCategory === 'senior_citizen') {
    const parsedAge =
      input.applicantAge === '' || input.applicantAge === null || input.applicantAge === undefined
        ? null
        : Number(input.applicantAge);

    if (operator.seniorAgeThreshold === null) {
      hasUncertainty = true;
      ruleTrace.push({
        step: 'senior_age_slab',
        outcome: 'unknown',
        label: `Senior age cutoff NOT verified for ${operator.code}`,
        detail: `This catalog does not assume 60+ or 65+ where ${operator.code}’s exact current circular is unverified. Check ${operator.officialPortalUrl} for the exact age threshold.`,
        sourceId: operatorSource.id,
      });
    } else if (parsedAge === null) {
      hasUncertainty = true;
      ruleTrace.push({
        step: 'senior_age_slab',
        outcome: 'unknown',
        label: 'Applicant age not provided',
        detail: `${operator.code} verified slabs include ${operator.seniorAgeThreshold}+ concession${operator.seniorFullWaiverAge ? ` and ${operator.seniorFullWaiverAge}+ Amrit Varishtha Nagrik` : ''}. Enter age or check DOB proof.`,
        sourceId: operatorSource.id,
      });
    } else if (parsedAge < operator.seniorAgeThreshold) {
      hasBlocker = true;
      ruleTrace.push({
        step: 'senior_age_slab',
        outcome: 'block',
        label: `Age ${parsedAge} is below ${operator.code}’s verified ${operator.seniorAgeThreshold}+ threshold`,
        detail: `Consider a regular commuter pass or confirm whether any other state concession category applies.`,
        sourceId: operatorSource.id,
      });
    } else if (operator.seniorFullWaiverAge && parsedAge >= operator.seniorFullWaiverAge) {
      ruleTrace.push({
        step: 'senior_age_slab',
        outcome: 'pass',
        label: `Age ${parsedAge} falls within ${operator.code}’s ${operator.seniorFullWaiverAge}+ slab (Amrit Varishtha Nagrik)`,
        detail: 'Verify current bus-class exclusions (e.g., AC Shivneri) and required DOB/NCMC card rules on msrtc.maharashtra.gov.in.',
        sourceId: operatorSource.id,
      });
    } else {
      ruleTrace.push({
        step: 'senior_age_slab',
        outcome: 'pass',
        label: `Age ${parsedAge} meets ${operator.code}’s verified ${operator.seniorAgeThreshold}+ threshold`,
        detail: 'Verify current discount percentage, residency rules, and NCMC/card requirements on the official portal.',
        sourceId: operatorSource.id,
      });
    }
  } else if (input.passCategory === 'disability') {
    const pct =
      input.disabilityPercent === '' || input.disabilityPercent === null || input.disabilityPercent === undefined
        ? null
        : Number(input.disabilityPercent);

    if (input.disabilityCertType === 'temporary_udid_expired') {
      hasBlocker = true;
      ruleTrace.push({
        step: 'disability_cert_status',
        outcome: 'block',
        label: 'Temporary UDID / medical certificate is expired',
        detail: 'Expired temporary certificates can be rejected by portals and conductors. Renew through the District Medical Board before applying for the pass.',
        sourceId: 'src-depwd-udid',
      });
      nextSteps.push('Renew your expired temporary disability certificate through the District Medical Board / Swavlamban portal first.');
    } else if (input.disabilityCertType === 'missing_or_unknown') {
      hasUncertainty = true;
      ruleTrace.push({
        step: 'disability_cert_status',
        outcome: 'unknown',
        label: 'Disability certificate status unknown',
        detail: 'Cannot confirm eligibility without checking UDID / SADAREM certificate type and expiry date.',
        sourceId: 'src-depwd-udid',
      });
    } else {
      ruleTrace.push({
        step: 'disability_cert_status',
        outcome: input.disabilityCertType === 'state_board_only' ? 'caution' : 'pass',
        label: `Certificate type: ${input.disabilityCertType.replace(/_/g, ' ')}`,
        detail: 'Permanent/unexpired UDID or recognized state medical board certificates (e.g., SADAREM) are verified under state SRTC rules.',
        sourceId: 'src-depwd-udid',
      });
    }

    if (pct === null) {
      hasUncertainty = true;
      ruleTrace.push({
        step: 'disability_benchmark_percent',
        outcome: 'unknown',
        label: 'Disability percentage not provided',
        detail: 'Standard RPwD benchmark concession checks generally use >=40%. Check your certificate and operator circular.',
        sourceId: 'src-depwd-udid',
      });
    } else if (pct < 40) {
      hasBlocker = true;
      ruleTrace.push({
        step: 'disability_benchmark_percent',
        outcome: 'block',
        label: `Entered ${pct}% is below the 40% benchmark disability standard`,
        detail: 'State SRTC disability concessions generally require >=40% benchmark disability. Check with the operator if any rare state-specific exception applies.',
        sourceId: 'src-depwd-udid',
      });
    } else {
      ruleTrace.push({
        step: 'disability_benchmark_percent',
        outcome: 'pass',
        label: `Entered ${pct}% meets the >=40% benchmark disability threshold`,
        detail: 'Carry verifiable UDID / SADAREM proof; escort/companion concessions depend on explicit endorsement.',
        sourceId: 'src-depwd-udid',
      });
    }

    if (input.needsEscort) {
      hasExceptionFlag = true;
      ruleTrace.push({
        step: 'escort_endorsement',
        outcome: 'caution',
        label: 'Escort / companion pass requested',
        detail: 'Escort travel is NOT automatic across all operators or disabilities. Verify explicit escort endorsement on the official certificate and SRTC circular.',
        sourceId: 'src-depwd-udid',
      });
    }
  } else if (input.passCategory === 'women_scheme') {
    hasExceptionFlag = true;
    ruleTrace.push({
      step: 'women_scheme_scope',
      outcome: 'caution',
      label: 'State-specific women bus scheme scope check',
      detail: 'Women free/concession bus travel varies sharply by state and operator (often ordinary buses only, excluding AC/Volvo/Deluxe/inter-state). Verify current notification on the official portal.',
      sourceId: operatorSource.id,
    });
  } else if (input.passCategory === 'special_notified') {
    hasUncertainty = true;
    ruleTrace.push({
      step: 'special_notified_scope',
      outcome: 'unknown',
      label: 'Special notified sub-category circular not verified here',
      detail: 'Freedom fighter, accredited journalist, chronic-illness, and other special concessions require checking the exact state notification directly.',
      sourceId: rule.sourceId,
    });
  } else {
    ruleTrace.push({
      step: 'regular_commuter_scope',
      outcome: 'pass',
      label: 'Regular paid commuter pass',
      detail: 'General commuters may purchase paid passes subject to route-slab and bus-class rules. Tapping a bank NCMC wallet alone charges standard fare unless a pass product is loaded.',
      sourceId: rule.sourceId,
    });
  }

  // 5. Domicile check
  if (input.domicileStatus === 'out_of_state') {
    hasExceptionFlag = true;
    ruleTrace.push({
      step: 'domicile_check',
      outcome: 'caution',
      label: 'Out-of-state resident selected',
      detail: 'Several SRTC free/concession passes restrict eligibility to state residents. Check accepted local address/domicile exceptions on the official portal.',
      sourceId: operatorSource.id,
    });
  } else if (input.domicileStatus === 'unknown') {
    hasUncertainty = true;
    ruleTrace.push({
      step: 'domicile_check',
      outcome: 'unknown',
      label: 'State residency status unknown',
      detail: 'Confirm whether your operator requires state domicile proof for this category.',
      sourceId: operatorSource.id,
    });
  }

  // 6. Card status / workflow nuance
  if (input.cardStatus === 'rejected') {
    hasExceptionFlag = true;
    nextSteps.push('Open the Rejection & Correction tab to identify defect fixes and official escalation steps.');
  } else if (input.cardStatus === 'lost_or_damaged') {
    hasExceptionFlag = true;
    nextSteps.push('Visit the depot pass counter for duplicate/re-issue procedures and request a written fee receipt before paying.');
  } else if (input.cardStatus === 'expired' || input.cardStatus === 'expiring_soon') {
    hasExceptionFlag = true;
    nextSteps.push('Open the Renewal Planner tab to check expiry countdown and renewal window warnings.');
  }

  // 7. Determine transparent verdict (never guarantee approval!)
  let verdict = VERDICT_CODES.POTENTIALLY_ELIGIBLE;
  let verdictLabel = 'Potentially eligible — verify current rules on the official portal';
  let plainExplanation =
    'Your inputs align with the general baseline conditions checked here. This is NOT an official approval — always confirm current fees, deadlines, and circulars on the linked official portal or depot counter.';

  if (hasBlocker) {
    verdict = VERDICT_CODES.NOT_ELIGIBLE_UNDER_RULE;
    verdictLabel = 'Likely ineligible under the checked condition — review alternatives';
    plainExplanation =
      'One or more entered conditions conflict with typical eligibility rules (for example: expired temporary certificate, age/disability threshold below rule, or private coaching exclusion). Check the step-by-step trace below and confirm any rare state exceptions with the official operator.';
  } else if (operatorSource.freshness.isExpired || operatorSource.freshness.isStale || operatorSource.freshness.isUnavailable) {
    verdict = VERDICT_CODES.CHECK_STALE_OR_EXPIRED;
    verdictLabel = 'Source is stale, expired, or unavailable — verify officially before acting';
    plainExplanation =
      'We cannot give a reliable rule match because the linked operator notice is stale, expired, or missing a reachable official URL. Re-verify directly with the operator portal or depot counter.';
  } else if (operatorSource.freshness.isConflicting || hasUncertainty) {
    verdict = VERDICT_CODES.CANNOT_DETERMINE;
    verdictLabel = 'Cannot determine reliably — missing or conflicting rule data';
    plainExplanation =
      'Key operator thresholds, certificates, or conflicting notices prevent a reliable check. We intentionally avoid guessing missing age cutoffs, renewal windows, fees, or circular terms.';
  } else if (hasExceptionFlag) {
    verdict = VERDICT_CODES.CONDITIONAL_WITH_EXCEPTIONS;
    verdictLabel = 'Conditionally eligible with operator or service-class exceptions';
    plainExplanation =
      'Baseline conditions appear aligned, but specific exceptions (bus class, domicile, escort endorsement, attestation readiness, or card status) must be satisfied before travel or issuance.';
  }

  const renewalPlan = buildRenewalPlan(input, referenceDate);
  if (operator.id === 'gujarat_gsrtc') {
    dataQualityAlerts.push(
      'GSRTC renewal conflict: portal notice cites 3 days pre-expiry while divisional depot notice cites 7 days.',
    );
  }
  if (operator.id === 'telangana_tgsrtc') {
    dataQualityAlerts.push(
      'TGSRTC missing tariff data: duplicate smart-card charges and AC upgrade differentials are not verified.',
    );
  }

  nextSteps.push(
    `Confirm current fees, exact cutoff dates, and accepted documents on ${operator.code}’s official portal (${operator.passPortalUrl}).`,
  );

  const uniqueSourcesMap = new Map();
  [operatorSource, ruleSource, grievanceSource].forEach((src) => {
    if (src && !uniqueSourcesMap.has(src.id)) uniqueSourcesMap.set(src.id, src);
  });

  if (operator.renewalWindowConflict) {
    const srcB = getSourceWithFreshness(operator.renewalWindowConflict.sourceBId, referenceDate);
    uniqueSourcesMap.set(srcB.id, srcB);
  }

  return {
    ok: true,
    verdict,
    verdictLabel,
    plainExplanation,
    validationErrors: {},
    operator,
    matchedRule: rule,
    ruleTrace,
    operatorExceptions: exceptions,
    dataQualityAlerts: Array.from(new Set(dataQualityAlerts)),
    documentVariants: getDocumentVariants(
      input.passCategory,
      input.workflow,
      operator.id,
      referenceDate,
    ),
    nextSteps: Array.from(new Set(nextSteps)),
    sources: Array.from(uniqueSourcesMap.values()),
    feeInfo: {
      ...rule.feeInfo,
      source: operatorSource,
    },
    deadlineInfo: operator.renewalWindowConflict
      ? {
          status: 'conflicting',
          summary: operator.renewalWindowConflict.note,
          source: operatorSource,
        }
      : {
          ...rule.deadlineInfo,
          source: operatorSource,
        },
    ruleVersionInfo: compareRuleVersions(input.passCategory),
    renewalPlan,
    nonConflationNotice: NON_CONFLATION_NOTICE,
    referenceDate,
  };
}

/**
 * Filters official sources by search query, jurisdiction, operator, and status.
 */
export function filterOfficialSources(filters = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const query = String(filters.query || '').trim().toLowerCase();
  const statusFilter = filters.status || 'all';
  const jurisdictionFilter = filters.jurisdiction || 'all';
  const includeIllustrative = filters.includeIllustrative !== false;

  return OFFICIAL_SOURCES.filter((src) => {
    if (!includeIllustrative && src.dataKind === 'illustrative_edge_case') return false;
    const freshness = evaluateSourceFreshness(src, referenceDate);
    if (statusFilter !== 'all' && freshness.status !== statusFilter) return false;
    if (jurisdictionFilter !== 'all' && src.jurisdiction !== jurisdictionFilter) return false;
    if (query) {
      const hay = `${src.title} ${src.authority} ${src.jurisdiction} ${src.summary} ${src.id}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  }).map((src) => ({
    ...src,
    freshness: evaluateSourceFreshness(src, referenceDate),
  }));
}

/**
 * Builds a privacy-redacted plain-text summary suitable for copying or printing.
 */
export function buildSafeChecklistSummary(evaluation, inputs = {}) {
  const category = PASS_CATEGORY_META[inputs.passCategory]?.label || inputs.passCategory || 'Not specified';
  const opName = evaluation?.operator?.name || 'Not selected';
  const lines = [
    'Civic Help Setu — State Bus Pass Eligibility & Renewal Checklist (Informational Only)',
    'NOT affiliated with any government or SRTC. Does NOT submit applications or guarantee eligibility.',
    `Engine version: ${RULES_ENGINE_META.engineVersion} | Schema: ${RULES_ENGINE_META.schemaVersion} | Reference date: ${evaluation?.referenceDate || DEFAULT_REFERENCE_DATE}`,
    '',
    `Operator: ${opName}`,
    `Jurisdiction: ${evaluation?.operator?.jurisdiction || 'Not specified'}`,
    `Category: ${category}`,
    `Workflow: ${inputs.workflow || 'Not specified'}`,
    `Verdict: ${evaluation?.verdictLabel || 'Not evaluated'}`,
    `Plain-language explanation: ${evaluation?.plainExplanation || ''}`,
    '',
  ];

  if (evaluation?.dataQualityAlerts?.length) {
    lines.push('Data-quality / freshness alerts:');
    evaluation.dataQualityAlerts.forEach((alert) => lines.push(`- ${alert}`));
    lines.push('');
  }

  if (evaluation?.operatorExceptions?.length) {
    lines.push('Operator-specific exceptions:');
    evaluation.operatorExceptions.forEach((ex) => lines.push(`- ${ex}`));
    lines.push('');
  }

  if (evaluation?.nextSteps?.length) {
    lines.push('Next steps:');
    evaluation.nextSteps.forEach((step) => lines.push(`- ${step}`));
    lines.push('');
  }

  if (evaluation?.sources?.length) {
    lines.push('Official sources referenced:');
    evaluation.sources.forEach((src) => {
      lines.push(
        `- ${src.title} [${src.jurisdiction}] (verified: ${src.lastVerifiedDate || 'missing'}, status: ${src.freshness?.status || src.dataStatus}) ${src.freshness?.safeUrl || 'URL unavailable'}`,
      );
    });
  }

  return redactPassNote(lines.join('\n'), { max: 4000, multiline: true });
}

/**
 * Generates a formula-safe CSV export of official sources and freshness status.
 */
export function exportSourcesCsv(sources = []) {
  const header = [
    'Source ID',
    'Title',
    'Authority',
    'Jurisdiction',
    'Status',
    'Data Kind',
    'Last Verified Date',
    'Valid Until',
    'Safe HTTPS URL',
    'Missing Fields',
    'Conflicts With',
  ];
  const rows = sources.map((src) => [
    src.id,
    src.title,
    src.authority,
    src.jurisdiction,
    src.freshness?.status || src.dataStatus,
    src.dataKind,
    src.lastVerifiedDate || 'missing',
    src.validUntil || '',
    src.freshness?.safeUrl || '',
    (src.missingFields || []).join('; '),
    (src.conflictsWith || []).join('; '),
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

/**
 * Formats a sanitized correction / grievance draft with zero personal identifiers.
 */
export function formatCorrectionDraft(draft = {}) {
  const operator = getOperatorById(draft.operatorId);
  const issue = REJECTION_INDEX[draft.issueCode] || REJECTION_INDEX.none;
  const cleanSummary = redactPassNote(draft.shortSummary || '', { max: 400, multiline: true });
  const cleanRoute = redactPassNote(draft.routeHint || '', { max: 120, multiline: false });
  return [
    `Subject: Bus pass ${issue.id === 'none' ? 'enquiry' : 'correction / review request'} — ${operator.code}`,
    `To: Depot Pass Section / Public Grievance Officer, ${operator.name}`,
    `Official grievance channel: ${operator.grievancePortalUrl || operator.officialPortalUrl}`,
    `Category: ${PASS_CATEGORY_META[draft.passCategory]?.shortLabel || 'Not specified'}`,
    `Issue type: ${issue.label}`,
    draft.incidentDate ? `Date of event: ${draft.incidentDate}` : 'Date of event: [Add date offline]',
    cleanRoute ? `Route corridor (non-sensitive): ${cleanRoute}` : 'Route corridor: [Add From–To stops offline]',
    `Written rejection received: ${draft.hasWrittenRejection ? 'Yes (attach masked copy offline)' : 'No / Not recorded'}`,
    `Payment receipt available: ${draft.hasPaymentReceipt ? 'Yes (attach masked copy offline)' : 'No / Not applicable'}`,
    '',
    'Summary (privacy-minimized — add official acknowledgement/reference IDs only on the official portal):',
    cleanSummary,
    '',
    'Note: Draft prepared locally in Civic Help Setu (informational only). Nothing was submitted automatically.',
  ].join('\n');
}

/**
 * Formats a sanitized GitHub issue draft for reporting missing/stale/conflicting rules.
 */
export function formatGapReportDraft(report = {}) {
  const operator = getOperatorById(report.operatorId);
  const cleanDetails = redactPassNote(report.details || '', { max: 800, multiline: true });
  const cleanUrl = safeShareableHttpsUrl(report.officialReferenceUrl || '');
  return [
    `[Bus Pass Rules Data Update] ${operator.code} — ${report.gapType || 'update'}`,
    '',
    `- Operator / Jurisdiction: ${operator.name} (${operator.jurisdiction})`,
    `- Gap Type: ${report.gapType || 'Not specified'}`,
    `- Rule Engine Version: ${RULES_ENGINE_META.engineVersion}`,
    `- Official Reference URL: ${cleanUrl || 'Not provided'}`,
    '',
    'Details (redacted, no personal data):',
    cleanDetails,
    '',
    'Verification request: Please confirm against an official circular before updating catalog.js and lastVerifiedDate.',
  ].join('\n');
}

export function getAllRejectionReasons() {
  return REJECTION_AND_CORRECTION_CATALOG;
}
