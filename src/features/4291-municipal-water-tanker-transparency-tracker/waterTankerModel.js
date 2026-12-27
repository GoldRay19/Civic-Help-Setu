// Based on #3838 model structure, adapted for #4291
import {
  validateJurisdiction,
  getApplicabilityLabel,
  getApplicabilityDetails,
} from '../../services/jurisdictionService.js';
import { isOfficialSource } from '../../services/correctionBannerService.js';
import { isRealDate, FORBIDDEN_TANKER_FIELDS } from './waterTankerContract.js';
import { redactPersonalData, minimizeForExternal } from '../../utils/dataMinimization.js';

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
]);

export const SERVICE_TYPES = Object.freeze([
  'piped_interruption',
  'emergency_tanker',
  'paid_tanker',
  'standpost_refill',
  'water_quality_advisory',
]);

export const NOTICE_KINDS = Object.freeze([
  'outage',
  'restoration',
  'tanker_roster',
  'quality_advisory',
]);

export const DATA_STATUSES = Object.freeze([
  'supported',
  'missing',
  'conflicting',
  'unverified',
  'unavailable',
]);

export const LINK_STATUSES = Object.freeze(['active', 'stale', 'broken', 'unverified']);

export const JOURNEY_STAGES = Object.freeze([
  'check_notice',
  'verify_rules',
  'prepare_documents',
  'log_booking',
  'track_delivery',
  'report_or_escalate',
]);

export const PROGRESS_STATUSES = Object.freeze([
  'not_started',
  'in_progress',
  'awaiting_tanker',
  'delivered',
  'missed_observed',
  'escalated_externally',
]);

export const REPORT_CATEGORIES = Object.freeze([
  'missed_delivery',
  'short_quantity',
  'tariff_overcharge',
  'outage_notice_correction',
  'stale_or_broken_link',
  'conflicting_rule_discrepancy',
  'booking_channel_broken',
  'unnotified_service_denial',
  'general_correction',
]);

export const REVIEW_DECISIONS = Object.freeze([
  'pending_review',
  'approved',
  'needs_correction',
  'rejected',
  'retired',
]);

export const SUPPRESSION_THRESHOLD = 5;
export const BOARD_SCHEMA_VERSION = 1;
export const DEFAULT_RULE_FRESHNESS_DAYS = Object.freeze({
  SUPPRESSION_THRESHOLD: 5,
  schedule: 30,
  helpline: 60,
  tariff: 90,
  charter: 180,
});

const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const ISO_ZONE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const YEAR_RE = /^(?:20\d{2}|20\d{2}-\d{2})$/;

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function isRealDate(dateString) {
  if (typeof dateString !== 'string') return false;
  const trimmed = dateString.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return true;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) return true;
  return false;
}

function isValidTariffYear(year) {
  if (typeof year !== 'string') return false;
  return /^(20\d{2}|20\d{2}-\d{2})$/.test(year.trim());
}

/**
 * Validates an official source provenance block.
 * Ensures URL safety, issuing office, verification timestamp, and link status.
 */
export function validateSourceProvenance(source, { now = Date.now(), label = 'source' } = {}) {
  const errors = [];
  if (!isObject(source)) {
    return [`${label}: source metadata object is required.`];
  }
  if (!source.sourceTitle || typeof source.sourceTitle !== 'string' || source.sourceTitle.trim().length === 0) {
    errors.push(`${label}.sourceTitle: source title is required and must be a non-empty string.`);
  }
  if (!source.issuingAuthority || typeof source.issuingAuthority !== 'string' || source.issuingAuthority.trim().length === 0) {
    errors.push(`${label}.issuingAuthority: issuing authority is required and must be a non-empty string.`);
  }
  if (source.sourceUrl) {
    if (typeof source.sourceUrl !== 'string' || !source.sourceUrl.trim()) {
      errors.push(`${label}.sourceUrl: source URL must be a non-empty string.`);
    } else {
      try {
        const parsed = new URL(source.sourceUrl.trim());
        if (parsed.username || parsed.password) {
          errors.push(`${label}.sourceUrl: URL must not contain embedded usernames or passwords.`);
        }
        if (!isOfficialSource(source.sourceUrl)) {
          errors.push(`${label}.sourceUrl: must be an official source on .gov.in or .nic.in domain.`);
        }
      } catch {
        errors.push(`${label}.sourceUrl: must be a valid https:// URL.`);
      }
    }
  }
  if (source.linkStatus !== undefined && !LINK_STATUSES.includes(source.linkStatus)) {
    errors.push(`${label}.linkStatus: must be one of ${LINK_STATUSES.join(', ')}.`);
  }
  if (source.publishedAt !== undefined && source.publishedAt !== null) {
    const pubMs = source.publishedAt ? new Date(source.publishedAt).getTime() : NaN;
    if (Number.isNaN(pubMs)) {
      errors.push(`${label}.publishedAt: must be a valid YYYY-MM-DD or timezone-aware ISO timestamp.`);
    } else if (pubMs > now + DAY_MS) {
      errors.push(`${label}.publishedAt: publication timestamp cannot be in the future.`);
    }
  }
  if (source.verifiedAt !== undefined && source.verifiedAt !== null) {
    const verifiedMs = new Date(source.verifiedAt).getTime();
    if (Number.isNaN(verifiedMs)) {
      errors.push(`${label}.verifiedAt: timezone-aware ISO verification timestamp is required.`);
    } else if (verifiedMs > now + DAY_MS) {
      errors.push(`${label}.verifiedAt: verification timestamp cannot be in the future.`);
    }
  }
  if (Array.isArray(FORBIDDEN_TANKER_FIELDS)) {
    FORBIDDEN_TANKER_FIELDS.forEach(field => {
      if (source[field]) {
        errors.push(`${label}.${field}: forbidden field - never collect or store ${field}.`);
      }
    });
  }
  return errors;
}

