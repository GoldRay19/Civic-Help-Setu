/**
 * Authorised reviewer verification & publishing workflow plus privacy-safe
 * referral and unresolved information-gap tracking (#8350).
 *
 * Security & access-control invariants:
 * - Every privileged write/read checks `src/services/accessControl.js`
 *   (`healthContinuity.publish` / `healthContinuity.audit`) at the data layer,
 *   never relying on UI button hiding alone.
 * - Optional jurisdiction scoping: if an admin actor defines
 *   `healthJurisdictions` (array of '*', stateId, or 'stateId:districtId'),
 *   updates outside that scope are denied.
 * - Community/resident drafts stay `pending_review` and NEVER overwrite
 *   verified status until an authorised reviewer approves them.
 * - All inputs reject forbidden patient/medical-record/clinical fields and
 *   redact personal/contact details before storage.
 */

import {
  checkPermission,
  getCurrentActor,
} from '../../services/accessControl.js';
import { isOfficialSource } from '../../services/correctionBannerService.js';
import {
  DEPARTMENT_IDS,
  DEPARTMENT_STATUSES,
  isValidIsoTimestamp,
  validateReferralOrGapRecord,
  validateStatusUpdatePayload,
} from './schema.js';
import { DIRECTORY_META, OFFICIAL_SOURCES } from './catalog.js';
import { redactUserText, safeOfficialUrl } from './privacy.js';

function resolveActor(actor) {
  return actor === undefined ? getCurrentActor() : actor;
}

function hasJurisdictionScope(actor, facility) {
  if (!actor || typeof actor !== 'object') return false;
  if (!Array.isArray(actor.healthJurisdictions)) return true;
  if (!facility) return false;
  const districtKey = `${facility.stateId}:${facility.districtId}`;
  return (
    actor.healthJurisdictions.includes('*') ||
    actor.healthJurisdictions.includes(facility.stateId) ||
    actor.healthJurisdictions.includes(districtKey)
  );
}

/**
 * Verifies whether the current/supplied actor may publish verified status for
 * the given facility.
 */
export function checkContinuityPublisherPermission({ actor, facility } = {}) {
  const effectiveActor = resolveActor(actor);
  const perm = checkPermission('healthContinuity.publish', effectiveActor);
  if (perm !== 'ok') return perm;
  if (facility && !hasJurisdictionScope(effectiveActor, facility)) {
    return 'forbidden';
  }
  return 'ok';
}

function isApprovedOfficialHealthSource(url, sources = OFFICIAL_SOURCES) {
  const safeUrl = safeOfficialUrl(url);
  if (!safeUrl) return false;
  return (
    isOfficialSource(safeUrl) ||
    sources.some(
      (src) => src.dataKind === 'official_reference' && safeOfficialUrl(src.url) === safeUrl,
    )
  );
}

function makeAuditEvent({ action, actor, facilityId, departmentId, recordId, at }) {
  return {
    id: `phcn-audit-${Date.parse(at) || 0}-${recordId || facilityId}`,
    action,
    at,
    actorId: String(actor?.id || 'unknown-actor').slice(0, 120),
    facilityId: facilityId || '',
    departmentId: departmentId || '',
    recordId: recordId || '',
  };
}

/**
 * Submits an unverified draft update for reviewer verification. Does NOT
 * publish verified facility status.
 */
