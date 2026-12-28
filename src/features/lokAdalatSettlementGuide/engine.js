/**
 * @file engine.js
 * @description Pure, deterministic logic for Lok Adalat jurisdiction routing,
 * source freshness evaluation, statutory bar checks, adaptive settlement and
 * post-award document checklists, non-binding milestone estimation, redacted
 * exports, and local correction report draft generation (#6947).
 */

import {
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_LADDER,
  GUIDE_META,
  JURISDICTION_PROFILES,
  MATTER_CATEGORIES,
  OFFICIAL_SOURCES,
  PATHWAY_OPTIONS,
  POST_AWARD_RECORD_ITEMS,
  TIER_OPTIONS,
} from './catalog.js';
import { detectSensitiveData, redactDraftObject, redactGuideText } from './privacy.js';
import { isValidIsoDate, validateCorrectionReport } from './schema.js';

function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / 86400000);
}

function addDaysIso(isoDate, days) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

export const STATUS_BADGE_MAP = Object.freeze({
  verified: { code: '[VERIFIED]', label: 'Verified Official', tone: 'ok' },
  outdated: { code: '[OUTDATED]', label: 'Outdated (>180d)', tone: 'warn' },
  conflicting: { code: '[CONFLICT]', label: 'Conflicting Guidance', tone: 'warn' },
  incomplete: { code: '[INCOMPLETE]', label: 'Incomplete Coverage', tone: 'muted' },
  unavailable: { code: '[UNAVAILABLE]', label: 'Unavailable', tone: 'danger' },
});

export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.referenceDate,
  staleThresholdDays = GUIDE_META.staleThresholdDays
) {
  const rawState = source?.freshnessState || 'incomplete';
  const ageDays = daysBetweenIso(source?.lastVerifiedAt, referenceDate);

  let effectiveState = rawState;
  if (rawState === 'verified' && (ageDays === null || ageDays > staleThresholdDays)) {
    effectiveState = 'outdated';
  }

  const badge = STATUS_BADGE_MAP[effectiveState] || STATUS_BADGE_MAP.incomplete;
  return {
    effectiveState,
    badgeCode: badge.code,
    badgeLabel: badge.label,
    tone: badge.tone,
    ageDays,
    isStale: effectiveState === 'outdated',
    isDemo: source?.dataKind === 'illustrative_demo',
  };
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || OFFICIAL_SOURCES[0];
}