/**
 * Evaluates source freshness, expiry, and link availability.
 * Never treats stale, broken, expired, or unverified links as current verified facts.
 */
export function evaluateSourceStatus(source, { now = Date.now(), freshnessDays = 90 } = {}) {
  const linkStatus = source?.linkStatus || 'active';
  const verifiedMs = source?.verifiedAt ? new Date(source.verifiedAt).getTime() : NaN;
  const nowMs = now instanceof Date ? now.getTime() : (typeof now === 'number' ? now : Date.now());

  if (!Number.isNaN(verifiedMs) && verifiedMs < nowMs - 365 * DAY_MS) {
    return {
      status: 'expired',
      isCurrent: false,
      label: 'Expired source or notice window',
      warning: 'The source verification timestamp exceeds one year. Confirm current orders directly with the authority.',
    };
  }

  if (linkStatus === 'broken') {
    return {
      status: 'broken_link',
      isCurrent: false,
      label: 'Broken / unreachable source link',
      warning: 'The linked official source returned unreachable or moved during verification. Do not rely on cached details alone.',
    };
  }

  if (Number.isNaN(verifiedMs) || linkStatus === 'unverified') {
    return {
      status: 'unverified',
      isCurrent: false,
      label: 'Unverified verification timestamp',
      warning: 'Source timestamp is missing, invalid, or unverified. Confirm directly with the official water board.',
    };
  }

  const ageMs = nowMs - verifiedMs;
  const ageDays = Math.floor(ageMs / DAY_MS);
  const maxDays = freshnessDays > 0 ? freshnessDays : 90;

  if (linkStatus === 'stale' || ageMs > maxDays * DAY_MS) {
    return {
      status: 'stale',
      ageDays,
      maxDays,
      isCurrent: false,
      label: `Stale link / check (${ageDays}d old; limit ${maxDays}d)`,
      warning: `Source was last checked ${ageDays} days ago (exceeding ${maxDays}-day check window). Verify before acting.`,
    };
  }

  return {
    status: 'current',
    ageDays,
    maxDays,
    isCurrent: true,
    label: `Verified ${ageDays}d ago`,
    warning: null,
  };
}

/**
 * Validates a jurisdiction-aware water tanker rule record.
 */
