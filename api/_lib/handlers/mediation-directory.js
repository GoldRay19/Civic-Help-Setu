/* global process */
/**
 * api/_lib/handlers/mediation-directory.js
 *
 * Backend API for Public Community Mediation Centre Directory and Dispute Suitability Triage Guide (#4905).
 *
 * Public (registration-free, rate-limited, PII & raw-bytes rejected):
 *   GET  /api/mediation-directory              health, storage status & schema versions
 *   GET  /api/mediation-directory/centres      verified directory search & official sources
 *   POST /api/mediation-directory/triage       stateless non-binding suitability triage (safety-first)
 *   POST /api/mediation-directory/corrections  submit institution correction / outdated report (awaiting_verification)
 *   POST /api/mediation-directory/centres      submit unverified centre lead (awaiting_verification)
 *
 * Authenticated Citizen / Reviewer (strictly isolated by pseudonymous actorRef):
 *   GET    /api/mediation-directory/drafts     list caller's private triage/checklist drafts
 *   GET    /api/mediation-directory/drafts/:id read caller's own draft (403 for other accounts)
 *   POST   /api/mediation-directory/drafts     save caller's private draft
 *   DELETE /api/mediation-directory/drafts/:id delete caller's own draft (403 for other accounts)
 *   POST   /api/mediation-directory/appeals    appeal rejected / needs_correction decision
 *
 * Privileged Reviewer / Admin ONLY (server-verified from Clerk publicMetadata):
 *   GET  /api/mediation-directory/review-queue             inspect centres, sources & corrections
 *   POST /api/mediation-directory/review-queue/:id/decide  approve | needs_correction | rejected | retired
 *   GET  /api/mediation-directory/audit                    inspect hash-chained audit log
 */

import { createHash } from 'node:crypto';
import { createRateLimiter, clientKey } from '../abuseGuard.js';
import { bearerToken } from '../firebaseToken.js';
import { resolveRole } from '../../../src/services/roleService.js';
import {
  DEFAULT_REFERENCE_DATE,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  computeRecordFingerprint,
  computeStableId,
  createMediationGovernanceEngine,
  evaluateDisputeSuitabilityTriage,
  hasForbiddenMediationPII,
  projectMediationCentres,
  searchAndFilterMediationDirectory,
  validateTriageInput,
} from '../../../src/services/mediationDirectoryService.js';
import {
  getProductionMediationDirectoryStore,
  isDeployedEnv,
} from '../mediationDirectoryStore.js';
import { minimizeForExternal } from '../../../src/utils/dataMinimization.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

export const SERVICE_NAME = 'mediation-directory';
const MAX_BODY_CHARS = 24000;
const ID_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,80}$/;
const DEV_ACTOR_SALT = 'mediation-dir-dev-salt-not-for-production';
const MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);
const RAW_DATA_URL_RE = /^data:[a-z0-9/+.-]+;base64,/i;

const defaultReadLimiter = createRateLimiter({ limit: 120, windowMs: 60 * 1000 });
const defaultPublicWriteLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });
const defaultActorWriteLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 1000 });

export function resolveMediationDirectoryRole(publicMetadata) {
  const customRole =
    typeof publicMetadata?.mediationDirectoryRole === 'string'
      ? publicMetadata.mediationDirectoryRole.trim().toLowerCase()
      : '';
  if (MODERATION_ROLES.has(customRole)) return customRole;
  return resolveRole(publicMetadata) === 'admin' ? 'admin' : 'citizen';
}

export function resolveActorSalt(env = process.env || {}) {
  const salt = env.MEDIATION_DIRECTORY_ACTOR_SALT;
  if (typeof salt === 'string' && salt.length >= 16) return salt;
  return isDeployedEnv(env) ? null : DEV_ACTOR_SALT;
}

export function pseudonymousActorRef(actorId, salt) {
  return `med-${createHash('sha256').update(`${salt}|${String(actorId)}`).digest('hex').slice(0, 24)}`;
}

