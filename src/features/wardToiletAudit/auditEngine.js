/**
 * @file auditEngine.js
 * @description Pure, deterministic logic for the Ward-Level Public Toilet Water
 * Availability and Maintenance Audit workspace (Issue #6090).
 *
 * Reuses repository safety utilities:
 * - `minimizeForExternal`, `redactPersonalData`, `redactSecrets` from dataMinimization.js
 * - `safeHttpUrl`, `sanitizePlainText` from safeContent.js
 * - `canonicalStableStringify`, `sha256HexSync` from dataQualityPortalData.js
 *
 * Zero DOM dependencies — safe in Node, Vitest, and SSR.
 */

import {
  canonicalStableStringify,
  sha256HexSync,
} from '../../data/dataQualityPortalData.js';
import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  JURISDICTION_LEVELS,
  REVIEW_ACTIONS,
  VERIFICATION_STATUSES,
  WATER_STATES,
} from './catalog.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const EXTRA_SENSITIVE_PATTERNS = Object.freeze([
  ['otp', /\b(?:otp|one[-\s]?time\s*password|verification\s*code)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  ['password', /\b(?:pass(?:word|wd|code)?|pin)\s*[:=]\s*["']?[^\s"',;]{3,}/gi, '[REDACTED_PASSWORD]'],
  ['ifsc', /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  ['bank_account', /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_BANK_ACCOUNT]'],
  ['address', /\b(?:flat|house|door|plot|apt|apartment)\s*(?:no\.?|#)?\s*[A-Z0-9/-]{1,10}[,\s]+(?:street|road|lane|nagar|colony|sector)\b/gi, '[REDACTED_ADDRESS]'],
]);

const VALID_REPORT_CATEGORIES = Object.freeze([
  'water_availability',
  'accessibility',
  'maintenance_notice',
  'cleanliness_safety',
]);

const REVIEWER_ALLOWED_ROLES = Object.freeze(['reviewer', 'admin']);

export function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr.trim())) return null;
  const trimmed = dateStr.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function diffDaysUtc(fromDateStr, toDateStr) {
  const from = parseIsoDate(fromDateStr);
  const to = parseIsoDate(toDateStr);
  if (!from || !to) return null;
  return Math.floor((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}

export function detectSensitiveContent(rawText = '') {
  const input = typeof rawText === 'string' ? rawText : String(rawText ?? '');
  if (!input.trim()) {
    return { hasSensitive: false, findings: [], redacted: '' };
  }

  const findings = [];
  let redacted = input;

  const afterSecrets = redactSecrets(redacted);
  if (afterSecrets !== redacted) {
    findings.push('secret_or_credential');
    redacted = afterSecrets;
  }

  const afterPersonal = redactPersonalData(redacted);
  if (afterPersonal !== redacted) {
    findings.push('personal_identifier');
    redacted = afterPersonal;
  }

  for (const [kind, regex, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    const next = redacted.replace(regex, replacement);
    if (next !== redacted) {
      findings.push(kind);
      redacted = next;
    }
  }

  return {
    hasSensitive: findings.length > 0,
    findings: Array.from(new Set(findings)),
    redacted,
  };
}

export function sanitizeLogValue(value = '') {
  return sanitizePlainText(minimizeForExternal(detectSensitiveContent(value).redacted), {
    max: 600,
    multiline: true,
  });
}

export function computeRecordChecksum(record) {
  return sha256HexSync(
    canonicalStableStringify({
      id: record?.id || '',
      recordVersion: record?.recordVersion || '',
      jurisdiction: record?.jurisdiction || {},
      issuingAuthority: record?.issuingAuthority || '',
      sourceUrl: record?.sourceUrl || '',
      publicationDate: record?.publicationDate || null,
      effectiveDate: record?.effectiveDate || null,
      lastVerifiedAt: record?.lastVerifiedAt || null,
      verificationStatus: record?.verificationStatus || '',
      supersededById: record?.supersededById || null,
      dataKind: record?.dataKind || '',
    })
  );
}

export function checkFreshness(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const thresholdDays =
    FRESHNESS_THRESHOLDS_DAYS[record?.freshnessCategory] ??
    FRESHNESS_THRESHOLDS_DAYS.ward_directory;

  if (!record?.lastVerifiedAt) {
    return {
      isStale: true,
      isFutureDated: false,
      isInvalidDate: false,
      isMissingDate: true,
      ageDays: null,
      thresholdDays,
      freshnessState: 'missing',
    };
  }

  const parsedVerified = parseIsoDate(record.lastVerifiedAt);
  const parsedRef = parseIsoDate(referenceDate);
  if (!parsedVerified || !parsedRef) {
    return {
      isStale: true,
      isFutureDated: false,
      isInvalidDate: true,
      isMissingDate: false,
      ageDays: null,
      thresholdDays,
      freshnessState: 'invalid',
    };
  }

  const ageDays = diffDaysUtc(record.lastVerifiedAt, referenceDate);
  if (ageDays < 0) {
    return {
      isStale: true,
      isFutureDated: true,
      isInvalidDate: false,
      isMissingDate: false,
      ageDays,
      thresholdDays,
      freshnessState: 'future',
    };
  }

  const isStale = ageDays > thresholdDays;
  return {
    isStale,
    isFutureDated: false,
    isInvalidDate: false,
    isMissingDate: false,
    ageDays,
    thresholdDays,
    freshnessState: isStale ? 'stale' : 'fresh',
  };
}

export function isNoticeExpired(notice, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!notice?.expiryDate) return false;
  const remaining = diffDaysUtc(referenceDate, notice.expiryDate);
  return remaining !== null && remaining < 0;
}

/**
 * Strict status integrity gate:
 * Returns `official_verified` ONLY when the record is verified, carries a safe
 * HTTPS source URL, has a valid non-future verification date inside its freshness
 * threshold, and is NOT superseded, conflicting, incomplete, or unavailable.
 */
export function deriveDisplayStatus(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record || typeof record !== 'object') {
    return {
      status: 'unavailable',
      canPresentAsCurrentVerified: false,
      reasons: ['Record missing'],
      freshness: checkFreshness(null, referenceDate),
    };
  }

  const freshness = checkFreshness(record, referenceDate);
  const reasons = [];
  const safeUrl = safeHttpUrl(record.sourceUrl);

  if (!safeUrl || !safeUrl.startsWith('https://')) {
    reasons.push('Missing or non-HTTPS source URL');
  }
  if (record.verificationStatus === VERIFICATION_STATUSES.SUPERSEDED) {
    reasons.push(
      record.supersededById
        ? `Superseded by ${record.supersededById}`
        : 'Superseded by a newer record'
    );
    return { status: 'superseded', canPresentAsCurrentVerified: false, reasons, freshness };
  }
  if (record.verificationStatus === VERIFICATION_STATUSES.CONFLICTING) {
    reasons.push('Conflicting information across cited sources');
    return { status: 'conflicting', canPresentAsCurrentVerified: false, reasons, freshness };
  }
  if (record.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE) {
    reasons.push('Official source document is currently unavailable');
    return { status: 'unavailable', canPresentAsCurrentVerified: false, reasons, freshness };
  }
  if (record.verificationStatus === VERIFICATION_STATUSES.INCOMPLETE) {
    reasons.push('Required provenance fields are incomplete');
    return { status: 'incomplete', canPresentAsCurrentVerified: false, reasons, freshness };
  }
  if (
    record.verificationStatus === VERIFICATION_STATUSES.NEEDS_VERIFICATION ||
    record.verificationStatus === VERIFICATION_STATUSES.UNVERIFIED
  ) {
    reasons.push('Awaiting verification against official authority source');
    return { status: 'unverified', canPresentAsCurrentVerified: false, reasons, freshness };
  }
  if (freshness.isFutureDated) {
    reasons.push('Verification date is in the future');
    return { status: 'stale', canPresentAsCurrentVerified: false, reasons, freshness };
  }
  if (freshness.isInvalidDate || freshness.isMissingDate) {
    reasons.push('Verification date is missing or invalid');
    return { status: 'incomplete', canPresentAsCurrentVerified: false, reasons, freshness };
  }
  if (freshness.isStale) {
    reasons.push(
      `Last verified ${freshness.ageDays} days ago (threshold: ${freshness.thresholdDays} days)`
    );
    return { status: 'stale', canPresentAsCurrentVerified: false, reasons, freshness };
  }
  if (reasons.length > 0) {
    return { status: 'incomplete', canPresentAsCurrentVerified: false, reasons, freshness };
  }

  return {
    status: 'official_verified',
    canPresentAsCurrentVerified: true,
    reasons: [],
    freshness,
  };
}

export function validateRecord(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.facilityName || typeof record.facilityName !== 'string') {
    errors.push('Missing facilityName.');
  }
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string') {
    errors.push('Missing issuingAuthority.');
  }
  if (!record.jurisdiction || !JURISDICTION_LEVELS.includes(record.jurisdiction.level)) {
    errors.push('Invalid or missing jurisdiction.level.');
  }
  if (!record.jurisdiction?.code) {
    errors.push('Missing jurisdiction.code.');
  }
  const safeUrl = safeHttpUrl(record.sourceUrl);
  if (!safeUrl || !safeUrl.startsWith('https://')) {
    errors.push('sourceUrl must be a valid https:// URL.');
  }
  if (!Object.values(VERIFICATION_STATUSES).includes(record.verificationStatus)) {
    errors.push('Invalid verificationStatus.');
  }
  if (record.publicationDate && !parseIsoDate(record.publicationDate)) {
    errors.push('Invalid publicationDate format (expected YYYY-MM-DD).');
  }
  if (record.effectiveDate && !parseIsoDate(record.effectiveDate)) {
    errors.push('Invalid effectiveDate format (expected YYYY-MM-DD).');
  }
  if (
    record.publicationDate &&
    record.effectiveDate &&
    diffDaysUtc(record.publicationDate, record.effectiveDate) < 0
  ) {
    warnings.push('effectiveDate precedes publicationDate.');
  }

  const freshness = checkFreshness(record, referenceDate);
  if (freshness.isFutureDated) errors.push('lastVerifiedAt cannot be in the future.');
  if (freshness.isInvalidDate) errors.push('Invalid lastVerifiedAt format.');
  if (freshness.isStale) warnings.push('Record exceeds freshness threshold.');

  const pii = detectSensitiveContent(
    `${record.facilityName || ''} ${record.issuingAuthority || ''} ${record.waterAvailability?.supplyWindowNote || ''}`
  );
  if (pii.hasSensitive) {
    errors.push(`Sensitive content detected in record: ${pii.findings.join(', ')}.`);
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Ensures rules/items from different jurisdiction boundaries are never merged
 * silently into one unqualified checklist.
 */
export function checkJurisdictionBoundary(selectedScope, items = []) {
  const scopes = Array.from(
    new Set(
      items
        .map((item) => item?.jurisdictionLevel || item?.jurisdiction?.level)
        .filter(Boolean)
    )
  );
  const matching =
    selectedScope === 'all'
      ? items
      : items.filter(
          (item) =>
            (item?.jurisdictionLevel || item?.jurisdiction?.level) === selectedScope
        );
  const foreign =
    selectedScope === 'all'
      ? []
      : items.filter(
          (item) =>
            (item?.jurisdictionLevel || item?.jurisdiction?.level) !== selectedScope
        );
  const mixed = scopes.length > 1;
  const warnings = [];
  if (mixed && selectedScope === 'all') {
    warnings.push(
      `Showing ${scopes.length} separate jurisdiction boundaries (${scopes.join(', ')}). Never combine rules from different authorities into one unqualified checklist.`
    );
  }
  if (foreign.length > 0) {
    warnings.push(
      `Excluded ${foreign.length} item(s) belonging to a different jurisdiction boundary than "${selectedScope}".`
    );
  }
  return {
    mixed,
    scopes,
    warnings,
    isolated: matching,
    excludedCount: foreign.length,
  };
}

export function buildChecklistForScope(steps = [], selectedScope = 'municipal') {
  const scope =
    selectedScope === 'all' || JURISDICTION_LEVELS.includes(selectedScope)
      ? selectedScope
      : 'municipal';
  const boundary = checkJurisdictionBoundary(scope, steps);
  const groups = {};
  for (const step of boundary.isolated) {
    const level = step.jurisdictionLevel;
    if (!groups[level]) groups[level] = [];
    groups[level].push(step);
  }
  return { scope, boundary, groups, items: boundary.isolated };
}

export function calculateChecklistProgress(steps = [], completedIds = []) {
  const completedSet = new Set(completedIds);
  const total = steps.length;
  const completed = steps.filter((s) => completedSet.has(s.id)).length;
  const requiredSteps = steps.filter((s) => s.requiredEvidence);
  const requiredTotal = requiredSteps.length;
  const requiredCompleted = requiredSteps.filter((s) => completedSet.has(s.id)).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, requiredCompleted, requiredTotal, percent };
}

export function computeDuplicateSignature(report = {}) {
  const recordId = String(report.recordId || '').trim().toLowerCase();
  const wardCode = String(report.wardCode || '').trim().toLowerCase();
  const category = String(report.reportCategory || '').trim().toLowerCase();
  const waterState = String(report.waterState || '').trim().toLowerCase();
  return [recordId, wardCode, category, waterState].join('|');
}

export function validateUserReport(
  input,
  existingReports = [],
  catalogRecords = [],
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const errors = {};
  const warnings = [];

  const recordId = sanitizePlainText(input?.recordId || '', { max: 80, multiline: false });
  const matchedRecord = catalogRecords.find((r) => r.id === recordId) || null;
  if (!matchedRecord) {
    errors.recordId = 'Select a valid facility or reference record from the directory.';
  } else if (matchedRecord.verificationStatus === VERIFICATION_STATUSES.SUPERSEDED) {
    warnings.push(
      `This record is superseded${matchedRecord.supersededById ? ` by ${matchedRecord.supersededById}` : ''}. Consider filing against the active record.`
    );
  }

  const reportCategory = sanitizePlainText(input?.reportCategory || '', {
    max: 50,
    multiline: false,
  });
  if (!VALID_REPORT_CATEGORIES.includes(reportCategory)) {
    errors.reportCategory = 'Choose a valid report category.';
  }

  const waterState = sanitizePlainText(input?.waterState || '', {
    max: 40,
    multiline: false,
  });
  if (!Object.values(WATER_STATES).includes(waterState)) {
    errors.waterState = 'Select an observed water availability state.';
  }

  const summary = sanitizePlainText(input?.summary || '', { max: 500, multiline: true });
  if (summary.length < 12) {
    errors.summary = 'Provide a neutral observation summary of at least 12 characters.';
  }

  const evidenceNote = sanitizePlainText(input?.evidenceNote || '', {
    max: 400,
    multiline: true,
  });

  const observedAt = sanitizePlainText(input?.observedAt || '', {
    max: 20,
    multiline: false,
  });
  const parsedObserved = parseIsoDate(observedAt);
  if (!parsedObserved) {
    errors.observedAt = 'Enter a valid observation date (YYYY-MM-DD).';
  } else if (diffDaysUtc(observedAt, referenceDate) < 0) {
    errors.observedAt = 'Observation date cannot be in the future.';
  }

  const sensitiveCheck = detectSensitiveContent(`${summary}\n${evidenceNote}`);
  if (sensitiveCheck.hasSensitive) {
    errors.privacy = `Sensitive data detected (${sensitiveCheck.findings.join(', ')}). Remove passwords, OTPs, IDs, bank details, phone numbers, emails, or home addresses before saving.`;
  }

  const signature = computeDuplicateSignature({
    recordId,
    wardCode: matchedRecord?.jurisdiction?.code || '',
    reportCategory,
    waterState,
  });

  const duplicateMatches = existingReports.filter(
    (r) =>
      r.duplicateSignature === signature &&
      r.reviewStatus !== REVIEW_ACTIONS.REJECT_DUPLICATE
  );
  if (duplicateMatches.length > 0) {
    warnings.push(
      `Possible duplicate: ${duplicateMatches.length} existing local report(s) match this facility, category, and water state (${duplicateMatches.map((d) => d.id).join(', ')}).`
    );
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
    sensitiveCheck,
    duplicateMatches,
    duplicateSignature: signature,
    matchedRecord,
  };
}

export function buildUserObservationRecord(
  input,
  matchedRecord,
  existingCount = 0,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const sanitizedSummary = sanitizePlainText(input.summary, { max: 500, multiline: true });
  const sanitizedEvidence = sanitizePlainText(input.evidenceNote || '', {
    max: 400,
    multiline: true,
  });
  const sequence = String(existingCount + 1).padStart(3, '0');
  const signature = computeDuplicateSignature({
    recordId: matchedRecord.id,
    wardCode: matchedRecord.jurisdiction.code,
    reportCategory: input.reportCategory,
    waterState: input.waterState,
  });

  return {
    id: `RPT-LOCAL-${sequence}-${sha256HexSync(`${signature}|${referenceDate}|${sequence}`).slice(0, 4).toUpperCase()}`,
    recordId: matchedRecord.id,
    wardCode: matchedRecord.jurisdiction.code,
    jurisdictionLevel: matchedRecord.jurisdiction.level,
    reportCategory: input.reportCategory,
    waterState: input.waterState,
    maintenanceIssue: sanitizePlainText(input.maintenanceIssue || 'none', {
      max: 60,
      multiline: false,
    }),
    summary: sanitizedSummary,
    evidenceNote: sanitizedEvidence,
    observedAt: input.observedAt,
    // Integrity lock: user observations can NEVER become official authority status
    sourceKind: 'user_observation',
    isOfficialStatus: false,
    dataKind: 'user_local_draft',
    reviewStatus: 'pending_review',
    duplicateSignature: signature,
    reviewerNotes: [],
  };
}

export function deriveReviewerPseudonym(actorKey = 'local-reviewer') {
  return `rev-${sha256HexSync(String(actorKey)).slice(0, 8)}`;
}

export function applyReviewDecision({
  report,
  action,
  reviewerNote,
  reviewerRole = 'citizen',
  reviewerKey = 'local-reviewer',
  referenceDate = DEFAULT_REFERENCE_DATE,
  existingHistory = [],
}) {
  if (!REVIEWER_ALLOWED_ROLES.includes(reviewerRole)) {
    return {
      ok: false,
      error: 'Permission denied: reviewer or admin role is required to record review decisions.',
    };
  }
  if (!report || !report.id) {
    return { ok: false, error: 'Report record is missing.' };
  }
  if (!Object.values(REVIEW_ACTIONS).includes(action)) {
    return { ok: false, error: `Unsupported review action: ${action}` };
  }

  const rawNote = typeof reviewerNote === 'string' ? reviewerNote.trim() : '';
  const sensitive = detectSensitiveContent(rawNote);
  if (sensitive.hasSensitive) {
    return {
      ok: false,
      error: `Reviewer note contains sensitive values (${sensitive.findings.join(', ')}). Redact them before saving.`,
    };
  }

  const cleanNote = sanitizePlainText(rawNote, { max: 400, multiline: true });
  if (action !== REVIEW_ACTIONS.APPROVE_FOR_LOG && cleanNote.length < 5) {
    return {
      ok: false,
      error: 'A reviewer note of at least 5 characters is required for this decision.',
    };
  }

  const reviewerId = deriveReviewerPseudonym(reviewerKey);
  const noteEntry = {
    id: `RN-${sha256HexSync(`${report.id}|${action}|${existingHistory.length}`).slice(0, 6)}`,
    reviewerId,
    action,
    note: cleanNote || 'Approved for local observation log (not an official status).',
    at: referenceDate,
  };

  const previousStatus = report.reviewStatus;
  const updatedReport = {
    ...report,
    reviewStatus: action,
    // Strictly preserve non-official boundary even after review approval
    sourceKind: 'user_observation',
    isOfficialStatus: false,
    reviewerNotes: [...(report.reviewerNotes || []), noteEntry],
  };

  const auditEntry = {
    auditId: `AUD-${String(existingHistory.length + 1).padStart(4, '0')}`,
    reportId: report.id,
    recordId: report.recordId,
    previousStatus,
    newStatus: action,
    reviewerId,
    noteSummary: sanitizeLogValue(noteEntry.note),
    at: referenceDate,
  };

  return {
    ok: true,
    updatedReport,
    auditEntry,
    history: [...existingHistory, auditEntry],
  };
}

export function filterCatalogRecords(
  records = [],
  filters = {},
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const query = String(filters.query || '').trim().toLowerCase();
  const level = filters.jurisdictionLevel || 'all';
  const ward = String(filters.ward || '').trim().toLowerCase();
  const waterState = filters.waterState || 'all';
  const statusFilter = filters.status || 'all';
  const verifiedFreshOnly = Boolean(filters.verifiedFreshOnly);
  const accessibilityFilters = Array.isArray(filters.accessibility)
    ? filters.accessibility
    : [];

  return records.filter((record) => {
    const derived = deriveDisplayStatus(record, referenceDate);

    if (level !== 'all' && record.jurisdiction?.level !== level) return false;
    if (ward && !String(record.jurisdiction?.ward || '').toLowerCase().includes(ward)) {
      return false;
    }
    if (waterState !== 'all' && record.waterAvailability?.officialStatus !== waterState) {
      return false;
    }
    if (statusFilter !== 'all' && derived.status !== statusFilter) return false;
    if (verifiedFreshOnly && !derived.canPresentAsCurrentVerified) return false;

    for (const attr of accessibilityFilters) {
      if (record.accessibilityAttributes?.[attr] !== 'confirmed') return false;
    }

    if (query) {
      const haystack = [
        record.id,
        record.facilityName,
        record.issuingAuthority,
        record.jurisdiction?.state,
        record.jurisdiction?.district,
        record.jurisdiction?.municipality,
        record.jurisdiction?.ward,
        record.jurisdiction?.agency,
        record.waterAvailability?.supplyWindowNote,
        ...(record.maintenanceNotices || []).map((n) => n.summary),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export function escapeCsvCell(value) {
  const raw = sanitizeLogValue(value === null || value === undefined ? '' : String(value));
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function formatReportsCsv(reports = []) {
  const header = [
    'Report ID',
    'Record ID',
    'Jurisdiction Level',
    'Ward Code',
    'Category',
    'Observed Water State',
    'Observed Date',
    'Source Kind',
    'Is Official Status',
    'Review Status',
    'Summary',
  ].join(',');

  const rows = reports.map((r) =>
    [
      r.id,
      r.recordId,
      r.jurisdictionLevel,
      r.wardCode,
      r.reportCategory,
      r.waterState,
      r.observedAt,
      'user_observation',
      'false',
      r.reviewStatus,
      r.summary,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function formatSummaryText({
  scopeLabel,
  progress,
  completedStepTitles = [],
  reports = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const lines = [
    'CIVIC HELP SETU — WARD-LEVEL PUBLIC TOILET WATER & MAINTENANCE AUDIT SUMMARY',
    `Generated locally on: ${referenceDate}`,
    `Selected Jurisdiction Boundary: ${scopeLabel}`,
    'NOTICE: Independent civic-information summary. NOT an official government record or submission.',
    '',
    `Checklist Progress: ${progress.completed}/${progress.total} (${progress.percent}%) | Required evidence: ${progress.requiredCompleted}/${progress.requiredTotal}`,
  ];

  if (completedStepTitles.length > 0) {
    lines.push('Completed Steps:');
    completedStepTitles.forEach((t) => lines.push(`  - ${sanitizeLogValue(t)}`));
  }

  lines.push('');
  lines.push(`User-Entered Observations (${reports.length}) — NOT Official Authority Status:`);
  if (reports.length === 0) {
    lines.push('  (None recorded)');
  } else {
    reports.forEach((r) => {
      lines.push(
        `  - [${r.id}] ${r.recordId} | ${r.reportCategory} | water=${r.waterState} | observed=${r.observedAt} | status=${r.reviewStatus} | ${sanitizeLogValue(r.summary)}`
      );
    });
  }

  return lines.join('\n');
}
