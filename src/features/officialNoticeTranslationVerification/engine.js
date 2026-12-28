/**
 * @file engine.js
 * @description Pure, deterministic verification engine for Issue #7337:
 * - Source freshness & expiry assessment (verified/aging/stale/missing/conflicting/expired/unavailable)
 * - Jurisdiction-aware routing & fallback handling
 * - Clause traceability evaluation (every claim linked to a valid official source)
 * - Legal-meaning preservation check
 * - Editorial bilingual review transition gating
 * - Form validation with PII detection & official URL verification
 * - Immutable version entry builder & safe redacted exports (.txt, .json, .csv)
 */

import {
  AGING_AFTER_DAYS,
  DEFAULT_REFERENCE_DATE,
  LEGAL_MEANING_CHECKS,
  REVIEW_ALLOWED_TRANSITIONS,
  STALE_AFTER_DAYS,
  isIsoDate,
} from './schema.js';
import {
  escapeCsvCell,
  redactSensitiveText,
  sanitizePlainLine,
  validateMaskedNoticeRef,
  validateOfficialUrl,
} from './privacy.js';
import { JURISDICTIONS, OFFICIAL_SOURCES } from './catalog.js';

function toUtcMs(isoDate) {
  if (!isIsoDate(isoDate)) return null;
  return Date.parse(`${isoDate.trim()}T00:00:00Z`);
}

export function buildSourceMap(sources = OFFICIAL_SOURCES) {
  const map = new Map();
  sources.forEach((src) => {
    if (src && src.id) map.set(src.id, src);
  });
  return map;
}

export function assessSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) {
    return {
      status: 'missing',
      ageDays: null,
      reason: 'Source record is missing from catalog.',
      blocksApproval: true,
    };
  }

  if (source.declaredStatus === 'missing') {
    return {
      status: 'missing',
      ageDays: null,
      reason: 'No official source URL is recorded yet; never invent a link.',
      blocksApproval: true,
    };
  }

  if (source.declaredStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: null,
      reason: 'Official notice feed/document URL is unavailable in this snapshot.',
      blocksApproval: true,
    };
  }

  if (source.declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays: null,
      reason: 'Conflicting language editions or circular details flagged; approval blocked.',
      blocksApproval: true,
    };
  }

  const refMs = toUtcMs(referenceDate) ?? toUtcMs(DEFAULT_REFERENCE_DATE);

  if (source.expiryDate && isIsoDate(source.expiryDate)) {
    const expMs = toUtcMs(source.expiryDate);
    if (expMs !== null && refMs > expMs) {
      return {
        status: 'expired',
        ageDays: Math.floor((refMs - expMs) / 86400000),
        reason: `Effective window expired on ${source.expiryDate}. Do not quote as active.`,
        blocksApproval: true,
      };
    }
  }

  if (source.declaredStatus === 'expired') {
    return {
      status: 'expired',
      ageDays: null,
      reason: 'Marked expired in catalog. Check official portal for replacement.',
      blocksApproval: true,
    };
  }

  if (!source.sourceUrl) {
    return {
      status: 'missing',
      ageDays: null,
      reason: 'Official URL is missing.',
      blocksApproval: true,
    };
  }

  const urlCheck = validateOfficialUrl(source.sourceUrl);
  if (!urlCheck.valid) {
    return {
      status: 'missing',
      ageDays: null,
      reason: `Invalid source URL: ${urlCheck.reason}`,
      blocksApproval: true,
    };
  }

  if (!source.lastVerifiedDate || !isIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'stale',
      ageDays: null,
      reason: 'Last-verified date is missing or invalid; manual verification required.',
      blocksApproval: true,
    };
  }

  const verMs = toUtcMs(source.lastVerifiedDate);
  const ageDays = Math.floor((refMs - verMs) / 86400000);

  if (source.declaredStatus === 'stale' || ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      ageDays,
      reason: `Last verified ${ageDays} days ago (>${STALE_AFTER_DAYS}-day threshold). Re-verify on official portal.`,
      blocksApproval: true,
    };
  }

  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      ageDays,
      reason: `Last verified ${ageDays} days ago (>${AGING_AFTER_DAYS} days). Schedule re-check soon.`,
      blocksApproval: false,
    };
  }

  return {
    status: 'verified',
    ageDays: Math.max(0, ageDays),
    reason: `Verified ${Math.max(0, ageDays)} days before snapshot date.`,
    blocksApproval: false,
  };
}

