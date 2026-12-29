/**
 * @file navigatorEngine.js
 * @description Pure domain logic for Consumer Commission E-Filing Readiness and
 * Case Defect Rectification Navigator (#6077).
 *
 * Reuses statutory pecuniary/fee/limitation arithmetic directly from:
 * - `src/data/recordWorkspaces/consumer-commission-filing.js` (#3162)
 * - `src/services/recordWorkspaceService.js`
 *
 * Zero fabricated official status, deadlines, fees, or approvals.
 */

import {
  addYears,
  commissionFor,
  FEE_TABLE_FROM,
  feeFor,
  limitVersionOn,
  NEAR_LIMIT_SHARE,
} from '../../data/recordWorkspaces/consumer-commission-filing.js';
import {
  daysBetween,
  formatMoney,
  isIsoDay,
  parseMoney,
} from '../../services/recordWorkspaceService.js';
import {
  AUTHORITY_LEVELS,
  DEFAULT_REFERENCE_DATE,
  DEFECT_CATEGORIES,
  DEFECT_STATUS_FLOW,
  JURISDICTION_BOUNDARIES,
  NAVIGATOR_SCHEMA_VERSION,
  NON_AUTHORITY_DISCLAIMER,
} from './catalog.js';
import {
  createAuditEntry,
  csvEscape,
  detectSensitiveInput,
  maskReference,
  redactText,
  sanitizeUrl,
} from './privacy.js';

export const FRESHNESS_AGING_DAYS = 90;
export const FRESHNESS_STALE_DAYS = 180;

const VALID_LEVEL_IDS = new Set(AUTHORITY_LEVELS.map((l) => l.id));
const VALID_DEFECT_CATEGORY_IDS = new Set(DEFECT_CATEGORIES.map((c) => c.id));
const VALID_DEFECT_STATUS_IDS = new Set(DEFECT_STATUS_FLOW.map((s) => s.id));
const VALID_VERIFICATION_STATUSES = new Set([
  'verified',
  'needs_review',
  'unverified',
  'superseded',
  'conflicting',
  'rejected',
]);
const VALID_AVAILABILITY_STATUSES = new Set(['available', 'limited', 'unavailable']);

const LEVEL_NAMES = {
  district: 'District Consumer Commission (DCDRC)',
  state: 'State Consumer Commission (SCDRC)',
  national: 'National Consumer Commission (NCDRC)',
};

