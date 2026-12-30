/**
 * Pure domain logic for Public University Disability Accommodation and
 * Accessible Examination Compliance Tracker (#5799).
 */

import {
  AGING_THRESHOLD_DAYS,
  STALE_THRESHOLD_DAYS,
  validateAdminSubmission,
} from './schema.js';
import {
  ACCOMMODATION_LABELS,
  CHECKLIST_ITEMS,
  COMPLIANCE_RECORDS,
  ESCALATION_PATHWAYS,
  TRACKER_META,
  UNIVERSITY_AUTHORITIES,
} from './catalog.js';
import {
  isAllowedOfficialHttpsUrl,
  sanitizeAndRedactText,
  sanitizeExportPayload,
  scanForSensitiveContent,
} from './privacy.js';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function parseReferenceDateMs(referenceDate = TRACKER_META.referenceDate) {
  if (typeof referenceDate === 'number' && Number.isFinite(referenceDate)) return referenceDate;
  const parsed = new Date(
    typeof referenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
      ? `${referenceDate}T12:00:00Z`
      : referenceDate,
  ).getTime();
  return Number.isNaN(parsed) ? Date.parse('2026-12-30T12:00:00Z') : parsed;
}

/**
 * Evaluates source freshness without guessing missing timestamps.
 */
export function evaluateFreshness(lastVerifiedAt, referenceDate = TRACKER_META.referenceDate) {
  if (!lastVerifiedAt) {
    return { status: 'unverified', ageDays: null, isStale: true, needsCheck: true };
  }
  const verifiedMs = new Date(lastVerifiedAt).getTime();
  if (Number.isNaN(verifiedMs)) {
    return { status: 'unverified', ageDays: null, isStale: true, needsCheck: true };
  }
  const refMs = parseReferenceDateMs(referenceDate);
  const ageDays = Math.max(0, Math.floor((refMs - verifiedMs) / MS_PER_DAY));
  if (ageDays > STALE_THRESHOLD_DAYS) {
    return { status: 'stale', ageDays, isStale: true, needsCheck: true };
  }
  if (ageDays > AGING_THRESHOLD_DAYS) {
    return { status: 'aging', ageDays, isStale: false, needsCheck: true };
  }
  return { status: 'fresh', ageDays, isStale: false, needsCheck: false };
}

/**
 * Computes honest completeness percentage based on key published transparency fields.
 * Missing/null fields reduce completeness instead of being estimated.
 */
export function computeRecordCompleteness(record) {
  const checks = [
    Boolean(record.publishedAt),
    Boolean(record.lastVerifiedAt),
    record.requestLeadTimeDays !== null && record.requestLeadTimeDays !== undefined,
    record.compensatoryMinutesPerHour !== null && record.compensatoryMinutesPerHour !== undefined,
    record.grievanceSlaDays !== null && record.grievanceSlaDays !== undefined,
    record.accessibleVenueInventoryPublished === true,
    Array.isArray(record.responsibleOffices) && record.responsibleOffices.some((o) => Boolean(o.portalUrl)),
    Array.isArray(record.sourceDocuments) &&
      record.sourceDocuments.some((d) => d.state === 'current' && isAllowedOfficialHttpsUrl(d.url)),
  ];
  const present = checks.filter(Boolean).length;
  const total = checks.length;
  return {
    present,
    total,
    percent: Math.round((present / total) * 100),
    isIncomplete: present < total || (Array.isArray(record.unavailableFields) && record.unavailableFields.length > 0),
  };
}

/**
 * Enriches a compliance record with derived freshness, completeness, conflict,
 * and StaleDataNotice-compatible verification metadata.
 */
