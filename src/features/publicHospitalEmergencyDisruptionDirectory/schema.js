/**
 * Schema validators for official health sources, disruption notices, and
 * privacy-safe local notice-flag drafts (#8054).
 *
 * Explicit safety invariant: rejects any notice that attempts to publish or
 * infer live bed, doctor, medicine, or ambulance availability.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_STATUSES = [
  'current',
  'stale',
  'conflicting',
  'broken_link',
  'unavailable',
  'incomplete',
  'superseded',
];

export const ALLOWED_DISRUPTION_TYPES = [
  'service_interruption',
  'temporary_closure',
  'referral_arrangement',
  'alternate_facility',
];

export const ALLOWED_LINK_STATUSES = ['ok', 'stale', 'broken', 'unavailable'];

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const FORBIDDEN_AVAILABILITY_FIELDS = [
  'bedsAvailable',
  'availableBeds',
  'bedCount',
  'icuBedsAvailable',
  'doctorsAvailable',
  'doctorCount',
  'onDutyDoctors',
  'medicineStock',
  'medicinesAvailable',
  'ambulancesAvailable',
  'ambulanceCount',
  'liveAvailability',
  'inferredAvailability',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_TS_RE.test(value)) return false;
  const datePart = value.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.owner || typeof source.owner !== 'string') errors.push('Missing source owner.');
  if (!safeHttpUrl(source.url)) {
    errors.push(`Invalid or unsafe URL for source ${source.id || '(unknown)'}.`);
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt date for source ${source.id || '(unknown)'}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push('Invalid dataKind.');
  }
  if (source.linkStatus && !ALLOWED_LINK_STATUSES.includes(source.linkStatus)) {
    errors.push(`Invalid linkStatus: ${source.linkStatus}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateDisruptionNotice(notice, sourceIdSet = null) {
  const errors = [];
  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice must be an object.'] };
  }
  if (!notice.id) errors.push('Missing notice id.');
  if (!notice.title) errors.push('Missing notice title.');
  if (!notice.facilityName) errors.push('Missing facilityName.');
  if (!notice.stateId || !notice.districtId || !notice.jurisdiction) {
    errors.push('Notice must include stateId, districtId, and jurisdiction.');
  }
  if (!notice.issuingAuthority) {
    errors.push(`Notice ${notice.id || '(unknown)'} must display an issuingAuthority.`);
  }
  if (!ALLOWED_STATUSES.includes(notice.status)) {
    errors.push(`Invalid status: ${notice.status}.`);
  }
  if (!ALLOWED_DISRUPTION_TYPES.includes(notice.disruptionType)) {
    errors.push(`Invalid disruptionType: ${notice.disruptionType}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(notice.dataKind)) {
    errors.push(`Invalid dataKind: ${notice.dataKind}.`);
  }
  if (notice.linkStatus && !ALLOWED_LINK_STATUSES.includes(notice.linkStatus)) {
    errors.push(`Invalid linkStatus: ${notice.linkStatus}.`);
  }
  if (notice.publishedAt && !isValidIsoTimestamp(notice.publishedAt)) {
    errors.push(`Invalid publishedAt timestamp for ${notice.id}.`);
  }
  if (notice.lastVerifiedAt && !isValidIsoTimestamp(notice.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt timestamp for ${notice.id}.`);
  }
  if (notice.status === 'current') {
    if (!isValidIsoTimestamp(notice.publishedAt) || !isValidIsoTimestamp(notice.lastVerifiedAt)) {
      errors.push(`Current notice ${notice.id} must include valid publishedAt and lastVerifiedAt timestamps.`);
    }
    if (notice.linkStatus !== 'ok' || !safeHttpUrl(notice.officialNoticeUrl)) {
      errors.push(`Current notice ${notice.id} must have a valid officialNoticeUrl with linkStatus ok.`);
    }
  }
  if (notice.status === 'conflicting') {
    if (!Array.isArray(notice.referralConflicts) || notice.referralConflicts.length < 2) {
      errors.push(`Conflicting notice ${notice.id} must record at least two referralConflicts.`);
    }
  }
  if (notice.status === 'superseded' && !notice.supersededById) {
    errors.push(`Superseded notice ${notice.id} must link supersededById.`);
  }
  if ((notice.linkStatus === 'broken' || notice.linkStatus === 'unavailable') && !notice.fallbackSourceId) {
    errors.push(`Notice ${notice.id} with ${notice.linkStatus} link must specify fallbackSourceId.`);
  }
  for (const field of FORBIDDEN_AVAILABILITY_FIELDS) {
    if (Object.hasOwn(notice, field) && notice[field] !== undefined) {
      errors.push(`Notice ${notice.id} must not include inferred availability field: ${field}.`);
    }
  }
  if (!Array.isArray(notice.sourceIds) || notice.sourceIds.length === 0) {
    errors.push(`Notice ${notice.id} must link at least one official source.`);
  } else if (sourceIdSet) {
    for (const sid of notice.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Notice ${notice.id} references unknown source id: ${sid}.`);
      }
    }
    if (notice.fallbackSourceId && !sourceIdSet.has(notice.fallbackSourceId)) {
      errors.push(`Notice ${notice.id} references unknown fallbackSourceId: ${notice.fallbackSourceId}.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateDirectoryDataset({ sources = [], notices = [] } = {}) {
  const sourceErrors = [];
  const noticeErrors = [];
  const sourceIds = new Set();

  for (const src of sources) {
    const res = validateOfficialSource(src);
    if (!res.valid) sourceErrors.push({ id: src?.id, errors: res.errors });
    if (src?.id) sourceIds.add(src.id);
  }
  for (const n of notices) {
    const res = validateDisruptionNotice(n, sourceIds);
    if (!res.valid) noticeErrors.push({ id: n?.id, errors: res.errors });
  }
  return {
    valid: sourceErrors.length === 0 && noticeErrors.length === 0,
    sourceErrors,
    noticeErrors,
  };
}

export function validateFlagDraft(draft = {}) {
  const fieldErrors = {};
  const noticeId = sanitizePlainText(draft.noticeId || '', { max: 80, multiline: false });
  const issueType = sanitizePlainText(draft.issueType || '', { max: 60, multiline: false });
  const description = sanitizePlainText(draft.description || '', { max: 1000, multiline: true });
  const officialUrl = sanitizePlainText(draft.officialUrl || '', { max: 500, multiline: false });

  if (!noticeId) fieldErrors.noticeId = 'Select the notice you want to flag.';
  if (!issueType) fieldErrors.issueType = 'Choose what appears wrong (stale, conflicting, broken link, etc.).';
  if (description.length < 12) {
    fieldErrors.description = 'Describe the notice issue in at least 12 characters without patient details.';
  }
  if (officialUrl && !safeHttpUrl(officialUrl)) {
    fieldErrors.officialUrl = 'Enter a valid http:// or https:// official URL, or leave blank.';
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm that this draft contains no patient names, medical history, Aadhaar, ABHA, or personal phone numbers.';
  }
  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}