export function resolveJurisdictionRoute({
  stateCode = 'IN',
  tier = 'central',
  referenceDate = DEFAULT_REFERENCE_DATE,
  sources = OFFICIAL_SOURCES,
} = {}) {
  const sourcesById = buildSourceMap(sources);
  const normalizedState = (stateCode || 'IN').toUpperCase();
  const jurisdiction =
    JURISDICTIONS.find((j) => j.code === normalizedState) ||
    JURISDICTIONS.find((j) => j.code === 'OTHER');

  const centralFallback = sourcesById.get('src-egazette-central');
  const localBodyPortal = sourcesById.get('src-egramswaraj');
  const districtCourtPortal = sourcesById.get('src-ecourts-district');

  let primarySource = sourcesById.get(jurisdiction.primaryPortalId) || null;
  if (tier === 'central') {
    primarySource = centralFallback;
  } else if (tier === 'local_body' && normalizedState === 'IN') {
    primarySource = localBodyPortal;
  } else if (tier === 'district' && normalizedState === 'IN') {
    primarySource = districtCourtPortal;
  }

  const backupSource = sourcesById.get(jurisdiction.backupPortalId) || centralFallback;
  const grievanceSource = sourcesById.get(jurisdiction.grievancePortalId) || null;
  const rtiSource = sourcesById.get(jurisdiction.rtiPortalId) || null;

  const primaryAssessment = assessSourceFreshness(primarySource, referenceDate);
  const warnings = [];

  if (primaryAssessment.status === 'missing') {
    warnings.push(
      `No verified primary portal is catalogued for ${jurisdiction.label.en}. Do not invent a URL; fall back to verifying directly with the issuing department.`,
    );
  } else if (primaryAssessment.status === 'unavailable') {
    warnings.push(
      `Primary notice source for ${jurisdiction.label.en} is unavailable in this static snapshot. Check the issuing office directly.`,
    );
  } else if (primaryAssessment.status === 'conflicting') {
    warnings.push(
      `Conflicting bilingual notice details are flagged for ${jurisdiction.label.en}. Hold summary approval pending official corrigendum.`,
    );
  } else if (primaryAssessment.status === 'stale' || primaryAssessment.status === 'expired') {
    warnings.push(
      `Primary source for ${jurisdiction.label.en} is ${primaryAssessment.status.toUpperCase()}. Re-verify before acting on any deadline or fee.`,
    );
  }

  if (tier === 'local_body' && normalizedState !== 'IN') {
    warnings.push(
      'Local-body notices (municipalities/panchayats) may be posted on council boards or eGramSwaraj rather than state eGazette portals.',
    );
  }

  return {
    jurisdiction,
    tier,
    authoritativeLanguage: jurisdiction.defaultAuthoritativeLanguage,
    primarySource,
    primaryAssessment,
    backupSource,
    grievanceSource,
    rtiSource,
    fallbackActive: primaryAssessment.blocksApproval,
    warnings,
  };
}

export function evaluateClauseTraceability(
  clause,
  sourcesById,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const claims = Array.isArray(clause?.claims) ? clause.claims : [];
  const results = claims.map((claim) => {
    const source = claim?.sourceId ? sourcesById.get(claim.sourceId) : null;
    const assessment = assessSourceFreshness(source, referenceDate);
    return {
      claim,
      source,
      assessment,
      linked: Boolean(claim?.sourceId && source && source.sourceUrl),
    };
  });

  const unlinkedCount = results.filter((r) => !r.linked).length;
  const blockedCount = results.filter((r) => r.assessment.blocksApproval).length;
  const warningCount = results.filter((r) => r.assessment.status === 'aging').length;

  return {
    totalClaims: results.length,
    unlinkedCount,
    blockedCount,
    warningCount,
    traceable: results.length > 0 && unlinkedCount === 0,
    approvalReady: results.length > 0 && unlinkedCount === 0 && blockedCount === 0,
    results,
  };
}