function normText(value = '') {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normUrlKey(url = '') {
  const clean = sanitizeUrl(url);
  if (!clean) return '';
  return clean.replace(/\/+$/, '').toLowerCase();
}

/**
 * Evaluates source freshness deterministically against `referenceDate`.
 */
export function evaluateSourceFreshness(source = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const lastVerified = String(source.lastVerified || '').trim();
  if (!lastVerified) {
    return {
      state: 'unknown',
      ageDays: null,
      message: 'No last-verified date recorded.',
    };
  }
  if (!isIsoDay(lastVerified) || !isIsoDay(referenceDate)) {
    return {
      state: 'invalid',
      ageDays: null,
      message: 'Invalid verification or reference date.',
    };
  }
  const ageDays = daysBetween(lastVerified, referenceDate);
  if (ageDays < -1) {
    return {
      state: 'invalid',
      ageDays,
      message: `Verification date (${lastVerified}) is in the future relative to ${referenceDate}.`,
    };
  }
  if (ageDays > FRESHNESS_STALE_DAYS) {
    return {
      state: 'stale',
      ageDays,
      message: `Stale: last verified ${ageDays} days ago (threshold ${FRESHNESS_STALE_DAYS} days).`,
    };
  }
  if (ageDays > FRESHNESS_AGING_DAYS) {
    return {
      state: 'aging',
      ageDays,
      message: `Aging: last verified ${ageDays} days ago (re-check advised after ${FRESHNESS_AGING_DAYS} days).`,
    };
  }
  return {
    state: 'fresh',
    ageDays: Math.max(0, ageDays),
    message: `Verified ${Math.max(0, ageDays)} day(s) before ${referenceDate}.`,
  };
}

/**
 * Detects duplicate sources by normalized HTTPS URL (when non-empty and different
 * titles still share identical notice, or exact URL+level) or normalized title +
 * authority + jurisdiction.
 */
export function detectDuplicateSources(candidate = {}, existingSources = [], ignoreId = '') {
  const candTitle = normText(candidate.title);
  const candAuth = normText(candidate.issuingAuthority);
  const candLevel = normText(candidate.jurisdictionLevel);
  const candScope = normText(candidate.jurisdictionScope);
  const candUrl = normUrlKey(candidate.sourceUrl);

  const duplicates = [];
  for (const existing of existingSources) {
    if (ignoreId && existing.id === ignoreId) continue;
    const exTitle = normText(existing.title);
    const exAuth = normText(existing.issuingAuthority);
    const exLevel = normText(existing.jurisdictionLevel);
    const exScope = normText(existing.jurisdictionScope);
    const exUrl = normUrlKey(existing.sourceUrl);

    const sameIdentity =
      candTitle &&
      candTitle === exTitle &&
      candAuth === exAuth &&
      candLevel === exLevel &&
      (!candScope || !exScope || candScope === exScope);

    const sameUrlAndTitle = candUrl && candUrl === exUrl && candTitle && candTitle === exTitle;
    const sameUrlSameLevel =
      candUrl && candUrl === exUrl && candLevel && candLevel === exLevel && candAuth === exAuth;

    if (sameIdentity || sameUrlAndTitle || sameUrlSameLevel) {
      duplicates.push({
        id: existing.id,
        title: existing.title,
        reason: sameIdentity ? 'Same title, authority, and jurisdiction' : 'Same URL, authority, and jurisdiction level',
      });
    }
  }
  return duplicates;
}

/**
 * Finds active conflict pairs (e.g. legacy e-Daakhil vs e-Jagriti, or explicit
 * `conflictFlag === true`, or two verified non-superseded records with different
 * guidance in the same level marked conflicting).
 */
export function detectSourceConflicts(sources = []) {
  const conflicts = [];
  for (const src of sources) {
    if (src.conflictFlag || src.verificationStatus === 'conflicting') {
      conflicts.push({
        id: src.id,
        title: src.title,
        jurisdictionLevel: src.jurisdictionLevel,
        supersededBy: src.supersededBy || '',
        note:
          src.conflictNote ||
          'Flagged as conflicting. Confirm the active official notice before relying on it.',
      });
    }
  }
  return conflicts;
}

/**
 * Checks whether a source record is missing core provenance metadata.
 */
export function isSourceIncomplete(source = {}) {
  const missing = [];
  if (!normText(source.title)) missing.push('title');
  if (!normText(source.issuingAuthority)) missing.push('issuingAuthority');
  if (!VALID_LEVEL_IDS.has(source.jurisdictionLevel)) missing.push('jurisdictionLevel');
  if (!normText(source.jurisdictionScope)) missing.push('jurisdictionScope');
  if (!sanitizeUrl(source.sourceUrl)) missing.push('sourceUrl');
  if (!source.lastVerified || !isIsoDay(source.lastVerified)) missing.push('lastVerified');
  return missing;
}

/**
 * Returns all review/status flags for a source record. Never hides stale,
 * conflicting, superseded, unavailable, or incomplete states.
 */
export function detectSourceFlags(source = {}, allSources = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const flags = [];
  if (source.verificationStatus === 'superseded' || source.supersededBy) {
    flags.push('superseded');
  }
  if (source.conflictFlag || source.verificationStatus === 'conflicting') {
    flags.push('conflicting');
  }
  if (isSourceIncomplete(source).length > 0) {
    flags.push('incomplete');
  }
  if (source.availabilityStatus === 'unavailable') {
    flags.push('unavailable');
  }
  const freshness = evaluateSourceFreshness(source, referenceDate);
  if (freshness.state === 'stale' || freshness.state === 'invalid') {
    flags.push('stale');
  } else if (freshness.state === 'aging') {
    flags.push('aging');
  }
  if (source.verificationStatus === 'unverified' || source.verificationStatus === 'needs_review') {
    flags.push('unverified');
  }
  if (source.isSyntheticExample) {
    flags.push('synthetic_example');
  }
  if (allSources.length > 0) {
    const dupes = detectDuplicateSources(source, allSources, source.id);
    if (dupes.length > 0) flags.push('duplicate');
  }
  return Array.from(new Set(flags));
}

/**
 * Role permissions (explicitly a local client-side workflow guard, NOT server auth).
 */
export function getRolePermissions(role = 'resident') {
  const isReviewer = role === 'reviewer';
  return Object.freeze({
    role: isReviewer ? 'reviewer' : 'resident',
    canView: true,
    canAddUserNote: true,
    canEditDraftSources: isReviewer,
    canApproveOrFlagSources: isReviewer,
    canPublishAmendment: isReviewer,
    isClientSideOnlyGuard: true,
  });
}

/**
 * Validates a new or edited official source record.
 */
export function validateSourceRecord(
  input = {},
  existingSources = [],
  { referenceDate = DEFAULT_REFERENCE_DATE, editingId = '' } = {}
) {
  const errors = [];
  const warnings = [];

  const title = String(input.title || '').trim();
  const issuingAuthority = String(input.issuingAuthority || '').trim();
  const jurisdictionLevel = String(input.jurisdictionLevel || '').trim();
  const jurisdictionScope = String(input.jurisdictionScope || '').trim();
  const rawUrl = String(input.sourceUrl || '').trim();
  const publishedDate = String(input.publishedDate || '').trim();
  const effectiveDate = String(input.effectiveDate || '').trim();
  const lastVerified = String(input.lastVerified || '').trim();
  const verificationStatus = String(input.verificationStatus || 'unverified').trim();
  const availabilityStatus = String(input.availabilityStatus || 'available').trim();
  const scopeSummary = String(input.scopeSummary || '').trim();
  const reviewerNotes = String(input.reviewerNotes || '').trim();
  const conflictNote = String(input.conflictNote || '').trim();

  if (title.length < 4) errors.push('Provide a clear source title (at least 4 characters).');
  if (issuingAuthority.length < 3) errors.push('Provide the issuing authority name.');
  if (!VALID_LEVEL_IDS.has(jurisdictionLevel)) errors.push('Choose a valid jurisdiction level.');
  if (jurisdictionScope.length < 3) errors.push('Specify the jurisdiction scope (e.g., State/UT or India).');

  if (!rawUrl) {
    errors.push('Provide an authoritative https:// source URL.');
  } else {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:') {
        errors.push('Source URL must use https://.');
      } else if (!/(^|\.)(gov\.in|nic\.in)$/i.test(parsed.hostname)) {
        warnings.push('Source URL is outside .gov.in / .nic.in — keep status unverified until authority confirms it.');
      }
    } catch {
      errors.push('Enter a valid URL (e.g., https://e-jagriti.gov.in/).');
    }
  }

  if (publishedDate && !isIsoDay(publishedDate)) {
    errors.push('Publication date must be a real YYYY-MM-DD date.');
  }
  if (effectiveDate && !isIsoDay(effectiveDate)) {
    errors.push('Effective date must be a real YYYY-MM-DD date.');
  }
  if (publishedDate && effectiveDate && isIsoDay(publishedDate) && isIsoDay(effectiveDate)) {
    if (effectiveDate < publishedDate) {
      errors.push('Effective date cannot be earlier than publication date.');
    }
  }

  if (!lastVerified) {
    errors.push('Provide the last-verified date (YYYY-MM-DD).');
  } else if (!isIsoDay(lastVerified)) {
    errors.push('Last-verified date must be a real YYYY-MM-DD date.');
  } else if (isIsoDay(referenceDate) && daysBetween(lastVerified, referenceDate) < -1) {
    errors.push(`Last-verified date cannot be after ${referenceDate}.`);
  }

  if (!VALID_VERIFICATION_STATUSES.has(verificationStatus)) {
    errors.push('Choose a valid verification status.');
  }
  if (!VALID_AVAILABILITY_STATUSES.has(availabilityStatus)) {
    errors.push('Choose a valid availability status.');
  }

  // Privacy / credential guard across text inputs
  const combinedText = [title, issuingAuthority, jurisdictionScope, scopeSummary, reviewerNotes, conflictNote].join(' ');
  const sensitiveHits = detectSensitiveInput(combinedText);
  if (sensitiveHits.length > 0) {
    errors.push(
      `Remove sensitive personal or credential data (${sensitiveHits.map((h) => h.label).join(', ')}).`
    );
  }

  // Duplicate detection
  const duplicates = detectDuplicateSources(
    { title, issuingAuthority, jurisdictionLevel, jurisdictionScope, sourceUrl: rawUrl },
    existingSources,
    editingId
  );
  if (duplicates.length > 0) {
    errors.push(
      `Possible duplicate of "${duplicates[0].title}" (${duplicates[0].reason}). Amend the existing record instead to preserve history.`
    );
  }

  const normalizedFreshness = evaluateSourceFreshness({ lastVerified }, referenceDate);
  if (normalizedFreshness.state === 'stale') {
    warnings.push('This source is already stale (>180 days since last verification) and will be flagged for review.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    duplicates,
    normalized: {
      title: redactText(title),
      issuingAuthority: redactText(issuingAuthority),
      jurisdictionLevel,
      jurisdictionScope: redactText(jurisdictionScope),
      sourceUrl: sanitizeUrl(rawUrl),
      publishedDate,
      effectiveDate,
      lastVerified,
      verificationStatus,
      availabilityStatus,
      contentKind: verificationStatus === 'verified' ? 'verified_source' : 'general_guidance',
      conflictFlag: Boolean(input.conflictFlag || verificationStatus === 'conflicting'),
      conflictNote: redactText(conflictNote),
      supersededBy: String(input.supersededBy || '').trim(),
      scopeSummary: redactText(scopeSummary),
      reviewerNotes: redactText(reviewerNotes),
      isSyntheticExample: Boolean(input.isSyntheticExample),
    },
  };
}