export function validateServiceRuleRecord(record, { now = Date.now() } = {}) {
  const errors = [];

  if (!record || typeof record !== 'object') {
    return ['Record must be an object.'];
  }

  const scan = (node, path) => {
    if (Array.isArray(node)) {
      node.forEach((item, idx) => scan(item, `${path}[${idx}]`));
      return;
    }
    if (node === null || typeof node !== 'object') return;
    for (const [key, val] of Object.entries(node)) {
      if (FORBIDDEN_TANKER_FIELDS.includes(key)) {
        errors.push(`${path || key}: forbidden field by privacy or anti-speculation policy.`);
      }
      scan(val, `${path || key}.${key}`);
    }
  };
  scan(record, '');

  if (!record.id || typeof record.id !== 'string' || !SLUG_RE.test(record.id)) {
    errors.push('id: lowercase kebab-case identifier is required.');
  }

  if (!record.authorityId || typeof record.authorityId !== 'string' || !SLUG_RE.test(record.authorityId)) {
    errors.push('authorityId: lowercase kebab-case authority identifier is required.');
  }

  if (!record.authorityName || typeof record.authorityName !== 'string' || record.authorityName.trim().length === 0) {
    errors.push('authorityName: authority name is required and must be a non-empty string.');
  }

  if (!record.authorityLevel || !AUTHORITY_LEVELS.includes(record.authorityLevel)) {
    errors.push(`authorityLevel: must be one of ${AUTHORITY_LEVELS.join(', ')}.`);
  }

  if (!record.serviceType || !SERVICE_TYPES.includes(record.serviceType)) {
    errors.push(`serviceType: must be one of ${SERVICE_TYPES.join(', ')}.`);
  }

  if (!record.dataStatus || !DATA_STATUSES.includes(record.dataStatus)) {
    errors.push(`dataStatus: must be one of ${DATA_STATUSES.join(', ')}.`);
  }

  if (!record.tariffYear || !isValidTariffYear(record.tariffYear)) {
    errors.push('tariffYear: visible scheme/tariff year (e.g. "2026" or "2026-27") is required.');
  }

  if (!record.effectiveFrom || !isRealDate(record.effectiveFrom)) {
    errors.push('effectiveFrom: valid YYYY-MM-DD effective start date is required.');
  }

  if (record.effectiveTo !== undefined && record.effectiveTo !== null) {
    if (!isRealDate(record.effectiveTo)) {
      errors.push('effectiveTo: must be null or a valid YYYY-MM-DD date.');
    } else if (isRealDate(record.effectiveFrom) && new Date(record.effectiveFrom) > new Date(record.effectiveTo)) {
      errors.push('effectiveTo: cannot precede effectiveFrom.');
    }
  }

  if (record.jurisdiction) {
    const jErrors = validateJurisdiction(record.jurisdiction);
    for (const je of jErrors) {
      errors.push(`jurisdiction: ${je}`);
    }
  } else {
    errors.push('jurisdiction: jurisdiction object is required.');
  }

  if (!Array.isArray(record.wards) || record.wards.length === 0) {
    errors.push('wards: at least one ward or locality coverage entry is required.');
  }

  if (!record.feeRule || typeof record.feeRule !== 'object') {
    errors.push('feeRule: fee rule object is required.');
  } else {
    if (typeof record.feeRule.rateInr !== 'number' || record.feeRule.rateInr < 0) {
      errors.push('feeRule.rateInr: non-negative statutory rate is required.');
    }
    if (typeof record.feeRule.capacityLitres !== 'number' || record.feeRule.capacityLitres <= 0) {
      errors.push('feeRule.capacityLitres: positive capacity in litres is required.');
    }
    if (!record.feeRule.freeQuotaRule || typeof record.feeRule.freeQuotaRule !== 'string' || record.feeRule.freeQuotaRule.trim().length === 0) {
      errors.push('feeRule.freeQuotaRule: free supply criteria or unavailable notice is required.');
    }
    errors.push(...validateSourceProvenance(record.feeRule.source, { now, label: 'feeRule.source' }));
  }

  if (!record.bookingRule || typeof record.bookingRule !== 'object') {
    errors.push('bookingRule: booking rule object is required.');
  } else {
    if (!record.bookingRule.summary || typeof record.bookingRule.summary !== 'string' || record.bookingRule.summary.trim().length === 0) {
      errors.push('bookingRule.summary: rule summary is required.');
    }
    if (typeof record.bookingRule.consumerIdRequired !== 'boolean') {
      errors.push('bookingRule.consumerIdRequired: boolean flag is required.');
    }
    errors.push(...validateSourceProvenance(record.bookingRule.source, { now, label: 'bookingRule.source' }));
  }

  if (!Array.isArray(record.procedures) || record.procedures.length === 0) {
    errors.push('procedures: at least one source-linked procedural step is required.');
  } else {
    record.procedures.forEach((step, idx) => {
      if (!step || typeof step !== 'object') {
        errors.push(`procedures[${idx}]: each step must be an object.`);
        return;
      }
      if (!step.title || typeof step.title !== 'string' || step.title.trim().length === 0) {
        errors.push(`procedures[${idx}]: title is required.`);
      }
      if (!step.plainTitle || typeof step.plainTitle !== 'string' || step.plainTitle.trim().length === 0) {
        errors.push(`procedures[${idx}]: plainTitle is required.`);
      }
      errors.push(...validateSourceProvenance(step.source, { now, label: `procedures[${idx}].source` }));
    });
  }

  errors.push(...validateSourceProvenance(record.source, { now, label: 'source' }));

  if (!Array.isArray(record.correctionHistory)) {
    errors.push('correctionHistory: auditable correction history array is required.');
  }

  return errors;
}

/**
 * Validates a jurisdiction-aware water supply interruption or tanker allocation notice.
 */
