/**
 * Pure domain logic for University Affiliated College Recognition and
 * Course Intake Change Monitor (Issue #6234).
 */

import {
  AFFILIATION_MONITOR_SCHEMA_VERSION,
  AFFILIATION_SOURCE_REVIEW_DAYS,
  AFFILIATION_STATUS_TYPES,
  AUTHORITATIVE_AFFILIATION_SOURCES,
  CORRECTION_ISSUE_TYPES,
  COURSE_CHANGE_TYPES,
  LINK_HEALTH_STATES,
  RECOGNITION_STATUS_TYPES,
} from '../data/affiliationIntakeMonitorData.js';
import { containsSensitivePII, redactSensitiveText } from './civicService3601Module.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const AFFILIATION_STATUS_IDS = new Set(AFFILIATION_STATUS_TYPES.map((s) => s.id));
const RECOGNITION_STATUS_IDS = new Set(RECOGNITION_STATUS_TYPES.map((s) => s.id));
const COURSE_CHANGE_IDS = new Set(COURSE_CHANGE_TYPES.map((s) => s.id));
const LINK_HEALTH_IDS = new Set(LINK_HEALTH_STATES.map((s) => s.id));
const CORRECTION_ISSUE_IDS = new Set(CORRECTION_ISSUE_TYPES.map((s) => s.id));

const nonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateAffiliationSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return ['Source record must be an object.'];
  }
  if (source.schemaVersion !== AFFILIATION_MONITOR_SCHEMA_VERSION) {
    errors.push('Source schema version is missing or unsupported.');
  }
  if (typeof source.id !== 'string' || !SLUG_RE.test(source.id)) {
    errors.push('Source ID must be a stable lowercase slug.');
  }
  if (!nonEmptyString(source.title)) errors.push('Source title is required.');
  if (!nonEmptyString(source.issuingAuthority)) errors.push('Issuing authority is required.');
  if (!nonEmptyString(source.jurisdiction)) errors.push('Jurisdiction is required.');
  if (!nonEmptyString(source.authorityLevel)) errors.push('Authority level is required.');
  if (!nonEmptyString(source.scopeNote)) errors.push('Scope note is required.');
  if (!isValidHttpsUrl(source.canonicalUrl)) errors.push('Canonical URL must use HTTPS.');
  if (source.publicationDate != null && !isValidIsoDate(source.publicationDate)) {
    errors.push('Publication date must be YYYY-MM-DD or null.');
  }
  if (source.effectiveDate != null && !isValidIsoDate(source.effectiveDate)) {
    errors.push('Effective date must be YYYY-MM-DD or null.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('A valid last-verified date (YYYY-MM-DD) is required.');
  }
  if (!Number.isInteger(source.version) || source.version < 1) {
    errors.push('Source version must be a positive integer.');
  }
  return errors;
}

