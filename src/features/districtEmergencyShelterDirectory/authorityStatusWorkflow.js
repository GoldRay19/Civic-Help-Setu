/**
 * Authority-scoped emergency shelter status workflow (#8010).
 *
 * Confirmations are aggregate status bands only. Resident traffic and personal
 * details are never inputs to this workflow. The current browser app has no
 * shared shelter publishing API, so saved records are explicitly local previews.
 */

import { checkPermission } from '../../services/accessControl.js';
import { isOfficialSource } from '../../services/correctionBannerService.js';
import { DEPARTMENTS, OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import { redactUserText, safeOfficialUrl } from './privacy.js';

export const SHELTER_STATUS_TTL_MS = 6 * 60 * 60 * 1000;

export const OPENING_STATUSES = Object.freeze([
  'open',
  'limited_access',
  'closed',
  'unknown',
]);

export const CAPACITY_BANDS = Object.freeze([
  'space_available',
  'limited',
  'full',
  'unknown',
]);

export const SERVICE_FIELDS = Object.freeze([
  'water',
  'food',
  'sanitation',
  'medical',
  'power',
]);

export const ACCESSIBILITY_FIELDS = Object.freeze([
  'stepFreeEntry',
  'accessibleToilet',
  'assistedEvacuation',
  'accessibleInformation',
]);

export const FIELD_STATUSES = Object.freeze([
  'available',
  'limited',
  'unavailable',
  'not_reported',
]);

const slugify = (value) =>
  String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export function normalizeShelterName(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeFieldStatuses(input, fields) {
  if (input === undefined || input === null) {
    return Object.fromEntries(fields.map((field) => [field, 'not_reported']));
  }
  if (typeof input !== 'object' || Array.isArray(input)) return null;
  if (Object.keys(input).some((key) => !fields.includes(key))) return null;
  const output = Object.fromEntries(fields.map((field) => [field, input[field] || 'not_reported']));
  return Object.values(output).every((value) => FIELD_STATUSES.includes(value)) ? output : null;
}

function parseTime(value) {
  if (typeof value !== 'string' || !value.includes('T')) return NaN;
  return Date.parse(value);
}

function findStateDistrict(stateId, districtId) {
  const state = STATE_PROFILES.find((item) => item.id === stateId);
  const district = state?.districts.find((item) => item.id === districtId);
  return state && district ? { state, district } : null;
}

function isApprovedOfficialShelterSource(url) {
  const safeUrl = safeOfficialUrl(url);
  if (!safeUrl) return false;
  return (
    isOfficialSource(safeUrl) ||
    OFFICIAL_SOURCES.some(
      (source) =>
        source.dataKind === 'official_reference' && safeOfficialUrl(source.url) === safeUrl,
    )
  );
}

function identityMatches(identity, candidate) {
  return (
    normalizeShelterName(identity.facilityName) === normalizeShelterName(candidate.facilityName || candidate.name) &&
    identity.stateId === candidate.stateId &&
    identity.districtId === candidate.districtId
  );
}

export function findShelterDuplicateCandidates(
  identity,
  { shelters = [], publications = [] } = {},
) {
  const sourceRecords = [
    ...shelters
      .filter((shelter) => shelter.dataKind === 'official_reference')
      .map((shelter) => ({
        id: shelter.id,
        facilityName: shelter.name,
        stateId: shelter.stateId,
        districtId: shelter.districtId,
        kind: 'official_directory_record',
      })),
    ...publications.map((publication) => ({
      id: publication.facilityId,
      facilityName: publication.facilityName,
      stateId: publication.stateId,
      districtId: publication.districtId,
      kind: 'prior_publication',
    })),
  ];

  const seen = new Set();
  return sourceRecords.filter((candidate) => {
    if (!candidate.id || seen.has(candidate.id) || !identityMatches(identity, candidate)) {
      return false;
    }
    seen.add(candidate.id);
    return true;
  });
}

function resolveFacilityIdentity(input, context) {
  const candidates = findShelterDuplicateCandidates(input, context);
  if (candidates.length > 1) {
    const selected = candidates.find((candidate) => candidate.id === input.canonicalFacilityId);
    if (!selected) {
      return {
        ok: false,
        code: 'duplicate_facility',
        error: 'Potential duplicate facility records found. Select the canonical record before publishing.',
        candidates,
      };
    }
    return { ok: true, facilityId: selected.id, candidates };
  }
  if (candidates.length === 1) {
    if (input.canonicalFacilityId && input.canonicalFacilityId !== candidates[0].id) {
      return {
        ok: false,
        code: 'invalid_canonical_facility',
        error: 'The selected canonical facility does not match the duplicate candidate.',
        candidates,
      };
    }
    return { ok: true, facilityId: candidates[0].id, candidates };
  }
  if (input.canonicalFacilityId) {
    return {
      ok: false,
      code: 'invalid_canonical_facility',
      error: 'The selected canonical facility is not a matching record.',
      candidates,
    };
  }
  return {
    ok: true,
    facilityId: `shelter-${input.stateId}-${input.districtId}-${slugify(input.facilityName)}`,
    candidates,
  };
}

function publisherScope(actor, { authorityId, stateId, districtId }) {
  const permission = checkPermission('shelterStatus.publish', actor);
  if (permission !== 'ok') return permission;

  const authorityIds = Array.isArray(actor.shelterAuthorityIds)
    ? actor.shelterAuthorityIds.filter((value) => typeof value === 'string')
    : [];
  const jurisdictions = Array.isArray(actor.shelterJurisdictions)
    ? actor.shelterJurisdictions.filter((value) => typeof value === 'string')
    : [];
  const districtScope = `${stateId}:${districtId}`;
  const hasAuthority = authorityIds.includes(authorityId);
  const hasJurisdiction =
    jurisdictions.includes('*') ||
    jurisdictions.includes(stateId) ||
    jurisdictions.includes(districtScope);

  return hasAuthority && hasJurisdiction ? 'ok' : 'forbidden';
}

export function checkShelterPublisherPermission({ actor, authorityId, stateId, districtId }) {
  return publisherScope(actor, { authorityId, stateId, districtId });
}

function validateIdentity(input) {
  const errors = [];
  const facilityName = redactUserText(input.facilityName || '', { max: 120, multiline: false });
  if (facilityName.length < 3) errors.push('Enter the public facility name (at least 3 characters).');
  if (facilityName !== String(input.facilityName || '').trim()) {
    errors.push('Facility name contains personal or contact details. Remove them before saving.');
  }
  if (!findStateDistrict(input.stateId, input.districtId)) {
    errors.push('Choose a listed State and district.');
  }
  return { errors, facilityName };
}

function makeAuditEvent({ action, actor, facilityId, authorityId, at, publicationId, reportId }) {
  return {
    id: `shelter-audit-${at}-${publicationId || reportId || facilityId}`,
    action,
    at,
    actorId: String(actor?.id || 'unknown-actor').slice(0, 120),
    facilityId,
    authorityId,
    publicationId: publicationId || '',
    reportId: reportId || '',
  };
}

export function createCommunityShelterReport(
  input,
  { shelters = [], publications = [], now = new Date().toISOString() } = {},
) {
  const errors = [];
  const { errors: identityErrors, facilityName } = validateIdentity(input || {});
  errors.push(...identityErrors);
  if (!OPENING_STATUSES.includes(input?.openingStatus)) {
    errors.push('Choose a listed shelter opening status.');
  }
  if (!CAPACITY_BANDS.includes(input?.capacityBand)) {
    errors.push('Choose a listed space availability band.');
  }
  const services = normalizeFieldStatuses(input?.services, SERVICE_FIELDS);
  const accessibility = normalizeFieldStatuses(input?.accessibility, ACCESSIBILITY_FIELDS);
  if (!services) errors.push('Service categories contain an unsupported value.');
  if (!accessibility) errors.push('Accessibility provisions contain an unsupported value.');
  if (!Number.isFinite(parseTime(now))) errors.push('A valid report timestamp is required.');
  if (errors.length) return { ok: false, errors };

  const identity = { facilityName, stateId: input.stateId, districtId: input.districtId };
  const candidates = findShelterDuplicateCandidates(identity, { shelters, publications });
  const report = {
    id: `shelter-report-${parseTime(now).toString(36)}-${slugify(facilityName)}`,
    ...identity,
    openingStatus: input.openingStatus,
    capacityBand: input.capacityBand,
    services,
    accessibility,
    reportedAt: now,
    verificationStatus: 'unverified',
    publicVisibility: 'hidden_until_authority_review',
    duplicateCandidateIds: candidates.map((candidate) => candidate.id),
  };
  return { ok: true, report };
}

export function publishAuthorityShelterConfirmation(
  input,
  {
    actor,
    shelters = [],
    publications = [],
    reports = [],
    auditEvents = [],
    now = new Date().toISOString(),
  } = {},
) {
  const errors = [];
  const { errors: identityErrors, facilityName } = validateIdentity(input || {});
  errors.push(...identityErrors);

  const department = DEPARTMENTS.find((item) => item.id === input?.authorityId);
  if (!department) errors.push('Choose a listed shelter authority.');
  if (publisherScope(actor, input || {}) !== 'ok') {
    errors.push('Your account is not assigned as a shelter source owner for this authority and jurisdiction.');
  }
  if (!OPENING_STATUSES.includes(input?.openingStatus)) {
    errors.push('Choose a listed shelter opening status.');
  }
  if (!CAPACITY_BANDS.includes(input?.capacityBand)) {
    errors.push('Choose a listed space availability band.');
  }
  const services = normalizeFieldStatuses(input?.services, SERVICE_FIELDS);
  const accessibility = normalizeFieldStatuses(input?.accessibility, ACCESSIBILITY_FIELDS);
  if (!services) errors.push('Service categories contain an unsupported value.');
  if (!accessibility) errors.push('Accessibility provisions contain an unsupported value.');
  if (!isApprovedOfficialShelterSource(input?.sourceUrl || '')) {
    errors.push('Link a verified official shelter source or an HTTPS .gov.in / .nic.in source.');
  }
  const sourceUrl = safeOfficialUrl(input?.sourceUrl || '');
  const sourceTitle = redactUserText(input?.sourceTitle || '', { max: 140, multiline: false });
  if (sourceTitle.length < 4 || sourceTitle !== String(input?.sourceTitle || '').trim()) {
    errors.push('Enter an official source title without personal or contact details.');
  }
  if (!Number.isFinite(parseTime(now))) errors.push('A valid confirmation timestamp is required.');
  if (errors.length) return { ok: false, errors };

  const identity = { facilityName, stateId: input.stateId, districtId: input.districtId };
  const resolution = resolveFacilityIdentity(
    { ...identity, canonicalFacilityId: input.canonicalFacilityId },
    { shelters, publications },
  );
  if (!resolution.ok) return { ok: false, errors: [resolution.error], code: resolution.code, candidates: resolution.candidates };

  const report = input.reviewedReportId
    ? reports.find((item) => item.id === input.reviewedReportId)
    : null;
  if (input.reviewedReportId && !report) {
    return { ok: false, errors: ['The selected community report is no longer available.'] };
  }
  if (
    report &&
    (normalizeShelterName(report.facilityName) !== normalizeShelterName(facilityName) ||
      report.stateId !== input.stateId ||
      report.districtId !== input.districtId ||
      report.verificationStatus !== 'unverified')
  ) {
    return { ok: false, errors: ['Review only an unverified report for this same facility and jurisdiction.'] };
  }

  const confirmedAt = now;
  const expiresAt = new Date(parseTime(now) + SHELTER_STATUS_TTL_MS).toISOString();
  const priorVersions = publications.filter((item) => item.facilityId === resolution.facilityId);
  const version = priorVersions.reduce((max, item) => Math.max(max, Number(item.version) || 0), 0) + 1;
  const publicationId = `shelter-status-${slugify(resolution.facilityId)}-${parseTime(now).toString(36)}`;
  const publication = {
    id: publicationId,
    facilityId: resolution.facilityId,
    ...identity,
    authorityId: input.authorityId,
    authorityName: department.label || department.name,
    openingStatus: input.openingStatus,
    capacityBand: input.capacityBand,
    services,
    accessibility,
    sourceTitle,
    sourceUrl,
    confirmedAt,
    expiresAt,
    publishedBy: String(actor.id).slice(0, 120),
    verificationStatus: 'verified',
    version,
  };
  const sameTimestampConflict = priorVersions.some(
    (item) => item.confirmedAt === confirmedAt && publicationFingerprint(item) !== publicationFingerprint(publication),
  );
  if (sameTimestampConflict) publication.verificationStatus = 'conflicting';

  const nextReports = reports.map((item) =>
    item.id === report?.id
      ? {
          ...item,
          verificationStatus: 'verified',
          reviewedAt: confirmedAt,
          reviewedBy: String(actor.id).slice(0, 120),
          publicationId,
        }
      : item,
  );
  const event = makeAuditEvent({
    action: sameTimestampConflict ? 'status.conflict_detected' : 'status.published',
    actor,
    facilityId: resolution.facilityId,
    authorityId: input.authorityId,
    at: confirmedAt,
    publicationId,
    reportId: report?.id,
  });
  const nextAuditEvents = [...auditEvents, event];

  return {
    ok: true,
    publication,
    state: {
      publications: [...publications, publication],
      reports: nextReports,
      auditEvents: nextAuditEvents,
    },
    duplicateCandidates: resolution.candidates,
  };
}

function publicationFingerprint(publication) {
  return JSON.stringify({
    openingStatus: publication.openingStatus,
    capacityBand: publication.capacityBand,
    services: publication.services,
    accessibility: publication.accessibility,
  });
}

export function rejectCommunityShelterReport(
  state,
  reportId,
  { actor, authorityId, now = new Date().toISOString() } = {},
) {
  const report = state?.reports?.find((item) => item.id === reportId);
  if (!report || report.verificationStatus !== 'unverified') {
    return { ok: false, error: 'Only an unverified community report can be reviewed.' };
  }
  if (
    publisherScope(actor, {
      authorityId,
      stateId: report.stateId,
      districtId: report.districtId,
    }) !== 'ok'
  ) {
    return { ok: false, error: 'Your account is not assigned as a source owner for this report.' };
  }
  if (!Number.isFinite(parseTime(now))) {
    return { ok: false, error: 'A valid review timestamp is required.' };
  }
  const nextReports = state.reports.map((item) =>
    item.id === reportId
      ? {
          ...item,
          verificationStatus: 'rejected',
          reviewedAt: now,
          reviewedBy: String(actor.id).slice(0, 120),
        }
      : item,
  );
  const event = makeAuditEvent({
    action: 'community_report.rejected',
    actor,
    facilityId: report.duplicateCandidateIds?.[0] || '',
    authorityId,
    at: now,
    reportId,
  });
  return {
    ok: true,
    state: { ...state, reports: nextReports, auditEvents: [...state.auditEvents, event] },
  };
}

export function resolveCurrentShelterStatus(publications, facilityId, now = new Date().toISOString()) {
  const related = (Array.isArray(publications) ? publications : []).filter(
    (item) => item.facilityId === facilityId,
  );
  const nowMs = parseTime(now);
  const history = [...related].sort((a, b) => parseTime(b.confirmedAt) - parseTime(a.confirmedAt));
  const latestTimestamp = history[0]?.confirmedAt;
  const latestGroup = history.filter((item) => item.confirmedAt === latestTimestamp);
  const latestVerified = latestGroup.filter((item) => item.verificationStatus === 'verified');

  if (Number.isNaN(nowMs) || !latestTimestamp || parseTime(latestTimestamp) > nowMs) {
    return { state: related.length ? 'unverified' : 'unavailable', current: null, history };
  }
  if (latestGroup.some((item) => item.verificationStatus === 'conflicting')) {
    return { state: 'conflicting', current: null, history };
  }
  if (latestVerified.length === 0) {
    return { state: 'unverified', current: null, history };
  }
  if (new Set(latestVerified.map(publicationFingerprint)).size > 1) {
    return { state: 'conflicting', current: null, history };
  }
  const current = latestVerified[0];
  const expiresAt = parseTime(current.expiresAt);
  if (Number.isNaN(expiresAt) || nowMs >= expiresAt) {
    return { state: 'expired', current: null, expiredAt: current.expiresAt || '', history };
  }
  return { state: 'current', current, history };
}
