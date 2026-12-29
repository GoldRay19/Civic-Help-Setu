/**
 * @file engine.js
 * @description Pure deterministic workflow logic for the Public Legal Aid
 * Eligibility, Lawyer Assignment and Follow-Up Tracker (#6946).
 *
 * Performs NO network requests, NO eligibility determinations, and NO live
 * case lookups. Every output carries provenance and transparent data-quality
 * indicators.
 */

import {
  DOCUMENT_ITEMS,
  ELIGIBILITY_CATEGORIES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  MATTER_TYPES,
  OFFICIAL_SOURCES,
  TIER_OPTIONS,
  TRACKER_MILESTONES,
} from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactTrackerText,
  safeHttpUrl,
  sanitizePlainText,
} from './privacy.js';
import { isValidIsoDate, validateCorrectionReport } from './schema.js';

const FRESHNESS_BADGES = Object.freeze({
  verified: '[VERIFIED]',
  outdated: '[OUTDATED]',
  conflicting: '[CONFLICT]',
  incomplete: '[INCOMPLETE]',
  unavailable: '[UNAVAILABLE]',
});

function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.floor((to - from) / (1000 * 60 * 60 * 24));
}

export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.referenceDate
) {
  const ageDays = daysBetweenIso(source?.lastVerifiedAt, referenceDate);
  let effectiveState = source?.freshnessState || 'incomplete';
  let staleAutoFlagged = false;

  if (
    effectiveState === 'verified' &&
    ageDays !== null &&
    ageDays > GUIDE_META.staleThresholdDays
  ) {
    effectiveState = 'outdated';
    staleAutoFlagged = true;
  }

  return {
    ...source,
    sourceUrl: safeHttpUrl(source?.sourceUrl),
    effectiveState,
    badge: FRESHNESS_BADGES[effectiveState] || '[INCOMPLETE]',
    ageDays,
    staleAutoFlagged,
    dataKindLabel:
      source?.dataKind === 'illustrative_demo'
        ? 'Illustrative demo (not official)'
        : 'Official reference',
  };
}