export function createPendingUpdateDraft(
  state,
  input,
  { facilities = [], now = new Date().toISOString() } = {},
) {
  const validation = validateStatusUpdatePayload(input);
  if (!validation.valid) {
    return { ok: false, code: 'validation_error', errors: validation.errors };
  }
  const facility = facilities.find((f) => f.id === input.facilityId);
  if (!facility) {
    return { ok: false, code: 'not_found', errors: ['Selected facility was not found.'] };
  }
  if (!isValidIsoTimestamp(now)) {
    return { ok: false, code: 'validation_error', errors: ['Valid submission timestamp is required.'] };
  }

  const rawNote = String(input.note || '');
  const sanitizedNote = redactUserText(rawNote, { max: 400, multiline: true });
  const sanitizedHours = redactUserText(String(input.hours || ''), { max: 120, multiline: false });
  const sourceUrl = safeOfficialUrl(input.sourceUrl || '');
  const draft = {
    id: `phcn-draft-${Date.parse(now).toString(36)}-${(state?.drafts?.length || 0) + 1}`,
    facilityId: facility.id,
    facilityName: facility.name,
    stateId: facility.stateId,
    districtId: facility.districtId,
    departmentId: input.departmentId,
    status: input.status,
    hours: sanitizedHours,
    note: sanitizedNote,
    sourceUrl,
    submittedAt: now,
    reviewState: 'pending_review',
    redacted: sanitizedNote !== rawNote.trim(),
  };

  const nextState = {
    ...state,
    drafts: [...(state?.drafts || []), draft],
  };
  return { ok: true, draft, state: nextState };
}

/**
 * Publishes a verified facility department status change. Enforces role +
 * optional jurisdiction scope, official source URL, non-stale timestamp, and
 * privacy schema checks.
 */
export function publishVerifiedServiceUpdate(
  state,
  input,
  {
    actor,
    facilities = [],
    sources = OFFICIAL_SOURCES,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    staleAfterHours = DIRECTORY_META.noticeStaleAfterHours,
    now = referenceTimestamp,
  } = {},
) {
  const effectiveActor = resolveActor(actor);
  const facility = facilities.find((f) => f.id === input?.facilityId) || null;
  const permission = checkContinuityPublisherPermission({ actor: effectiveActor, facility });
  if (permission !== 'ok') {
    return {
      ok: false,
      code: permission,
      errors: [
        permission === 'unauthenticated'
          ? 'Sign in with an authorised reviewer account to publish verified facility status.'
          : 'Your account is not authorised to publish verified status for this facility.',
      ],
    };
  }

  const validation = validateStatusUpdatePayload(input);
  if (!validation.valid) {
    return { ok: false, code: 'validation_error', errors: validation.errors };
  }
  if (!facility) {
    return { ok: false, code: 'not_found', errors: ['Selected facility was not found.'] };
  }

  const verifiedAt = input.verifiedAt || now;
  if (!isValidIsoTimestamp(verifiedAt)) {
    return { ok: false, code: 'validation_error', errors: ['Provide a valid verification ISO timestamp.'] };
  }
  const ageHours = (Date.parse(referenceTimestamp) - Date.parse(verifiedAt)) / 3600000;
  if (ageHours > staleAfterHours) {
    return {
      ok: false,
      code: 'stale_timestamp',
      errors: [`Verification timestamp is stale (${Math.round(ageHours)}h old; max ${staleAfterHours}h). Re-verify before publishing.`],
    };
  }

  if (!isApprovedOfficialHealthSource(input.sourceUrl, sources)) {
    return {
      ok: false,
      code: 'invalid_source',
      errors: ['Provide an approved official government/public health source URL before publishing.'],
    };
  }

  const publicationId = `phcn-pub-${Date.parse(verifiedAt).toString(36)}-${(state?.publications?.length || 0) + 1}`;
  const publication = {
    id: publicationId,
    facilityId: facility.id,
    facilityName: facility.name,
    stateId: facility.stateId,
    districtId: facility.districtId,
    departmentId: input.departmentId,
    status: input.status,
    hours: redactUserText(String(input.hours || ''), { max: 120, multiline: false }),
    note: redactUserText(String(input.note || ''), { max: 400, multiline: true }),
    disruptionTitle: redactUserText(String(input.disruptionTitle || ''), { max: 140, multiline: false }),
    expectedResumeNote: redactUserText(String(input.expectedResumeNote || ''), { max: 140, multiline: false }),
    sourceUrl: safeOfficialUrl(input.sourceUrl),
    sourceLabel: redactUserText(String(input.sourceLabel || 'Authorised district health source'), {
      max: 120,
      multiline: false,
    }),
    verifiedAt,
    publishedAt: now,
    publishedBy: String(effectiveActor.id || 'authorised-reviewer').slice(0, 120),
    reviewState: 'verified_published',
  };

  const auditEvent = makeAuditEvent({
    action: 'publish_verified_status',
    actor: effectiveActor,
    facilityId: facility.id,
    departmentId: input.departmentId,
    recordId: publicationId,
    at: now,
  });

  const nextState = {
    ...state,
    publications: [...(state?.publications || []), publication],
    auditEvents: [...(state?.auditEvents || []), auditEvent],
  };
  return { ok: true, publication, auditEvent, state: nextState };
}

