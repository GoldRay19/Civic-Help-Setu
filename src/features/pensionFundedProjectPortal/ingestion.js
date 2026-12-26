/**
 * @file ingestion.js
 * @description Ingestion validation, forbidden PII/out-of-scope blocking, jurisdiction
 * matching, duplicate detection, immutable semver update archiving, contradiction
 * detection, and source-health monitoring for issue #5627.
 */

import {
  APPROVED_OFFICIAL_DOMAINS,
  AUTHORITY_ROLES,
  CHECKSUM_STATUSES,
  COMPLETION_STATUSES,
  DATA_LAYERS,
  DOCUMENT_STAGES,
  ENTITY_TYPES,
  ISO_DATETIME_REGEX,
  ISO_DATE_REGEX,
  JURISDICTION_SCOPES,
  OUTCOME_EVIDENCE_STATUSES,
  PROGRAMME_CATEGORIES,
  RETRIEVAL_STATUSES,
  SCHEMA_VERSION,
  SEMVER_REGEX,
  SHA256_REGEX,
  isPlainObject,
  migrateRecordToCurrentVersion,
} from './schemas.js';

export const STALE_THRESHOLD_DAYS = 120;
export const REVIEW_DUE_SOON_DAYS = 90;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const FORBIDDEN_PII_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'ppoNumber',
  'pensionerId',
  'pensionerName',
  'beneficiaryName',
  'beneficiaryPhone',
  'beneficiaryEmail',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'ifscCode',
  'mobile',
  'phone',
  'phoneNumber',
  'email',
  'dateOfBirth',
  'dob',
  'homeAddress',
  'officialCertification',
  'legalEntitlementDecision',
  'autoDisbursementToken',
  'misuseVerdict',
  'fraudFinding',
]);

const FORBIDDEN_KEYS_LOWER = new Set(FORBIDDEN_PII_KEYS.map((k) => k.toLowerCase()));

const FREE_TEXT_PII_PATTERNS = [
  { label: 'email address', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
  { label: 'Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/ },
  { label: 'Indian phone number', regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/ },
  { label: 'PPO number', regex: /\bPPO[\s:/-]?(?=[A-Z0-9-]*\d)[A-Z0-9-]{6,}\b/i },
  { label: 'bearer/JWT token', regex: /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/i },
];

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  if (ISO_DATE_REGEX.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    );
  }
  if (ISO_DATETIME_REGEX.test(value)) {
    const parsed = Date.parse(value);
    if (Number.isNaN(parsed)) return false;
    const datePart = value.slice(0, 10);
    return isValidIsoDate(datePart);
  }
  return false;
}

