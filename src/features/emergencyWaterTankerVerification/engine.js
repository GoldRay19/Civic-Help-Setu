/**
 * @file engine.js
 * @description Pure domain logic for verification-status evaluation, directory
 * filtering, deterministic duplicate-report detection & linking, local report
 * status tracking with audit timelines, safety-claim warning flags, and
 * privacy-safe CSV / JSON / printable exports (#8101).
 */

import {
  computeDuplicateFingerprint,
  maskComplaintReference,
  neutralizeCsvCell,
  scrubPersonalInfo,
  stripForbiddenAndPrivateFields,
} from './privacy.js';
import {
  ALLOWED_STATUS_TRANSITIONS,
  DEFAULT_REFERENCE_DATE,
  DUPLICATE_DATE_WINDOW_DAYS,
  MANDATORY_NON_CERTIFICATION_WARNING,
  MANDATORY_NON_LAB_WARNING,
  PRIVACY_SUPPRESSION_THRESHOLD,
  REPORT_CATEGORIES,
  REPORT_STATUSES,
  REVIEW_DUE_DAYS,
  SCHEMA_VERSION,
  STALE_AFTER_DAYS,
  VERIFICATION_STATUS_LABELS,
  daysBetweenDates,
  detectUnverifiedSafetyClaimText,
  parseStrictCalendarDate,
  safeOfficialUrl,
  validateResidentReportInvariants,
} from './schema.js';

/**
 * Evaluates verification status in fail-safe precedence order:
 * 1. missing_date   — absent or invalid calendar date
 * 2. unavailable    — upstream feed marked unavailable or URL fails allowlist
 * 3. conflicting    — multiple active notices share a conflictGroupId
 * 4. stale          — older than STALE_AFTER_DAYS (90 days)
 * 5. incomplete     — static circular/timetable not attached
 * 6. review_due_soon — 61–90 days old or future clock skew
 * 7. verified       — valid HTTPS official URL checked within 60 days
 */
export function evaluateVerificationStatus(
  record,
  referenceDate = DEFAULT_REFERENCE_DATE,
  conflictGroupCounts = {},
) {
  const safeUrl = safeOfficialUrl(record?.sourceUrl);
  const ageDays = daysBetweenDates(record?.lastVerifiedDate, referenceDate);

  let status = 'verified';
  let reason = `Official source verified ${ageDays ?? 0} day(s) ago against ${referenceDate}.`;
  let suppressLink = false;

  if (!record?.lastVerifiedDate || ageDays === null) {
    status = 'missing_date';
    reason =
      'Verification date is missing or invalid. Treat schedule and point details as unverified until confirmed directly with the issuing authority.';
  } else if (record?.upstreamStatus === 'unavailable' || !safeUrl) {
    status = 'unavailable';
    reason =
      'Upstream source feed is unavailable or failed official HTTPS domain validation. External link is withheld for safety.';
    suppressLink = true;
  } else if (
    record?.conflictGroupId &&
    (conflictGroupCounts[record.conflictGroupId] || 0) > 1
  ) {
    status = 'conflicting';
    reason =
      record?.conflictNote ||
      'Multiple active official updates disagree on timing. All versions are shown side-by-side without guessing a winner.';
  } else if (ageDays > STALE_AFTER_DAYS) {
    status = 'stale';
    reason = `Last verified ${ageDays} day(s) ago (exceeds ${STALE_AFTER_DAYS}-day freshness threshold). Re-verify directly with the issuing authority.`;
  } else if (record?.staticScheduleAttached === false) {
    status = 'incomplete';
    reason =
      'No static ward-level timetable circular is published here. Verify active slots directly on the official portal or helpline.';
  } else if (ageDays < 0) {
    status = 'review_due_soon';
    reason =
      'Verification date lies ahead of the reference clock (clock skew detected). Confirm live publication date directly.';
  } else if (ageDays > REVIEW_DUE_DAYS) {
    status = 'review_due_soon';
    reason = `Last verified ${ageDays} day(s) ago (review recommended after ${REVIEW_DUE_DAYS} days).`;
  }

  let isScheduleExpired = false;
  if (typeof record?.effectiveTo === 'string' && record.effectiveTo.length >= 10) {
    const endDateOnly = record.effectiveTo.slice(0, 10);
    const expiryDiff = daysBetweenDates(endDateOnly, referenceDate);
    if (expiryDiff !== null && expiryDiff > 0) {
      isScheduleExpired = true;
    }
  }

  return {
    status,
    label: VERIFICATION_STATUS_LABELS[status] || status,
    reason,
    ageDays,
    safeUrl: suppressLink ? null : safeUrl,
    suppressLink,
    isScheduleExpired,
    isOfficialFact: status === 'verified' && !isScheduleExpired,
  };
}

