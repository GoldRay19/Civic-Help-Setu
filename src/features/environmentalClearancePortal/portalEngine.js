import {
  ALLOWED_AUTHORITY_HOSTS,
  FRESHNESS_THRESHOLDS,
  PORTAL_REFERENCE_DATE,
} from './catalog.js';
import { isSafeOfficialUrl, sanitizeClearanceRecord } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

export function parseIsoDateUtc(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr.trim())) {
    return null;
  }
  const [year, month, day] = dateStr.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function daysBetweenIso(earlierIso, laterIso) {
  const start = parseIsoDateUtc(earlierIso);
  const end = parseIsoDateUtc(laterIso);
  if (!start || !end) return null;
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

/**
 * Parses structured condition references such as:
 * "EC-DEMO-MH-2024-0192 | Vol I | Sec 3.1 | Cond 4"
 */
export function parseConditionReference(rawRef) {
  if (typeof rawRef !== 'string' || !rawRef.trim()) {
    return {
      isValid: false,
      raw: '',
      clearanceId: null,
      volume: null,
      section: null,
      item: null,
    };
  }
  const parts = rawRef
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return {
      isValid: false,
      raw: rawRef.trim(),
      clearanceId: null,
      volume: null,
      section: null,
      item: null,
    };
  }

  return {
    isValid: parts.length >= 2,
    raw: rawRef.trim(),
    clearanceId: parts[0] || null,
    volume: parts[1] || null,
    section: parts[2] || null,
    item: parts[3] || null,
  };
}

/**
 * Validates explicit provenance, URL safety, date ordering, and editorial separation.
 */