export function isApprovedOfficialUrl(urlString) {
  if (typeof urlString !== 'string' || !urlString.trim()) return false;
  try {
    const parsed = new URL(urlString.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return APPROVED_OFFICIAL_DOMAINS.some((domain) =>
      domain.startsWith('.') ? host.endsWith(domain) : host === domain || host.endsWith(`.${domain}`),
    );
  } catch {
    return false;
  }
}

export function compareSemver(a, b) {
  const pa = String(a || '0.0.0').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export function scanForbiddenKeys(value, path = '$', found = []) {
  if (Array.isArray(value)) {
    value.forEach((item, idx) => scanForbiddenKeys(item, `${path}[${idx}]`, found));
    return found;
  }
  if (!isPlainObject(value)) return found;
  Object.entries(value).forEach(([key, child]) => {
    const nextPath = `${path}.${key}`;
    if (FORBIDDEN_KEYS_LOWER.has(key.toLowerCase())) {
      found.push(nextPath);
    }
    scanForbiddenKeys(child, nextPath, found);
  });
  return found;
}

export function scanFreeTextForPii(value, path = '$', found = []) {
  if (typeof value === 'string') {
    for (const pattern of FREE_TEXT_PII_PATTERNS) {
      if (pattern.regex.test(value)) {
        found.push(`${path} (${pattern.label})`);
      }
    }
    return found;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => scanFreeTextForPii(item, `${path}[${idx}]`, found));
    return found;
  }
  if (isPlainObject(value)) {
    Object.entries(value).forEach(([key, child]) => {
      if (key === 'sourceUrl' || key === 'officialPortalUrl' || key === 'checksumSha256') return;
      scanFreeTextForPii(child, `${path}.${key}`, found);
    });
  }
  return found;
}

/**
 * Validates that an authority's jurisdiction covers a target location.
 */
export function verifyAuthorityJurisdiction(authority, location) {
  if (!authority || !location) {
    return {
      matched: false,
      reason: 'Authority or location record is missing.',
    };
  }
  const scope = authority.jurisdictionScope;
  if (scope === 'national') {
    return { matched: true, reason: 'National-scope authority covers all states and districts.' };
  }
  if (!authority.state || !location.state) {
    return { matched: false, reason: 'Missing state value on authority or location.' };
  }
  if (authority.state.toLowerCase() !== location.state.toLowerCase()) {
    return {
      matched: false,
      reason: `State mismatch: authority covers ${authority.state}, location is in ${location.state}.`,
    };
  }
  if (scope === 'state') {
    return { matched: true, reason: `State-level authority matches ${location.state}.` };
  }
  const covered = Array.isArray(authority.districtsCovered)
    ? authority.districtsCovered.map((d) => String(d).trim().toLowerCase())
    : [];
  const locDistrict = String(location.district || '').trim().toLowerCase();
  if (!locDistrict) {
    return { matched: false, reason: 'Location district is missing for district/municipal authority.' };
  }
  if (!covered.includes(locDistrict)) {
    return {
      matched: false,
      reason: `District mismatch: ${authority.shortCode || authority.id} covers [${(authority.districtsCovered || []).join(', ')}], not ${location.district}.`,
    };
  }
  return {
    matched: true,
    reason: `${scope} authority matches ${location.district}, ${location.state}.`,
  };
}

export function validateProvenance(provenance, dataLayer, errors, warnings) {
  if (!isPlainObject(provenance)) {
    errors.push('provenance object is required.');
    return;
  }
  if (!provenance.sourceName || typeof provenance.sourceName !== 'string') {
    errors.push('provenance.sourceName is required.');
  }
  if (provenance.documentVersion && !SEMVER_REGEX.test(provenance.documentVersion)) {
    errors.push(`provenance.documentVersion must be semver (got "${provenance.documentVersion}").`);
  }
  if (!RETRIEVAL_STATUSES.includes(provenance.retrievalStatus)) {
    errors.push(`provenance.retrievalStatus is invalid ("${provenance.retrievalStatus}").`);
  }
  if (!CHECKSUM_STATUSES.includes(provenance.checksumStatus)) {
    errors.push(`provenance.checksumStatus is invalid ("${provenance.checksumStatus}").`);
  }

  if (dataLayer === DATA_LAYERS.OFFICIAL) {
    if (!provenance.sourceUrl) {
      errors.push('official record requires provenance.sourceUrl.');
    } else if (!isApprovedOfficialUrl(provenance.sourceUrl)) {
      errors.push(
        `provenance.sourceUrl must use HTTPS on an approved official domain (got "${provenance.sourceUrl}").`,
      );
    }
  } else if (provenance.sourceUrl && !/^https:\/\//i.test(provenance.sourceUrl)) {
    errors.push('provenance.sourceUrl must use HTTPS when provided.');
  }

  if (provenance.checksumSha256) {
    if (!SHA256_REGEX.test(provenance.checksumSha256)) {
      errors.push('provenance.checksumSha256 must be a 64-character hex SHA-256 digest.');
    }
  } else if (dataLayer === DATA_LAYERS.OFFICIAL && provenance.checksumStatus === 'verified') {
    errors.push('checksumStatus cannot be "verified" without a valid checksumSha256 digest.');
  } else if (dataLayer === DATA_LAYERS.OFFICIAL) {
    warnings.push('Official record checksum is unavailable; mark checksumStatus accordingly.');
  }

  const dateFields = ['publishedAt', 'retrievedAt', 'reviewedAt'];
  for (const field of dateFields) {
    if (provenance[field] !== null && provenance[field] !== undefined && !isValidIsoDate(provenance[field])) {
      errors.push(`provenance.${field} must be a valid ISO-8601 date/timestamp.`);
    }
  }

  if (
    provenance.publishedAt &&
    provenance.retrievedAt &&
    isValidIsoDate(provenance.publishedAt) &&
    isValidIsoDate(provenance.retrievedAt) &&
    Date.parse(provenance.retrievedAt) < Date.parse(provenance.publishedAt)
  ) {
    errors.push('provenance.retrievedAt cannot be earlier than provenance.publishedAt.');
  }
}

export function validateRecord(rawRecord, context = {}) {
  const errors = [];
  const warnings = [];

  if (!isPlainObject(rawRecord)) {
    return { valid: false, errors: ['Record must be a plain object.'], warnings, record: null };
  }

  const record = migrateRecordToCurrentVersion(rawRecord);

  if (!record.id || typeof record.id !== 'string') {
    errors.push('id is required.');
  }
  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`entityType must be one of: ${ENTITY_TYPES.join(', ')}.`);
  }
  if (!Object.values(DATA_LAYERS).includes(record.dataLayer)) {
    errors.push(`dataLayer must be one of: ${Object.values(DATA_LAYERS).join(', ')}.`);
  }
  if (record.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`Unsupported schemaVersion "${record.schemaVersion}". Expected "${SCHEMA_VERSION}".`);
  }

  const forbiddenKeys = scanForbiddenKeys(record);
  if (forbiddenKeys.length > 0) {
    errors.push(`Forbidden PII/out-of-scope key(s) detected: ${forbiddenKeys.join(', ')}.`);
  }
  const piiHits = scanFreeTextForPii(record);
  if (piiHits.length > 0) {
    errors.push(`Potential personal data detected in free text: ${piiHits.join(', ')}.`);
  }

  validateProvenance(record.provenance, record.dataLayer, errors, warnings);

  if (record.entityType === 'authority') {
    if (!record.name) errors.push('authority.name is required.');
    if (!AUTHORITY_ROLES.includes(record.authorityRole)) {
      errors.push(`authority.authorityRole must be one of: ${AUTHORITY_ROLES.join(', ')}.`);
    }
    if (!JURISDICTION_SCOPES.includes(record.jurisdictionScope)) {
      errors.push(`authority.jurisdictionScope must be one of: ${JURISDICTION_SCOPES.join(', ')}.`);
    }
    if (record.jurisdictionScope !== 'national' && !record.state) {
      errors.push('authority.state is required for state/district/municipal scopes.');
    }
    if (
      (record.jurisdictionScope === 'district' || record.jurisdictionScope === 'municipal') &&
      (!Array.isArray(record.districtsCovered) || record.districtsCovered.length === 0)
    ) {
      errors.push('authority.districtsCovered must be a non-empty array for district/municipal scopes.');
    }
    if (record.officialPortalUrl && !isApprovedOfficialUrl(record.officialPortalUrl)) {
      errors.push('authority.officialPortalUrl must be HTTPS on an approved official domain.');
    }
  }

  if (record.entityType === 'location') {
    if (!record.state) errors.push('location.state is required.');
    if (!record.district) errors.push('location.district is required.');
    if (!record.siteName) errors.push('location.siteName is required.');
  }

  if (record.entityType === 'reporting_period') {
    if (!record.fiscalYear) errors.push('reporting_period.fiscalYear is required.');
    if (!record.periodLabel) errors.push('reporting_period.periodLabel is required.');
    if (!isValidIsoDate(record.startDate)) errors.push('reporting_period.startDate must be valid ISO date.');
    if (!isValidIsoDate(record.endDate)) errors.push('reporting_period.endDate must be valid ISO date.');
    if (
      isValidIsoDate(record.startDate) &&
      isValidIsoDate(record.endDate) &&
      Date.parse(record.endDate) < Date.parse(record.startDate)
    ) {
      errors.push('reporting_period.endDate cannot be before startDate.');
    }
  }

  if (record.entityType === 'programme') {
    if (!record.title) errors.push('programme.title is required.');
    if (!PROGRAMME_CATEGORIES.includes(record.category)) {
      errors.push(`programme.category must be one of: ${PROGRAMME_CATEGORIES.join(', ')}.`);
    }
    if (!record.sanctioningAuthorityId) errors.push('programme.sanctioningAuthorityId is required.');
    if (!record.implementingAgencyId) errors.push('programme.implementingAgencyId is required.');
    if (!record.locationId) errors.push('programme.locationId is required.');
    if (!record.reportingPeriodId) errors.push('programme.reportingPeriodId is required.');

    for (const amountField of ['allocatedAmountLakhs', 'releasedAmountLakhs', 'utilizedAmountLakhs']) {
      const val = record[amountField];
      if (val !== null && val !== undefined) {
        if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
          errors.push(`programme.${amountField} must be a non-negative finite number or null.`);
        }
      }
    }

    if (
      typeof record.allocatedAmountLakhs === 'number' &&
      typeof record.releasedAmountLakhs === 'number' &&
      record.releasedAmountLakhs > record.allocatedAmountLakhs
    ) {
      warnings.push(
        'Released amount exceeds allocated ceiling; verify whether a revised sanction/reappropriation order is linked.',
      );
    }
    if (
      typeof record.releasedAmountLakhs === 'number' &&
      typeof record.utilizedAmountLakhs === 'number' &&
      record.utilizedAmountLakhs > record.releasedAmountLakhs
    ) {
      warnings.push(
        'Utilized amount exceeds released amount; flag for editorial reconciliation (not proof of misuse).',
      );
    }

    if (record.outcomeClaim) {
      if (
        record.outcomeClaim.completionClaimStatus &&
        !COMPLETION_STATUSES.includes(record.outcomeClaim.completionClaimStatus)
      ) {
        errors.push('programme.outcomeClaim.completionClaimStatus is invalid.');
      }
      if (
        record.outcomeClaim.outcomeEvidenceStatus &&
        !OUTCOME_EVIDENCE_STATUSES.includes(record.outcomeClaim.outcomeEvidenceStatus)
      ) {
        errors.push('programme.outcomeClaim.outcomeEvidenceStatus is invalid.');
      }
    }

    if (context.authoritiesById && context.locationsById) {
      const sanctionAuth = context.authoritiesById.get(record.sanctioningAuthorityId);
      const implAuth = context.authoritiesById.get(record.implementingAgencyId);
      const location = context.locationsById.get(record.locationId);
      if (sanctionAuth && location) {
        const match = verifyAuthorityJurisdiction(sanctionAuth, location);
        if (!match.matched) errors.push(`Sanctioning authority jurisdiction mismatch: ${match.reason}`);
      }
      if (implAuth && location) {
        const match = verifyAuthorityJurisdiction(implAuth, location);
        if (!match.matched) errors.push(`Implementing agency jurisdiction mismatch: ${match.reason}`);
      }
    }
  }

  if (record.entityType === 'document') {
    if (!record.programmeId) errors.push('document.programmeId is required.');
    if (!record.issuerAuthorityId) errors.push('document.issuerAuthorityId is required.');
    if (!record.reportingPeriodId) errors.push('document.reportingPeriodId is required.');
    if (!record.title) errors.push('document.title is required.');
    if (!DOCUMENT_STAGES.includes(record.stage)) {
      errors.push(`document.stage must be one of: ${DOCUMENT_STAGES.join(', ')}.`);
    }
    if (
      record.reportedAmountLakhs !== null &&
      record.reportedAmountLakhs !== undefined &&
      (typeof record.reportedAmountLakhs !== 'number' ||
        !Number.isFinite(record.reportedAmountLakhs) ||
        record.reportedAmountLakhs < 0)
    ) {
      errors.push('document.reportedAmountLakhs must be a non-negative finite number or null.');
    }
    if (context.programmesById && !context.programmesById.has(record.programmeId)) {
      warnings.push(`Referenced programme "${record.programmeId}" is not yet present in catalog.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    record,
  };
}

/**
 * Computes a deterministic deduplication key identifying a logical record entity.
 */
export function computeRecordDedupeKey(record) {
  if (!isPlainObject(record)) return '';
  if (record.logicalSeriesId) {
    return `${record.entityType}::series::${record.logicalSeriesId}`;
  }
  if (record.entityType === 'document') {
    const ref = record.provenance?.referenceNumber || record.title || record.id;
    return `document::${record.programmeId || ''}::${record.stage || ''}::${String(ref).trim().toLowerCase()}`;
  }
  return `${record.entityType}::${record.id}`;
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value)
      .filter((k) => k !== 'archivedHistory')
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Deterministic 32-bit FNV-1a fingerprint for exact duplicate payload detection.
 */
export function computeContentFingerprint(record) {
  const input = stableStringify(record);
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Ingests a batch of records with validation, duplicate detection, jurisdiction checking,
 * and immutable version archiving on semver bumps.
 */
export function ingestRecordBatch(existingRecords = [], incomingRecords = [], options = {}) {
  const clonedExisting = existingRecords.map((r) => JSON.parse(JSON.stringify(r)));
  const byDedupeKey = new Map();
  const byId = new Map();

  for (const rec of clonedExisting) {
    byDedupeKey.set(computeRecordDedupeKey(rec), rec);
    byId.set(rec.id, rec);
  }

  const authoritiesById = new Map(options.authoritiesById || []);
  const locationsById = new Map(options.locationsById || []);
  const programmesById = new Map(options.programmesById || []);

  for (const rec of clonedExisting) {
    if (rec.entityType === 'authority') authoritiesById.set(rec.id, rec);
    if (rec.entityType === 'location') locationsById.set(rec.id, rec);
    if (rec.entityType === 'programme') programmesById.set(rec.id, rec);
  }

  const accepted = [];
  const duplicates = [];
  const superseded = [];
  const rejected = [];

  for (const raw of incomingRecords) {
    const preRecord = isPlainObject(raw) ? migrateRecordToCurrentVersion(raw) : raw;
    if (preRecord?.entityType === 'authority' && preRecord.id && !authoritiesById.has(preRecord.id)) {
      authoritiesById.set(preRecord.id, preRecord);
    }
    if (preRecord?.entityType === 'location' && preRecord.id && !locationsById.has(preRecord.id)) {
      locationsById.set(preRecord.id, preRecord);
    }

    const validation = validateRecord(raw, {
      authoritiesById,
      locationsById,
      programmesById,
    });

    if (!validation.valid) {
      rejected.push({
        id: raw?.id || null,
        entityType: raw?.entityType || null,
        errors: validation.errors,
        warnings: validation.warnings,
      });
      continue;
    }

    const candidate = validation.record;
    const dedupeKey = computeRecordDedupeKey(candidate);
    const existing = byDedupeKey.get(dedupeKey) || byId.get(candidate.id);

    if (!existing) {
      candidate.archivedHistory = Array.isArray(candidate.archivedHistory)
        ? candidate.archivedHistory
        : [];
      byDedupeKey.set(dedupeKey, candidate);
      byId.set(candidate.id, candidate);
      if (candidate.entityType === 'authority') authoritiesById.set(candidate.id, candidate);
      if (candidate.entityType === 'location') locationsById.set(candidate.id, candidate);
      if (candidate.entityType === 'programme') programmesById.set(candidate.id, candidate);
      accepted.push({ id: candidate.id, warnings: validation.warnings });
      continue;
    }

    const existingFp = computeContentFingerprint(existing);
    const candidateFp = computeContentFingerprint(candidate);
    const existingVersion = existing.provenance?.documentVersion || '1.0.0';
    const candidateVersion = candidate.provenance?.documentVersion || '1.0.0';

    if (existingFp === candidateFp) {
      duplicates.push({
        id: candidate.id,
        matchedId: existing.id,
        dedupeKey,
        reason: 'Exact duplicate payload already exists.',
      });
      continue;
    }

    const cmp = compareSemver(candidateVersion, existingVersion);
    if (cmp <= 0) {
      rejected.push({
        id: candidate.id,
        entityType: candidate.entityType,
        errors: [
          `Version conflict: payload differs from existing record "${existing.id}" (v${existingVersion}) without a higher semver version (got v${candidateVersion}).`,
        ],
        warnings: validation.warnings,
      });
      continue;
    }

    const snapshot = JSON.parse(JSON.stringify(existing));
    delete snapshot.archivedHistory;
    snapshot.provenance = {
      ...snapshot.provenance,
      supersededBy: candidate.provenance?.referenceNumber || `${candidate.id}@${candidateVersion}`,
    };

    const mergedHistory = [snapshot, ...(Array.isArray(existing.archivedHistory) ? existing.archivedHistory : [])];
    const nextRecord = {
      ...candidate,
      id: existing.id,
      archivedHistory: mergedHistory,
    };

    byDedupeKey.set(dedupeKey, nextRecord);
    byId.set(nextRecord.id, nextRecord);
    if (nextRecord.entityType === 'programme') programmesById.set(nextRecord.id, nextRecord);
    superseded.push({
      id: nextRecord.id,
      previousVersion: existingVersion,
      newVersion: candidateVersion,
      warnings: validation.warnings,
    });
  }

  return {
    records: Array.from(byId.values()),
    summary: {
      totalIncoming: incomingRecords.length,
      acceptedCount: accepted.length,
      duplicateCount: duplicates.length,
      supersededCount: superseded.length,
      rejectedCount: rejected.length,
    },
    accepted,
    duplicates,
    superseded,
    rejected,
  };
}

/**
 * Detects side-by-side reconciliation contradictions for a single programme without
 * auto-resolving them or implying misuse.
 */
export function detectProgrammeContradictions(programme, documents = []) {
  const contradictions = [];
  if (!programme) return contradictions;

  const { allocatedAmountLakhs, releasedAmountLakhs, utilizedAmountLakhs } = programme;

  if (
    typeof allocatedAmountLakhs === 'number' &&
    typeof releasedAmountLakhs === 'number' &&
    releasedAmountLakhs > allocatedAmountLakhs
  ) {
    contradictions.push({
      id: `${programme.id}-rel-gt-alloc`,
      severity: 'high',
      kind: 'amount_ceiling_mismatch',
      title: 'Released amount exceeds sanctioned allocation',
      summary: `Released (₹${releasedAmountLakhs} L) is above recorded allocation (₹${allocatedAmountLakhs} L). Check if a revised sanction or corrigendum is missing.`,
      isProofOfMisuse: false,
      relatedDocumentIds: documents
        .filter((d) => d.stage === 'sanction_order' || d.stage === 'fund_release' || d.stage === 'corrigendum')
        .map((d) => d.id),
    });
  }

  if (
    typeof releasedAmountLakhs === 'number' &&
    typeof utilizedAmountLakhs === 'number' &&
    utilizedAmountLakhs > releasedAmountLakhs
  ) {
    contradictions.push({
      id: `${programme.id}-util-gt-rel`,
      severity: 'high',
      kind: 'utilization_exceeds_release',
      title: 'Utilized amount exceeds recorded released funds',
      summary: `Reported utilization (₹${utilizedAmountLakhs} L) is higher than recorded releases (₹${releasedAmountLakhs} L). May indicate an unlinked tranche release order.`,
      isProofOfMisuse: false,
      relatedDocumentIds: documents
        .filter((d) => d.stage === 'fund_release' || d.stage === 'utilization_certificate')
        .map((d) => d.id),
    });
  }

  const ucDocs = documents.filter((d) => d.stage === 'utilization_certificate' && typeof d.reportedAmountLakhs === 'number');
  if (ucDocs.length > 0 && typeof utilizedAmountLakhs === 'number') {
    const latestUc = [...ucDocs].sort((a, b) =>
      String(b.provenance?.publishedAt || '').localeCompare(String(a.provenance?.publishedAt || '')),
    )[0];
    if (Math.abs(latestUc.reportedAmountLakhs - utilizedAmountLakhs) > 0.5) {
      contradictions.push({
        id: `${programme.id}-uc-mismatch`,
        severity: 'medium',
        kind: 'document_figure_divergence',
        title: 'Programme utilization figure differs from latest Utilization Certificate',
        summary: `Programme summary lists ₹${utilizedAmountLakhs} L while ${latestUc.title} reports ₹${latestUc.reportedAmountLakhs} L.`,
        isProofOfMisuse: false,
        relatedDocumentIds: [latestUc.id],
      });
    }
  }

  const auditFlagDocs = documents.filter(
    (d) => d.stage === 'audit_observation' && d.hasDiscrepancyFlag,
  );
  const completionClaim = programme.outcomeClaim?.completionClaimStatus;
  if (auditFlagDocs.length > 0 && completionClaim === 'completed') {
    contradictions.push({
      id: `${programme.id}-completion-vs-audit`,
      severity: 'high',
      kind: 'completion_vs_audit_observation',
      title: 'Completion claim conflicts with audit observation',
      summary: `Programme reports status "completed", while ${auditFlagDocs.length} audit observation document(s) note pending verification or partial execution.`,
      isProofOfMisuse: false,
      relatedDocumentIds: auditFlagDocs.map((d) => d.id),
    });
  }

  if (programme.outcomeClaim?.outcomeEvidenceStatus === 'conflicting') {
    contradictions.push({
      id: `${programme.id}-outcome-conflict`,
      severity: 'medium',
      kind: 'outcome_evidence_conflict',
      title: 'Conflicting outcome evidence flagged',
      summary:
        programme.outcomeClaim.conflictNote ||
        'Linked documents report different outcome figures; review side-by-side before citing.',
      isProofOfMisuse: false,
      relatedDocumentIds: documents
        .filter((d) => d.stage === 'outcome_claim' || d.stage === 'completion_report')
        .map((d) => d.id),
    });
  }

  if (Array.isArray(programme.manualContradictions)) {
    for (const item of programme.manualContradictions) {
      contradictions.push({ ...item, isProofOfMisuse: false });
    }
  }

  return contradictions;
}

/**
 * Evaluates source health in strict priority order:
 * 1. missing_provenance
 * 2. conflicting
 * 3. unavailable
 * 4. stale (>120 days or overdue reporting period)
 * 5. review_due_soon (91–120 days or future review anomaly)
 * 6. healthy
 */
export function evaluateSourceHealth(record, options = {}) {
  const nowDate = options.now ? new Date(options.now) : new Date('2026-12-26T00:00:00Z');
  const contradictions = Array.isArray(options.contradictions) ? options.contradictions : [];
  const reportingPeriod = options.reportingPeriod || null;
  const prov = record?.provenance || {};
  const reasons = [];

  if (!prov.sourceName || !prov.sourceUrl || !prov.reviewedAt) {
    if (!prov.sourceName) reasons.push('Missing sourceName.');
    if (!prov.sourceUrl) reasons.push('Missing official sourceUrl.');
    if (!prov.reviewedAt) reasons.push('Missing last-verified date (reviewedAt).');
    return { status: 'missing_provenance', reasons, ageDays: null };
  }

  if (contradictions.length > 0) {
    reasons.push(`${contradictions.length} side-by-side contradiction(s) open for editorial review.`);
    return { status: 'conflicting', reasons, ageDays: computeAgeDays(prov.reviewedAt, nowDate) };
  }

  if (prov.retrievalStatus === 'unavailable' || prov.checksumStatus === 'mismatch') {
    if (prov.retrievalStatus === 'unavailable') reasons.push('Official source document is currently unavailable.');
    if (prov.checksumStatus === 'mismatch') reasons.push('Document SHA-256 checksum mismatch detected.');
    return { status: 'unavailable', reasons, ageDays: computeAgeDays(prov.reviewedAt, nowDate) };
  }

  const ageDays = computeAgeDays(prov.reviewedAt, nowDate);
  if (ageDays !== null && ageDays > STALE_THRESHOLD_DAYS) {
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day threshold).`);
    return { status: 'stale', reasons, ageDays };
  }

  if (
    reportingPeriod?.expectedReportingDueDate &&
    isValidIsoDate(reportingPeriod.expectedReportingDueDate) &&
    Date.parse(nowDate.toISOString()) > Date.parse(reportingPeriod.expectedReportingDueDate) &&
    record?.outcomeClaim?.outcomeEvidenceStatus === 'missing'
  ) {
    reasons.push(
      `Reporting due date (${reportingPeriod.expectedReportingDueDate}) passed with missing outcome evidence.`,
    );
    return { status: 'stale', reasons, ageDays };
  }

  if (ageDays !== null && ageDays < 0) {
    reasons.push('Last-verified timestamp is in the future relative to reference clock; verify date.');
    return { status: 'review_due_soon', reasons, ageDays };
  }

  if (ageDays !== null && ageDays > REVIEW_DUE_SOON_DAYS) {
    reasons.push(`Last verified ${ageDays} days ago (review due within 30 days).`);
    return { status: 'review_due_soon', reasons, ageDays };
  }

  if (prov.checksumStatus === 'unavailable') {
    reasons.push('Document checksum unavailable; verify manually during next cycle.');
    return { status: 'review_due_soon', reasons, ageDays };
  }

  return {
    status: 'healthy',
    reasons: ['Official provenance, verification date, and checksum metadata are current.'],
    ageDays,
  };
}