/**
 * Adds a new validated source record (reviewer role required).
 */
export function addSourceRecord(
  sources,
  auditLog,
  input,
  { actorRole = 'resident', referenceDate = DEFAULT_REFERENCE_DATE, nowIso = '' } = {}
) {
  const perms = getRolePermissions(actorRole);
  if (!perms.canEditDraftSources) {
    return {
      ok: false,
      errors: ['Reviewer workflow mode is required to add draft official source records (local guard only).'],
      sources,
      auditLog,
    };
  }
  const check = validateSourceRecord(input, sources, { referenceDate });
  if (!check.valid) {
    return { ok: false, errors: check.errors, warnings: check.warnings, sources, auditLog };
  }
  const id = `src-user-${Date.now()}-${sources.length + 1}`;
  const created = {
    id,
    ...check.normalized,
    version: 1,
    versionHistory: [
      {
        version: 1,
        recordedOn: referenceDate,
        status: check.normalized.verificationStatus,
        summary: check.normalized.scopeSummary || 'Initial draft record added for review.',
        sourceUrl: check.normalized.sourceUrl,
      },
    ],
  };
  const entry = createAuditEntry({
    id: `audit-src-add-${auditLog.length + 1}-${Date.now()}`,
    timestamp: nowIso || `${referenceDate}T00:00:00Z`,
    actorRole: perms.role,
    action: 'source_added',
    targetType: 'source',
    targetId: id,
    summary: `Added source "${created.title}" (${created.jurisdictionLevel}).`,
    note: created.reviewerNotes,
  });
  return {
    ok: true,
    record: created,
    warnings: check.warnings,
    sources: [...sources, created],
    auditLog: [entry, ...auditLog],
  };
}

/**
 * Applies a review action (`verify`, `flag_conflict`, `mark_needs_review`, `supersede`, `reject`)
 * without deleting prior version history.
 */
