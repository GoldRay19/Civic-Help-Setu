/**
 * @file engine.js
 * @description Pure, deterministic logic for jurisdiction-aware routing,
 * source freshness evaluation, document checklist generation, progress
 * summary, admin record maintenance auditing, and redacted exports (#7309).
 */

import {
  AUTHORITY_DIRECTORY,
  DOCUMENT_CHECKLIST,
  ELIGIBILITY_RULES,
  FEE_AND_DEADLINE_RULES,
  GUIDE_META,
  MATTER_TYPES,
  OFFICIAL_SOURCES,
  PROGRESS_STAGES,
  STATE_PROFILES,
} from './catalog.js';
import {
  detectSensitiveData,
  redactLegalAidNote,
  sanitizeAdminDraft,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  stripUploadKeys,
  validateCorrectionInput,
  validateProgressNoteInput,
  validateSourceRecord,
} from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getSourceById(sourceId, sources = OFFICIAL_SOURCES) {
  return sources.find((s) => s.id === sourceId) || null;
}

/**
 * Computes age in days from lastVerifiedAt relative to referenceDate.
 */
export function getDaysSinceVerified(lastVerifiedAt, referenceDate = GUIDE_META.referenceDate) {
  if (!isValidIsoDate(lastVerifiedAt) || !isValidIsoDate(referenceDate)) return null;
  const then = Date.parse(`${lastVerifiedAt}T00:00:00Z`);
  const now = Date.parse(`${referenceDate}T00:00:00Z`);
  return Math.max(0, Math.round((now - then) / MS_PER_DAY));
}

/**
 * Evaluates effective freshness status. Any verified record older than
 * staleThresholdDays (180 days) is automatically promoted to 'outdated'.
 */
export function evaluateSourceStatus(
  source,
  { referenceDate = GUIDE_META.referenceDate, staleThresholdDays = GUIDE_META.staleThresholdDays } = {}
) {
  if (!source) {
    return { status: 'unavailable', badge: '[UNAVAILABLE]', ageDays: null, reason: 'Source record missing.' };
  }

  const ageDays = getDaysSinceVerified(source.lastVerifiedAt, referenceDate);
  const declared = source.freshnessState || 'unavailable';

  if (declared === 'conflicting') {
    return {
      status: 'conflicting',
      badge: '[CONFLICT]',
      ageDays,
      reason: 'Conflicting details reported across official mirrors; confirm on the primary portal.',
    };
  }
  if (declared === 'incomplete') {
    return {
      status: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays,
      reason: 'Partial data only; confirm local office hours, emails, or notifications directly.',
    };
  }
  if (declared === 'unavailable') {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays,
      reason: 'Not yet verified/indexed in this local dataset; check the official national directory.',
    };
  }
  if (declared === 'outdated' || (ageDays !== null && ageDays > staleThresholdDays)) {
    return {
      status: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      reason: `Last verified ${ageDays ?? '?'} days ago (exceeds ${staleThresholdDays}-day threshold). Re-verify before acting.`,
    };
  }

  return {
    status: 'verified',
    badge: '[VERIFIED]',
    ageDays,
    reason: `Verified within ${staleThresholdDays}-day freshness window.`,
  };
}

/**
 * Jurisdiction-aware DLSA/SLSA/TLSC/HCLSC/SCLSC routing engine.
 */