export function validateInstitutionRecord(record, sources = AUTHORITATIVE_AFFILIATION_SOURCES) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return ['Institution record must be an object.'];
  }
  if (record.schemaVersion !== AFFILIATION_MONITOR_SCHEMA_VERSION) {
    errors.push('Institution schema version is missing or unsupported.');
  }
  if (typeof record.id !== 'string' || !SLUG_RE.test(record.id)) {
    errors.push('Institution ID must be a stable lowercase slug.');
  }
  if (!nonEmptyString(record.name)) errors.push('Institution name is required.');
  if (!nonEmptyString(record.university)) errors.push('University name is required.');
  if (!nonEmptyString(record.jurisdiction)) errors.push('Jurisdiction is required.');
  if (!nonEmptyString(record.district)) errors.push('District is required.');
  if (!nonEmptyString(record.campusName)) errors.push('Campus name is required.');
  if (!AFFILIATION_STATUS_IDS.has(record.affiliationStatus)) {
    errors.push('Affiliation status is unsupported.');
  }
  if (!RECOGNITION_STATUS_IDS.has(record.recognitionStatus)) {
    errors.push('Recognition status is unsupported.');
  }
  if (record.authoritativePortalId && !sources.some((s) => s.id === record.authoritativePortalId)) {
    errors.push('Authoritative portal reference must match an included source.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('A valid last-verified date (YYYY-MM-DD) is required.');
  }
  if (record.affiliationPeriodStart != null && !isValidIsoDate(record.affiliationPeriodStart)) {
    errors.push('Affiliation start date must be YYYY-MM-DD or null.');
  }
  if (record.affiliationPeriodEnd != null && !isValidIsoDate(record.affiliationPeriodEnd)) {
    errors.push('Affiliation end date must be YYYY-MM-DD or null.');
  }
  if (
    isValidIsoDate(record.affiliationPeriodStart) &&
    isValidIsoDate(record.affiliationPeriodEnd) &&
    record.affiliationPeriodEnd < record.affiliationPeriodStart
  ) {
    errors.push('Affiliation end date cannot precede start date.');
  }
  if (!record.activeOrder || typeof record.activeOrder !== 'object') {
    errors.push('Active order metadata is required.');
  } else {
    if (!nonEmptyString(record.activeOrder.orderRef)) errors.push('Active order reference is required.');
    if (!isValidHttpsUrl(record.activeOrder.orderUrl)) errors.push('Active order URL must use HTTPS.');
    if (!isValidIsoDate(record.activeOrder.publicationDate)) {
      errors.push('Active order publication date must be YYYY-MM-DD.');
    }
    if (!isValidIsoDate(record.activeOrder.effectiveDate)) {
      errors.push('Active order effective date must be YYYY-MM-DD.');
    }
    if (!nonEmptyString(record.activeOrder.effectiveSession)) {
      errors.push('Active order effective academic session is required.');
    }
  }
  if (record.institutionWebsite != null && !isValidHttpsUrl(record.institutionWebsite)) {
    errors.push('Institution website URL must use HTTPS.');
  }
  if (record.linkHealth?.status && !LINK_HEALTH_IDS.has(record.linkHealth.status)) {
    errors.push('Institution link health state is unsupported.');
  }
  if (record.courses != null && !Array.isArray(record.courses)) {
    errors.push('Courses must be an array.');
  } else if (Array.isArray(record.courses)) {
    record.courses.forEach((course, index) => {
      if (!nonEmptyString(course?.code) || !nonEmptyString(course?.name)) {
        errors.push(`Course #${index + 1} must include code and name.`);
      }
      if (!Number.isInteger(course?.approvedIntake) || course.approvedIntake < 0) {
        errors.push(`Course #${index + 1} approvedIntake must be a non-negative integer.`);
      }
      if (!COURSE_CHANGE_IDS.has(course?.changeType)) {
        errors.push(`Course #${index + 1} has unsupported changeType.`);
      }
      if (course?.orderUrl && !isValidHttpsUrl(course.orderUrl)) {
        errors.push(`Course #${index + 1} orderUrl must use HTTPS.`);
      }
    });
  }
  if (!Number.isInteger(record.version) || record.version < 1) {
    errors.push('Institution version must be a positive integer.');
  }
  if (containsSensitivePII(record.name || '') || containsSensitivePII(record.activeOrder?.title || '')) {
    errors.push('Public institution records must not contain personal identifiers or contact details.');
  }
  return errors;
}

export function assessSourceFreshness(target, asOf = new Date()) {
  const refDate = asOf instanceof Date ? asOf : new Date(asOf);
  if (Number.isNaN(refDate.getTime()) || !isValidIsoDate(target?.lastVerifiedAt)) {
    return { state: 'unknown', ageDays: null, needsReview: true };
  }
  const verifiedMs = Date.parse(`${target.lastVerifiedAt}T00:00:00Z`);
  const asOfDayMs = Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate());
  const ageDays = Math.floor((asOfDayMs - verifiedMs) / 86400000);
  if (ageDays < 0) return { state: 'future-dated', ageDays, needsReview: true };
  if (ageDays > AFFILIATION_SOURCE_REVIEW_DAYS) return { state: 'stale', ageDays, needsReview: true };
  return { state: 'current', ageDays, needsReview: false };
}

