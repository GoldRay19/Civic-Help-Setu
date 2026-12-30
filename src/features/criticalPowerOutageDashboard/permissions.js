/**
 * Access-control enforcement for personal contact details, uploaded evidence,
 * verified update publication, incident management, escalation rules, and audit
 * reads (#8349).
 *
 * Reuses repository role resolution (`roleOf`, `getCurrentActor`,
 * `resolveActorJurisdictions`, `PermissionDeniedError`) from
 * `src/services/accessControl.js` — deny by default, never trusting a
 * caller-supplied role flag.
 */

import {
  PermissionDeniedError,
  getCurrentActor,
  resolveActorJurisdictions,
  roleOf,
} from '../../services/accessControl.js';
import { maskContactSummary, redactPublicText } from './privacy.js';

export const OUTAGE_PERMISSIONS = Object.freeze({
  'powerOutage.viewContact': { roles: ['admin'], allowOwner: true },
  'powerOutage.viewEvidence': { roles: ['admin'], allowOwner: true },
  'powerOutage.publishUpdate': { roles: ['admin'], allowOwner: false },
  'powerOutage.manageIncident': { roles: ['admin'], allowOwner: false },
  'powerOutage.acknowledge': { roles: ['admin'], allowOwner: false },
  'powerOutage.configureRules': { roles: ['admin'], allowOwner: false },
  'powerOutage.readAudit': { roles: ['admin'], allowOwner: false },
});

function hasMatchingScope(actor, context = {}) {
  const jurisdictions = resolveActorJurisdictions(actor);
  const utilityScopes = Array.isArray(actor?.utilityIds) ? actor.utilityIds : [];

  if (jurisdictions.includes('*') || utilityScopes.includes('*')) {
    return true;
  }

  const requiredJurisdiction = context.jurisdictionCode || '';
  const requiredUtility = context.utilityId || '';

  const jurisdictionOk =
    !requiredJurisdiction ||
    jurisdictions.includes(requiredJurisdiction);
  const utilityOk =
    !requiredUtility ||
    utilityScopes.length === 0 ||
    utilityScopes.includes(requiredUtility);

  if (requiredJurisdiction || requiredUtility) {
    return jurisdictionOk && utilityOk && (jurisdictions.length > 0 || utilityScopes.length > 0);
  }
  return jurisdictions.length > 0 || utilityScopes.length > 0;
}

/**
 * Checks whether `actor` may perform `action` within `context`.
 * Returns `'ok' | 'unauthenticated' | 'forbidden' | 'scope_mismatch' | 'unknown-action'`.
 */
export function checkOutagePermission(action, actor = getCurrentActor(), context = {}) {
  const rule = OUTAGE_PERMISSIONS[action];
  if (!rule) return 'unknown-action';
  if (!actor || typeof actor !== 'object' || !actor.id) return 'unauthenticated';

  const role = roleOf(actor);
  if (role === 'admin') {
    return hasMatchingScope(actor, context) ? 'ok' : 'scope_mismatch';
  }

  if (
    rule.allowOwner &&
    context.ownerUserId &&
    actor.id === context.ownerUserId
  ) {
    return 'ok';
  }

  return 'forbidden';
}

/**
 * Throws `PermissionDeniedError` unless `actor` is authorized for `action`.
 */
export function assertOutagePermission(action, actor = getCurrentActor(), context = {}) {
  const result = checkOutagePermission(action, actor, context);
  if (result !== 'ok') {
    throw new PermissionDeniedError(action, result);
  }
  return true;
}

/**
 * Public-safe projection of an outage report: personal contact details and
 * uploaded evidence items/filenames are strictly stripped.
 */
export function projectPublicReport(report = {}) {
  if (!report || typeof report !== 'object') return null;
  const evidenceCount = Array.isArray(report.evidence) ? report.evidence.length : 0;
  return {
    id: report.id,
    areaId: report.areaId,
    feederId: report.feederId || null,
    incidentCategoryId: report.incidentCategoryId,
    serviceImpactIds: Array.isArray(report.serviceImpactIds) ? [...report.serviceImpactIds] : [],
    durationMinutes: Number(report.durationMinutes) || 0,
    landmarkSummary: redactPublicText(report.landmarkSummary || '', { max: 280, multiline: false }),
    observedAt: report.observedAt,
    reportedAt: report.reportedAt,
    status: report.status,
    linkedIncidentId: report.linkedIncidentId || null,
    verificationState: report.verificationState || 'unverified_report',
    confidence: report.confidence || 'low',
    hasRestrictedContact: Boolean(report.privateContact),
    hasRestrictedEvidence: evidenceCount > 0,
    evidenceCount,
    statusHistory: Array.isArray(report.statusHistory) ? report.statusHistory.map((h) => ({ ...h })) : [],
    dataKind: report.dataKind || 'illustrative_demo',
  };
}

/**
 * Authorized projection returning access-controlled contact details and/or
 * uploaded evidence metadata ONLY after passing permission checks.
 * Always produces an audit record object describing the read.
 */
export function readProtectedReportDetails(
  report,
  actor = getCurrentActor(),
  {
    includeContact = true,
    includeEvidence = true,
    jurisdictionCode = '',
    utilityId = '',
    nowIso = new Date().toISOString(),
  } = {},
) {
  if (!report || typeof report !== 'object') {
    throw new PermissionDeniedError('powerOutage.viewContact', 'forbidden');
  }
  const context = {
    ownerUserId: report.reporterUserId,
    jurisdictionCode,
    utilityId,
  };

  if (includeContact) {
    assertOutagePermission('powerOutage.viewContact', actor, context);
  }
  if (includeEvidence) {
    assertOutagePermission('powerOutage.viewEvidence', actor, context);
  }

  const isAdmin = roleOf(actor) === 'admin';
  const contact = includeContact
    ? isAdmin
      ? { ...(report.privateContact || {}) }
      : maskContactSummary(report.privateContact)
    : null;
  const evidence = includeEvidence
    ? (Array.isArray(report.evidence) ? report.evidence.map((item) => ({ ...item })) : [])
    : [];

  return {
    reportId: report.id,
    accessLevel: isAdmin ? 'scoped_admin' : 'owner_masked',
    contact,
    evidence,
    auditEntry: {
      id: `aud_${Date.now()}_${report.id}`,
      action: includeContact && includeEvidence
        ? 'read_contact_and_evidence'
        : includeContact
          ? 'read_contact'
          : 'read_evidence',
      reportId: report.id,
      actorId: actor.id,
      actorRole: roleOf(actor),
      accessLevel: isAdmin ? 'scoped_admin' : 'owner_masked',
      timestamp: nowIso,
    },
  };
}
