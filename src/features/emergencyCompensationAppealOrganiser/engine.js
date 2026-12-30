/**
 * @file engine.js
 * @description Pure domain logic for the Emergency Compensation Appeal and
 * Delayed Relief Grievance Organiser (#8060).
 *
 * Non-adjudication invariants:
 * - ALLOW_LEGAL_DETERMINATION = false
 * - ALLOW_ELIGIBILITY_DECISION = false
 * - ALLOW_PAYOUT_PROMISE = false
 * Every returned assessment, deadline note, and export enforces these flags.
 */

import {
  CATALOG_SCHEMA_VERSION,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_ITEMS,
  ISSUE_TYPES,
  OFFICIAL_SOURCES,
  SCHEMES,
  STALE_AFTER_DAYS,
  STATE_PROFILES,
} from './catalog.js';
import {
  isValidOfficialUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  validateMaskedReferenceHint,
} from './privacy.js';

export const ALLOW_LEGAL_DETERMINATION = false;
export const ALLOW_ELIGIBILITY_DECISION = false;
export const ALLOW_PAYOUT_PROMISE = false;

export const DISCLAIMER_LINE =
  'Independent case-preparation summary — NOT a legal determination, eligibility ruling, official filing, or promise of payment. Verify active orders and deadlines on the cited official portals.';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Parses a strict ISO YYYY-MM-DD calendar date into UTC midnight ms.
 * Rejects impossible dates like 2026-02-30 or non-leap 2025-02-29.
 */