export function validateInterruptionNotice(notice, { now = Date.now() } = {}) {
  const errors = [];

  if (!notice || typeof notice !== 'object') {
    return ['Notice must be an object.'];
  }

  const scan = (node, path) => {
    if (Array.isArray(node)) {
      node.forEach((item, idx) => scan(item, `${path}[${idx}]`));
      return;
    }
    if (node === null || typeof node !== 'object') return;
    for (const [key, val] of Object.entries(node)) {
      if (FORBIDDEN_TANKER_FIELDS.includes(key)) {
        errors.push(`${path || key}: forbidden field by privacy or anti-speculation policy.`);
      }
      scan(val, `${path || key}.${key}`);
    }
  };
  scan(notice, '');

  if (!notice.id || typeof notice.id !== 'string' || !SLUG_RE.test(notice.id)) {
    errors.push('id: lowercase kebab-case notice ID is required.');
  }

  if (!notice.authorityId || typeof notice.authorityId !== 'string' || !SLUG_RE.test(notice.authorityId)) {
    errors.push('authorityId: lowercase kebab-case authorityId is required.');
  }

  if (!notice.kind || !NOTICE_KINDS.includes(notice.kind)) {
    errors.push(`kind: must be one of ${NOTICE_KINDS.join(', ')}.`);
  }

  if (!notice.noticeYear || !isValidTariffYear(notice.noticeYear)) {
    errors.push('noticeYear: visible notice/scheme year is required.');
  }

  if (notice.jurisdiction) {
    const jErrors = validateJurisdiction(notice.jurisdiction);
    for (const je of jErrors) {
      errors.push(`jurisdiction: ${je}`);
    }
  } else {
    errors.push('jurisdiction: jurisdiction object is required.');
  }

  if (!Array.isArray(notice.affectedWards) || notice.affectedWards.length === 0) {
    errors.push('affectedWards: at least one affected ward or locality is required.');
  }

  if (!notice.message || typeof notice.message !== 'string' || notice.message.trim().length === 0) {
    errors.push('message: verbatim official notice summary is required.');
  }

  if (!notice.dataStatus || !DATA_STATUSES.includes(notice.dataStatus)) {
    errors.push(`dataStatus: must be one of ${DATA_STATUSES.join(', ')}.`);
  }

  if (!Number.isInteger(notice.revision) || notice.revision < 1) {
    errors.push('revision: positive integer revision is required.');
  }

  const issuedMs = notice.issuedAt ? new Date(notice.issuedAt).getTime() : NaN;
  if (Number.isNaN(issuedMs)) {
    errors.push('issuedAt: timezone-aware ISO timestamp is required.');
  } else if (issuedMs > Date.now() + DAY_MS) {
    errors.push('issuedAt: cannot be in the future.');
  }

  const fromMs = notice.effectiveFrom ? new Date(notice.effectiveFrom).getTime() : NaN;
  if (Number.isNaN(fromMs)) {
    errors.push('effectiveFrom: timezone-aware ISO timestamp is required.');
  }

  const toMs = notice.effectiveTo ? new Date(notice.effectiveTo).getTime() : NaN;
  if (Number.isNaN(toMs)) {
    errors.push('effectiveTo: timezone-aware ISO timestamp is required.');
  } else if (!Number.isNaN(fromMs) && toMs <= fromMs) {
    errors.push('effectiveTo: must be strictly later than effectiveFrom.');
  }

  errors.push(...validateSourceProvenance(notice.source, { now, label: 'notice.source' }));

  if (!Array.isArray(notice.correctionHistory)) {
    errors.push('correctionHistory: auditable correction history array is required.');
  }

  return errors;
}

/**
 * Evaluates notice lifecycle and detects conflicts.
 */
