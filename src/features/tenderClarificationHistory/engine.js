/**
 * @file engine.js
 * @description Pure domain logic for the Public Procurement Tender Clarification and
 * Bid Amendment Change History Viewer (#5454): source validation, staleness & conflict
 * detection, version diff & supersession evaluation, workflow stage transitions,
 * search/filtering, privacy-safe observations/notes, correction report lifecycle,
 * and printable/exportable checklist generation.
 */

import {
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_RULES,
  PROCESS_STAGES,
  STALE_THRESHOLD_DAYS,
} from './catalog.js';
import {
  isOfficialGovDomain,
  maskReferenceForExport,
  redactSensitiveText,
  sanitizePlainText,
  scanSensitiveInput,
  validateOfficialUrl,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const STAGE_MAP = new Map(PROCESS_STAGES.map((stage) => [stage.id, stage]));
const JURISDICTION_MAP = new Map(JURISDICTION_RULES.map((rule) => [rule.id, rule]));

/**
 * Parses an ISO date string (YYYY-MM-DD) as UTC midnight timestamp.
 * @param {string} dateStr
 * @returns {number|null}
 */
export function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr.trim())) return null;
  const parsed = Date.parse(`${dateStr.trim()}T00:00:00Z`);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Calculates whole days between an earlier date and a reference date.
 * @param {string} dateStr
 * @param {string} [referenceDate]
 * @returns {number|null}
 */
export function daysSinceDate(dateStr, referenceDate = DEFAULT_REFERENCE_DATE) {
  const start = parseIsoDate(dateStr);
  const end = parseIsoDate(referenceDate);
  if (start === null || end === null) return null;
  return Math.floor((end - start) / 86_400_000);
}

/**
 * Validates required official source metadata fields on a record or rule profile.
 * @param {object} item
 * @returns {{ valid: boolean, normalizedUrl: string, isGovDomain: boolean, issues: string[] }}
 */
export function validateSourceMetadata(item) {
  const issues = [];
  if (!item || typeof item !== 'object') {
    return { valid: false, normalizedUrl: '', isGovDomain: false, issues: ['Record is missing.'] };
  }

  const title = sanitizePlainText(item.sourceTitle || '', { max: 300, multiline: false });
  if (!title) issues.push('Missing official source title.');

  const normalizedUrl = validateOfficialUrl(item.sourceUrl || '');
  if (!normalizedUrl) issues.push('Official source URL is missing or uses an unsafe protocol.');

  const jurisdiction = sanitizePlainText(
    item.jurisdictionLabel || item.jurisdictionId || item.name || '',
    { max: 200, multiline: false },
  );
  if (!jurisdiction) issues.push('Missing jurisdiction metadata.');

  const effectiveOrPub = item.effectiveDate || item.publishedDate || '';
  if (parseIsoDate(effectiveOrPub) === null) {
    issues.push('Missing or invalid effective/publication date (expected YYYY-MM-DD).');
  }

  if (parseIsoDate(item.lastVerifiedDate || '') === null) {
    issues.push('Missing or invalid last-verified date (expected YYYY-MM-DD).');
  }

  return {
    valid: issues.length === 0,
    normalizedUrl,
    isGovDomain: isOfficialGovDomain(normalizedUrl),
    issues,
  };
}

/**
 * Evaluates data quality flags (stale, conflicting, incomplete source) for a tender record.
 * @param {object} tender
 * @param {{ referenceDate?: string, staleThresholdDays?: number }} [options]
 */
