/**
 * @file engine.js
 * @description Deterministic business logic for Issue #6952:
 * - Source freshness evaluation (verified, aging, stale, incomplete, conflicting, unavailable)
 * - Jurisdiction-aware authority & routing plan builder
 * - Source directory filtering
 * - Dynamic document preparation checklist selector
 * - Privacy-safe register entry creation, update, summary, and overdue checks
 * - Redacted source correction report draft builder (never transmitted)
 * - Offline JSON, CSV (CWE-1236 neutralized), and plain-text exports
 */

import {
  AGING_AFTER_DAYS,
  CATALOG_RULE_VERSION,
  DEFAULT_REFERENCE_DATE,
  GOVERNANCE_TIER_LABELS,
  ISSUE_NUMBER,
  RECORD_PROVENANCE_TYPES,
  STALE_AFTER_DAYS,
  isIsoDate,
} from './schema.js';
import {
  DOCUMENT_CHECKLIST,
  FINDING_CATEGORIES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  SCHEME_DOMAINS,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizePlainLine,
  scanSensitiveText,
  validateMaskedFindingRef,
} from './privacy.js';

function parseUtcDay(isoDate) {
  if (!isIsoDate(isoDate)) return null;
  const ms = Date.parse(`${isoDate.trim()}T00:00:00Z`);
  return Number.isNaN(ms) ? null : ms;
}

export function diffDaysUtc(fromIso, toIso) {
  const fromMs = parseUtcDay(fromIso);
  const toMs = parseUtcDay(toIso);
  if (fromMs === null || toMs === null) return null;
  return Math.floor((toMs - fromMs) / 86_400_000);
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays: null,
      needsCaution: true,
      summary: 'Source record is missing metadata.',
    };
  }

  if (source.declaredStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: diffDaysUtc(source.lastVerifiedDate, referenceDate),
      needsCaution: true,
      summary: 'Portal or register feed is currently unavailable or intermittent. Use the offline office fallback.',
    };
  }

  if (source.declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting',
      ageDays: diffDaysUtc(source.lastVerifiedDate, referenceDate),
      needsCaution: true,
      summary: 'Conflicting records reported across official portals or registers. Cross-check signed minutes.',
    };
  }

  if (source.declaredStatus === 'incomplete' || !source.lastVerifiedDate || !isIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays: null,
      needsCaution: true,
      summary: 'Last-verified date or official circular metadata is incomplete pending review.',
    };
  }

  const ageDays = diffDaysUtc(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays: null,
      needsCaution: true,
      summary: 'Verification date could not be evaluated against the reference date.',
    };
  }

  if (source.declaredStatus === 'stale' || ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      label: `Stale (>${STALE_AFTER_DAYS} days)`,
      ageDays,
      needsCaution: true,
      summary: `Last verified ${ageDays} days ago. Rules, URLs, or ATR timelines may have changed.`,
    };
  }

  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      label: `Aging (${ageDays}d ago)`,
      ageDays,
      needsCaution: true,
      summary: `Last verified ${ageDays} days ago. Double-check the issuing authority before relying on it.`,
    };
  }

  return {
    status: 'verified',
    label: 'Verified',
    ageDays,
    needsCaution: false,
    summary: `Verified ${ageDays} day(s) ago against official domain metadata.`,
  };
}

