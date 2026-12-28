/**
 * @file engine.js
 * @description Pure decision, freshness-evaluation, document-checklist,
 * scheme-linkage, export, and correction-draft engine (#6945).
 */

import {
  AUTHORITY_TIERS,
  CORRECTION_ISSUE_TYPES,
  DOCUMENT_ITEMS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  SCHEME_LINKAGES,
  TASK_TYPES,
  WORKER_CATEGORIES,
} from './catalog.js';
import { detectSensitiveData, redactSensitiveText, sanitizeText, sanitizeUrlForExport } from './privacy.js';
import { isOfficialGovUrl, isValidIsoDate, validateSourceRecord } from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / MS_PER_DAY);
}

export function evaluateSourceStatus(source, referenceDate = GUIDE_META.referenceDate) {
  const validation = validateSourceRecord(source);
  if (!validation.valid) {
    return {
      status: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays: null,
      validationErrors: validation.errors,
    };
  }

  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  let status = source.freshnessState;

  if (
    status === 'verified' &&
    typeof ageDays === 'number' &&
    ageDays > GUIDE_META.staleThresholdDays
  ) {
    status = 'outdated';
  }

  const badgeMap = {
    verified: '[VERIFIED]',
    incomplete: '[INCOMPLETE]',
    conflicting: '[CONFLICT]',
    unavailable: '[UNAVAILABLE]',
    outdated: '[OUTDATED]',
  };

  return {
    status,
    badge: badgeMap[status] || '[INCOMPLETE]',
    ageDays,
    validationErrors: [],
  };
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function enrichSources(sources = OFFICIAL_SOURCES, referenceDate = GUIDE_META.referenceDate) {
  return sources.map((src) => ({
    ...src,
    evaluation: evaluateSourceStatus(src, referenceDate),
  }));
}

export function filterSources({
  tier = 'all',
  status = 'all',
  query = '',
  jurisdictionId = 'all',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const cleanQuery = sanitizeText(query, 120).toLowerCase();
  const profile =
    jurisdictionId !== 'all'
      ? JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId)
      : null;

  return enrichSources(OFFICIAL_SOURCES, referenceDate).filter((src) => {
    if (tier !== 'all' && src.tier !== tier) return false;
    if (status !== 'all' && src.evaluation.status !== status) return false;
    if (profile && jurisdictionId !== 'national_central') {
      const inProfile = profile.sourceIds.includes(src.id);
      const isCentralBaseline = src.tier === 'central' || src.tier === 'local_body';
      if (!inProfile && !isCentralBaseline) return false;
    }
    if (cleanQuery) {
      const haystack = `${src.title} ${src.authority} ${src.geography} ${src.notes || ''} ${src.ruleVersion}`.toLowerCase();
      if (!haystack.includes(cleanQuery)) return false;
    }
    return true;
  });
}

export function resolveJurisdictionRoute(input = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === input.jurisdictionId) ||
    JURISDICTION_PROFILES[0];
  const tier =
    AUTHORITY_TIERS.find((t) => t.id === input.tierId) ||
    AUTHORITY_TIERS[0];
  const workerCategory =
    WORKER_CATEGORIES.find((w) => w.id === input.workerCategoryId) ||
    WORKER_CATEGORIES[0];
  const task =
    TASK_TYPES.find((t) => t.id === input.taskId) ||
    TASK_TYPES[0];
  const areaType = input.areaType === 'rural' ? 'rural' : 'urban';

  const hasEshramUan = Boolean(input.hasEshramUan);
  const hasStateBoardCard = Boolean(input.hasStateBoardCard);
  const otpAccessLost = Boolean(input.otpAccessLost);
  const moneyDemanded = Boolean(input.moneyDemanded);

  const warnings = [];
  if (moneyDemanded) {
    warnings.push({
      id: 'fraud_alert',
      severity: 'high',
      title: 'Stop — Possible Fraud or Unauthorized Fee Demand',
      message:
        'Never pay bribes or share OTP, ATM PIN, UPI PIN, or full ID photos with unverified agents. Report demands immediately to Cybercrime Helpline 1930 / cybercrime.gov.in or your District Labour Office.',
    });
  }
  if (otpAccessLost) {
    warnings.push({
      id: 'otp_lost',
      severity: 'medium',
      title: 'Mobile OTP Access Unavailable',
      message:
        'Self-service updates require Aadhaar-linked mobile OTP. Use an official CSC or Aadhaar update centre rather than handing over documents to an unauthorized agent.',
    });
  }
  if (hasEshramUan && hasStateBoardCard) {
    warnings.push({
      id: 'dual_registration',
      severity: 'medium',
      title: 'Dual Registration Context (e-Shram + State Board)',
      message:
        'e-Shram and State Welfare Boards are separate systems. Do NOT register a duplicate e-Shram or State board card; update each authority independently.',
    });
  }
  if (jurisdiction.freshnessState === 'conflicting') {
    warnings.push({
      id: 'jurisdiction_conflict',
      severity: 'medium',
      title: 'Conflicting Guidance Flagged',
      message:
        jurisdiction.conflictNote ||
        'Central portal fields and State board circulars may differ. Verify directly on the linked official portal.',
    });
  }
  if (jurisdiction.freshnessState === 'incomplete' || jurisdiction.freshnessState === 'unavailable') {
    warnings.push({
      id: 'jurisdiction_gap',
      severity: 'medium',
      title: 'Incomplete / Unavailable Local Coverage',
      message:
        'Local counter timings or State-specific checklist details are not fully verified in this snapshot. Confirm directly with the official State/UT department.',
    });
  }
  if (jurisdiction.freshnessState === 'outdated') {
    warnings.push({
      id: 'jurisdiction_outdated',
      severity: 'medium',
      title: 'Outdated Source Snapshot (>180 days)',
      message:
        'One or more linked State/district records exceed the 180-day review window. Re-verify against live official circulars.',
    });
  }
  if (workerCategory.id === 'street_vendor' && task.id === 'scheme_linkage') {
    warnings.push({
      id: 'vendor_ulb',
      severity: 'low',
      title: 'Urban Local Body Verification Needed',
      message:
        'Street-vendor schemes (such as PM SVANidhi) depend on ULB / Town Vending Committee records, not e-Shram registration alone.',
    });
  }

  let recommendedTierId = tier.id;
  if (moneyDemanded) {
    recommendedTierId = 'central';
  } else if (otpAccessLost) {
    recommendedTierId = 'local_body';
  } else if (workerCategory.id === 'street_vendor' && task.id === 'scheme_linkage') {
    recommendedTierId = 'local_body';
  } else if (task.id === 'bank_aadhaar_mismatch') {
    recommendedTierId = 'central';
  } else if (workerCategory.id === 'construction_bocw' && (hasStateBoardCard || task.id === 'duplicate_board_conflict')) {
    recommendedTierId = 'state';
  }

  const recommendedTier =
    AUTHORITY_TIERS.find((t) => t.id === recommendedTierId) || tier;

  const localChannelHint =
    areaType === 'rural'
      ? 'Rural channel: Gram Panchayat / Block Development Office (BDO) / verified village CSC.'
      : 'Urban channel: Municipal Corporation / ULB Ward Facilitation Centre / Town Vending Committee (for vendors) / verified CSC.';

  const sources = jurisdiction.sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      evaluation: evaluateSourceStatus(src, GUIDE_META.referenceDate),
    }));

  const primarySource = sources[0] || null;

  return {
    jurisdiction,
    selectedTier: tier,
    recommendedTier,
    workerCategory,
    task,
    areaType,
    localChannelHint,
    warnings,
    sources,
    primarySource,
    authorityLabel:
      recommendedTier.id === 'state'
        ? jurisdiction.primaryAuthority
        : recommendedTier.id === 'local_body'
          ? areaType === 'rural'
            ? 'Verified CSC / Gram Panchayat / Block Facilitation Desk'
            : 'Verified CSC / Municipal ULB Ward Facilitation Desk'
          : recommendedTier.id === 'district'
            ? `${jurisdiction.geography} — District Labour Office / ALC`
            : 'Ministry of Labour & Employment (e-Shram) / UIDAI / Official Grievance Portal',
  };
}