export function evaluateRecordFlags(tender, options = {}) {
  const referenceDate = options.referenceDate || DEFAULT_REFERENCE_DATE;
  const staleThresholdDays =
    typeof options.staleThresholdDays === 'number'
      ? options.staleThresholdDays
      : STALE_THRESHOLD_DAYS;

  const sourceCheck = validateSourceMetadata(tender);
  const ageDays = daysSinceDate(tender?.lastVerifiedDate, referenceDate);
  const isStale = ageDays === null ? true : ageDays > staleThresholdDays;

  const conflictingChanges = [];
  for (const amendment of tender?.amendments || []) {
    for (const change of amendment?.changes || []) {
      if (change?.isConflicting) {
        conflictingChanges.push({
          amendmentRef: amendment.ref,
          field: change.field,
          conflictNote: change.conflictNote || 'Conflicting value across versions.',
        });
      }
    }
  }

  const dependencyConflicts = (tender?.dependencies || []).filter(
    (dep) => dep?.relation === 'conflict',
  );

  const hasConflict = conflictingChanges.length > 0 || dependencyConflicts.length > 0;

  let amendmentSourceIssues = 0;
  for (const amendment of tender?.amendments || []) {
    if (!validateOfficialUrl(amendment?.sourceUrl || '')) amendmentSourceIssues += 1;
  }

  const qualityStatus = hasConflict
    ? 'conflicting'
    : isStale
      ? 'stale'
      : !sourceCheck.valid || amendmentSourceIssues > 0
        ? 'incomplete_source'
        : 'verified_current';

  return {
    isStale,
    ageDays,
    staleThresholdDays,
    hasConflict,
    conflictingChanges,
    dependencyConflicts,
    sourceCheck,
    amendmentSourceIssues,
    qualityStatus,
  };
}

/**
 * Returns the jurisdiction rule profile matching a jurisdictionId.
 * @param {string} jurisdictionId
 */
export function getJurisdictionRule(jurisdictionId) {
  return JURISDICTION_MAP.get(jurisdictionId) || null;
}

/**
 * Returns process stage metadata.
 * @param {string} stageId
 */
export function getProcessStage(stageId) {
  return STAGE_MAP.get(stageId) || null;
}

/**
 * Checks and computes a validated workflow stage transition.
 * @param {string} fromStageId
 * @param {string} toStageId
 * @returns {{ allowed: boolean, from: object|null, to: object|null, reason: string }}
 */
export function evaluateStageTransition(fromStageId, toStageId) {
  const from = getProcessStage(fromStageId);
  const to = getProcessStage(toStageId);
  if (!from || !to) {
    return {
      allowed: false,
      from,
      to,
      reason: 'Unknown process stage identifier.',
    };
  }
  if (from.id === to.id) {
    return {
      allowed: false,
      from,
      to,
      reason: `Record is already in "${from.label}".`,
    };
  }
  if (!from.allowedNext.includes(to.id)) {
    return {
      allowed: false,
      from,
      to,
      reason: `Transition from "${from.label}" to "${to.label}" is not a standard workflow step.`,
    };
  }
  return {
    allowed: true,
    from,
    to,
    reason: `Valid transition: "${from.label}" → "${to.label}".`,
  };
}

/**
 * Builds a sorted version history and supersession summary for a tender record.
 * @param {object} tender
 * @param {{ referenceDate?: string, staleThresholdDays?: number }} [options]
 */
export function buildAmendmentTimeline(tender, options = {}) {
  if (!tender) {
    return { versions: [], hasConflict: false, totalChanges: 0, supersededById: null };
  }

  const versions = [...(tender.amendments || [])]
    .sort((a, b) => (a.versionNumber || 0) - (b.versionNumber || 0))
    .map((amd, idx, list) => {
      const normalizedUrl = validateOfficialUrl(amd.sourceUrl || '');
      const ageDays = daysSinceDate(
        amd.lastVerifiedDate,
        options.referenceDate || DEFAULT_REFERENCE_DATE,
      );
      const staleThreshold =
        typeof options.staleThresholdDays === 'number'
          ? options.staleThresholdDays
          : STALE_THRESHOLD_DAYS;
      return {
        ...amd,
        normalizedUrl,
        isLatest: idx === list.length - 1,
        isSuperseded: idx < list.length - 1,
        isStale: ageDays === null ? true : ageDays > staleThreshold,
        hasConflict: (amd.changes || []).some((chg) => chg?.isConflicting),
      };
    });

  const totalChanges = versions.reduce((sum, v) => sum + (v.changes?.length || 0), 0);
  const hasConflict = versions.some((v) => v.hasConflict);

  return {
    versions,
    hasConflict,
    totalChanges,
    supersededById: tender.supersededById || null,
  };
}

/**
 * Filters and searches tender records across title, ref, authority, jurisdiction,
 * amendments, clarifications, and data-quality flags.
 */