function computeAgeDays(isoDateString, nowDate) {
  if (!isoDateString || !isValidIsoDate(isoDateString)) return null;
  const parsed = Date.parse(isoDateString);
  if (Number.isNaN(parsed)) return null;
  return Math.floor((nowDate.getTime() - parsed) / MS_PER_DAY);
}

export function buildSourceHealthReport(records = [], options = {}) {
  const counts = {
    healthy: 0,
    review_due_soon: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    missing_provenance: 0,
  };
  const items = [];
  const documentsByProgramme = options.documentsByProgramme || new Map();
  const periodsById = options.periodsById || new Map();

  for (const record of records) {
    const contradictions =
      record.entityType === 'programme'
        ? detectProgrammeContradictions(record, documentsByProgramme.get(record.id) || [])
        : [];
    const reportingPeriod =
      record.entityType === 'programme' ? periodsById.get(record.reportingPeriodId) : null;
    const evaluation = evaluateSourceHealth(record, {
      now: options.now,
      contradictions,
      reportingPeriod,
    });
    counts[evaluation.status] += 1;
    items.push({
      id: record.id,
      entityType: record.entityType,
      title: record.title || record.name || record.siteName || record.periodLabel || record.id,
      dataLayer: record.dataLayer,
      sourceUrl: record.provenance?.sourceUrl || null,
      reviewedAt: record.provenance?.reviewedAt || null,
      checksumStatus: record.provenance?.checksumStatus || 'unavailable',
      healthStatus: evaluation.status,
      ageDays: evaluation.ageDays,
      reasons: evaluation.reasons,
      contradictionCount: contradictions.length,
    });
  }

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    totalRecords: records.length,
    counts,
    items,
  };
}