export function buildBoardSnapshot(
  { services = [], notices = [] } = {},
  { now = Date.now(), noticeStaleHours = 48 } = {}
) {
  const validServices = [];
  const rejectedServices = [];
  const seenServiceIds = new Set();
  const duplicateServices = [];

  for (const svc of services) {
    const errs = validateServiceRuleRecord(svc, { now });
    if (errs.length > 0) {
      rejectedServices.push({ id: svc?.id || null, errors: errs, record: svc });
      continue;
    }
    if (seenServiceIds.has(svc.id)) {
      duplicateServices.push({ id: svc.id, reason: 'Duplicate service record ID skipped.' });
      continue;
    }
    seenServiceIds.add(svc.id);
    const sourceStatus = evaluateSourceStatus(svc.source, {
      now,
      freshnessDays: svc.source?.freshnessDays || 90,
    });
    const feeStatus = evaluateSourceStatus(svc.feeRule.source, {
      now,
      freshnessDays: svc.feeRule.source?.freshnessDays || 90,
    });
    validServices.push({
      ...svc,
      sourceEvaluation: sourceStatus,
      feeEvaluation: feeStatus,
    });
  }

  const validNotices = [];
  const rejectedNotices = [];
  const seenNoticeIds = new Set();
  const duplicateNotices = [];

  for (const notice of notices) {
    const errs = validateInterruptionNotice(notice, { now });
    if (errs.length > 0) {
      rejectedNotices.push({ id: notice?.id || null, errors: errs, record: notice });
      continue;
    }
    if (seenNoticeIds.has(notice.id)) {
      duplicateNotices.push({ id: notice.id, reason: 'Duplicate notice ID skipped.' });
      continue;
    }
    seenNoticeIds.add(notice.id);
    validNotices.push(notice);
  }

  const conflicts = detectBoardConflicts({ services: validServices, currentNotices: validNotices });

  const currentNotices = [];
  const archivedNotices = [];

  const sortedNotices = [...validNotices].sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());

  for (const notice of sortedNotices) {
    const sourceEval = evaluateSourceStatus(notice.source, {
      now,
      freshnessDays: notice.source?.freshnessDays || 7,
      expiresAt: notice.effectiveTo,
    });

    const replacement = validNotices.find(n => n.corrects === notice.id);
    const effectiveToMs = new Date(notice.effectiveTo).getTime();
    const issuedMs = new Date(notice.issuedAt).getTime();

    if (replacement) {
      archivedNotices.push({
        ...notice,
        sourceEvaluation: sourceEval,
        archivedBecause: 'corrected',
        supersededById: replacement.id,
      });
    } else if (effectiveToMs <= now) {
      archivedNotices.push({
        ...notice,
        sourceEvaluation: sourceEval,
        archivedBecause: 'expired',
      });
    } else {
      const noticeAgeHours = Math.max(0, (now - issuedMs) / HOUR_MS);
      const staleNotice =
        noticeAgeHours > noticeStaleHours ||
        sourceEval.status === 'stale' ||
        sourceEval.status === 'broken_link' ||
        sourceEval.status === 'unverified';

      currentNotices.push({
        ...notice,
        sourceEvaluation: sourceEval,
        stale: staleNotice,
      });
    }
  }

  return {
    services: validServices,
    rejectedServices,
    duplicateServices,
    currentNotices,
    archivedNotices,
    rejectedNotices,
    duplicateNotices,
    conflicts,
  };
}

/**
 * Detects cross-source conflicts.
 */
export function detectBoardConflicts({ services = [], currentNotices = [] } = {}) {
  const conflicts = [];

  currentNotices.forEach((a, i) => {
    currentNotices.slice(i + 1).forEach((b) => {
      if (a.source?.sourceUrl === b.source?.sourceUrl) return;
      const aStates = a.jurisdiction?.states || [];
      const bStates = b.jurisdiction?.states || [];
      const sameState = aStates.length > 0 && bStates.length > 0 && aStates[0] === bStates[0];
      if (!sameState) return;

      const bWards = new Set((b.affectedWards || []).map(w => w.toLowerCase().replace(/\s+/g, ' ')));
      const sharedWards = (a.affectedWards || []).filter(w => bWards.has(w.toLowerCase().replace(/\s+/g, ' ')));
      if (sharedWards.length === 0) return;

      const pairKinds = [a.kind, b.kind].sort().join(',');
      const supplyDisagreement = pairKinds === 'outage,restoration';
      const qualityDisagreement = a.kind === 'quality_advisory' && b.kind === 'quality_advisory' && a.message.trim() !== b.message.trim();

      if (supplyDisagreement || qualityDisagreement) {
        conflicts.push({
          type: supplyDisagreement ? 'supply_status_conflict' : 'quality_wording_conflict',
          jurisdictionLabel: a.jurisdictionLabel || a.jurisdiction?.localBody || 'Municipal Ward',
          wards: sharedWards,
          recordIds: [a.id, b.id],
          sources: [a.source?.sourceTitle, b.source?.sourceTitle],
          summary: supplyDisagreement
            ? `Different official sources disagree on outage vs restoration for ${sharedWards.join(', ')}. Both notices are displayed; verify before relying on either.`
            : `Official quality advisories carry differing wording for ${sharedWards.join(', ')}. Confirm with the issuing water board.`,
        });
      }
    });
  });

  services.forEach((a, i) => {
    services.slice(i + 1).forEach((b) => {
      if (a.authorityId !== b.authorityId || a.serviceType !== b.serviceType) return;
      if (a.feeRule?.rateInr !== b.feeRule?.rateInr || a.feeRule?.capacityLitres !== b.feeRule?.capacityLitres) {
        conflicts.push({
          type: 'fee_rule_conflict',
          jurisdictionLabel: a.jurisdictionLabel || a.authorityName,
          wards: a.wards || [],
          recordIds: [a.id, b.id],
          sources: [a.feeRule?.source?.sourceTitle, b.feeRule?.source?.sourceTitle],
          summary: `Conflicting statutory tanker tariff rules found for ${a.authorityName} (${a.tariffYear} vs ${b.tariffYear}): ${a.feeRule.rateInr} vs ${b.feeRule.rateInr}. Confirm with the authority before paying.`,
        });
      }
    });
  });

  return conflicts;
}