export function validateClearanceRecord(record, options = {}) {
  const errors = [];
  const warnings = [];
  const allowedHosts = options.allowedHosts || ALLOWED_AUTHORITY_HOSTS;

  if (!record || typeof record !== 'object') {
    return { isValid: false, errors: ['Record must be an object.'], warnings };
  }
  if (!record.id) errors.push('Missing record id.');
  if (!record.projectName) errors.push('Missing projectName.');
  if (!record.jurisdiction) errors.push('Missing explicit jurisdiction.');
  if (!record.authority) errors.push('Missing authority.');

  if (!isSafeOfficialUrl(record.sourceUrl, allowedHosts)) {
    errors.push('sourceUrl must be HTTPS and belong to an allowed official host.');
  }

  for (const field of ['approvalDate', 'effectiveDate', 'publicationDate', 'lastVerifiedDate']) {
    const val = record[field];
    if (val !== null && val !== undefined && !parseIsoDateUtc(val)) {
      errors.push(`${field} must be an ISO YYYY-MM-DD date or null.`);
    }
  }

  if (record.approvalDate && record.effectiveDate) {
    const delta = daysBetweenIso(record.approvalDate, record.effectiveDate);
    if (delta !== null && delta < 0) {
      warnings.push('effectiveDate is earlier than approvalDate; verify amendment history.');
    }
  }

  if (Array.isArray(record.conditions)) {
    for (const cond of record.conditions) {
      if ('plainLanguageSummary' in cond || 'editorialExplanation' in cond) {
        errors.push(
          `Condition ${cond.conditionId || '(unknown)'} embeds editorial text inside source record.`,
        );
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

export function sanitizeCatalogRecords(records = []) {
  return records.map(sanitizeClearanceRecord).filter(Boolean);
}

/**
 * Evaluates verification freshness at exact day boundaries:
 * - 0..90 days: fresh
 * - 91..180 days: aging
 * - >180 days: stale
 * - future/invalid/null: unknown
 */
export function evaluateVerificationFreshness(
  lastVerifiedDate,
  referenceDate = PORTAL_REFERENCE_DATE,
) {
  const ageDays = daysBetweenIso(lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'unknown',
      ageDays: null,
      label: 'Verification date unavailable',
      isStale: true,
    };
  }
  if (ageDays > FRESHNESS_THRESHOLDS.staleDays) {
    return {
      status: 'stale',
      ageDays,
      label: `Stale (${ageDays} days since last verification)`,
      isStale: true,
    };
  }
  if (ageDays > FRESHNESS_THRESHOLDS.agingDays) {
    return {
      status: 'aging',
      ageDays,
      label: `Aging (${ageDays} days since last verification)`,
      isStale: false,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    label: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago`,
    isStale: false,
  };
}

export function normalizeProjectName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\(illustrative\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Detects duplicate or overlapping project names so users never merge distinct approvals.
 */
export function detectDuplicateProjectNames(records = []) {
  const groups = new Map();
  for (const record of records) {
    const key = normalizeProjectName(record.projectName);
    if (!key) continue;
    const list = groups.get(key) || [];
    list.push({
      id: record.id,
      projectName: record.projectName,
      authority: record.authority,
      state: record.state,
      approvalDate: record.approvalDate,
    });
    groups.set(key, list);
  }

  return Array.from(groups.entries())
    .filter(([, list]) => list.length > 1)
    .map(([normalizedName, entries]) => ({ normalizedName, entries }));
}

export function getFilterOptions(records = []) {
  const authorities = new Set();
  const states = new Set();
  const statuses = new Set();
  for (const rec of records) {
    if (rec.authority) authorities.add(rec.authority);
    if (rec.state) states.add(rec.state);
    if (rec.status) statuses.add(rec.status);
  }
  return {
    authorities: Array.from(authorities).sort(),
    states: Array.from(states).sort(),
    statuses: Array.from(statuses).sort(),
  };
}

export function filterClearanceRecords(records = [], filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  const authority = filters.authority || 'all';
  const state = filters.state || 'all';
  const theme = filters.theme || 'all';
  const recordKind = filters.recordKind || 'all';
  const status = filters.status || 'all';
  const freshness = filters.freshness || 'all';
  const includeDemos = filters.includeDemos !== false;
  const fromDate = filters.fromDate || '';
  const toDate = filters.toDate || '';
  const referenceDate = filters.referenceDate || PORTAL_REFERENCE_DATE;

  const filtered = records.filter((rec) => {
    if (!includeDemos && rec.isIllustrativeDemo) return false;
    if (authority !== 'all' && rec.authority !== authority) return false;
    if (state !== 'all' && rec.state !== state) return false;
    if (status !== 'all' && rec.status !== status) return false;

    if (freshness !== 'all') {
      const f = evaluateVerificationFreshness(rec.lastVerifiedDate, referenceDate);
      if (f.status !== freshness) return false;
    }

    if (fromDate && parseIsoDateUtc(fromDate)) {
      if (!rec.approvalDate || rec.approvalDate < fromDate) return false;
    }
    if (toDate && parseIsoDateUtc(toDate)) {
      if (!rec.approvalDate || rec.approvalDate > toDate) return false;
    }

    if (theme !== 'all') {
      const hasTheme = (rec.conditions || []).some(
        (c) => Array.isArray(c.themes) && c.themes.includes(theme),
      );
      if (!hasTheme) return false;
    }

    if (recordKind !== 'all') {
      const hasKind = (rec.conditions || []).some((c) => c.recordKind === recordKind);
      if (!hasKind) return false;
    }

    if (query) {
      const haystack = [
        rec.id,
        rec.projectName,
        rec.projectCode,
        rec.authority,
        rec.jurisdiction,
        rec.state,
        rec.district,
        rec.locationLabel,
        rec.sector,
        ...(rec.conditions || []).map((c) => `${c.reference} ${c.originalWording}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const sortBy = filters.sortBy || 'approvalDateDesc';
  return [...filtered].sort((a, b) => {
    if (sortBy === 'projectNameAsc') {
      return a.projectName.localeCompare(b.projectName);
    }
    if (sortBy === 'approvalDateAsc') {
      return String(a.approvalDate || '9999-99-99').localeCompare(
        String(b.approvalDate || '9999-99-99'),
      );
    }
    if (sortBy === 'lastVerifiedDesc') {
      return String(b.lastVerifiedDate || '').localeCompare(String(a.lastVerifiedDate || ''));
    }
    return String(b.approvalDate || '').localeCompare(String(a.approvalDate || ''));
  });
}

export function filterConditions(conditions = [], filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  const theme = filters.theme || 'all';
  const recordKind = filters.recordKind || 'all';
  const volumeId = filters.volumeId || 'all';
  const scheduleOnly = Boolean(filters.scheduleOnly);

  return conditions.filter((cond) => {
    if (theme !== 'all' && !(cond.themes || []).includes(theme)) return false;
    if (recordKind !== 'all' && cond.recordKind !== recordKind) return false;
    if (volumeId !== 'all' && cond.volumeId !== volumeId) return false;
    if (scheduleOnly && !cond.reportingFrequencyRaw && !cond.dueDatesRaw) return false;
    if (query) {
      const hay = `${cond.reference || ''} ${cond.originalWording || ''} ${cond.pageRef || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

export function buildRevisionChain(record) {
  const revisions = Array.isArray(record?.revisions) ? record.revisions : [];
  const sorted = [...revisions].sort((a, b) => {
    const dateA = a.effectiveDate || a.publicationDate || '9999-99-99';
    const dateB = b.effectiveDate || b.publicationDate || '9999-99-99';
    return dateA.localeCompare(dateB);
  });

  return {
    isSuperseded: record?.status === 'superseded' || Boolean(record?.supersededById),
    supersededById: record?.supersededById || null,
    supersedesId: record?.supersedesId || null,
    entries: sorted,
  };
}

/**
 * Flags missing report periods ONLY when official reporting frequency and due dates
 * are explicitly stated. Explicitly avoids implying a legal violation.
 */
export function evaluateMissingReportPeriods(
  record,
  referenceDate = PORTAL_REFERENCE_DATE,
) {
  const schedule = record?.reportingSchedule;
  if (!schedule || !schedule.isStated || !Array.isArray(schedule.expectedPeriods)) {
    return {
      status: 'not_stated',
      frequencyLabel: null,
      dueDatesRaw: null,
      missingPeriods: [],
      submittedPeriods: [],
      upcomingPeriods: [],
      disclaimer:
        'Reporting frequency and due dates are not stated in the indexed official excerpt, so no missing period is inferred.',
    };
  }

  const submittedMap = new Map(
    (record.complianceSubmissions || []).map((s) => [s.periodId, s]),
  );

  const missingPeriods = [];
  const submittedPeriods = [];
  const upcomingPeriods = [];

  for (const period of schedule.expectedPeriods) {
    const submission = submittedMap.get(period.periodId);
    if (submission) {
      submittedPeriods.push({ ...period, submittedDate: submission.submittedDate, volumeId: submission.volumeId });
      continue;
    }
    const daysPastDue = daysBetweenIso(period.dueDate, referenceDate);
    if (daysPastDue !== null && daysPastDue > 0) {
      missingPeriods.push({
        ...period,
        daysSinceDueDate: daysPastDue,
        neutralStatus:
          'Not located in indexed filings — does not establish non-compliance or a violation.',
      });
    } else {
      upcomingPeriods.push({ ...period, daysUntilDue: daysPastDue !== null ? Math.abs(daysPastDue) : null });
    }
  }

  return {
    status: missingPeriods.length > 0 ? 'missing_located' : 'complete_or_upcoming',
    frequencyLabel: schedule.frequencyLabel,
    dueDatesRaw: schedule.dueDatesRaw,
    missingPeriods,
    submittedPeriods,
    upcomingPeriods,
    disclaimer:
      'Missing-period flags only indicate that a filing was not located in this index. They never establish legal non-compliance or a violation.',
  };
}

/**
 * Resolves the editorial plain-language explanation for a source condition.
 * Strictly requires editorial approval before publishing as a reviewed summary.
 */
export function getPublishableExplanation(
  conditionId,
  explanations = [],
  editorialDecisions = {},
) {
  const base = explanations.find((e) => e.sourceConditionId === conditionId) || null;
  if (!base) {
    return {
      hasExplanation: false,
      isPublished: false,
      reviewStatus: 'none',
      summary: null,
      reviewerRole: null,
      reviewedDate: null,
      gateMessage: 'No editorial plain-language explanation has been drafted for this condition yet.',
    };
  }

  const override = editorialDecisions?.[base.explanationId];
  const effectiveStatus = override?.reviewStatus || base.reviewStatus;
  const effectiveReviewerRole = override?.reviewerRole || base.reviewerRole;
  const effectiveReviewedDate = override?.reviewedDate || base.reviewedDate;

  if (effectiveStatus === 'approved' && effectiveReviewerRole && effectiveReviewedDate) {
    return {
      hasExplanation: true,
      isPublished: true,
      explanationId: base.explanationId,
      reviewStatus: 'approved',
      summary: base.plainLanguageSummary,
      editorialNote: base.editorialNote,
      reviewerRole: effectiveReviewerRole,
      reviewedDate: effectiveReviewedDate,
      gateMessage: null,
    };
  }

  return {
    hasExplanation: true,
    isPublished: false,
    explanationId: base.explanationId,
    reviewStatus: effectiveStatus,
    summary: null,
    editorialNote: base.editorialNote,
    reviewerRole: effectiveReviewerRole || null,
    reviewedDate: effectiveReviewedDate || null,
    gateMessage:
      effectiveStatus === 'rejected'
        ? 'Draft explanation was rejected during editorial review and is withheld from public display.'
        : 'Withheld pending editorial review. Refer to the original official wording until approved by a reviewer.',
  };
}

export function assessOcrStatus(volume) {
  const ocr = volume?.ocr;
  if (!ocr) {
    return { band: 'unknown', label: 'OCR status unknown', requiresManualReview: true, score: null };
  }
  if (!ocr.isScanned) {
    return { band: 'native', label: 'Born-digital text', requiresManualReview: false, score: ocr.confidenceScore ?? null };
  }
  const score = ocr.confidenceScore;
  if (typeof score !== 'number' || Number.isNaN(score)) {
    return { band: 'unknown', label: 'Scanned — confidence unmeasured', requiresManualReview: true, score: null };
  }
  if (score >= 90) {
    return { band: 'high', label: `High OCR confidence (${score}%)`, requiresManualReview: false, score };
  }
  if (score >= 70) {
    return { band: 'medium', label: `Medium OCR confidence (${score}%) — spot-check`, requiresManualReview: true, score };
  }
  return { band: 'low', label: `Low OCR confidence (${score}%) — manual review needed`, requiresManualReview: true, score };
}

export function summarizeLinkHealth(record, reportedLinks = []) {
  const volumes = Array.isArray(record?.volumes) ? record.volumes : [];
  const counts = { ok: 0, broken: 0, timeout: 0, unverified: 0, total: volumes.length };
  const affectedVolumes = [];

  for (const vol of volumes) {
    const userReported = reportedLinks.some(
      (r) => r.clearanceId === record.id && r.volumeId === vol.volumeId,
    );
    const status = userReported ? 'broken' : vol.linkStatus?.status || 'unverified';
    if (status === 'ok') counts.ok += 1;
    else if (status === 'broken') counts.broken += 1;
    else if (status === 'timeout') counts.timeout += 1;
    else counts.unverified += 1;

    if (status !== 'ok') {
      affectedVolumes.push({
        volumeId: vol.volumeId,
        label: vol.label,
        status,
        httpStatus: vol.linkStatus?.httpStatus ?? null,
        note: userReported
          ? 'Flagged by reader in local workspace — awaiting maintainer check.'
          : vol.linkStatus?.note || 'Link health not yet verified.',
      });
    }
  }

  return {
    counts,
    hasIssues: counts.broken > 0 || counts.timeout > 0,
    affectedVolumes,
  };
}

export function neutralizeCsvCell(value) {
  const raw = String(value ?? '');
  const trimmed = raw.replace(/\r?\n/g, ' ');
  const prefixed = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${prefixed.replaceAll('"', '""')}"`;
}

export function buildCitationExport(record, format = 'text', options = {}) {
  const safe = sanitizeClearanceRecord(record);
  if (!safe) return '';
  const accessedDate = options.accessedDate || PORTAL_REFERENCE_DATE;
  const citeKey = safe.id.replace(/[^a-zA-Z0-9]/g, '_');
  const title = `${safe.projectName} (${safe.id})`;
  const url = safe.safeSourceUrl || 'URL unavailable / withheld';
  const volumesText = (safe.volumes || []).map((v) => v.label).join('; ');
  const year = safe.approvalDate ? safe.approvalDate.slice(0, 4) : 'n.d.';

  if (format === 'bibtex') {
    return [
      `@techreport{${citeKey},`,
      `  title = {${title}},`,
      `  institution = {${safe.authority}},`,
      `  year = {${year}},`,
      `  number = {${safe.id}},`,
      `  address = {${safe.jurisdiction}},`,
      `  url = {${url}},`,
      `  note = {Provenance: ${safe.provenanceType}; Last verified: ${safe.lastVerifiedDate || 'unknown'}; Accessed: ${accessedDate}; Coordinates: ${safe.safeCoordinates.displayLabel}}`,
      `}`,
    ].join('\n');
  }

  if (format === 'ris') {
    return [
      'TY  - RPRT',
      `TI  - ${title}`,
      `AU  - ${safe.authority}`,
      `PY  - ${year}`,
      `CY  - ${safe.jurisdiction}`,
      `UR  - ${url}`,
      `N1  - Provenance: ${safe.provenanceType}; Last verified: ${safe.lastVerifiedDate || 'unknown'}; Volumes: ${volumesText || 'none'}; Coordinates: ${safe.safeCoordinates.displayLabel}`,
      'ER  - ',
    ].join('\n');
  }

  if (format === 'json') {
    return JSON.stringify(
      {
        id: safe.id,
        projectName: safe.projectName,
        authority: safe.authority,
        jurisdiction: safe.jurisdiction,
        provenanceType: safe.provenanceType,
        isIllustrativeDemo: safe.isIllustrativeDemo,
        status: safe.status,
        approvalDate: safe.approvalDate,
        effectiveDate: safe.effectiveDate,
        publicationDate: safe.publicationDate,
        lastVerifiedDate: safe.lastVerifiedDate,
        sourceUrl: safe.safeSourceUrl,
        coordinates: safe.safeCoordinates,
        volumes: (safe.volumes || []).map((v) => ({
          volumeId: v.volumeId,
          label: v.label,
          publicationDate: v.publicationDate,
          linkStatus: v.linkStatus?.status || 'unverified',
        })),
        accessedDate,
      },
      null,
      2,
    );
  }

  return [
    `${safe.authority}. (${year}). ${title}.`,
    `Jurisdiction: ${safe.jurisdiction}. Status: ${safe.status}.`,
    `Approval date: ${safe.approvalDate || 'Not stated'}. Effective date: ${safe.effectiveDate || 'Not stated'}. Publication date: ${safe.publicationDate || 'Not stated'}. Last verified: ${safe.lastVerifiedDate || 'Unknown'}.`,
    `Location (safe): ${safe.safeCoordinates.displayLabel}.`,
    `Volumes: ${volumesText || 'None indexed'}.`,
    `Source URL: ${url} (accessed ${accessedDate}).`,
    `Provenance: ${safe.isIllustrativeDemo ? 'Illustrative workflow demo — verify official orders directly.' : 'Official public portal reference.'}`,
  ].join('\n');
}

export function extractReportCsv(records = []) {
  const header = [
    'ID',
    'Project Name',
    'Authority',
    'Jurisdiction',
    'Status',
    'Approval Date',
    'Effective Date',
    'Publication Date',
    'Last Verified Date',
    'Provenance',
    'Location (Generalized)',
    'Source URL',
  ];
  const rows = records.map((rec) => {
    const safe = sanitizeClearanceRecord(rec);
    return [
      safe.id,
      safe.projectName,
      safe.authority,
      safe.jurisdiction,
      safe.status,
      safe.approvalDate || '',
      safe.effectiveDate || '',
      safe.publicationDate || '',
      safe.lastVerifiedDate || '',
      safe.provenanceType,
      safe.safeCoordinates.displayLabel,
      safe.safeSourceUrl || '',
    ]
      .map(neutralizeCsvCell)
      .join(',');
  });
  return [header.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}