export function applySourceReview(
  sources,
  auditLog,
  sourceId,
  action,
  { actorRole = 'resident', reviewerNote = '', supersededBy = '', referenceDate = DEFAULT_REFERENCE_DATE, nowIso = '' } = {}
) {
  const perms = getRolePermissions(actorRole);
  if (!perms.canApproveOrFlagSources) {
    return {
      ok: false,
      error: 'Switch to Reviewer mode to record review decisions (local workflow guard only).',
      sources,
      auditLog,
    };
  }
  const idx = sources.findIndex((s) => s.id === sourceId);
  if (idx === -1) {
    return { ok: false, error: 'Source record not found.', sources, auditLog };
  }
  const cleanNote = redactText(String(reviewerNote || '').trim());
  const sensitiveHits = detectSensitiveInput(reviewerNote);
  if (sensitiveHits.length > 0) {
    return {
      ok: false,
      error: `Reviewer note blocked: remove ${sensitiveHits.map((h) => h.label).join(', ')}.`,
      sources,
      auditLog,
    };
  }

  const current = sources[idx];
  if (action === 'verify') {
    const missing = isSourceIncomplete(current);
    if (missing.length > 0) {
      return {
        ok: false,
        error: `Cannot mark verified while incomplete (missing: ${missing.join(', ')}).`,
        sources,
        auditLog,
      };
    }
    const freshness = evaluateSourceFreshness(current, referenceDate);
    if (freshness.state === 'stale' || freshness.state === 'invalid') {
      return {
        ok: false,
        error: 'Cannot mark verified while verification date is stale or invalid. Publish an amendment with a current verified date first.',
        sources,
        auditLog,
      };
    }
  }

  const statusMap = {
    verify: 'verified',
    flag_conflict: 'conflicting',
    mark_needs_review: 'needs_review',
    supersede: 'superseded',
    reject: 'rejected',
  };
  const nextStatus = statusMap[action];
  if (!nextStatus) {
    return { ok: false, error: 'Unknown review action.', sources, auditLog };
  }

  const updated = {
    ...current,
    verificationStatus: nextStatus,
    conflictFlag: action === 'flag_conflict' ? true : action === 'verify' ? false : current.conflictFlag,
    conflictNote: action === 'flag_conflict' && cleanNote ? cleanNote : current.conflictNote,
    supersededBy: action === 'supersede' ? String(supersededBy || current.supersededBy || '').trim() : current.supersededBy,
    reviewerNotes: cleanNote || current.reviewerNotes,
    lastVerified: action === 'verify' ? referenceDate : current.lastVerified,
    versionHistory: [
      ...(current.versionHistory || []),
      {
        version: current.version || 1,
        recordedOn: referenceDate,
        status: nextStatus,
        summary: cleanNote || `Reviewer action: ${action}.`,
        sourceUrl: current.sourceUrl,
      },
    ],
  };

  const nextSources = sources.slice();
  nextSources[idx] = updated;
  const entry = createAuditEntry({
    id: `audit-review-${auditLog.length + 1}-${Date.now()}`,
    timestamp: nowIso || `${referenceDate}T00:00:00Z`,
    actorRole: perms.role,
    action: `review_${action}`,
    targetType: 'source',
    targetId: current.id,
    summary: `Marked "${current.title}" as ${nextStatus}.`,
    note: cleanNote,
  });

  return { ok: true, record: updated, sources: nextSources, auditLog: [entry, ...auditLog] };
}

/**
 * Publishes an amendment to an existing source record while preserving the
 * previous snapshot inside `versionHistory[]` (never silently overwrites).
 */
export function publishSourceAmendment(
  sources,
  auditLog,
  sourceId,
  amendment = {},
  { actorRole = 'resident', referenceDate = DEFAULT_REFERENCE_DATE, nowIso = '' } = {}
) {
  const perms = getRolePermissions(actorRole);
  if (!perms.canPublishAmendment) {
    return {
      ok: false,
      error: 'Reviewer workflow mode is required to publish source amendments.',
      sources,
      auditLog,
    };
  }
  const idx = sources.findIndex((s) => s.id === sourceId);
  if (idx === -1) {
    return { ok: false, error: 'Source record not found.', sources, auditLog };
  }
  const current = sources[idx];
  const summary = String(amendment.summary || '').trim();
  if (summary.length < 5) {
    return { ok: false, error: 'Describe what changed in the amendment (at least 5 characters).', sources, auditLog };
  }
  const effectiveDate = String(amendment.effectiveDate || '').trim();
  if (effectiveDate && !isIsoDay(effectiveDate)) {
    return { ok: false, error: 'Amendment effective date must be a valid YYYY-MM-DD date.', sources, auditLog };
  }
  const rawUrl = String(amendment.sourceUrl || current.sourceUrl || '').trim();
  if (rawUrl) {
    try {
      if (new URL(rawUrl).protocol !== 'https:') {
        return { ok: false, error: 'Amendment URL must use https://.', sources, auditLog };
      }
    } catch {
      return { ok: false, error: 'Amendment URL is invalid.', sources, auditLog };
    }
  }
  const sensitiveHits = detectSensitiveInput(`${summary} ${amendment.scopeSummary || ''}`);
  if (sensitiveHits.length > 0) {
    return {
      ok: false,
      error: `Amendment blocked: remove ${sensitiveHits.map((h) => h.label).join(', ')}.`,
      sources,
      auditLog,
    };
  }

  const nextVersion = (current.version || 1) + 1;
  const archivedEntry = {
    version: current.version || 1,
    recordedOn: current.lastVerified || referenceDate,
    status: 'superseded',
    summary: `Archived v${current.version || 1}: ${current.scopeSummary || current.title}`,
    sourceUrl: current.sourceUrl,
  };
  const newVersionEntry = {
    version: nextVersion,
    recordedOn: referenceDate,
    status: 'needs_review',
    summary: redactText(summary),
    sourceUrl: sanitizeUrl(rawUrl),
  };

  const updated = {
    ...current,
    version: nextVersion,
    sourceUrl: sanitizeUrl(rawUrl),
    effectiveDate: effectiveDate || current.effectiveDate,
    lastVerified: amendment.lastVerified && isIsoDay(amendment.lastVerified) ? amendment.lastVerified : referenceDate,
    scopeSummary: amendment.scopeSummary ? redactText(amendment.scopeSummary) : current.scopeSummary,
    verificationStatus: 'needs_review',
    reviewerNotes: redactText(`Amended to v${nextVersion}: ${summary}`),
    versionHistory: [...(current.versionHistory || []), archivedEntry, newVersionEntry],
  };

  const nextSources = sources.slice();
  nextSources[idx] = updated;
  const entry = createAuditEntry({
    id: `audit-amend-${auditLog.length + 1}-${Date.now()}`,
    timestamp: nowIso || `${referenceDate}T00:00:00Z`,
    actorRole: perms.role,
    action: 'source_amended',
    targetType: 'source',
    targetId: current.id,
    summary: `Published v${nextVersion} amendment for "${current.title}" (prior version archived).`,
    note: summary,
  });

  return { ok: true, record: updated, sources: nextSources, auditLog: [entry, ...auditLog] };
}

/**
 * Computes jurisdiction-aware readiness checks by reusing the existing CPA 2019
 * pure calculations from `consumer-commission-filing.js` (#3162).
 * Never returns an official ruling or guarantees admissibility.
 */