export function filterSources({
  tier = 'all',
  freshness = 'all',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  return OFFICIAL_SOURCES.map((src) => evaluateSourceStatus(src, referenceDate)).filter(
    (src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (freshness !== 'all' && src.effectiveState !== freshness) return false;
      return true;
    }
  );
}

export function resolveLegalAidRoute({
  jurisdictionId = 'national_central',
  tierId = 'district',
  eligibilityId = 'unsure',
  matterId = 'civil_family',
  urgentHearing = false,
  alreadyAssigned = false,
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) ||
    JURISDICTION_PROFILES[0];
  const tier = TIER_OPTIONS.find((t) => t.id === tierId) || TIER_OPTIONS[2];
  const eligibility =
    ELIGIBILITY_CATEGORIES.find((e) => e.id === eligibilityId) ||
    ELIGIBILITY_CATEGORIES[ELIGIBILITY_CATEGORIES.length - 1];
  const matter =
    MATTER_TYPES.find((m) => m.id === matterId) || MATTER_TYPES[1];

  const sourceMap = new Map(
    OFFICIAL_SOURCES.map((src) => [src.id, evaluateSourceStatus(src, referenceDate)])
  );
  const sources = (jurisdiction.sourceIds || [])
    .map((id) => sourceMap.get(id))
    .filter(Boolean);

  if (sources.length === 0) {
    sources.push(sourceMap.get('src_nalsa_home'));
  }

  let primaryAuthority = tier.authorityLabel;
  let recommendedAction =
    'Prepare your document copies and submit a brief written request at the official Front Office or verify the live LSAMS link for your jurisdiction.';
  const guidanceNotes = [];

  if (matter.id === 'high_court_supreme_court') {
    primaryAuthority =
      tier.id === 'central'
        ? 'Supreme Court Legal Services Committee (SCLSC)'
        : 'High Court Legal Services Committee (HCLSC) / SCLSC';
    guidanceNotes.push(
      'Appellate matters before a High Court or the Supreme Court are routed through HCLSC or SCLSC rather than local TLSC offices.'
    );
  } else if (matter.id === 'prison_custody') {
    guidanceNotes.push(
      'For a person in custody, families or authorized representatives may coordinate through the Prison Legal Aid Clinic, DLSA Secretary, or LADCS desk.'
    );
  } else if (matter.id === 'criminal_bail_ladcs') {
    guidanceNotes.push(jurisdiction.ladcsNote);
  } else if (matter.id === 'pre_litigation' && tier.id === 'central') {
    guidanceNotes.push(
      'Pre-litigation advice and mediation typically begin locally at a TLSC Front Office or District Legal Aid Clinic rather than directly at NALSA.'
    );
  }

  if (urgentHearing) {
    recommendedAction =
      'Because this involves an urgent hearing or custody timeline, do NOT wait solely on online tracking. Visit the competent DLSA/TLSC/HCLSC Front Office or Prison Legal Aid Clinic promptly with available court copies, and remember this tool is not an emergency dispatch service.';
    guidanceNotes.push(
      'For urgent safety threats or medical/life emergencies, contact official emergency services directly (e.g., 112).'
    );
  }

  if (alreadyAssigned) {
    recommendedAction =
      'Use Tab 3 (Assignment Tracker) to log non-sensitive follow-up milestones locally. If the assigned lawyer is unreachable or there is a conflict of interest, submit a brief factual written request to the Member Secretary, DLSA/SLSA.';
    guidanceNotes.push(
      'Track official court listing dates directly on eCourts Services — do not enter live CNR numbers or lawyer contact details in this browser tool.'
    );
  }

  if (eligibility.needsIncomeCheck) {
    guidanceNotes.push(jurisdiction.incomeRuleNote);
  }

  const dataWarnings = [];
  if (jurisdiction.incomeRuleStatus && jurisdiction.incomeRuleStatus !== 'verified') {
    dataWarnings.push({
      state: jurisdiction.incomeRuleStatus,
      badge: FRESHNESS_BADGES[jurisdiction.incomeRuleStatus] || '[INCOMPLETE]',
      message: jurisdiction.incomeRuleNote,
    });
  }

  for (const src of sources) {
    if (src.effectiveState !== 'verified') {
      dataWarnings.push({
        state: src.effectiveState,
        badge: src.badge,
        message: `${src.title}: ${src.note}`,
      });
    }
  }

  const primarySource = sources[0];

  return {
    jurisdiction,
    tier,
    eligibility,
    matter,
    urgentHearing: Boolean(urgentHearing),
    alreadyAssigned: Boolean(alreadyAssigned),
    primaryAuthority,
    recommendedAction,
    guidanceNotes,
    dataWarnings,
    sources,
    primarySource,
    determinationNotice:
      'Informational pathway only — Civic Help Setu does NOT determine eligibility, approve applications, or guarantee lawyer assignment.',
  };
}

export function buildDocumentChecklist({
  eligibilityId = 'unsure',
  matterId = 'civil_family',
} = {}) {
  return DOCUMENT_ITEMS.filter((item) => {
    const matchesCategory =
      item.categories === 'all' || item.categories.includes(eligibilityId);
    const matchesMatter =
      item.matters === 'all' || item.matters.includes(matterId);
    return matchesCategory && matchesMatter;
  });
}

export function buildTrackerSummary({
  checkedMilestoneIds = [],
  submissionDate = '',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const checkedSet = new Set(
    Array.isArray(checkedMilestoneIds) ? checkedMilestoneIds : []
  );
  const completedCount = TRACKER_MILESTONES.filter((m) =>
    checkedSet.has(m.id)
  ).length;
  const totalCount = TRACKER_MILESTONES.length;
  const nextMilestone =
    TRACKER_MILESTONES.find((m) => !checkedSet.has(m.id)) || null;

  let daysSinceSubmission = null;
  if (submissionDate && isValidIsoDate(submissionDate)) {
    const diff = daysBetweenIso(submissionDate, referenceDate);
    if (diff !== null && diff >= 0) {
      daysSinceSubmission = diff;
    }
  }

  return {
    completedCount,
    totalCount,
    progressPercent: Math.round((completedCount / totalCount) * 100),
    nextMilestone,
    daysSinceSubmission,
    slaDisclaimer:
      'Days shown are counted strictly from your entered date to the guide reference date. Statutory and administrative assignment timelines vary across authorities — Civic Help Setu does not assume or enforce a guaranteed SLA.',
  };
}

export function validateDraftPrivacy(fields = {}) {
  const flaggedFields = [];
  const categories = new Set();

  for (const [key, value] of Object.entries(fields)) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const result = detectSensitiveData(value);
    if (result.hasSensitive) {
      flaggedFields.push(key);
      result.categories.forEach((cat) => categories.add(cat));
    }
  }

  return {
    hasSensitive: flaggedFields.length > 0,
    flaggedFields,
    categories: Array.from(categories),
  };
}

export function buildCorrectionReportDraft(input = {}) {
  const validation = validateCorrectionReport(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      draft: null,
    };
  }

  return {
    ok: true,
    errors: [],
    draft: {
      schemaVersion: '1.0',
      issueNumber: GUIDE_META.issueNumber,
      generatedAt: GUIDE_META.referenceDate,
      sentToServer: false,
      report: validation.sanitized,
      instructions:
        'This draft stays strictly on your device. Review it and submit manually as a GitHub issue or pull request updating src/features/publicLegalAidTracker/catalog.js.',
    },
  };
}

