import { istDay, parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import {
  DOCUMENT_STATUS_CODES,
  LIFECYCLE_STAGES,
  MISSING_DATA_DISCLAIMER,
  NON_AUTHORITY_DISCLAIMER,
  SOURCE_HEALTH_LABELS,
} from './catalog.js';

export const PROCUREMENT_SCHEMA_VERSION = 1;
export const SOURCE_STALE_DAYS = 90;
export const MAX_IMPORT_BYTES = 1_000_000;
export const MAX_IMPORT_RECORDS = 2_000;

const STAGE_IDS = LIFECYCLE_STAGES.map((stage) => stage.id);
const CORE_MILESTONE_STAGES = ['award', 'milestone', 'inspection', 'payment', 'completion'];
const ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{1,99}$/;
const ISO_TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const SHA256_RE = /^sha256:[a-f0-9]{64}$/i;

const OUT_OF_SCOPE_KEYS = Object.freeze([
  'autoApproved',
  'certifiedPaymentRelease',
  'paymentProcessed',
  'legalDetermination',
  'penaltyAssessed',
  'contractorBlacklisted',
]);

const SENSITIVE_PATTERNS = [
  /\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/, // Aadhaar-like 12 digits
  /\b[A-Z]{5}\d{4}[A-Z]\b/i, // PAN-like identifier
  /(?:\+?91[\s-]?)?\b[6-9]\d{9}\b/, // Mobile-like phone number
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, // Email address
  /\b(?:otp|password|passcode|dsc\s*pin|bank\s*account|ifsc)\b/i,
  /\b(?:house|door|flat)\s*(?:no\.?|number|#)?\s*[a-z0-9-]+/i,
];

const shortText = (value, max = 240) =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[<>]/.test(value);
const optionalText = (value, max = 240) =>
  value == null || (typeof value === 'string' && value.length <= max && !/[<>]/.test(value));
const dayOrNull = (value) => value === null || !!parseDay(value);
const validTimestamp = (value) =>
  typeof value === 'string' && ISO_TS_RE.test(value) && !Number.isNaN(Date.parse(value));

export function containsSensitiveIdentifier(value) {
  if (typeof value !== 'string') return false;
  return SENSITIVE_PATTERNS.some((pattern) => pattern.test(value));
}

export function safeHttpsUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 2048) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port;
  } catch {
    return false;
  }
}

function collectStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => collectStrings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => collectStrings(item, out));
  return out;
}

function hasOutOfScopeOrSensitive(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return 'Record must be an object.';
  for (const key of OUT_OF_SCOPE_KEYS) {
    if (Object.hasOwn(record, key)) {
      return `Out-of-scope field "${key}" is prohibited; Civic Help Setu makes no approvals, certifications, payments, or legal determinations.`;
    }
  }
  const strings = collectStrings(record);
  if (strings.some((item) => containsSensitiveIdentifier(item))) {
    return 'Record appears to contain personal identifiers, contact details, or credentials.';
  }
  return '';
}

export function validateAuthority(authority, today = istDay(new Date())) {
  const errors = [];
  const guard = hasOutOfScopeOrSensitive(authority);
  if (guard) return [guard];
  const allowed = ['id', 'name', 'authorityType', 'level', 'state', 'officialPortalUrl', 'lastVerifiedDate', 'availability'];
  if (Object.keys(authority).some((k) => !allowed.includes(k))) errors.push('Authority contains unsupported fields.');
  if (!ID_RE.test(authority.id || '') || !shortText(authority.name, 180) || !shortText(authority.authorityType, 80)) {
    errors.push('Authority ID, name, and type are required.');
  }
  if (!['national', 'state', 'district', 'local'].includes(authority.level) || !shortText(authority.state, 100)) {
    errors.push('Authority level and state/UT scope are required.');
  }
  if (!safeHttpsUrl(authority.officialPortalUrl) || !parseDay(authority.lastVerifiedDate) || authority.lastVerifiedDate > today) {
    errors.push('Authority requires a valid HTTPS portal URL and non-future lastVerifiedDate.');
  }
  if (!['available', 'unavailable'].includes(authority.availability)) errors.push('Authority availability must be available or unavailable.');
  return errors;
}