export function enrichRecord(record, referenceDate = TRACKER_META.referenceDate) {
  const freshness = evaluateFreshness(record.lastVerifiedAt, referenceDate);
  const completeness = computeRecordCompleteness(record);
  const hasConflict =
    record.complianceStatus === 'conflicting_notices' ||
    Boolean(record.conflictSummary) ||
    record.baselineComparison?.aligned === false;
  const currentNotice = (record.sourceDocuments || []).find((d) => d.state === 'current') || null;
  const hasSupersededOrWithdrawn = (record.sourceDocuments || []).some(
    (d) => d.state === 'superseded' || d.state === 'withdrawn',
  );
  const authorityMeta = UNIVERSITY_AUTHORITIES.find((a) => a.id === record.authorityId) || null;

  return {
    ...record,
    authorityLabel: authorityMeta ? authorityMeta.label : record.authorityId,
    oversightBody: authorityMeta ? authorityMeta.oversightBody : 'Check official governing statute',
    freshness,
    completeness,
    hasConflict,
    currentNotice,
    hasSupersededOrWithdrawn,
    hasUnverifiedGuidance:
      !currentNotice ||
      currentNotice.state === 'awaiting_verification' ||
      record.complianceStatus === 'data_unavailable',
    // Shape expected by shared src/components/common/StaleDataNotice.jsx
    verification: {
      status: freshness.status === 'fresh' ? 'verified' : freshness.status,
      lastVerifiedAt: record.lastVerifiedAt,
    },
  };
}

/**
 * Extracts dependent jurisdiction facet options strictly honoring authority isolation.
 */
export function getJurisdictionOptions(records, currentFilters = {}) {
  const pool = Array.isArray(records) ? records : [];
  const states = [...new Set(pool.map((r) => r.location?.state).filter(Boolean))].sort();

  const stateScoped =
    currentFilters.state && currentFilters.state !== 'all'
      ? pool.filter((r) => r.location?.state === currentFilters.state)
      : pool;
  const districts = [...new Set(stateScoped.map((r) => r.location?.district).filter(Boolean))].sort();

  const districtScoped =
    currentFilters.district && currentFilters.district !== 'all'
      ? stateScoped.filter((r) => r.location?.district === currentFilters.district)
      : stateScoped;
  const municipalities = [
    ...new Set(districtScoped.map((r) => r.location?.municipality).filter(Boolean)),
  ].sort();

  const authorityIds = [...new Set(districtScoped.map((r) => r.authorityId).filter(Boolean))].sort();
  const authorities = authorityIds.map(
    (id) =>
      UNIVERSITY_AUTHORITIES.find((a) => a.id === id) || {
        id,
        label: id,
        authorityType: 'state_university',
      },
  );

  return { states, districts, municipalities, authorities };
}

/**
 * Filters, searches, and sorts enriched records while surfacing authority-mixing
 * status so UI never silently conflates rules from separate authorities.
 */
