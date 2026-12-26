/**
 * @file dashboardEngine.js
 * @description Pure domain logic for Issue #5452:
 *  - Strict official source validation & stale-data detection
 *  - Conflict detection across multiple official sources and unverified observations
 *  - Enforced restoration workflow & correction-report state transitions
 *  - Separation of official records, unverified user observations, and private notes
 *  - Search/filtering, checklist progress, and PII-redacted export formatting
 */

import {
  CATALOG_REFERENCE_DATE,
  CORRECTION_STATUSES,
  DEFAULT_CHECKLIST_ITEMS,
  DEFAULT_NOTICE_STALE_DAYS,
  JURISDICTION_MAP,
  NON_REPLACEMENT_NOTICE,
  PRIVACY_WARNING,
  WORKFLOW_STAGE_MAP,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  maskReference,
  redactSensitiveText,
  scanSensitiveInput,
  validateOfficialGovernmentUrl,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86400000;

/**
 * Verifies a YYYY-MM-DD string represents a real calendar date (rejects e.g. 2026-02-30).
 *
 * @param {string} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  const raw = String(value ?? '').trim();
  if (!ISO_DATE_RE.test(raw)) return false;
  const [y, m, d] = raw.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

/**
 * Returns whole days from `fromDate` to `toDate` (UTC calendar days).
 */
export function diffIsoDays(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const start = Date.UTC(fy, fm - 1, fd);
  const end = Date.UTC(ty, tm - 1, td);
  return Math.floor((end - start) / MS_PER_DAY);
}

/**
 * Validates an official disclosure source entry and flags missing metadata,
 * non-government or spoofed URLs, impossible dates, future verification dates,
 * and stale verification metadata.
 *
 * @param {object} source
 * @param {{ referenceDate?: string, staleAfterDays?: number }} [options]
 */
export function validateOfficialSource(
  source,
  { referenceDate = CATALOG_REFERENCE_DATE, staleAfterDays = DEFAULT_NOTICE_STALE_DAYS } = {},
) {
  const errors = [];
  const warnings = [];

  if (!source || typeof source !== 'object') {
    return {
      valid: false,
      stale: false,
      ageDays: null,
      errors: ['Source record is missing or malformed.'],
      warnings: [],
    };
  }

  const title = String(source.title ?? '').trim();
  if (!title) {
    errors.push('Official source title is required.');
  }

  const urlCheck = validateOfficialGovernmentUrl(source.url);
  if (!urlCheck.valid) {
    errors.push(urlCheck.reason);
  }

  const jurisdictionId = String(source.jurisdictionId ?? '').trim();
  if (!jurisdictionId) {
    errors.push('Jurisdiction is required for source provenance.');
  } else if (!JURISDICTION_MAP[jurisdictionId]) {
    warnings.push(`Jurisdiction "${jurisdictionId}" is not in the built-in reference catalog; verify rules manually.`);
  }

  const effectiveDate = String(source.effectiveDate ?? '').trim();
  if (!effectiveDate) {
    errors.push('Effective/publication date is required.');
  } else if (!isValidIsoDate(effectiveDate)) {
    errors.push('Effective/publication date must be a real YYYY-MM-DD date.');
  }

  const lastVerifiedDate = String(source.lastVerifiedDate ?? '').trim();
  if (!lastVerifiedDate) {
    errors.push('Last-verified date is required.');
  } else if (!isValidIsoDate(lastVerifiedDate)) {
    errors.push('Last-verified date must be a real YYYY-MM-DD date.');
  }

  let ageDays = null;
  let stale = false;

  if (isValidIsoDate(effectiveDate) && isValidIsoDate(lastVerifiedDate)) {
    const orderDiff = diffIsoDays(effectiveDate, lastVerifiedDate);
    if (orderDiff !== null && orderDiff < 0) {
      errors.push('Last-verified date cannot be earlier than the effective/publication date.');
    }
  }

  if (isValidIsoDate(lastVerifiedDate) && isValidIsoDate(referenceDate)) {
    ageDays = diffIsoDays(lastVerifiedDate, referenceDate);
    if (ageDays !== null && ageDays < 0) {
      warnings.push('Last-verified date is in the future relative to the reference date; verify clock/source date.');
    } else if (ageDays !== null && ageDays > staleAfterDays) {
      stale = true;
      warnings.push(
        `Source verification is stale (${ageDays} days old; threshold is ${staleAfterDays} days). Re-check the official portal.`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    stale,
    ageDays,
    errors,
    warnings,
    normalizedUrl: urlCheck.normalizedUrl,
  };
}

/**
 * Detects conflicts inside a single interruption record without silently picking
 * one source over another or promoting unverified observations to official facts.
 *
 * @param {object} record
 * @returns {Array<{ id: string, kind: string, severity: 'high' | 'medium', message: string }>}
 */
export function detectRecordConflicts(record) {
  const conflicts = [];
  if (!record || typeof record !== 'object') return conflicts;

  const sources = Array.isArray(record.sources) ? record.sources : [];
  const reportedStages = new Set(
    sources
      .map((src) => String(src?.reportedStage ?? '').trim())
      .filter(Boolean),
  );

  if (reportedStages.size > 1) {
    const labels = [...reportedStages]
      .map((stageId) => WORKFLOW_STAGE_MAP[stageId]?.label || stageId)
      .join(' vs ');
    conflicts.push({
      id: `${record.id}-stage-conflict`,
      kind: 'source_stage_mismatch',
      severity: 'high',
      message: `Official source references disagree on restoration stage (${labels}). Verify directly on the authority portal.`,
    });
  }

  const reportedWindows = new Set(
    sources
      .map((src) => String(src?.reportedWindow ?? '').trim().toLowerCase())
      .filter(Boolean),
  );
  if (sources.length > 1 && reportedWindows.size > 1) {
    conflicts.push({
      id: `${record.id}-window-conflict`,
      kind: 'source_window_mismatch',
      severity: 'medium',
      message: 'Multiple source entries report different schedule or restoration windows. Treat schedule times as unconfirmed until verified.',
    });
  }

  const observations = Array.isArray(record.observations) ? record.observations : [];
  const currentStage = String(record.stage ?? '').trim();
  const hasContinuingOutageObs = observations.some((obs) =>
    obs?.condition === 'no_supply' || obs?.condition === 'low_pressure' || obs?.condition === 'turbid_or_discoloured',
  );

  if (
    (currentStage === 'restoration_reported' || currentStage === 'resident_confirmed') &&
    hasContinuingOutageObs
  ) {
    conflicts.push({
      id: `${record.id}-obs-vs-official`,
      kind: 'observation_vs_official_stage',
      severity: 'high',
      message:
        'Unverified resident observation reports continuing interruption or quality concern while the record lists restoration. Observation does NOT alter official status automatically.',
    });
  }

  const hasCorrectionFlag = observations.some((obs) => Boolean(obs?.flaggedForCorrection));
  if (hasCorrectionFlag && currentStage !== 'disputed_reopened') {
    conflicts.push({
      id: `${record.id}-flagged-correction`,
      kind: 'observation_correction_flag',
      severity: 'medium',
      message: 'One or more unverified observations were flagged for factual correction review.',
    });
  }

  return conflicts;
}

/**
 * Evaluates full record health: source validation, staleness, conflicts,
 * dependency counts, and evidence counts while preserving strict lane separation.
 */
export function evaluateRecord(record, options = {}) {
  const sources = Array.isArray(record?.sources) ? record.sources : [];
  const sourceChecks = sources.map((src) => ({
    source: src,
    validation: validateOfficialSource(src, options),
  }));

  const hasInvalidSource = sourceChecks.length === 0 || sourceChecks.some((c) => !c.validation.valid);
  const hasStaleSource = sourceChecks.some((c) => c.validation.stale);
  const conflicts = detectRecordConflicts(record);
  const hasConflict = conflicts.length > 0;

  const observations = Array.isArray(record?.observations) ? record.observations : [];
  const privateNotes = Array.isArray(record?.privateNotes) ? record.privateNotes : [];
  const dependencies = Array.isArray(record?.dependencies) ? record.dependencies : [];
  const milestones = Array.isArray(record?.milestones) ? record.milestones : [];

  const pendingDependencies = dependencies.filter((d) => d?.status !== 'cleared').length;
  const openMilestones = milestones.filter((m) => m?.status !== 'done').length;

  let dataHealth = 'current';
  if (hasInvalidSource) dataHealth = 'needs_source_verification';
  else if (hasConflict) dataHealth = 'conflicting';
  else if (hasStaleSource) dataHealth = 'stale';

  return {
    record,
    jurisdiction: JURISDICTION_MAP[record?.jurisdictionId] || null,
    stageMeta: WORKFLOW_STAGE_MAP[record?.stage] || null,
    allowedNextStages: getAllowedNextStages(record?.stage),
    sourceChecks,
    hasInvalidSource,
    hasStaleSource,
    conflicts,
    hasConflict,
    dataHealth,
    pendingDependencies,
    openMilestones,
    observationCount: observations.length,
    privateNoteCount: privateNotes.length,
  };
}

/**
 * Returns permitted next workflow stages from a given stage.
 */
export function getAllowedNextStages(currentStage) {
  const meta = WORKFLOW_STAGE_MAP[currentStage];
  if (!meta) return [];
  return meta.allowedNext
    .map((id) => WORKFLOW_STAGE_MAP[id])
    .filter(Boolean);
}

/**
 * Transitions a record's restoration stage according to the workflow state machine.
 * Explicitly rejects transitions initiated by unverified observations or private notes.
 *
 * @param {object} record
 * @param {string} nextStage
 * @param {{ reason?: string, sourceClass?: string, timestamp?: string }} [meta]
 * @returns {{ ok: boolean, record: object, error?: string }}
 */
export function transitionNoticeStage(
  record,
  nextStage,
  { reason = '', sourceClass = 'official_template', timestamp = new Date().toISOString() } = {},
) {
  if (!record || typeof record !== 'object') {
    return { ok: false, record, error: 'Record is missing.' };
  }

  if (sourceClass === 'user_observation' || sourceClass === 'private_note') {
    return {
      ok: false,
      record,
      error: 'Unverified user observations and private notes cannot change the official restoration stage.',
    };
  }

  const currentMeta = WORKFLOW_STAGE_MAP[record.stage];
  const nextMeta = WORKFLOW_STAGE_MAP[nextStage];
  if (!currentMeta || !nextMeta) {
    return { ok: false, record, error: 'Unknown workflow stage.' };
  }

  if (record.stage === nextStage) {
    return { ok: false, record, error: `Record is already at "${nextMeta.label}".` };
  }

  if (!currentMeta.allowedNext.includes(nextStage)) {
    return {
      ok: false,
      record,
      error: `Invalid transition from "${currentMeta.label}" to "${nextMeta.label}". Follow the documented restoration sequence or flag as disputed.`,
    };
  }

  const rawReason = String(reason ?? '').trim();
  if (scanSensitiveInput(rawReason).blocked) {
    return {
      ok: false,
      record,
      error: 'Transition reason contains blocked sensitive data (credentials, OTP, or full ID). Remove it and retry.',
    };
  }

  const sanitizedReason =
    redactSensitiveText(rawReason).text ||
    `Stage updated from "${currentMeta.label}" to "${nextMeta.label}".`;

  const nextVersion = Number(record.recordVersion || 1) + 1;
  const historyEntry = {
    id: `hist-${Date.now()}-${nextVersion}`,
    timestamp,
    fromStage: record.stage,
    toStage: nextStage,
    version: nextVersion,
    sourceClass,
    reason: sanitizedReason,
  };

  return {
    ok: true,
    record: {
      ...record,
      stage: nextStage,
      recordVersion: nextVersion,
      statusHistory: [...(Array.isArray(record.statusHistory) ? record.statusHistory : []), historyEntry],
    },
  };
}

/**
 * Transitions a local correction report draft along its lifecycle.
 */
export function transitionCorrectionStatus(report, nextStatus) {
  if (!report || typeof report !== 'object') {
    return { ok: false, report, error: 'Correction report is missing.' };
  }

  const currentMeta = CORRECTION_STATUSES[report.status];
  const nextMeta = CORRECTION_STATUSES[nextStatus];
  if (!currentMeta || !nextMeta) {
    return { ok: false, report, error: 'Unknown correction status.' };
  }

  if (!currentMeta.allowedNext.includes(nextStatus)) {
    return {
      ok: false,
      report,
      error: `Cannot move correction report from "${currentMeta.label}" to "${nextMeta.label}".`,
    };
  }

  return {
    ok: true,
    report: {
      ...report,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Adds a strictly separated, unverified user-submitted observation without altering
 * the official record stage or official source metadata.
 */
export function addUserObservation(
  record,
  { areaLabel = '', condition = 'no_supply', summary = '', flaggedForCorrection = false, createdAt = new Date().toISOString() },
) {
  const combined = `${areaLabel} ${summary}`;
  const scan = scanSensitiveInput(combined);
  if (scan.blocked) {
    return {
      ok: false,
      record,
      error: `Submission blocked for privacy: remove ${scan.labels.join(', ')}.`,
    };
  }

  const cleanSummary = redactSensitiveText(String(summary ?? '').trim()).text;
  if (cleanSummary.length < 8) {
    return {
      ok: false,
      record,
      error: 'Please enter a brief observation (at least 8 characters) describing what you observed.',
    };
  }

  const cleanArea = redactSensitiveText(String(areaLabel ?? '').trim()).text || 'Unspecified locality';
  const entry = {
    id: `obs-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    createdAt,
    evidenceClass: 'user_observation',
    areaLabel: cleanArea,
    condition,
    summary: cleanSummary,
    flaggedForCorrection: Boolean(flaggedForCorrection),
  };

  return {
    ok: true,
    observation: entry,
    record: {
      ...record,
      observations: [...(Array.isArray(record.observations) ? record.observations : []), entry],
    },
  };
}

/**
 * Adds a local-only private note separated from official records and observations.
 */
export function addPrivateNote(record, text, createdAt = new Date().toISOString()) {
  const raw = String(text ?? '').trim();
  const scan = scanSensitiveInput(raw);
  if (scan.blocked) {
    return {
      ok: false,
      record,
      error: `Private note blocked for privacy: remove ${scan.labels.join(', ')}.`,
    };
  }

  const cleaned = redactSensitiveText(raw).text;
  if (!cleaned) {
    return {
      ok: false,
      record,
      error: 'Enter a note before saving.',
    };
  }

  const entry = {
    id: `note-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    createdAt,
    evidenceClass: 'private_note',
    text: cleaned,
  };

  return {
    ok: true,
    note: entry,
    record: {
      ...record,
      privateNotes: [...(Array.isArray(record.privateNotes) ? record.privateNotes : []), entry],
    },
  };
}

/**
 * Creates a privacy-checked local correction report draft. Never fabricates a
 * backend ticket number or claims official intake.
 */
export function createCorrectionReport({
  recordId = '',
  recordTitle = '',
  category = 'stale_source_or_link',
  summary = '',
  suggestedOfficialUrl = '',
  observedDate = CATALOG_REFERENCE_DATE,
  createdAt = new Date().toISOString(),
}) {
  const scan = scanSensitiveInput(`${summary} ${suggestedOfficialUrl}`);
  if (scan.blocked) {
    return {
      ok: false,
      report: null,
      error: `Correction report blocked for privacy: remove ${scan.labels.join(', ')}.`,
    };
  }

  const cleanSummary = redactSensitiveText(String(summary ?? '').trim()).text;
  if (cleanSummary.length < 10) {
    return {
      ok: false,
      report: null,
      error: 'Describe the factual discrepancy or stale detail in at least 10 characters.',
    };
  }

  if (observedDate && !isValidIsoDate(observedDate)) {
    return {
      ok: false,
      report: null,
      error: 'Observed date must be a valid YYYY-MM-DD calendar date.',
    };
  }

  let urlNote = '';
  const trimmedUrl = String(suggestedOfficialUrl ?? '').trim();
  if (trimmedUrl) {
    const check = validateOfficialGovernmentUrl(trimmedUrl);
    if (!check.valid) {
      return {
        ok: false,
        report: null,
        error: `Optional reference URL rejected: ${check.reason}`,
      };
    }
    urlNote = check.normalizedUrl;
  }

  return {
    ok: true,
    report: {
      id: `corr-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      recordId,
      recordTitle,
      category,
      summary: cleanSummary,
      suggestedOfficialUrl: urlNote,
      observedDate: observedDate || '',
      status: 'draft_local',
      evidenceClass: 'user_observation',
      createdAt,
      updatedAt: createdAt,
      submissionDisclaimer: 'Local draft only — not yet submitted to any authority.',
    },
  };
}

/**
 * Filters and searches evaluated records across jurisdiction, health flag,
 * stage, interruption type, and text query.
 */
export function filterEvaluatedRecords(
  evaluatedRecords,
  { query = '', jurisdictionId = 'all', stage = 'all', interruptionType = 'all', health = 'all' } = {},
) {
  const normalizedQuery = String(query ?? '').trim().toLowerCase();

  return evaluatedRecords.filter((item) => {
    const rec = item.record;
    if (jurisdictionId !== 'all' && rec.jurisdictionId !== jurisdictionId) return false;
    if (stage !== 'all' && rec.stage !== stage) return false;
    if (interruptionType !== 'all' && rec.interruptionType !== interruptionType) return false;

    if (health === 'stale' && !item.hasStaleSource) return false;
    if (health === 'conflicting' && !item.hasConflict) return false;
    if (health === 'needs_verification' && !item.hasInvalidSource) return false;
    if (health === 'verified' && (rec.evidenceClass !== 'official_verified' || item.hasInvalidSource)) return false;
    if (health === 'has_observations' && item.observationCount === 0) return false;

    if (!normalizedQuery) return true;

    const haystack = [
      rec.title,
      rec.wardOrZone,
      rec.authorityOwner,
      rec.referenceCode,
      item.jurisdiction?.name,
      item.jurisdiction?.authorityName,
      item.stageMeta?.label,
      ...(rec.sources || []).map((s) => `${s.title} ${s.url}`),
      ...(rec.dependencies || []).map((d) => `${d.label} ${d.owner}`),
      ...(item.jurisdiction?.terminology || []).map((t) => `${t.term} ${t.meaning}`),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

/**
 * Computes summary counts for dashboard KPI chips.
 */
export function summarizeEvaluations(evaluatedRecords, correctionReports = []) {
  const totalRecords = evaluatedRecords.length;
  const staleCount = evaluatedRecords.filter((r) => r.hasStaleSource).length;
  const conflictCount = evaluatedRecords.filter((r) => r.hasConflict).length;
  const invalidSourceCount = evaluatedRecords.filter((r) => r.hasInvalidSource).length;
  const observationCount = evaluatedRecords.reduce((sum, r) => sum + r.observationCount, 0);
  const privateNoteCount = evaluatedRecords.reduce((sum, r) => sum + r.privateNoteCount, 0);
  const draftCorrectionsCount = correctionReports.filter((r) => r.status === 'draft_local' || r.status === 'ready_to_send').length;

  return {
    totalRecords,
    staleCount,
    conflictCount,
    invalidSourceCount,
    observationCount,
    privateNoteCount,
    draftCorrectionsCount,
    totalStages: WORKFLOW_STAGES.length,
  };
}

/**
 * Builds the effective checklist combining default items and user-added tasks.
 */
export function buildChecklistState(customTasks = [], checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const items = [
    ...DEFAULT_CHECKLIST_ITEMS,
    ...(Array.isArray(customTasks) ? customTasks : []),
  ].map((item) => ({
    ...item,
    checked: checkedSet.has(item.id),
  }));

  const completed = items.filter((item) => item.checked).length;
  const total = items.length;
  return {
    items,
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

/**
 * Builds a PII-redacted plain-text export summary strictly separating verified
 * official details, unverified observations, private notes, and correction drafts.
 */
export function buildExportText({
  evaluation,
  checklist,
  correctionReports = [],
  includePrivateNotes = false,
  revealFullRef = false,
}) {
  const rec = evaluation.record;
  const refDisplay = revealFullRef
    ? redactSensitiveText(rec.referenceCode).text
    : maskReference(rec.referenceCode);

  const lines = [
    'PUBLIC WATER SUPPLY INTERRUPTION & WARD RESTORATION SUMMARY',
    '===========================================================',
    '',
    `Notice title: ${redactSensitiveText(rec.title).text}`,
    `Reference (masked by default): ${refDisplay}`,
    `Jurisdiction: ${evaluation.jurisdiction?.name || rec.jurisdictionId}`,
    `Responsible authority: ${redactSensitiveText(rec.authorityOwner).text}`,
    `Ward / zone: ${redactSensitiveText(rec.wardOrZone).text}`,
    `Current tracked stage: ${evaluation.stageMeta?.label || rec.stage} (record v${rec.recordVersion || 1})`,
    `Record classification: ${rec.evidenceClass}${rec.isIllustrative ? ' [ILLUSTRATIVE TEMPLATE]' : ''}`,
    `Data health: ${evaluation.dataHealth}`,
    '',
    'OFFICIAL SOURCES',
    '----------------',
    ...evaluation.sourceChecks.map(({ source, validation }) =>
      `- ${source.title} | ${source.url} | Effective: ${source.effectiveDate || 'missing'} | Verified: ${source.lastVerifiedDate || 'missing'} | Valid: ${validation.valid ? 'Yes' : 'No'} | Stale: ${validation.stale ? 'Yes' : 'No'}`,
    ),
    '',
    'DETECTED CONFLICTS / DATA WARNINGS',
    '----------------------------------',
    ...(evaluation.conflicts.length > 0
      ? evaluation.conflicts.map((c) => `- [${c.severity.toUpperCase()}] ${c.message}`)
      : ['- None flagged by automated checks. Still confirm on the official portal.']),
    '',
    'DEPENDENCIES',
    '------------',
    ...(rec.dependencies?.length
      ? rec.dependencies.map((d) => `- [${String(d.status).toUpperCase()}] ${d.label} (Owner: ${d.owner})`)
      : ['- None recorded.']),
    '',
    'STATUS HISTORY',
    '--------------',
    ...(rec.statusHistory?.length
      ? rec.statusHistory.map((h) => `- ${h.timestamp} | v${h.version} | ${h.fromStage || 'initial'} -> ${h.toStage} | ${redactSensitiveText(h.reason).text}`)
      : ['- No history recorded.']),
    '',
    'UNVERIFIED USER OBSERVATIONS (NOT OFFICIAL FINDINGS)',
    '----------------------------------------------------',
    ...(rec.observations?.length
      ? rec.observations.map((o) => `- ${o.createdAt} | ${o.condition} | ${redactSensitiveText(o.areaLabel).text}: ${redactSensitiveText(o.summary).text}`)
      : ['- None recorded.']),
    '',
    'ACCOUNTABILITY & ENQUIRY CHECKLIST',
    '----------------------------------',
    `Progress: ${checklist.completed}/${checklist.total} (${checklist.percent}%)`,
    ...checklist.items.map((item) => `- [${item.checked ? 'x' : ' '}] ${redactSensitiveText(item.label).text}`),
    '',
    'LOCAL CORRECTION REPORT DRAFTS (NOT SUBMITTED)',
    '----------------------------------------------',
    ...(correctionReports.length > 0
      ? correctionReports.map((r) => `- [${r.status}] ${r.category} (${r.observedDate || 'date n/a'}): ${redactSensitiveText(r.summary).text}`)
      : ['- None recorded.']),
  ];

  if (includePrivateNotes) {
    lines.push(
      '',
      'PRIVATE LOCAL NOTES (FOR PERSONAL USE ONLY)',
      '-------------------------------------------',
      ...(rec.privateNotes?.length
        ? rec.privateNotes.map((n) => `- ${n.createdAt}: ${redactSensitiveText(n.text).text}`)
        : ['- None recorded.']),
    );
  }

  lines.push('', 'DISCLOSURES', '-----------', NON_REPLACEMENT_NOTICE, PRIVACY_WARNING);
  return lines.join('\n');
}

/**
 * Builds a structured PII-redacted JSON export payload.
 */
export function buildExportJson({ evaluation, checklist, correctionReports = [], includePrivateNotes = false }) {
  const rec = evaluation.record;
  return {
    exportedAt: new Date().toISOString(),
    disclaimer: NON_REPLACEMENT_NOTICE,
    privacyWarning: PRIVACY_WARNING,
    record: {
      id: rec.id,
      referenceMasked: maskReference(rec.referenceCode),
      title: redactSensitiveText(rec.title).text,
      isIllustrative: Boolean(rec.isIllustrative),
      evidenceClass: rec.evidenceClass,
      jurisdictionId: rec.jurisdictionId,
      wardOrZone: redactSensitiveText(rec.wardOrZone).text,
      authorityOwner: redactSensitiveText(rec.authorityOwner).text,
      stage: rec.stage,
      recordVersion: rec.recordVersion || 1,
      dataHealth: evaluation.dataHealth,
      sources: evaluation.sourceChecks.map(({ source, validation }) => ({
        title: source.title,
        url: source.url,
        jurisdictionId: source.jurisdictionId,
        effectiveDate: source.effectiveDate,
        lastVerifiedDate: source.lastVerifiedDate,
        valid: validation.valid,
        stale: validation.stale,
        errors: validation.errors,
        warnings: validation.warnings,
      })),
      conflicts: evaluation.conflicts,
      dependencies: rec.dependencies || [],
      milestones: rec.milestones || [],
      statusHistory: rec.statusHistory || [],
    },
    unverifiedObservations: (rec.observations || []).map((o) => ({
      ...o,
      areaLabel: redactSensitiveText(o.areaLabel).text,
      summary: redactSensitiveText(o.summary).text,
    })),
    privateNotes: includePrivateNotes
      ? (rec.privateNotes || []).map((n) => ({ ...n, text: redactSensitiveText(n.text).text }))
      : [],
    checklist,
    localCorrectionDrafts: correctionReports.map((r) => ({
      ...r,
      summary: redactSensitiveText(r.summary).text,
    })),
  };
}