export function evaluateJurisdictionReadiness({
  jurisdictionLevel = 'district',
  considerationInput = '',
  filingDate = '',
  causeDates = [],
  unfairContract = false,
  complainantDistrict = '',
  causeDistrict = '',
  oppositePartyDistricts = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const boundary = JURISDICTION_BOUNDARIES[jurisdictionLevel] || JURISDICTION_BOUNDARIES.district;
  const day = isIsoDay(filingDate) ? filingDate : referenceDate;
  const checks = [];

  if (!boundary.canAdjudicate) {
    return {
      jurisdictionLevel: boundary.id,
      boundaryLabel: boundary.label,
      canAdjudicate: false,
      isOfficialDetermination: false,
      referenceDate: day,
      boundaryWarning: boundary.boundaryWarning,
      checks: [
        {
          id: 'non-adjudicatory',
          level: 'note',
          title: 'Separate non-adjudicatory track',
          detail: boundary.boundaryWarning,
        },
      ],
      fee: null,
      suggestedTier: null,
      limitVersion: null,
    };
  }

  const paise = considerationInput !== '' && considerationInput !== null ? parseMoney(String(considerationInput)) : null;
  const version = limitVersionOn(day);
  let suggestedTier = null;
  let fee = null;

  if (paise === null || paise < 0) {
    checks.push({
      id: 'pecuniary',
      level: 'gap',
      title: 'Consideration paid not yet entered',
      detail: 'Enter the value paid for the goods or services (not compensation claimed) to compare against G.S.R. 912(E) slabs.',
    });
  } else if (version) {
    suggestedTier = commissionFor(paise, version, Boolean(unfairContract));
    const limits = unfairContract ? [10 * 100 * 100000 * 100] : [version.districtUpTo, version.stateUpTo];
    const nearLimit = limits.find((lim) => Math.abs(paise - lim) <= lim * NEAR_LIMIT_SHARE);
    const mismatch = suggestedTier && suggestedTier !== boundary.id;

    checks.push({
      id: 'pecuniary',
      level: mismatch ? 'check' : nearLimit !== undefined ? 'gap' : 'note',
      title: `Pecuniary comparison (${version.title})`,
      detail:
        `Consideration entered: ${formatMoney(paise)}. Slabs point to ${LEVEL_NAMES[suggestedTier] || suggestedTier}.` +
        (mismatch ? ` You currently selected ${LEVEL_NAMES[boundary.id]} — confirm the right tier before e-filing.` : '') +
        (nearLimit !== undefined ? ` Value is within 10% of ${formatMoney(nearLimit)} — ask DLSA/SLSA how taxes or bundled items are counted.` : ''),
      sourceId: 'src-doca-rules-2021',
    });

    fee = day >= FEE_TABLE_FROM ? feeFor(paise, day) : null;
    checks.push({
      id: 'fee',
      level: fee ? 'note' : 'gap',
      title: 'Indicative Rule 7(2) fee band',
      detail: fee
        ? `Fee band ${fee.band}: ${fee.fee === 0 ? 'Nil (₹0.00)' : formatMoney(fee.fee)} (verify on e-Jagriti before paying).`
        : `Fee table applies from ${FEE_TABLE_FROM}; verify earlier fee rules directly on Department of Consumer Affairs portal.`,
      sourceId: 'src-doca-rules-2021',
    });
  }

  // Territorial grounds check for District level
  if (boundary.id === 'district') {
    const places = [
      { label: 'Where you live/work', value: normText(complainantDistrict), raw: String(complainantDistrict || '').trim() },
      { label: 'Where cause of action arose', value: normText(causeDistrict), raw: String(causeDistrict || '').trim() },
      ...String(oppositePartyDistricts || '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
        .map((raw) => ({ label: 'Opposite party district', value: normText(raw), raw })),
    ].filter((p) => p.value);

    const uniqueDistricts = Array.from(new Set(places.map((p) => p.value)));
    if (uniqueDistricts.length === 0) {
      checks.push({
        id: 'territorial',
        level: 'gap',
        title: 'Territorial grounds (Section 34(2))',
        detail: 'District name not entered yet. Confirm where you reside/work, where the issue arose, or where opposite parties operate.',
        sourceId: 'src-cpa-2019-act',
      });
    } else if (uniqueDistricts.length > 1) {
      checks.push({
        id: 'territorial',
        level: 'check',
        title: 'Multiple districts entered (Section 34(2)(b))',
        detail: `Distinct districts noted: ${Array.from(new Set(places.map((p) => p.raw))).join('; ')}. If filing where only some opposite parties sit, commission permission may be needed.`,
        sourceId: 'src-cpa-2019-act',
      });
    } else {
      checks.push({
        id: 'territorial',
        level: 'note',
        title: 'Territorial grounds match one district',
        detail: `All entered grounds point to ${places[0].raw}. Still confirm the exact DCDRC boundary on e-Jagriti.`,
        sourceId: 'src-cpa-2019-act',
      });
    }
  }

  // Limitation period check (Section 69: 2 years from cause of action)
  const validDates = (Array.isArray(causeDates) ? causeDates : [])
    .filter((d) => d && isIsoDay(d.date))
    .map((d) => ({ ...d, end: addYears(d.date, 2) }))
    .filter((d) => d.end);

  if (validDates.length === 0) {
    checks.push({
      id: 'limitation',
      level: 'gap',
      title: 'Two-year limitation check (Section 69)',
      detail: 'Add at least one chronology date (purchase, defect noticed, or refusal) to compare the two-year window.',
      sourceId: 'src-cpa-2019-act',
    });
  } else {
    const sorted = [...validDates].sort((a, b) => (a.end < b.end ? -1 : 1));
    const passed = sorted.filter((d) => d.end < day);
    if (passed.length === 0) {
      checks.push({
        id: 'limitation',
        level: 'note',
        title: 'Two-year limitation check (Section 69)',
        detail: `On ${day}, all entered dates sit within 2 years. Earliest 2-year mark: ${sorted[0].end}. Verify exact legal start date with DLSA/counsel.`,
        sourceId: 'src-cpa-2019-act',
      });
    } else if (passed.length === sorted.length) {
      checks.push({
        id: 'limitation',
        level: 'check',
        title: 'All entered dates are past 2 years',
        detail: `On ${day}, every date entered has passed its 2-year mark (latest: ${sorted[sorted.length - 1].end}). Ask legal aid about condonation of delay.`,
        sourceId: 'src-cpa-2019-act',
      });
    } else {
      checks.push({
        id: 'limitation',
        level: 'gap',
        title: 'Limitation dates disagree',
        detail: `Some dates passed 2 years before ${day} (${passed.map((d) => d.date).join(', ')}), while later dates have not. Which date starts limitation is a legal question — ask DLSA/counsel.`,
        sourceId: 'src-cpa-2019-act',
      });
    }
  }

  return {
    jurisdictionLevel: boundary.id,
    boundaryLabel: boundary.label,
    canAdjudicate: true,
    isOfficialDetermination: false,
    referenceDate: day,
    boundaryWarning: boundary.boundaryWarning,
    suggestedTier,
    fee,
    limitVersion: version ? version.title : null,
    checks,
  };
}

/**
 * Validates and masks a user-entered defect notice.
 */
export function validateDefectNotice(input = {}, existingDefects = []) {
  const errors = [];
  const category = String(input.category || '').trim();
  const jurisdictionLevel = String(input.jurisdictionLevel || 'district').trim();
  const raisedOn = String(input.raisedOn || '').trim();
  const summary = String(input.summary || '').trim();
  const portalDeadlineNote = String(input.portalDeadlineNote || '').trim();
  const rawFilingRef = String(input.filingRef || '').trim();

  if (!VALID_DEFECT_CATEGORY_IDS.has(category)) {
    errors.push('Select a valid defect category.');
  }
  if (!VALID_LEVEL_IDS.has(jurisdictionLevel)) {
    errors.push('Select the commission level that raised the scrutiny notice.');
  }
  if (!raisedOn || !isIsoDay(raisedOn)) {
    errors.push('Enter a valid date (YYYY-MM-DD) when the defect note was observed.');
  }
  if (summary.length < 6) {
    errors.push('Provide a short plain-language summary of the defect (at least 6 characters).');
  }

  const sensitiveHits = detectSensitiveInput(`${summary} ${portalDeadlineNote}`);
  if (sensitiveHits.length > 0) {
    errors.push(
      `Remove sensitive information before saving (${sensitiveHits.map((h) => h.label).join(', ')}).`
    );
  }

  // Mask filing ref instead of storing full number
  const filingRefMasked = maskReference(rawFilingRef);
  if (rawFilingRef && rawFilingRef.replace(/[^A-Za-z0-9]/g, '').length > 4) {
    // Allowed — masked automatically to ••••XXXX
  }

  const normSummary = normText(summary);
  const duplicate = existingDefects.find(
    (d) =>
      d.category === category &&
      d.raisedOn === raisedOn &&
      (normText(d.summary) === normSummary ||
        (filingRefMasked && d.filingRefMasked === filingRefMasked && normSummary.slice(0, 24) === normText(d.summary).slice(0, 24)))
  );
  if (duplicate) {
    errors.push('A matching defect notice is already logged for this date and category.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      category,
      jurisdictionLevel,
      raisedOn,
      filingRefMasked,
      summary: redactText(summary).slice(0, 320),
      portalDeadlineNote: redactText(portalDeadlineNote).slice(0, 160),
    },
  };
}

export function createDefectRecord(input, existingDefects = [], nowIso = new Date().toISOString()) {
  const check = validateDefectNotice(input, existingDefects);
  if (!check.valid) return { ok: false, errors: check.errors };
  const record = {
    id: `def-${Date.now()}-${existingDefects.length + 1}`,
    ...check.normalized,
    status: 'noted',
    sourceType: 'user_note',
    isOfficialStatus: false,
    isSyntheticExample: false,
    cureChecked: {},
    statusHistory: [
      {
        status: 'noted',
        at: nowIso,
        note: 'User-entered defect note recorded (NOT an official portal status).',
      },
    ],
  };
  return { ok: true, record };
}

export function updateDefectStatus(defect, nextStatus, note = '', nowIso = new Date().toISOString()) {
  if (!defect || !VALID_DEFECT_STATUS_IDS.has(nextStatus)) {
    return { ok: false, error: 'Choose a valid user tracking status.' };
  }
  const sensitiveHits = detectSensitiveInput(note);
  if (sensitiveHits.length > 0) {
    return {
      ok: false,
      error: `Status note blocked: remove ${sensitiveHits.map((h) => h.label).join(', ')}.`,
    };
  }
  const cleanNote = redactText(String(note || '').trim()).slice(0, 200);
  return {
    ok: true,
    record: {
      ...defect,
      status: nextStatus,
      sourceType: 'user_note',
      isOfficialStatus: false,
      statusHistory: [
        ...(defect.statusHistory || []),
        {
          status: nextStatus,
          at: nowIso,
          note: cleanNote || 'Status updated locally by user (unverified on portal).',
        },
      ],
    },
  };
}

/**
 * Validates metadata-only evidence items (no file uploads, no PII).
 */
export function validateEvidenceItem(input = {}, existingEvidence = []) {
  const errors = [];
  const title = String(input.title || '').trim();
  const category = String(input.category || 'other').trim();
  const dated = String(input.dated || '').trim();
  const note = String(input.note || '').trim();
  const holdingState = String(input.holdingState || 'copy').trim();

  if (title.length < 3) errors.push('Provide a short label for the evidence item.');
  if (dated && !isIsoDay(dated)) errors.push('Evidence date must be a valid YYYY-MM-DD date.');
  const sensitiveHits = detectSensitiveInput(`${title} ${note}`);
  if (sensitiveHits.length > 0) {
    errors.push(`Remove sensitive details (${sensitiveHits.map((h) => h.label).join(', ')}).`);
  }
  const dup = existingEvidence.find(
    (e) => normText(e.title) === normText(title) && (e.dated || '') === dated
  );
  if (dup) errors.push('An evidence item with the same title and date is already listed.');

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      title: redactText(title).slice(0, 140),
      category,
      dated,
      required: Boolean(input.required),
      holdingState: ['original', 'copy', 'not_held'].includes(holdingState) ? holdingState : 'copy',
      note: redactText(note).slice(0, 220),
      sourceType: 'user_note',
      isOfficialStatus: false,
    },
  };
}