export function assessInstitutionLinkHealth(linkHealth) {
  const status = linkHealth?.status || 'unchecked';
  if (!LINK_HEALTH_IDS.has(status)) {
    return { status: 'unchecked', needsReview: true, isBroken: false, label: 'Not Yet Checked' };
  }
  const meta = LINK_HEALTH_STATES.find((item) => item.id === status);
  const isBroken = status === 'broken' || status === 'timeout';
  const needsReview = isBroken || status === 'redirected' || status === 'unchecked';
  return {
    status,
    httpStatus: Number.isInteger(linkHealth?.httpStatus) ? linkHealth.httpStatus : null,
    checkedAt: isValidIsoDate(linkHealth?.checkedAt) ? linkHealth.checkedAt : null,
    note: typeof linkHealth?.note === 'string' ? linkHealth.note : '',
    label: meta ? meta.label : 'Not Yet Checked',
    isBroken,
    needsReview,
  };
}

export function isMidSessionOrder(order) {
  if (!order || typeof order !== 'object') return false;
  if (order.isMidSession === true) return true;
  if (!isValidIsoDate(order.effectiveDate)) return false;
  const month = Number(order.effectiveDate.split('-')[1]);
  // Standard academic cycle openings in India generally cluster around May–July.
  // Orders taking effect from August through April are flagged for mid-session review.
  return month >= 8 || month <= 4;
}

export function detectEditorialFlags(record, asOf = new Date()) {
  const flags = [];
  if (!record || typeof record !== 'object') return flags;

  const refDate = asOf instanceof Date ? asOf : new Date(asOf);
  const todayIso = Number.isNaN(refDate.getTime())
    ? null
    : `${refDate.getUTCFullYear()}-${String(refDate.getUTCMonth() + 1).padStart(2, '0')}-${String(refDate.getUTCDate()).padStart(2, '0')}`;

  if (record.affiliationStatus === 'provisional' || record.recognitionStatus === 'provisional-only') {
    flags.push({
      code: 'provisional-not-final',
      severity: 'info',
      label: 'Provisional affiliation (separate from final recognition)',
    });
  }

  const periodExpired =
    todayIso &&
    isValidIsoDate(record.affiliationPeriodEnd) &&
    record.affiliationPeriodEnd < todayIso;

  if (record.affiliationStatus === 'renewal-pending' || periodExpired) {
    flags.push({
      code: 'missing-renewal-order',
      severity: 'high',
      label: periodExpired
        ? `Missing renewal order past ${record.affiliationPeriodEnd}`
        : 'Renewal order pending / not yet published',
    });
  }

  if (record.publicListingConflict && nonEmptyString(record.publicListingConflict.summary)) {
    flags.push({
      code: 'conflicting-public-listing',
      severity: 'high',
      label: record.publicListingConflict.summary,
    });
  }

  const freshness = assessSourceFreshness(record, refDate);
  if (freshness.needsReview) {
    const label =
      freshness.state === 'stale'
        ? `Verification stale (${freshness.ageDays} days old)`
        : freshness.state === 'future-dated'
          ? 'Last-verified date is in the future'
          : 'Last-verified date missing or invalid';
    flags.push({
      code: 'stale-verification',
      severity: 'warning',
      label,
    });
  }

  const linkCheck = assessInstitutionLinkHealth(record.linkHealth);
  if (linkCheck.isBroken) {
    flags.push({
      code: 'broken-institutional-link',
      severity: 'warning',
      label: `Institutional website ${linkCheck.status}${linkCheck.httpStatus ? ` (HTTP ${linkCheck.httpStatus})` : ''}`,
    });
  }

  const hasMidSession =
    isMidSessionOrder(record.activeOrder) ||
    (Array.isArray(record.courses) && record.courses.some((course) => isMidSessionOrder(course)));

  if (hasMidSession) {
    flags.push({
      code: 'mid-session-order',
      severity: 'info',
      label: 'Includes mid-session order or amendment',
    });
  }

  if (Array.isArray(record.mergedFrom) && record.mergedFrom.length > 0) {
    flags.push({
      code: 'merged-campus',
      severity: 'info',
      label: `Merged campus (${record.mergedFrom.length} prior unit${record.mergedFrom.length === 1 ? '' : 's'})`,
    });
  }

  if (Array.isArray(record.formerNames) && record.formerNames.length > 0) {
    flags.push({
      code: 'renamed-institution',
      severity: 'info',
      label: `Renamed institution (formerly ${record.formerNames[record.formerNames.length - 1].name})`,
    });
  }

  return flags;
}

