/**
 * @file engine.js
 * @description Pure, deterministic workflow engine for Construction Worker Welfare
 * Board Registration and Benefit Claim Tracker (#6944).
 * Zero network calls, zero DOM access, zero approval guarantees.
 */

import {
  GUIDE_META,
  JURISDICTIONS,
  DOCUMENT_ITEMS,
  PROCESS_STAGES,
  STATUS_EXPLANATIONS,
  ESCALATION_LADDER,
  OFFICIAL_SOURCES,
  WORK_CERT_ISSUERS,
  WORKFLOW_TASKS,
  BENEFIT_CATEGORIES,
} from './catalog.js';
import {
  isValidIsoDate,
  isOfficialUrl,
  CORRECTION_ISSUE_TYPES,
} from './schema.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  sanitizeText,
  sanitizeUrlForExport,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((to - from) / MS_PER_DAY);
}

export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.referenceDate,
  staleThresholdDays = GUIDE_META.staleThresholdDays,
) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveState: 'unavailable',
      ageDays: null,
      isStale: false,
      needsReview: true,
      warning: 'Source record is missing or unreadable.',
    };
  }

  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  const isStale = ageDays !== null && ageDays > staleThresholdDays;

  if (source.freshnessState === 'unavailable') {
    return {
      effectiveState: 'unavailable',
      ageDays,
      isStale,
      needsReview: true,
      warning: source.conflictNote || 'Official source URL or local schedule is currently unavailable.',
    };
  }

  if (source.freshnessState === 'conflicting') {
    return {
      effectiveState: 'conflicting',
      ageDays,
      isStale,
      needsReview: true,
      warning: source.conflictNote || 'Conflicting published notices found — verify directly with the authority.',
    };
  }

  if (source.freshnessState === 'incomplete') {
    return {
      effectiveState: 'incomplete',
      ageDays,
      isStale,
      needsReview: true,
      warning: source.conflictNote || 'Partial details verified only — confirm missing terms locally.',
    };
  }

  if (ageDays === null || ageDays < 0) {
    return {
      effectiveState: 'incomplete',
      ageDays,
      isStale: false,
      needsReview: true,
      warning: 'Verification date is invalid or in the future — re-confirm with the authority.',
    };
  }

  if (source.freshnessState === 'outdated' || isStale) {
    return {
      effectiveState: 'outdated',
      ageDays,
      isStale: true,
      needsReview: true,
      warning: `Snapshot is ${ageDays} days old (threshold: ${staleThresholdDays} days). Verify current rules on the official portal.`,
    };
  }

  return {
    effectiveState: 'verified',
    ageDays,
    isStale: false,
    needsReview: false,
    warning: null,
  };
}

export function getJurisdictionById(jurisdictionId) {
  return (
    JURISDICTIONS.find((j) => j.id === jurisdictionId) ||
    JURISDICTIONS.find((j) => j.id === 'other_state_ut')
  );
}

export function resolveSourcesForJurisdiction(
  jurisdictionId,
  referenceDate = GUIDE_META.referenceDate,
) {
  const jurisdiction = getJurisdictionById(jurisdictionId);
  const ids = new Set(jurisdiction.sourceIds || []);
  return OFFICIAL_SOURCES.filter((src) => ids.has(src.id)).map((src) => ({
    ...src,
    evaluation: evaluateSourceStatus(src, referenceDate),
  }));
}