export function resolveLegalAidRoute({
  stateId = 'maharashtra',
  matterType = 'civil_family',
  eligibilityRuleId = 'sec_12_c_woman_child',
} = {}) {
  const stateProfile = STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES[STATE_PROFILES.length - 1];
  const matter = MATTER_TYPES.find((m) => m.id === matterType) || MATTER_TYPES[1];
  const rule = ELIGIBILITY_RULES.find((r) => r.id === eligibilityRuleId) || ELIGIBILITY_RULES[0];

  let targetTier;
  let primaryAuthority;
  let routingRationale;

  if (matter.id === 'supreme_court') {
    targetTier = 'national';
    primaryAuthority = 'Supreme Court Legal Services Committee (SCLSC)';
    routingRationale =
      'Supreme Court SLPs, appeals, and writs are routed directly to SCLSC under Central rules regardless of state.';
  } else if (matter.id === 'high_court') {
    targetTier = 'state';
    primaryAuthority = stateProfile.hclscLabel;
    routingRationale =
      'High Court matters are handled by the High Court Legal Services Committee (HCLSC) attached to your state High Court or bench.';
  } else if (matter.id === 'pre_litigation') {
    targetTier = 'taluk';
    primaryAuthority = stateProfile.tlscLabel;
    routingRationale =
      'Pre-litigation advice, mediation, and Lok Adalat referrals typically begin at the TLSC / Front Office or legal aid clinic, escalating to DLSA if needed.';
  } else if (matter.id === 'custody_prison') {
    targetTier = 'district';
    primaryAuthority = `${stateProfile.dlsaPattern} / Prison Legal Aid Clinic (or LADCS if operational)`;
    routingRationale =
      'Custody and undertrial representation is urgent and routed via the Prison Legal Aid Clinic, DLSA Secretary, or Legal Aid Defense Counsel System (LADCS).';
  } else if (matter.id === 'criminal_ladcs') {
    targetTier = 'district';
    primaryAuthority = `${stateProfile.dlsaPattern} (check LADCS availability)`;
    routingRationale =
      'Criminal defense, FIR, remand, and bail matters go through the DLSA; ask whether LADCS operates in your district.';
  } else {
    targetTier = 'district';
    primaryAuthority = stateProfile.dlsaPattern;
    routingRationale =
      'Civil, property, maintenance, and family court cases are normally handled by the DLSA covering the district court.';
  }

  const linkedSources = stateProfile.sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((s) => ({ ...s, evaluation: evaluateSourceStatus(s) }));

  const hasFreshnessWarning = linkedSources.some((s) => s.evaluation.status !== 'verified');
  const incomeWarning = rule.incomeCeilingApplies
    ? 'Exact Section 12(h) income ceilings vary by State/UT notification and Supreme Court rules. Do not assume eligibility until confirmed on the official portal or Front Office.'
    : null;

  return {
    stateProfile,
    matter,
    rule,
    targetTier,
    primaryAuthority,
    secondaryAuthority: targetTier === 'national' ? 'NALSA (policy & LSAMS)' : stateProfile.slsaName,
    routingRationale,
    incomeWarning,
    hasFreshnessWarning,
    coverageNote: stateProfile.coverageNote,
    linkedSources,
    urgentCustodyAlert: matter.id === 'custody_prison' || rule.id === 'sec_12_g_custody',
    sensitiveSafetyAlert: rule.id === 'sec_12_b_trafficking_begar',
  };
}

/**
 * Filters the official DLSA/SLSA/TLSC directory by search text, state, tier,
 * and freshness state.
 */