export function buildDocumentChecklist({
  taskId = 'profile_correction',
  workerCategoryId = 'general_unorganised',
  checkedDocIds = [],
} = {}) {
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);

  const items = DOCUMENT_ITEMS.filter((item) => {
    const matchesCategory =
      !item.categoriesOnly || item.categoriesOnly.includes(workerCategoryId);
    const matchesTask =
      item.requiredFor.includes('all') || item.requiredFor.includes(taskId);
    return matchesCategory && matchesTask;
  }).map((item) => {
    const source = getSourceById(item.sourceId);
    return {
      ...item,
      checked: checkedSet.has(item.id),
      source,
      evaluation: source ? evaluateSourceStatus(source, GUIDE_META.referenceDate) : null,
    };
  });

  const completed = items.filter((i) => i.checked).length;
  return {
    items,
    total: items.length,
    completed,
    percent: items.length > 0 ? Math.round((completed / items.length) * 100) : 0,
  };
}

export function getApplicableSchemes(workerCategoryId = 'general_unorganised') {
  return SCHEME_LINKAGES.filter(
    (s) => s.appliesTo.includes('all') || s.appliesTo.includes(workerCategoryId)
  ).map((scheme) => {
    const source = getSourceById(scheme.sourceId);
    return {
      ...scheme,
      source,
      evaluation: source ? evaluateSourceStatus(source, GUIDE_META.referenceDate) : null,
    };
  });
}