export function filterTenderRecords(
  records = [],
  {
    query = '',
    jurisdictionId = 'all',
    stageId = 'all',
    qualityFilter = 'all',
    category = 'all',
    referenceDate = DEFAULT_REFERENCE_DATE,
    staleThresholdDays = STALE_THRESHOLD_DAYS,
  } = {},
) {
  const q = sanitizePlainText(query, { max: 200, multiline: false }).toLowerCase();

  return records
    .map((record) => ({
      record,
      flags: evaluateRecordFlags(record, { referenceDate, staleThresholdDays }),
    }))
    .filter(({ record, flags }) => {
      if (jurisdictionId !== 'all' && record.jurisdictionId !== jurisdictionId) return false;
      if (stageId !== 'all' && record.processStage !== stageId) return false;
      if (category !== 'all' && record.category !== category) return false;

      if (qualityFilter === 'stale' && !flags.isStale) return false;
      if (qualityFilter === 'conflicting' && !flags.hasConflict) return false;
      if (qualityFilter === 'verified_current' && flags.qualityStatus !== 'verified_current') {
        return false;
      }

      if (!q) return true;

      const haystack = [
        record.tenderRefNumber,
        record.title,
        record.authorityName,
        record.jurisdictionLabel,
        record.category,
        record.processStage,
        getProcessStage(record.processStage)?.label || '',
        ...(record.clarifications || []).map((c) => `${c.topic} ${c.questionSummary} ${c.officialResponse}`),
        ...(record.amendments || []).map(
          (a) =>
            `${a.ref} ${a.summary} ${(a.changes || [])
              .map((ch) => `${ch.field} ${ch.before} ${ch.after} ${ch.conflictNote}`)
              .join(' ')}`,
        ),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
}

/**
 * Computes checklist/milestone completion statistics for a tender record.
 */
export function computeMilestoneProgress(tender, completedIds = []) {
  const milestones = tender?.milestones || [];
  const doneSet = new Set(Array.isArray(completedIds) ? completedIds : []);
  const total = milestones.length;
  const completed = milestones.filter((m) => doneSet.has(m.id)).length;
  const requiredTotal = milestones.filter((m) => m.required).length;
  const requiredCompleted = milestones.filter((m) => m.required && doneSet.has(m.id)).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    completed,
    requiredTotal,
    requiredCompleted,
    percent,
  };
}

/**
 * Validates and constructs a local-only user observation (always labeled unverified).
 */
export function createObservationEntry({ tenderId, category, summary, referenceUrl = '', date }) {
  const cleanSummary = sanitizePlainText(summary, { max: 1200, multiline: true });
  if (!tenderId) {
    return { ok: false, error: 'Select a tender record before saving an observation.' };
  }
  if (cleanSummary.length < 10) {
    return { ok: false, error: 'Enter at least 10 characters describing the observation.' };
  }

  const scan = scanSensitiveInput(cleanSummary);
  if (scan.blocked) {
    return {
      ok: false,
      error: `Sensitive content detected (${scan.labels.join(', ')}). Remove personal IDs, contacts, OTPs, or credentials before saving.`,
      sensitiveCategories: scan.categories,
    };
  }

  let safeRefUrl = '';
  if (referenceUrl && referenceUrl.trim()) {
    safeRefUrl = validateOfficialUrl(referenceUrl);
    if (!safeRefUrl) {
      return {
        ok: false,
        error: 'Optional reference link must be a valid http:// or https:// URL with no embedded credentials.',
      };
    }
  }

  return {
    ok: true,
    entry: {
      id: `obs-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tenderId,
      tier: 'observation',
      status: 'unverified',
      submittedDate: parseIsoDate(date) !== null ? date : DEFAULT_REFERENCE_DATE,
      category: sanitizePlainText(category || 'general_observation', { max: 60, multiline: false }),
      summary: cleanSummary,
      referenceUrl: safeRefUrl,
    },
  };
}

/**
 * Validates and creates a local correction / issue report (never claims to edit official portals).
 */
export function createCorrectionReport({
  tenderId,
  issueType,
  description,
  suggestedSourceUrl = '',
  date,
}) {
  const cleanDescription = sanitizePlainText(description, { max: 1500, multiline: true });
  if (!tenderId) {
    return { ok: false, error: 'Select a tender record for the correction report.' };
  }
  if (!issueType) {
    return { ok: false, error: 'Choose the type of issue you are reporting.' };
  }
  if (cleanDescription.length < 12) {
    return {
      ok: false,
      error: 'Provide at least 12 characters explaining the discrepancy or outdated item.',
    };
  }

  const scan = scanSensitiveInput(cleanDescription);
  if (scan.blocked) {
    return {
      ok: false,
      error: `Sensitive data detected (${scan.labels.join(', ')}). Never include credentials, OTPs, IDs, or personal contact details.`,
      sensitiveCategories: scan.categories,
    };
  }

  let safeSuggestedUrl = '';
  if (suggestedSourceUrl && suggestedSourceUrl.trim()) {
    safeSuggestedUrl = validateOfficialUrl(suggestedSourceUrl);
    if (!safeSuggestedUrl) {
      return {
        ok: false,
        error: 'Suggested official source URL must start with https:// or http:// and contain no credentials.',
      };
    }
  }

  return {
    ok: true,
    report: {
      id: `corr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tenderId,
      tier: 'observation',
      status: 'submitted_local',
      issueType: sanitizePlainText(issueType, { max: 60, multiline: false }),
      description: cleanDescription,
      suggestedSourceUrl: safeSuggestedUrl,
      submittedDate: parseIsoDate(date) !== null ? date : DEFAULT_REFERENCE_DATE,
      history: [
        {
          status: 'submitted_local',
          at: parseIsoDate(date) !== null ? date : DEFAULT_REFERENCE_DATE,
          note: 'Logged locally for review — does not modify official government records.',
        },
      ],
    },
  };
}

const REPORT_TRANSITIONS = Object.freeze({
  submitted_local: ['triaged', 'withdrawn'],
  triaged: ['needs_source_check', 'resolved_local', 'rejected_duplicate'],
  needs_source_check: ['resolved_local', 'rejected_duplicate'],
  resolved_local: [],
  rejected_duplicate: [],
  withdrawn: [],
});

/**
 * Transitions a local correction report status with history tracking.
 */
export function transitionCorrectionReport(report, nextStatus, note = '', date = DEFAULT_REFERENCE_DATE) {
  if (!report || !REPORT_TRANSITIONS[report.status]) {
    return { ok: false, error: 'Invalid correction report.' };
  }
  const allowed = REPORT_TRANSITIONS[report.status];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Cannot transition correction report from "${report.status}" to "${nextStatus}".`,
    };
  }
  const cleanNote = sanitizePlainText(note || `Moved to ${nextStatus}`, {
    max: 300,
    multiline: false,
  });
  return {
    ok: true,
    report: {
      ...report,
      status: nextStatus,
      history: [
        ...(report.history || []),
        {
          status: nextStatus,
          at: parseIsoDate(date) !== null ? date : DEFAULT_REFERENCE_DATE,
          note: cleanNote,
        },
      ],
    },
  };
}

/**
 * Generates a redacted plain-text checklist and change-history brief for download/print.
 */
export function buildExportChecklistText({
  tender,
  completedMilestoneIds = [],
  privateNote = '',
  observations = [],
  includePrivateNote = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  if (!tender) return '';

  const flags = evaluateRecordFlags(tender, { referenceDate });
  const stage = getProcessStage(tender.processStage);
  const doneSet = new Set(completedMilestoneIds);
  const lines = [
    'PUBLIC PROCUREMENT TENDER CLARIFICATION & AMENDMENT SUMMARY',
    'DISCLAIMER: Informational workspace only. Verify all terms on the official portal.',
    '='.repeat(68),
    `Title: ${tender.title}`,
    `Masked Reference: ${maskReferenceForExport(tender.tenderRefNumber)}`,
    `Jurisdiction: ${tender.jurisdictionLabel}`,
    `Authority: ${tender.authorityName} (${tender.authorityOwnership?.entityRole || 'Verify role'})`,
    `Process Stage: ${stage ? stage.label : tender.processStage}`,
    `Official Source Title: ${tender.sourceTitle}`,
    `Official Source URL: ${flags.sourceCheck.normalizedUrl || 'Unavailable / Verify manually'}`,
    `Published / Effective Date: ${tender.publishedDate || tender.effectiveDate || 'Unverified'}`,
    `Last Verified Date: ${tender.lastVerifiedDate || 'Unverified'}`,
    `Data Quality Status: ${flags.qualityStatus.toUpperCase()}`,
  ];

  if (flags.isStale) {
    lines.push(
      `WARNING: Stale record (${flags.ageDays ?? 'unknown'} days since verification; threshold ${flags.staleThresholdDays} days). Re-check portal.`,
    );
  }
  if (flags.hasConflict) {
    lines.push('WARNING: Conflicting amendment or deadline data detected. Confirm with authority.');
  }

  lines.push('', '--- VERSION & AMENDMENT HISTORY (OFFICIAL) ---');
  for (const amd of tender.amendments || []) {
    lines.push(`v${amd.versionNumber} · ${amd.ref} (Published: ${amd.publishedDate || 'Unverified'})`);
    lines.push(`  Summary: ${amd.summary}`);
    for (const chg of amd.changes || []) {
      const conflictTag = chg.isConflicting ? ' [CONFLICT]' : '';
      lines.push(`  - ${chg.field}${conflictTag}: "${chg.before}" -> "${chg.after}"`);
    }
  }

  lines.push('', '--- FOLLOW-UP CHECKLIST ---');
  for (const ms of tender.milestones || []) {
    const mark = doneSet.has(ms.id) ? '[x]' : '[ ]';
    lines.push(`${mark} ${ms.label} (${ms.required ? 'Required' : 'Optional'})`);
  }

  const relatedObs = observations.filter((o) => o.tenderId === tender.id);
  lines.push('', '--- USER-SUBMITTED OBSERVATIONS (UNVERIFIED — NOT OFFICIAL) ---');
  if (relatedObs.length === 0) {
    lines.push('None recorded.');
  } else {
    for (const obs of relatedObs) {
      const redacted = redactSensitiveText(obs.summary);
      lines.push(`[UNVERIFIED ${obs.submittedDate}] ${redacted.text}`);
    }
  }

  lines.push('', '--- PRIVATE NOTE ---');
  if (includePrivateNote && privateNote.trim()) {
    const redactedNote = redactSensitiveText(privateNote);
    lines.push(redactedNote.text);
    if (redactedNote.redactionCount > 0) {
      lines.push(`(${redactedNote.redactionCount} sensitive item(s) automatically redacted.)`);
    }
  } else {
    lines.push('Excluded by default for privacy.');
  }

  return lines.join('\n');
}

/**
 * Generates a structured, PII-redacted JSON export payload.
 */
export function buildExportChecklistJson({
  tender,
  completedMilestoneIds = [],
  privateNote = '',
  observations = [],
  includePrivateNote = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  if (!tender) return '{}';
  const flags = evaluateRecordFlags(tender, { referenceDate });
  const doneSet = new Set(completedMilestoneIds);

  const payload = {
    schema: 'civic-tender-clarification-export/v1',
    exportedOn: referenceDate,
    disclaimer:
      'Informational workspace export. Does not replace the issuing authority or official portal.',
    officialRecord: {
      id: tender.id,
      maskedRef: maskReferenceForExport(tender.tenderRefNumber),
      title: tender.title,
      jurisdiction: tender.jurisdictionLabel,
      authorityName: tender.authorityName,
      processStage: tender.processStage,
      sourceTitle: tender.sourceTitle,
      sourceUrl: flags.sourceCheck.normalizedUrl || null,
      publishedDate: tender.publishedDate,
      lastVerifiedDate: tender.lastVerifiedDate,
      qualityStatus: flags.qualityStatus,
      isStale: flags.isStale,
      hasConflict: flags.hasConflict,
      amendments: tender.amendments,
      clarifications: tender.clarifications,
      dependencies: tender.dependencies,
    },
    checklist: (tender.milestones || []).map((ms) => ({
      id: ms.id,
      label: ms.label,
      required: Boolean(ms.required),
      completed: doneSet.has(ms.id),
    })),
    unverifiedObservations: observations
      .filter((o) => o.tenderId === tender.id)
      .map((o) => ({
        id: o.id,
        tier: 'observation',
        status: 'unverified',
        submittedDate: o.submittedDate,
        category: o.category,
        summary: redactSensitiveText(o.summary).text,
      })),
    privateNote:
      includePrivateNote && privateNote.trim()
        ? redactSensitiveText(privateNote).text
        : '[Excluded by default for privacy]',
  };

  return JSON.stringify(payload, null, 2);
}