export function validateLocation(location) {
  const errors = [];
  const guard = hasOutOfScopeOrSensitive(location);
  if (guard) return [guard];
  const allowed = ['id', 'country', 'state', 'district', 'blockOrUlb', 'siteLabel', 'jurisdictionScope'];
  if (Object.keys(location).some((k) => !allowed.includes(k))) errors.push('Location contains unsupported fields.');
  if (!ID_RE.test(location.id || '') || !shortText(location.country, 80) || !shortText(location.state, 100) ||
    !shortText(location.district, 100) || !optionalText(location.blockOrUlb, 120) || !optionalText(location.siteLabel, 180)) {
    errors.push('Location requires ID, country, state, and district; block/ULB and siteLabel may be null.');
  }
  if (!['national', 'state', 'district', 'local'].includes(location.jurisdictionScope)) {
    errors.push('Location jurisdictionScope must be national, state, district, or local.');
  }
  return errors;
}

export function validateEffectivePeriod(period) {
  const errors = [];
  const guard = hasOutOfScopeOrSensitive(period);
  if (guard) return [guard];
  const allowed = ['id', 'label', 'validFrom', 'validTo', 'milestoneDueDate', 'inspectionWindowDays', 'paymentReleaseWindowDays', 'timezone', 'periodBasis'];
  if (Object.keys(period).some((k) => !allowed.includes(k))) errors.push('Effective period contains unsupported fields.');
  if (!ID_RE.test(period.id || '') || !shortText(period.label, 180) || !shortText(period.periodBasis, 180)) {
    errors.push('Effective period requires ID, label, and periodBasis.');
  }
  if (!dayOrNull(period.validFrom) || !dayOrNull(period.validTo) || !dayOrNull(period.milestoneDueDate)) {
    errors.push('Effective period dates must be valid calendar dates (YYYY-MM-DD) or null.');
  }
  if (period.validFrom && period.validTo && period.validTo < period.validFrom) {
    errors.push('Effective period validTo cannot precede validFrom.');
  }
  for (const field of ['inspectionWindowDays', 'paymentReleaseWindowDays']) {
    const val = period[field];
    if (val !== null && (!Number.isSafeInteger(val) || val < 0 || val > 3650)) {
      errors.push(`${field} must be null or an integer between 0 and 3650.`);
    }
  }
  if (period.timezone !== 'Asia/Kolkata') errors.push('Effective period timezone must be Asia/Kolkata.');
  return errors;
}

export function validateStatusRecord(status) {
  const errors = [];
  const guard = hasOutOfScopeOrSensitive(status);
  if (guard) return [guard];
  const allowed = ['id', 'code', 'stage', 'label', 'isTerminal', 'basis', 'derivedFromDocumentIds', 'sourceHealth', 'isOfficialFinding'];
  if (Object.keys(status).some((k) => !allowed.includes(k))) errors.push('Status contains unsupported fields.');
  if (!ID_RE.test(status.id || '') || !DOCUMENT_STATUS_CODES.includes(status.code) || !STAGE_IDS.includes(status.stage)) {
    errors.push('Status requires valid ID, code, and lifecycle stage.');
  }
  if (!shortText(status.label, 200) || !shortText(status.basis, 200) || typeof status.isTerminal !== 'boolean') {
    errors.push('Status label, basis, and isTerminal flag are required.');
  }
  if (!Array.isArray(status.derivedFromDocumentIds) || !status.derivedFromDocumentIds.every((id) => ID_RE.test(id || ''))) {
    errors.push('Status derivedFromDocumentIds must be an array of document IDs.');
  }
  if (!Object.hasOwn(SOURCE_HEALTH_LABELS, status.sourceHealth) || status.isOfficialFinding !== false) {
    errors.push('Status requires valid sourceHealth and must keep isOfficialFinding=false for non-official records.');
  }
  return errors;
}

