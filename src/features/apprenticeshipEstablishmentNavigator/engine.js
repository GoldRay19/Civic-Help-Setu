/**
 * @file engine.js
 * @description Pure domain logic for the Apprenticeship Establishment Compliance
 * and Training Record Verification Navigator (Issue #6217):
 * - Official URL allowlist validation (reusing shared `safeHttpUrl`)
 * - Strict ISO date parsing & leap-year boundary validation
 * - Freshness, staleness, future-effective, and supersession evaluation
 * - Record validation & authoritative-vs-editorial separation enforcement
 * - Conflict detection across scheme circulars and notification bases
 * - Jurisdiction, pathway, stage, status, and keyword filtering
 * - Scenario evaluation for contract amendments, training transfers, and delayed certification
 * - Privacy guard blocking bank credentials, Aadhaar, PAN, OTPs, passwords, and ID scans
 * - Resilient source loader exposing loading/ready/empty/stale/error/unavailable states
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLD_DAYS,
  RECOVERY_STATES,
  buildDefaultCatalog,
} from './catalog.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const PROHIBITED_PATTERNS = Object.freeze([
  {
    code: 'data_uri_scan',
    label: 'embedded file or document scan',
    regex: /data:(?:image|application)\/[a-z0-9.+-]+;base64,/i,
  },
  {
    code: 'aadhaar',
    label: '12-digit Aadhaar-like number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
  {
    code: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i,
  },
  {
    code: 'ifsc',
    label: 'bank IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i,
  },
  {
    code: 'bank_account',
    label: 'bank account number or credential',
    regex: /(?:account\s*(?:no|num|number|#)|a\/c\s*(?:no|#)?|upi\s*pin|netbanking)\s*[:=-]?\s*[A-Za-z0-9@._-]{5,}/i,
  },
  {
    code: 'long_digit_account',
    label: 'unmasked long account/card number',
    regex: /\b\d{13,19}\b/,
  },
  {
    code: 'secret_credential',
    label: 'OTP, password, or CVV',
    regex: /\b(?:otp|password|passcode|cvv|pin)\s*[:=-]\s*\S+/i,
  },
  {
    code: 'id_scan_keyword',
    label: 'identity document scan upload reference',
    regex: /\b(?:aadhaar|pan|passport|voter\s*id)\s*(?:scan|pdf|jpg|jpeg|png|upload)\b/i,
  },
]);

/**
 * Validates that a URL is HTTPS and belongs to an allowlisted official
 * Indian government domain (.gov.in / .nic.in). Returns normalized href or ''.
 */
