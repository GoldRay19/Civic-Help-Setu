import {
  CASE_PROGRESS_STAGES,
  DISPUTE_TYPES,
  EFILING_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  FEE_SLABS_RULE_7,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  TERRITORIAL_BASES,
} from './catalog.js';
import {
  detectSensitiveSignals,
  redactDraftObject,
  redactGuideText,
  safeOfficialLink,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_MAX_AGE_DAYS,
  isValidIsoDate,
  validateCorrectionReport,
  validateJurisdictionFeeInput,
  validateTimelineInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

export function formatInr(amount) {
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function daysBetweenIso(olderIso, newerIso) {
  if (!isValidIsoDate(olderIso) || !isValidIsoDate(newerIso)) return null;
  const start = Date.parse(`${olderIso}T00:00:00Z`);
  const end = Date.parse(`${newerIso}T00:00:00Z`);
  return Math.floor((end - start) / MS_PER_DAY);
}

export function addDaysIso(isoDate, days) {
  if (!isValidIsoDate(isoDate) || !Number.isFinite(days)) return '';
  const base = new Date(`${isoDate}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + Math.trunc(days));
  return base.toISOString().slice(0, 10);
}

export function addMonthsIso(isoDate, months) {
  if (!isValidIsoDate(isoDate) || !Number.isFinite(months)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + Math.trunc(months), 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export function addYearsIso(isoDate, years) {
  return addMonthsIso(isoDate, years * 12);
}

export function getStatusBadgeText(state) {
  switch (state) {
    case 'verified':
      return '[VERIFIED]';
    case 'outdated':
      return '[OUTDATED]';
    case 'incomplete':
      return '[INCOMPLETE]';
    case 'conflicting':
      return '[CONFLICT]';
    case 'unavailable':
      return '[UNAVAILABLE]';
    default:
      return '[UNVERIFIED]';
  }
}

export function evaluateSourceStatus(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  if (!source || typeof source !== 'object') {
    return { effectiveState: 'unverified', badge: '[UNVERIFIED]', ageDays: null, isDemo: false, safeUrl: '' };
  }
  const ageDays = daysBetweenIso(source.lastVerifiedAt, safeRef);
  let effectiveState = source.freshnessState || 'unverified';
  if (effectiveState === 'verified' && ageDays !== null && ageDays > FRESHNESS_MAX_AGE_DAYS) {
    effectiveState = 'outdated';
  }
  const safeUrl = safeOfficialLink(source.sourceUrl);
  return {
    effectiveState,
    badge: getStatusBadgeText(effectiveState),
    ageDays,
    isDemo: source.dataKind === 'illustrative_demo',
    safeUrl,
  };
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function getSourceHealthSummary(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: sources.length,
    verified: 0,
    outdated: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
    unverified: 0,
    illustrative: 0,
  };
  for (const src of sources) {
    const status = evaluateSourceStatus(src, referenceDate);
    if (status.isDemo) counts.illustrative += 1;
    if (status.effectiveState in counts) {
      counts[status.effectiveState] += 1;
    } else {
      counts.unverified += 1;
    }
  }
  return counts;
}

export function filterSources({
  query = '',
  status = 'all',
  kind = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    evaluation: evaluateSourceStatus(source, referenceDate),
  })).filter((entry) => {
    if (status !== 'all' && entry.evaluation.effectiveState !== status) return false;
    if (kind !== 'all' && entry.dataKind !== kind) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      entry.title,
      entry.authority,
      entry.geography,
      entry.ruleVersion,
      entry.summary,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function calculateRule7Fee(considerationPaid) {
  if (!Number.isFinite(considerationPaid) || considerationPaid < 0) return null;
  return (
    FEE_SLABS_RULE_7.find(
      (slab) => considerationPaid > slab.minExclusive && considerationPaid <= slab.maxInclusive,
    ) || FEE_SLABS_RULE_7[FEE_SLABS_RULE_7.length - 1]
  );
}

export function determineCommissionTier({ considerationPaid, disputeType = 'defective_goods' }) {
  if (!Number.isFinite(considerationPaid) || considerationPaid < 0) return null;

  if (disputeType === 'unfair_contract') {
    if (considerationPaid <= 100_000_000) {
      return {
        tierId: 'state',
        commissionName: 'State Consumer Disputes Redressal Commission (SCDRC)',
        ruleBasis: 'Consumer Protection Act, 2019 — Section 47(1)(a)(ii) (Unfair contracts up to ₹10 crore paid consideration)',
        appealForum: 'National Commission (NCDRC) within 30 days (Section 51, 50% pre-deposit if ordered to pay)',
        appealDays: 30,
        sourceId: 'src-cpa-2019-doca',
      };
    }
    return {
      tierId: 'national',
      commissionName: 'National Consumer Disputes Redressal Commission (NCDRC)',
      ruleBasis: 'Consumer Protection Act, 2019 — Section 58(1)(a)(ii) (Unfair contracts above ₹10 crore paid consideration)',
      appealForum: 'Supreme Court of India within 30 days (Section 67)',
      appealDays: 30,
      sourceId: 'src-ncdrc-portal',
    };
  }

  if (considerationPaid <= 5_000_000) {
    return {
      tierId: 'district',
      commissionName: 'District Consumer Disputes Redressal Commission (DCDRC)',
      ruleBasis: '2021 Jurisdiction Rules (Consideration paid up to ₹50 lakh)',
      appealForum: 'State Commission (SCDRC) within 45 days (Section 41, 50% pre-deposit if ordered to pay)',
      appealDays: 45,
      sourceId: 'src-jurisdiction-rules-2021',
    };
  }
  if (considerationPaid <= 20_000_000) {
    return {
      tierId: 'state',
      commissionName: 'State Consumer Disputes Redressal Commission (SCDRC)',
      ruleBasis: '2021 Jurisdiction Rules (Consideration paid above ₹50 lakh up to ₹2 crore)',
      appealForum: 'National Commission (NCDRC) within 30 days (Section 51, 50% pre-deposit if ordered to pay)',
      appealDays: 30,
      sourceId: 'src-jurisdiction-rules-2021',
    };
  }
  return {
    tierId: 'national',
    commissionName: 'National Consumer Disputes Redressal Commission (NCDRC)',
    ruleBasis: '2021 Jurisdiction Rules (Consideration paid above ₹2 crore)',
    appealForum: 'Supreme Court of India within 30 days (Section 67)',
    appealDays: 30,
    sourceId: 'src-ncdrc-portal',
  };
}

export function resolveConsumerFilingPlan({
  stateId = 'IN',
  disputeType = 'defective_goods',
  territorialBasisId = 'complainant_residence',
  considerationPaid = '',
  compensationClaimed = '',
  requiresTesting = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((item) => item.id === stateId) || JURISDICTION_PROFILES[0];
  const dispute =
    DISPUTE_TYPES.find((item) => item.id === disputeType) || DISPUTE_TYPES[0];
  const territory =
    TERRITORIAL_BASES.find((item) => item.id === territorialBasisId) || TERRITORIAL_BASES[0];

  const primarySources = jurisdiction.sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean);

  const evaluations = primarySources.map((src) => evaluateSourceStatus(src, referenceDate));
  let jurisdictionHealth = jurisdiction.healthState;
  if (evaluations.some((ev) => ev.effectiveState === 'conflicting')) {
    jurisdictionHealth = 'conflicting';
  } else if (evaluations.some((ev) => ev.effectiveState === 'outdated') && jurisdictionHealth === 'verified') {
    jurisdictionHealth = 'outdated';
  }

  const effectiveTesting =
    typeof requiresTesting === 'boolean' ? requiresTesting : dispute.testingDefault;

  const amountValidation = validateJurisdictionFeeInput({
    considerationPaid,
    compensationClaimed,
    disputeType: dispute.id,
  });

  const hasAmountInput =
    considerationPaid !== '' && considerationPaid !== null && considerationPaid !== undefined;

  let routingResult = null;
  let feeSlab = null;
  const cautions = [...jurisdiction.cautions];

  if (amountValidation.valid && amountValidation.parsed.considerationPaid !== null) {
    const paidValue = amountValidation.parsed.considerationPaid;
    const claimedValue = amountValidation.parsed.compensationClaimed;
    routingResult = determineCommissionTier({
      considerationPaid: paidValue,
      disputeType: dispute.id,
    });
    feeSlab = calculateRule7Fee(paidValue);
    if (claimedValue > paidValue) {
      cautions.push(
        `Compensation claimed (${formatInr(claimedValue)}) does NOT determine pecuniary jurisdiction or filing fee. Both are computed strictly from consideration paid (${formatInr(paidValue)}).`,
      );
    }
    if (territory.requiresLeave) {
      cautions.push(
        'Territorial basis under Section 34(2)(b) requires permission (leave) of the Commission or acquiescence of the other opposite parties.',
      );
    }
    if (dispute.id === 'unfair_contract' && paidValue <= 5_000_000) {
      cautions.push(
        'Note: Unfair contract claims start directly at the State Commission (up to ₹10 crore paid consideration), unlike ordinary defective-goods/service disputes.',
      );
    }
  }

  const activeTierId = routingResult?.tierId || 'district';
  const checklist = EVIDENCE_CHECKLIST_ITEMS.filter(
    (item) => item.tiers.includes(activeTierId) && item.disputes.includes(dispute.id),
  );

  return {
    jurisdiction,
    jurisdictionHealth,
    jurisdictionHealthBadge: getStatusBadgeText(jurisdictionHealth),
    dispute,
    territory,
    effectiveTesting,
    hasAmountInput,
    amountValidation,
    routingResult,
    feeSlab,
    cautions,
    primarySources,
    checklist,
    efilingSteps: EFILING_STEPS,
    progressStages: CASE_PROGRESS_STAGES,
    disposalTargetMonths: effectiveTesting ? 5 : 3,
    referenceDate: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
  };
}

export function evaluateStatutoryTimelines({
  causeOfActionDate = '',
  admissionDate = '',
  noticeReceivedDate = '',
  orderDate = '',
  commissionTier = 'district',
  requiresTesting = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const validation = validateTimelineInput({
    causeOfActionDate,
    admissionDate,
    noticeReceivedDate,
    orderDate,
  });

  if (!validation.valid) {
    return { ok: false, errors: validation.errors, fieldErrors: validation.fieldErrors, milestones: [] };
  }

  const safeRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const milestones = [];

  if (causeOfActionDate.trim()) {
    const deadline = addYearsIso(causeOfActionDate.trim(), 2);
    const daysLeft = daysBetweenIso(safeRef, deadline);
    milestones.push({
      id: 'ms-limitation',
      label: 'Complaint limitation deadline (Section 69 — 2 years)',
      date: deadline,
      status: daysLeft < 0 ? 'expired' : daysLeft <= 60 ? 'soon' : 'open',
      note:
        daysLeft < 0
          ? `Appears ${Math.abs(daysLeft)} day(s) past the 2-year mark (as of ${safeRef}). Late complaints require a written condonation-of-delay application showing sufficient cause; admission is discretionary.`
          : `${daysLeft} day(s) remaining from ${safeRef}. NCH 1915 grievances do NOT pause this statutory clock.`,
      sourceId: 'src-cpa-2019-doca',
    });
  }

  if (admissionDate.trim()) {
    const dispatchTarget = addDaysIso(admissionDate.trim(), 21);
    milestones.push({
      id: 'ms-notice-dispatch',
      label: 'Notice dispatch target after admission (Section 38(3)(a) — 21 days)',
      date: dispatchTarget,
      status: 'informational',
      note: 'Statutory target for the Commission to send the admitted complaint copy and notice to the opposite party.',
      sourceId: 'src-cpa-2019-doca',
    });
  }

  if (noticeReceivedDate.trim()) {
    const baseReply = addDaysIso(noticeReceivedDate.trim(), 30);
    const outerReply = addDaysIso(noticeReceivedDate.trim(), 45);
    const disposalMonths = requiresTesting ? 5 : 3;
    const disposalTarget = addMonthsIso(noticeReceivedDate.trim(), disposalMonths);
    milestones.push(
      {
        id: 'ms-written-version-30',
        label: 'Opposite party written version — standard deadline (30 days)',
        date: baseReply,
        status: 'informational',
        note: 'Counted from actual receipt of notice by the opposite party.',
        sourceId: 'src-cpa-2019-doca',
      },
      {
        id: 'ms-written-version-45',
        label: 'Written version — outer statutory limit (30 + 15 days)',
        date: outerReply,
        status: 'informational',
        note: 'Maximum discretionary extension is 15 days beyond 30 days. Commissions generally cannot extend past 45 days.',
        sourceId: 'src-cpa-2019-doca',
      },
      {
        id: 'ms-disposal-target',
        label: `Target disposal period (Section 38(7) — ${disposalMonths} months)`,
        date: disposalTarget,
        status: 'informational',
        note: requiresTesting
          ? '5-month target applies when goods require laboratory analysis or testing. Delays must be recorded in writing.'
          : '3-month target applies when no laboratory testing is required. Actual timelines vary by Commission caseload.',
        sourceId: 'src-cpa-2019-doca',
      },
    );
  }

  if (orderDate.trim()) {
    const appealDays = commissionTier === 'district' ? 45 : 30;
    const sectionLabel =
      commissionTier === 'district'
        ? 'Section 41 (District → State Commission)'
        : commissionTier === 'state'
          ? 'Section 51 (State → National Commission)'
          : 'Section 67 (National Commission → Supreme Court)';
    const appealDeadline = addDaysIso(orderDate.trim(), appealDays);
    const daysLeft = daysBetweenIso(safeRef, appealDeadline);
    milestones.push({
      id: 'ms-appeal',
      label: `Appeal deadline (${appealDays} days — ${sectionLabel})`,
      date: appealDeadline,
      status: daysLeft < 0 ? 'expired' : daysLeft <= 10 ? 'soon' : 'open',
      note:
        daysLeft < 0
          ? `Appears ${Math.abs(daysLeft)} day(s) past the standard ${appealDays}-day appeal window (as of ${safeRef}). Condonation is discretionary. Appeals of money orders require 50% statutory pre-deposit.`
          : `${daysLeft} day(s) remaining from ${safeRef}. Verify certified-copy exclusion rules directly with counsel or the registry; 50% pre-deposit applies if ordered to pay.`,
      sourceId: 'src-cpa-2019-doca',
    });
  }

  return { ok: true, errors: [], fieldErrors: {}, milestones };
}

export function buildCorrectionDraft(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateCorrectionReport(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      fieldErrors: validation.fieldErrors,
      sensitiveCategories: [],
      draft: null,
    };
  }

  const combined = `${input.geography || ''} ${input.summary || ''} ${input.officialUrl || ''}`;
  const sensitiveCategories = detectSensitiveSignals(combined);
  if (sensitiveCategories.length > 0) {
    return {
      ok: false,
      errors: [
        `Remove sensitive/personal content before generating a correction draft (detected: ${sensitiveCategories.join(', ')}).`,
      ],
      fieldErrors: {
        summary: 'Draft blocked because personal, financial, or case-identifier text was detected.',
      },
      sensitiveCategories,
      draft: null,
    };
  }

  const cleanOfficialUrl = input.officialUrl ? safeOfficialLink(input.officialUrl) : '';
  const draft = {
    guideId: GUIDE_META.id,
    issueNumber: GUIDE_META.issueNumber,
    createdOn: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    issueType: input.issueType,
    geography: redactGuideText(input.geography, { max: 120, multiline: false }),
    officialUrl: cleanOfficialUrl,
    summary: redactGuideText(input.summary, { max: 1000, multiline: true }),
    status: 'local_unsent_draft',
    disclaimer: 'Generated locally in the browser. Civic Help Setu has not transmitted this draft anywhere.',
  };

  return { ok: true, errors: [], fieldErrors: {}, sensitiveCategories: [], draft };
}

export function buildRedactedSummaryText(plan, checkedIds = [], personalNote = '') {
  const safeChecked = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const lines = [
    'Consumer Commission E-Filing & Case Progress Guide — Local Summary',
    `Independent Resource Notice: ${GUIDE_META.nonAffiliationNotice}`,
    `Reference Date: ${plan.referenceDate}`,
    `Jurisdiction: ${plan.jurisdiction.label} ${plan.jurisdictionHealthBadge}`,
    `Dispute Type: ${plan.dispute.label}`,
    `Territorial Basis: ${plan.territory.label}`,
  ];
  if (plan.routingResult && plan.feeSlab) {
    lines.push(
      `Appropriate Commission: ${plan.routingResult.commissionName}`,
      `Rule Basis: ${plan.routingResult.ruleBasis}`,
      `Indicative Rule 7 Fee: ${plan.feeSlab.feeLabel} (${plan.feeSlab.label})`,
      `Disposal Target (Section 38(7)): ${plan.disposalTargetMonths} months`,
    );
  }
  lines.push('', 'Evidence Checklist:');
  for (const item of plan.checklist) {
    lines.push(`[${safeChecked.has(item.id) ? 'x' : ' '}] ${item.title}`);
  }
  const cleanNote = redactGuideText(personalNote, { max: 500, multiline: true });
  if (cleanNote) {
    lines.push('', 'Personal Note (redacted):', cleanNote);
  }
  lines.push('', 'Official Portal: https://e-jagriti.gov.in/');
  return lines.join('\n');
}

export function buildRedactedExportJson(draft, plan) {
  const safeDraft = redactDraftObject(draft);
  const payload = {
    guideId: GUIDE_META.id,
    exportedAt: plan.referenceDate,
    disclaimer: 'Redacted local planning draft only. Not an official consumer complaint or live status record.',
    selection: {
      stateId: safeDraft.stateId,
      disputeType: safeDraft.disputeType,
      territorialBasisId: safeDraft.territorialBasisId,
      considerationPaid: safeDraft.considerationPaid,
      compensationClaimed: safeDraft.compensationClaimed,
      requiresTesting: safeDraft.requiresTesting,
      checkedIds: safeDraft.checkedIds,
      personalNote: safeDraft.personalNote,
    },
    routingSummary: plan.routingResult
      ? {
          commissionTier: plan.routingResult.tierId,
          commissionName: plan.routingResult.commissionName,
          feeLabel: plan.feeSlab?.feeLabel || 'Check Rule 7 schedule',
          disposalTargetMonths: plan.disposalTargetMonths,
        }
      : null,
  };
  return JSON.stringify(payload, null, 2);
}
