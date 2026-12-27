/**
 * @file models.js
 * @description Validated data model, source provenance, freshness/expiry checks,
 * duplicate detection, conflict/superseded flagging, and version diff helpers
 * for issue #6099 (Public Skill Training Centre Accessibility and Batch
 * Cancellation Disclosure).
 */

export const SCHEMA_VERSION = '1.0.0';

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const JURISDICTION_META = Object.freeze({
  national: Object.freeze({
    label: 'National',
    scopeNote: 'Central ministry or national statutory portal guidance applicable across India.',
    order: 1,
  }),
  state: Object.freeze({
    label: 'State / UT',
    scopeNote: 'State skill-development mission or directorate circulars scoped to one state/UT.',
    order: 2,
  }),
  district: Object.freeze({
    label: 'District',
    scopeNote: 'District skill office notices, inspection schedules, and local escalation desks.',
    order: 3,
  }),
  municipal: Object.freeze({
    label: 'Municipal / ULB',
    scopeNote: 'City corporation or urban local body livelihood centre accessibility & venue notices.',
    order: 4,
  }),
  agency: Object.freeze({
    label: 'Agency / Training Provider',
    scopeNote: 'Course-level batch schedules, accessibility updates, and cancellations issued by a specific agency or centre.',
    order: 5,
  }),
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'conflicting',
  'unavailable',
  'superseded',
  'incomplete',
]);

export const VERIFICATION_LABELS = Object.freeze({
  verified: 'Verified Source',
  unverified: 'Unverified',
  stale: 'Stale — Review Needed',
  conflicting: 'Conflicting Notices',
  unavailable: 'Source Unavailable',
  superseded: 'Superseded Version',
  incomplete: 'Incomplete Record',
});

export const BATCH_STATUSES = Object.freeze([
  'scheduled',
  'rescheduled',
  'cancelled',
  'suspended',
  'completed',
]);

export const BATCH_STATUS_LABELS = Object.freeze({
  scheduled: 'Scheduled',
  rescheduled: 'Rescheduled',
  cancelled: 'Cancelled',
  suspended: 'Temporarily Suspended',
  completed: 'Completed',
});

export const DATA_LAYERS = Object.freeze(['official', 'derived', 'user_note']);

export const ACCESSIBILITY_FEATURE_KEYS = Object.freeze([
  'stepFreeEntrance',
  'accessibleWashroom',
  'tactilePaving',
  'signLanguageInterpreter',
  'screenReaderWorkstation',
  'captionedMaterials',
  'assistiveSeating',
  'genderSafeFacility',
]);

export const ACCESSIBILITY_FEATURE_LABELS = Object.freeze({
  stepFreeEntrance: 'Step-free entrance / ramp',
  accessibleWashroom: 'Wheelchair-accessible washroom',
  tactilePaving: 'Tactile paving / guiding blocks',
  signLanguageInterpreter: 'Sign-language interpreter support',
  screenReaderWorkstation: 'Screen-reader enabled lab station',
  captionedMaterials: 'Captioned or large-print learning material',
  assistiveSeating: 'Adjustable / assistive seating',
  genderSafeFacility: 'Lit, gender-safe facility & transit drop',
});

export const ACCESSIBILITY_STATE_VALUES = Object.freeze([
  'confirmed',
  'partial',
  'not_available',
  'unverified',
]);

export const ACCESSIBILITY_STATE_LABELS = Object.freeze({
  confirmed: 'Confirmed in published notice',
  partial: 'Partially available',
  not_available: 'Not available (reported)',
  unverified: 'Not yet verified',
});

export const FRESHNESS_WINDOW_DAYS = Object.freeze({
  freshMaxDays: 90,
  agingMaxDays: 180,
});

const OFFICIAL_DOMAIN_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.ac.in',
  '.edu.in',
  '.res.in',
  '.org.in',
]);