/**
 * Approves a pending draft and publishes it as verified status.
 */
export function approvePendingDraft(
  state,
  draftId,
  {
    actor,
    facilities = [],
    sources = OFFICIAL_SOURCES,
    sourceUrlOverride = '',
    sourceLabel = 'Authorised reviewer verification',
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    staleAfterHours = DIRECTORY_META.noticeStaleAfterHours,
    now = referenceTimestamp,
  } = {},
) {
  const draft = (state?.drafts || []).find((d) => d.id === draftId);
  if (!draft) {
    return { ok: false, code: 'not_found', errors: ['Draft was not found.'] };
  }
  const publishResult = publishVerifiedServiceUpdate(
    state,
    {
      facilityId: draft.facilityId,
      departmentId: draft.departmentId,
      status: draft.status,
      hours: draft.hours,
      note: draft.note,
      sourceUrl: sourceUrlOverride || draft.sourceUrl,
      sourceLabel,
      verifiedAt: now,
    },
    { actor, facilities, sources, referenceTimestamp, staleAfterHours, now },
  );
  if (!publishResult.ok) return publishResult;

  const updatedDrafts = (state?.drafts || []).map((d) =>
    d.id === draftId ? { ...d, reviewState: 'approved', publicationId: publishResult.publication.id } : d,
  );
  return {
    ...publishResult,
    state: {
      ...publishResult.state,
      drafts: updatedDrafts,
    },
  };
}

/**
 * Returns a pending draft for correction (requires authorised reviewer).
 */
export function returnPendingDraft(
  state,
  draftId,
  reason = '',
  { actor, facilities = [], now = new Date().toISOString() } = {},
) {
  const draft = (state?.drafts || []).find((d) => d.id === draftId);
  if (!draft) return { ok: false, code: 'not_found', errors: ['Draft was not found.'] };

  const effectiveActor = resolveActor(actor);
  const facility = facilities.find((f) => f.id === draft.facilityId) || {
    stateId: draft.stateId,
    districtId: draft.districtId,
  };
  const permission = checkContinuityPublisherPermission({ actor: effectiveActor, facility });
  if (permission !== 'ok') {
    return {
      ok: false,
      code: permission,
      errors: ['Only an authorised reviewer may return drafts for correction.'],
    };
  }

  const sanitizedReason = redactUserText(reason || 'Needs official source confirmation', {
    max: 240,
    multiline: false,
  });
  const auditEvent = makeAuditEvent({
    action: 'return_draft_for_correction',
    actor: effectiveActor,
    facilityId: draft.facilityId,
    departmentId: draft.departmentId,
    recordId: draftId,
    at: now,
  });

  const nextState = {
    ...state,
    drafts: (state?.drafts || []).map((d) =>
      d.id === draftId
        ? { ...d, reviewState: 'needs_correction', reviewNote: sanitizedReason }
        : d,
    ),
    auditEvents: [...(state?.auditEvents || []), auditEvent],
  };
  return { ok: true, state: nextState, auditEvent };
}

/**
 * Logs a privacy-safe referral routing entry (zero patient details).
 */