/**
 * Validates chronology events for the timeline worksheet.
 */
export function validateChronologyEvent(input = {}, existingEvents = []) {
  const errors = [];
  const date = String(input.date || '').trim();
  const kind = String(input.kind || 'other').trim();
  const summary = String(input.summary || '').trim();

  if (!date || !isIsoDay(date)) errors.push('Enter a real YYYY-MM-DD date for the timeline event.');
  if (summary.length < 4) errors.push('Describe what happened briefly (at least 4 characters).');
  const sensitiveHits = detectSensitiveInput(summary);
  if (sensitiveHits.length > 0) {
    errors.push(`Remove sensitive details (${sensitiveHits.map((h) => h.label).join(', ')}).`);
  }
  const dup = existingEvents.find(
    (e) => e.date === date && e.kind === kind && normText(e.summary) === normText(summary)
  );
  if (dup) errors.push('This timeline event is already recorded.');

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      date,
      kind,
      summary: redactText(summary).slice(0, 240),
      sourceType: 'user_note',
      isOfficialStatus: false,
    },
  };
}

/**
 * Computes overall and required-vs-optional checklist completion metrics.
 */
export function computeChecklistProgress(items = [], checkedMap = {}) {
  const required = items.filter((item) => item.required);
  const optional = items.filter((item) => !item.required);
  const completed = items.filter((item) => Boolean(checkedMap[item.id])).length;
  const requiredCompleted = required.filter((item) => Boolean(checkedMap[item.id])).length;
  const optionalCompleted = optional.filter((item) => Boolean(checkedMap[item.id])).length;
  return {
    total: items.length,
    completed,
    percent: items.length ? Math.round((completed / items.length) * 100) : 0,
    requiredTotal: required.length,
    requiredCompleted,
    requiredPercent: required.length ? Math.round((requiredCompleted / required.length) * 100) : 0,
    optionalTotal: optional.length,
    optionalCompleted,
  };
}