export function validateLifecycleDocument(doc, {
  today = istDay(new Date()),
  authoritiesMap = new Map(),
  locationsMap = new Map(),
  periodsMap = new Map(),
  statusesMap = new Map(),
} = {}) {
  const errors = [];
  const guard = hasOutOfScopeOrSensitive(doc);
  if (guard) return [guard];
  const allowed = [
    'id', 'seriesId', 'version', 'previousVersion', 'contractReference', 'contractTitle',
    'stage', 'title', 'referenceNumber', 'authorityId', 'locationId', 'effectivePeriodId',
    'statusId', 'eventDate', 'amountInr', 'linkedDocumentId', 'linkedReferenceNumber',
    'parentDocumentId', 'recordOrigin', 'source',
  ];
  if (Object.keys(doc).some((k) => !allowed.includes(k))) errors.push('Document contains unsupported fields.');
  if (!ID_RE.test(doc.id || '') || !ID_RE.test(doc.seriesId || '') || !Number.isSafeInteger(doc.version) || doc.version < 1) {
    errors.push('Document ID, seriesId, and positive integer version are required.');
  }
  if (doc.previousVersion !== (doc.version === 1 ? null : doc.version - 1)) {
    errors.push('Document previousVersion must reference the immediately preceding integer version.');
  }
  if (!ID_RE.test(doc.contractReference || '') || !shortText(doc.contractTitle, 240) || !STAGE_IDS.includes(doc.stage) ||
    !shortText(doc.title, 240) || !shortText(doc.referenceNumber, 120)) {
    errors.push('Contract reference, title, stage, document title, and referenceNumber are required.');
  }
  if (!authoritiesMap.has(doc.authorityId)) errors.push(`Unknown authorityId "${doc.authorityId}".`);
  if (!locationsMap.has(doc.locationId)) errors.push(`Unknown locationId "${doc.locationId}".`);
  if (!periodsMap.has(doc.effectivePeriodId)) errors.push(`Unknown effectivePeriodId "${doc.effectivePeriodId}".`);
  if (!statusesMap.has(doc.statusId)) errors.push(`Unknown statusId "${doc.statusId}".`);

  if (!parseDay(doc.eventDate) || doc.eventDate > today) {
    errors.push('Document eventDate must be a valid calendar date no later than today.');
  }
  if (doc.amountInr !== null && (typeof doc.amountInr !== 'number' || !Number.isFinite(doc.amountInr) || doc.amountInr < 0)) {
    errors.push('amountInr must be null (undisclosed) or a non-negative finite number.');
  }
  for (const fk of ['linkedDocumentId', 'parentDocumentId']) {
    if (doc[fk] !== null && !ID_RE.test(doc[fk] || '')) errors.push(`${fk} must be null or a valid ID.`);
  }
  if (!optionalText(doc.linkedReferenceNumber, 120)) errors.push('linkedReferenceNumber must be null or plain text.');
  if (!['user_transcribed', 'synthetic_demonstration'].includes(doc.recordOrigin)) {
    errors.push('Imported/local documents must be labelled user_transcribed or synthetic_demonstration.');
  }

  const src = doc.source;
  const srcAllowed = ['title', 'authority', 'url', 'publishedDate', 'retrievedAt', 'lastVerifiedDate', 'checksum'];
  if (!src || typeof src !== 'object' || Array.isArray(src) || Object.keys(src).some((k) => !srcAllowed.includes(k))) {
    errors.push('Document source provenance object is missing or contains unsupported fields.');
  } else {
    if (!shortText(src.title, 240) || !shortText(src.authority, 180) || !safeHttpsUrl(src.url)) {
      errors.push('Source title, authority, and HTTPS URL are required.');
    }
    if (!dayOrNull(src.publishedDate) || !parseDay(src.lastVerifiedDate) || !validTimestamp(src.retrievedAt)) {
      errors.push('Source requires valid publishedDate (or null), retrievedAt timestamp, and lastVerifiedDate.');
    } else {
      if (src.publishedDate && src.publishedDate > today) errors.push('Source publishedDate cannot be in the future.');
      if (src.lastVerifiedDate > today) errors.push('Source lastVerifiedDate cannot be in the future.');
      if (src.retrievedAt.slice(0, 10) > today) errors.push('Source retrievedAt cannot be in the future.');
      if (src.publishedDate && src.publishedDate > src.lastVerifiedDate) {
        errors.push('Source publishedDate cannot follow its lastVerifiedDate.');
      }
      if (src.publishedDate && src.retrievedAt.slice(0, 10) < src.publishedDate) {
        errors.push('Source retrievedAt cannot precede publishedDate.');
      }
    }
    if (src.checksum !== null && !SHA256_RE.test(src.checksum)) {
      errors.push('Source checksum must be null or sha256:<64 hex characters>.');
    }
  }
  return errors;
}