export function mergeInstitutionRecords(existing = [], incoming = [], sources = AUTHORITATIVE_AFFILIATION_SOURCES) {
  const byId = new Map();
  [...existing, ...incoming].forEach((record) => {
    if (!record || validateInstitutionRecord(record, sources).length > 0) return;
    const current = byId.get(record.id);
    if (!current || record.version > current.version) {
      byId.set(record.id, record);
    } else if (record.version === current.version && isValidIsoDate(record.lastVerifiedAt) && record.lastVerifiedAt > current.lastVerifiedAt) {
      byId.set(record.id, record);
    }
  });
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export function parseAffiliationOrderFeed(rawPayload, { sources = AUTHORITATIVE_AFFILIATION_SOURCES, existing = [] } = {}) {
  let parsed = rawPayload;
  if (typeof rawPayload === 'string') {
    try {
      parsed = JSON.parse(rawPayload);
    } catch {
      return {
        ok: false,
        error: 'Feed payload is not valid JSON.',
        records: existing,
        rejected: [],
      };
    }
  }

  const candidateRecords = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.institutions)
      ? parsed.institutions
      : Array.isArray(parsed?.records)
        ? parsed.records
        : null;

  if (!candidateRecords) {
    return {
      ok: false,
      error: 'Feed payload must be an array or an object containing an institutions array.',
      records: existing,
      rejected: [],
    };
  }

  const valid = [];
  const rejected = [];

  candidateRecords.forEach((entry, index) => {
    const errors = validateInstitutionRecord(entry, sources);
    if (errors.length > 0) {
      rejected.push({ index, id: entry?.id || null, errors });
    } else {
      valid.push(entry);
    }
  });

  const merged = mergeInstitutionRecords(existing, valid, sources);
  return {
    ok: true,
    error: null,
    records: merged,
    acceptedCount: valid.length,
    rejected,
  };
}

