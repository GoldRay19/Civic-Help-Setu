/* global process */
/**
 * api/_lib/handlers/cemetery-navigator.js
 *
 * Backend API for Public Cemetery Land Record, Plot Allocation and
 * Maintenance Grievance Evidence Navigator (#4901).
 *
 * Public (no sign-in required; rate-limited; deceased/family PII, uploads & title claims rejected):
 *   GET  /api/cemetery-navigator              health, storage status & schema versions
 *   GET  /api/cemetery-navigator/sources      projected public authorities, sources & rules
 *   POST /api/cemetery-navigator/evaluate     stateless authority identification, track prep & rule filter
 *   POST /api/cemetery-navigator/records      propose local cemetery rule (queued awaiting_verification)
 *   POST /api/cemetery-navigator/submissions  submit stale/conflict flag (queued awaiting_verification)
 *
 * Authenticated Citizen / Reviewer (strictly isolated by pseudonymous actorRef):
 *   GET    /api/cemetery-navigator/drafts     list caller's private checklist/milestone drafts
 *   GET    /api/cemetery-navigator/drafts/:id read caller's own draft (403 for other accounts)
 *   POST   /api/cemetery-navigator/drafts     save caller's private draft (PII & upload free)
 *   DELETE /api/cemetery-navigator/drafts/:id delete caller's own draft (403 for other accounts)
 *
 * Privileged Reviewer / Admin ONLY (server-verified from Clerk publicMetadata):
 *   GET  /api/cemetery-navigator/review-queue             inspect sources, rules & submissions
 *   POST /api/cemetery-navigator/review-queue/:id/decide  approve | needs_correction | rejected | retired
 *   GET  /api/cemetery-navigator/audit                    inspect hash-chained PII-scrubbed audit log
 */

import { createHash } from 'node:crypto';
import { createRateLimiter, clientKey } from '../abuseGuard.js';
import { bearerToken } from '../firebaseToken.js';
import { resolveRole } from '../../../src/services/roleService.js';
import {
  CEMETERY_LOCAL_BODIES,
  DEFAULT_REFERENCE_DATE,
  NON_OWNERSHIP_DISCLAIMER,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  computeRecordFingerprint,
  computeStableId,
  createCemeteryGovernanceEngine,
  evaluateCemeteryEvidencePrep,
  hasForbiddenCemeteryPII,
  hasForbiddenTitleClaimFields,
  migrateCemeteryNavigatorState,
  projectPublicRules,
  projectPublicSources,
  searchAndFilterCemeteryNavigator,
} from '../../../src/services/cemeteryNavigatorService.js';
import {
  getProductionCemeteryNavigatorStore,
  isDeployedEnv,
} from '../cemeteryNavigatorStore.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

export const SERVICE_NAME = 'cemetery-navigator';
const MAX_BODY_CHARS = 28000;
const ID_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,80}$/;
const DEV_ACTOR_SALT = 'cemetery-navigator-dev-salt-not-for-production';
const MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);
const RAW_DATA_URL_RE = /^data:[a-z0-9/+.-]+;base64,/i;

const defaultReadLimiter = createRateLimiter({ limit: 120, windowMs: 60 * 1000 });
const defaultPublicWriteLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });
const defaultActorWriteLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 1000 });

export function resolveCemeteryNavigatorRole(publicMetadata) {
  const customRole =
    typeof publicMetadata?.cemeteryNavigatorRole === 'string'
      ? publicMetadata.cemeteryNavigatorRole.trim().toLowerCase()
      : '';
  if (MODERATION_ROLES.has(customRole)) return customRole;
  return resolveRole(publicMetadata) === 'admin' ? 'admin' : 'citizen';
}

export function resolveActorSalt(env = process.env || {}) {
  const salt = env.CEMETERY_NAVIGATOR_ACTOR_SALT;
  if (typeof salt === 'string' && salt.length >= 16) return salt;
  return isDeployedEnv(env) ? null : DEV_ACTOR_SALT;
}

export function pseudonymousActorRef(actorId, salt) {
  return `cem-${createHash('sha256').update(`${salt}|${String(actorId)}`).digest('hex').slice(0, 24)}`;
}