export function filterSources({
  query = '',
  tier = 'all',
  freshness = 'all',
  includeDemo = true,
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_SOURCES.map((src) => ({
    ...src,
    evaluation: evaluateSourceStatus(src, referenceDate),
  })).filter((src) => {
    if (!includeDemo && src.dataKind === 'illustrative_demo') return false;
    if (tier !== 'all' && src.tier !== tier) return false;
    if (freshness !== 'all' && src.evaluation.effectiveState !== freshness) return false;
    if (!q) return true;
    const haystack = [
      src.id,
      src.title,
      src.authority,
      src.geography,
      src.ruleVersion,
      src.summary,
      src.conflictNote || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function evaluateRenewalWindow(jurisdiction, lastRenewalDate, referenceDate = GUIDE_META.referenceDate) {
  if (!lastRenewalDate) {
    return { status: 'not_entered', message: 'Enter your last renewal date (optional) to compare against the published state cycle.' };
  }
  if (!isValidIsoDate(lastRenewalDate)) {
    return { status: 'invalid_date', message: 'Use a valid calendar date in YYYY-MM-DD format.' };
  }
  const elapsedDays = daysBetweenIso(lastRenewalDate, referenceDate);
  if (elapsedDays === null || elapsedDays < 0) {
    return { status: 'future_date', message: 'Last renewal date cannot be after the reference date.' };
  }
  if (!jurisdiction.renewalCycleMonths) {
    return {
      status: 'unknown_cycle',
      elapsedDays,
      message: 'Renewal cycle is unconfirmed for this State/UT — verify validity directly with your District Labour Office.',
    };
  }
  const cycleDays = Math.round(jurisdiction.renewalCycleMonths * 30.4375);
  if (elapsedDays <= cycleDays) {
    return {
      status: 'within_cycle',
      elapsedDays,
      cycleDays,
      remainingDays: cycleDays - elapsedDays,
      message: `Approximately ${elapsedDays} days elapsed out of the ${jurisdiction.renewalCycleMonths}-month published cycle (confirm exact expiry date on your official card).`,
    };
  }
  const overdueDays = elapsedDays - cycleDays;
  if (jurisdiction.gracePeriodDays === null) {
    return {
      status: 'overdue_grace_unknown',
      elapsedDays,
      overdueDays,
      message: `Past the ${jurisdiction.renewalCycleMonths}-month cycle by ~${overdueDays} days. Grace period is unconfirmed for this board — check immediately with the District Labour Office.`,
    };
  }
  if (overdueDays <= jurisdiction.gracePeriodDays) {
    return {
      status: 'in_grace_window',
      elapsedDays,
      overdueDays,
      graceRemainingDays: jurisdiction.gracePeriodDays - overdueDays,
      message: `~${overdueDays} days past cycle, within the published ${jurisdiction.gracePeriodDays}-day grace window (confirm exact revival conditions with the board; do not assume automatic eligibility).`,
    };
  }
  return {
    status: 'likely_lapsed',
    elapsedDays,
    overdueDays,
    message: `~${overdueDays} days past cycle (beyond the published ${jurisdiction.gracePeriodDays}-day grace reference). Ask the Registering Officer about arrears/revival and fresh 90-day work proof.`,
  };
}

export function buildDocumentChecklist(state = {}) {
  const workflowId = state.workflowId || 'new_registration';
  const jurisdiction = getJurisdictionById(state.jurisdictionId);
  const checkedSet = new Set(Array.isArray(state.checkedDocIds) ? state.checkedDocIds : []);

  const items = DOCUMENT_ITEMS.filter((doc) => {
    if (doc.requiredFor.includes(workflowId)) return true;
    if (state.hasWorkCert === false && doc.id === 'doc_alt_work_evidence') return true;
    if (state.interStateMigration && doc.id === 'doc_eshram_link') return true;
    return false;
  }).map((doc) => ({
    ...doc,
    checked: checkedSet.has(doc.id),
    acceptedIssuers:
      doc.id === 'doc_90day_work_cert' || doc.id === 'doc_alt_work_evidence'
        ? WORK_CERT_ISSUERS.filter((issuer) => jurisdiction.acceptedIssuers.includes(issuer.id))
        : null,
  }));

  const requiredItems = items.filter((i) => !i.optional);
  const requiredChecked = requiredItems.filter((i) => i.checked).length;
  return {
    items,
    totalCount: items.length,
    checkedCount: items.filter((i) => i.checked).length,
    requiredCount: requiredItems.length,
    requiredChecked,
    readinessNote:
      requiredChecked === requiredItems.length && requiredItems.length > 0
        ? 'Self-checked preparation complete. Only the statutory Welfare Board verifies original documents.'
        : `${requiredItems.length - requiredChecked} required checklist item(s) still unchecked (preparation aid only).`,
  };
}

export function resolveGuidancePlan(state = {}, referenceDate = GUIDE_META.referenceDate) {
  const jurisdiction = getJurisdictionById(state.jurisdictionId);
  const workflow = WORKFLOW_TASKS.find((w) => w.id === state.workflowId) || WORKFLOW_TASKS[0];
  const benefitCategory =
    BENEFIT_CATEGORIES.find((b) => b.id === state.benefitCategoryId) || BENEFIT_CATEGORIES[0];
  const statusInfo =
    STATUS_EXPLANATIONS.find((s) => s.code === state.currentStatusCode) || STATUS_EXPLANATIONS[0];
  const sources = resolveSourcesForJurisdiction(jurisdiction.id, referenceDate);
  const checklist = buildDocumentChecklist(state);
  const renewalWindow = evaluateRenewalWindow(jurisdiction, state.lastRenewalDate || '', referenceDate);

  const age = state.workerAge === '' || state.workerAge === undefined ? null : Number(state.workerAge);
  const workedDays =
    state.workedDaysLast12Months === '' || state.workedDaysLast12Months === undefined
      ? null
      : Number(state.workedDaysLast12Months);

  const advisoryFlags = [];
  if (state.emergencyIncident) {
    advisoryFlags.push({
      severity: 'critical',
      code: 'emergency_safety',
      message: 'Immediate worksite injury or emergency reported — call 112 (Emergency) or 108 (Ambulance) immediately. This app is NOT an emergency dispatch system.',
    });
  }
  if (state.moneyDemanded) {
    advisoryFlags.push({
      severity: 'warning',
      code: 'unlawful_fee_demand',
      message: 'Do not pay unofficial cash or share OTPs. Demand a written official receipt and consider Vigilance / Lokayukta or Cybercrime 1930.',
    });
  }
  if (age !== null && Number.isFinite(age) && (age < 18 || age > 60)) {
    advisoryFlags.push({
      severity: 'info',
      code: 'age_boundary',
      message: `Entered age (${age}) is outside the standard 18–60 years BOCW Act baseline — ask the District Labour Office about pension or alternative unorganised worker schemes (e-Shram).`,
    });
  }
  if (workedDays !== null && Number.isFinite(workedDays)) {
    if (workedDays < 90) {
      advisoryFlags.push({
        severity: 'info',
        code: 'below_90_days',
        message: `Entered work days (${workedDays}) are below the 90-day statutory threshold. Confirm whether additional site records qualify before filing.`,
      });
    } else if (workedDays === 90 && jurisdiction.id === 'maharashtra') {
      advisoryFlags.push({
        severity: 'warning',
        code: 'mh_exact_90_conflict',
        message: 'Maharashtra conflict: published wording mentions "more than 90 days" while naming the form a "90-day certificate". Ask MBOCWWB/WFC to confirm before applying.',
      });
    }
  }
  if (state.interStateMigration) {
    advisoryFlags.push({
      severity: 'info',
      code: 'interstate_portability',
      message: 'Inter-state migration noted: verify prior state card closure/status to avoid duplicate-record holds, and review e-Shram portability guidance.',
    });
  }
  if (state.hasWorkCert === false) {
    advisoryFlags.push({
      severity: 'warning',
      code: 'missing_work_cert',
      message: `No 90-day work certificate yet. Accepted alternate issuers documented for ${jurisdiction.name}: ${jurisdiction.acceptedIssuers.join(', ')}.`,
    });
  }

  const degradedSources = sources.filter((s) => s.evaluation.effectiveState !== 'verified');
  const claimElapsedDays =
    state.claimSubmittedDate && isValidIsoDate(state.claimSubmittedDate)
      ? daysBetweenIso(state.claimSubmittedDate, referenceDate)
      : null;

  return {
    jurisdiction,
    workflow,
    benefitCategory,
    statusInfo,
    sources,
    degradedSources,
    checklist,
    renewalWindow,
    claimElapsedDays,
    advisoryFlags,
    processStages: PROCESS_STAGES,
    escalationLadder: ESCALATION_LADDER,
    acceptedIssuers: WORK_CERT_ISSUERS.filter((i) => jurisdiction.acceptedIssuers.includes(i.id)),
    disclaimer: GUIDE_META.scopeNotice,
  };
}

export function buildCorrectionReportDraft({
  issueType,
  geography,
  officialUrl = '',
  summary = '',
  sourceId = '',
} = {}) {
  const errors = [];
  if (!CORRECTION_ISSUE_TYPES.includes(issueType)) {
    errors.push('Select a valid issue type.');
  }
  const cleanGeo = sanitizeText(geography || '', 120);
  if (cleanGeo.length < 2) {
    errors.push('Enter the affected state, district, or national scope.');
  }
  const cleanUrl = String(officialUrl || '').trim();
  if (cleanUrl && !isOfficialUrl(cleanUrl)) {
    errors.push('If provided, the URL must be an HTTPS official .gov.in, .nic.in, or allow-listed state board link.');
  }
  const cleanSummary = sanitizeText(summary || '', 800);
  if (cleanSummary.length < 15) {
    errors.push('Provide at least 15 characters describing the correction needed.');
  }

  // Block sensitive data WITHOUT echoing the raw sensitive value back.
  const geoSensitive = detectSensitiveData(cleanGeo);
  const summarySensitive = detectSensitiveData(cleanSummary);
  if (geoSensitive.hasSensitiveData || summarySensitive.hasSensitiveData) {
    const categories = Array.from(
      new Set([...geoSensitive.categories, ...summarySensitive.categories]),
    );
    return {
      ok: false,
      blockedForPrivacy: true,
      sensitiveCategories: categories,
      errors: [
        `Blocked to protect privacy: detected sensitive data (${categories.join(', ')}). Remove personal identifiers before generating a draft.`,
      ],
      draft: null,
    };
  }

  if (errors.length > 0) {
    return { ok: false, blockedForPrivacy: false, sensitiveCategories: [], errors, draft: null };
  }

  return {
    ok: true,
    blockedForPrivacy: false,
    sensitiveCategories: [],
    errors: [],
    draft: {
      schemaVersion: GUIDE_META.schemaVersion,
      moduleId: GUIDE_META.id,
      status: 'LOCAL_UNSENT_DRAFT',
      issueType,
      sourceId: sanitizeText(sourceId || '', 80) || null,
      geography: cleanGeo,
      officialUrl: cleanUrl ? sanitizeUrlForExport(cleanUrl) : null,
      summary: cleanSummary,
      createdAt: GUIDE_META.referenceDate,
      instructions:
        'Copy this JSON into a GitHub issue or PR updating src/features/constructionWorkerBenefitClaimTracker/catalog.js. Do NOT include personal data.',
    },
  };
}

export function buildRedactedExport(state = {}, format = 'txt', referenceDate = GUIDE_META.referenceDate) {
  const plan = resolveGuidancePlan(state, referenceDate);
  const noteResult = redactSensitiveText(state.notes || '');
  const followUpResult = redactSensitiveText(state.followUpNote || '');
  const milestones = Array.isArray(state.claimMilestones)
    ? state.claimMilestones.map((m) => ({
        stageId: sanitizeText(m.stageId || '', 60),
        recordedDate: sanitizeText(m.recordedDate || '', 16),
        statusCode: sanitizeText(m.statusCode || '', 40),
        note: redactSensitiveText(m.note || '').text,
      }))
    : [];

  const payload = {
    disclaimer: GUIDE_META.scopeNotice,
    generatedAt: referenceDate,
    jurisdiction: {
      id: plan.jurisdiction.id,
      name: plan.jurisdiction.name,
      boardName: plan.jurisdiction.boardName,
      dataStatus: plan.jurisdiction.dataStatus,
    },
    workflow: plan.workflow.label,
    benefitCategory: plan.benefitCategory.label,
    currentStatus: plan.statusInfo.label,
    checklistProgress: `${plan.checklist.requiredChecked}/${plan.checklist.requiredCount} required items checked`,
    renewalWindow: plan.renewalWindow.message,
    advisoryFlags: plan.advisoryFlags.map((f) => f.message),
    milestones,
    notes: noteResult.text,
    followUpNote: followUpResult.text,
    sources: plan.sources.map((s) => ({
      id: s.id,
      title: s.title,
      authority: s.authority,
      url: s.sourceUrl ? sanitizeUrlForExport(s.sourceUrl) : null,
      lastVerifiedAt: s.lastVerifiedAt,
      ruleVersion: s.ruleVersion,
      effectiveState: s.evaluation.effectiveState,
      dataKind: s.dataKind,
    })),
    redactedAnything: noteResult.redacted || followUpResult.redacted,
  };

  if (format === 'json') {
    return JSON.stringify(payload, null, 2);
  }

  const lines = [
    'Construction Worker Welfare Board — Local Preparation Summary',
    'NOTICE: ' + payload.disclaimer,
    `Reference Date: ${referenceDate}`,
    `Jurisdiction: ${payload.jurisdiction.name} (${payload.jurisdiction.boardName})`,
    `Workflow: ${payload.workflow}`,
    `Benefit Category: ${payload.benefitCategory}`,
    `Status Explanation: ${payload.currentStatus}`,
    `Checklist: ${payload.checklistProgress}`,
    `Renewal Window: ${payload.renewalWindow}`,
    '',
    'Advisory Notes:',
    ...(payload.advisoryFlags.length > 0 ? payload.advisoryFlags.map((m) => `- ${m}`) : ['- None flagged']),
    '',
    'Official Sources & Freshness:',
    ...payload.sources.map(
      (s) =>
        `- [${s.effectiveState.toUpperCase()}] ${s.title} | ${s.authority} | ${s.url || 'URL unavailable'} | Verified: ${s.lastVerifiedAt} | Rule: ${s.ruleVersion}`,
    ),
    '',
    'Local Redacted Notes:',
    payload.notes || '(none)',
    '',
    'Follow-Up Note:',
    payload.followUpNote || '(none)',
  ];

  return lines.join('\n');
}