export function assessSourceHealth(sourceOrRecord, today = istDay(new Date()), review = null) {
  const availability = sourceOrRecord?.availability || 'available';
  if (availability === 'unavailable') return { status: 'unavailable', ageDays: null, label: SOURCE_HEALTH_LABELS.unavailable };
  if (review?.publication === 'withheld') return { status: 'withheld', ageDays: null, label: SOURCE_HEALTH_LABELS.withheld };
  if (review?.pending?.length) return { status: 'reported-for-review', ageDays: null, label: SOURCE_HEALTH_LABELS['reported-for-review'] };

  const checked = review?.checked || sourceOrRecord?.lastVerifiedDate || sourceOrRecord?.checked || sourceOrRecord?.source?.lastVerifiedDate || sourceOrRecord?.source?.checked;
  if (!parseDay(checked) || !parseDay(today) || checked > today) {
    return { status: 'unverified', ageDays: null, label: SOURCE_HEALTH_LABELS.unverified };
  }
  const ageDays = Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${checked}T00:00:00Z`)) / 86400000);
  const status = ageDays > SOURCE_STALE_DAYS ? 'stale' : 'healthy';
  return { status, ageDays, label: SOURCE_HEALTH_LABELS[status] };
}

function indexNormalizedTable(rows, label, validator, issues) {
  const accepted = new Map();
  const conflicted = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    const errors = validator(row);
    if (errors.length) {
      issues.push({ id: typeof row?.id === 'string' ? row.id : label, code: `invalid-${label}`, message: errors.join(' ') });
      continue;
    }
    if (conflicted.has(row.id)) continue;
    const canonical = JSON.stringify(row);
    if (accepted.has(row.id)) {
      if (accepted.get(row.id).canonical !== canonical) {
        accepted.delete(row.id);
        conflicted.add(row.id);
        issues.push({ id: row.id, code: `conflicting-${label}`, message: `Conflicting ${label} records share ID ${row.id}; held for editorial review.` });
      }
      continue;
    }
    accepted.set(row.id, { value: structuredClone(row), canonical });
  }
  return new Map([...accepted.entries()].map(([id, entry]) => [id, entry.value]));
}

export function ingestLifecycleBundle(payload, today = istDay(new Date())) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || payload.schemaVersion !== PROCUREMENT_SCHEMA_VERSION) {
    return {
      authorities: new Map(),
      locations: new Map(),
      effectivePeriods: new Map(),
      statuses: new Map(),
      documents: [],
      issues: [{ id: 'import', code: 'invalid-container', message: 'Expected a schemaVersion 1 procurement lifecycle bundle object.' }],
      deduplicatedCount: 0,
    };
  }
  if (!Array.isArray(payload.documents) || payload.documents.length > MAX_IMPORT_RECORDS) {
    return {
      authorities: new Map(),
      locations: new Map(),
      effectivePeriods: new Map(),
      statuses: new Map(),
      documents: [],
      issues: [{ id: 'import', code: 'invalid-documents-array', message: `Expected a documents array with at most ${MAX_IMPORT_RECORDS} entries.` }],
      deduplicatedCount: 0,
    };
  }

  const issues = [];
  const authoritiesMap = indexNormalizedTable(payload.authorities, 'authority', (item) => validateAuthority(item, today), issues);
  const locationsMap = indexNormalizedTable(payload.locations, 'location', validateLocation, issues);
  const periodsMap = indexNormalizedTable(payload.effectivePeriods, 'effective-period', validateEffectivePeriod, issues);
  const statusesMap = indexNormalizedTable(payload.statuses, 'status', validateStatusRecord, issues);

  const acceptedVersions = new Map();
  const conflictedVersions = new Set();
  let deduplicatedCount = 0;

  for (const raw of payload.documents) {
    const errors = validateLifecycleDocument(raw, { today, authoritiesMap, locationsMap, periodsMap, statusesMap });
    if (errors.length) {
      issues.push({ id: typeof raw?.id === 'string' ? raw.id : 'invalid-document', code: 'invalid-document', message: errors.join(' ') });
      continue;
    }
    const versionKey = `${raw.seriesId}@${raw.version}`;
    if (conflictedVersions.has(versionKey)) continue;
    const canonical = JSON.stringify(raw);
    if (acceptedVersions.has(versionKey)) {
      if (acceptedVersions.get(versionKey).canonical !== canonical) {
        acceptedVersions.delete(versionKey);
        conflictedVersions.add(versionKey);
        issues.push({
          id: raw.id,
          code: 'conflicting-duplicate',
          message: `Conflicting copies of series ${raw.seriesId} version ${raw.version}; held for editorial review.`,
        });
      } else {
        deduplicatedCount += 1;
      }
      continue;
    }
    acceptedVersions.set(versionKey, { doc: structuredClone(raw), canonical });
  }

  const docs = [...acceptedVersions.values()]
    .map((item) => item.doc)
    .sort((a, b) => a.contractReference.localeCompare(b.contractReference, 'en') || a.eventDate.localeCompare(b.eventDate) || a.seriesId.localeCompare(b.seriesId, 'en') || a.version - b.version);

  const seenRefs = new Map();
  const conflictedRefs = new Set();
  for (const doc of docs) {
    const refKey = `${doc.referenceNumber}@${doc.version}`;
    const prior = seenRefs.get(refKey);
    if (prior && prior.seriesId !== doc.seriesId) {
      conflictedRefs.add(prior.seriesId);
      conflictedRefs.add(doc.seriesId);
      issues.push({
        id: doc.id,
        code: 'duplicate-reference-conflict',
        message: `Document reference ${doc.referenceNumber} v${doc.version} appears in conflicting series; held for review.`,
      });
    } else {
      seenRefs.set(refKey, doc);
    }
  }

  const cleanDocs = docs.filter((doc) => !conflictedRefs.has(doc.seriesId));
  const versionKeys = new Set(cleanDocs.map((doc) => `${doc.seriesId}@${doc.version}`));
  for (const doc of cleanDocs) {
    if (doc.version > 1 && !versionKeys.has(`${doc.seriesId}@${doc.version - 1}`)) {
      issues.push({
        id: doc.id,
        code: 'missing-version',
        message: `Series ${doc.seriesId} version ${doc.version} is missing preceding version ${doc.version - 1}.`,
      });
    }
  }

  return {
    authorities: authoritiesMap,
    locations: locationsMap,
    effectivePeriods: periodsMap,
    statuses: statusesMap,
    documents: cleanDocs,
    issues,
    deduplicatedCount,
  };
}

export function linkContractLifecycles(bundle, today = istDay(new Date())) {
  const grouped = new Map();
  for (const doc of bundle.documents || []) {
    if (!grouped.has(doc.contractReference)) grouped.set(doc.contractReference, []);
    grouped.get(doc.contractReference).push(doc);
  }

  const contracts = [];
  for (const [contractReference, docs] of grouped.entries()) {
    const sorted = [...docs].sort((a, b) => a.eventDate.localeCompare(b.eventDate) || a.version - b.version || a.id.localeCompare(b.id, 'en'));
    const byId = new Map(sorted.map((doc) => [doc.id, doc]));
    const byRef = new Map(sorted.map((doc) => [doc.referenceNumber, doc]));
    const awards = sorted.filter((doc) => doc.stage === 'award');
    const earliestAward = awards[0]?.eventDate || null;

    const linkageEdges = [];
    const warnings = [];
    const enrichedDocs = sorted.map((doc) => {
      const authority = bundle.authorities.get(doc.authorityId) || null;
      const location = bundle.locations.get(doc.locationId) || null;
      const effectivePeriod = bundle.effectivePeriods.get(doc.effectivePeriodId) || null;
      const status = bundle.statuses.get(doc.statusId) || null;
      const health = assessSourceHealth(doc.source, today);
      const docWarnings = [];

      if (health.status === 'stale') docWarnings.push('Stale verification (> 90 days)');
      if (earliestAward && ['milestone', 'inspection', 'payment', 'completion'].includes(doc.stage) && doc.eventDate < earliestAward) {
        docWarnings.push(`Event date ${doc.eventDate} precedes award date ${earliestAward}`);
      }
      if (effectivePeriod?.validFrom && doc.eventDate < effectivePeriod.validFrom && doc.stage !== 'award' && doc.stage !== 'amendment') {
        docWarnings.push('Document date precedes effective period start');
      }

      let linkType = doc.stage === 'award' ? 'anchor_record' : 'unlinked';
      let linkTargetId = null;
      let joinReason = doc.stage === 'award' ? 'Primary contract award anchor' : 'No explicit predecessor cited';

      const explicitTarget =
        (doc.linkedDocumentId && byId.get(doc.linkedDocumentId)) ||
        (doc.parentDocumentId && byId.get(doc.parentDocumentId)) ||
        (doc.linkedReferenceNumber && byRef.get(doc.linkedReferenceNumber));

      if (explicitTarget && explicitTarget.id !== doc.id) {
        linkType = 'explicit_reference';
        linkTargetId = explicitTarget.id;
        joinReason = `Explicit reference to ${explicitTarget.referenceNumber}`;
        linkageEdges.push({
          fromDocumentId: explicitTarget.id,
          toDocumentId: doc.id,
          linkType,
          inferred: false,
          joinRule: joinReason,
          verifiedByAuthority: false,
        });
      } else if (doc.stage !== 'award') {
        const candidateAnchor = sorted.find(
          (candidate) =>
            candidate.id !== doc.id &&
            candidate.authorityId === doc.authorityId &&
            candidate.locationId === doc.locationId &&
            candidate.effectivePeriodId === doc.effectivePeriodId &&
            (candidate.stage === 'award' || candidate.stage === 'inspection' || candidate.stage === 'milestone'),
        );
        if (candidateAnchor) {
          linkType = 'inferred_reference';
          linkTargetId = candidateAnchor.id;
          joinReason = 'Inferred join · unverified (matched by contractReference, authority, location, and effectivePeriod)';
          linkageEdges.push({
            fromDocumentId: candidateAnchor.id,
            toDocumentId: doc.id,
            linkType,
            inferred: true,
            joinRule: joinReason,
            verifiedByAuthority: false,
          });
        }
      }

      warnings.push(...docWarnings);
      return {
        ...doc,
        authority,
        location,
        effectivePeriod,
        status,
        sourceHealth: health,
        linkType,
        linkTargetId,
        joinReason,
        warnings: docWarnings,
      };
    });

    const stageCoverage = Object.fromEntries(
      CORE_MILESTONE_STAGES.map((stage) => {
        const stageDocs = enrichedDocs.filter((d) => d.stage === stage);
        return [
          stage,
          stageDocs.length
            ? {
                stage,
                recorded: true,
                count: stageDocs.length,
                hasInferred: stageDocs.some((d) => d.linkType === 'inferred_reference'),
                latestDate: stageDocs.at(-1).eventDate,
                latestStatus: stageDocs.at(-1).status?.code || 'unknown',
              }
            : {
                stage,
                recorded: false,
                count: 0,
                hasInferred: false,
                latestDate: null,
                latestStatus: 'not_recorded',
                note: 'Not publicly recorded in this bundle (not evidence of non-performance)',
              },
        ];
      }),
    );

    const statusCodes = new Set(enrichedDocs.map((d) => d.status?.code).filter(Boolean));
    const hasConflict = statusCodes.has('conflicting') || warnings.some((w) => w.includes('precedes'));
    const hasMissingStage = CORE_MILESTONE_STAGES.some((stage) => !stageCoverage[stage].recorded);
    const hasInferredJoin = linkageEdges.some((edge) => edge.inferred);
    const hasStaleSource = enrichedDocs.some((d) => d.sourceHealth.status === 'stale' || d.sourceHealth.status === 'unverified');
    const primary = enrichedDocs[0];

    contracts.push({
      contractReference,
      contractTitle: primary.contractTitle,
      recordOrigin: primary.recordOrigin,
      authority: primary.authority,
      location: primary.location,
      effectivePeriod: primary.effectivePeriod,
      documents: enrichedDocs,
      linkageEdges,
      stageCoverage,
      derivedIndicators: {
        dataLayer: 'derived_indicator',
        hasMissingStage,
        hasInferredJoin,
        hasStaleSource,
        hasConflict,
        recordedStageCount: CORE_MILESTONE_STAGES.filter((s) => stageCoverage[s].recorded).length,
        totalStageCount: CORE_MILESTONE_STAGES.length,
        latestEventDate: enrichedDocs.at(-1)?.eventDate || '',
        disclaimer: MISSING_DATA_DISCLAIMER,
      },
      warnings: [...new Set(warnings)],
    });
  }

  return contracts.sort((a, b) =>
    b.derivedIndicators.latestEventDate.localeCompare(a.derivedIndicators.latestEventDate) ||
    a.contractReference.localeCompare(b.contractReference, 'en'),
  );
}

export const EMPTY_FILTERS = Object.freeze({
  query: '',
  authorityId: '',
  state: '',
  district: '',
  stage: '',
  statusCode: '',
  linkageType: '',
  sourceHealth: '',
  dateFrom: '',
  dateTo: '',
});

export function filterContractLifecycles(contracts, filters = EMPTY_FILTERS) {
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    return { contracts: [], dateRangeError: 'End date precedes start date. Adjust the date range.' };
  }
  const term = String(filters.query || '').trim().toLocaleLowerCase();
  const filtered = (contracts || []).flatMap((contract) => {
    if (filters.authorityId && contract.authority?.id !== filters.authorityId) return [];
    if (filters.state && contract.location?.state !== filters.state) return [];
    if (filters.district && contract.location?.district !== filters.district) return [];
    if (filters.linkageType === 'gaps_only' && !contract.derivedIndicators.hasMissingStage) return [];
    if (filters.linkageType === 'inferred_reference' && !contract.derivedIndicators.hasInferredJoin) return [];
    if (filters.linkageType === 'explicit_reference' && !contract.linkageEdges.some((edge) => edge.linkType === 'explicit_reference')) return [];

    const matchingDocs = contract.documents.filter((doc) => {
      if (filters.stage && doc.stage !== filters.stage) return false;
      if (filters.statusCode && doc.status?.code !== filters.statusCode) return false;
      if (filters.sourceHealth && doc.sourceHealth.status !== filters.sourceHealth) return false;
      if (filters.dateFrom && doc.eventDate < filters.dateFrom) return false;
      if (filters.dateTo && doc.eventDate > filters.dateTo) return false;
      if (!term) return true;
      const haystack = [
        contract.contractReference,
        contract.contractTitle,
        doc.title,
        doc.referenceNumber,
        doc.authority?.name,
        doc.location?.state,
        doc.location?.district,
        doc.location?.siteLabel,
        doc.source.title,
        doc.source.checksum,
        doc.status?.label,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase();
      return haystack.includes(term);
    });
    return matchingDocs.length > 0 ? [{ ...contract, matchingDocuments: matchingDocs }] : [];
  });

  return { contracts: filtered, dateRangeError: '' };
}

export function buildStageTimeline(contract) {
  if (!contract) return [];
  const entries = contract.documents.map((doc) => ({
    kind: 'document',
    id: doc.id,
    date: doc.eventDate,
    stage: doc.stage,
    version: doc.version,
    title: doc.title,
    referenceNumber: doc.referenceNumber,
    statusCode: doc.status?.code || 'unknown',
    linkType: doc.linkType,
    joinReason: doc.joinReason,
    sourceUrl: doc.source.url,
    retrievedAt: doc.source.retrievedAt,
    lastVerifiedDate: doc.source.lastVerifiedDate,
    checksum: doc.source.checksum,
    sourceHealth: doc.sourceHealth,
    warnings: doc.warnings,
    recordOrigin: doc.recordOrigin,
  }));

  const missingEntries = CORE_MILESTONE_STAGES.filter((stage) => !contract.stageCoverage[stage]?.recorded).map((stage) => ({
    kind: 'missing_stage',
    id: `${contract.contractReference}:missing:${stage}`,
    date: null,
    stage,
    version: null,
    title: `${LIFECYCLE_STAGES.find((s) => s.id === stage)?.label || stage}: Not publicly recorded`,
    referenceNumber: 'Not supplied',
    statusCode: 'not_recorded',
    linkType: 'missing',
    joinReason: 'Missing data is not interpreted as non-performance, delay, or non-payment.',
    sourceUrl: null,
    retrievedAt: null,
    lastVerifiedDate: null,
    checksum: null,
    sourceHealth: null,
    warnings: [],
    recordOrigin: 'derived_indicator',
  }));

  return [...entries, ...missingEntries];
}

export function buildPublicJsonExport(contracts, catalogSources = [], today = istDay(new Date())) {
  const sourceReferences = [];
  const seenUrls = new Set();

  for (const item of catalogSources) {
    if (item?.source?.url && !seenUrls.has(item.source.url)) {
      seenUrls.add(item.source.url);
      sourceReferences.push({
        layer: 'official_catalogue',
        title: item.source.title,
        authority: item.source.authority,
        url: item.source.url,
        version: item.version,
        publishedDate: item.source.publicationDate,
        retrievedAt: item.source.retrievedAt,
        lastVerifiedDate: item.source.checked,
        checksum: item.source.checksum,
      });
    }
  }

  for (const contract of contracts || []) {
    for (const doc of contract.matchingDocuments || contract.documents || []) {
      const key = `${doc.id}@${doc.version}`;
      if (!seenUrls.has(key)) {
        seenUrls.add(key);
        sourceReferences.push({
          layer: doc.recordOrigin,
          contractReference: contract.contractReference,
          documentId: doc.id,
          version: doc.version,
          title: doc.source.title,
          authority: doc.source.authority,
          url: doc.source.url,
          publishedDate: doc.source.publishedDate,
          retrievedAt: doc.source.retrievedAt,
          lastVerifiedDate: doc.source.lastVerifiedDate,
          checksum: doc.source.checksum,
          linkType: doc.linkType,
        });
      }
    }
  }

  return {
    schemaVersion: PROCUREMENT_SCHEMA_VERSION,
    exportedOn: today,
    exportedAt: new Date().toISOString(),
    disclaimer: `${NON_AUTHORITY_DISCLAIMER} ${MISSING_DATA_DISCLAIMER}`,
    sourceReferences,
    contracts: (contracts || []).map((contract) => ({
      contractReference: contract.contractReference,
      contractTitle: contract.contractTitle,
      recordOrigin: contract.recordOrigin,
      authority: contract.authority,
      location: contract.location,
      effectivePeriod: contract.effectivePeriod,
      derivedIndicators: contract.derivedIndicators,
      linkageEdges: contract.linkageEdges,
      documents: contract.matchingDocuments || contract.documents || [],
    })),
  };
}

export function neutralizeCsvCell(value) {
  const clean = sanitizePlainText(value == null ? '' : String(value), { multiline: false, max: 500 });
  const guarded = /^[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
  return `"${guarded.replaceAll('"', '""')}"`;
}