export async function defaultVerifyCemeteryActor(req) {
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
      role: resolveCemeteryNavigatorRole(user?.publicMetadata),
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

function containsUploadPayload(payload) {
  if (payload === null || payload === undefined) return false;
  if (typeof payload === 'string') return RAW_DATA_URL_RE.test(payload.trim());
  if (Array.isArray(payload)) return payload.some((item) => containsUploadPayload(item));
  if (typeof payload === 'object') {
    return Object.entries(payload).some(([k, v]) => {
      if ((k === 'bytes' || k === 'fileUpload') && v !== null && v !== undefined) return true;
      return containsUploadPayload(v);
    });
  }
  return false;
}

export function createCemeteryNavigatorHandler({
  verifyActor = defaultVerifyCemeteryActor,
  getStore = () => getProductionCemeteryNavigatorStore(),
  readLimiter = defaultReadLimiter,
  publicWriteLimiter = defaultPublicWriteLimiter,
  actorWriteLimiter = defaultActorWriteLimiter,
  actorSalt,
  env = process.env,
  now = () => new Date().toISOString(),
} = {}) {
  return async function cemeteryNavigatorHandler(req, res) {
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
        claimsOwnership: false,
        validatesPlotTitle: false,
        requiresFileUploads: false,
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

      if (hasForbiddenTitleClaimFields(body)) {
        return fail(
          400,
          'title_claim_rejected',
          'This service does not claim land ownership or validate plot title.'
        );
      }
      if (hasForbiddenCemeteryPII(body)) {
        return fail(
          400,
          'personal_data_rejected',
          'Family, deceased-person, and personal identifiers (names, cause of death, Aadhaar, PAN, phone, email, GPS) are not accepted.'
        );
      }
      if (containsUploadPayload(body)) {
        return fail(
          400,
          'uploads_not_required',
          'File uploads and binary attachments are not required or accepted; use non-PII reference metadata only.'
        );
      }
    }

    if (!store) return fail(503, 'storage_unavailable', 'Storage is not available. Nothing was saved.');

    const path = rest.join('/');
    const query = req.query || {};
    const referenceDate = DEFAULT_REFERENCE_DATE;

    // ---- Public Endpoints (registration-free; zero family/deceased PII accepted or exposed) ----
    if (method === 'GET' && path === 'sources') {
      const [storedSources, storedRules] = await Promise.all([
        store.listSources(),
        store.listRules(),
      ]);
      return res.status(200).json({
        ok: true,
        claimsOwnership: false,
        validatesPlotTitle: false,
        disclaimer: NON_OWNERSHIP_DISCLAIMER,
        authorities: CEMETERY_LOCAL_BODIES,
        sources: projectPublicSources(storedSources),
        rules: projectPublicRules(storedRules),
      });
    }

    if (method === 'POST' && path === 'evaluate') {
      const [storedSources, storedRules] = await Promise.all([
        store.listSources(),
        store.listRules(),
      ]);
      const evaluation = evaluateCemeteryEvidencePrep(body.intake || body, {
        authorities: CEMETERY_LOCAL_BODIES,
        sources: storedSources,
        referenceDate,
      });
      const catalog = searchAndFilterCemeteryNavigator({
        rules: storedRules,
        sources: storedSources,
        filters: body.filters || {},
        referenceDate,
      });
      return res.status(200).json({
        ok: true,
        evaluation,
        catalog,
      });
    }

    if (method === 'POST' && path === 'records') {
      const pubRate = publicWriteLimiter.take(`pubrec:${ip}`);
      if (!pubRate.allowed) {
        res.setHeader('Retry-After', String(pubRate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many public rule submissions from this address. Please wait.');
      }
      const [storedSources, storedRules, storedSubmissions, storedAudit] = await Promise.all([
        store.listSources(),
        store.listRules(),
        store.listSubmissions(),
        store.listAudit(500),
      ]);
      const engine = createCemeteryGovernanceEngine({
        initialSources: storedSources,
        initialRules: storedRules,
        initialSubmissions: storedSubmissions,
        initialAudit: storedAudit,
      });
      const result = engine.submitPublicRuleProposal(body, { now: now() });
      if (!result.ok) {
        return fail(result.status, result.code, result.error);
      }
      await store.putRule(result.record);
      return res.status(201).json({
        ok: true,
        record: projectPublicRules([result.record])[0],
      });
    }

    if (method === 'POST' && path === 'submissions') {
      const pubRate = publicWriteLimiter.take(`pubsub:${ip}`);
      if (!pubRate.allowed) {
        res.setHeader('Retry-After', String(pubRate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many source flag submissions from this address. Please wait.');
      }
      const [storedSources, storedRules, storedSubmissions, storedAudit] = await Promise.all([
        store.listSources(),
        store.listRules(),
        store.listSubmissions(),
        store.listAudit(500),
      ]);
      const engine = createCemeteryGovernanceEngine({
        initialSources: storedSources,
        initialRules: storedRules,
        initialSubmissions: storedSubmissions,
        initialAudit: storedAudit,
      });
      const result = engine.submitSourceFlag(body, { now: now() });
      if (!result.ok) {
        return fail(result.status, result.code, result.error);
      }
      await store.putSubmission(result.submission);
      return res.status(201).json({
        ok: true,
        submission: result.submission,
      });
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
        return fail(403, 'forbidden', 'You do not have permission to read another account’s draft.');
      }
      return res.status(200).json({ ok: true, draft: existing });
    }

    if (method === 'POST' && path === 'drafts') {
      const migrated = migrateCemeteryNavigatorState({
        ...(body.draft || body),
        actorId: actor.ref,
        consentGranted: true,
        updatedAt: now(),
      });
      const fingerprint = computeRecordFingerprint({
        jurisdiction: migrated.jurisdiction,
        district: migrated.settlementArea,
        cemeteryKind: migrated.cemeteryKind,
        trackId: migrated.trackId,
        title: `${migrated.cemeteryZoneLabel}|${JSON.stringify(migrated.checklistStates)}|${JSON.stringify(migrated.handoffMilestones)}`,
        sourceUrl: actor.ref,
      });

      const existing = await store.listDraftsByActor(actor.ref);
      const duplicate = existing.find((d) => d.fingerprint === fingerprint);
      if (duplicate) {
        return res.status(200).json({ ok: true, duplicate: true, draft: duplicate });
      }

      const draftId =
        typeof body.id === 'string' && ID_SEGMENT.test(body.id)
          ? body.id
          : computeStableId('cemdraft', [actor.ref, fingerprint]);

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
        state: migrated,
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

    // ---- Privileged Reviewer / Admin Routes ----
    if (!MODERATION_ROLES.has(actor.role)) {
      return fail(403, 'forbidden', 'Reviewer or administrator role is required.');
    }

    const [storedSources, storedRules, storedSubmissions, storedAudit] = await Promise.all([
      store.listSources(),
      store.listRules(),
      store.listSubmissions(),
      store.listAudit(500),
    ]);
    const engine = createCemeteryGovernanceEngine({
      initialSources: storedSources,
      initialRules: storedRules,
      initialSubmissions: storedSubmissions,
      initialAudit: storedAudit,
    });

    if (method === 'GET' && path === 'review-queue') {
      return res.status(200).json({
        ok: true,
        sources: engine.listSources(),
        rules: engine.listRules(),
        submissions: engine.listSubmissions(),
      });
    }

    if (method === 'GET' && path === 'audit') {
      const limit = Number.parseInt(query.limit || '100', 10);
      const resAudit = engine.getAuditLog(actor);
      if (!resAudit.ok) return fail(resAudit.status, resAudit.code, resAudit.error);
      return res.status(200).json({
        ok: true,
        audit: resAudit.entries.slice(-Math.max(1, Math.min(500, Number.isFinite(limit) ? limit : 100))),
      });
    }

    if (method === 'POST' && rest[0] === 'review-queue' && rest.length === 3 && rest[2] === 'decide') {
      const targetKind = sanitizePlainText(body.targetKind || 'source', { max: 20, multiline: false });
      const result = engine.moderateItem(actor, {
        targetKind,
        targetId: rest[1],
        decision: body.decision,
        reason: body.reason,
        at: now(),
      });
      if (!result.ok) {
        return fail(result.status, result.code, result.error);
      }
      if (targetKind === 'rule') await store.putRule(result.item);
      else if (targetKind === 'submission') await store.putSubmission(result.item);
      else await store.putSource(result.item);
      await store.appendAudit(result.auditEntry);
      return res.status(200).json({ ok: true, item: result.item, auditEntry: result.auditEntry });
    }

    return fail(404, 'not_found', 'Endpoint not found.');
  };
}

export default createCemeteryNavigatorHandler();
