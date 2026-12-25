/* global process */
/**
 * api/_lib/handlers/irrigation-canal.js
 *
 * Backend API for Irrigation Canal Rotation Schedule and Tail-End Water Access Grievance Planner (#4343).
 *
 * Public (no sign-in required; rate-limited; PII & raw bytes rejected):
 *   GET  /api/irrigation-canal              health, storage status & schema versions
 *   GET  /api/irrigation-canal/sources      projected public sources & public canal records
 *   POST /api/irrigation-canal/evaluate     stateless grievance readiness & filtered search
 *   POST /api/irrigation-canal/records      submit public canal record/notice (queued awaiting_verification)
 *   POST /api/irrigation-canal/submissions  submit source stale/conflict flag (queued awaiting_verification)
 *
 * Authenticated Citizen / Reviewer (strictly isolated by pseudonymous actorRef):
 *   GET    /api/irrigation-canal/drafts     list only caller's private grievance drafts
 *   GET    /api/irrigation-canal/drafts/:id read caller's own draft (403 for other accounts)
 *   POST   /api/irrigation-canal/drafts     save caller's private draft (metadata only, duplicate & PII protected)
 *   DELETE /api/irrigation-canal/drafts/:id delete caller's own draft (403 for other accounts)
 *   POST   /api/irrigation-canal/appeals    appeal a rejected or needs_correction item
 *
 * Privileged Reviewer / Admin ONLY (server-verified from Clerk publicMetadata):
 *   GET  /api/irrigation-canal/review-queue             inspect sources, records & submissions
 *   POST /api/irrigation-canal/review-queue/:id/decide  approve | needs_correction | rejected | retired
 *   GET  /api/irrigation-canal/audit                    inspect hash-chained PII-scrubbed audit log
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
  createCanalGovernanceEngine,
  evaluateWaterAccessGrievance,
  hasForbiddenCanalPII,
  projectPublicScheduleRecords,
  projectPublicSources,
  searchAndFilterCanalWorkspace,
  validateWaterAccessIntake,
} from '../../../src/services/irrigationCanalService.js';
import {
  getProductionIrrigationCanalStore,
  isDeployedEnv,
} from '../irrigationCanalStore.js';
import { minimizeForExternal } from '../../../src/utils/dataMinimization.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

export const SERVICE_NAME = 'irrigation-canal';
const MAX_BODY_CHARS = 28000;
const ID_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,80}$/;
const DEV_ACTOR_SALT = 'irrigation-canal-dev-salt-not-for-production';
const MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);
const RAW_DATA_URL_RE = /^data:[a-z0-9/+.-]+;base64,/i;

const defaultReadLimiter = createRateLimiter({ limit: 120, windowMs: 60 * 1000 });
const defaultPublicWriteLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });
const defaultActorWriteLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 1000 });

export function resolveIrrigationCanalRole(publicMetadata) {
  const customRole =
    typeof publicMetadata?.irrigationCanalRole === 'string'
      ? publicMetadata.irrigationCanalRole.trim().toLowerCase()
      : '';
  if (MODERATION_ROLES.has(customRole)) return customRole;
  return resolveRole(publicMetadata) === 'admin' ? 'admin' : 'citizen';
}

export function resolveActorSalt(env = process.env || {}) {
  const salt = env.IRRIGATION_CANAL_ACTOR_SALT;
  if (typeof salt === 'string' && salt.length >= 16) return salt;
  return isDeployedEnv(env) ? null : DEV_ACTOR_SALT;
}

export function pseudonymousActorRef(actorId, salt) {
  return `canl-${createHash('sha256').update(`${salt}|${String(actorId)}`).digest('hex').slice(0, 24)}`;
}

export async function defaultVerifyIrrigationActor(req) {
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
      role: resolveIrrigationCanalRole(user?.publicMetadata),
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

export function createIrrigationCanalHandler({
  verifyActor = defaultVerifyIrrigationActor,
  getStore = () => getProductionIrrigationCanalStore(),
  readLimiter = defaultReadLimiter,
  publicWriteLimiter = defaultPublicWriteLimiter,
  actorWriteLimiter = defaultActorWriteLimiter,
  actorSalt,
  env = process.env,
  now = () => new Date().toISOString(),
} = {}) {
  return async function irrigationCanalHandler(req, res) {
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
      if (hasForbiddenCanalPII(body)) {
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

    // ---- Public Endpoints (registration-free; zero PII accepted or returned) ----
    if (method === 'GET' && path === 'sources') {
      const [storedSources, storedRecords] = await Promise.all([
        store.listSources(),
        store.listRecords(),
      ]);
      return res.status(200).json({
        ok: true,
        sources: projectPublicSources(storedSources, asOfDate),
        records: projectPublicScheduleRecords(storedRecords, asOfDate),
      });
    }

    if (method === 'POST' && path === 'evaluate') {
      const [storedSources, storedRecords] = await Promise.all([
        store.listSources(),
        store.listRecords(),
      ]);
      const intakeCheck = validateWaterAccessIntake(body.intake || {}, asOfDate);
      if (!intakeCheck.ok) {
        return fail(400, 'validation_error', intakeCheck.errors[0], { details: intakeCheck.errors });
      }
      const preparation = evaluateWaterAccessGrievance(
        intakeCheck.normalized,
        storedSources,
        asOfDate
      );
      const workspace = searchAndFilterCanalWorkspace(body.filters || {}, {
        records: storedRecords,
        sources: storedSources,
        asOfDate,
      });

      return res.status(200).json({
        ok: true,
        preparation,
        workspace,
      });
    }

    if (method === 'POST' && path === 'records') {
      const pubRate = publicWriteLimiter.take(`pubrec:${ip}`);
      if (!pubRate.allowed) {
        res.setHeader('Retry-After', String(pubRate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many public record submissions from this address. Please wait.');
      }
      const [storedSources, storedRecords, storedSubmissions, storedAudit] = await Promise.all([
        store.listSources(),
        store.listRecords(),
        store.listSubmissions(),
        store.listAudit(500),
      ]);
      const engine = createCanalGovernanceEngine({
        initialSources: storedSources,
        initialRecords: storedRecords,
        initialSubmissions: storedSubmissions,
        initialAuditLog: storedAudit,
        now,
      });
      try {
        const result = engine.submitPublicScheduleRecord(body, { id: `anon:${ip}`, role: 'citizen' }, asOfDate);
        await store.putRecord(result.record);
        await store.appendAudit(result.auditEntry);
        return res.status(201).json({
          ok: true,
          record: projectPublicScheduleRecords([result.record], asOfDate)[0],
          auditEntryId: result.auditEntry.id,
        });
      } catch (err) {
        if (err.code === 'DUPLICATE_SUBMISSION') return fail(409, 'duplicate_submission', err.message);
        if (err.code === 'PII_REJECTED') return fail(400, 'personal_data_rejected', err.message);
        if (err.code === 'VALIDATION_ERROR') return fail(400, 'validation_error', err.message, { details: err.details });
        return fail(500, 'internal_error', 'Unable to ingest canal record.');
      }
    }

    if (method === 'POST' && path === 'submissions') {
      const pubRate = publicWriteLimiter.take(`pubsub:${ip}`);
      if (!pubRate.allowed) {
        res.setHeader('Retry-After', String(pubRate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many submissions from this address. Please wait before retrying.');
      }
      const [storedSources, storedRecords, storedSubmissions, storedAudit] = await Promise.all([
        store.listSources(),
        store.listRecords(),
        store.listSubmissions(),
        store.listAudit(500),
      ]);
      const engine = createCanalGovernanceEngine({
        initialSources: storedSources,
        initialRecords: storedRecords,
        initialSubmissions: storedSubmissions,
        initialAuditLog: storedAudit,
        now,
      });
      try {
        const result = engine.submitFlagOrCorrection(body, { id: `anon:${ip}`, role: 'citizen' });
        await store.putSubmission(result.submission);
        await store.appendAudit(result.auditEntry);
        return res.status(201).json({
          ok: true,
          submission: {
            id: result.submission.id,
            sourceId: result.submission.sourceId,
            submissionType: result.submission.submissionType,
            jurisdiction: result.submission.jurisdiction,
            bindingNature: result.submission.bindingNature,
            reviewStatus: result.submission.reviewStatus,
            createdAt: result.submission.createdAt,
          },
          auditEntryId: result.auditEntry.id,
        });
      } catch (err) {
        if (err.code === 'DUPLICATE_SUBMISSION') return fail(409, 'duplicate_submission', err.message);
        if (err.code === 'PII_REJECTED') return fail(400, 'personal_data_rejected', err.message);
        if (err.code === 'INVALID_URL' || err.code === 'VALIDATION_ERROR') return fail(400, 'validation_error', err.message);
        return fail(500, 'internal_error', 'Unable to process submission.');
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
      const intakeCheck = validateWaterAccessIntake(body.intake || {}, asOfDate);
      if (!intakeCheck.ok) {
        return fail(400, 'validation_error', intakeCheck.errors[0], { details: intakeCheck.errors });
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

      const attachmentSummaries = Array.isArray(body.attachmentSummaries)
        ? body.attachmentSummaries.slice(0, 10).map((a) => ({
            id: sanitizePlainText(String(a.id || ''), { max: 64 }),
            displayName: sanitizePlainText(String(a.displayName || 'file'), { max: 100 }),
            mime: sanitizePlainText(String(a.mime || 'application/octet-stream'), { max: 64 }),
            finalBytes: Number(a.finalBytes || 0),
            sha256: sanitizePlainText(String(a.sha256 || ''), { max: 128 }),
          }))
        : [];

      const summaryDraft = minimizeForExternal(
        sanitizePlainText(String(body.summaryDraft || ''), { max: 8000 })
      );

      const fingerprint = computeRecordFingerprint([
        actor.ref,
        JSON.stringify(intakeCheck.normalized),
        JSON.stringify(checkedItemIds),
        JSON.stringify(attachmentSummaries.map((a) => a.sha256)),
        summaryDraft,
      ]);

      const existing = await store.listDraftsByActor(actor.ref);
      const duplicate = existing.find((d) => d.fingerprint === fingerprint);
      if (duplicate) {
        return res.status(200).json({ ok: true, duplicate: true, draft: duplicate });
      }

      const draftId =
        typeof body.id === 'string' && ID_SEGMENT.test(body.id)
          ? body.id
          : computeStableId('draft', [actor.ref, fingerprint]);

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
        intake: intakeCheck.normalized,
        checkedItemIds,
        attachmentSummaries,
        summaryDraft,
        reviewedByUser: Boolean(body.reviewedByUser),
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
      const [storedSources, storedRecords, storedSubmissions, storedAudit] = await Promise.all([
        store.listSources(),
        store.listRecords(),
        store.listSubmissions(),
        store.listAudit(500),
      ]);
      const engine = createCanalGovernanceEngine({
        initialSources: storedSources,
        initialRecords: storedRecords,
        initialSubmissions: storedSubmissions,
        initialAuditLog: storedAudit,
        now,
      });
      try {
        const targetKind = body.targetKind || 'submission';
        const result = engine.appealModeration(actor, {
          targetKind,
          targetId: body.targetId,
          reason: body.reason,
        });
        if (targetKind === 'submission') {
          await store.putSubmission(result.item);
        } else if (targetKind === 'record') {
          await store.putRecord(result.item);
        } else {
          await store.putSource(result.item);
        }
        await store.appendAudit(result.auditEntry);
        return res.status(200).json({ ok: true, item: result.item, auditEntry: result.auditEntry });
      } catch (err) {
        if (err.code === 'NOT_FOUND') return fail(404, 'not_found', err.message);
        if (['REASON_REQUIRED', 'INVALID_STATE_TRANSITION', 'PII_REJECTED'].includes(err.code)) {
          return fail(400, 'validation_error', err.message);
        }
        return fail(500, 'internal_error', 'Unable to process appeal.');
      }
    }

    // ---- Privileged Reviewer / Admin Routes ----
    if (!MODERATION_ROLES.has(actor.role)) {
      return fail(403, 'forbidden', 'Reviewer or administrator role is required.');
    }

    const [storedSources, storedRecords, storedSubmissions, storedAudit] = await Promise.all([
      store.listSources(),
      store.listRecords(),
      store.listSubmissions(),
      store.listAudit(500),
    ]);
    const engine = createCanalGovernanceEngine({
      initialSources: storedSources,
      initialRecords: storedRecords,
      initialSubmissions: storedSubmissions,
      initialAuditLog: storedAudit,
      now,
    });

    if (method === 'GET' && path === 'review-queue') {
      return res.status(200).json({ ok: true, ...engine.listQueue(actor) });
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
        const targetKind = body.targetKind || 'source';
        const result = engine.moderateItem(actor, {
          targetKind,
          targetId: rest[1],
          decision: body.decision,
          reason: body.reason,
          correctedFields: body.correctedFields || {},
        });
        if (targetKind === 'submission') {
          await store.putSubmission(result.item);
        } else if (targetKind === 'record') {
          await store.putRecord(result.item);
        } else {
          await store.putSource(result.item);
        }
        await store.appendAudit(result.auditEntry);
        return res.status(200).json({ ok: true, item: result.item, auditEntry: result.auditEntry });
      } catch (err) {
        if (err.code === 'NOT_FOUND') return fail(404, 'not_found', err.message);
        if (err.code === 'FORBIDDEN') return fail(403, 'forbidden', err.message);
        if (err.code === 'CONFLICT_UNRESOLVED' || err.code === 'INCOMPLETE_SOURCE') {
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

export default createIrrigationCanalHandler();