/**
 * Safely imports records.
 */
export function importBoardRecords(existing = [], incoming = [], { kind = 'notice', now = Date.now() } = {}) {
  const validator = kind === 'service' ? validateServiceRuleRecord : validateInterruptionNotice;
  const byId = new Map(existing.filter((item) => item?.id).map((item) => [item.id, item]));
  const accepted = [];
  const rejected = [];
  const duplicates = [];
  const conflicts = [];

  incoming.forEach((item, index) => {
    const errors = validator(item, { now });
    if (errors.length > 0) {
      rejected.push({ index, id: item?.id || null, errors });
      return;
    }
    if (byId.has(item.id)) {
      const prior = byId.get(item.id);
      const differs = kind === 'service'
        ? prior.feeRule?.rateInr !== item.feeRule?.rateInr
          || prior.source?.sourceUrl !== item.source?.sourceUrl
        : noticeMessageKey(prior) !== noticeMessageKey(item);
      if (differs) {
        conflicts.push({ index, id: item.id, reason: 'Conflicting record content for existing ID.' });
      } else {
        duplicates.push({ index, id: item.id, reason: 'Exact duplicate ID skipped.' });
      }
      return;
    }
    byId.set(item.id, item);
    accepted.push(item);
  });

  return {
    accepted,
    rejected,
    duplicates,
    conflicts,
    merged: Array.from(byId.values()),
  };
}

function noticeMessageKey(notice) {
  return [
    (notice.message || '').trim().toLowerCase(),
    (notice.effectiveTo || '').trim(),
    (notice.effectiveFrom || '').trim(),
  ].filter(Boolean).join('|');
}

/**
 * Privacy scanner.
 */