export async function defaultVerifyMediationActor(req) {
  const token = bearerToken(req.headers || {});
  if (!token) return { ok: false, status: 401, code: 'unauthenticated', error: 'Sign in to continue.' };
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) return { ok: false, status: 503, code: 'auth_unavailable', error: 'Sign-in is not configured on this server.' };
  try {
    const { verifyToken, createClerkClient } = await import('@clerk/backend');
    const claims = await verifyToken(token, { secretKey });
    if (typeof claims.sub !== 'string' || !claims.sub) {
      return { ok: false, status: 401, code: 'unauthenticated', error: 'Invalid or expired sign-in.' };
    }
    const user = await createClerkClient({ secretKey }).users.getUser(claims.sub);
    return {
      ok: true,
      actorId: claims.sub,
      role: resolveMediationDirectoryRole(user?.publicMetadata),
    };
  } catch {
    return { ok: false, status: 401, code: 'unauthenticated', error: 'Invalid or expired sign-in.' };
  }
}

function parseBody(body, max = MAX_BODY_CHARS) {
  if (body === undefined || body === null) return { value: {} };
  if (typeof body === 'string') {
    if (body.length > max) return { tooLarge: true };
    if (!body.trim()) return { value: {} };
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? { value: parsed }
        : { invalid: true };
    } catch {
      return { invalid: true };
    }
  }
  if (typeof body !== 'object' || Array.isArray(body)) return { invalid: true };
  if (JSON.stringify(body).length > max) return { tooLarge: true };
  return { value: body };
}

function splitSegments(req) {
  const urlPath = String(req.url || '/').split('?')[0];
  const rawParts = urlPath.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (rawParts[0] === 'api' && rawParts[1] === SERVICE_NAME) {
    return rawParts.slice(2);
  }
  if (rawParts[0] === SERVICE_NAME) {
    return rawParts.slice(1);
  }
  if (Array.isArray(req.query?.path)) {
    const q = req.query.path;
    return q[0] === SERVICE_NAME ? q.slice(1) : q;
  }
  return null;
}

function containsRawBytesOrDataUrl(payload) {
  if (payload === null || payload === undefined) return false;
  if (typeof payload === 'string') return RAW_DATA_URL_RE.test(payload.trim());
  if (Array.isArray(payload)) return payload.some((item) => containsRawBytesOrDataUrl(item));
  if (typeof payload === 'object') {
    return Object.entries(payload).some(([k, v]) => {
      if (k === 'bytes' && v !== null && v !== undefined) return true;
      return containsRawBytesOrDataUrl(v);
    });
  }
  return false;
}