/**
 * Builds a plain-text redacted printable summary strictly separating
 * Official Source Guidance from User-Entered Notes (NOT official status).
 */
export function buildPrintableSummary(state = {}) {
  const refDate = state.referenceDate || DEFAULT_REFERENCE_DATE;
  const level = state.jurisdictionLevel || 'district';
  const boundary = JURISDICTION_BOUNDARIES[level] || JURISDICTION_BOUNDARIES.district;
  const progress = computeChecklistProgress(boundary.checklist, state.checkedItems || {});
  const sources = Array.isArray(state.sources) ? state.sources : [];
  const defects = Array.isArray(state.defects) ? state.defects : [];
  const evidence = Array.isArray(state.evidenceItems) ? state.evidenceItems : [];
  const chronology = [...(Array.isArray(state.chronologyEvents) ? state.chronologyEvents : [])].sort(
    (a, b) => (a.date || '').localeCompare(b.date || '')
  );

  const readiness = evaluateJurisdictionReadiness({
    jurisdictionLevel: level,
    considerationInput: state.considerationInput,
    filingDate: state.filingDate,
    causeDates: chronology,
    unfairContract: state.unfairContract,
    complainantDistrict: state.complainantDistrict,
    causeDistrict: state.causeDistrict,
    oppositePartyDistricts: state.oppositePartyDistricts,
    referenceDate: refDate,
  });

  const lines = [
    'CONSUMER COMMISSION E-FILING READINESS & DEFECT RECTIFICATION SUMMARY',
    `Schema: ${NAVIGATOR_SCHEMA_VERSION} | Reference date: ${refDate}`,
    '',
    'DISCLAIMER (INDEPENDENT CIVIC-INFORMATION PLATFORM)',
    NON_AUTHORITY_DISCLAIMER,
    '',
    '1. SELECTED JURISDICTION BOUNDARY (SEPARATED — NOT MERGED)',
    `Authority tier: ${boundary.label}`,
    state.stateName ? `State / UT noted: ${redactText(state.stateName)}` : 'State / UT noted: Not specified',
    `Boundary note: ${boundary.boundaryWarning}`,
    `Checklist progress: ${progress.completed}/${progress.total} total (${progress.requiredCompleted}/${progress.requiredTotal} required, ${progress.optionalCompleted}/${progress.optionalTotal} optional)`,
    '',
    '2. READINESS CHECKS (PREPARATION AIDS — NOT OFFICIAL RULINGS)',
    ...readiness.checks.map((c) => `- [${c.level.toUpperCase()}] ${c.title}: ${redactText(c.detail)}`),
    '',
    '3. CHECKLIST STATUS (USER-ENTERED)',
    ...boundary.checklist.map(
      (item) =>
        `- [${state.checkedItems?.[item.id] ? 'x' : ' '}] (${item.required ? 'REQUIRED' : 'OPTIONAL'} | ${item.contentKind === 'verified_source' ? 'Official source ref' : 'General guidance'}) ${item.title}`
    ),
    '',
    '4. USER-ENTERED DEFECT NOTICES (NOT OFFICIAL PORTAL STATUS)',
    ...(defects.length
      ? defects.map((d) => {
          const cat = DEFECT_CATEGORIES.find((c) => c.id === d.category);
          const status = DEFECT_STATUS_FLOW.find((s) => s.id === d.status);
          return `- [${d.raisedOn}] ${cat ? cat.label : d.category} | Ref: ${d.filingRefMasked || 'Not entered'} | User status: ${status ? status.label : d.status} | ${redactText(d.summary)}`;
        })
      : ['- None logged yet.']),
    '',
    '5. EVIDENCE INDEX (METADATA ONLY — NO FILES UPLOADED)',
    ...(evidence.length
      ? evidence.map(
          (e, idx) =>
            `- ${e.code || `E${idx + 1}`}. ${redactText(e.title)} (${e.required ? 'Required' : 'Optional'} | ${e.holdingState} | dated ${e.dated || 'unknown'})`
        )
      : ['- None listed yet.']),
    '',
    '6. CHRONOLOGY (USER-ENTERED)',
    ...(chronology.length
      ? chronology.map((c) => `- [${c.date}] (${c.kind}) ${redactText(c.summary)}`)
      : ['- No events recorded.']),
    '',
    '7. OFFICIAL SOURCES & FRESHNESS STATUS',
    ...sources
      .filter((s) => boundary.sourceIds.includes(s.id) || s.jurisdictionLevel === level)
      .map((s) => {
        const flags = detectSourceFlags(s, sources, refDate);
        return `- ${redactText(s.title)} | ${s.sourceUrl || 'No URL (unavailable)'} | Last verified: ${s.lastVerified || 'unknown'} | Flags: ${flags.length ? flags.join(', ') : 'none'}`;
      }),
    '',
    'PRIVACY REMINDER',
    'Confirm all fees, portal links, deadlines, and live case status directly on official .gov.in / .nic.in portals. Personal credentials and full case numbers are redacted from this export.',
  ];

  return lines.join('\n');
}

