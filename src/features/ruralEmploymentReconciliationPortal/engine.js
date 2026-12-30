/**
 * @file engine.js
 * @description Pure domain engine for jurisdiction isolation, faceted search,
 * sorting, pagination, freshness evaluation, auditable event history,
 * versioned notice comparison, role-aware administrative review with duplicate
 * detection, accessible summary metrics, and privacy-safe exports (#5796).
 *
 * Reuses `evaluateSourceFreshness` from `publicEmploymentGuaranteeGuide/engine.js`
 * and privacy/CSV/sanitization helpers from repository shared modules.
 */

import { evaluateSourceFreshness } from '../publicEmploymentGuaranteeGuide/engine.js';
import {
  detectSensitiveData,
  maskReferenceCode,
  redactSensitiveText,
  safeCsvCell,
} from '../publicEmploymentGuaranteeGuide/privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import {
  DEFAULT_REFERENCE_DATE,
  getAllowedNextStatuses,
  isRoleTransitionAllowed,
  parseIsoDate,
  RECORD_TYPES,
  validateOfficialUrl,
  validateWorkflowStep,
} from './schemas.js';
import { NON_OFFICIAL_DISCLAIMER, PRIVACY_NOTICE } from './catalog.js';

const MS_PER_DAY = 86_400_000;

const FRESHNESS_PRIORITY = Object.freeze({
  conflicting: 0,
  unavailable: 1,
  stale: 2,
  incomplete: 3,
  unverified: 4,
  verified: 5,
  superseded: 6,
  withdrawn: 7,
});

const RECORD_TYPE_LABELS = new Map(RECORD_TYPES.map((t) => [t.id, t.label]));

/**
 * Evaluates a reconciliation record's transparent verification/freshness state
 * by delegating date-cycle math to `evaluateSourceFreshness`.
 */
export function evaluateRecordFreshness(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record || typeof record !== 'object') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAttention: true,
    };
  }

  if (record.lifecycleState === 'withdrawn') {
    return {
      status: 'withdrawn',
      label: 'Withdrawn',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAttention: false,
    };
  }

  if (record.lifecycleState === 'superseded') {
    return {
      status: 'superseded',
      label: 'Superseded',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAttention: false,
    };
  }

  if (record.conflictNote) {
    return {
      status: 'conflicting',
      label: 'Conflicting Disclosures',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAttention: true,
    };
  }

  if (record.availability === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAttention: true,
    };
  }

  const mappedQuality = record.lastVerifiedDate
    ? 'complete'
    : 'incomplete';

  const base = evaluateSourceFreshness(
    {
      dataQuality: mappedQuality,
      lastVerifiedDate: record.lastVerifiedDate,
      reviewCycleDays: record.reviewCycleDays || 90,
    },
    referenceDate
  );

  if (base.status === 'outdated' || base.status === 'expired') {
    return {
      status: 'stale',
      label: 'Stale — Re-verification Due',
      daysSinceVerified: base.daysSinceVerified,
      reviewDueDate: base.reviewDueDate,
      needsAttention: true,
    };
  }

  if (base.status === 'incomplete') {
    return {
      status:
        record.dataKind === 'guidance_awaiting_verification'
          ? 'unverified'
          : 'incomplete',
      label:
        record.dataKind === 'guidance_awaiting_verification'
          ? 'Awaiting Official Verification'
          : 'Incomplete Disclosure',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAttention: true,
    };
  }

  return {
    status: 'verified',
    label: 'Source Link Verified',
    daysSinceVerified: base.daysSinceVerified,
    reviewDueDate: base.reviewDueDate,
    needsAttention: false,
  };
}

/**
 * Applies any local admin lifecycle overrides without mutating catalog records.
 */
export function applyLocalOverrides(records = [], localRecordOverrides = {}) {
  const overrideMap = new Map(Object.entries(localRecordOverrides || {}));
  return records.map((record) => {
    const override = overrideMap.get(record.id);
    if (!override) return record;
    return {
      ...record,
      lifecycleState: override.lifecycleState,
      localOverrideNote: override.note || '',
    };
  });
}

/**
 * Strict jurisdiction isolation: enforces non-mixing of records from different
 * authorities unless the user explicitly selects "all" for overview browsing.
 */