export function parseStrictIsoDate(value = '') {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

export function formatUtcIsoDate(ms) {
  const date = new Date(ms);
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetweenIso(fromIso, toIso) {
  const start = parseStrictIsoDate(fromIso);
  const end = parseStrictIsoDate(toIso);
  if (start === null || end === null) return null;
  return Math.round((end - start) / MS_PER_DAY);
}

/**
 * Computes effective health status for a source record.
 * Priority: unavailable -> conflicting -> incomplete -> stale (>180 days) -> verified.
 */
export function computeEffectiveSourceStatus(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  if (!source || !isValidOfficialUrl(source.url)) return 'unavailable';
  if (source.status === 'unavailable') return 'unavailable';
  if (source.status === 'conflicting') return 'conflicting';
  if (source.status === 'incomplete') return 'incomplete';

  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  if (ageDays === null) return 'incomplete';
  if (ageDays > STALE_AFTER_DAYS) return 'stale';
  if (ageDays < 0) return 'stale';
  return 'verified';
}

export function enrichSource(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) return null;
  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  return {
    ...source,
    ageDays,
    effectiveStatus: computeEffectiveSourceStatus(source, referenceDate),
    urlValid: isValidOfficialUrl(source.url),
  };
}

export function getAllEnrichedSources(referenceDate = DEFAULT_REFERENCE_DATE) {
  return OFFICIAL_SOURCES.map((src) => enrichSource(src, referenceDate));
}

export function getSourceById(id, referenceDate = DEFAULT_REFERENCE_DATE) {
  const found = OFFICIAL_SOURCES.find((src) => src.id === id);
  return found ? enrichSource(found, referenceDate) : null;
}

export function computeSourceHealth(referenceDate = DEFAULT_REFERENCE_DATE) {
  const sources = getAllEnrichedSources(referenceDate);
  const counts = {
    total: sources.length,
    verified: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
  };
  for (const src of sources) {
    if (counts[src.effectiveStatus] !== undefined) {
      counts[src.effectiveStatus] += 1;
    }
  }
  return counts;
}

export function filterSources(
  { status = 'all', jurisdiction = 'all', query = '' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const normalizedQuery = String(query ?? '').trim().toLowerCase();
  return getAllEnrichedSources(referenceDate).filter((src) => {
    if (status !== 'all' && src.effectiveStatus !== status) return false;
    if (jurisdiction !== 'all' && !src.jurisdiction.toLowerCase().includes(jurisdiction.toLowerCase())) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${src.title} ${src.authority} ${src.jurisdiction} ${src.coverageNote} ${src.url}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Resolves the relevant authority, published appeal ladder, source warnings,
 * All-India fallback status, and deadline profile for a selected combination.
 */
export function resolveAppealPathway({
  schemeId = 'sdrf_ndrf_ex_gratia',
  stateId = 'all_india',
  issueId = 'delayed',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const scheme = SCHEMES.find((s) => s.id === schemeId) || SCHEMES[0];
  const state = STATE_PROFILES.find((st) => st.id === stateId) || STATE_PROFILES[0];
  const issue = ISSUE_TYPES.find((it) => it.id === issueId) || ISSUE_TYPES[0];

  const sourceIdSet = new Set([...scheme.sourceIds, ...state.sourceIds]);
  const sources = Array.from(sourceIdSet)
    .map((id) => getSourceById(id, referenceDate))
    .filter(Boolean);

  const staleSources = sources.filter((s) => s.effectiveStatus === 'stale');
  const unavailableSources = sources.filter((s) => s.effectiveStatus === 'unavailable');
  const conflictingSources = sources.filter((s) => s.effectiveStatus === 'conflicting');
  const incompleteSources = sources.filter((s) => s.effectiveStatus === 'incomplete');

  const deadlineProfile = state.deadlineOverride || scheme.deadlineProfile;
  const deadlineSource = getSourceById(deadlineProfile.sourceId, referenceDate);

  const appealSteps = scheme.appealLadderBaseline.map((step) => ({
    ...step,
    source: getSourceById(step.sourceId, referenceDate),
    highlightedForIssue:
      (issue.id === 'delayed' && (step.tier === 1 || step.tier === 3)) ||
      (issue.id === 'rejected' && (step.tier === 2 || step.tier === 3 || step.tier === 4)) ||
      (issue.id === 'recorded_incorrectly' && (step.tier === 1 || step.tier === 2)),
  }));

  const warnings = [];
  if (state.isFallback) {
    warnings.push({
      kind: 'fallback',
      title: 'All-India baseline fallback',
      message:
        'Specific State/UT rules are not bundled for this selection. Confirm active orders and offices via the India.gov.in State/UT portal directory.',
    });
  }
  if (conflictingSources.length > 0 || deadlineProfile.kind === 'conflicting') {
    warnings.push({
      kind: 'conflicting',
      title: 'Conflicting official guidance flagged',
      message:
        state.conflictNote ||
        'Multiple official references or circulars may state different rules or windows. Both are shown side-by-side without choosing a winner.',
    });
  }
  if (staleSources.length > 0) {
    warnings.push({
      kind: 'stale',
      title: 'Stale source metadata (>180 days)',
      message: `${staleSources.map((s) => s.title).join('; ')} has not been re-verified within ${STALE_AFTER_DAYS} days. Confirm live orders on the official portal.`,
    });
  }
  if (unavailableSources.length > 0) {
    warnings.push({
      kind: 'unavailable',
      title: 'Unavailable official source reference',
      message: `${unavailableSources.map((s) => s.title).join('; ')} is unavailable or unconfirmed. Do not rely on cached copies from that link.`,
    });
  }
  if (incompleteSources.length > 0) {
    warnings.push({
      kind: 'incomplete',
      title: 'Incomplete local schedule',
      message: `${incompleteSources.map((s) => s.title).join('; ')} lacks consolidated local deadline schedules here. Verify your active district circular.`,
    });
  }

  return {
    scheme,
    state,
    issue,
    channelType: scheme.channelType,
    isInsuranceChannel: scheme.channelType === 'insurance',
    isFallback: state.isFallback,
    competentAuthority: `${scheme.competentAuthorityBaseline} (State/UT desk: ${state.department})`,
    appealSteps,
    deadlineProfile: {
      ...deadlineProfile,
      source: deadlineSource,
      conflictingOptions: (deadlineProfile.conflictingOptions || []).map((opt) => ({
        ...opt,
        source: getSourceById(opt.sourceId, referenceDate),
      })),
    },
    sources,
    staleSources,
    unavailableSources,
    conflictingSources,
    incompleteSources,
    warnings,
    flags: {
      isLegalDetermination: ALLOW_LEGAL_DETERMINATION,
      isEligibilityDecision: ALLOW_ELIGIBILITY_DECISION,
      guaranteesOutcome: ALLOW_PAYOUT_PROMISE,
    },
  };
}

/**
 * Evaluates deadline variations and timeline chronology without inventing
 * uniform statutory day counts or making legal determinations.
 */
export function evaluateDeadlineVariation({
  schemeId = 'sdrf_ndrf_ex_gratia',
  stateId = 'all_india',
  issueId = 'delayed',
  eventDate = '',
  applicationDate = '',
  decisionDate = '',
  appealFiledDate = '',
  statedWindowDays = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const pathway = resolveAppealPathway({ schemeId, stateId, issueId, referenceDate });
  const errors = [];
  const notices = [];

  const dateFields = [
    { key: 'eventDate', label: 'Disaster event date', value: eventDate },
    { key: 'applicationDate', label: 'Application date', value: applicationDate },
    { key: 'decisionDate', label: 'Notice / rejection date', value: decisionDate },
    { key: 'appealFiledDate', label: 'Appeal / grievance date', value: appealFiledDate },
  ];

  const parsed = {};
  for (const field of dateFields) {
    const trimmed = String(field.value ?? '').trim();
    if (!trimmed) {
      parsed[field.key] = null;
      continue;
    }
    const ms = parseStrictIsoDate(trimmed);
    if (ms === null) {
      errors.push(`${field.label} "${trimmed}" is not a valid calendar date (use YYYY-MM-DD).`);
      parsed[field.key] = null;
    } else {
      parsed[field.key] = ms;
    }
  }

  // Chronology checks
  if (parsed.eventDate !== null && parsed.applicationDate !== null && parsed.applicationDate < parsed.eventDate) {
    errors.push('Application date is earlier than the disaster event date.');
  }
  if (parsed.applicationDate !== null && parsed.decisionDate !== null && parsed.decisionDate < parsed.applicationDate) {
    errors.push('Notice / rejection date is earlier than the application date.');
  }
  if (parsed.decisionDate !== null && parsed.appealFiledDate !== null && parsed.appealFiledDate < parsed.decisionDate) {
    errors.push('Appeal / grievance date is earlier than the notice / rejection date.');
  }
  if (parsed.applicationDate !== null && parsed.appealFiledDate !== null && parsed.appealFiledDate < parsed.applicationDate) {
    errors.push('Appeal / grievance date is earlier than the application date.');
  }

  const refMs = parseStrictIsoDate(referenceDate);
  const daysSinceApplication =
    parsed.applicationDate !== null && refMs !== null
      ? Math.round((refMs - parsed.applicationDate) / MS_PER_DAY)
      : null;

  if (daysSinceApplication !== null && daysSinceApplication < 0) {
    notices.push('Application date is in the future relative to the reference date — check the year/month.');
  }

  // Optional user-supplied window days from an official order the user actually read
  let indicativeUserWindowDate = null;
  let remainingDaysFromUserWindow = null;
  let userWindowStatus = 'not_supplied';
  const rawDays = String(statedWindowDays ?? '').trim();

  if (rawDays !== '') {
    if (!/^\d+$/.test(rawDays)) {
      errors.push('Window days quoted from your official notice must be a positive whole number.');
    } else {
      const numericDays = Number(rawDays);
      if (numericDays < 1 || numericDays > 3650) {
        errors.push('Window days quoted from your official notice must be between 1 and 3650.');
      } else if (parsed.decisionDate === null) {
        userWindowStatus = 'missing_anchor_date';
        notices.push(
          'Enter the official notice / rejection date to calculate an indicative target date from the window quoted in your circular.',
        );
      } else {
        const targetMs = parsed.decisionDate + numericDays * MS_PER_DAY;
        indicativeUserWindowDate = formatUtcIsoDate(targetMs);
        if (refMs !== null) {
          remainingDaysFromUserWindow = Math.round((targetMs - refMs) / MS_PER_DAY);
          if (remainingDaysFromUserWindow < 0) {
            userWindowStatus = 'passed_indicative';
            notices.push(
              `The indicative date (${indicativeUserWindowDate}) based on the day count you entered has passed. Confirm with the competent authority or DLSA/NALSA whether late-filing review or fresh representation is permitted — this tool does not make a legal determination.`,
            );
          } else if (remainingDaysFromUserWindow <= 7) {
            userWindowStatus = 'due_soon_indicative';
            notices.push(
              `The indicative date (${indicativeUserWindowDate}) is within 7 days. Verify holiday rules, exact starting-day counting, and active orders directly with the official desk.`,
            );
          } else {
            userWindowStatus = 'within_indicative';
          }
        }
      }
    }
  }

  if (pathway.deadlineProfile.kind === 'conflicting') {
    notices.push(
      'Conflicting official deadline sources exist for this state/scheme. Verify both cited orders side-by-side before relying on a single day count.',
    );
  }
  if (pathway.deadlineProfile.kind === 'unavailable') {
    notices.push(
      'No verified statutory day count is bundled for this selection. Check the operative Government Order directly.',
    );
  }
  if (pathway.deadlineProfile.kind === 'order_dependent' && rawDays === '') {
    notices.push(
      'No uniform national deadline is assumed. If your official notice states a filing window in days, enter it to view an indicative non-legal target date.',
    );
  }

  return {
    referenceDate,
    deadlineKind: pathway.deadlineProfile.kind,
    deadlineSummary: pathway.deadlineProfile.summary,
    conflictingOptions: pathway.deadlineProfile.conflictingOptions,
    errors,
    notices,
    daysSinceApplication,
    indicativeUserWindowDate,
    remainingDaysFromUserWindow,
    userWindowStatus,
    origin: rawDays ? 'user_supplied_order_window' : 'official_guidance_non_numeric',
    isLegalDetermination: ALLOW_LEGAL_DETERMINATION,
    guaranteesOutcome: ALLOW_PAYOUT_PROMISE,
  };
}

/**
 * Builds an adaptive evidence checklist tailored to scheme, issue type, and
 * whether the resident currently holds a reference/acknowledgment number.
 */
export function buildEvidenceChecklist({
  schemeId = 'sdrf_ndrf_ex_gratia',
  issueId = 'delayed',
  hasReference = true,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  return EVIDENCE_ITEMS.filter((item) => {
    const schemeOk = item.schemes === 'all' || item.schemes.includes(schemeId);
    if (!schemeOk) return false;
    if (item.issues === 'missing_reference') {
      return !hasReference;
    }
    const issueOk = item.issues === 'all' || item.issues.includes(issueId);
    return issueOk;
  }).map((item) => ({
    ...item,
    source: getSourceById(item.sourceId, referenceDate),
  }));
}

/**
 * Validates and evaluates user-entered reference tracking records.
 * Handles missing references gracefully, detects duplicate masked hints,
 * checks chronology, and marks every entry `origin: 'user_entered'`.
 */
export function evaluateReferenceEntries(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const list = Array.isArray(entries) ? entries : [];
  const seenHints = new Map();
  const warnings = [];
  let missingReferenceCount = 0;
  let invalidDateCount = 0;
  let chronologyErrorCount = 0;
  let duplicateHintCount = 0;

  const evaluated = list.map((entry, index) => {
    const hintCheck = validateMaskedReferenceHint(entry?.maskedReference || '');
    const stage = redactSensitiveText(entry?.stageLabel || 'Unspecified stage', {
      max: 120,
      multiline: false,
    });
    const authorityOffice = redactSensitiveText(entry?.authorityOffice || 'Not specified', {
      max: 120,
      multiline: false,
    });
    const note = redactSensitiveText(entry?.note || '', { max: 400, multiline: true });
    const filedDate = String(entry?.filedDate || '').trim();
    const lastUpdateDate = String(entry?.lastUpdateDate || '').trim();
    const itemWarnings = [];

    if (!hintCheck.ok) {
      itemWarnings.push(hintCheck.reason);
    }

    const isMissingRef = hintCheck.isMissing;
    if (isMissingRef) {
      missingReferenceCount += 1;
      itemWarnings.push(
        'Missing reference number: keep a dated duplicate copy and ask the receiving office for an inward/diary number.',
      );
    } else if (hintCheck.ok) {
      const normalized = hintCheck.sanitized.toLowerCase();
      if (seenHints.has(normalized)) {
        duplicateHintCount += 1;
        itemWarnings.push(
          `Duplicate masked label matches Entry #${seenHints.get(normalized) + 1}. Clarify whether this is a separate appeal or duplicate filing.`,
        );
      } else {
        seenHints.set(normalized, index);
      }
    }

    const filedMs = filedDate ? parseStrictIsoDate(filedDate) : null;
    const updateMs = lastUpdateDate ? parseStrictIsoDate(lastUpdateDate) : null;

    if (filedDate && filedMs === null) {
      invalidDateCount += 1;
      itemWarnings.push(`Filed date "${filedDate}" is invalid (expected YYYY-MM-DD).`);
    }
    if (lastUpdateDate && updateMs === null) {
      invalidDateCount += 1;
      itemWarnings.push(`Last follow-up date "${lastUpdateDate}" is invalid (expected YYYY-MM-DD).`);
    }
    if (!filedDate) {
      itemWarnings.push('Filed date not recorded yet — add an approximate date from your receipt if available.');
    }
    if (filedMs !== null && updateMs !== null && updateMs < filedMs) {
      chronologyErrorCount += 1;
      itemWarnings.push('Last follow-up date is earlier than the filed date.');
    }

    const refMs = parseStrictIsoDate(referenceDate);
    if (filedMs !== null && refMs !== null && filedMs > refMs) {
      chronologyErrorCount += 1;
      itemWarnings.push('Filed date is in the future relative to the reference date.');
    }

    return {
      id: typeof entry?.id === 'string' ? entry.id : `ref-${index + 1}`,
      maskedReference: hintCheck.ok ? hintCheck.sanitized : hintCheck.sanitized,
      isMissingRef,
      sensitiveRejected: !hintCheck.ok,
      stageLabel: stage,
      authorityOffice,
      filedDate,
      lastUpdateDate,
      note,
      origin: 'user_entered',
      officiallyConfirmed: false,
      warnings: itemWarnings,
    };
  });

  if (missingReferenceCount > 0) {
    warnings.push(
      `${missingReferenceCount} entr${missingReferenceCount === 1 ? 'y is' : 'ies are'} missing a reference number. You can still prepare your case packet — request a written inward/diary number.`,
    );
  }
  if (duplicateHintCount > 0) {
    warnings.push(`${duplicateHintCount} possible duplicate reference label(s) detected.`);
  }
  if (chronologyErrorCount > 0 || invalidDateCount > 0) {
    warnings.push(
      'One or more entries have invalid or out-of-order dates. Check dates before downloading your summary.',
    );
  }

  return {
    entries: evaluated,
    summary: {
      total: evaluated.length,
      missingReferenceCount,
      invalidDateCount,
      chronologyErrorCount,
      duplicateHintCount,
    },
    warnings,
  };
}

/**
 * Builds the structured, PII-redacted JSON export payload.
 */
export function buildSummaryPayload({
  schemeId,
  stateId,
  issueId,
  hasReference,
  checkedIds = [],
  references = [],
  deadlineInputs = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const pathway = resolveAppealPathway({ schemeId, stateId, issueId, referenceDate });
  const deadline = evaluateDeadlineVariation({
    schemeId,
    stateId,
    issueId,
    ...deadlineInputs,
    referenceDate,
  });
  const checklist = buildEvidenceChecklist({ schemeId, issueId, hasReference, referenceDate });
  const checkedSet = new Set(checkedIds);
  const refEval = evaluateReferenceEntries(references, referenceDate);

  return {
    schemaVersion: CATALOG_SCHEMA_VERSION,
    generatedOn: referenceDate,
    disclaimer: DISCLAIMER_LINE,
    privacyNotice:
      'Redacted local export. Raw Aadhaar, PAN, bank account numbers, IFSC, UPI, phone, email, OTP, and full claim/policy numbers are stripped automatically.',
    nonAdjudicationFlags: {
      isLegalDetermination: ALLOW_LEGAL_DETERMINATION,
      isEligibilityDecision: ALLOW_ELIGIBILITY_DECISION,
      guaranteesOutcome: ALLOW_PAYOUT_PROMISE,
    },
    selection: {
      schemeId: pathway.scheme.id,
      schemeName: pathway.scheme.name,
      channelType: pathway.channelType,
      stateId: pathway.state.id,
      stateName: pathway.state.name,
      isAllIndiaFallback: pathway.isFallback,
      issueId: pathway.issue.id,
      issueLabel: pathway.issue.label,
      hasReference: Boolean(hasReference),
    },
    competentAuthority: pathway.competentAuthority,
    warnings: pathway.warnings,
    deadlineEvaluation: {
      kind: deadline.deadlineKind,
      summary: deadline.deadlineSummary,
      origin: deadline.origin,
      indicativeUserWindowDate: deadline.indicativeUserWindowDate,
      remainingDaysFromUserWindow: deadline.remainingDaysFromUserWindow,
      userWindowStatus: deadline.userWindowStatus,
      errors: deadline.errors,
      notices: deadline.notices,
      conflictingOptions: deadline.conflictingOptions.map((opt) => ({
        label: opt.label,
        windowNote: opt.windowNote,
        sourceUrl: opt.source?.url || '',
        lastVerifiedAt: opt.source?.lastVerifiedAt || '',
      })),
    },
    appealProcess: pathway.appealSteps.map((step) => ({
      tier: step.tier,
      title: step.title,
      action: step.action,
      escalationTrigger: step.escalationTrigger,
      sourceUrl: step.source?.url || '',
      sourceJurisdiction: step.source?.jurisdiction || '',
      lastVerifiedAt: step.source?.lastVerifiedAt || '',
      sourceStatus: step.source?.effectiveStatus || 'unavailable',
    })),
    evidenceChecklist: checklist.map((item) => ({
      id: item.id,
      requirement: item.requirement,
      label: item.label,
      checked: checkedSet.has(item.id),
      sourceUrl: item.source?.url || '',
      lastVerifiedAt: item.source?.lastVerifiedAt || '',
    })),
    referenceLog: {
      origin: 'user_entered',
      officiallyConfirmed: false,
      summary: refEval.summary,
      warnings: refEval.warnings,
      entries: refEval.entries.map((entry) => ({
        id: entry.id,
        maskedReference: entry.isMissingRef ? '[MISSING_REFERENCE]' : entry.maskedReference,
        stageLabel: entry.stageLabel,
        authorityOffice: entry.authorityOffice,
        filedDate: entry.filedDate,
        lastUpdateDate: entry.lastUpdateDate,
        note: entry.note,
        origin: 'user_entered',
        officiallyConfirmed: false,
        warnings: entry.warnings,
      })),
    },
    officialSources: pathway.sources.map((src) => ({
      id: src.id,
      title: src.title,
      authority: src.authority,
      jurisdiction: src.jurisdiction,
      url: src.url,
      lastVerifiedAt: src.lastVerifiedAt,
      status: src.effectiveStatus,
    })),
  };
}

/**
 * Formats a plain-text redacted summary suitable for printing or low-bandwidth sharing.
 */
export function buildSummaryText(params = {}) {
  const payload = buildSummaryPayload(params);
  const lines = [
    'EMERGENCY COMPENSATION APPEAL & DELAYED RELIEF GRIEVANCE SUMMARY',
    `Generated on: ${payload.generatedOn} (Schema v${payload.schemaVersion})`,
    '',
    `DISCLAIMER: ${payload.disclaimer}`,
    `PRIVACY: ${payload.privacyNotice}`,
    '',
    '1. CASE SELECTION (USER-ENTERED — NOT OFFICIALLY CONFIRMED)',
    `Scheme: ${payload.selection.schemeName} [Channel: ${payload.selection.channelType}]`,
    `State/UT: ${payload.selection.stateName}${payload.selection.isAllIndiaFallback ? ' (All-India fallback)' : ''}`,
    `Issue: ${payload.selection.issueLabel}`,
    `Reference available: ${payload.selection.hasReference ? 'Yes (masked only)' : 'No (missing reference recovery items included)'}`,
    `Competent Authority Baseline: ${payload.competentAuthority}`,
  ];

  if (payload.warnings.length > 0) {
    lines.push('', 'WARNINGS & UNCERTAINTIES');
    for (const w of payload.warnings) {
      lines.push(`- [${w.kind.toUpperCase()}] ${w.title}: ${w.message}`);
    }
  }

  lines.push(
    '',
    '2. DEADLINE VARIATION NOTE',
    `Kind: ${payload.deadlineEvaluation.kind}`,
    `Guidance: ${payload.deadlineEvaluation.summary}`,
  );
  if (payload.deadlineEvaluation.indicativeUserWindowDate) {
    lines.push(
      `Indicative target date (user-supplied order days — not legal advice): ${payload.deadlineEvaluation.indicativeUserWindowDate}`,
    );
  }
  for (const err of payload.deadlineEvaluation.errors) {
    lines.push(`- [DATE ERROR] ${err}`);
  }
  for (const note of payload.deadlineEvaluation.notices) {
    lines.push(`- [NOTE] ${note}`);
  }

  lines.push('', '3. PUBLISHED APPEAL PROCESS');
  for (const step of payload.appealProcess) {
    lines.push(
      `Tier ${step.tier}: ${step.title}`,
      `  Action: ${step.action}`,
      `  Source: ${step.sourceUrl} (${step.sourceJurisdiction}; verified ${step.lastVerifiedAt}; ${step.sourceStatus})`,
    );
  }

  lines.push('', '4. EVIDENCE CHECKLIST');
  for (const item of payload.evidenceChecklist) {
    lines.push(`${item.checked ? '[x]' : '[ ]'} (${item.requirement}) ${item.label}`);
  }

  lines.push('', '5. REFERENCE TRACKER LOG (origin: user_entered; officiallyConfirmed: false)');
  if (payload.referenceLog.entries.length === 0) {
    lines.push('- No reference log entries recorded.');
  } else {
    for (const entry of payload.referenceLog.entries) {
      lines.push(
        `- ${entry.maskedReference} | Stage: ${entry.stageLabel} | Office: ${entry.authorityOffice} | Filed: ${entry.filedDate || 'Not set'} | Last update: ${entry.lastUpdateDate || 'Not set'}`,
      );
      if (entry.note) lines.push(`  Note: ${entry.note}`);
      for (const w of entry.warnings) lines.push(`  Warning: ${w}`);
    }
  }

  lines.push('', '6. OFFICIAL SOURCES');
  for (const src of payload.officialSources) {
    lines.push(
      `- [${src.status.toUpperCase()}] ${src.title} | ${src.jurisdiction} | Verified: ${src.lastVerifiedAt} | ${src.url}`,
    );
  }

  return lines.join('\n');
}

/**
 * Formats a formula-safe CSV summary combining checklist, appeal steps, and reference rows.
 */
export function buildSummaryCsv(params = {}) {
  const payload = buildSummaryPayload(params);
  const headers = [
    'Section',
    'Label',
    'Status_Or_Stage',
    'Date_Or_Verified',
    'Origin',
    'Detail',
    'Source_URL',
  ];
  const rows = [headers.map(sanitizeCsvCell).join(',')];

  rows.push(
    [
      'Disclaimer',
      payload.selection.schemeName,
      payload.selection.stateName,
      payload.generatedOn,
      'system_notice',
      payload.disclaimer,
      '',
    ]
      .map(sanitizeCsvCell)
      .join(','),
  );

  for (const step of payload.appealProcess) {
    rows.push(
      [
        'Appeal_Step',
        `Tier ${step.tier}: ${step.title}`,
        step.sourceStatus,
        step.lastVerifiedAt,
        'official_reference',
        step.action,
        step.sourceUrl,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  for (const item of payload.evidenceChecklist) {
    rows.push(
      [
        'Evidence_Checklist',
        item.label,
        item.checked ? 'checked' : 'unchecked',
        item.lastVerifiedAt,
        'checklist_item',
        item.requirement,
        item.sourceUrl,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  for (const entry of payload.referenceLog.entries) {
    rows.push(
      [
        'Reference_Tracker',
        entry.maskedReference,
        entry.stageLabel,
        entry.filedDate || 'not_set',
        'user_entered_unconfirmed',
        `${entry.authorityOffice}${entry.note ? ` — ${entry.note}` : ''}`,
        '',
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}

/**
 * Validates bundled catalog integrity: unique IDs, official HTTPS URLs,
 * valid ISO dates, resolvable foreign keys, and no invented contact numbers/emails.
 */
export function validateCatalogIntegrity() {
  const errors = [];
  const sourceIds = new Set();

  const phonePattern = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}|\b\d{3,5}-\d{6,8}\b/;
  const emailPattern = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;

  for (const src of OFFICIAL_SOURCES) {
    if (sourceIds.has(src.id)) errors.push(`Duplicate source id: ${src.id}`);
    sourceIds.add(src.id);
    if (!isValidOfficialUrl(src.url)) errors.push(`Invalid official URL for ${src.id}: ${src.url}`);
    if (parseStrictIsoDate(src.lastVerifiedAt) === null) {
      errors.push(`Invalid lastVerifiedAt for ${src.id}: ${src.lastVerifiedAt}`);
    }
    if (phonePattern.test(src.coverageNote) || emailPattern.test(src.coverageNote)) {
      errors.push(`Possible fabricated contact inside coverageNote for ${src.id}`);
    }
  }

  const checkSourceRef = (id, context) => {
    if (!sourceIds.has(id)) {
      errors.push(`Missing sourceId "${id}" referenced by ${context}`);
    }
  };

  for (const scheme of SCHEMES) {
    scheme.sourceIds.forEach((id) => checkSourceRef(id, `scheme:${scheme.id}`));
    checkSourceRef(scheme.deadlineProfile.sourceId, `scheme:${scheme.id}.deadlineProfile`);
    scheme.appealLadderBaseline.forEach((step) => {
      checkSourceRef(step.sourceId, `scheme:${scheme.id}.tier:${step.tier}`);
      if (phonePattern.test(step.action) || emailPattern.test(step.action)) {
        errors.push(`Possible fabricated contact in scheme:${scheme.id}.tier:${step.tier}`);
      }
    });
  }

  for (const st of STATE_PROFILES) {
    st.sourceIds.forEach((id) => checkSourceRef(id, `state:${st.id}`));
    if (st.deadlineOverride) {
      checkSourceRef(st.deadlineOverride.sourceId, `state:${st.id}.deadlineOverride`);
      (st.deadlineOverride.conflictingOptions || []).forEach((opt, idx) => {
        checkSourceRef(opt.sourceId, `state:${st.id}.conflictingOption:${idx}`);
      });
    }
  }

  for (const item of EVIDENCE_ITEMS) {
    checkSourceRef(item.sourceId, `evidence:${item.id}`);
  }

  return { ok: errors.length === 0, errors };
}