export function buildRoutingPlan({
  stateCode = 'TN',
  localBodyType = 'gram_panchayat',
  schemeId = 'mgnrega_works',
  categoryId = 'quality_or_incomplete_work',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state = STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[0];
  const scheme = SCHEME_DOMAINS.find((s) => s.id === schemeId) || SCHEME_DOMAINS[0];
  const category =
    FINDING_CATEGORIES.find((c) => c.id === categoryId) || FINDING_CATEGORIES[0];

  const primaryTier =
    localBodyType === 'municipal_corporation' || localBodyType === 'municipality_town'
      ? scheme.id === 'urban_municipal_works'
        ? 'local_body'
        : 'district'
      : scheme.defaultTier;

  const primaryAuthority =
    localBodyType === 'municipal_corporation' || localBodyType === 'municipality_town'
      ? `Municipal Commissioner / Ward Committee (${state.name})`
      : localBodyType === 'block_panchayat'
        ? `Block / Mandal Programme Officer (${state.name})`
        : `Gram Panchayat Secretary & Gram Sabha (${state.name})`;

  const sourceIdSet = new Set([
    ...state.sourceIds,
    ...scheme.sourceIds,
    'src-pgportal',
    'src-rtionline',
  ]);

  const matchedSources = OFFICIAL_SOURCES.filter((src) => sourceIdSet.has(src.id)).map(
    (source) => ({
      ...source,
      safeUrl: safeHttpsUrl(source.sourceUrl),
      freshness: evaluateSourceFreshness(source, referenceDate),
    }),
  );

  const cautionSources = matchedSources.filter((src) => src.freshness.needsCaution);

  const checklist = getDocumentChecklistForSelection({ schemeId, categoryId });

  return {
    state,
    scheme,
    category,
    localBodyType,
    primaryTier,
    primaryTierLabel: GOVERNANCE_TIER_LABELS[primaryTier] || primaryTier,
    primaryAuthority,
    sauAuthority: state.sauName,
    districtAuthority: state.districtAuthority,
    atrWindowHint:
      scheme.typicalAtrWindowDays <= 15
        ? `Typical scheme target: ~${scheme.typicalAtrWindowDays} days after hearing (confirm active state order).`
        : `Typical scheme target: ~${scheme.typicalAtrWindowDays} days (confirm active state circular).`,
    matchedSources,
    cautionSources,
    checklist,
    ruleVersion: `${state.ruleVersion} / ${CATALOG_RULE_VERSION}`,
  };
}

export function getDocumentChecklistForSelection({
  categoryId = 'quality_or_incomplete_work',
  schemeId = 'mgnrega_works',
} = {}) {
  const category =
    FINDING_CATEGORIES.find((c) => c.id === categoryId) || FINDING_CATEGORIES[0];
  const requiredSet = new Set(category.requiredDocs || []);
  return DOCUMENT_CHECKLIST.map((doc) => ({
    ...doc,
    recommended:
      doc.requiredFor.includes('all') ||
      requiredSet.has(doc.id) ||
      (schemeId === 'pri_finance_15fc' && doc.id === 'doc-work-order-mb'),
  }));
}

export function filterOfficialSources({
  tier = 'all',
  quality = 'all',
  schemeId = 'all',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const normalizedQuery = sanitizePlainLine(query, 100).toLowerCase();

  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    safeUrl: safeHttpsUrl(source.sourceUrl),
    freshness: evaluateSourceFreshness(source, referenceDate),
  })).filter((item) => {
    if (tier !== 'all' && item.tier !== tier) return false;
    if (quality !== 'all' && item.freshness.status !== quality) return false;
    if (schemeId !== 'all' && !(item.schemeIds || []).includes(schemeId)) return false;
    if (normalizedQuery) {
      const haystack = [
        item.title,
        item.authority,
        item.geography,
        item.ruleVersion,
        item.caveat,
        item.fallbackChannel,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

export function createSanitizedRegisterEntry(formInput, idSuffix = Date.now()) {
  const errors = [];
  const refCheck = validateMaskedFindingRef(formInput?.maskedFindingRef || '');
  if (!refCheck.valid) {
    errors.push(refCheck.error);
  }

  const state = STATE_PROFILES.find((s) => s.code === formInput?.stateCode);
  if (!state) {
    errors.push('Select a valid state or union territory profile.');
  }

  const scheme = SCHEME_DOMAINS.find((s) => s.id === formInput?.schemeId);
  if (!scheme) {
    errors.push('Select a valid scheme or audit domain.');
  }

  const category = FINDING_CATEGORIES.find((c) => c.id === formInput?.categoryId);
  if (!category) {
    errors.push('Select a valid finding category.');
  }

  const stage = PROCESS_STAGES.find((s) => s.id === formInput?.stageId) || PROCESS_STAGES[0];
  const status = STATUS_EXPLANATIONS[formInput?.statusId]
    ? formInput.statusId
    : 'open_draft';

  const observedDate = sanitizePlainLine(formInput?.observedDate || '', 10);
  if (!isIsoDate(observedDate)) {
    errors.push('Observed date must be in YYYY-MM-DD format.');
  }

  const targetDueDate = sanitizePlainLine(formInput?.targetDueDate || '', 10);
  if (targetDueDate && !isIsoDate(targetDueDate)) {
    errors.push('Target ATR due date must be in YYYY-MM-DD format.');
  } else if (targetDueDate && isIsoDate(observedDate) && targetDueDate < observedDate) {
    errors.push('Target ATR due date cannot be earlier than the observed date.');
  }

  const rawTitle = sanitizePlainLine(formInput?.shortTitle || '', 140);
  if (rawTitle.length < 5) {
    errors.push('Enter a short factual title (at least 5 characters, without private names).');
  }

  if (errors.length > 0) {
    return { ok: false, errors, entry: null, redactions: [] };
  }

  const rawDistrict = sanitizePlainLine(formInput?.districtLabel || '', 80);
  const rawNotes = sanitizePlainLine(formInput?.correctiveActionNotes || '', 600);

  const titleClean = redactSensitiveText(rawTitle);
  const districtClean = redactSensitiveText(rawDistrict);
  const notesClean = redactSensitiveText(rawNotes);

  const combinedFindings = [
    ...titleClean.findings,
    ...districtClean.findings,
    ...notesClean.findings,
  ];
  const uniqueFindings = Array.from(
    new Map(combinedFindings.map((item) => [item.key, item])).values(),
  );

  const entry = {
    id: `entry-${String(idSuffix)}`,
    maskedFindingRef: refCheck.value,
    stateCode: state.code,
    localBodyType: sanitizePlainLine(formInput?.localBodyType || 'gram_panchayat', 40),
    districtLabel: districtClean.sanitized || `${state.name} (local office)`,
    schemeId: scheme.id,
    categoryId: category.id,
    severity: ['high', 'medium', 'low'].includes(formInput?.severity)
      ? formInput.severity
      : category.defaultSeverity,
    statusId: status,
    stageId: stage.id,
    responsibleTier: ['central', 'state', 'district', 'local_body'].includes(
      formInput?.responsibleTier,
    )
      ? formInput.responsibleTier
      : scheme.defaultTier,
    observedDate,
    targetDueDate,
    shortTitle: titleClean.sanitized,
    correctiveActionNotes: notesClean.sanitized,
    provenance: RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: false,
    officiallyConfirmed: false,
  };

  return {
    ok: true,
    errors: [],
    entry,
    redactions: uniqueFindings,
  };
}

export function isEntryOverdue(entry, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!entry || !entry.targetDueDate || !isIsoDate(entry.targetDueDate)) {
    return false;
  }
  if (entry.statusId === 'closed_with_proof') {
    return false;
  }
  const daysPast = diffDaysUtc(entry.targetDueDate, referenceDate);
  return daysPast !== null && daysPast > 0;
}

export function summarizeRegister(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const summary = {
    total: entries.length,
    userEntered: 0,
    illustrativeSamples: 0,
    open: 0,
    overdue: 0,
    escalated: 0,
    disputedOrUnavailable: 0,
    closedWithProof: 0,
    highSeverityOpen: 0,
  };

  for (const entry of entries) {
    if (entry.isIllustrativeSample) summary.illustrativeSamples += 1;
    else summary.userEntered += 1;

    if (entry.statusId === 'closed_with_proof') {
      summary.closedWithProof += 1;
      continue;
    }

    summary.open += 1;
    if (entry.severity === 'high') summary.highSeverityOpen += 1;
    if (entry.statusId === 'atr_overdue' || isEntryOverdue(entry, referenceDate)) {
      summary.overdue += 1;
    }
    if (entry.statusId === 'under_appeal_ombudsperson') {
      summary.escalated += 1;
    }
    if (
      entry.statusId === 'disputed_reopened' ||
      entry.statusId === 'data_unavailable'
    ) {
      summary.disputedOrUnavailable += 1;
    }
  }

  return summary;
}

export function filterRegisterEntries(
  entries = [],
  { statusFilter = 'all', severityFilter = 'all', provenanceFilter = 'all', query = '' } = {},
) {
  const q = sanitizePlainLine(query, 100).toLowerCase();
  return entries.filter((entry) => {
    if (statusFilter !== 'all' && entry.statusId !== statusFilter) return false;
    if (severityFilter !== 'all' && entry.severity !== severityFilter) return false;
    if (provenanceFilter === 'user_only' && entry.isIllustrativeSample) return false;
    if (provenanceFilter === 'sample_only' && !entry.isIllustrativeSample) return false;
    if (q) {
      const hay = [
        entry.maskedFindingRef,
        entry.stateCode,
        entry.districtLabel,
        entry.shortTitle,
        entry.correctiveActionNotes,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function buildCorrectionReportDraft({
  sourceId,
  issueType = 'outdated_url',
  suggestedUrl = '',
  description = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const source = OFFICIAL_SOURCES.find((s) => s.id === sourceId);
  const errors = [];

  if (!source) {
    errors.push('Select the official source entry you want to report.');
  }

  const cleanDesc = sanitizePlainLine(description, 700);
  if (cleanDesc.length < 10) {
    errors.push('Provide at least 10 characters explaining what changed or conflicts.');
  }

  let validatedSuggestedUrl = null;
  if (suggestedUrl && sanitizePlainLine(suggestedUrl, 300)) {
    validatedSuggestedUrl = safeHttpsUrl(suggestedUrl, { allowAnyOfficialGov: true });
    if (!validatedSuggestedUrl) {
      errors.push('Suggested URL must be an official HTTPS .gov.in or .nic.in link (no credentials, IPs, or shorteners).');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, draft: null };
  }

  const scanFindings = scanSensitiveText(cleanDesc);
  const redacted = redactSensitiveText(cleanDesc);

  return {
    ok: true,
    errors: [],
    draft: {
      issueNumber: ISSUE_NUMBER,
      reportType: 'source_correction_draft',
      transmitted: false,
      preparedOn: referenceDate,
      catalogRuleVersion: CATALOG_RULE_VERSION,
      sourceId: source.id,
      sourceTitle: source.title,
      currentUrl: source.sourceUrl,
      issueType,
      suggestedOfficialUrl: validatedSuggestedUrl,
      redactedDescription: redacted.sanitized,
      piiPatternsRedacted: scanFindings.map((f) => f.label),
      note: 'Review before pasting manually into a GitHub issue. Civic Help Setu never sends this draft automatically.',
    },
  };
}

export function exportRegisterAsJson(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      disclaimer:
        'NOT AN OFFICIAL GOVERNMENT RECORD. Personal local browser copy prepared with Civic Help Setu (#6952).',
      exportedOn: referenceDate,
      catalogRuleVersion: CATALOG_RULE_VERSION,
      officiallyConfirmed: false,
      entries: entries.map((e) => ({
        maskedFindingRef: e.maskedFindingRef,
        stateCode: e.stateCode,
        localBodyType: e.localBodyType,
        districtLabel: e.districtLabel,
        schemeId: e.schemeId,
        categoryId: e.categoryId,
        severity: e.severity,
        statusId: e.statusId,
        stageId: e.stageId,
        responsibleTier: e.responsibleTier,
        observedDate: e.observedDate,
        targetDueDate: e.targetDueDate,
        shortTitle: redactSensitiveText(e.shortTitle).sanitized,
        correctiveActionNotes: redactSensitiveText(e.correctiveActionNotes).sanitized,
        provenance: e.provenance,
        isIllustrativeSample: Boolean(e.isIllustrativeSample),
        officiallyConfirmed: false,
      })),
    },
    null,
    2,
  );
}

export function exportRegisterAsCsv(entries = []) {
  const header = [
    'maskedFindingRef',
    'stateCode',
    'localBodyType',
    'districtLabel',
    'schemeId',
    'categoryId',
    'severity',
    'statusId',
    'stageId',
    'responsibleTier',
    'observedDate',
    'targetDueDate',
    'shortTitle',
    'correctiveActionNotes',
    'provenance',
    'officiallyConfirmed',
  ];

  const rows = entries.map((e) =>
    [
      e.maskedFindingRef,
      e.stateCode,
      e.localBodyType,
      e.districtLabel,
      e.schemeId,
      e.categoryId,
      e.severity,
      e.statusId,
      e.stageId,
      e.responsibleTier,
      e.observedDate,
      e.targetDueDate,
      redactSensitiveText(e.shortTitle).sanitized,
      redactSensitiveText(e.correctiveActionNotes).sanitized,
      e.provenance,
      'false',
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );

  return [header.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

export function exportRegisterAsText(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const lines = [
    'SOCIAL AUDIT FINDING FOLLOW-UP & CORRECTIVE ACTION REGISTER',
    'Civic Help Setu (#6952) — Information & navigation aid ONLY',
    'NOT AN OFFICIAL GOVERNMENT RECORD / NO OUTCOME GUARANTEE',
    `Exported on: ${referenceDate} | Rule version: ${CATALOG_RULE_VERSION}`,
    '------------------------------------------------------------',
  ];

  if (entries.length === 0) {
    lines.push('No local register entries recorded yet.');
    return lines.join('\n');
  }

  for (const e of entries) {
    const statusLabel = STATUS_EXPLANATIONS[e.statusId]?.label || e.statusId;
    const tag = e.isIllustrativeSample ? '[ILLUSTRATIVE SAMPLE]' : '[USER ENTERED - UNCONFIRMED]';
    lines.push(`${e.maskedFindingRef} ${tag}`);
    lines.push(`  Title: ${redactSensitiveText(e.shortTitle).sanitized}`);
    lines.push(`  State/Office: ${e.stateCode} / ${e.districtLabel} (${e.localBodyType})`);
    lines.push(`  Scheme/Category: ${e.schemeId} | ${e.categoryId} | Severity: ${e.severity}`);
    lines.push(`  Stage/Status: ${e.stageId} | ${statusLabel} | Responsible: ${e.responsibleTier}`);
    lines.push(
      `  Observed: ${e.observedDate} | Target ATR Due: ${e.targetDueDate || 'Not specified'}`,
    );
    if (e.correctiveActionNotes) {
      lines.push(`  Notes: ${redactSensitiveText(e.correctiveActionNotes).sanitized}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