export function createMediationDirectoryHandler({
  verifyActor = defaultVerifyMediationActor,
  getStore = () => getProductionMediationDirectoryStore(),
  readLimiter = defaultReadLimiter,
  publicWriteLimiter = defaultPublicWriteLimiter,
  actorWriteLimiter = defaultActorWriteLimiter,
  actorSalt,
  env = process.env,
  now = () => new Date().toISOString(),
} = {}) {
  return async function mediationDirectoryHandler(req, res) {
    const method = String(req.method || 'GET').toUpperCase();
    const ip = clientKey(req.headers || {}) || 'anon';
    const fail = (status, code, error, extra = {}) =>
      res.status(status).json({ ok: false, error, code, ...extra });

    if (method === 'GET') {
      const rate = readLimiter.take(`read:${ip}`);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many requests. Please wait before retrying.');
      }
    }

    const rest = splitSegments(req);
    if (!['GET', 'POST', 'DELETE'].includes(method)) {
      res.setHeader('Allow', 'GET, POST, DELETE');
      return fail(405, 'method_not_allowed', 'Method not allowed.');
    }
    if (!rest || rest.length > 4 || rest.some((s) => !ID_SEGMENT.test(s))) {
      return fail(404, 'not_found', 'Endpoint not found.');
    }

    const store = await Promise.resolve()
      .then(() => getStore())
      .catch(() => null);

    if (method === 'GET' && rest.length === 0) {
      return res.status(200).json({
        ok: true,
        service: SERVICE_NAME,
        status: store ? 'healthy' : 'degraded',
        storage: store
          ? { kind: store.kind || 'custom', persistent: Boolean(store.persistent) }
          : { kind: 'unavailable', persistent: false },
        versions: { schema: SCHEMA_VERSION, sourceSchema: SOURCE_SCHEMA_VERSION },
      });
    }

    let body = {};
    if (method === 'POST') {
      const parsed = parseBody(req.body);
      if (parsed.tooLarge) return fail(413, 'body_too_large', 'Request body is too large.');
      if (parsed.invalid) return fail(400, 'invalid_body', 'Request body must be a JSON object.');
      body = parsed.value;
      if (hasForbiddenMediationPII(body)) {
        return fail(
          400,
          'personal_data_rejected',
          'Personal identifiers (Aadhaar, PAN, phone, email, IFSC, or full account numbers) are not accepted.'
        );
      }
      if (containsRawBytesOrDataUrl(body)) {
        return fail(
          400,
          'raw_file_rejected',
          'Raw file bytes and base64 uploads are not accepted.'
        );
      }
    }

    if (!store) return fail(503, 'storage_unavailable', 'Storage is not available. Nothing was saved.');

    const path = rest.join('/');
    const query = req.query || {};
    const asOfDate = DEFAULT_REFERENCE_DATE;

    // ---- Public Endpoints ----
    if (method === 'GET' && path === 'centres') {
      const [storedCentres, storedSources] = await Promise.all([
        store.listCentres(),
        store.listSources(),
      ]);
      const filters = {
        query: query.query || '',
        jurisdiction: query.jurisdiction || 'ALL',
        institutionType: query.institutionType || 'ALL',
        matterCategory: query.matterCategory || 'ALL',
        referralRoute: query.referralRoute || 'ALL',
        accessibilityFeature: query.accessibilityFeature || 'ALL',
        appointmentMode: query.appointmentMode || 'ALL',
        verificationFilter: query.verificationFilter || 'all_non_rejected',
        sortBy: query.sortBy || 'relevance',
      };
      const directory = searchAndFilterMediationDirectory(filters, {
        centres: storedCentres,
        sources: storedSources,
        asOfDate,
      });
      return res.status(200).json({ ok: true, ...directory });
    }

    if (method === 'POST' && path === 'triage') {
      const storedCentres = await store.listCentres();
      const inputCheck = validateTriageInput(body.triageInput || body || {});
      if (!inputCheck.ok) {
        return fail(400, 'validation_error', inputCheck.errors[0], { details: inputCheck.errors });
      }
      const triage = evaluateDisputeSuitabilityTriage(
        inputCheck.normalized,
        storedCentres,
        asOfDate
      );
      return res.status(200).json({ ok: true, triage });
    }

    if (method === 'POST' && path === 'corrections') {
      const pubRate = publicWriteLimiter.take(`pubcorr:${ip}`);
      if (!pubRate.allowed) {
        res.setHeader('Retry-After', String(pubRate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many correction submissions. Please wait before retrying.');
      }
      const [storedCentres, storedSources, storedCorrections, storedAudit] = await Promise.all([
        store.listCentres(),
        store.listSources(),
        store.listCorrections(),
        store.listAudit(500),
      ]);
      const engine = createMediationGovernanceEngine({
        initialCentres: storedCentres,
        initialSources: storedSources,
        initialCorrections: storedCorrections,
        initialAuditLog: storedAudit,
        now,
      });
      try {
        const result = engine.submitInstitutionCorrection(body, { id: `anon:${ip}`, role: 'citizen' });
        await store.putCorrection(result.correction);
        await store.appendAudit(result.auditEntry);
        return res.status(201).json({
          ok: true,
          correction: {
            id: result.correction.id,
            centreId: result.correction.centreId,
            submissionType: result.correction.submissionType,
            jurisdiction: result.correction.jurisdiction,
            bindingNature: result.correction.bindingNature,
            reviewStatus: result.correction.reviewStatus,
            createdAt: result.correction.createdAt,
          },
          auditEntryId: result.auditEntry.id,
        });
      } catch (err) {
        if (err.code === 'DUPLICATE_SUBMISSION') return fail(409, 'duplicate_submission', err.message);
        if (err.code === 'PII_REJECTED') return fail(400, 'personal_data_rejected', err.message);
        if (err.code === 'INVALID_URL' || err.code === 'VALIDATION_ERROR') return fail(400, 'validation_error', err.message);
        return fail(500, 'internal_error', 'Unable to record institution correction.');
      }
    }

    if (method === 'POST' && path === 'centres') {
      const pubRate = publicWriteLimiter.take(`publead:${ip}`);
      if (!pubRate.allowed) {
        res.setHeader('Retry-After', String(pubRate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many centre lead submissions. Please wait before retrying.');
      }
      const [storedCentres, storedSources, storedCorrections, storedAudit] = await Promise.all([
        store.listCentres(),
        store.listSources(),
        store.listCorrections(),
        store.listAudit(500),
      ]);
      const engine = createMediationGovernanceEngine({
        initialCentres: storedCentres,
        initialSources: storedSources,
        initialCorrections: storedCorrections,
        initialAuditLog: storedAudit,
        now,
      });
      try {
        const result = engine.submitCentreLead(body, { id: `anon:${ip}`, role: 'citizen' });
        await store.putCentre(result.centre);
        await store.appendAudit(result.auditEntry);
        return res.status(201).json({
          ok: true,
          centre: projectMediationCentres([result.centre], asOfDate)[0],
          auditEntryId: result.auditEntry.id,
        });
      } catch (err) {
        if (err.code === 'DUPLICATE_SUBMISSION') return fail(409, 'duplicate_submission', err.message);
        if (err.code === 'PII_REJECTED') return fail(400, 'personal_data_rejected', err.message);
        if (err.code === 'VALIDATION_ERROR') return fail(400, 'validation_error', err.message, { details: err.details });
        return fail(500, 'internal_error', 'Unable to record centre lead.');
      }
    }

    // ---- Authenticated Citizen / Reviewer Routes ----
    const salt = actorSalt !== undefined ? actorSalt : resolveActorSalt(env || process.env || {});
    if (!salt) {
      return fail(503, 'auth_unavailable', 'Actor isolation configuration is unavailable.');
    }

    const auth = await verifyActor(req);
    if (!auth.ok) {
      return fail(auth.status, auth.code, auth.error);
    }

    const actor = {
      id: auth.actorId,
      ref: pseudonymousActorRef(auth.actorId, salt),
      role: auth.role || 'citizen',
    };

    if (method !== 'GET') {
      const actorRate = actorWriteLimiter.take(`act:${actor.ref}`);
      if (!actorRate.allowed) {
        res.setHeader('Retry-After', String(actorRate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many write requests for this account. Please wait briefly.');
      }
    }

    if (method === 'GET' && path === 'drafts') {
      const drafts = await store.listDraftsByActor(actor.ref);
      return res.status(200).json({ ok: true, drafts });
    }

    if (method === 'GET' && rest[0] === 'drafts' && rest.length === 2) {
      const existing = await store.getDraft(rest[1]);
      if (!existing) return fail(404, 'not_found', 'Draft not found.');
      if (existing.actorRef !== actor.ref) {
        return fail(403, 'forbidden', 'You do not have permission to view another account’s draft.');
      }
      return res.status(200).json({ ok: true, draft: existing });
    }

    if (method === 'POST' && path === 'drafts') {
      const inputCheck = validateTriageInput(body.triageInput || {});
      if (!inputCheck.ok) {
        return fail(400, 'validation_error', inputCheck.errors[0], { details: inputCheck.errors });
      }
      const checkedItemIds = Array.isArray(body.checkedItemIds)
        ? Array.from(
            new Set(
              body.checkedItemIds
                .map((x) => sanitizePlainText(String(x), { max: 64 }))
                .filter(Boolean)
            )
          )
        : [];
      const privateNotes = minimizeForExternal(
        sanitizePlainText(String(body.privateNotes || ''), { max: 4000 })
      );

      const fingerprint = computeRecordFingerprint([
        actor.ref,
        JSON.stringify(inputCheck.normalized),
        JSON.stringify(checkedItemIds),
        privateNotes,
      ]);

      const existing = await store.listDraftsByActor(actor.ref);
      const duplicate = existing.find((d) => d.fingerprint === fingerprint);
      if (duplicate) {
        return res.status(200).json({ ok: true, duplicate: true, draft: duplicate });
      }

      const draftId =
        typeof body.id === 'string' && ID_SEGMENT.test(body.id)
          ? body.id
          : computeStableId('meddraft', [actor.ref, fingerprint]);

      if (typeof body.id === 'string') {
        const existingById = await store.getDraft(body.id);
        if (existingById && existingById.actorRef !== actor.ref) {
          return fail(403, 'forbidden', 'You do not have permission to update another account’s draft.');
        }
      }

      const draft = {
        id: draftId,
        schemaVersion: SCHEMA_VERSION,
        actorRef: actor.ref,
        triageInput: inputCheck.normalized,
        checkedItemIds,
        privateNotes,
        fingerprint,
        updatedAt: now(),
      };
      await store.putDraft(draft);
      return res.status(201).json({ ok: true, duplicate: false, draft });
    }

    if (method === 'DELETE' && rest[0] === 'drafts' && rest.length === 2) {
      const existing = await store.getDraft(rest[1]);
      if (!existing) return fail(404, 'not_found', 'Draft not found.');
      if (existing.actorRef !== actor.ref) {
        return fail(403, 'forbidden', 'You cannot delete another account’s draft.');
      }
      await store.deleteDraft(rest[1]);
      return res.status(200).json({ ok: true, deletedId: rest[1] });
    }

    if (method === 'POST' && path === 'appeals') {
      const [storedCentres, storedSources, storedCorrections, storedAudit] = await Promise.all([
        store.listCentres(),
        store.listSources(),
        store.listCorrections(),
        store.listAudit(500),
      ]);
      const engine = createMediationGovernanceEngine({
        initialCentres: storedCentres,
        initialSources: storedSources,
        initialCorrections: storedCorrections,
        initialAuditLog: storedAudit,
        now,
      });
      try {
        const targetKind = body.targetKind || 'correction';
        const result = engine.appealDecision(actor, {
          targetKind,
          targetId: body.targetId,
          appealReason: body.appealReason || body.reason || '',
        });
        if (targetKind === 'centre') {
          await store.putCentre(result.item);
        } else {
          await store.putCorrection(result.item);
        }
        await store.appendAudit(result.auditEntry);
        return res.status(200).json({ ok: true, item: result.item, auditEntry: result.auditEntry });
      } catch (err) {
        if (err.code === 'NOT_FOUND') return fail(404, 'not_found', err.message);
        if (['REASON_REQUIRED', 'INVALID_APPEAL_STATE', 'PII_REJECTED'].includes(err.code)) {
          return fail(400, 'validation_error', err.message);
        }
        return fail(500, 'internal_error', 'Unable to process appeal.');
      }
    }

    // ---- Privileged Reviewer / Admin Routes ----
    if (!MODERATION_ROLES.has(actor.role)) {
      return fail(403, 'forbidden', 'Reviewer or administrator role is required.');
    }

    const [storedCentres, storedSources, storedCorrections, storedAudit] = await Promise.all([
      store.listCentres(),
      store.listSources(),
      store.listCorrections(),
      store.listAudit(500),
    ]);
    const engine = createMediationGovernanceEngine({
      initialCentres: storedCentres,
      initialSources: storedSources,
      initialCorrections: storedCorrections,
      initialAuditLog: storedAudit,
      now,
    });

    if (method === 'GET' && path === 'review-queue') {
      return res.status(200).json({ ok: true, ...engine.getReviewQueue(actor) });
    }

    if (method === 'GET' && path === 'audit') {
      const limit = Number.parseInt(query.limit || '100', 10);
      const entries = engine.getAuditLog(actor);
      return res.status(200).json({
        ok: true,
        audit: entries.slice(-Math.max(1, Math.min(500, Number.isFinite(limit) ? limit : 100))),
      });
    }

    if (method === 'POST' && rest[0] === 'review-queue' && rest.length === 3 && rest[2] === 'decide') {
      try {
        const targetKind = body.targetKind || 'correction';
        const result = engine.moderateItem(actor, {
          targetKind,
          targetId: rest[1],
          decision: body.decision,
          reason: body.reason,
          correctedFields: body.correctedFields || {},
          asOfDate,
        });
        if (targetKind === 'centre') {
          await store.putCentre(result.item);
        } else if (targetKind === 'source') {
          await store.putSource(result.item);
        } else {
          await store.putCorrection(result.item);
        }
        await store.appendAudit(result.auditEntry);
        return res.status(200).json({ ok: true, item: result.item, auditEntry: result.auditEntry });
      } catch (err) {
        if (err.code === 'NOT_FOUND') return fail(404, 'not_found', err.message);
        if (err.code === 'FORBIDDEN') return fail(403, 'forbidden', err.message);
        if (err.code === 'CONFLICT_UNRESOLVED' || err.code === 'INCOMPLETE_RECORD') {
          return fail(409, 'conflict_or_incomplete', err.message);
        }
        if (['INVALID_DECISION', 'REASON_REQUIRED', 'PII_REJECTED', 'INVALID_URL'].includes(err.code)) {
          return fail(400, 'validation_error', err.message);
        }
        return fail(500, 'internal_error', 'Unable to moderate item.');
      }
    }

    return fail(404, 'not_found', 'Endpoint not found.');
  };
}

export default createMediationDirectoryHandler();
