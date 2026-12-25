/* global process */
/**
 * api/_lib/handlers/product-safety.js
 *
 * Backend API for Public Consumer Product Safety Incident Evidence and Regulator
 * Routing Workspace (#4902).
 *
 * Public (registration-free; rate-limited; PII & raw bytes rejected; official recalls
 * strictly separated from user-submitted incidents):
 *   GET  /api/product-safety                    health, storage status & schema versions
 *   GET  /api/product-safety/sources            projected official sources, official recalls,
 *                                               consumer complaint channels, and separate unverified incidents
 *   POST /api/product-safety/route              stateless category/issue regulator routing,
 *                                               authority-sourced safe handling & recall match
 *   POST /api/product-safety/incidents          explicitly submit sanitized user incident observation
 *   POST /api/product-safety/submissions        submit source/jurisdiction review flag
 *
 * Authenticated Citizen / Reviewer (strictly isolated by pseudonymous actorRef):
 *   GET    /api/product-safety/drafts           list caller's private chronology drafts
 *   GET    /api/product-safety/drafts/:id       read caller's own draft (403 across accounts)
 *   POST   /api/product-safety/drafts           save caller's private chronology draft (metadata only)
 *   DELETE /api/product-safety/drafts/:id       delete caller's own draft (403 across accounts)
 *   POST   /api/product-safety/appeals          appeal rejected or needs_correction item
 *
 * Privileged Reviewer / Admin ONLY:
 *   GET  /api/product-safety/review-queue       inspect moderation queue
 *   POST /api/product-safety/review-queue/:id/decide  approve | needs_correction | rejected | retired
 *   GET  /api/product-safety/audit              inspect hash-chained audit log
 */

import { createHash } from 'node:crypto';
import { createRateLimiter, clientKey } from '../abuseGuard.js';
import { bearerToken } from '../firebaseToken.js';
import { resolveRole } from '../../../src/services/roleService.js';
import {
  CONSUMER_COMPLAINT_CHANNELS,
  DEFAULT_REFERENCE_DATE,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  computeRecordFingerprint,
  computeStableId,
  createChronologyEntry,
  createSourceGovernanceEngine,
  evaluateProductSafetyEvidenceReadiness,
  getAuthoritySourcedSafeHandling,
  hasForbiddenProductSafetyPII,
  matchOfficialRecallNotices,
  projectPublicIncidents,
  projectPublicSources,
  routeProductSafetyChannel,
  validateProductSafetyIntake,
} from '../../../src/services/productSafetyService.js';
import {
  getProductionProductSafetyStore,
  isDeployedEnv,
} from '../productSafetyStore.js';
import { minimizeForExternal } from '../../../src/utils/dataMinimization.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

export const SERVICE_NAME = 'product-safety';
const MAX_BODY_CHARS = 28000;
const ID_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,80}$/;
const DEV_ACTOR_SALT = 'product-safety-dev-salt-not-for-production';
const MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);
const RAW_DATA_URL_RE = /^data:[a-z0-9/+.-]+;base64,/i;

const defaultReadLimiter = createRateLimiter({ limit: 120, windowMs: 60 * 1000 });
const defaultPublicWriteLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });
const defaultActorWriteLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 1000 });

export function resolveProductSafetyRole(publicMetadata) {
  const customRole =
    typeof publicMetadata?.productSafetyRole === 'string'
      ? publicMetadata.productSafetyRole.trim().toLowerCase()
      : '';
  if (MODERATION_ROLES.has(customRole)) return customRole;
  return resolveRole(publicMetadata) === 'admin' ? 'admin' : 'citizen';
}

export function resolveActorSalt(env = process.env || {}) {
  const salt = env.PRODUCT_SAFETY_ACTOR_SALT;
  if (typeof salt === 'string' && salt.length >= 16) return salt;
  return isDeployedEnv(env) ? null : DEV_ACTOR_SALT;
}

export function pseudonymousActorRef(actorId, salt) {
  return `psft-${createHash('sha256').update(`${salt}|${String(actorId)}`).digest('hex').slice(0, 24)}`;
}