export function buildCorrectionReportDraft(input = {}) {
  const errors = [];
  const validIssueIds = CORRECTION_ISSUE_TYPES.map((t) => t.id);
  const issueType = validIssueIds.includes(input.issueType) ? input.issueType : '';
  if (!issueType) {
    errors.push('Select a valid issue type.');
  }

  const geography = sanitizeText(input.geography || '', 120);
  if (geography.length < 2) {
    errors.push('Enter the affected State, district, or "All India".');
  }

  const officialUrlRaw = typeof input.officialUrl === 'string' ? input.officialUrl.trim() : '';
  if (officialUrlRaw && !isOfficialGovUrl(officialUrlRaw)) {
    errors.push('Optional official URL must be HTTPS on a .gov.in or .nic.in domain.');
  }

  const summaryRaw = sanitizeText(input.summary || '', 1200);
  if (summaryRaw.length < 15) {
    errors.push('Summary must be at least 15 characters describing the source/rule issue.');
  }

  const geoCheck = detectSensitiveData(geography);
  const summaryCheck = detectSensitiveData(summaryRaw);
  const combinedSensitive = Array.from(
    new Set([...geoCheck.categories, ...summaryCheck.categories])
  );

  if (combinedSensitive.length > 0) {
    return {
      valid: false,
      blockedForPrivacy: true,
      sensitiveCategories: combinedSensitive,
      errors: [
        `Personal or sensitive data detected (${combinedSensitive.join(', ')}). Remove identifiers before generating a correction draft.`,
      ],
      draft: null,
    };
  }

  if (errors.length > 0) {
    return {
      valid: false,
      blockedForPrivacy: false,
      sensitiveCategories: [],
      errors,
      draft: null,
    };
  }

  return {
    valid: true,
    blockedForPrivacy: false,
    sensitiveCategories: [],
    errors: [],
    draft: {
      schemaVersion: '1.0',
      issueNumber: GUIDE_META.issueNumber,
      transmitted: false,
      createdAt: GUIDE_META.referenceDate,
      issueType,
      geography,
      officialUrl: officialUrlRaw ? sanitizeUrlForExport(officialUrlRaw) : null,
      summary: summaryRaw,
      note: 'Local unsent draft only. Submit manually via GitHub issue or pull request after double-checking no personal data is included.',
    },
  };
}

export function buildRedactedExport(state = {}, format = 'json') {
  const route = resolveJurisdictionRoute(state);
  const checklist = buildDocumentChecklist({
    taskId: state.taskId,
    workerCategoryId: state.workerCategoryId,
    checkedDocIds: state.checkedDocIds,
  });
  const redactedNotes = redactSensitiveText(state.notes || '');
  const redactedFollowUp = redactSensitiveText(state.followUpNote || '');

  const payload = {
    guide: GUIDE_META.title,
    disclaimer: GUIDE_META.disclaimer,
    exportedAt: GUIDE_META.referenceDate,
    transmitted: false,
    jurisdiction: route.jurisdiction.name,
    geography: route.jurisdiction.geography,
    ruleVersion: route.jurisdiction.ruleVersion,
    recommendedAuthority: route.authorityLabel,
    recommendedTier: route.recommendedTier.label,
    areaType: route.areaType,
    workerCategory: route.workerCategory.label,
    task: route.task.label,
    checklistProgress: `${checklist.completed}/${checklist.total} (${checklist.percent}%)`,
    notes: redactedNotes.text,
    followUpNote: redactedFollowUp.text,
    redactedCategories: Array.from(
      new Set([...redactedNotes.categories, ...redactedFollowUp.categories])
    ),
    officialSources: route.sources.map((s) => ({
      title: s.title,
      authority: s.authority,
      url: sanitizeUrlForExport(s.sourceUrl),
      lastVerifiedAt: s.lastVerifiedAt,
      status: s.evaluation.badge,
      ruleVersion: s.ruleVersion,
    })),
  };

  if (format === 'txt') {
    const lines = [
      payload.guide,
      `Disclaimer: ${payload.disclaimer}`,
      `Jurisdiction: ${payload.jurisdiction} (${payload.geography})`,
      `Rule Version: ${payload.ruleVersion}`,
      `Recommended Authority: ${payload.recommendedAuthority} [${payload.recommendedTier}]`,
      `Area / Worker / Task: ${payload.areaType} | ${payload.workerCategory} | ${payload.task}`,
      `Document Checklist Progress: ${payload.checklistProgress}`,
      payload.notes ? `Notes (redacted): ${payload.notes}` : 'Notes: (none)',
      payload.followUpNote ? `Follow-up Note (redacted): ${payload.followUpNote}` : 'Follow-up Note: (none)',
      'Official Sources:',
      ...payload.officialSources.map(
        (s) => `- ${s.title} ${s.status} | ${s.authority} | Verified: ${s.lastVerifiedAt} | ${s.url}`
      ),
    ];
    return {
      filename: 'unorganised-worker-guide-summary.txt',
      mimeType: 'text/plain;charset=utf-8',
      content: lines.join('\n'),
      payload,
    };
  }

  return {
    filename: 'unorganised-worker-guide-summary.json',
    mimeType: 'application/json;charset=utf-8',
    content: JSON.stringify(payload, null, 2),
    payload,
  };
}