function buildConflictCounts(records) {
  const counts = {};
  for (const item of records || []) {
    if (item?.conflictGroupId) {
      counts[item.conflictGroupId] = (counts[item.conflictGroupId] || 0) + 1;
    }
  }
  return counts;
}

export function enrichSchedules(schedules, referenceDate = DEFAULT_REFERENCE_DATE) {
  const conflictCounts = buildConflictCounts(schedules);
  return (schedules || []).map((item) => ({
    ...stripForbiddenAndPrivateFields(item),
    layer: 'official',
    verification: evaluateVerificationStatus(item, referenceDate, conflictCounts),
  }));
}

export function enrichSupplyPoints(points, referenceDate = DEFAULT_REFERENCE_DATE) {
  const conflictCounts = buildConflictCounts(points);
  return (points || []).map((item) => ({
    ...stripForbiddenAndPrivateFields(item),
    layer: 'official',
    verification: evaluateVerificationStatus(item, referenceDate, conflictCounts),
  }));
}

export function enrichAdvisories(advisories, referenceDate = DEFAULT_REFERENCE_DATE) {
  return (advisories || []).map((item) => ({
    ...stripForbiddenAndPrivateFields(item),
    layer: 'official',
    verification: evaluateVerificationStatus(
      { ...item, staticScheduleAttached: true },
      referenceDate,
      {},
    ),
  }));
}