export async function defaultVerifyProductSafetyActor(req) {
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
      role: resolveProductSafetyRole(user?.publicMetadata),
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
  if (rawParts[0] === 'api' && rawParts[1] === SERVICE_NAME) return rawParts.slice(2);
  if (rawParts[0] === SERVICE_NAME) return rawParts.slice(1);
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

export function createProductSafetyHandler({
  verifyActor = defaultVerifyProductSafetyActor,
  getStore = () => getProductionProductSafetyStore(),
  readLimiter = defaultReadLimiter,
  publicWriteLimiter = defaultPublicWriteLimiter,
  actorWriteLimiter = defaultActorWriteLimiter,
  actorSalt,
  env = process.env,
  now = () => new Date().toISOString(),
} = {}) {
  return async function productSafetyHandler(req, res) {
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
      if (hasForbiddenProductSafetyPII(body)) {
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
          'Raw file bytes and base64 attachments cannot be uploaded; store sanitized attachment metadata only.'
        );
      }
    }

    if (!store) return fail(503, 'storage_unavailable', 'Storage is not available. Nothing was saved.');

    const path = rest.join('/');
    const query = req.query || {};
    const asOfDate = DEFAULT_REFERENCE_DATE;

    // ---- Public Endpoints ----
    if (method === 'GET' && path === 'sources') {
      const [storedSources, storedRecalls, storedIncidents] = await Promise.all([
        store.listSources(),
        store.listRecalls(),
        store.listIncidents(),
      ]);
      return res.status(200).json({
        ok: true,
        sources: projectPublicSources(storedSources, asOfDate),
        officialRecallNotices: storedRecalls,
        consumerComplaintChannels: CONSUMER_COMPLAINT_CHANNELS,
        userIncidentObservations: projectPublicIncidents(storedIncidents),
      });
    }

    if (method === 'POST' && path === 'route') {
      const [storedSources, storedRecalls] = await Promise.all([
        store.listSources(),
        store.listRecalls(),
      ]);
      const intakeCheck = validateProductSafetyIntake(body.intake || body);
      if (!intakeCheck.valid) {
        return fail(400, 'validation_error', intakeCheck.errors[0], { details: intakeCheck.errors });
      }
      const intake = intakeCheck.sanitizedIntake;
      const routing = routeProductSafetyChannel(intake);
      const safeHandling = getAuthoritySourcedSafeHandling({
        productCategory: intake.productCategory,
        issueType: intake.issueType,
        sources: storedSources,
        referenceDate: asOfDate,
      });
      const recallMatches = matchOfficialRecallNotices({
        productCategory: intake.productCategory,
        productBrand: intake.productBrand,
        modelNumber: intake.modelNumber,
        batchCode: intake.batchCode,
        recalls: storedRecalls,
      });
      const readiness = evaluateProductSafetyEvidenceReadiness(intake, []);

      return res.status(200).json({
        ok: true,
        routing,
        safeHandling,
        officialRecallMatches: recallMatches,
        readiness,
      });
    }

    if (method === 'POST' && path === 'incidents') {
      if (body.explicitUserConfirmed !== true) {
        return fail(400, 'explicit_confirmation_required', 'Explicit user confirmation is required before submitting an observation.');
      }
      const pubRate = publicWriteLimiter.take(`pubinc:${ip}`);
      if (!pubRate.allowed) {
        res.setHeader('Retry-After', String(pubRate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many incident observations from this address. Please wait.');
      }
      const [storedSources, storedIncidents, storedSubmissions, storedAudit] = await Promise.all([
        store.listSources(),
        store.listIncidents(),
        store.listSubmissions(),
        store.listAudit(500),
      ]);
      const engine = createSourceGovernanceEngine({
        initialSources: storedSources,
        initialIncidents: storedIncidents,
        initialSubmissions: storedSubmissions,
        initialAudit: storedAudit,
      });
      const result = engine.submitUserIncidentReport(body, { timestamp: now() });
      if (!result.ok) {
        return fail(result.status, result.status === 409 ? 'duplicate_submission' : 'validation_error', result.error);
      }
      await store.putIncident(result.incident);
      return res.status(201).json({
        ok: true,
        incident: projectPublicIncidents([result.incident])[0],
      });
    }

    if (method === 'POST' && path === 'submissions') {
      if (body.explicitUserConfirmed !== true) {
        return fail(400, 'explicit_confirmation_required', 'Explicit user confirmation is required before submitting a source flag.');
      }
      const pubRate = publicWriteLimiter.take(`pubsub:${ip}`);
      if (!pubRate.allowed) {
        res.setHeader('Retry-After', String(pubRate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many source flags from this address. Please wait.');
      }
      const [storedSources, storedIncidents, storedSubmissions, storedAudit] = await Promise.all([
        store.listSources(),
        store.listIncidents(),
        store.listSubmissions(),
        store.listAudit(500),
      ]);
      const engine = createSourceGovernanceEngine({
        initialSources: storedSources,
        initialIncidents: storedIncidents,
        initialSubmissions: storedSubmissions,
        initialAudit: storedAudit,
      });
      const result = engine.submitSourceFlag(body, { timestamp: now() });
      if (!result.ok) {
        return fail(result.status, result.status === 409 ? 'duplicate_submission' : 'validation_error', result.error);
      }
      await store.putSubmission(result.submission);
      return res.status(201).json({ ok: true, submission: result.submission });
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
        return fail(429, 'rate_limited', 'Too many write requests for this account. Please wait.');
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
      const intakeCheck = validateProductSafetyIntake(body.intake || {});
      if (!intakeCheck.valid) {
        return fail(400, 'validation_error', intakeCheck.errors[0], { details: intakeCheck.errors });
      }

      const rawChronology = Array.isArray(body.chronology) ? body.chronology : [];
      const chronology = [];
      for (const [idx, item] of rawChronology.slice(0, 50).entries()) {
        const resChr = createChronologyEntry(item, `${actor.ref}-${idx}`);
        if (!resChr.ok) return fail(400, 'validation_error', resChr.error);
        chronology.push(resChr.entry);
      }

      const attachmentSummaries = Array.isArray(body.attachmentSummaries)
        ? body.attachmentSummaries.slice(0, 10).map((a) => ({
            id: sanitizePlainText(String(a.id || ''), { max: 64 }),
            displayName: sanitizePlainText(String(a.displayName || 'file'), { max: 100 }),
            mime: sanitizePlainText(String(a.mime || 'application/octet-stream'), { max: 64 }),
            finalBytes: Number(a.finalBytes || 0),
            sha256: sanitizePlainText(String(a.sha256 || ''), { max: 128 }),
          }))
        : [];

      const notesSummary = minimizeForExternal(
        sanitizePlainText(String(body.notesSummary || ''), { max: 4000 })
      );

      const fingerprint = computeRecordFingerprint([
        actor.ref,
        JSON.stringify(intakeCheck.sanitizedIntake),
        JSON.stringify(chronology),
        JSON.stringify(attachmentSummaries.map((a) => a.sha256)),
        notesSummary,
      ]);

      const existing = await store.listDraftsByActor(actor.ref);
      const duplicate = existing.find((d) => d.fingerprint === fingerprint);
      if (duplicate) {
        return res.status(200).json({ ok: true, duplicate: true, draft: duplicate });
      }

      const draftId =
        typeof body.id === 'string' && ID_SEGMENT.test(body.id)
          ? body.id
          : computeStableId('draft', `${actor.ref}|${fingerprint}`);

      if (typeof body.id === 'string') {
        const existingById = await store.getDraft(body.id);
        if (existingById && existingById.actorRef !== actor.ref) {
          return fail(403, 'forbidden', 'You do not have permission to overwrite another account’s draft.');
        }
      }

      const draft = {
        id: draftId,
        schemaVersion: SCHEMA_VERSION,
        actorRef: actor.ref,
        intake: intakeCheck.sanitizedIntake,
        chronology,
        attachmentSummaries,
        notesSummary,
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
      const [storedSources, storedIncidents, storedSubmissions, storedAudit] = await Promise.all([
        store.listSources(),
        store.listIncidents(),
        store.listSubmissions(),
        store.listAudit(500),
      ]);
      const engine = createSourceGovernanceEngine({
        initialSources: storedSources,
        initialIncidents: storedIncidents,
        initialSubmissions: storedSubmissions,
        initialAudit: storedAudit,
      });
      const targetKind = body.targetKind || 'submission';
      const result = engine.appealDecision(actor, {
        targetKind,
        targetId: body.targetId,
        rationale: body.rationale,
        timestamp: now(),
      });
      if (!result.ok) {
        return fail(result.status, 'validation_error', result.error);
      }
      if (targetKind === 'incident') await store.putIncident(result.item);
      else await store.putSubmission(result.item);
      if (result.auditEntry) await store.appendAudit(result.auditEntry);
      return res.status(200).json({ ok: true, item: result.item, auditEntry: result.auditEntry });
    }

    // ---- Privileged Reviewer / Admin Routes ----
    if (!MODERATION_ROLES.has(actor.role)) {
      return fail(403, 'forbidden', 'Reviewer or administrator role is required.');
    }

    const [storedSources, storedIncidents, storedSubmissions, storedAudit] = await Promise.all([
      store.listSources(),
      store.listIncidents(),
      store.listSubmissions(),
      store.listAudit(500),
    ]);
    const engine = createSourceGovernanceEngine({
      initialSources: storedSources,
      initialIncidents: storedIncidents,
      initialSubmissions: storedSubmissions,
      initialAudit: storedAudit,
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
      const targetKind = body.targetKind || 'source';
      const result = engine.moderateItem(actor, {
        targetKind,
        targetId: rest[1],
        decision: body.decision,
        reason: body.reason,
        timestamp: now(),
      });
      if (!result.ok) {
        return fail(result.status, result.code === 'CONFLICT_OR_INCOMPLETE' ? 'conflict_or_incomplete' : 'validation_error', result.error);
      }
      if (targetKind === 'source') await store.putSource(result.item);
      else if (targetKind === 'incident') await store.putIncident(result.item);
      else await store.putSubmission(result.item);
      if (result.auditEntry) await store.appendAudit(result.auditEntry);
      return res.status(200).json({ ok: true, item: result.item, auditEntry: result.auditEntry });
    }

    return fail(404, 'not_found', 'Endpoint not found.');
  };
}

export default createProductSafetyHandler();