export function buildExportJson(state = {}, route = null) {
  const resolved = route || resolveLegalAidRoute(state);
  const { draft, redactedFields } = redactDraftObject({
    tool: GUIDE_META.title,
    issueNumber: GUIDE_META.issueNumber,
    ruleVersion: GUIDE_META.ruleVersion,
    referenceDate: GUIDE_META.referenceDate,
    scopeNotice: GUIDE_META.scopeNotice,
    jurisdiction: resolved.jurisdiction.label,
    tier: resolved.tier.label,
    primaryAuthority: resolved.primaryAuthority,
    eligibilityBasis: resolved.eligibility.label,
    matterType: resolved.matter.label,
    urgentHearing: resolved.urgentHearing,
    alreadyAssigned: resolved.alreadyAssigned,
    submissionDate: sanitizePlainText(state.submissionDate || '', {
      max: 20,
      multiline: false,
    }),
    checkedDocIds: Array.isArray(state.checkedDocIds) ? state.checkedDocIds : [],
    checkedMilestoneIds: Array.isArray(state.checkedMilestoneIds)
      ? state.checkedMilestoneIds
      : [],
    notes: state.notes || '',
    followUpNote: state.followUpNote || '',
    officialSources: resolved.sources.map((s) => ({
      title: s.title,
      authority: s.authority,
      sourceUrl: s.sourceUrl,
      lastVerifiedAt: s.lastVerifiedAt,
      freshness: s.badge,
      ruleVersion: s.ruleVersion,
    })),
    uploadedFilesAccepted: false,
    transmittedToServer: false,
  });

  return JSON.stringify({ ...draft, redactedFields }, null, 2);
}

export function buildExportText(state = {}, route = null) {
  const resolved = route || resolveLegalAidRoute(state);
  const docs = buildDocumentChecklist({
    eligibilityId: resolved.eligibility.id,
    matterId: resolved.matter.id,
  });
  const checkedDocs = new Set(
    Array.isArray(state.checkedDocIds) ? state.checkedDocIds : []
  );
  const checkedMilestones = new Set(
    Array.isArray(state.checkedMilestoneIds) ? state.checkedMilestoneIds : []
  );
  const safeNotes = redactTrackerText(state.notes || '');
  const safeFollowUp = redactTrackerText(state.followUpNote || '');

  const lines = [
    GUIDE_META.title,
    `Rule Version: ${GUIDE_META.ruleVersion} | Reference Date: ${GUIDE_META.referenceDate}`,
    `NOTICE: ${GUIDE_META.scopeNotice}`,
    '',
    `Jurisdiction: ${resolved.jurisdiction.label}`,
    `Administrative Tier: ${resolved.tier.label}`,
    `Primary Authority: ${resolved.primaryAuthority}`,
    `Section 12 Basis (Informational): ${resolved.eligibility.label}`,
    `Matter Type: ${resolved.matter.label}`,
    `Urgent Hearing/Custody: ${resolved.urgentHearing ? 'Yes' : 'No'}`,
    `Already Assigned Counsel: ${resolved.alreadyAssigned ? 'Yes' : 'No'}`,
    '',
    `Recommended Next Step: ${resolved.recommendedAction}`,
    '',
    'Document Checklist:',
    ...docs.map(
      (doc) => `- [${checkedDocs.has(doc.id) ? 'x' : ' '}] ${doc.label}${doc.mandatory ? ' (Mandatory)' : ' (Optional)'}`
    ),
    '',
    'Local Assignment Milestones (NOT connected to LSAMS):',
    ...TRACKER_MILESTONES.map(
      (ms) => `- [${checkedMilestones.has(ms.id) ? 'x' : ' '}] ${ms.label}`
    ),
  ];

  if (state.submissionDate && isValidIsoDate(state.submissionDate)) {
    lines.push(`Entered Submission Date (non-sensitive): ${state.submissionDate}`);
  }
  if (safeNotes) {
    lines.push('', `Notes (redacted): ${safeNotes}`);
  }
  if (safeFollowUp) {
    lines.push(`Follow-Up Reminder (redacted): ${safeFollowUp}`);
  }

  lines.push(
    '',
    'Official Sources:',
    ...resolved.sources.map(
      (s) => `- ${s.badge} ${s.title} (${s.authority}) — ${s.sourceUrl} [verified ${s.lastVerifiedAt}, ${s.ruleVersion}]`
    )
  );

  return lines.join('\n');
}