export function safeOfficialUrl(rawUrl, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  const normalized = safeHttpUrl(rawUrl);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    const isAllowed = allowedHosts.some((entry) => entry.toLowerCase() === host);
    return isAllowed ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * Strict calendar-accurate ISO YYYY-MM-DD parser.
 * Rejects impossible dates such as 2026-02-29 or 2026-13-01.
 */
export function parseIsoDate(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Returns whole days from `fromDateStr` to `toDateStr` (UTC midnight to UTC midnight).
 * Returns null if either date is invalid.
 */
export function daysBetweenUtc(fromDateStr, toDateStr) {
  const from = parseIsoDate(fromDateStr);
  const to = parseIsoDate(toDateStr);
  if (!from || !to) return null;
  return Math.round((to.getTime() - from.getTime()) / 86400000);
}

/**
 * Evaluates record freshness, effective-date boundary, staleness, supersession,
 * and conflict status relative to `referenceDate`.
 */
export function evaluateFreshness(
  record,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
  } = {},
) {
  if (!record || typeof record !== 'object') {
    return {
      status: 'invalid',
      isStale: true,
      isSuperseded: false,
      isConflicting: false,
      isUpcoming: false,
      daysSinceVerified: null,
      message: 'Record payload is missing or invalid.',
    };
  }

  if (record.status === 'superseded' || Boolean(record.supersededBy)) {
    return {
      status: 'superseded',
      isStale: false,
      isSuperseded: true,
      isConflicting: false,
      isUpcoming: false,
      daysSinceVerified: daysBetweenUtc(record.lastVerifiedDate, referenceDate),
      message: record.supersededBy
        ? `Superseded by ${record.supersededBy}. Retained for audit history only.`
        : 'Superseded record retained for audit history only.',
    };
  }

  if (!record.lastVerifiedDate || !record.effectiveDate) {
    return {
      status: 'missing_date',
      isStale: true,
      isSuperseded: false,
      isConflicting: record.status === 'conflicting',
      isUpcoming: false,
      daysSinceVerified: null,
      message: 'Missing effectiveDate or lastVerifiedDate. Verify directly on the official portal.',
    };
  }

  const verifiedDateObj = parseIsoDate(record.lastVerifiedDate);
  const effectiveDateObj = parseIsoDate(record.effectiveDate);
  const referenceDateObj = parseIsoDate(referenceDate);

  if (!verifiedDateObj || !effectiveDateObj || !referenceDateObj) {
    return {
      status: 'invalid_date',
      isStale: true,
      isSuperseded: false,
      isConflicting: record.status === 'conflicting',
      isUpcoming: false,
      daysSinceVerified: null,
      message: 'Invalid ISO date format found. Expected YYYY-MM-DD.',
    };
  }

  const daysSinceVerified = daysBetweenUtc(record.lastVerifiedDate, referenceDate);
  const daysUntilEffective = daysBetweenUtc(referenceDate, record.effectiveDate);
  const isUpcoming = daysUntilEffective !== null && daysUntilEffective > 0;
  const isStale =
    record.status === 'stale' ||
    (daysSinceVerified !== null && daysSinceVerified > staleThresholdDays);
  const isConflicting = record.status === 'conflicting';

  if (record.recordKind === 'editorial_example' || record.isEditorialExample === true) {
    return {
      status: isStale ? 'stale' : 'editorial',
      isStale,
      isSuperseded: false,
      isConflicting: false,
      isUpcoming,
      daysSinceVerified,
      message: 'Editorial example only — not an official rule or statutory directive.',
    };
  }

  if (isConflicting) {
    return {
      status: 'conflicting',
      isStale,
      isSuperseded: false,
      isConflicting: true,
      isUpcoming,
      daysSinceVerified,
      message: isStale
        ? 'Conflicting sources AND overdue for re-verification. Confirm current rule on official portal.'
        : 'Conflicting published summaries detected. Confirm current notification directly on the official portal.',
    };
  }

  if (isUpcoming) {
    return {
      status: 'upcoming',
      isStale: false,
      isSuperseded: false,
      isConflicting: false,
      isUpcoming: true,
      daysSinceVerified,
      message: `Scheduled to take effect on ${record.effectiveDate}.`,
    };
  }

  if (isStale) {
    return {
      status: 'stale',
      isStale: true,
      isSuperseded: false,
      isConflicting: false,
      isUpcoming: false,
      daysSinceVerified,
      message:
        daysSinceVerified !== null
          ? `Last verified ${daysSinceVerified} days ago (exceeds ${staleThresholdDays}-day threshold). Re-verify on the official portal.`
          : 'Record is marked stale and requires re-verification.',
    };
  }

  return {
    status: 'current',
    isStale: false,
    isSuperseded: false,
    isConflicting: false,
    isUpcoming: false,
    daysSinceVerified,
    message: `Verified ${daysSinceVerified ?? 0} day(s) ago.`,
  };
}

/**
 * Validates that every source record carries explicit governance fields and
 * enforces strict separation between authoritative rules and editorial examples.
 */
export function validateSourceRecord(record, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a non-null object.'] };
  }

  const requiredStrings = ['id', 'jurisdiction', 'title', 'authority', 'recordKind'];
  for (const field of requiredStrings) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (!['authoritative_rule', 'editorial_example'].includes(record.recordKind)) {
    errors.push('recordKind must be "authoritative_rule" or "editorial_example".');
  }

  if (record.recordKind === 'authoritative_rule' && record.isEditorialExample === true) {
    errors.push('authoritative_rule record cannot be marked isEditorialExample=true.');
  }

  if (record.recordKind === 'editorial_example' && record.isEditorialExample !== true) {
    errors.push('editorial_example record must explicitly set isEditorialExample=true.');
  }

  if (!safeOfficialUrl(record.sourceUrl, allowedHosts)) {
    errors.push('sourceUrl must be an HTTPS URL on an allowlisted .gov.in or .nic.in host.');
  }

  for (const dateField of ['publicationDate', 'effectiveDate', 'lastVerifiedDate']) {
    if (!parseIsoDate(record[dateField])) {
      errors.push(`${dateField} must be a valid ISO YYYY-MM-DD date.`);
    }
  }

  const pub = parseIsoDate(record.publicationDate);
  const eff = parseIsoDate(record.effectiveDate);
  if (pub && eff && eff.getTime() < pub.getTime()) {
    errors.push('effectiveDate cannot precede publicationDate.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates the entire catalog (both authoritative records and editorial guides).
 */
export function validateCatalog(catalog, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  const errors = [];
  if (!catalog || typeof catalog !== 'object') {
    return { valid: false, errors: ['Catalog must be an object.'] };
  }

  const authoritative = Array.isArray(catalog.authoritativeRecords)
    ? catalog.authoritativeRecords
    : [];
  const editorial = Array.isArray(catalog.editorialGuides) ? catalog.editorialGuides : [];

  const seenIds = new Set();
  for (const rec of authoritative) {
    if (seenIds.has(rec.id)) errors.push(`Duplicate record id: ${rec.id}`);
    seenIds.add(rec.id);
    if (rec.recordKind !== 'authoritative_rule') {
      errors.push(`authoritativeRecords item ${rec.id} must have recordKind="authoritative_rule".`);
    }
    const check = validateSourceRecord(rec, allowedHosts);
    if (!check.valid) errors.push(`${rec.id}: ${check.errors.join('; ')}`);
  }

  for (const ed of editorial) {
    if (seenIds.has(ed.id)) errors.push(`Duplicate record id: ${ed.id}`);
    seenIds.add(ed.id);
    if (ed.recordKind !== 'editorial_example' || ed.isEditorialExample !== true) {
      errors.push(`editorialGuides item ${ed.id} must be explicitly tagged as editorial_example.`);
    }
    const check = validateSourceRecord(ed, allowedHosts);
    if (!check.valid) errors.push(`${ed.id}: ${check.errors.join('; ')}`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Detects conflicting source groups (e.g. stipend rate basis references or
 * track-split records) so UI surfaces warning banners instead of hiding conflicts.
 */
export function detectConflicts(records = []) {
  const byGroup = new Map();
  for (const record of records) {
    if (!record || !record.conflictGroup) continue;
    const key = `${record.conflictGroup}`;
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key).push(record);
  }

  const conflicts = [];
  for (const [group, items] of byGroup.entries()) {
    const hasExplicitConflict = items.some((i) => i.status === 'conflicting');
    const hasSupersession = items.some((i) => i.status === 'superseded' || Boolean(i.supersededBy));
    if (items.length > 1 || hasExplicitConflict) {
      conflicts.push({
        group,
        severity: hasExplicitConflict ? 'high' : hasSupersession ? 'medium' : 'info',
        recordIds: items.map((i) => i.id),
        titles: items.map((i) => i.title),
        summary: hasExplicitConflict
          ? 'Conflicting published summaries exist for this topic. Confirm the active gazette notification on the official portal.'
          : 'Multiple portal tracks or historical revisions apply. Verify which rule matches your signed contract.',
      });
    }
  }
  return conflicts;
}

/**
 * Filters combined authoritative + editorial records by jurisdiction (always
 * including central IN baseline when a state is selected), pathway, stage,
 * source kind, freshness status, and keyword query.
 */
export function filterGuideRecords(
  records = [],
  {
    jurisdiction = 'IN',
    pathway = 'all',
    stage = 'all',
    recordKind = 'all',
    status = 'all',
    query = '',
    referenceDate = DEFAULT_REFERENCE_DATE,
    staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
    includeCentralBaseline = true,
  } = {},
) {
  const normalizedQuery = sanitizePlainText(String(query || ''), {
    max: 160,
    multiline: false,
  }).toLowerCase();

  return records
    .map((record) => ({
      ...record,
      freshness: evaluateFreshness(record, { referenceDate, staleThresholdDays }),
    }))
    .filter((record) => {
      if (jurisdiction && jurisdiction !== 'ALL') {
        const matchesState = record.jurisdiction === jurisdiction;
        const matchesBaseline = includeCentralBaseline && record.jurisdiction === 'IN';
        if (!matchesState && !matchesBaseline) return false;
      }

      if (pathway && pathway !== 'all') {
        const pathways = Array.isArray(record.pathways) ? record.pathways : [];
        if (!pathways.includes(pathway)) return false;
      }

      if (stage && stage !== 'all' && record.stage !== stage) return false;

      if (recordKind && recordKind !== 'all' && record.recordKind !== recordKind) return false;

      if (status && status !== 'all' && record.freshness.status !== status) return false;

      if (normalizedQuery) {
        const haystack = [
          record.title,
          record.summary,
          record.authority,
          record.topic,
          record.verifiedRuleText,
          record.editorialBody,
          record.changeNote,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }

      return true;
    })
    .sort((a, b) => {
      // State-specific records first when filtering by a state, then authoritative before editorial.
      if (jurisdiction !== 'IN' && jurisdiction !== 'ALL') {
        const aState = a.jurisdiction === jurisdiction ? 0 : 1;
        const bState = b.jurisdiction === jurisdiction ? 0 : 1;
        if (aState !== bState) return aState - bState;
      }
      const aKind = a.recordKind === 'authoritative_rule' ? 0 : 1;
      const bKind = b.recordKind === 'authoritative_rule' ? 0 : 1;
      if (aKind !== bKind) return aKind - bKind;
      return String(b.effectiveDate || '').localeCompare(String(a.effectiveDate || ''));
    });
}

/**
 * Computes checklist completion counts and percentages.
 */
export function computeChecklistProgress(items = [], checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const total = items.length;
  const completed = items.filter((item) => checkedSet.has(item.id)).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

  const byStage = {};
  for (const item of items) {
    const key = item.stage || item.category || 'general';
    if (!byStage[key]) byStage[key] = { total: 0, completed: 0 };
    byStage[key].total += 1;
    if (checkedSet.has(item.id)) byStage[key].completed += 1;
  }

  return { total, completed, remaining: total - completed, percent, byStage };
}

/**
 * Evaluates a lifecycle scenario (contract amendment, training transfer,
 * delayed certification) for the selected pathway and jurisdiction.
 */
export function evaluateLifecycleScenario(catalog, scenarioId, pathwayId = 'trade', jurisdictionCode = 'IN') {
  const scenarios = catalog?.lifecycleScenarios || [];
  const scenario = scenarios.find((s) => s.id === scenarioId);
  if (!scenario) return null;

  const pathway =
    (catalog?.pathways || []).find((p) => p.id === pathwayId) ||
    (catalog?.pathways || [])[0] ||
    null;
  const jurisdiction =
    (catalog?.jurisdictions || []).find((j) => j.code === jurisdictionCode) ||
    (catalog?.jurisdictions || [])[0] ||
    null;
  const source =
    (catalog?.authoritativeRecords || []).find((r) => r.id === scenario.escalationSourceId) || null;

  const pathwayNote =
    pathwayId === 'trade'
      ? 'Handle contract, amendment, transfer, and assessment updates on Apprenticeship India (NAPS) with RDSDE / SAA oversight.'
      : 'Handle contract, completion, and Certificate of Proficiency (CoP) updates on NATS 2.0 with your regional BOAT / BOPT Board.';

  return {
    ...scenario,
    pathwayId: pathway?.id || pathwayId,
    pathwayLabel: pathway?.label || pathwayId,
    portalName: pathway?.portalName || '',
    portalUrl: safeOfficialUrl(pathway?.portalUrl || ''),
    jurisdictionCode: jurisdiction?.code || 'IN',
    jurisdictionLabel: jurisdiction?.label || 'India (Central Baseline)',
    grievancePortal: safeOfficialUrl(jurisdiction?.grievancePortal || ''),
    statutoryAuthority: jurisdiction?.statutoryAuthority || '',
    pathwayNote,
    sourceUrl: safeOfficialUrl(source?.sourceUrl || ''),
    sourceTitle: source?.title || '',
  };
}

/**
 * Scans user-supplied text for prohibited sensitive credentials or ID scans.
 */
export function scanProhibitedSensitiveData(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  const violations = [];
  for (const rule of PROHIBITED_PATTERNS) {
    if (rule.regex.test(text)) {
      violations.push({ code: rule.code, label: rule.label });
    }
  }
  return {
    safe: violations.length === 0,
    violations,
    message:
      violations.length === 0
        ? ''
        : `Blocked to protect privacy: detected ${violations.map((v) => v.label).join(', ')}. Use masked references only (e.g. ACK-****-42).`,
  };
}

/**
 * Validates a user-entered local acknowledgement/milestone date entry.
 */
export function validateAcknowledgementEntry(rawEntry = {}) {
  const errors = [];
  const label = sanitizePlainText(String(rawEntry.label || ''), { max: 120, multiline: false });
  const stage = sanitizePlainText(String(rawEntry.stage || 'contract'), {
    max: 40,
    multiline: false,
  });
  const eventDate = String(rawEntry.eventDate || '').trim();
  const maskedRef = sanitizePlainText(String(rawEntry.maskedRef || ''), {
    max: 40,
    multiline: false,
  });
  const notes = sanitizePlainText(String(rawEntry.notes || ''), { max: 300, multiline: true });

  if (!label || label.length < 3) {
    errors.push('Enter a short description (at least 3 characters).');
  }
  if (!['contract', 'training', 'examination', 'completion', 'transfer', 'amendment'].includes(stage)) {
    errors.push('Select a valid lifecycle stage.');
  }
  if (!parseIsoDate(eventDate)) {
    errors.push('Enter a valid date in YYYY-MM-DD format.');
  }

  const privacyCheck = scanProhibitedSensitiveData(`${label} ${maskedRef} ${notes}`);
  if (!privacyCheck.safe) {
    errors.push(privacyCheck.message);
  }

  if (errors.length > 0) {
    return { valid: false, errors, entry: null };
  }

  return {
    valid: true,
    errors: [],
    entry: {
      id: rawEntry.id || `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label,
      stage,
      eventDate,
      maskedRef,
      notes,
      createdAt: rawEntry.createdAt || new Date().toISOString(),
    },
  };
}

/**
 * Loads the navigator catalog through an optional injectable fetcher so UI and
 * integration tests can reliably exercise ready, empty, stale, error, and
 * unavailable-source states with recovery guidance.
 */
export async function loadNavigatorCatalog({
  fetcher = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
} = {}) {
  try {
    const raw = fetcher ? await fetcher() : buildDefaultCatalog();
    if (!raw || typeof raw !== 'object') {
      return {
        state: 'unavailable',
        catalog: null,
        error: 'Catalog payload is unavailable.',
        recovery: RECOVERY_STATES.unavailable,
        staleCount: 0,
        conflictCount: 0,
      };
    }

    const authoritativeRecords = Array.isArray(raw.authoritativeRecords)
      ? raw.authoritativeRecords
      : [];
    const editorialGuides = Array.isArray(raw.editorialGuides) ? raw.editorialGuides : [];

    if (authoritativeRecords.length === 0 && editorialGuides.length === 0) {
      return {
        state: 'empty',
        catalog: raw,
        error: null,
        recovery: RECOVERY_STATES.empty,
        staleCount: 0,
        conflictCount: 0,
      };
    }

    const staleCount = authoritativeRecords.filter(
      (r) => evaluateFreshness(r, { referenceDate, staleThresholdDays }).isStale,
    ).length;
    const conflictCount = detectConflicts(authoritativeRecords).filter(
      (c) => c.severity === 'high',
    ).length;

    return {
      state: staleCount > 0 ? 'stale' : 'ready',
      catalog: raw,
      error: null,
      recovery: staleCount > 0 ? RECOVERY_STATES.stale : null,
      staleCount,
      conflictCount,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to retrieve catalog data.';
    const isUnavailable = /offline|unavailable|network|timeout/i.test(message);
    return {
      state: isUnavailable ? 'unavailable' : 'error',
      catalog: null,
      error: message,
      recovery: isUnavailable ? RECOVERY_STATES.unavailable : RECOVERY_STATES.error,
      staleCount: 0,
      conflictCount: 0,
    };
  }
}