export function queryComplianceRecords(
  records,
  filters = {},
  referenceDate = TRACKER_META.referenceDate,
) {
  const enriched = (Array.isArray(records) ? records : []).map((r) => enrichRecord(r, referenceDate));

  const query = sanitizeAndRedactText(filters.query || '', { max: 160, multiline: false }).toLowerCase();
  const {
    state = 'all',
    district = 'all',
    municipality = 'all',
    authorityId = 'all',
    authorityType = 'all',
    complianceStatus = 'all',
    freshness = 'all',
    accommodation = 'all',
    incompleteOnly = false,
    sortBy = 'name_asc',
    page = 1,
    pageSize = 3,
  } = filters;

  const filtered = enriched.filter((rec) => {
    if (state !== 'all' && rec.location?.state !== state) return false;
    if (district !== 'all' && rec.location?.district !== district) return false;
    if (municipality !== 'all' && rec.location?.municipality !== municipality) return false;
    if (authorityId !== 'all' && rec.authorityId !== authorityId) return false;
    if (authorityType !== 'all' && rec.authorityType !== authorityType) return false;
    if (complianceStatus !== 'all' && rec.complianceStatus !== complianceStatus) return false;
    if (freshness !== 'all' && rec.freshness.status !== freshness) return false;
    if (accommodation !== 'all' && !(rec.accommodations || []).includes(accommodation)) return false;
    if (incompleteOnly && !rec.completeness.isIncomplete) return false;

    if (query) {
      const haystack = [
        rec.universityName,
        rec.authorityLabel,
        rec.location?.state,
        rec.location?.district,
        rec.location?.municipality,
        rec.conflictSummary,
        ...(rec.responsibleOffices || []).map((o) => `${o.officeName} ${o.role}`),
        ...(rec.sourceDocuments || []).map((d) => `${d.title} ${d.referenceCode} ${d.summary}`),
        ...(rec.accommodations || []).map((id) => ACCOMMODATION_LABELS[id] || id),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'verified_desc': {
        const aMs = a.lastVerifiedAt ? new Date(a.lastVerifiedAt).getTime() : -1;
        const bMs = b.lastVerifiedAt ? new Date(b.lastVerifiedAt).getTime() : -1;
        return bMs - aMs || a.universityName.localeCompare(b.universityName);
      }
      case 'lead_time_asc': {
        const aDays = a.requestLeadTimeDays ?? Number.POSITIVE_INFINITY;
        const bDays = b.requestLeadTimeDays ?? Number.POSITIVE_INFINITY;
        return aDays - bDays || a.universityName.localeCompare(b.universityName);
      }
      case 'completeness_desc':
        return b.completeness.percent - a.completeness.percent || a.universityName.localeCompare(b.universityName);
      case 'name_asc':
      default:
        return a.universityName.localeCompare(b.universityName);
    }
  });

  const distinctAuthorities = [...new Set(sorted.map((r) => r.authorityId))];
  const authorityGrouped = distinctAuthorities.map((id) => ({
    authorityId: id,
    authorityLabel: UNIVERSITY_AUTHORITIES.find((a) => a.id === id)?.label || id,
    records: sorted.filter((r) => r.authorityId === id),
  }));

  const safePageSize = Math.max(1, Math.min(20, Number(pageSize) || 3));
  const totalPages = Math.max(1, Math.ceil(sorted.length / safePageSize));
  const currentPage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const startIndex = (currentPage - 1) * safePageSize;
  const pageItems = sorted.slice(startIndex, startIndex + safePageSize);

  return {
    total: sorted.length,
    items: pageItems,
    allMatches: sorted,
    authorityGrouped,
    distinctAuthorityCount: distinctAuthorities.length,
    mixesAuthorities: authorityId === 'all' && distinctAuthorities.length > 1,
    page: currentPage,
    pageSize: safePageSize,
    totalPages,
  };
}

/**
 * Deterministic field-by-field comparison between two notice versions.
 */
export function compareNoticeVersions(olderDoc, newerDoc) {
  if (!olderDoc || !newerDoc) return { canCompare: false, diffs: [] };
  const olderTerms = olderDoc.terms || {};
  const newerTerms = newerDoc.terms || {};
  const keys = [...new Set([...Object.keys(olderTerms), ...Object.keys(newerTerms)])];

  const LABELS = {
    leadTimeDays: 'Advance Request Window',
    compensatoryTime: 'Compensatory Time',
    scribeOption: 'Scribe / Reader Rule',
    digitalPaperFormat: 'Accessible Digital Paper Format',
    decisionWindow: 'Written Decision Window',
  };

  const diffs = keys.map((key) => {
    const before = olderTerms[key] ?? 'Unavailable (not published)';
    const after = newerTerms[key] ?? 'Unavailable (not published)';
    return {
      field: key,
      label: LABELS[key] || key,
      before,
      after,
      changed: String(before) !== String(after),
    };
  });

  return {
    canCompare: true,
    olderRef: `${olderDoc.referenceCode} (v${olderDoc.version || '?'})`,
    newerRef: `${newerDoc.referenceCode} (v${newerDoc.version || '?'})`,
    olderState: olderDoc.state,
    newerState: newerDoc.state,
    diffs,
    changedCount: diffs.filter((d) => d.changed).length,
  };
}

/**
 * Validates each step of the 5-step citizen preparation workflow.
 */
export function validateWorkflowStep(step, draft, records = COMPLIANCE_RECORDS) {
  const errors = [];
  const warnings = [];
  const selectedRecord = records.find((r) => r.id === draft.selectedRecordId) || null;

  if (step === 0) {
    if (!selectedRecord) {
      errors.push('Select one university record from the chosen jurisdiction to continue.');
    }
  } else if (step === 1) {
    if (!Array.isArray(draft.neededAccommodations) || draft.neededAccommodations.length === 0) {
      errors.push('Select at least one examination accommodation or support need.');
    }
    const scan = scanForSensitiveContent(draft.examCycleNote || '');
    if (scan.hasSensitiveData) {
      scan.issues.forEach((issue) => {
        errors.push(`Remove sensitive details from your optional note: ${issue.label}.`);
      });
    }
  } else if (step === 2) {
    if (!selectedRecord) {
      errors.push('Return to Step 1 and select a university record.');
    } else {
      const enriched = enrichRecord(selectedRecord);
      if (enriched.freshness.isStale) {
        warnings.push('Selected record is stale or unverified — confirm dates directly with the CoE/EOC.');
      }
      if (enriched.hasConflict) {
        warnings.push('Selected record has a flagged conflict against DEPwD 2018 baseline rules.');
      }
      if (enriched.completeness.isIncomplete) {
        warnings.push('Some official fields are unpublished and shown as unavailable.');
      }
    }
  } else if (step === 3) {
    const missingRequired = CHECKLIST_ITEMS.filter(
      (item) => item.required && !draft.checkedChecklistIds?.[item.id],
    );
    if (missingRequired.length > 0) {
      errors.push(`Complete ${missingRequired.length} required readiness check(s) before final review.`);
    }
  } else if (step === 4) {
    if (!selectedRecord) errors.push('No university record selected.');
    const scan = scanForSensitiveContent(draft.examCycleNote || '');
    if (scan.hasSensitiveData) {
      errors.push('Optional note contains sensitive data; clear it before exporting.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Normalizes text for deterministic duplicate detection in the admin queue.
 */
function normalizeKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokenOverlapScore(a, b) {
  const setA = new Set(normalizeKey(a).split(' ').filter((w) => w.length > 2));
  const setB = new Set(normalizeKey(b).split(' ').filter((w) => w.length > 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared += 1;
  }
  return shared / Math.max(setA.size, setB.size);
}

/**
 * Detects duplicate submissions against both existing compliance records and
 * queued submissions (reference code match or university + notice title overlap).
 */
export function detectDuplicateSubmission(submission, existingRecords = [], queue = []) {
  const refNorm = normalizeKey(submission.referenceCode);
  const uniNorm = normalizeKey(submission.universityName);
  const matches = [];

  for (const rec of existingRecords) {
    for (const doc of rec.sourceDocuments || []) {
      const docRefNorm = normalizeKey(doc.referenceCode);
      const titleSim = tokenOverlapScore(submission.noticeTitle, doc.title);
      if (refNorm && docRefNorm && refNorm === docRefNorm) {
        matches.push({
          source: 'compliance_record',
          id: rec.id,
          reason: `Exact reference code match (${doc.referenceCode}) in ${rec.universityName}.`,
          score: 1,
        });
      } else if (
        uniNorm &&
        normalizeKey(rec.universityName) === uniNorm &&
        titleSim >= 0.65
      ) {
        matches.push({
          source: 'compliance_record',
          id: rec.id,
          reason: `High title similarity with existing notice "${doc.title}" for the same university.`,
          score: Number(titleSim.toFixed(2)),
        });
      }
    }
  }

  for (const item of queue) {
    const itemRefNorm = normalizeKey(item.referenceCode);
    const sameUni = uniNorm && normalizeKey(item.universityName) === uniNorm;
    const titleSim = tokenOverlapScore(submission.noticeTitle, item.noticeTitle);
    if (refNorm && itemRefNorm && refNorm === itemRefNorm) {
      matches.push({
        source: 'review_queue',
        id: item.id,
        reason: `Duplicate reference code already queued (${item.id}).`,
        score: 1,
      });
    } else if (sameUni && titleSim >= 0.65) {
      matches.push({
        source: 'review_queue',
        id: item.id,
        reason: `Similar submission already queued (${item.id}).`,
        score: Number(titleSim.toFixed(2)),
      });
    }
  }

  return {
    isDuplicate: matches.length > 0,
    matches: matches.sort((a, b) => b.score - a.score),
  };
}

export const ROLE_PERMISSIONS = Object.freeze({
  citizen_viewer: {
    label: 'Citizen Viewer (Read-Only)',
    canSubmit: false,
    canReview: false,
    canApprove: false,
  },
  community_contributor: {
    label: 'Community Contributor',
    canSubmit: true,
    canReview: false,
    canApprove: false,
  },
  record_reviewer: {
    label: 'Transparency Record Reviewer',
    canSubmit: true,
    canReview: true,
    canApprove: false,
  },
  authority_steward: {
    label: 'Authority Steward (Final Local Demo Review)',
    canSubmit: true,
    canReview: true,
    canApprove: true,
  },
});

export function submitPublicNoticeUpdate(submission, role, existingRecords, queue) {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms?.canSubmit) {
    return {
      ok: false,
      errors: ['Switch role to Community Contributor, Reviewer, or Authority Steward to submit public notice updates.'],
    };
  }
  const validation = validateAdminSubmission(submission);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }
  const dup = detectDuplicateSubmission(submission, existingRecords, queue);
  const newItem = {
    id: `sub-local-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    universityName: sanitizeAndRedactText(submission.universityName, { max: 160, multiline: false }),
    authorityId: submission.authorityId,
    authorityType: submission.authorityType || 'state_university',
    state: sanitizeAndRedactText(submission.state, { max: 80, multiline: false }),
    district: sanitizeAndRedactText(submission.district, { max: 80, multiline: false }),
    municipality: sanitizeAndRedactText(submission.municipality, { max: 100, multiline: false }),
    officeName: sanitizeAndRedactText(submission.officeName, { max: 140, multiline: false }),
    noticeTitle: sanitizeAndRedactText(submission.noticeTitle, { max: 180, multiline: false }),
    referenceCode: sanitizeAndRedactText(submission.referenceCode, { max: 80, multiline: false }),
    publishedAt: submission.publishedAt || null,
    sourceUrl: submission.sourceUrl?.trim() || null,
    summary: sanitizeAndRedactText(submission.summary, { max: 600 }),
    submittedByRole: role,
    submittedAt: new Date().toISOString(),
    status: dup.isDuplicate ? 'duplicate_flagged' : 'pending_review',
    duplicateWarning: dup.isDuplicate ? dup.matches[0].reason : null,
  };

  return {
    ok: true,
    item: newItem,
    duplicate: dup,
    auditEvent: {
      id: `evt-sub-${Date.now()}`,
      type: 'submission_received',
      occurredAt: newItem.submittedAt,
      actorRole: role,
      sourceAttribution: `${newItem.referenceCode} (local demo submission — not published live)`,
      note: dup.isDuplicate
        ? `Submission queued with duplicate warning: ${dup.matches[0].reason}`
        : 'Submission queued for role-aware review.',
    },
  };
}

export function applyReviewDecision(item, decision, role, rationale = '') {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms?.canReview) {
    return { ok: false, error: 'Your active role does not have permission to review queued notices.' };
  }
  if (decision === 'approve_for_display' && !perms.canApprove) {
    return { ok: false, error: 'Only an Authority Steward can approve a notice for local display preview.' };
  }
  if (!item) {
    return { ok: false, error: 'Submission not found.' };
  }

  const scan = scanForSensitiveContent(rationale);
  if (scan.hasSensitiveData) {
    return { ok: false, error: 'Reviewer rationale blocked: remove personal or sensitive identifiers.' };
  }

  const statusMap = {
    approve_for_display: 'approved_preview_only',
    flag_conflict: 'conflict_flagged',
    request_official_source: 'needs_official_source',
    reject_submission: 'rejected',
  };
  const nextStatus = statusMap[decision];
  if (!nextStatus) {
    return { ok: false, error: 'Unsupported review decision.' };
  }

  const cleanRationale = sanitizeAndRedactText(rationale || '', { max: 300, multiline: false });
  const nowIso = new Date().toISOString();

  return {
    ok: true,
    updatedItem: {
      ...item,
      status: nextStatus,
      reviewedByRole: role,
      reviewedAt: nowIso,
      reviewNote: cleanRationale || 'Decision recorded in local preview queue.',
    },
    auditEvent: {
      id: `evt-rev-${Date.now()}`,
      type: 'review_decision_recorded',
      occurredAt: nowIso,
      actorRole: role,
      sourceAttribution: `${item.referenceCode} (local preview review)`,
      note: `${decision} → ${nextStatus}${cleanRationale ? `: ${cleanRationale}` : ''}`,
    },
  };
}

/**
 * Builds summary metrics and accessible visual bar-chart series.
 */
export function buildSummaryMetrics(records, referenceDate = TRACKER_META.referenceDate) {
  const enriched = (Array.isArray(records) ? records : []).map((r) => enrichRecord(r, referenceDate));
  const statusCounts = {
    published_aligned: 0,
    partially_published: 0,
    conflicting_notices: 0,
    pending_verification: 0,
    data_unavailable: 0,
  };
  const freshnessCounts = { fresh: 0, aging: 0, stale: 0, unverified: 0 };

  let totalCompleteness = 0;
  let supersededOrWithdrawnCount = 0;

  for (const rec of enriched) {
    if (statusCounts[rec.complianceStatus] !== undefined) {
      statusCounts[rec.complianceStatus] += 1;
    }
    freshnessCounts[rec.freshness.status] += 1;
    totalCompleteness += rec.completeness.percent;
    supersededOrWithdrawnCount += (rec.sourceDocuments || []).filter(
      (d) => d.state === 'superseded' || d.state === 'withdrawn',
    ).length;
  }

  const total = enriched.length;
  const averageCompleteness = total > 0 ? Math.round(totalCompleteness / total) : 0;

  return {
    totalRecords: total,
    averageCompleteness,
    supersededOrWithdrawnCount,
    statusSeries: [
      { key: 'published_aligned', label: 'Aligned (Sample)', count: statusCounts.published_aligned, tone: 'ok' },
      { key: 'partially_published', label: 'Partially Published', count: statusCounts.partially_published, tone: 'warn' },
      { key: 'conflicting_notices', label: 'Conflicting Notices', count: statusCounts.conflicting_notices, tone: 'bad' },
      { key: 'data_unavailable', label: 'Data Unavailable', count: statusCounts.data_unavailable, tone: 'muted' },
    ],
    freshnessSeries: [
      { key: 'fresh', label: 'Fresh (≤ 90d)', count: freshnessCounts.fresh, tone: 'ok' },
      { key: 'aging', label: 'Aging (91–180d)', count: freshnessCounts.aging, tone: 'warn' },
      { key: 'stale', label: 'Stale (> 180d)', count: freshnessCounts.stale, tone: 'bad' },
      { key: 'unverified', label: 'Unverified / No Date', count: freshnessCounts.unverified, tone: 'muted' },
    ],
    authorityBreakdown: UNIVERSITY_AUTHORITIES.map((auth) => ({
      id: auth.id,
      label: auth.label,
      count: enriched.filter((r) => r.authorityId === auth.id).length,
    })).filter((row) => row.count > 0),
  };
}

/**
 * Generates a redacted, plain-language citizen brief suitable for download or
 * fillTextPrintWindow(). Never includes personal or sensitive identifiers.
 */
export function buildRedactedCitizenSummary(draft, record, referenceDate = TRACKER_META.referenceDate) {
  const enriched = record ? enrichRecord(record, referenceDate) : null;
  const safeNote = sanitizeAndRedactText(draft.examCycleNote || '', { max: 400 });
  const selectedNeeds = (draft.neededAccommodations || []).map(
    (id) => ACCOMMODATION_LABELS[id] || id,
  );
  const completedChecks = CHECKLIST_ITEMS.filter((c) => draft.checkedChecklistIds?.[c.id]).map(
    (c) => `[x] ${c.label}`,
  );
  const pendingChecks = CHECKLIST_ITEMS.filter((c) => !draft.checkedChecklistIds?.[c.id]).map(
    (c) => `[ ] ${c.label}`,
  );

  const lines = [
    '================================================================',
    'CIVIC HELP SETU — ACCESSIBLE EXAM ACCOMMODATION SUMMARY',
    '[INFO ONLY] Not an official university approval or application.',
    'Submitted to any government/university portal: NO',
    `Generated against reference dataset: ${TRACKER_META.datasetVersion} (${referenceDate})`,
    '================================================================',
    '',
    '1. SELECTED UNIVERSITY & AUTHORITY (ISOLATED)',
    enriched
      ? `University: ${enriched.universityName} (${enriched.dataOrigin})`
      : 'University: Not selected',
    enriched ? `Authority: ${enriched.authorityLabel}` : 'Authority: Not selected',
    enriched
      ? `Location: ${enriched.location.municipality}, ${enriched.location.district}, ${enriched.location.state}`
      : 'Location: Not selected',
    enriched
      ? `Freshness: ${enriched.freshness.status}${enriched.freshness.ageDays !== null ? ` (${enriched.freshness.ageDays} days old)` : ' (no verification date)'}`
      : 'Freshness: Unknown',
    enriched
      ? `Published compensatory time: ${enriched.compensatoryMinutesPerHour ?? 'Unavailable (DEPwD baseline: 20 min/hr)'}`
      : 'Published compensatory time: Unavailable',
    enriched
      ? `Advance request window: ${enriched.requestLeadTimeDays !== null ? `${enriched.requestLeadTimeDays} days` : 'Unavailable (not published)'}`
      : 'Advance request window: Unavailable',
    '',
    '2. REQUESTED ACCOMMODATION TOPICS (NON-MEDICAL)',
    ...(selectedNeeds.length > 0 ? selectedNeeds.map((n) => `- ${n}`) : ['- None selected']),
    '',
    '3. DATA WARNINGS & MISSING FIELDS',
    ...(enriched?.hasConflict ? [`- CONFLICT: ${enriched.conflictSummary}`] : []),
    ...(enriched?.unavailableFields?.length
      ? enriched.unavailableFields.map((f) => `- UNAVAILABLE: ${f}`)
      : ['- No missing-field warnings recorded in sample fixture.']),
    '',
    '4. OPTIONAL NON-SENSITIVE NOTE (REDACTED)',
    safeNote || '(No note entered)',
    '',
    '5. READINESS CHECKLIST',
    ...completedChecks,
    ...pendingChecks,
    '',
    '6. OFFICIAL ESCALATION PATHWAYS',
    ...ESCALATION_PATHWAYS.map((p) => `- ${p.level}: ${p.whoToContact} (${p.officialUrl})`),
    '',
    'PRIVACY REMINDER: Submit disability certificates and confidential',
    'supporting documents ONLY through the university official channel.',
  ];

  return lines.join('\n');
}

export function buildRedactedAuditJson(draft, record, referenceDate = TRACKER_META.referenceDate) {
  const enriched = record ? enrichRecord(record, referenceDate) : null;
  return JSON.stringify(
    sanitizeExportPayload({
      module: TRACKER_META.id,
      schemaVersion: TRACKER_META.schemaVersion,
      datasetVersion: TRACKER_META.datasetVersion,
      generatedReferenceDate: referenceDate,
      submittedToOfficialPortal: false,
      disclaimer: TRACKER_META.disclaimerShort,
      authorityId: enriched?.authorityId || draft.authorityId,
      recordId: enriched?.id || null,
      dataOrigin: enriched?.dataOrigin || null,
      freshness: enriched?.freshness || null,
      hasConflict: enriched?.hasConflict || false,
      unavailableFields: enriched?.unavailableFields || [],
      selectedAccommodations: draft.neededAccommodations || [],
      examCycleNote: sanitizeAndRedactText(draft.examCycleNote || '', { max: 400 }),
      checkedChecklistIds: draft.checkedChecklistIds || {},
    }),
    null,
    2,
  );
}