export function resolveLokAdalatPathway({
  jurisdictionId = 'national_central',
  tierId = 'district',
  pathwayId = 'pre_litigation',
  matterCategoryId = 'public_utility',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) || JURISDICTION_PROFILES[0];
  const tier = TIER_OPTIONS.find((t) => t.id === tierId) || TIER_OPTIONS[2];
  const pathway = PATHWAY_OPTIONS.find((p) => p.id === pathwayId) || PATHWAY_OPTIONS[0];
  const category =
    MATTER_CATEGORIES.find((c) => c.id === matterCategoryId) || MATTER_CATEGORIES[5];

  const isStatutorilyBarred = !category.suitable;
  const warnings = [];
  let competentAuthority;
  let routingBasis;
  let primarySource = getSourceById(jurisdiction.defaultSourceId);

  if (tier.id === 'central') {
    competentAuthority = 'National Legal Services Authority (NALSA) / Supreme Court Legal Services Committee (SCLSC)';
    routingBasis =
      'Central/Supreme Court tier routes to NALSA or SCLSC for national calendars, policy guidance, or Supreme Court-referred sittings.';
    primarySource = getSourceById('nalsa-portal');
  } else if (tier.id === 'state') {
    competentAuthority = `${jurisdiction.slsaName} / High Court Legal Services Committee (HCLSC)`;
    routingBasis =
      'State/UT tier governs High Court Lok Adalat benches, state circulars, and state-level court-fee refund implementation.';
  } else if (tier.id === 'district') {
    competentAuthority =
      pathway.id === 'permanent_lok_adalat'
        ? `Permanent Lok Adalat (Public Utility Services) — ${jurisdiction.name} District`
        : `District Legal Services Authority (DLSA) — ${jurisdiction.name} District`;
    routingBasis =
      pathway.id === 'permanent_lok_adalat'
        ? 'Chapter VI-A (Sections 22A–22E) routes pre-litigation Public Utility Service disputes to the district Permanent Lok Adalat.'
        : 'District tier handles most pre-litigation petitions, District Court referrals under Section 20(1), MACT, and post-award copying desks.';
  } else {
    competentAuthority = `Taluk / Mandal Legal Services Committee (TLSC / MLSC) — ${jurisdiction.name}`;
    routingBasis =
      'Local/Taluk tier handles sub-divisional court referrals, Gram Nyayalaya / legal aid clinics, and local municipal/panchayat pre-litigation notices. Verify active sitting dates locally.';
    warnings.push(
      'Local-body / TLSC sitting calendars are frequently offline or updated only on physical court notice boards. Confirm directly before travelling.'
    );
  }

  if (pathway.id === 'permanent_lok_adalat' && !category.plaEligible && category.suitable) {
    warnings.push(
      `${category.label} is generally NOT a notified Public Utility Service under Section 22A(b). Consider Regular Lok Adalat (Pre-Litigation or Pending Case) instead.`
    );
  }

  if (isStatutorilyBarred) {
    warnings.unshift(
      'STATUTORY BAR: Under Section 19(5) proviso and Section 22C(1) of the Legal Services Authorities Act, 1987, Lok Adalats have NO jurisdiction over non-compoundable criminal offences.'
    );
  }

  const sourceStatus = evaluateSourceStatus(primarySource, referenceDate);
  if (sourceStatus.effectiveState === 'outdated') {
    warnings.push(
      `Source data for ${primarySource.geography} is flagged ${sourceStatus.badgeCode} (last verified ${primarySource.lastVerifiedAt}). Verify live details on the official portal.`
    );
  } else if (sourceStatus.effectiveState === 'conflicting') {
    warnings.push(
      `Source data notes ${sourceStatus.badgeCode} across local offices. Confirm registry and refund steps directly with the concerned authority.`
    );
  } else if (sourceStatus.effectiveState === 'incomplete') {
    warnings.push(
      `Local coverage is ${sourceStatus.badgeCode}. Using NALSA / National Portal of India directory until state-specific circulars are verified.`
    );
  } else if (sourceStatus.effectiveState === 'unavailable') {
    warnings.push(
      `Local schedule is currently ${sourceStatus.badgeCode}. Confirm directly with the DLSA/TLSC office.`
    );
  }

  return {
    jurisdiction,
    tier,
    pathway,
    category,
    competentAuthority,
    routingBasis,
    isStatutorilyBarred,
    canProceedInLokAdalat: !isStatutorilyBarred,
    warnings,
    primarySource,
    sourceStatus,
    finalityReminder:
      'Under Section 21 of the LSA Act, 1987, a signed Lok Adalat Award is deemed a Civil Court decree, is final and binding, and NO regular appeal lies.',
  };
}

export function buildDocumentChecklist({
  pathwayId = 'pre_litigation',
  matterCategoryId = 'public_utility',
  checkedDocIds = [],
} = {}) {
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const items = DOCUMENT_CHECKLIST_ITEMS.filter((item) => {
    const pathwayMatch = item.pathways.includes(pathwayId);
    const categoryMatch =
      item.categories === 'all' || item.categories.includes(matterCategoryId);
    return pathwayMatch && categoryMatch;
  }).map((item) => ({
    ...item,
    checked: checkedSet.has(item.id),
  }));

  const requiredItems = items.filter((i) => i.required);
  const checkedRequired = requiredItems.filter((i) => i.checked).length;

  return {
    items,
    totalCount: items.length,
    checkedCount: items.filter((i) => i.checked).length,
    requiredCount: requiredItems.length,
    checkedRequiredCount: checkedRequired,
    allRequiredReady: requiredItems.length > 0 && checkedRequired === requiredItems.length,
  };
}