export function buildTxtExport(state) {
  return buildPrintableSummary(state);
}

/**
 * Formula-injection-safe CSV export covering checklist, defects, and evidence metadata.
 */
export function buildCsvExport(state = {}) {
  const level = state.jurisdictionLevel || 'district';
  const boundary = JURISDICTION_BOUNDARIES[level] || JURISDICTION_BOUNDARIES.district;
  const rows = [
    ['Section', 'Origin', 'Jurisdiction', 'DateOrCode', 'TitleOrCategory', 'StatusOrFlag', 'ReferenceMasked', 'Summary'],
  ];

  for (const item of boundary.checklist) {
    rows.push([
      'checklist',
      item.contentKind === 'verified_source' ? 'official_source_pointer' : 'general_guidance',
      boundary.id,
      item.required ? 'required' : 'optional',
      item.title,
      state.checkedItems?.[item.id] ? 'checked_by_user' : 'unchecked',
      '',
      item.plainLanguage,
    ]);
  }

  for (const defect of state.defects || []) {
    rows.push([
      'defect_notice',
      'user_note_not_official_status',
      defect.jurisdictionLevel || level,
      defect.raisedOn || '',
      defect.category || '',
      defect.status || '',
      defect.filingRefMasked || '',
      defect.summary || '',
    ]);
  }

  for (const ev of state.evidenceItems || []) {
    rows.push([
      'evidence_metadata',
      'user_note_not_official_status',
      level,
      ev.dated || '',
      ev.title || '',
      ev.holdingState || '',
      ev.code || '',
      ev.note || '',
    ]);
  }

  return rows.map((cols) => cols.map((col) => csvEscape(col)).join(',')).join('\n');
}

/**
 * Redacted structured JSON export preserving source vs user-note provenance boundaries.
 */
export function buildJsonExport(state = {}) {
  const refDate = state.referenceDate || DEFAULT_REFERENCE_DATE;
  const level = state.jurisdictionLevel || 'district';
  const boundary = JURISDICTION_BOUNDARIES[level] || JURISDICTION_BOUNDARIES.district;
  const payload = {
    schemaVersion: NAVIGATOR_SCHEMA_VERSION,
    exportedOn: refDate,
    disclaimer: NON_AUTHORITY_DISCLAIMER,
    isOfficialRecord: false,
    jurisdiction: {
      level: boundary.id,
      label: boundary.label,
      stateName: redactText(state.stateName || ''),
    },
    checklist: boundary.checklist.map((item) => ({
      id: item.id,
      title: item.title,
      required: item.required,
      contentKind: item.contentKind,
      sourceId: item.sourceId,
      checkedByUser: Boolean(state.checkedItems?.[item.id]),
    })),
    userEnteredDefectNotices: (state.defects || []).map((d) => ({
      id: d.id,
      sourceType: 'user_note',
      isOfficialStatus: false,
      category: d.category,
      jurisdictionLevel: d.jurisdictionLevel,
      raisedOn: d.raisedOn,
      filingRefMasked: maskReference(d.filingRefMasked),
      status: d.status,
      summary: redactText(d.summary),
    })),
    userEnteredEvidenceMetadata: (state.evidenceItems || []).map((e) => ({
      id: e.id,
      code: e.code,
      sourceType: 'user_note',
      isOfficialStatus: false,
      title: redactText(e.title),
      category: e.category,
      dated: e.dated,
      required: Boolean(e.required),
      holdingState: e.holdingState,
      note: redactText(e.note),
    })),
    userEnteredChronology: (state.chronologyEvents || []).map((c) => ({
      id: c.id,
      sourceType: 'user_note',
      isOfficialStatus: false,
      date: c.date,
      kind: c.kind,
      summary: redactText(c.summary),
    })),
    officialSourcesSnapshot: (state.sources || []).map((s) => ({
      id: s.id,
      title: redactText(s.title),
      issuingAuthority: redactText(s.issuingAuthority),
      jurisdictionLevel: s.jurisdictionLevel,
      sourceUrl: sanitizeUrl(s.sourceUrl),
      lastVerified: s.lastVerified,
      verificationStatus: s.verificationStatus,
      availabilityStatus: s.availabilityStatus,
      isSyntheticExample: Boolean(s.isSyntheticExample),
      flags: detectSourceFlags(s, state.sources || [], refDate),
      version: s.version || 1,
    })),
  };
  return JSON.stringify(payload, null, 2);
}