export function buildPublicCsvExport(contracts, today = istDay(new Date())) {
  const headers = [
    'ContractReference',
    'ContractTitle',
    'DataLayer',
    'Stage',
    'DocumentTitle',
    'ReferenceNumber',
    'Version',
    'EventDate',
    'AmountINR',
    'Authority',
    'State',
    'District',
    'EffectivePeriod',
    'StatusCode',
    'LinkType',
    'SourceHealth',
    'SourceURL',
    'RetrievedAt',
    'LastVerifiedDate',
    'Checksum',
    'Disclaimer',
  ];
  const rows = [headers.map(neutralizeCsvCell).join(',')];
  const disclaimer = `Exported ${today}. ${NON_AUTHORITY_DISCLAIMER}`;

  for (const contract of contracts || []) {
    for (const doc of contract.matchingDocuments || contract.documents || []) {
      rows.push(
        [
          contract.contractReference,
          contract.contractTitle,
          doc.recordOrigin,
          doc.stage,
          doc.title,
          doc.referenceNumber,
          `v${doc.version}`,
          doc.eventDate,
          doc.amountInr == null ? 'Not supplied' : String(doc.amountInr),
          doc.authority?.name || doc.authorityId,
          doc.location?.state || '',
          doc.location?.district || '',
          doc.effectivePeriod ? `${doc.effectivePeriod.validFrom || 'unknown'} to ${doc.effectivePeriod.validTo || 'unknown'}` : '',
          doc.status?.code || 'unknown',
          doc.linkType,
          doc.sourceHealth.status,
          doc.source.url,
          doc.source.retrievedAt,
          doc.source.lastVerifiedDate,
          doc.source.checksum || 'Unavailable',
          disclaimer,
        ]
          .map(neutralizeCsvCell)
          .join(','),
      );
    }
  }
  return rows.join('\n');
}

export async function computeFileSha256(file) {
  if (!file || typeof file.arrayBuffer !== 'function' || !globalThis.crypto?.subtle) return null;
  const buffer = await file.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  const hex = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return `sha256:${hex}`;
}