export function validateLegalMeaningCheck(check = {}) {
  const missingKeys = LEGAL_MEANING_CHECKS.filter((item) => !check[item.key]).map(
    (item) => item.key,
  );
  return {
    passed: missingKeys.length === 0,
    missingKeys,
    completedCount: LEGAL_MEANING_CHECKS.length - missingKeys.length,
    totalCount: LEGAL_MEANING_CHECKS.length,
  };
}

export function canTransitionReviewStatus(fromStatus, toStatus, context = {}) {
  const allowed = REVIEW_ALLOWED_TRANSITIONS[fromStatus] || [];
  if (!allowed.includes(toStatus)) {
    return {
      allowed: false,
      reason: `Cannot move directly from "${fromStatus}" to "${toStatus}".`,
    };
  }

  if (toStatus === 'approved_informational') {
    if (!context.precedenceAcknowledged) {
      return {
        allowed: false,
        reason: 'Confirm the original-notice precedence acknowledgement before approving.',
      };
    }
    const legalCheck = validateLegalMeaningCheck(context.legalMeaningCheck);
    if (!legalCheck.passed) {
      return {
        allowed: false,
        reason: `Complete all ${legalCheck.totalCount} legal-meaning checks before approval (${legalCheck.missingKeys.length} remaining).`,
      };
    }
    if (context.hasBlockedSources) {
      return {
        allowed: false,
        reason: 'Cannot approve while a linked source is missing, conflicting, stale, expired, or unavailable.',
      };
    }
  }

  return { allowed: true, reason: 'Transition permitted.' };
}