const OFFICIAL_EXACT_HOSTS = Object.freeze([
  'nsdcindia.org',
  'www.nsdcindia.org',
  'skillindiadigital.gov.in',
  'www.skillindiadigital.gov.in',
  'msde.gov.in',
  'www.msde.gov.in',
  'dgt.gov.in',
  'www.dgt.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'ncvet.gov.in',
  'www.ncvet.gov.in',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const DAY_MS = 24 * 60 * 60 * 1000;

export function parseIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const parsed = Date.parse(value.trim());
  return Number.isFinite(parsed) ? parsed : null;
}

export function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isOfficialSourceUrl(rawUrl) {
  if (!isSafeExternalUrl(rawUrl)) return false;
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase();
    if (OFFICIAL_EXACT_HOSTS.includes(host)) return true;
    return OFFICIAL_DOMAIN_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

export function normalizeKeyPart(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Generates a deterministic duplicate-detection key for a disclosure record.
 * Versions of the same logicalSeriesId are intentionally grouped separately from
 * independent records that collide on authority + jurisdiction + centre + batch.
 */
export function computeDuplicateKey(record) {
  const parts = [
    normalizeKeyPart(record?.jurisdiction?.level),
    normalizeKeyPart(record?.jurisdiction?.code || record?.jurisdiction?.label),
    normalizeKeyPart(record?.issuingAuthority),
    normalizeKeyPart(record?.centreCode || record?.centreName),
    normalizeKeyPart(record?.batchCode || record?.courseTitle),
  ];
  return parts.join('|');
}

/**
 * Detects duplicate or colliding records across a collection.
 * Two records sharing the same duplicateKey are flagged unless one explicitly
 * supersedes the other within the same logicalSeriesId.
 */
export function detectDuplicates(records = []) {
  const buckets = new Map();
  for (const record of records) {
    if (!record || typeof record !== 'object') continue;
    const key = computeDuplicateKey(record);
    if (!key || key === '||||') continue;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(record);
  }

  const pairs = [];
  for (const [duplicateKey, group] of buckets.entries()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = group[i];
        const b = group[j];
        const sameSeries =
          Boolean(a.logicalSeriesId) && a.logicalSeriesId === b.logicalSeriesId;
        const explicitSupersede =
          sameSeries &&
          (a.supersededBy === b.id ||
            b.supersededBy === a.id ||
            a.supersedesId === b.id ||
            b.supersedesId === a.id);
        pairs.push({
          duplicateKey,
          recordIds: [a.id, b.id],
          titles: [a.title || a.courseTitle || a.id, b.title || b.courseTitle || b.id],
          classification: explicitSupersede ? 'version_lineage' : 'potential_duplicate',
          needsReview: !explicitSupersede,
          reason: explicitSupersede
            ? 'Same logical series with explicit supersession link.'
            : 'Matching authority, jurisdiction, centre, and batch identifiers without a supersession link.',
        });
      }
    }
  }
  return pairs;
}

/**
 * Evaluates source freshness deterministically against a caller-supplied reference date.
 */
export function evaluateSourceFreshness(
  record,
  referenceDateIso = new Date().toISOString(),
  windows = FRESHNESS_WINDOW_DAYS
) {
  if (!record || typeof record !== 'object') {
    return { status: 'incomplete', ageDays: null, message: 'Record is missing.' };
  }
  if (record.sourceReachable === false || record.verificationStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: null,
      message: 'Official source could not be reached or was withdrawn; keeping last snapshot for reference only.',
    };
  }
  const verifiedMs = parseIsoTimestamp(record.lastVerifiedAt);
  const refMs = parseIsoTimestamp(referenceDateIso) ?? Date.now();
  if (verifiedMs === null) {
    return {
      status: 'incomplete',
      ageDays: null,
      message: 'Missing or invalid last-verified timestamp.',
    };
  }
  if (verifiedMs > refMs + DAY_MS) {
    return {
      status: 'incomplete',
      ageDays: null,
      message: 'Last-verified timestamp is in the future and needs reviewer check.',
    };
  }
  const ageDays = Math.max(0, Math.floor((refMs - verifiedMs) / DAY_MS));
  if (ageDays <= windows.freshMaxDays) {
    return {
      status: 'fresh',
      ageDays,
      message: `Verified ${ageDays} day(s) ago (within ${windows.freshMaxDays}-day window).`,
    };
  }
  if (ageDays <= windows.agingMaxDays) {
    return {
      status: 'review_due',
      ageDays,
      message: `Verified ${ageDays} day(s) ago — scheduled re-check recommended before acting.`,
    };
  }
  return {
    status: 'stale',
    ageDays,
    message: `Verified ${ageDays} day(s) ago (older than ${windows.agingMaxDays} days). Re-verify on the official portal.`,
  };
}