export function filterAuthorityDirectory({
  query = '',
  stateId = 'all',
  tier = 'all',
  freshness = 'all',
  sources = OFFICIAL_SOURCES,
} = {}) {
  const q = query.trim().toLowerCase();
  return AUTHORITY_DIRECTORY.map((entry) => {
    const source = getSourceById(entry.sourceId, sources);
    const evaluation = evaluateSourceStatus(source);
    return { ...entry, source, evaluation };
  }).filter((entry) => {
    if (stateId !== 'all' && entry.stateId !== stateId && entry.stateId !== 'all') return false;
    if (tier !== 'all' && entry.tier !== tier) return false;
    if (freshness !== 'all' && entry.evaluation.status !== freshness) return false;
    if (q) {
      const hay = [
        entry.name,
        entry.jurisdiction,
        entry.districtCoverage,
        entry.contactNote,
        ...(entry.services || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Generates a tailored document checklist for the selected eligibility rule
 * and matter type, each linked to an official source with freshness metadata.
 */
export function buildDocumentChecklist({ eligibilityRuleId = 'sec_12_c_woman_child', matterType = 'civil_family' } = {}) {
  const isIncomeRule = eligibilityRuleId === 'sec_12_h_income' || eligibilityRuleId === 'unsure_screening';
  const isNonIncomeCategory = !isIncomeRule;

  return DOCUMENT_CHECKLIST.filter((doc) => {
    const matterOk = doc.matterTypes.includes('all') || doc.matterTypes.includes(matterType);
    if (!matterOk) return false;
    if (doc.requiredFor === 'all') return true;
    if (doc.requiredFor === 'sec_12_h_income') return isIncomeRule;
    if (doc.requiredFor === 'non_income_category') return isNonIncomeCategory;
    return true;
  }).map((doc) => {
    const source = getSourceById(doc.sourceId);
    return {
      ...doc,
      source,
      evaluation: evaluateSourceStatus(source),
    };
  });
}

/**
 * Enriches fee and deadline rules with live freshness status and official source.
 */
export function getFeeAndDeadlineDetails() {
  return FEE_AND_DEADLINE_RULES.map((item) => {
    const source = getSourceById(item.sourceId);
    return {
      ...item,
      source,
      evaluation: evaluateSourceStatus(source),
    };
  });
}

/**
 * Builds a validated, redacted local progress note (zero server transmission).
 */
export function createLocalProgressNote(rawInput) {
  const cleanedInput = stripUploadKeys(rawInput);
  const validation = validateProgressNoteInput(cleanedInput);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const combined = `${cleanedInput.label || ''}\n${cleanedInput.noteText || ''}`;
  const redactedFlags = detectSensitiveData(combined);

  const stageObj = PROGRESS_STAGES.find((s) => s.id === cleanedInput.stageId) || PROGRESS_STAGES[0];

  return {
    ok: true,
    note: {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: redactLegalAidNote(cleanedInput.label, { max: 80, multiline: false }),
      stageId: stageObj.id,
      noteText: redactLegalAidNote(cleanedInput.noteText, { max: 600, multiline: true }),
      nextFollowUpDate: (cleanedInput.nextFollowUpDate || '').trim(),
      createdAt: GUIDE_META.referenceDate,
      redactedFlags,
    },
  };
}

/**
 * Summarizes the admin source-maintenance audit dashboard.
 */
export function summarizeSourceAudit(sources = OFFICIAL_SOURCES, referenceDate = GUIDE_META.referenceDate) {
  const counts = { total: sources.length, verified: 0, outdated: 0, incomplete: 0, conflicting: 0, unavailable: 0 };
  const rows = sources.map((source) => {
    const evaluation = evaluateSourceStatus(source, { referenceDate });
    const schemaCheck = validateSourceRecord(source);
    counts[evaluation.status] = (counts[evaluation.status] || 0) + 1;
    return { source, evaluation, schemaCheck };
  });
  return { counts, rows };
}

/**
 * Validates and builds a local-only administrator source maintenance draft.
 * Never mutates the live catalog and never transmits data.
 */
export function buildAdminSourceDraft(rawInput) {
  const sanitized = sanitizeAdminDraft(stripUploadKeys(rawInput));
  const sensitiveFindings = detectSensitiveData(`${sanitized.title}\n${sanitized.authority}\n${sanitized.notes}`);
  const validation = validateSourceRecord(sanitized);

  if (!validation.valid) {
    return { ok: false, errors: validation.errors, sensitiveFindings };
  }

  const cleanUrl = sanitizeOfficialUrl(sanitized.sourceUrl);
  const record = {
    ...sanitized,
    sourceUrl: cleanUrl,
    statusNote: 'LOCAL_DRAFT_ONLY — Submit via pull request review to update src/features/legalAidDlsaNavigator/catalog.js',
  };

  return {
    ok: true,
    draft: record,
    evaluation: evaluateSourceStatus(record),
    sensitiveFindings,
    jsonPatch: JSON.stringify(record, null, 2),
  };
}

/**
 * Validates and builds a redacted, local, unsent citizen correction report draft.
 */
export function buildCorrectionReportDraft(rawInput) {
  const cleaned = stripUploadKeys(rawInput);
  const validation = validateCorrectionInput(cleaned);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const sensitiveFindings = detectSensitiveData(cleaned.summary || '');
  if (sensitiveFindings.length > 0) {
    return {
      ok: false,
      errors: [
        `Sensitive information detected (${sensitiveFindings.join(', ')}). Remove it before creating a draft. Your input was not echoed or saved.`,
      ],
    };
  }

  const draft = {
    issueNumber: GUIDE_META.issueNumber,
    reportType: cleaned.issueType,
    geography: redactLegalAidNote(cleaned.geography, { max: 100, multiline: false }),
    officialUrl: cleaned.officialUrl ? sanitizeOfficialUrl(cleaned.officialUrl) : '',
    summary: redactLegalAidNote(cleaned.summary, { max: 600, multiline: true }),
    createdAt: GUIDE_META.referenceDate,
    deliveryMode: 'LOCAL_UNSENT_DRAFT_ONLY',
  };

  return {
    ok: true,
    draft,
    json: JSON.stringify(draft, null, 2),
  };
}

/**
 * Exports local progress notes as redacted plain text or JSON.
 */
export function formatProgressExport(notes = [], format = 'txt') {
  const safeNotes = notes.map((n) => ({
    label: redactLegalAidNote(n.label, { max: 80, multiline: false }),
    stage: (PROGRESS_STAGES.find((s) => s.id === n.stageId) || PROGRESS_STAGES[0]).label,
    noteText: redactLegalAidNote(n.noteText, { max: 600, multiline: true }),
    nextFollowUpDate: n.nextFollowUpDate || 'none',
    createdAt: n.createdAt || GUIDE_META.referenceDate,
  }));

  if (format === 'json') {
    return JSON.stringify(
      {
        tool: GUIDE_META.title,
        disclaimer: 'Independent informational local export — NOT an official LSAMS record.',
        exportedAt: GUIDE_META.referenceDate,
        notes: safeNotes,
      },
      null,
      2
    );
  }

  if (safeNotes.length === 0) {
    return `${GUIDE_META.title}\nNo local progress notes recorded.\nDisclaimer: Not an official LSAMS status record.`;
  }

  return [
    GUIDE_META.title,
    'Disclaimer: Independent informational local export — NOT an official LSAMS status record.',
    '',
    ...safeNotes.map(
      (n, idx) =>
        `${idx + 1}. ${n.label} [${n.stage}]\n   Note: ${n.noteText}\n   Reminder: ${n.nextFollowUpDate} | Added: ${n.createdAt}`
    ),
  ].join('\n');
}