export function filterDirectoryItems(
  items,
  { stateCode = 'ALL', statusFilter = 'ALL', searchText = '' } = {},
) {
  const query = String(searchText || '').trim().toLowerCase();
  return (items || []).filter((item) => {
    const matchesState =
      stateCode === 'ALL' ||
      item.stateCode === 'ALL' ||
      item.stateCode === stateCode;
    if (!matchesState) return false;

    const status = item.verification?.status || '';
    if (statusFilter !== 'ALL' && status !== statusFilter) return false;

    if (!query) return true;
    const haystack = [
      item.title,
      item.name,
      item.issuingAuthority,
      item.authority,
      item.serviceZone,
      item.scheduleSummary,
      item.summary,
      item.authorizationNote,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

function normalizeZone(zone) {
  return String(zone || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Finds deterministic duplicate candidates among existing resident reports.
 * Matches exact fingerprint first, then near-matches sharing stateCode,
 * normalized serviceZone, category, optional targetId, and observedDate within
 * `dateWindowDays` (default 3 days).
 */
export function findDuplicateCandidates(
  candidate,
  existingReports = [],
  { dateWindowDays = DUPLICATE_DATE_WINDOW_DAYS } = {},
) {
  if (!candidate || !existingReports?.length) return [];

  const candidateFingerprint = computeDuplicateFingerprint({
    stateCode: candidate.stateCode,
    serviceZone: candidate.serviceZone,
    targetId: candidate.targetId,
    category: candidate.category,
    observedDate: candidate.observedDate,
  });
  const candidateZone = normalizeZone(candidate.serviceZone);
  const candidateDate = parseStrictCalendarDate(candidate.observedDate);
  const matches = [];

  for (const existing of existingReports) {
    if (!existing || existing.id === candidate.id) continue;

    // Resolve to canonical root when matching against a report already linked.
    const reasons = [];
    let score = 0;

    if (existing.duplicateFingerprint && existing.duplicateFingerprint === candidateFingerprint) {
      reasons.push('Exact match on zone, target schedule/point, category, and date');
      score = 100;
    } else {
      const sameState =
        String(existing.stateCode || '').toUpperCase() ===
        String(candidate.stateCode || '').toUpperCase();
      const sameZone = candidateZone && normalizeZone(existing.serviceZone) === candidateZone;
      const sameCategory = existing.category === candidate.category;
      const sameTarget =
        Boolean(candidate.targetId) &&
        Boolean(existing.targetId) &&
        existing.targetId === candidate.targetId;
      const diff =
        candidateDate && parseStrictCalendarDate(existing.observedDate)
          ? Math.abs(daysBetweenDates(existing.observedDate, candidate.observedDate) ?? 999)
          : 999;

      if (sameState && sameZone && sameCategory && diff <= dateWindowDays) {
        score = sameTarget ? 90 : 75;
        reasons.push(`Same zone and category within ${diff} day(s)`);
        if (sameTarget) reasons.push('Same schedule or supply point');
        if (diff === 0) reasons.push('Same observed date');
      }
    }

    if (score > 0) {
      matches.push({
        reportId: existing.id,
        canonicalId: existing.duplicateOfId || existing.id,
        score,
        matchType: score === 100 ? 'exact_fingerprint' : 'near_match',
        observedDate: existing.observedDate,
        serviceZone: existing.serviceZone,
        category: existing.category,
        status: existing.status,
        reasons,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

function generateReportId(existingReports = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const datePart = String(referenceDate || DEFAULT_REFERENCE_DATE).replace(/-/g, '');
  let maxSeq = 0;
  const prefix = `REP-LOC-${datePart}-`;
  for (const r of existingReports) {
    if (typeof r?.id === 'string' && r.id.startsWith(prefix)) {
      const seq = Number(r.id.slice(prefix.length));
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Resolves the canonical root of a duplicate chain while guarding against cycles.
 */
function resolveCanonicalReportId(targetId, reports = []) {
  const byId = new Map((reports || []).map((r) => [r.id, r]));
  const visited = new Set();
  let current = targetId;
  while (current && !visited.has(current)) {
    visited.add(current);
    const node = byId.get(current);
    if (!node || !node.duplicateOfId) return current;
    current = node.duplicateOfId;
  }
  return null;
}

/**
 * Creates a validated, privacy-scrubbed local resident report.
 * Never certifies water as safe, never sets isLaboratoryResult=true, and
 * optionally links to an existing canonical report as a duplicate.
 */
export function createResidentReport(
  draft,
  existingReports = [],
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    nowIso = null,
    linkToDuplicateId = null,
  } = {},
) {
  const errors = {};
  const stateCode = String(draft?.stateCode || 'DL').trim().toUpperCase();
  const serviceZone = String(draft?.serviceZone || '').trim();
  const targetId = String(draft?.targetId || '').trim();
  const category = String(draft?.category || '').trim();
  const observedDate = String(draft?.observedDate || '').trim();
  const rawSummary = String(draft?.summary || '').trim();
  const rawRef = String(draft?.complaintRef || '').trim();

  if (serviceZone.length < 3) {
    errors.serviceZone = 'Enter a ward or service zone (at least 3 characters).';
  }
  if (!REPORT_CATEGORIES.includes(category)) {
    errors.category = 'Select a valid observation category.';
  }
  if (!parseStrictCalendarDate(observedDate)) {
    errors.observedDate = 'Enter a valid observed date (YYYY-MM-DD).';
  } else {
    const futureDays = daysBetweenDates(observedDate, referenceDate);
    if (futureDays !== null && futureDays < 0) {
      errors.observedDate = 'Observed date cannot be in the future relative to the reference date.';
    }
  }
  if (rawSummary.length < 10) {
    errors.summary = 'Provide a short factual observation (at least 10 characters, no personal details).';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, report: null, duplicates: [], redactions: [] };
  }

  const scrubbedZone = scrubPersonalInfo(serviceZone);
  const scrubbedSummary = scrubPersonalInfo(rawSummary);
  const redactions = Array.from(
    new Set([...scrubbedZone.redactions, ...scrubbedSummary.redactions]),
  );
  const maskedReference = maskComplaintReference(rawRef);
  const unverifiedSafetyClaimDetected = detectUnverifiedSafetyClaimText(
    scrubbedSummary.text,
  );
  const duplicateFingerprint = computeDuplicateFingerprint({
    stateCode,
    serviceZone: scrubbedZone.text,
    targetId,
    category,
    observedDate,
  });

  const duplicateCandidates = findDuplicateCandidates(
    {
      stateCode,
      serviceZone: scrubbedZone.text,
      targetId,
      category,
      observedDate,
    },
    existingReports,
  );

  let resolvedDuplicateId = null;
  if (linkToDuplicateId) {
    const exists = existingReports.some((r) => r.id === linkToDuplicateId);
    if (!exists) {
      return {
        ok: false,
        errors: { duplicate: 'Selected duplicate report was not found.' },
        report: null,
        duplicates: duplicateCandidates,
        redactions,
      };
    }
    resolvedDuplicateId = resolveCanonicalReportId(linkToDuplicateId, existingReports);
  }

  const timestamp = nowIso || `${referenceDate}T12:00:00+05:30`;
  const initialStatus = resolvedDuplicateId ? 'duplicate_linked' : 'submitted_locally';
  const statusHistory = [
    {
      status: 'submitted_locally',
      at: timestamp,
      note: 'Resident observation logged locally (UNVERIFIED — NOT a laboratory result).',
    },
  ];
  if (resolvedDuplicateId) {
    statusHistory.push({
      status: 'duplicate_linked',
      at: timestamp,
      note: `Linked as duplicate of ${resolvedDuplicateId} during intake.`,
    });
  }

  const report = stripForbiddenAndPrivateFields({
    id: generateReportId(existingReports, referenceDate),
    layer: 'citizen_report',
    dataKind: 'local_resident_submission',
    verifiedOfficial: false,
    isLaboratoryResult: false,
    stateCode,
    serviceZone: scrubbedZone.text,
    targetId,
    category,
    observedDate,
    maskedReference,
    summary: scrubbedSummary.text,
    status: initialStatus,
    duplicateOfId: resolvedDuplicateId,
    duplicateFingerprint,
    unverifiedSafetyClaimDetected,
    createdAt: timestamp,
    statusHistory,
  });

  const invariantErrors = validateResidentReportInvariants(report);
  if (invariantErrors.length > 0) {
    return {
      ok: false,
      errors: { invariant: invariantErrors.join(' ') },
      report: null,
      duplicates: duplicateCandidates,
      redactions,
    };
  }

  return {
    ok: true,
    errors: {},
    report,
    duplicates: duplicateCandidates,
    redactions,
  };
}

/**
 * Transitions a resident report to a valid next local tracking status.
 * Strictly blocks any attempt to treat a user report as verified/lab-certified
 * or bypass ALLOWED_STATUS_TRANSITIONS.
 */
export function transitionReportStatus(
  report,
  nextStatus,
  { note = '', complaintRef = '', changedAt = `${DEFAULT_REFERENCE_DATE}T12:30:00+05:30` } = {},
) {
  if (!report || typeof report !== 'object') {
    return { ok: false, error: 'Report record is required.', report: null };
  }
  if (!REPORT_STATUSES.includes(nextStatus)) {
    return {
      ok: false,
      error: `Status "${nextStatus}" is not a valid local tracking status.`,
      report: null,
    };
  }
  if (nextStatus === report.status) {
    return {
      ok: false,
      error: `Report is already in status "${nextStatus}".`,
      report: null,
    };
  }
  const allowed = ALLOWED_STATUS_TRANSITIONS[report.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Transition from "${report.status}" to "${nextStatus}" is not permitted.`,
      report: null,
    };
  }
  if (nextStatus === 'duplicate_linked' && !report.duplicateOfId) {
    return {
      ok: false,
      error:
        'Select a canonical report using "Link as duplicate" before setting status to duplicate_linked.',
      report: null,
    };
  }

  const scrubbedNote = scrubPersonalInfo(note || '').text;
  const maskedRef = complaintRef
    ? maskComplaintReference(complaintRef)
    : report.maskedReference || '';

  const entryNote =
    scrubbedNote ||
    `Resident updated local tracking status to "${nextStatus}" (not live government sync or lab result).`;

  const updated = stripForbiddenAndPrivateFields({
    ...report,
    layer: 'citizen_report',
    verifiedOfficial: false,
    isLaboratoryResult: false,
    status: nextStatus,
    maskedReference: maskedRef,
    duplicateOfId:
      nextStatus === 'duplicate_linked' ? report.duplicateOfId : nextStatus === 'submitted_locally' ? null : report.duplicateOfId,
    unverifiedSafetyClaimDetected:
      Boolean(report.unverifiedSafetyClaimDetected) ||
      detectUnverifiedSafetyClaimText(scrubbedNote),
    statusHistory: [
      ...(Array.isArray(report.statusHistory) ? report.statusHistory : []),
      {
        status: nextStatus,
        at: changedAt,
        note: entryNote,
      },
    ],
  });

  return { ok: true, error: null, report: updated };
}

/**
 * Links an existing report as a duplicate of another canonical report while
 * guarding against self-linking and duplicate chains/cycles.
 */
export function linkReportAsDuplicate(
  reports,
  sourceReportId,
  targetReportId,
  { reason = '', changedAt = `${DEFAULT_REFERENCE_DATE}T12:30:00+05:30` } = {},
) {
  if (!Array.isArray(reports)) {
    return { ok: false, error: 'Reports list is required.', reports };
  }
  if (!sourceReportId || !targetReportId || sourceReportId === targetReportId) {
    return { ok: false, error: 'A report cannot be linked as a duplicate of itself.', reports };
  }
  const source = reports.find((r) => r.id === sourceReportId);
  const target = reports.find((r) => r.id === targetReportId);
  if (!source || !target) {
    return { ok: false, error: 'Both source and target reports must exist.', reports };
  }

  const canonicalId = resolveCanonicalReportId(targetReportId, reports);
  if (!canonicalId || canonicalId === sourceReportId) {
    return {
      ok: false,
      error: 'Linking these reports would create a duplicate cycle.',
      reports,
    };
  }

  const scrubbedReason = scrubPersonalInfo(reason || '').text;
  const updatedSource = stripForbiddenAndPrivateFields({
    ...source,
    layer: 'citizen_report',
    verifiedOfficial: false,
    isLaboratoryResult: false,
    status: 'duplicate_linked',
    duplicateOfId: canonicalId,
    statusHistory: [
      ...(Array.isArray(source.statusHistory) ? source.statusHistory : []),
      {
        status: 'duplicate_linked',
        at: changedAt,
        note:
          scrubbedReason ||
          `Linked as duplicate of canonical report ${canonicalId}.`,
      },
    ],
  });

  return {
    ok: true,
    error: null,
    canonicalId,
    reports: reports.map((r) => (r.id === sourceReportId ? updatedSource : r)),
  };
}

/**
 * Unlinks a report from its duplicate parent and returns it to submitted_locally.
 */
export function unlinkDuplicateReport(
  reports,
  sourceReportId,
  { reason = '', changedAt = `${DEFAULT_REFERENCE_DATE}T12:30:00+05:30` } = {},
) {
  const source = (reports || []).find((r) => r.id === sourceReportId);
  if (!source) {
    return { ok: false, error: 'Report not found.', reports };
  }
  if (!source.duplicateOfId) {
    return { ok: false, error: 'Report is not linked as a duplicate.', reports };
  }

  const prevParent = source.duplicateOfId;
  const scrubbedReason = scrubPersonalInfo(reason || '').text;
  const updated = stripForbiddenAndPrivateFields({
    ...source,
    layer: 'citizen_report',
    verifiedOfficial: false,
    isLaboratoryResult: false,
    status: 'submitted_locally',
    duplicateOfId: null,
    statusHistory: [
      ...(Array.isArray(source.statusHistory) ? source.statusHistory : []),
      {
        status: 'submitted_locally',
        at: changedAt,
        note:
          scrubbedReason ||
          `Unlinked from duplicate group ${prevParent} for independent tracking.`,
      },
    ],
  });

  return {
    ok: true,
    error: null,
    reports: reports.map((r) => (r.id === sourceReportId ? updated : r)),
  };
}

/**
 * Groups reports into canonical clusters showing duplicate counts and explicit
 * small-count suppression flags (< 5) plus immutable non-lab warnings.
 */
export function buildDuplicateClusters(reports = []) {
  const byId = new Map((reports || []).map((r) => [r.id, r]));
  const clusterMap = new Map();

  for (const report of reports || []) {
    const rootId =
      report.duplicateOfId && byId.has(report.duplicateOfId)
        ? resolveCanonicalReportId(report.duplicateOfId, reports) || report.id
        : report.id;

    if (!clusterMap.has(rootId)) {
      const rootRecord = byId.get(rootId) || report;
      clusterMap.set(rootId, {
        canonicalId: rootId,
        layer: 'derived',
        isOfficialFact: false,
        isLaboratoryResult: false,
        stateCode: rootRecord.stateCode,
        serviceZone: rootRecord.serviceZone,
        category: rootRecord.category,
        observedDate: rootRecord.observedDate,
        canonicalStatus: rootRecord.status,
        duplicateIds: [],
        totalReports: 0,
        smallCountSuppressed: true,
        warning: MANDATORY_NON_LAB_WARNING,
      });
    }

    const cluster = clusterMap.get(rootId);
    cluster.totalReports += 1;
    if (report.id !== rootId) {
      cluster.duplicateIds.push(report.id);
    }
    cluster.smallCountSuppressed = cluster.totalReports < PRIVACY_SUPPRESSION_THRESHOLD;
  }

  return Array.from(clusterMap.values()).sort(
    (a, b) => b.totalReports - a.totalReports || a.canonicalId.localeCompare(b.canonicalId),
  );
}

/**
 * Builds a privacy-safe JSON export carrying mandatory warnings and stripped
 * forbidden/private fields.
 */
export function buildJsonExport({
  schedules = [],
  supplyPoints = [],
  reports = [],
  includeReports = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    referenceDate,
    exportedAt: new Date().toISOString(),
    warnings: [MANDATORY_NON_CERTIFICATION_WARNING, MANDATORY_NON_LAB_WARNING],
    officialSchedules: (schedules || []).map((s) =>
      stripForbiddenAndPrivateFields({
        id: s.id,
        layer: 'official',
        issuingAuthority: s.issuingAuthority,
        serviceZone: s.serviceZone,
        title: s.title,
        scheduleUpdatedAt: s.scheduleUpdatedAt,
        verificationStatus: s.verification?.status,
        verificationReason: s.verification?.reason,
        sourceUrl: s.verification?.safeUrl || null,
      }),
    ),
    authorizedSupplyPoints: (supplyPoints || []).map((p) =>
      stripForbiddenAndPrivateFields({
        id: p.id,
        layer: 'official',
        name: p.name,
        issuingAuthority: p.issuingAuthority,
        serviceZone: p.serviceZone,
        scheduleUpdatedAt: p.scheduleUpdatedAt,
        verificationStatus: p.verification?.status,
        sourceUrl: p.verification?.safeUrl || null,
      }),
    ),
    residentReportsIncluded: Boolean(includeReports),
    residentReports: includeReports
      ? (reports || []).map((r) =>
          stripForbiddenAndPrivateFields({
            id: r.id,
            layer: 'citizen_report',
            verifiedOfficial: false,
            isLaboratoryResult: false,
            stateCode: r.stateCode,
            serviceZone: r.serviceZone,
            category: r.category,
            observedDate: r.observedDate,
            maskedReference: r.maskedReference || '',
            status: r.status,
            duplicateOfId: r.duplicateOfId || null,
            summary: r.summary,
          }),
        )
      : [],
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Builds a formula-safe CSV export with mandatory warning header row.
 */
export function buildCsvExport({
  schedules = [],
  reports = [],
  includeReports = false,
}) {
  const rows = [
    [
      'WARNING',
      `${MANDATORY_NON_CERTIFICATION_WARNING} ${MANDATORY_NON_LAB_WARNING}`,
    ].map(neutralizeCsvCell).join(','),
    [
      'layer',
      'id',
      'authority_or_zone',
      'category_or_title',
      'updated_or_observed',
      'verification_or_status',
      'duplicate_of',
      'is_laboratory_result',
      'masked_ref_or_url',
    ].map(neutralizeCsvCell).join(','),
  ];

  for (const s of schedules || []) {
    rows.push(
      [
        'official',
        s.id,
        `${s.issuingAuthority} | ${s.serviceZone}`,
        s.title,
        s.scheduleUpdatedAt || 'missing',
        s.verification?.status || 'unverified',
        '',
        'false',
        s.verification?.safeUrl || 'link_withheld',
      ].map(neutralizeCsvCell).join(','),
    );
  }

  if (includeReports) {
    for (const r of reports || []) {
      rows.push(
        [
          'citizen_report_unverified',
          r.id,
          `${r.stateCode} | ${r.serviceZone}`,
          r.category,
          r.observedDate,
          r.status,
          r.duplicateOfId || '',
          'false',
          r.maskedReference || '',
        ].map(neutralizeCsvCell).join(','),
      );
    }
  }

  return rows.join('\n');
}

/**
 * Builds a concise plain-text printable summary with explicit warnings.
 */
export function buildPrintableSummary({
  schedules = [],
  supplyPoints = [],
  reports = [],
  includeReports = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const lines = [
    'Emergency Domestic Water Tanker Verification Summary (#8101)',
    `Reference Date: ${referenceDate}`,
    `WARNING: ${MANDATORY_NON_CERTIFICATION_WARNING}`,
    `WARNING: ${MANDATORY_NON_LAB_WARNING}`,
    '',
    `Official Schedules (${schedules.length}):`,
    ...schedules.map(
      (s) =>
        `- [${s.verification?.status || 'unverified'}] ${s.title} | Authority: ${s.issuingAuthority} | Zone: ${s.serviceZone} | Updated: ${s.scheduleUpdatedAt || 'Missing'}`,
    ),
    '',
    `Authorized Supply Points (${supplyPoints.length}):`,
    ...supplyPoints.map(
      (p) =>
        `- [${p.verification?.status || 'unverified'}] ${p.name} | Authority: ${p.issuingAuthority} | Zone: ${p.serviceZone}`,
    ),
  ];

  if (includeReports) {
    lines.push('', `Unverified Local Resident Reports (${reports.length}) — NOT Laboratory Results:`);
    for (const r of reports) {
      lines.push(
        `- [${r.status}] ${r.id}${r.duplicateOfId ? ` (duplicate of ${r.duplicateOfId})` : ''} | ${r.serviceZone} | ${r.category} | ${r.observedDate} | Ref: ${r.maskedReference || 'none'}`,
      );
    }
  }

  return lines.join('\n');
}