export function buildPostAwardChecklist(checkedPostAwardIds = []) {
  const checkedSet = new Set(Array.isArray(checkedPostAwardIds) ? checkedPostAwardIds : []);
  const items = POST_AWARD_RECORD_ITEMS.map((item) => ({
    ...item,
    checked: checkedSet.has(item.id),
  }));
  const criticalItems = items.filter((i) => i.critical);
  const checkedCritical = criticalItems.filter((i) => i.checked).length;

  return {
    items,
    totalCount: items.length,
    checkedCount: items.filter((i) => i.checked).length,
    criticalCount: criticalItems.length,
    checkedCriticalCount: checkedCritical,
    allCriticalDone: criticalItems.length > 0 && checkedCritical === criticalItems.length,
  };
}

export function estimatePostAwardMilestones(
  awardDateIso,
  referenceDate = GUIDE_META.referenceDate
) {
  if (!awardDateIso || !awardDateIso.trim()) {
    return {
      status: 'empty',
      message: 'Enter an optional award/signing date to preview non-binding record follow-up milestones.',
      milestones: [],
      nonBindingNotice:
        'All dates are non-binding procedural guidance reminders only — actual court copying, refund, and compliance deadlines come strictly from the signed Award and court registry.',
    };
  }

  if (!isValidIsoDate(awardDateIso)) {
    return {
      status: 'invalid',
      message: 'Please enter a valid calendar date in YYYY-MM-DD format.',
      milestones: [],
      nonBindingNotice: '',
    };
  }

  const elapsedDays = daysBetweenIso(awardDateIso, referenceDate);
  if (elapsedDays !== null && elapsedDays < -365) {
    return {
      status: 'invalid',
      message: 'Award date is more than 1 year in the future. Please double-check the date.',
      milestones: [],
      nonBindingNotice: '',
    };
  }

  return {
    status: 'ready',
    elapsedDays,
    milestones: [
      {
        label: 'Apply for certified copy of signed Award & compromise memo',
        suggestedDate: addDaysIso(awardDateIso, 3),
        note: 'Non-binding prompt — submit copying application promptly at the concerned court registry.',
      },
      {
        label: 'Verify case disposal entry on official eCourts portal',
        suggestedDate: addDaysIso(awardDateIso, 14),
        note: 'Confirm pending matter shows disposed via Lok Adalat with matching award date.',
      },
      {
        label: 'Follow up on court-fee refund certificate (if pending civil suit)',
        suggestedDate: addDaysIso(awardDateIso, 30),
        note: 'State treasury/voucher timelines differ; check directly with the trial court accounts desk.',
      },
    ],
    nonBindingNotice:
      'All dates are non-binding procedural guidance reminders only — NOT statutory deadlines, court orders, or guarantees of disbursement.',
  };
}

