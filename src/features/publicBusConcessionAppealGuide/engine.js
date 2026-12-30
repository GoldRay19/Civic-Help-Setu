/**
 * @file engine.js
 * @description Pure logic for Public Bus Concession Pass Renewal and
 * Rejection Appeal Guide (#7892).
 *
 * Reuses repository privacy and URL safety helpers from
 * `stateBusPassEligibilityRulesEngine/privacy.js`.
 */

import {
  APPEAL_TIER_TEMPLATES,
  CATEGORY_INDEX,
  GUIDE_META,
  OPERATOR_INDEX,
  PASS_CATEGORIES,
  REJECTION_INDEX,
  REJECTION_REASONS,
  SOURCE_INDEX,
} from './data.js';
import {
  detectSensitivePatterns,
  redactPassNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
} from '../stateBusPassEligibilityRulesEngine/privacy.js';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoUtc(dateString) {
  if (typeof dateString !== 'string' || !ISO_DATE_PATTERN.test(dateString)) {
    return null;
  }
  const [year, month, day] = dateString.split('-').map(Number);
  const utc = Date.UTC(year, month - 1, day);
  const parsed = new Date(utc);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Computes age in whole days between `lastVerifiedDate` and `referenceDate`,
 * returning `null` if either date is missing or invalid.
 */
export function getSourceAgeDays(lastVerifiedDate, referenceDate = GUIDE_META.defaultReferenceDate) {
  const verifiedMs = parseIsoUtc(lastVerifiedDate);
  const refMs = parseIsoUtc(referenceDate);
  if (verifiedMs === null || refMs === null) return null;
  return Math.floor((refMs - verifiedMs) / 86400000);
}

/**
 * Evaluates a source record without inventing missing URLs or verification dates.
 */
export function evaluateSource(source, referenceDate = GUIDE_META.defaultReferenceDate) {
  if (!source) {
    return {
      id: 'missing',
      title: 'Official source unavailable',
      authority: 'Unknown authority',
      jurisdiction: 'Unknown jurisdiction',
      url: '',
      hasSafeUrl: false,
      lastVerifiedDate: '',
      ageDays: null,
      effectiveStatus: 'unavailable',
      statusLabel: 'Unavailable',
      note: 'No verified source entry is attached. Do not rely on unofficial sites.',
    };
  }

  const safeUrl = safeShareableHttpsUrl(source.url);
  const ageDays = getSourceAgeDays(source.lastVerifiedDate, referenceDate);

  let effectiveStatus = source.dataStatus || 'unavailable';
  if (!safeUrl || source.dataStatus === 'unavailable') {
    effectiveStatus = 'unavailable';
  } else if (ageDays === null || ageDays > GUIDE_META.staleAfterDays || ageDays < 0) {
    effectiveStatus = 'stale';
  }

  const statusLabels = {
    verified: 'Verified',
    stale: 'Outdated — re-verify',
    unavailable: 'Unavailable',
  };

  return {
    ...source,
    url: safeUrl,
    hasSafeUrl: Boolean(safeUrl && safeHttpsUrl(safeUrl)),
    ageDays,
    effectiveStatus,
    statusLabel: statusLabels[effectiveStatus] || 'Unavailable',
  };
}

/**
 * Builds the plain-language renewal steps tailored to operator availability,
 * category, and current pass status.
 */
export function buildRenewalSteps(operator, category, cardStatus, primarySource) {
  const steps = [
    {
      id: 'step-scope',
      title: 'Confirm the issuing authority and bus class',
      detail: `${operator.name} (${operator.jurisdictionLabel}). Confirm whether your route uses Ordinary, Express, or AC/Volvo services before paying — passes rarely cover every bus type.`,
    },
    {
      id: 'step-channel',
      title:
        primarySource.effectiveStatus === 'unavailable'
          ? 'Locate your actual official transport portal first'
          : 'Check the current official renewal channel',
      detail:
        primarySource.effectiveStatus === 'unavailable'
          ? 'This operator is not indexed here. Use services.india.gov.in or parivahan.gov.in to verify the official portal or depot counter before submitting anything.'
          : `${operator.renewalMode}. Avoid third-party websites or agents claiming guaranteed pass approval.`,
    },
    {
      id: 'step-proof',
      title: `Prepare ${category.shortLabel} renewal proof`,
      detail: category.renewalSummary,
    },
  ];

  if (cardStatus === 'expired') {
    steps.push({
      id: 'step-expired',
      title: 'Expired pass: do not board assuming grace validity',
      detail:
        'Check directly with the depot whether a late renewal or fresh application is required after expiry. Carry regular fare until the renewed pass is active.',
    });
  } else if (cardStatus === 'renewal_pending') {
    steps.push({
      id: 'step-pending',
      title: 'Renewal pending: avoid duplicate fee payments',
      detail:
        'Check official portal status and wait for published reconciliation confirmation before paying again. Save the status date and masked acknowledgement offline.',
    });
  } else if (cardStatus === 'rejected') {
    steps.push({
      id: 'step-rejected',
      title: 'Rejection received: switch to Rejection & Appeal Routes',
      detail:
        'Request or screenshot the exact written rejection reason before resubmitting. Fixing the specific defect is faster than submitting an identical repeat application.',
    });
  } else if (cardStatus === 'card_unreadable') {
    steps.push({
      id: 'step-card',
      title: 'Lost, damaged, or unreadable card: check counter procedure',
      detail:
        'Ask the issuing pass counter to verify whether an active pass product is still loaded on your smart card/NCMC chip and obtain a written fee schedule before paying replacement charges.',
    });
  }

  steps.push({
    id: 'step-receipt',
    title: 'Save acknowledgement privately and verify active validity',
    detail:
      'Keep payment receipts and application references offline (do not store them in this browser tool). Verify printed From–To stops, validity dates, and escort endorsement before leaving the counter.',
  });

  return steps;
}

/**
 * Builds the ordered appeal ladder mapped to the chosen operator's verified links.
 */
export function buildAppealLadder(operator, reason, referenceDate) {
  const tierOrder = reason ? reason.tierOrder : ['depot', 'operator', 'state_grievance', 'central'];
  const operatorGrievance = evaluateSource(SOURCE_INDEX[operator.grievanceSourceId], referenceDate);
  const operatorPrimary = evaluateSource(SOURCE_INDEX[operator.primarySourceId], referenceDate);

  return tierOrder.map((tierId, index) => {
    const template = APPEAL_TIER_TEMPLATES[tierId];
    let source = evaluateSource(SOURCE_INDEX[template.fallbackSourceId], referenceDate);

    if (tierId === 'operator') {
      source = operatorPrimary.hasSafeUrl
        ? operatorPrimary
        : evaluateSource(SOURCE_INDEX['src-parivahan'], referenceDate);
    } else if (tierId === 'state_grievance') {
      source = operatorGrievance;
    } else if (tierId === 'district' && reason?.id === 'udid_or_escort') {
      source = evaluateSource(SOURCE_INDEX['src-udid'], referenceDate);
    }

    return {
      stepNumber: index + 1,
      id: template.id,
      label: template.label,
      description: template.description,
      source,
    };
  });
}

/**
 * Returns a complete derived snapshot for the selected jurisdiction, category,
 * rejection reason, and pass status.
 */
export function getGuideSnapshot({
  operatorId = 'delhi_dtc',
  categoryId = 'student',
  reasonId = 'institution_attestation',
  cardStatus = 'expiring_soon',
  referenceDate = GUIDE_META.defaultReferenceDate,
} = {}) {
  const operator = OPERATOR_INDEX[operatorId] || OPERATOR_INDEX.other_unlisted;
  const category = CATEGORY_INDEX[categoryId] || PASS_CATEGORIES[0];
  const reason = REJECTION_INDEX[reasonId] || REJECTION_REASONS[0];

  const primarySource = evaluateSource(SOURCE_INDEX[operator.primarySourceId], referenceDate);
  const grievanceSource = evaluateSource(SOURCE_INDEX[operator.grievanceSourceId], referenceDate);
  const extraSources = (operator.extraSourceIds || []).map((id) =>
    evaluateSource(SOURCE_INDEX[id], referenceDate),
  );

  const warnings = [];
  if (primarySource.effectiveStatus === 'unavailable') {
    warnings.push({
      id: 'warn-unavailable',
      severity: 'unavailable',
      message:
        'Operator-specific portal data is unavailable. No URLs, fees, or deadlines are invented — verify with your issuing state/UT or municipal authority.',
    });
  } else if (primarySource.effectiveStatus === 'stale') {
    warnings.push({
      id: 'warn-stale',
      severity: 'stale',
      message: `Primary source was last verified on ${primarySource.lastVerifiedDate || 'an unknown date'} (${primarySource.ageDays ?? 'unknown'} days ago), exceeding the ${GUIDE_META.staleAfterDays}-day review window. Re-verify rules directly before acting.`,
    });
  }

  if (grievanceSource.effectiveStatus === 'stale') {
    warnings.push({
      id: 'warn-grievance-stale',
      severity: 'stale',
      message: `Grievance portal entry (${grievanceSource.title}) needs re-verification.`,
    });
  }

  if (reason.id === 'rail_metro_mismatch') {
    warnings.push({
      id: 'warn-modal-boundary',
      severity: 'info',
      message: GUIDE_META.modalBoundaryNotice,
    });
  }

  const evidenceChecklist = [
    ...category.baseChecklist,
    {
      id: 'common-official-circular',
      group: 'Route & operator check',
      label: 'Screenshot or note the current official notice date before paying any fee',
      required: true,
      sensitive: false,
    },
    {
      id: 'common-appeal-reason',
      group: 'If appealing a rejection',
      label: 'Keep the written rejection reason / portal status wording (redact personal IDs before sharing)',
      required: false,
      sensitive: false,
    },
  ];

  const renewalSteps = buildRenewalSteps(operator, category, cardStatus, primarySource);
  const appealLadder = buildAppealLadder(operator, reason, referenceDate);

  return {
    referenceDate,
    operator,
    category,
    reason,
    cardStatus,
    primarySource,
    grievanceSource,
    extraSources,
    warnings,
    renewalSteps,
    evidenceChecklist,
    appealLadder,
  };
}

/**
 * Calculates checklist completion counts and rounded percentage.
 */
export function getChecklistProgress(items = [], checkedIds = []) {
  const safeItems = Array.isArray(items) ? items : [];
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const total = safeItems.length;
  const completed = safeItems.filter((item) => checkedSet.has(item.id)).length;
  const requiredTotal = safeItems.filter((item) => item.required).length;
  const requiredCompleted = safeItems.filter(
    (item) => item.required && checkedSet.has(item.id),
  ).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { total, completed, requiredTotal, requiredCompleted, percent };
}

/**
 * Validates offline appeal preparation fields without collecting sensitive IDs.
 */
export function validateAppealPrepInput({
  incidentDate = '',
  summary = '',
  routeHint = '',
  referenceDate = GUIDE_META.defaultReferenceDate,
} = {}) {
  const errors = {};
  const warnings = [];

  if (incidentDate) {
    const incidentMs = parseIsoUtc(incidentDate);
    const refMs = parseIsoUtc(referenceDate);
    if (incidentMs === null) {
      errors.incidentDate = 'Enter a valid date in YYYY-MM-DD format.';
    } else if (refMs !== null && incidentMs > refMs) {
      errors.incidentDate = `Date cannot be later than ${referenceDate}.`;
    }
  }

  if (typeof summary === 'string' && summary.length > 600) {
    errors.summary = 'Keep the factual summary within 600 characters.';
  }

  if (typeof routeHint === 'string' && routeHint.length > 100) {
    errors.routeHint = 'Keep the route/depot description within 100 characters.';
  }

  const sensitiveFindings = Array.from(
    new Set([
      ...detectSensitivePatterns(summary),
      ...detectSensitivePatterns(routeHint),
    ]),
  );

  if (sensitiveFindings.length > 0) {
    warnings.push(
      `Sensitive pattern detected (${sensitiveFindings.join(', ')}). It will be redacted automatically from any generated summary. Do not include pass numbers, Aadhaar/PAN, phone, email, OTP, or bank details.`,
    );
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    warnings,
    sensitiveFindings,
    redactedSummary: redactPassNote(summary, { max: 600, multiline: true }),
    redactedRouteHint: redactPassNote(routeHint, { max: 100, multiline: false }),
  };
}

/**
 * Generates a plain-text, redacted renewal & appeal preparation summary.
 */
export function buildAppealSummaryText({
  snapshot,
  checkedIds = [],
  prepInput = {},
} = {}) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const validation = validateAppealPrepInput({
    incidentDate: prepInput.incidentDate,
    summary: prepInput.summary,
    routeHint: prepInput.routeHint,
    referenceDate: snapshot.referenceDate,
  });

  const completedLabels = snapshot.evidenceChecklist
    .filter((item) => checkedSet.has(item.id))
    .map((item) => `- [x] ${item.label}`);
  const pendingLabels = snapshot.evidenceChecklist
    .filter((item) => !checkedSet.has(item.id))
    .map((item) => `- [ ] ${item.label}`);

  const lines = [
    'Public Bus Concession Pass — Renewal & Appeal Preparation Note',
    '==============================================================',
    `Caution: ${GUIDE_META.scopeNotice}`,
    '',
    `Operator: ${snapshot.operator.name}`,
    `Jurisdiction: ${snapshot.operator.jurisdictionLabel}`,
    `Category: ${snapshot.category.label}`,
    `Primary source: ${snapshot.primarySource.title} (${snapshot.primarySource.statusLabel})`,
    `Primary URL: ${snapshot.primarySource.url || 'Unavailable — confirm via services.india.gov.in'}`,
    `Last verified: ${snapshot.primarySource.lastVerifiedDate || 'Not verified'}`,
    '',
    `Rejection / issue scenario: ${snapshot.reason.label}`,
    `Date noted: ${prepInput.incidentDate || 'Not entered'}`,
    `Route / depot note (redacted): ${validation.redactedRouteHint || 'Not entered'}`,
    `Factual summary (redacted): ${validation.redactedSummary || 'Not entered'}`,
    '',
    'Evidence checklist:',
    ...(completedLabels.length ? completedLabels : ['- None checked yet']),
    ...pendingLabels,
    '',
    'Appeal escalation order:',
    ...snapshot.appealLadder.map(
      (tier) =>
        `${tier.stepNumber}. ${tier.label} — ${tier.source.url || 'Confirm official channel'} (Verified: ${tier.source.lastVerifiedDate || 'Not verified'})`,
    ),
    '',
    'Unverified items to confirm directly with the operator:',
    ...snapshot.operator.unverifiedFields.map((field) => `- ${field}`),
    '',
    'Reminder: Attach actual documents only on the verified official portal or at the authorized depot counter.',
  ];

  return lines.join('\n');
}