export function filterRecordsByJurisdiction(records = [], scope = {}) {
  const stateId = scope.stateId || 'all';
  const district = scope.district || 'all';
  const block = scope.block || 'all';
  const authorityId = scope.authorityId || 'all';
  const strictSingleAuthority = scope.strictSingleAuthority !== false;

  const matched = records.filter((rec) => {
    const j = rec.jurisdiction || {};
    if (stateId !== 'all' && j.stateId !== stateId) return false;
    if (authorityId !== 'all' && j.authorityId !== authorityId) return false;
    if (district !== 'all' && j.district !== district) return false;
    if (block !== 'all' && j.block !== block) return false;
    return true;
  });

  const authorities = [...new Set(matched.map((r) => r.jurisdiction?.authorityId).filter(Boolean))];
  const mixesAuthorities = authorities.length > 1;

  if (strictSingleAuthority && stateId !== 'all' && mixesAuthorities) {
    const primaryAuthority = authorityId !== 'all' ? authorityId : authorities[0];
    return {
      records: matched.filter((r) => r.jurisdiction?.authorityId === primaryAuthority),
      authorityIds: [primaryAuthority],
      mixesAuthorities: false,
      isolationWarning:
        'Cross-authority records were excluded to keep this jurisdiction view isolated to one responsible authority.',
    };
  }

  return {
    records: matched,
    authorityIds: authorities,
    mixesAuthorities,
    isolationWarning: mixesAuthorities
      ? `Showing ${authorities.length} distinct authorities together. Select a State / UT and District before comparing notices or exporting packets so records from different authorities are never mixed.`
      : null,
  };
}

/**
 * Derives cascading dropdown facet options without mixing districts across states.
 */