export function filterInstitutions(records = [], filters = {}, asOf = new Date()) {
  const {
    query = '',
    university = 'all',
    district = 'all',
    campus = 'all',
    jurisdiction = 'all',
    affiliationStatus = 'all',
    recognitionStatus = 'all',
    session = 'all',
    flaggedOnly = false,
    sourceState = 'all',
  } = filters;

  const needle = String(query).trim().toLocaleLowerCase();

  return records
    .filter((record) => {
      if (university !== 'all' && record.university !== university) return false;
      if (district !== 'all' && record.district !== district) return false;
      if (campus !== 'all' && record.campusName !== campus) return false;
      if (jurisdiction !== 'all' && record.jurisdiction !== jurisdiction) return false;
      if (affiliationStatus !== 'all' && record.affiliationStatus !== affiliationStatus) return false;
      if (recognitionStatus !== 'all' && record.recognitionStatus !== recognitionStatus) return false;

      if (session !== 'all') {
        const orderMatches = record.activeOrder?.effectiveSession === session;
        const courseMatches = Array.isArray(record.courses) && record.courses.some((c) => c.effectiveSession === session);
        if (!orderMatches && !courseMatches) return false;
      }

      if (sourceState !== 'all') {
        const freshness = assessSourceFreshness(record, asOf);
        if (freshness.state !== sourceState) return false;
      }

      if (flaggedOnly) {
        const flags = detectEditorialFlags(record, asOf);
        const hasActionableFlag = flags.some((f) => f.severity === 'high' || f.severity === 'warning');
        if (!hasActionableFlag) return false;
      }

      if (!needle) return true;

      const haystack = [
        record.name,
        record.university,
        record.district,
        record.campusName,
        record.campusCode,
        record.jurisdiction,
        record.activeOrder?.orderRef,
        ...(Array.isArray(record.aliases) ? record.aliases : []),
        ...(Array.isArray(record.formerNames) ? record.formerNames.map((f) => f.name) : []),
        ...(Array.isArray(record.mergedFrom) ? record.mergedFrom.map((m) => m.name) : []),
        ...(Array.isArray(record.courses) ? record.courses.flatMap((c) => [c.code, c.name]) : []),
      ];

      return haystack.some((value) => String(value || '').toLocaleLowerCase().includes(needle));
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export function getCourseChanges(records = [], { session = 'all', changeType = 'all', midSessionOnly = false } = {}) {
  const changes = [];
  records.forEach((record) => {
    if (!Array.isArray(record.courses)) return;
    record.courses.forEach((course) => {
      if (session !== 'all' && course.effectiveSession !== session) return;
      if (changeType !== 'all' && course.changeType !== changeType) return;
      const midSession = isMidSessionOrder(course);
      if (midSessionOnly && !midSession) return;
      const prev = typeof course.previousIntake === 'number' ? course.previousIntake : null;
      const delta = prev === null ? null : course.approvedIntake - prev;
      changes.push({
        institutionId: record.id,
        institutionName: record.name,
        campusName: record.campusName,
        university: record.university,
        jurisdiction: record.jurisdiction,
        courseCode: course.code,
        courseName: course.name,
        level: course.level || 'Unspecified',
        previousIntake: prev,
        approvedIntake: course.approvedIntake,
        delta,
        changeType: course.changeType,
        effectiveSession: course.effectiveSession,
        effectiveDate: course.effectiveDate,
        publicationDate: course.publicationDate,
        orderRef: course.orderRef,
        orderUrl: course.orderUrl,
        isMidSession: midSession,
      });
    });
  });

  return changes.sort((a, b) => {
    const dateCmp = String(b.effectiveDate || '').localeCompare(String(a.effectiveDate || ''));
    return dateCmp || a.institutionName.localeCompare(b.institutionName) || a.courseCode.localeCompare(b.courseCode);
  });
}

export function getVersionHistoryDiff(versionHistory = []) {
  if (!Array.isArray(versionHistory)) return [];
  const sorted = [...versionHistory].sort((a, b) => (a.version || 0) - (b.version || 0));
  return sorted.map((entry, idx) => {
    const previous = idx > 0 ? sorted[idx - 1] : null;
    const statusChanged = previous
      ? previous.affiliationStatus !== entry.affiliationStatus ||
        previous.recognitionStatus !== entry.recognitionStatus
      : false;
    return {
      version: entry.version,
      changedAt: entry.changedAt || null,
      orderRef: entry.orderRef || 'Not recorded',
      affiliationStatus: entry.affiliationStatus || 'unknown',
      recognitionStatus: entry.recognitionStatus || 'unknown',
      note: entry.note || '',
      changes: entry.changes && typeof entry.changes === 'object' ? entry.changes : {},
      statusChanged,
      previousAffiliationStatus: previous?.affiliationStatus || null,
      previousRecognitionStatus: previous?.recognitionStatus || null,
    };
  });
}

export function summarizeMonitorHealth(records = [], asOf = new Date()) {
  const summary = {
    total: records.length,
    finalAffiliated: 0,
    provisional: 0,
    missingRenewals: 0,
    conflicts: 0,
    staleCount: 0,
    brokenLinks: 0,
    midSessionOrders: 0,
    flaggedRecords: 0,
  };

  records.forEach((record) => {
    if (record.affiliationStatus === 'final-affiliated') summary.finalAffiliated += 1;
    if (record.affiliationStatus === 'provisional' || record.recognitionStatus === 'provisional-only') {
      summary.provisional += 1;
    }
    const flags = detectEditorialFlags(record, asOf);
    if (flags.some((f) => f.code === 'missing-renewal-order')) summary.missingRenewals += 1;
    if (flags.some((f) => f.code === 'conflicting-public-listing')) summary.conflicts += 1;
    if (flags.some((f) => f.code === 'stale-verification')) summary.staleCount += 1;
    if (flags.some((f) => f.code === 'broken-institutional-link')) summary.brokenLinks += 1;
    if (flags.some((f) => f.code === 'mid-session-order')) summary.midSessionOrders += 1;
    if (flags.some((f) => f.severity === 'high' || f.severity === 'warning')) summary.flaggedRecords += 1;
  });

  return summary;
}

export function getJurisdictionCoverage(jurisdiction, records = [], sources = AUTHORITATIVE_AFFILIATION_SOURCES) {
  if (!nonEmptyString(jurisdiction)) {
    return { state: 'unsupported', jurisdiction: null, records: [], sources: [], explanation: 'Select a jurisdiction to check available records.' };
  }
  const normalized = jurisdiction.trim().toLocaleLowerCase();
  const matchingRecords = records.filter((r) => String(r.jurisdiction || '').toLocaleLowerCase() === normalized);
  const matchingSources = sources.filter((s) => {
    const sj = String(s.jurisdiction || '').toLocaleLowerCase();
    return sj === normalized || sj.startsWith('india');
  });

  if (matchingRecords.length === 0) {
    return {
      state: 'unknown',
      jurisdiction: jurisdiction.trim(),
      records: [],
      sources: matchingSources,
      explanation: `No monitored college orders are currently loaded for ${jurisdiction.trim()}. Check the linked official regulator or university portal directly.`,
    };
  }

  return {
    state: 'available',
    jurisdiction: jurisdiction.trim(),
    records: matchingRecords,
    sources: matchingSources,
    explanation: 'Showing loaded records alongside applicable official portal references.',
  };
}

export function validateCorrectionRequest(draft = {}, asOf = new Date()) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Correction request must be an object.'], sensitiveContentDetected: false };
  }
  if (!nonEmptyString(draft.institutionId)) errors.push('Select an institution to review.');
  if (!CORRECTION_ISSUE_IDS.has(draft.issueType)) errors.push('Select a correction issue category.');
  if (!nonEmptyString(draft.summary) || draft.summary.trim().length < 15) {
    errors.push('Describe the discrepancy in at least 15 characters.');
  }
  if (draft.summary && draft.summary.length > 1000) {
    errors.push('Description must be 1000 characters or fewer.');
  }
  if (!isValidHttpsUrl(draft.officialSourceUrl)) {
    errors.push('Provide a valid HTTPS official source URL supporting the correction.');
  }
  if (draft.orderDate) {
    if (!isValidIsoDate(draft.orderDate)) {
      errors.push('Order date must be a valid YYYY-MM-DD date.');
    } else {
      const refDate = asOf instanceof Date ? asOf : new Date(asOf);
      const todayIso = `${refDate.getUTCFullYear()}-${String(refDate.getUTCMonth() + 1).padStart(2, '0')}-${String(refDate.getUTCDate()).padStart(2, '0')}`;
      if (draft.orderDate > todayIso) errors.push('Order date cannot be in the future.');
    }
  }

  const combinedText = `${draft.summary || ''} ${draft.orderRef || ''}`;
  const sensitiveContentDetected =
    containsSensitivePII(combinedText) ||
    /\b(?:otp|password|passcode|roll\s*no|enrol+ment\s*no|aadhaar)\b/i.test(combinedText);

  if (sensitiveContentDetected) {
    errors.push('Remove personal identifiers, student roll numbers, phone numbers, emails, or credentials before preparing a public correction request.');
  }

  return { valid: errors.length === 0, errors, sensitiveContentDetected };
}

export function buildCorrectionRequestSummary(draft = {}, records = [], asOf = new Date()) {
  const validation = validateCorrectionRequest(draft, asOf);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, text: '' };
  }

  const institution = records.find((r) => r.id === draft.institutionId);
  const issueMeta = CORRECTION_ISSUE_TYPES.find((item) => item.id === draft.issueType);
  const safeSummary = minimizeForExternal(redactSensitiveText(draft.summary.trim()));
  const safeOrderRef = draft.orderRef ? minimizeForExternal(redactSensitiveText(draft.orderRef.trim())) : 'Not specified';
  const preparedOn = asOf instanceof Date && !Number.isNaN(asOf.getTime())
    ? asOf.toISOString().slice(0, 10)
    : 'unknown';

  const lines = [
    'University Affiliation & Intake Monitor — Editorial Correction Draft',
    'Status: Prepared locally by user (NOT filed, verified, or transmitted to any authority).',
    `Prepared on: ${preparedOn}`,
    `Institution: ${institution ? `${institution.name} (${institution.campusName})` : draft.institutionId}`,
    `Jurisdiction: ${institution?.jurisdiction || 'Verify with issuing authority'}`,
    `Issue category: ${issueMeta?.label || draft.issueType}`,
    `Supporting official order URL: ${draft.officialSourceUrl.trim()}`,
    `Order reference: ${safeOrderRef}`,
    `Order date: ${draft.orderDate || 'Not specified'}`,
    '',
    'Factual discrepancy summary:',
    safeSummary,
    '',
    'Privacy note: Do not include student names, roll numbers, phone numbers, emails, Aadhaar, or payment details in public correction logs.',
    'Disclaimer: Listings in this monitor are informational and do not replace direct university or regulator confirmation.',
  ];

  return {
    ok: true,
    errors: [],
    text: lines.join('\n'),
  };
}