export function recordReferralLog(
  state,
  input,
  { now = new Date().toISOString() } = {},
) {
  const validation = validateReferralOrGapRecord(input);
  if (!validation.valid) {
    return { ok: false, code: 'validation_error', errors: validation.errors };
  }
  const entry = {
    id: `phcn-ref-${Date.parse(now).toString(36) || '0'}-${(state?.referrals?.length || 0) + 1}`,
    originFacilityId: String(input.originFacilityId || '').slice(0, 100),
    targetFacilityId: String(input.targetFacilityId || '').slice(0, 100),
    serviceId: DEPARTMENT_IDS.includes(input.serviceId) ? input.serviceId : 'opd',
    locality: redactUserText(input.locality, { max: 80, multiline: false }),
    note: redactUserText(input.note || '', { max: 240, multiline: false }),
    loggedAt: now,
    status: DEPARTMENT_STATUSES.includes(input.targetStatus) ? input.targetStatus : 'unknown',
  };
  return {
    ok: true,
    entry,
    state: {
      ...state,
      referrals: [...(state?.referrals || []), entry],
    },
  };
}

/**
 * Logs an unresolved service-information gap without collecting patient data.
 */
export function recordInformationGap(
  state,
  input,
  { now = new Date().toISOString() } = {},
) {
  const validation = validateReferralOrGapRecord(input);
  if (!validation.valid) {
    return { ok: false, code: 'validation_error', errors: validation.errors };
  }
  const rawReason = String(input.reason || '');
  const reason = redactUserText(rawReason, { max: 320, multiline: true });
  if (reason.length < 5) {
    return { ok: false, code: 'validation_error', errors: ['Describe the missing or conflicting service info (at least 5 characters).'] };
  }
  const gap = {
    id: `phcn-gap-${Date.parse(now).toString(36) || '0'}-${(state?.gaps?.length || 0) + 1}`,
    facilityId: String(input.facilityId || '').slice(0, 100),
    serviceId: input.serviceId,
    locality: redactUserText(input.locality, { max: 80, multiline: false }),
    reason,
    status: 'open',
    reportedAt: now,
    redacted: reason !== rawReason.trim(),
  };
  return {
    ok: true,
    gap,
    state: {
      ...state,
      gaps: [...(state?.gaps || []), gap],
    },
  };
}

/**
 * Marks an information gap resolved (authorised reviewer only).
 */
export function resolveInformationGap(
  state,
  gapId,
  { actor, facilities = [], now = new Date().toISOString() } = {},
) {
  const gap = (state?.gaps || []).find((g) => g.id === gapId);
  if (!gap) return { ok: false, code: 'not_found', errors: ['Information gap record was not found.'] };
  const effectiveActor = resolveActor(actor);
  const facility = facilities.find((f) => f.id === gap.facilityId) || null;
  const permission = checkContinuityPublisherPermission({ actor: effectiveActor, facility });
  if (permission !== 'ok') {
    return {
      ok: false,
      code: permission,
      errors: ['Only an authorised reviewer may mark a service-information gap resolved.'],
    };
  }
  const auditEvent = makeAuditEvent({
    action: 'resolve_information_gap',
    actor: effectiveActor,
    facilityId: gap.facilityId,
    departmentId: gap.serviceId,
    recordId: gapId,
    at: now,
  });
  return {
    ok: true,
    auditEvent,
    state: {
      ...state,
      gaps: (state?.gaps || []).map((g) =>
        g.id === gapId ? { ...g, status: 'resolved', resolvedAt: now } : g,
      ),
      auditEvents: [...(state?.auditEvents || []), auditEvent],
    },
  };
}

/**
 * Returns audit events only to authorised audit readers.
 */
export function readAuditEvents(state, { actor } = {}) {
  const effectiveActor = resolveActor(actor);
  const perm = checkPermission('healthContinuity.audit', effectiveActor);
  if (perm !== 'ok') {
    return {
      ok: false,
      code: perm,
      events: [],
      errors: ['Audit history is restricted to authorised reviewers.'],
    };
  }
  return {
    ok: true,
    code: 'ok',
    events: [...(state?.auditEvents || [])],
  };
}