export function buildJurisdictionFacets(records = [], selectedStateId = 'all', selectedDistrict = 'all') {
  const statesMap = new Map();
  const authoritiesMap = new Map();
  const districts = new Set();
  const blocks = new Set();

  for (const rec of records) {
    const j = rec.jurisdiction;
    if (!j) continue;
    statesMap.set(j.stateId, j.stateName || j.stateId);
    authoritiesMap.set(j.authorityId, j.authorityName || j.authorityId);
    if (selectedStateId === 'all' || j.stateId === selectedStateId) {
      districts.add(j.district);
      if (selectedDistrict === 'all' || j.district === selectedDistrict) {
        blocks.add(j.block);
      }
    }
  }

  return {
    states: [...statesMap.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    authorities: [...authoritiesMap.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    districts: [...districts].sort((a, b) => a.localeCompare(b)),
    blocks: [...blocks].sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * Searches, filters by facets, annotates freshness, and sorts records.
 */
export function searchReconciliationRecords(
  records = [],
  filters = {},
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const query = String(filters.query || '').trim().toLowerCase();
  const recordType = filters.recordType || 'all';
  const lifecycleState = filters.lifecycleState || 'all';
  const verificationFilter = filters.verificationState || 'all';
  const completeness = filters.completeness || 'all';
  const sortBy = filters.sortBy || 'freshness_priority';

  const scoped = filterRecordsByJurisdiction(records, {
    stateId: filters.stateId || 'all',
    authorityId: filters.authorityId || 'all',
    district: filters.district || 'all',
    block: filters.block || 'all',
    strictSingleAuthority: filters.strictSingleAuthority !== false,
  });

  const enriched = scoped.records
    .map((record) => ({
      ...record,
      freshness: evaluateRecordFreshness(record, referenceDate),
      isIncomplete:
        record.availability !== 'published' ||
        (Array.isArray(record.missingFields) && record.missingFields.length > 0),
    }))
    .filter((rec) => {
      if (recordType !== 'all' && rec.recordType !== recordType) return false;
      if (lifecycleState !== 'all' && rec.lifecycleState !== lifecycleState) return false;
      if (verificationFilter !== 'all' && rec.freshness.status !== verificationFilter) return false;
      if (completeness === 'complete' && rec.isIncomplete) return false;
      if (completeness === 'incomplete' && !rec.isIncomplete) return false;
      if (!query) return true;
      const haystack = [
        rec.title,
        rec.referenceCode,
        rec.summary,
        rec.jurisdiction?.stateName,
        rec.jurisdiction?.district,
        rec.jurisdiction?.block,
        rec.jurisdiction?.gramPanchayat,
        rec.jurisdiction?.authorityName,
        rec.responsibleOffice?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });

  const priorityMap = new Map(Object.entries(FRESHNESS_PRIORITY));

  enriched.sort((a, b) => {
    if (sortBy === 'title_asc') {
      return a.title.localeCompare(b.title);
    }
    if (sortBy === 'last_verified_desc') {
      const da = a.lastVerifiedDate || '';
      const db = b.lastVerifiedDate || '';
      if (da !== db) return db.localeCompare(da);
      return a.title.localeCompare(b.title);
    }
    if (sortBy === 'publication_desc') {
      const pa = a.publicationDate || '';
      const pb = b.publicationDate || '';
      if (pa !== pb) return pb.localeCompare(pa);
      return a.title.localeCompare(b.title);
    }
    const fa = priorityMap.get(a.freshness.status) ?? 99;
    const fb = priorityMap.get(b.freshness.status) ?? 99;
    if (fa !== fb) return fa - fb;
    return a.title.localeCompare(b.title);
  });

  return {
    items: enriched,
    authorityIds: scoped.authorityIds,
    mixesAuthorities: scoped.mixesAuthorities,
    isolationWarning: scoped.isolationWarning,
  };
}

/**
 * Paginates an array safely with clamped page bounds.
 */
export function paginateItems(items = [], page = 1, pageSize = 4) {
  const safeSize = Math.max(1, Math.min(50, Math.floor(Number(pageSize) || 4)));
  const totalItems = Array.isArray(items) ? items.length : 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const currentPage = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
  const startIndex = (currentPage - 1) * safeSize;
  return {
    pageItems: items.slice(startIndex, startIndex + safeSize),
    currentPage,
    totalPages,
    totalItems,
    pageSize: safeSize,
    startItem: totalItems === 0 ? 0 : startIndex + 1,
    endItem: Math.min(totalItems, startIndex + safeSize),
  };
}

/**
 * Builds a chronologically sorted, provenance-tagged audit timeline.
 * Guarantees `isLiveGovStatus` is always false.
 */
export function buildAuditTimeline(events = []) {
  return [...(Array.isArray(events) ? events : [])]
    .map((ev) => ({
      ...ev,
      isLiveGovStatus: false,
      summary: redactSensitiveText(ev.summary || '', { max: 400, multiline: true }),
    }))
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
}

/**
 * Compares two versions of an official document/notice field by field.
 */
export function compareDocumentVersions(doc, fromVersionLabel, toVersionLabel) {
  if (!doc || !Array.isArray(doc.versions) || doc.versions.length === 0) {
    return { ok: false, error: 'Document has no versions to compare.', diffs: [] };
  }
  const fromVer = doc.versions.find((v) => v.version === fromVersionLabel) || doc.versions[0];
  const toVer =
    doc.versions.find((v) => v.version === toVersionLabel) ||
    doc.versions[doc.versions.length - 1];

  const fields = [
    { key: 'publicationDate', label: 'Publication Date' },
    { key: 'effectiveDate', label: 'Effective Date' },
    { key: 'lastVerifiedDate', label: 'Last Verified Date' },
    { key: 'summary', label: 'Plain-Language Summary' },
    { key: 'annualGuaranteeDays', label: 'Annual Guarantee Reference' },
    { key: 'wagePaymentWindow', label: 'Wage Payment Window' },
    { key: 'delayCompensationRule', label: 'Delay Compensation Note' },
    { key: 'statusTag', label: 'Version Status' },
    { key: 'changeNote', label: 'Change Note' },
  ];

  const diffs = fields.map(({ key, label }) => {
    const rawBefore = new Map(Object.entries(fromVer)).get(key);
    const rawAfter = new Map(Object.entries(toVer)).get(key);
    const before = rawBefore === null || rawBefore === undefined || rawBefore === '' ? 'Unavailable' : String(rawBefore);
    const after = rawAfter === null || rawAfter === undefined || rawAfter === '' ? 'Unavailable' : String(rawAfter);
    const changeType =
      before === after
        ? 'unchanged'
        : before === 'Unavailable'
          ? 'added'
          : after === 'Unavailable'
            ? 'removed'
            : 'changed';
    return { key, label, before, after, changeType };
  });

  return {
    ok: true,
    documentId: doc.id,
    documentTitle: doc.title,
    fromVersion: fromVer.version,
    toVersion: toVer.version,
    lifecycleState: doc.lifecycleState,
    supersededById: doc.supersededById || null,
    withdrawnReason: doc.withdrawnReason || null,
    diffs,
    changedCount: diffs.filter((d) => d.changeType !== 'unchanged').length,
  };
}

/**
 * Computes factual elapsed calendar days ONLY — never fabricates rupee entitlements.
 */
export function computeWorkflowDayGaps(values = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const demand = parseIsoDate(values.demandDate || '');
  const alloc = parseIsoDate(values.allocationDate || '');
  const closure = parseIsoDate(values.musterClosureDate || '');
  const wageCheck = parseIsoDate(values.wageCheckDate || '');
  const today = parseIsoDate(referenceDate);

  const demandEnd = alloc || today;
  const demandElapsedDays =
    demand && demandEnd ? Math.max(0, Math.floor((demandEnd.getTime() - demand.getTime()) / MS_PER_DAY)) : null;

  const wageEnd = wageCheck || today;
  const musterElapsedDays =
    closure && wageEnd ? Math.max(0, Math.floor((wageEnd.getTime() - closure.getTime()) / MS_PER_DAY)) : null;

  const recorded = values.daysWorkedRecorded === '' ? null : Number(values.daysWorkedRecorded);
  const claimed = values.daysWorkedClaimed === '' ? null : Number(values.daysWorkedClaimed);
  const attendanceGapDays =
    Number.isFinite(recorded) && Number.isFinite(claimed) && values.daysWorkedRecorded !== '' && values.daysWorkedClaimed !== ''
      ? Math.round((claimed - recorded) * 100) / 100
      : null;

  return {
    demandElapsedDays,
    demandPast15Days: demandElapsedDays !== null ? demandElapsedDays > 15 : false,
    musterElapsedDays,
    musterPast15Days: musterElapsedDays !== null ? musterElapsedDays > 15 : false,
    attendanceGapDays,
    hasAttendanceDiscrepancy: attendanceGapDays !== null && attendanceGapDays !== 0,
    entitlementNotice:
      'Factual calendar-day differences only. Civic Help Setu does not calculate binding rupee wages, unemployment allowance, or delay compensation. Confirm exact entitlements directly with the Block Programme Officer.',
  };
}

function normalizeTokenSet(text = '') {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((tok) => tok.length >= 3)
  );
}

/**
 * Detects potential duplicate public-notice submissions against both existing
 * records and staged admin review submissions.
 */
export function detectDuplicateSubmissions(candidate = {}, existingRecords = [], existingSubmissions = []) {
  const cState = String(candidate.stateId || '').trim().toLowerCase();
  const cDistrict = String(candidate.district || '').trim().toLowerCase();
  const cRef = String(candidate.referenceCode || '').trim().toLowerCase();
  const cTitleTokens = normalizeTokenSet(candidate.title || '');
  const cType = String(candidate.recordType || '').trim();

  const pool = [
    ...existingRecords.map((r) => ({
      source: 'catalog',
      id: r.id,
      title: r.title,
      stateId: r.jurisdiction?.stateId || '',
      district: r.jurisdiction?.district || '',
      recordType: r.recordType,
      referenceCode: r.referenceCode || '',
    })),
    ...existingSubmissions.map((s) => ({
      source: 'submission',
      id: s.id,
      title: s.title,
      stateId: s.stateId || '',
      district: s.district || '',
      recordType: s.recordType,
      referenceCode: s.referenceCode || '',
    })),
  ];

  const matches = [];
  for (const item of pool) {
    const matchedFields = [];
    let score = 0;

    if (cRef && item.referenceCode && cRef === item.referenceCode.trim().toLowerCase()) {
      score += 0.65;
      matchedFields.push('referenceCode');
    }
    if (cState && item.stateId.toLowerCase() === cState) {
      score += 0.15;
      matchedFields.push('stateId');
    }
    if (cDistrict && item.district.toLowerCase() === cDistrict) {
      score += 0.15;
      matchedFields.push('district');
    }
    if (cType && item.recordType === cType) {
      score += 0.1;
      matchedFields.push('recordType');
    }

    const iTokens = normalizeTokenSet(item.title);
    if (cTitleTokens.size > 0 && iTokens.size > 0) {
      let overlap = 0;
      for (const tok of cTitleTokens) {
        if (iTokens.has(tok)) overlap += 1;
      }
      const union = new Set([...cTitleTokens, ...iTokens]).size;
      const jaccard = union > 0 ? overlap / union : 0;
      if (jaccard >= 0.4) {
        score += Math.min(0.45, jaccard * 0.5);
        matchedFields.push('titleSimilarity');
      }
    }

    const boundedScore = Math.min(1, Math.round(score * 100) / 100);
    if (
      matchedFields.includes('referenceCode') ||
      (matchedFields.includes('stateId') &&
        matchedFields.includes('district') &&
        matchedFields.includes('titleSimilarity')) ||
      boundedScore >= 0.65
    ) {
      matches.push({
        targetId: item.id,
        source: item.source,
        title: item.title,
        score: boundedScore,
        matchedFields,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

/**
 * Validates a public-information update submission before staging locally.
 */
export function validateAdminSubmission(input = {}, existingRecords = [], existingSubmissions = []) {
  const errors = {};
  const title = sanitizePlainText(input.title || '', { max: 180, multiline: false });
  const stateId = sanitizePlainText(input.stateId || '', { max: 48, multiline: false });
  const district = sanitizePlainText(input.district || '', { max: 80, multiline: false });
  const authorityId = sanitizePlainText(input.authorityId || '', { max: 64, multiline: false });
  const recordType = sanitizePlainText(input.recordType || '', { max: 40, multiline: false });
  const referenceCode = sanitizePlainText(input.referenceCode || '', { max: 60, multiline: false });
  const summary = sanitizePlainText(input.summary || '', { max: 600, multiline: true });
  const sourceUrlRaw = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  const publicationDate = typeof input.publicationDate === 'string' ? input.publicationDate.trim() : '';

  if (title.length < 8) errors.title = 'Enter a descriptive notice title (at least 8 characters).';
  if (!stateId) errors.stateId = 'Select the State / UT authority jurisdiction.';
  if (!district) errors.district = 'Enter the district or general coverage area.';
  if (!authorityId) errors.authorityId = 'Select the responsible authority.';
  if (!RECORD_TYPE_LABELS.has(recordType)) errors.recordType = 'Select a valid record category.';
  if (summary.length < 20) errors.summary = 'Provide a plain-language summary (at least 20 characters).';

  if (sourceUrlRaw && !validateOfficialUrl(sourceUrlRaw)) {
    errors.sourceUrl = 'Only HTTPS URLs on allowlisted official .gov.in or .nic.in domains are accepted.';
  }
  if (publicationDate && !parseIsoDate(publicationDate)) {
    errors.publicationDate = 'Use YYYY-MM-DD for publication date, or leave blank if unavailable.';
  }

  const combinedText = `${title} ${district} ${referenceCode} ${summary}`;
  const sensitiveHits = detectSensitiveData(combinedText);
  if (sensitiveHits.length > 0) {
    errors.privacy = `Remove sensitive personal data before submitting: ${sensitiveHits.map((h) => h.label).join(', ')}.`;
  }

  const duplicates = detectDuplicateSubmissions(
    { title, stateId, district, recordType, referenceCode },
    existingRecords,
    existingSubmissions
  );

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    duplicates,
    cleaned: {
      title,
      stateId,
      district,
      authorityId,
      recordType,
      referenceCode: referenceCode || '',
      sourceUrl: sourceUrlRaw ? validateOfficialUrl(sourceUrlRaw) : null,
      publicationDate: publicationDate || null,
      summary,
    },
  };
}

/**
 * Transitions a staged administrative submission if permitted by the active role.
 */
export function transitionSubmissionStatus({
  submission,
  roleId,
  nextStatus,
  note = '',
  timestamp = new Date().toISOString(),
}) {
  if (!submission) {
    return { ok: false, error: 'Submission not found.' };
  }
  if (!isRoleTransitionAllowed(roleId, submission.status, nextStatus)) {
    const allowed = getAllowedNextStatuses(roleId, submission.status);
    return {
      ok: false,
      error: `Role "${roleId}" cannot move a submission from "${submission.status}" to "${nextStatus}". Allowed: ${allowed.length ? allowed.join(', ') : 'none'}.`,
    };
  }
  const cleanNote = redactSensitiveText(note, { max: 300, multiline: true });
  const updated = {
    ...submission,
    status: nextStatus,
    events: [
      ...(submission.events || []),
      {
        eventId: `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp,
        sourceType: 'reviewer_action',
        sourceRef: `Local ${roleId} review action`,
        actorRole: roleId === 'admin' ? 'State Portal Admin (Local)' : roleId === 'reviewer' ? 'District Reviewer (Local)' : 'Citizen Contributor',
        statusLabel: `Status → ${nextStatus.replace(/_/g, ' ')}`,
        summary: cleanNote || `Transitioned from ${submission.status} to ${nextStatus} locally.`,
        isLiveGovStatus: false,
      },
    ],
  };
  return { ok: true, submission: updated };
}

/**
 * Computes grounded summary counts for accessible visual charts.
 * Unavailable fields are counted separately and NEVER estimated as zero.
 */
export function computeSummaryMetrics(records = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const freshnessCounts = new Map([
    ['verified', 0],
    ['stale', 0],
    ['unverified', 0],
    ['incomplete', 0],
    ['conflicting', 0],
    ['unavailable', 0],
    ['superseded', 0],
    ['withdrawn', 0],
  ]);
  const typeCounts = new Map(RECORD_TYPES.map((t) => [t.id, 0]));
  const lifecycleCounts = new Map([
    ['active', 0],
    ['superseded', 0],
    ['withdrawn', 0],
  ]);

  let publishedCount = 0;
  let incompleteCount = 0;
  let unavailableCount = 0;
  let missingDatesCount = 0;

  for (const rec of records) {
    const freshness = evaluateRecordFreshness(rec, referenceDate);
    freshnessCounts.set(freshness.status, (freshnessCounts.get(freshness.status) || 0) + 1);
    typeCounts.set(rec.recordType, (typeCounts.get(rec.recordType) || 0) + 1);
    lifecycleCounts.set(rec.lifecycleState, (lifecycleCounts.get(rec.lifecycleState) || 0) + 1);

    if (rec.availability === 'published') publishedCount += 1;
    else if (rec.availability === 'unavailable') unavailableCount += 1;
    else incompleteCount += 1;

    if (!rec.lastVerifiedDate) missingDatesCount += 1;
  }

  return {
    total: records.length,
    publishedCount,
    incompleteCount,
    unavailableCount,
    missingDatesCount,
    byFreshness: [...freshnessCounts.entries()].map(([key, count]) => ({ key, count })),
    byType: [...typeCounts.entries()].map(([key, count]) => ({
      key,
      label: RECORD_TYPE_LABELS.get(key) || key,
      count,
    })),
    byLifecycle: [...lifecycleCounts.entries()].map(([key, count]) => ({ key, count })),
  };
}

/**
 * Generates a privacy-minimized, plain-text citizen preparation packet.
 */
export function buildWorkflowPacketText(values = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const gaps = computeWorkflowDayGaps(values, referenceDate);
  const validation = validateWorkflowStep('all', values, referenceDate);
  const maskedDemand = values.demandRefLabel ? maskReferenceCode(values.demandRefLabel, 4) : 'Not provided';
  const maskedMr = values.musterRefLabel ? maskReferenceCode(values.musterRefLabel, 4) : 'Not provided';
  const safeNotes = redactSensitiveText(values.notes || '', { max: 1200, multiline: true });

  const lines = [
    'STATE RURAL EMPLOYMENT WORK DEMAND, MUSTER ROLL & WAGE DELAY PREPARATION PACKET',
    'Issue: #5796 | Generated locally for personal preparation only (not an official application)',
    `Reference Date: ${referenceDate}`,
    '',
    '1. JURISDICTION',
    `- State / UT ID: ${values.stateId || 'Unavailable'}`,
    `- District: ${redactSensitiveText(values.district || '', { max: 80, multiline: false }) || 'Not provided'}`,
    `- Block / Local Body: ${redactSensitiveText(values.block || '', { max: 80, multiline: false }) || 'Not provided'}`,
    `- Gram Panchayat: ${redactSensitiveText(values.gramPanchayat || '', { max: 100, multiline: false }) || 'Not provided'}`,
    `- Reconciliation Track: ${RECORD_TYPE_LABELS.get(values.recordType) || values.recordType || 'Not selected'}`,
    '',
    '2. WORK DEMAND FACTS (CITIZEN-ENTERED)',
    `- Demand Submission Date: ${values.demandDate || 'Unavailable'}`,
    `- Work Allocation Date: ${values.allocationDate || 'Not yet recorded'}`,
    `- Days Demanded: ${values.daysDemanded || 'Not provided'}`,
    `- Masked Demand Reference: ${maskedDemand}`,
    `- Calendar Days Elapsed (demand → allocation/reference date): ${gaps.demandElapsedDays !== null ? `${gaps.demandElapsedDays} day(s)` : 'Unavailable'}`,
    '',
    '3. MUSTER ROLL & WAGE OBSERVATIONS (CITIZEN-ENTERED)',
    `- Muster-Roll Closure Date: ${values.musterClosureDate || 'Unavailable'}`,
    `- Wage Check / Credit Date: ${values.wageCheckDate || 'Not yet recorded'}`,
    `- Masked Muster Reference: ${maskedMr}`,
    `- Days Worked (Recorded on e-MR): ${values.daysWorkedRecorded || 'Unavailable'}`,
    `- Days Worked (Observed / Claimed): ${values.daysWorkedClaimed || 'Unavailable'}`,
    `- Observed Wage Status: ${values.wageStatusObserved || 'unknown'}`,
    `- Calendar Days Elapsed (closure → check/reference date): ${gaps.musterElapsedDays !== null ? `${gaps.musterElapsedDays} day(s)` : 'Unavailable'}`,
    '',
    '4. VALIDATION CHECK',
    validation.valid
      ? '- All required draft fields pass basic validation.'
      : `- Remaining items to check: ${Object.values(validation.errors).join(' | ')}`,
    '',
    '5. PERSONAL NOTES (REDACTED)',
    safeNotes || '(No notes recorded)',
    '',
    'SAFEGUARDS & DISCLAIMERS',
    `- ${NON_OFFICIAL_DISCLAIMER}`,
    `- ${gaps.entitlementNotice}`,
    `- ${PRIVACY_NOTICE}`,
  ];

  return lines.join('\n');
}

/**
 * Generates a formula-safe CSV of filtered reconciliation records.
 */
export function buildRecordsCsv(records = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const header = [
    'Record ID',
    'Title',
    'Record Type',
    'State',
    'District',
    'Block',
    'Authority',
    'Lifecycle State',
    'Freshness Status',
    'Publication Date',
    'Last Verified Date',
    'Availability',
    'Missing Fields',
    'Official Source URL',
  ];
  const rows = records.map((rec) => {
    const freshness = evaluateRecordFreshness(rec, referenceDate);
    return [
      rec.id,
      rec.title,
      rec.recordType,
      rec.jurisdiction?.stateName || '',
      rec.jurisdiction?.district || '',
      rec.jurisdiction?.block || '',
      rec.jurisdiction?.authorityName || '',
      rec.lifecycleState,
      freshness.status,
      rec.publicationDate || 'Unavailable',
      rec.lastVerifiedDate || 'Unavailable',
      rec.availability,
      (rec.missingFields || []).join('; ') || 'None noted',
      rec.sourceUrl || 'Unavailable',
    ];
  });
  return [header, ...rows].map((row) => row.map((cell) => safeCsvCell(cell)).join(',')).join('\n');
}

/**
 * Triggers a safe browser Blob download without sending data anywhere.
 */
export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return false;
  }
  const safeName = String(filename || 'reconciliation-summary.txt').replace(/[^a-zA-Z0-9._-]/g, '_');
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}