/**
 * Validates a public disclosure record strictly without inventing missing fields.
 */
export function validateDisclosureRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings };
  }

  const requiredStrings = [
    ['id', 'Record ID'],
    ['title', 'Title'],
    ['issuingAuthority', 'Issuing authority'],
    ['sourceUrl', 'Source URL'],
    ['publicationDate', 'Publication date'],
    ['effectiveDate', 'Effective date'],
    ['lastVerifiedAt', 'Last-verified timestamp'],
  ];

  for (const [field, label] of requiredStrings) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`${label} is required.`);
    }
  }

  if (!record.jurisdiction || typeof record.jurisdiction !== 'object') {
    errors.push('Jurisdiction object is required.');
  } else {
    if (!JURISDICTION_LEVELS.includes(record.jurisdiction.level)) {
      errors.push(`Jurisdiction level must be one of: ${JURISDICTION_LEVELS.join(', ')}.`);
    }
    if (typeof record.jurisdiction.label !== 'string' || !record.jurisdiction.label.trim()) {
      errors.push('Jurisdiction label is required.');
    }
  }

  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Verification status must be one of: ${VERIFICATION_STATUSES.join(', ')}.`);
  }

  if (record.batchStatus && !BATCH_STATUSES.includes(record.batchStatus)) {
    errors.push(`Batch status must be one of: ${BATCH_STATUSES.join(', ')}.`);
  }

  if (record.sourceVersion && !SEMVER_RE.test(record.sourceVersion)) {
    errors.push('Source version must use semantic versioning (e.g., 1.0.0).');
  }

  if (record.sourceUrl && !isSafeExternalUrl(record.sourceUrl)) {
    errors.push('Source URL must be a valid HTTPS URL.');
  } else if (
    record.sourceUrl &&
    record.verificationStatus === 'verified' &&
    !isOfficialSourceUrl(record.sourceUrl)
  ) {
    errors.push('Records marked verified must link to an official government or statutory domain.');
  }

  const pubMs = parseIsoTimestamp(record.publicationDate);
  const effMs = parseIsoTimestamp(record.effectiveDate);
  const verMs = parseIsoTimestamp(record.lastVerifiedAt);

  if (record.publicationDate && pubMs === null) {
    errors.push('Publication date must be a valid ISO date or timestamp.');
  }
  if (record.effectiveDate && effMs === null) {
    errors.push('Effective date must be a valid ISO date or timestamp.');
  }
  if (record.lastVerifiedAt && verMs === null) {
    errors.push('Last-verified timestamp must be a valid ISO date or timestamp.');
  }
  if (pubMs !== null && verMs !== null && verMs < pubMs) {
    errors.push('Last-verified timestamp cannot be earlier than publication date.');
  }

  if (record.dataLayer && !DATA_LAYERS.includes(record.dataLayer)) {
    errors.push(`Data layer must be one of: ${DATA_LAYERS.join(', ')}.`);
  }

  if (record.dataLayer === 'user_note' && record.verificationStatus === 'verified') {
    errors.push('User-entered notes cannot be marked as verified official records.');
  }

  if (record.accessibilityFeatures && typeof record.accessibilityFeatures === 'object') {
    for (const [key, state] of Object.entries(record.accessibilityFeatures)) {
      if (!ACCESSIBILITY_FEATURE_KEYS.includes(key)) {
        warnings.push(`Unknown accessibility feature key: ${key}.`);
      } else if (!ACCESSIBILITY_STATE_VALUES.includes(state)) {
        errors.push(`Invalid state "${state}" for accessibility feature "${key}".`);
      }
    }
  } else {
    warnings.push('No structured accessibility disclosures attached; verify directly with the centre.');
  }

  if (!record.grievanceChannel || !record.grievanceChannel.label) {
    warnings.push('No grievance channel linked for this record.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Evaluates display & review flags for a single record against the full set.
 */
export function evaluateRecordFlags(record, allRecords = [], referenceDateIso) {
  const flags = [];
  const validation = validateDisclosureRecord(record);
  const freshness = evaluateSourceFreshness(record, referenceDateIso);

  if (record?.verificationStatus === 'superseded' || Boolean(record?.supersededBy)) {
    flags.push({
      code: 'superseded',
      label: 'Superseded',
      severity: 'info',
      detail: record.supersededBy
        ? `Replaced by record ${record.supersededBy}. Kept for amendment history.`
        : 'Replaced by a newer notice. Kept for amendment history.',
    });
  }

  if (
    record?.verificationStatus === 'conflicting' ||
    allRecords.some(
      (other) =>
        other.id !== record.id &&
        record.logicalSeriesId &&
        other.logicalSeriesId === record.logicalSeriesId &&
        other.verificationStatus !== 'superseded' &&
        record.verificationStatus !== 'superseded' &&
        other.batchStatus !== record.batchStatus
    )
  ) {
    flags.push({
      code: 'conflicting',
      label: 'Conflicting',
      severity: 'danger',
      detail: 'Active notices for this same series disagree on schedule or cancellation status.',
    });
  }

  if (freshness.status === 'unavailable') {
    flags.push({
      code: 'unavailable',
      label: 'Unavailable',
      severity: 'warning',
      detail: freshness.message,
    });
  } else if (freshness.status === 'stale' || record?.verificationStatus === 'stale') {
    flags.push({
      code: 'stale',
      label: 'Stale',
      severity: 'warning',
      detail: freshness.status === 'stale' ? freshness.message : 'Flagged as stale pending re-verification.',
    });
  } else if (freshness.status === 'review_due') {
    flags.push({
      code: 'review_due',
      label: 'Review Due',
      severity: 'info',
      detail: freshness.message,
    });
  }

  if (!validation.valid || record?.verificationStatus === 'incomplete') {
    flags.push({
      code: 'incomplete',
      label: 'Incomplete',
      severity: 'warning',
      detail:
        validation.errors[0] ||
        'Required provenance or notice metadata is incomplete; confirm directly with issuing authority.',
    });
  }

  if (record?.verificationStatus === 'unverified') {
    flags.push({
      code: 'unverified',
      label: 'Unverified',
      severity: 'warning',
      detail: 'Not independently verified against an active official notice.',
    });
  }

  return {
    flags,
    freshness,
    validation,
    needsReview: flags.some((f) => ['conflicting', 'stale', 'unavailable', 'incomplete', 'unverified'].includes(f.code)),
  };
}

/**
 * Computes field-level diffs between two versions of a disclosure record.
 */
export function diffVersions(previousRecord = {}, nextRecord = {}) {
  const fields = [
    'title',
    'batchStatus',
    'scheduleSummary',
    'cancellationReason',
    'effectiveDate',
    'lastVerifiedAt',
    'verificationStatus',
    'sourceVersion',
    'sourceUrl',
  ];
  const changes = [];
  for (const field of fields) {
    const before = previousRecord?.[field] ?? null;
    const after = nextRecord?.[field] ?? null;
    if (String(before) !== String(after)) {
      changes.push({ field, before, after });
    }
  }
  const prevAcc = previousRecord?.accessibilityFeatures || {};
  const nextAcc = nextRecord?.accessibilityFeatures || {};
  for (const key of ACCESSIBILITY_FEATURE_KEYS) {
    if ((prevAcc[key] ?? null) !== (nextAcc[key] ?? null)) {
      changes.push({
        field: `accessibility.${key}`,
        before: prevAcc[key] ?? null,
        after: nextAcc[key] ?? null,
      });
    }
  }
  return changes;
}