export function filterSources({
  search = '',
  tier = 'all',
  freshness = 'all',
  includeDemo = true,
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const query = String(search || '').trim().toLowerCase();

  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    status: evaluateSourceStatus(source, referenceDate),
  })).filter((entry) => {
    if (!includeDemo && entry.dataKind === 'illustrative_demo') return false;
    if (tier !== 'all' && entry.tier !== tier) return false;
    if (freshness !== 'all' && entry.status.effectiveState !== freshness) return false;
    if (query) {
      const haystack = `${entry.title} ${entry.authority} ${entry.geography} ${entry.note}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function summarizeSourceHealth(referenceDate = GUIDE_META.referenceDate) {
  const summary = {
    total: OFFICIAL_SOURCES.length,
    officialCount: 0,
    demoCount: 0,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
  };

  for (const source of OFFICIAL_SOURCES) {
    if (source.dataKind === 'illustrative_demo') summary.demoCount += 1;
    else summary.officialCount += 1;

    const status = evaluateSourceStatus(source, referenceDate);
    if (typeof summary[status.effectiveState] === 'number') {
      summary[status.effectiveState] += 1;
    }
  }

  return summary;
}

export function validateDraftPrivacy(notes = '', authorityNote = '') {
  const combined = `${notes}\n${authorityNote}`;
  return detectSensitiveData(combined);
}

export function buildExportText({
  routing,
  docChecklist,
  postAwardChecklist,
  notes = '',
  authorityNote = '',
}) {
  const { draft } = redactDraftObject({ notes, authorityNote });
  const lines = [
    'LOK ADALAT SETTLEMENT READINESS & POST-AWARD RECORD GUIDE (REDACTED SUMMARY)',
    '========================================================================',
    `Disclaimer: ${GUIDE_META.disclaimer}`,
    `Generated locally — Rule Version: ${routing.jurisdiction.ruleVersion}`,
    '',
    '1. AUTHORITY & PATHWAY',
    `Jurisdiction: ${routing.jurisdiction.name}`,
    `Tier: ${routing.tier.label}`,
    `Pathway: ${routing.pathway.label}`,
    `Matter Category: ${routing.category.label}`,
    `Competent Authority: ${routing.competentAuthority}`,
    `Eligible for Lok Adalat: ${routing.canProceedInLokAdalat ? 'Potentially suitable (verify officially)' : 'NO — Statutorily barred under Sec 19(5)'}`,
    `Source Status: ${routing.sourceStatus.badgeCode} (${routing.primarySource.lastVerifiedAt})`,
    `Official Source: ${routing.primarySource.sourceUrl}`,
    '',
    `2. DOCUMENT CHECKLIST (${docChecklist.checkedCount}/${docChecklist.totalCount} checked)`,
    ...docChecklist.items.map(
      (item) => `  [${item.checked ? 'x' : ' '}] ${item.title}${item.required ? ' (Required)' : ' (Optional)'}`
    ),
    '',
    `3. POST-AWARD RECORD CHECKLIST (${postAwardChecklist.checkedCount}/${postAwardChecklist.totalCount} checked)`,
    ...postAwardChecklist.items.map(
      (item) => `  [${item.checked ? 'x' : ' '}] ${item.title}${item.critical ? ' (Critical)' : ''}`
    ),
    '',
    '4. SAFE ESCALATION SUMMARY',
    ...ESCALATION_LADDER.map((step) => `  ${step.step}. ${step.title} — ${step.officialUrl}`),
    '',
    '5. LOCAL NOTES (AUTOMATICALLY REDACTED)',
    `Office/Bench Note: ${redactGuideText(draft.authorityNote || '(none)')}`,
    `Preparation Notes: ${redactGuideText(draft.notes || '(none)')}`,
  ];
  return lines.join('\n');
}

export function buildExportJson({
  routing,
  docChecklist,
  postAwardChecklist,
  notes = '',
  authorityNote = '',
}) {
  const { draft, redactedFields } = redactDraftObject({ notes, authorityNote });
  return JSON.stringify(
    {
      guide: GUIDE_META.slug,
      issueId: GUIDE_META.issueId,
      disclaimer: GUIDE_META.disclaimer,
      generatedLocally: true,
      redactedFields,
      routing: {
        jurisdiction: routing.jurisdiction.name,
        tier: routing.tier.id,
        pathway: routing.pathway.id,
        matterCategory: routing.category.id,
        competentAuthority: routing.competentAuthority,
        canProceedInLokAdalat: routing.canProceedInLokAdalat,
        ruleVersion: routing.jurisdiction.ruleVersion,
        sourceUrl: routing.primarySource.sourceUrl,
        lastVerifiedAt: routing.primarySource.lastVerifiedAt,
        freshnessBadge: routing.sourceStatus.badgeCode,
      },
      documents: {
        checkedCount: docChecklist.checkedCount,
        totalCount: docChecklist.totalCount,
        checkedIds: docChecklist.items.filter((i) => i.checked).map((i) => i.id),
      },
      postAwardRecords: {
        checkedCount: postAwardChecklist.checkedCount,
        totalCount: postAwardChecklist.totalCount,
        checkedIds: postAwardChecklist.items.filter((i) => i.checked).map((i) => i.id),
      },
      localNotes: {
        authorityNote: redactGuideText(draft.authorityNote || ''),
        notes: redactGuideText(draft.notes || ''),
      },
    },
    null,
    2
  );
}

export function buildCorrectionReportDraft(input = {}) {
  const check = validateCorrectionReport(input);
  if (!check.valid) {
    return { valid: false, errors: check.errors, draft: null };
  }

  return {
    valid: true,
    errors: [],
    draft: {
      reportType: 'lok-adalat-guide-source-correction',
      issueId: GUIDE_META.issueId,
      submittedExternally: false,
      createdAtDate: GUIDE_META.referenceDate,
      ...check.sanitized,
      note: 'Local, unsent draft only. Submit verified corrections via the project issue tracker without personal data.',
    },
  };
}