export function validateEditorialDraft(draft = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const fieldErrors = {};
  const warnings = [];

  const refCheck = validateMaskedNoticeRef(draft.noticeRefMasked);
  if (!refCheck.valid) fieldErrors.noticeRefMasked = refCheck.reason;

  const urlCheck = validateOfficialUrl(draft.sourceUrl);
  if (!urlCheck.valid) fieldErrors.sourceUrl = urlCheck.reason;

  if (!draft.lastVerifiedDate || !isIsoDate(draft.lastVerifiedDate)) {
    fieldErrors.lastVerifiedDate = 'Enter a valid ISO date (YYYY-MM-DD).';
  } else if (isIsoDate(referenceDate)) {
    const verMs = toUtcMs(draft.lastVerifiedDate);
    const refMs = toUtcMs(referenceDate);
    if (verMs > refMs) {
      fieldErrors.lastVerifiedDate = `Last-verified date cannot be after snapshot date (${referenceDate}).`;
    } else {
      const ageDays = Math.floor((refMs - verMs) / 86400000);
      if (ageDays > STALE_AFTER_DAYS) {
        warnings.push(
          `Source verification date is ${ageDays} days old (stale >${STALE_AFTER_DAYS} days).`,
        );
      } else if (ageDays > AGING_AFTER_DAYS) {
        warnings.push(
          `Source verification date is ${ageDays} days old (aging >${AGING_AFTER_DAYS} days).`,
        );
      }
    }
  }

  const rawEn = sanitizePlainLine(draft.plainEn, 1200);
  const rawHi = sanitizePlainLine(draft.plainHi, 1200);
  if (rawEn.length < 15) {
    fieldErrors.plainEn = 'Provide at least 15 characters for the plain-language English summary.';
  }
  if (rawHi.length < 10) {
    fieldErrors.plainHi = 'Provide at least 10 characters for the plain-language Hindi summary.';
  }

  const enRedaction = redactSensitiveText(rawEn);
  const hiRedaction = redactSensitiveText(rawHi);
  const noteRedaction = redactSensitiveText(sanitizePlainLine(draft.changeNote, 300));

  if (enRedaction.redacted || hiRedaction.redacted || noteRedaction.redacted) {
    warnings.push(
      'Sensitive patterns detected and automatically redacted before local save.',
    );
  }

  if (draft.targetStatus === 'approved_informational') {
    const legalCheck = validateLegalMeaningCheck(draft.legalMeaningCheck);
    if (!legalCheck.passed) {
      fieldErrors.legalMeaningCheck = `Check all ${legalCheck.totalCount} legal-meaning items before setting Approved status.`;
    }
    if (!draft.precedenceAcknowledged) {
      fieldErrors.precedenceAcknowledged =
        'Acknowledge original-notice precedence before setting Approved status.';
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    warnings,
    sanitizedDraft: {
      noticeRefMasked: refCheck.valid ? refCheck.normalized : sanitizePlainLine(draft.noticeRefMasked, 40).toUpperCase(),
      sourceUrl: urlCheck.valid ? urlCheck.url : '',
      lastVerifiedDate: sanitizePlainLine(draft.lastVerifiedDate, 10),
      plainEn: enRedaction.sanitized,
      plainHi: hiRedaction.sanitized,
      changeNote: noteRedaction.sanitized || 'Editorial bilingual draft update',
    },
    redactedCount:
      enRedaction.findings.length + hiRedaction.findings.length + noteRedaction.findings.length,
  };
}

export function buildVersionEntry({
  existingHistory = [],
  role = 'Editorial Reviewer',
  status = 'draft',
  sourceVersion = 'manual-check',
  summary = 'Updated bilingual plain-language summary',
  date = DEFAULT_REFERENCE_DATE,
}) {
  const nextMinor = existingHistory.length;
  const cleanSummary = redactSensitiveText(sanitizePlainLine(summary, 280)).sanitized;
  return {
    version: `v1.${nextMinor}`,
    date: isIsoDate(date) ? date : DEFAULT_REFERENCE_DATE,
    role: sanitizePlainLine(role, 60) || 'Editorial Reviewer',
    status,
    sourceVersion: sanitizePlainLine(sourceVersion, 60) || 'manual-check',
    summary: cleanSummary || 'Editorial revision recorded.',
  };
}

export function computeWorkflowMetrics({
  notices = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const sourcesById = buildSourceMap(sources);
  let linkedClaims = 0;
  let bilingualReady = 0;
  let versionsLogged = 0;

  notices.forEach((notice) => {
    versionsLogged += Array.isArray(notice.versionHistory) ? notice.versionHistory.length : 0;
    if (
      notice.reviewStatus === 'bilingual_reviewed' ||
      notice.reviewStatus === 'approved_informational'
    ) {
      bilingualReady += 1;
    }
    (notice.clauses || []).forEach((clause) => {
      const evalResult = evaluateClauseTraceability(clause, sourcesById, referenceDate);
      linkedClaims += evalResult.totalClaims - evalResult.unlinkedCount;
    });
  });

  const flaggedSources = sources.filter((src) => {
    const { status } = assessSourceFreshness(src, referenceDate);
    return status !== 'verified';
  }).length;

  return {
    linkedClaims,
    flaggedSources,
    bilingualReady,
    versionsLogged,
  };
}

export function buildRedactedTextExport(drafts = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const lines = [
    'Civic Help Setu — Official Notice Translation & Verification Summary',
    'Independent informational tool — NOT a government portal or legal advice.',
    'Original-notice precedence: The published official notice in its authoritative language ALWAYS prevails.',
    `Snapshot date: ${referenceDate}`,
    `Exported drafts: ${drafts.length}`,
    '',
  ];

  drafts.forEach((d, idx) => {
    lines.push(`--- Draft ${idx + 1}: ${d.noticeRefMasked} ---`);
    lines.push(`Jurisdiction: ${d.stateCode} (${d.tier})`);
    lines.push(`Review Status: ${d.reviewStatus}`);
    lines.push(`Official Source: ${d.sourceUrl}`);
    lines.push(`Last Verified: ${d.lastVerifiedDate}`);
    lines.push(`Plain EN: ${d.plainEn}`);
    lines.push(`Plain HI: ${d.plainHi}`);
    lines.push(`Change Note: ${d.changeNote || '—'}`);
    lines.push('');
  });

  return lines.join('\n');
}

export function buildCsvExport(drafts = []) {
  const header = [
    'noticeRefMasked',
    'stateCode',
    'tier',
    'reviewStatus',
    'sourceUrl',
    'lastVerifiedDate',
    'plainEn',
    'plainHi',
    'changeNote',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = drafts.map((d) =>
    [
      d.noticeRefMasked,
      d.stateCode,
      d.tier,
      d.reviewStatus,
      d.sourceUrl,
      d.lastVerifiedDate,
      d.plainEn,
      d.plainHi,
      d.changeNote || '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}