export function scanSensitiveWaterInput(input) {
  const value = typeof input === 'string' ? input : '';
  if (!value.trim()) return { ok: true, matches: [] };
  const matches = [];
  const OTP_OR_SECRET_PATTERNS = [
    { code: 'otp', label: 'OTP / verification PIN', re: /\b(?:otp|one[\s-]?time[\s-]?password|upi[\s-]?pin|cvv|mpin)\b/i },
    { code: 'password', label: 'password or credential', re: /\b(?:password|passcode|secret[\s_-]?key|auth[\s_-]?token)\b/i },
    { code: 'aadhaar', label: 'Aadhaar-like 12-digit ID', re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
    { code: 'pan', label: 'PAN identifier', re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
    { code: 'phone', label: 'personal phone number', re: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
    { code: 'email', label: 'email address', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
    { code: 'door_number', label: 'exact flat/house/door number', re: /\b(?:flat|house|door|plot)\s*(?:no\.?|#)?\s*[a-z0-9/-]{1,12}\b/i },
    { code: 'bank', label: 'bank / IFSC / card reference', re: /\b(?:ifsc\s*[:=]?\s*[A-Z]{4}0[A-Z0-9]{6}|bank\s*account)\b/i },
  ];
  for (const rule of OTP_OR_SECRET_PATTERNS) {
    if (rule.re.test(value)) {
      matches.push({ code: rule.code, label: rule.label });
    }
  }
  return { ok: matches.length === 0, matches };
}

/**
 * Masks location text.
 */
export function maskLocationText(rawLandmark, ward = '', authorityLabel = '') {
  const cleaned = minimizeForExternal(rawLandmark || '');
  const masked = cleaned
    .replace(/\b(?:flat|house|door|plot)\s*(?:no\.?|#)?\s*[a-z0-9/-]{1,12}\b/gi, '[Unit Masked]')
    .trim();
  const base = masked || 'Ward / Locality only';
  return [base, ward, authorityLabel].filter(Boolean).join(' • ');
}

/**
 * Builds service gap summaries.
 */
export function buildServiceGapSummary(aggregates = [], { threshold = 5 } = {}) {
  const rows = [];
  let suppressedCount = 0;
  let totalReported = 0;

  for (const entry of aggregates) {
    if (!entry || typeof entry !== 'object') continue;
    const count = Number.isFinite(entry.count) ? Math.max(0, Math.floor(entry.count)) : 0;
    totalReported += count;
    const isSuppressed = count > 0 && count < threshold;
    if (isSuppressed) suppressedCount += 1;

    rows.push({
      authorityId: entry.authorityId || 'unknown',
      ward: entry.ward || 'Unspecified ward',
      category: entry.category || entry.reportType || 'missed_delivery',
      jurisdictionLabel: entry.jurisdictionLabel || 'Municipal ward',
      tariffYear: entry.tariffYear || 'Current cycle',
      count: isSuppressed ? null : count,
      suppressed: isSuppressed,
      countDisplay:
        count === 0
          ? '0 recorded'
          : isSuppressed
            ? `Fewer than ${threshold} (suppressed for privacy)`
            : `${count} citizen observation(s)`,
      classificationLabel: 'Citizen-reported observation — not a verified municipal finding',
    });
  }

  return {
    threshold,
    totalReported,
    suppressedCount,
    rows,
    disclaimer:
      `Gap summaries reflect unverified citizen observations aggregated by ward. Counts below ${threshold} are suppressed to protect privacy and never prove service failure or entitlement.`,
  };
}

/**
 * Generates printable summary text.
 */
export function buildPrintableSummaryText({ service, notice = null, progress, now = new Date() }) {
  const timestamp = (now instanceof Date ? now : new Date(now)).toISOString();
  const jurisdiction = service ? getApplicabilityLabel(service) : 'Unspecified jurisdiction';
  const maskedPlace = maskLocationText(
    progress?.localityLandmark,
    progress?.selectedWard || service?.wards?.[0],
    service?.authorityName
  );
  const checkedItems = Array.isArray(progress?.checkedDocs) ? progress.checkedDocs : [];
  const docLines = (service?.procedures || []).map((step, idx) => {
    const done = checkedItems.includes(step.id || idx);
    return `  [${done ? 'x' : ' '}] ${step.title} (Source verified: ${step.source?.verifiedAt || 'Unknown'})`;
  });

  return [
    'MUNICIPAL WATER TANKER ALLOCATION & DELIVERY TRANSPARENCY TRACKER',
    'Status: Citizen-prepared summary — NOT an official government filing or verified finding.',
    `Generated: ${timestamp}`,
    '',
    'JURISDICTION & APPLICABLE CYCLE',
    `- Jurisdiction: ${jurisdiction}`,
    `- Authority: ${service?.authorityName || 'Unavailable'} (${service?.authorityId || 'unknown'})`,
    `- Tariff / Scheme Year: ${service?.tariffYear || 'Unavailable'}`,
    `- Effective Window: ${service?.effectiveFrom || 'Unknown'} to ${service?.effectiveTo || 'Ongoing / Check official notice'}`,
    `- Statutory Fee Rule: ${service?.feeRule?.rateInr ?? 'N/A'} per ${service?.feeRule?.capacityLitres ?? 'N/A'} L (${service?.feeRule?.freeQuotaRule || 'Verify with board'})`,
    '',
    'LINKED INTERRUPTION / ALLOCATION NOTICE',
    notice
      ? `- Notice ID: ${notice.id} (Rev ${notice.revision}, Year ${notice.noticeYear})\n- Effective: ${notice.effectiveFrom} to ${notice.effectiveTo}\n- Wording: ${notice.message}\n- Notice Source: ${notice.source?.sourceUrl || 'Unavailable'} (Verified: ${notice.source?.verifiedAt || 'Unknown'})`
      : '- No active interruption notice selected. Missing notice does not mean supply is normal.',
    '',
    'PRIVATE PROGRESS & MASKED REQUEST DETAILS (ZERO-PII)',
    `- Journey Stage: ${progress?.stage || 'check_notice'}`,
    `- User-Entered Delivery Status: ${progress?.progressStatus || 'not_started'}`,
    `- Masked Locality / Ward: ${maskedPlace}`,
    `- Booking Reference (if entered): ${progress?.bookingRef ? redactPersonalData(progress.bookingRef) : 'Not recorded'}`,
    '',
    'SOURCE-LINKED PROCEDURE & DOCUMENT CHECKLIST',
    ...(docLines.length ? docLines : ['  None recorded']),
    '',
    'OFFICIAL PROVENANCE & BOUNDARIES',
    `- Primary Source: ${service?.source?.sourceTitle || 'Official Charter'} (${service?.source?.sourceUrl || 'Unavailable'})`,
    `- Source Verified Timestamp: ${service?.source?.verifiedAt || 'Unknown'}`,
    `- Tariff Order URL: ${service?.feeRule?.source?.sourceUrl || 'Unavailable'} (Verified: ${service?.feeRule?.source?.verifiedAt || 'Unknown'})`,
    '- Private scratch notes are excluded from this shareable summary.',
    '- Civic Help Setu does not guarantee eligibility, tariff exemption, water potability, or tanker dispatch.',
  ].join('\n');
}

/**
 * Appends correction history entry.
 */
export function appendCorrectionHistory(history = [], { actor, action, targetId, previousSummary, newSummary, reason, sourceUrl, timestamp }) {
  if (!actor || typeof actor !== 'string' || actor.trim().length === 0) {
    return { ok: false, error: 'Actor is required and must be a non-empty string.' };
  }
  if (!action || typeof action !== 'string' || action.trim().length === 0) {
    return { ok: false, error: 'Action is required and must be a non-empty string.' };
  }
  if (!reason || typeof reason !== 'string' || reason.trim().length < 5) {
    return { ok: false, error: 'Reason is required and must be at least 5 characters.' };
  }
  const entry = {
    revision: (Array.isArray(history) ? history.length : 0) + 1,
    timestamp: timestamp || new Date().toISOString(),
    actor: actor.trim(),
    action: action.trim(),
    targetId: targetId || 'record',
    previousSummary: previousSummary || 'Initial baseline',
    newSummary: newSummary || 'Updated after source check',
    reason: reason.trim(),
    sourceUrl: sourceUrl || null,
  };
  return {
    ok: true,
    entry,
    history: [...(Array.isArray(history) ? history : []), entry],
  };
}

/**
 * Builds auditable correction ledger.
 */
export function buildAuditableCorrectionLedger({ services = [], notices = [] } = {}) {
  const entries = [];
  for (const svc of services) {
    for (const item of svc.correctionHistory || []) {
      entries.push({
        ...item,
        recordType: 'service_rule',
        recordId: svc.id,
        jurisdictionLabel: getApplicabilityLabel(svc),
        year: svc.tariffYear,
      });
    }
  }
  for (const notice of notices) {
    for (const item of notice.correctionHistory || []) {
      entries.push({
        ...item,
        recordType: 'interruption_notice',
        recordId: notice.id,
        jurisdictionLabel: getApplicabilityLabel(notice),
        year: notice.noticeYear,
      });
    }
  }
  return entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

/**
 * Creates initial private progress state.
 */
export function createInitialPrivateProgress(service = null, notice = null) {
  return {
    schema: 1,
    serviceId: service?.id || '',
    noticeId: notice?.id || '',
    revisionSignature: computeBoardRevisionSignature(service, notice),
    stage: 'check_notice',
    progressStatus: 'not_started',
    checkedDocs: [],
    bookingRef: '',
    localityLandmark: '',
    selectedWard: notice?.affectedWards?.[0] || service?.wards?.[0] || '',
    privateNotes: '',
    updatedAt: null,
  };
}

/**
 * Computes revision signature.
 */
export function computeBoardRevisionSignature(service, notice = null) {
  return JSON.stringify({
    serviceId: service?.id || null,
    tariffYear: service?.tariffYear || null,
    effectiveFrom: service?.effectiveFrom || null,
    effectiveTo: service?.effectiveTo || null,
    rateInr: service?.feeRule?.rateInr ?? null,
    serviceVerifiedAt: service?.source?.verifiedAt || null,
    noticeId: notice?.id || null,
    noticeRevision: notice?.revision ?? null,
    noticeVerifiedAt: notice?.source?.verifiedAt || null,
  });
}

/**
 * Exports private draft JSON.
 */
export function exportPrivateDraftJson(progress, service, notice = null) {
  return JSON.stringify(
    {
      schema: 1,
      serviceId: service?.id || progress?.serviceId || '',
      noticeId: notice?.id || progress?.noticeId || '',
      revisionSignature: computeBoardRevisionSignature(service, notice),
      stage: 'check_notice',
      progressStatus: 'not_started',
      checkedDocs: [],
      bookingRef: progress?.bookingRef || '',
      localityLandmark: progress?.localityLandmark || '',
      selectedWard: progress?.selectedWard || '',
      privateNotes: progress?.privateNotes || '',
    },
    null,
    2
  );
}

/**
 * Imports private draft JSON.
 */
export function importPrivateDraftJson(rawText, service, notice = null) {
  const parsed = JSON.parse(rawText);
  if (parsed.schema !== 1) {
    throw new Error('Unsupported draft schema.');
  }
  if (parsed.serviceId !== (service?.id || '')) {
    throw new Error('Draft belongs to a different water authority or service.');
  }
  const sensitiveCheck = scanSensitiveWaterInput(
    `${parsed.bookingRef || ''} ${parsed.localityLandmark || ''} ${parsed.privateNotes || ''}`
  );
  if (!sensitiveCheck.ok) {
    throw new Error('Draft contains sensitive identifiers or credentials and cannot be imported.');
  }

  const currentSig = computeBoardRevisionSignature(service, notice);
  const sourceChanged = parsed.revisionSignature !== currentSig;

  return {
    sourceChanged,
    progress: {
      schema: 1,
      serviceId: parsed.serviceId,
      noticeId: sourceChanged ? notice?.id || '' : parsed.noticeId || '',
      revisionSignature: currentSig,
      stage: sourceChanged ? 'check_notice' : 'check_notice',
      progressStatus: sourceChanged ? 'not_started' : 'not_started',
      checkedDocs: sourceChanged ? [] : [],
      bookingRef: parsed.bookingRef || '',
      localityLandmark: parsed.localityLandmark || '',
      selectedWard: parsed.selectedWard || '',
      privateNotes: parsed.privateNotes || '',
      updatedAt: null,
    },
  };
}
