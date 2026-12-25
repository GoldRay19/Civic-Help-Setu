/* global process */
/**
 * api/_lib/handlers/waterbody-safety-directory.js
 *
 * Backend API for Public Waterbody Recreation Safety Notice and Seasonal Access
 * Restriction Directory (#4903).
 *
 * Public (registration-free; rate-limited; PII, raw bytes & exact sensitive coordinates rejected):
 *   GET  /api/waterbody-safety-directory               health, storage status & schema versions
 *   GET  /api/waterbody-safety-directory/sites         multi-authority sites, activity matrices, notice histories, stale flags & non-official observations
 *   GET  /api/waterbody-safety-directory/sites/:id     single site detail with superseded history, facilities & emergency contacts
 *   POST /api/waterbody-safety-directory/notices       submit official closure/warning/reopening lead (queued awaiting_verification)
 *   POST /api/waterbody-safety-directory/observations  submit community field observation (strictly official: false, queued awaiting_verification)
 *
 * Authenticated Citizen / Reviewer (strictly isolated by pseudonymous actorRef):
 *   GET    /api/waterbody-safety-directory/drafts      list caller's saved watchlist/checklist drafts
 *   GET    /api/waterbody-safety-directory/drafts/:id  read caller's own draft (403 for other accounts)
 *   POST   /api/waterbody-safety-directory/drafts      save caller's private draft
 *   DELETE /api/waterbody-safety-directory/drafts/:id  delete caller's own draft (403 for other accounts)
 *   POST   /api/waterbody-safety-directory/appeals     appeal rejected or needs_correction item
 *
 * Privileged Reviewer / Admin ONLY (server-verified from Clerk publicMetadata):
 *   GET  /api/waterbody-safety-directory/review-queue             inspect pending notices & observations
 *   POST /api/waterbody-safety-directory/review-queue/:id/decide  approve | verified | needs_correction | rejected | retired
 *   GET  /api/waterbody-safety-directory/audit                    inspect hash-chained audit log
 */

import { createHash } from 'node:crypto';
import { createRateLimiter, clientKey } from '../abuseGuard.js';
import { bearerToken } from '../firebaseToken.js';
import { resolveRole } from '../../../src/services/roleService.js';
import {
  DEFAULT_REFERENCE_DATE,
  NON_OFFICIAL_OBSERVATION_DISCLAIMER,
  REVIEW_STATES,
  SCHEMA_VERSION,
  SENSITIVE_LOCATION_POLICY_NOTE,
  SOURCE_SCHEMA_VERSION,
  computeRecordFingerprint,
  computeStableId,
  createWaterbodySafetyGovernanceEngine,
  detectSensitiveLocationExposure,
  hasForbiddenWaterbodyPII,
  hasRawBinaryFields,
  searchAndFilterWaterbodyDirectory,
} from '../../../src/services/waterbodySafetyService.js';
import {
  getProductionWaterbodySafetyStore,
  isDeployedEnv,
} from '../waterbodySafetyDirectoryStore.js';
import { minimizeForExternal } from '../../../src/utils/dataMinimization.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

export const SERVICE_NAME = 'waterbody-safety-directory';
const MAX_BODY_CHARS = 24000;
const ID_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,80}$/;
const DEV_ACTOR_SALT = 'waterbody-safety-dev-salt-not-for-production';
const MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);

const defaultReadLimiter = createRateLimiter({ limit: 120, windowMs: 60 * 1000 });
const defaultPublicWriteLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });
const defaultActorWriteLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 1000 });

export function resolveWaterbodySafetyRole(publicMetadata) {
  const customRole =
    typeof publicMetadata?.waterbodySafetyRole === 'string'
      ? publicMetadata.waterbodySafetyRole.trim().toLowerCase()
      : '';
  if (MODERATION_ROLES.has(customRole)) return customRole;
  return resolveRole(publicMetadata) === 'admin' ? 'admin' : 'citizen';
}

export function resolveActorSalt(env = process.env || {}) {
  const salt = env.WATERBODY_SAFETY_ACTOR_SALT;
  if (typeof salt === 'string' && salt.length >= 16) return salt;
  return isDeployedEnv(env) ? null : DEV_ACTOR_SALT;
}

export function pseudonymousActorRef(actorId, salt) {
  return `wbsd-${createHash('sha256').update(`${salt}|${String(actorId)}`).digest('hex').slice(0, 24)}`;
}

export async function defaultVerifyWaterbodyActor(req) {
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
      role: resolveWaterbodySafetyRole(user?.publicMetadata),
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

function parseQueryParams(req) {
  if (req.query && typeof req.query === 'object' && Object.keys(req.query).length > 0) {
    return req.query;
  }
  const rawUrl = String(req.url || '');
  const idx = rawUrl.indexOf('?');
  if (idx === -1) return {};
  const params = new URLSearchParams(rawUrl.slice(idx + 1));
  const out = {};
  for (const [k, v] of params.entries()) out[k] = v;
  return out;
}

export function createWaterbodySafetyHandler({
  verifyActor = defaultVerifyWaterbodyActor,
  getStore = () => getProductionWaterbodySafetyStore(),
  readLimiter = defaultReadLimiter,
  publicWriteLimiter = defaultPublicWriteLimiter,
  actorWriteLimiter = defaultActorWriteLimiter,
  actorSalt,
  env = process.env,
  now = () => new Date().toISOString(),
} = {}) {
  return async function waterbodySafetyHandler(req, res) {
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

    if (!store) {
      return fail(503, 'storage_unavailable', 'Storage backend is unavailable in this environment.');
    }

    let body = {};
    if (method === 'POST') {
      const parsed = parseBody(req.body);
      if (parsed.tooLarge) return fail(413, 'body_too_large', 'Request body is too large.');
      if (parsed.invalid) return fail(400, 'invalid_body', 'Request body must be a JSON object.');
      body = parsed.value;
      if (hasRawBinaryFields(body)) {
        return fail(400, 'raw_file_rejected', 'Raw file bytes and base64 blobs are not allowed.');
      }
      if (hasForbiddenWaterbodyPII(body)) {
        return fail(400, 'personal_data_rejected', 'Personal identifiers (Aadhaar, PAN, phone, email, tokens) are rejected.');
      }
      const locCheck = detectSensitiveLocationExposure(body);
      if (locCheck.exposed) {
        return fail(400, 'sensitive_location_rejected', 'Exact GPS coordinates or sensitive micro-location details are blocked.', {
          details: locCheck.findings,
        });
      }
    }

    const query = parseQueryParams(req);
    const refDate = sanitizePlainText(query.referenceDate || body.referenceDate || DEFAULT_REFERENCE_DATE, {
      max: 20,
      multiline: false,
    });

    // Public directory listing & activity filtering
    if (method === 'GET' && rest[0] === 'sites' && rest.length === 1) {
      const [sites, authorities, notices, observations] = await Promise.all([
        store.listSites(),
        store.listAuthorities(),
        store.listNotices(),
        store.listObservations(),
      ]);
      const verifiedNotices = notices.filter(
        (n) => !n.verificationStatus || n.verificationStatus === REVIEW_STATES.VERIFIED || n.verificationStatus === REVIEW_STATES.APPROVED
      );
      const directory = searchAndFilterWaterbodyDirectory({
        sites,
        notices: verifiedNotices,
        authorities,
        observations,
        referenceDate: refDate,
        filters: {
          query: query.q || query.query || '',
          jurisdiction: query.jurisdiction || 'All',
          authorityId: query.authorityId || 'All',
          waterbodyType: query.waterbodyType || 'All',
          activityType: query.activityType || 'All',
          accessStatus: query.accessStatus || 'All',
        },
      });
      return res.status(200).json({
        ok: true,
        policy: {
          nonOfficialObservationDisclaimer: NON_OFFICIAL_OBSERVATION_DISCLAIMER,
          sensitiveLocationPolicy: SENSITIVE_LOCATION_POLICY_NOTE,
        },
        ...directory,
      });
    }

    // Single site detail
    if (method === 'GET' && rest[0] === 'sites' && rest.length === 2) {
      const [sites, authorities, notices, observations] = await Promise.all([
        store.listSites(),
        store.listAuthorities(),
        store.listNotices(),
        store.listObservations(),
      ]);
      const verifiedNotices = notices.filter(
        (n) => !n.verificationStatus || n.verificationStatus === REVIEW_STATES.VERIFIED || n.verificationStatus === REVIEW_STATES.APPROVED
      );
      const directory = searchAndFilterWaterbodyDirectory({
        sites,
        notices: verifiedNotices,
        authorities,
        observations,
        referenceDate: refDate,
      });
      const site = directory.filteredSites.find((s) => s.id === rest[1]);
      if (!site) return fail(404, 'site_not_found', 'Waterbody site not found.');
      return res.status(200).json({
        ok: true,
        referenceDate: directory.referenceDate,
        site,
      });
    }

    // Public notice lead submission -> queued awaiting_verification
    if (method === 'POST' && rest[0] === 'notices' && rest.length === 1) {
      const rate = publicWriteLimiter.take(`pub:${ip}`);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many notice submissions. Please wait.');
      }
      const existingSite = await store.getSite(sanitizePlainText(body.waterbodyId || '', { max: 80, multiline: false }));
      if (!existingSite) {
        return fail(404, 'site_not_found', 'Referenced waterbodyId does not exist.');
      }
      const notices = await store.listNotices();
      const engine = createWaterbodySafetyGovernanceEngine({ initialNotices: notices });
      const resSubmit = engine.submitNoticeLead(body);
      if (!resSubmit.ok) {
        const statusCode = resSubmit.code === 'duplicate_submission' ? 409 : 400;
        return fail(statusCode, resSubmit.code, resSubmit.errors[0] || 'Invalid notice submission.', {
          errors: resSubmit.errors,
        });
      }
      await store.putNotice(resSubmit.notice);
      return res.status(201).json({
        ok: true,
        status: REVIEW_STATES.AWAITING_VERIFICATION,
        notice: resSubmit.notice,
      });
    }

    // Public community observation submission -> strictly non-official & queued awaiting_verification
    if (method === 'POST' && rest[0] === 'observations' && rest.length === 1) {
      const rate = publicWriteLimiter.take(`pub:${ip}`);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many observation submissions. Please wait.');
      }
      const existingSite = await store.getSite(sanitizePlainText(body.waterbodyId || '', { max: 80, multiline: false }));
      if (!existingSite) {
        return fail(404, 'site_not_found', 'Referenced waterbodyId does not exist.');
      }
      const observations = await store.listObservations();
      const engine = createWaterbodySafetyGovernanceEngine({ initialObservations: observations });
      const resSubmit = engine.submitCommunityObservation(body);
      if (!resSubmit.ok) {
        const statusCode = resSubmit.code === 'duplicate_submission' ? 409 : 400;
        return fail(statusCode, resSubmit.code, resSubmit.errors[0] || 'Invalid observation.', {
          errors: resSubmit.errors,
        });
      }
      await store.putObservation(resSubmit.observation);
      return res.status(201).json({
        ok: true,
        official: false,
        nonOfficialBanner: NON_OFFICIAL_OBSERVATION_DISCLAIMER,
        observation: resSubmit.observation,
      });
    }

    // All remaining endpoints require verified authentication
    const actor = await verifyActor(req);
    if (!actor?.ok) {
      return fail(actor?.status || 401, actor?.code || 'unauthenticated', actor?.error || 'Sign in required.');
    }

    const salt = actorSalt ?? resolveActorSalt(env);
    if (!salt) {
      return fail(503, 'actor_salt_missing', 'Server configuration incomplete for private draft isolation.');
    }
    const actorRef = pseudonymousActorRef(actor.actorId, salt);

    // Citizen isolated drafts / watchlists
    if (rest[0] === 'drafts') {
      if (method === 'GET' && rest.length === 1) {
        const drafts = await store.listDraftsByActor(actorRef);
        return res.status(200).json({ ok: true, drafts });
      }
      if (method === 'GET' && rest.length === 2) {
        const draft = await store.getDraft(rest[1]);
        if (!draft) return fail(404, 'draft_not_found', 'Draft not found.');
        if (draft.actorRef !== actorRef) return fail(403, 'forbidden', 'Cannot access another account draft.');
        return res.status(200).json({ ok: true, draft });
      }
      if (method === 'POST' && rest.length === 1) {
        const rate = actorWriteLimiter.take(`actor:${actorRef}`);
        if (!rate.allowed) {
          res.setHeader('Retry-After', String(rate.retryAfterSeconds));
          return fail(429, 'rate_limited', 'Too many draft saves. Please wait.');
        }
        const selectedWaterbodyId = sanitizePlainText(body.selectedWaterbodyId || '', { max: 80, multiline: false });
        const watchlistSiteIds = Array.isArray(body.watchlistSiteIds)
          ? [...new Set(body.watchlistSiteIds.map((id) => sanitizePlainText(id, { max: 80, multiline: false })).filter(Boolean))].slice(0, 20)
          : [];
        const privateVisitNote = sanitizePlainText(body.privateVisitNote || '', { max: 400 });
        const checkedItems =
          body.checkedItems && typeof body.checkedItems === 'object' && !Array.isArray(body.checkedItems)
            ? Object.fromEntries(Object.entries(body.checkedItems).map(([k, v]) => [sanitizePlainText(k, { max: 60, multiline: false }), Boolean(v)]))
            : {};

        const fp = computeRecordFingerprint({
          actorRef,
          selectedWaterbodyId,
          watchlistSiteIds,
          privateVisitNote,
          checkedItems,
        });
        const draftId = body.id && ID_SEGMENT.test(body.id) ? body.id : computeStableId('wbd', fp);
        const existing = await store.getDraft(draftId);
        if (existing && existing.actorRef !== actorRef) {
          return fail(403, 'forbidden', 'Cannot overwrite another account draft.');
        }
        const savedDraft = {
          id: draftId,
          actorRef,
          selectedWaterbodyId,
          watchlistSiteIds,
          checkedItems,
          privateVisitNote,
          updatedAt: now(),
        };
        await store.putDraft(savedDraft);
        return res.status(existing ? 200 : 201).json({ ok: true, draft: savedDraft });
      }
      if (method === 'DELETE' && rest.length === 2) {
        const draft = await store.getDraft(rest[1]);
        if (!draft) return fail(404, 'draft_not_found', 'Draft not found.');
        if (draft.actorRef !== actorRef) return fail(403, 'forbidden', 'Cannot delete another account draft.');
        await store.deleteDraft(rest[1]);
        return res.status(200).json({ ok: true, deletedId: rest[1] });
      }
    }

    // Citizen appeal of rejected / needs_correction items
    if (method === 'POST' && rest[0] === 'appeals' && rest.length === 1) {
      const rate = actorWriteLimiter.take(`actor:${actorRef}`);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        return fail(429, 'rate_limited', 'Too many appeal requests. Please wait.');
      }
      const targetKind = body.targetKind === 'notice' ? 'notice' : body.targetKind === 'observation' ? 'observation' : '';
      const targetId = sanitizePlainText(body.targetId || '', { max: 80, multiline: false });
      const appealReason = sanitizePlainText(body.reason || '', { max: 350 });
      if (!targetKind || !targetId || appealReason.length < 8) {
        return fail(400, 'validation_error', 'targetKind (notice|observation), targetId, and reason (min 8 chars) are required.');
      }
      const existing = targetKind === 'notice' ? await store.getNotice(targetId) : await store.getObservation(targetId);
      if (!existing) return fail(404, 'not_found', 'Target submission not found.');
      const status = existing.verificationStatus || existing.moderationStatus;
      if (status !== REVIEW_STATES.REJECTED && status !== REVIEW_STATES.NEEDS_CORRECTION) {
        return fail(409, 'invalid_appeal_state', 'Only rejected or needs_correction items can be appealed.');
      }
      const updated = {
        ...existing,
        ...(targetKind === 'notice'
          ? { verificationStatus: REVIEW_STATES.AWAITING_VERIFICATION }
          : { moderationStatus: REVIEW_STATES.AWAITING_VERIFICATION }),
        appealReason,
        appealedAt: now(),
        appealedByRef: actorRef,
      };
      if (targetKind === 'notice') await store.putNotice(updated);
      else await store.putObservation(updated);

      const prevAudit = await store.listAudit(1);
      const prevHash = prevAudit.length > 0 ? prevAudit[prevAudit.length - 1].entryHash : 'GENESIS';
      const entry = {
        id: computeStableId('audit', `${now()}-${targetId}-appeal`),
        at: now(),
        actorId: actorRef,
        actorRole: actor.role || 'citizen',
        action: `appeal_${targetKind}`,
        targetKind,
        targetId,
        detail: minimizeForExternal(appealReason),
        prevHash,
        entryHash: computeStableId('ah', `${prevHash}|${targetId}|${appealReason}`).replace(/^ah-/, ''),
      };
      await store.appendAudit(entry);
      return res.status(200).json({ ok: true, item: updated });
    }

    // Privileged moderator / admin routes
    const isModerator = MODERATION_ROLES.has(String(actor.role || '').toLowerCase());
    if (!isModerator) {
      return fail(403, 'forbidden', 'Moderator or admin role required.');
    }

    if (method === 'GET' && rest[0] === 'review-queue' && rest.length === 1) {
      const [notices, observations] = await Promise.all([store.listNotices(), store.listObservations()]);
      const engine = createWaterbodySafetyGovernanceEngine({
        initialNotices: notices,
        initialObservations: observations,
      });
      return res.status(200).json({ ok: true, queue: engine.getReviewQueue(actor) });
    }

    if (method === 'POST' && rest[0] === 'review-queue' && rest[2] === 'decide' && rest.length === 3) {
      const targetId = rest[1];
      const [notices, observations, existingAudit] = await Promise.all([
        store.listNotices(),
        store.listObservations(),
        store.listAudit(20),
      ]);
      const engine = createWaterbodySafetyGovernanceEngine({
        initialNotices: notices,
        initialObservations: observations,
        initialAudit: existingAudit,
      });
      const decisionRes = engine.moderateItem(actor, {
        targetKind: body.targetKind,
        targetId,
        decision: body.decision,
        reason: body.reason,
      });
      if (!decisionRes.ok) {
        const statusCode = decisionRes.code === 'not_found' ? 404 : 400;
        return fail(statusCode, decisionRes.code, decisionRes.error);
      }
      if (body.targetKind === 'notice') await store.putNotice(decisionRes.item);
      else await store.putObservation(decisionRes.item);
      await store.appendAudit(decisionRes.audit);
      return res.status(200).json({ ok: true, item: decisionRes.item, audit: decisionRes.audit });
    }

    if (method === 'GET' && rest[0] === 'audit' && rest.length === 1) {
      const logs = await store.listAudit(100);
      return res.status(200).json({ ok: true, audit: logs });
    }

    return fail(404, 'not_found', 'Endpoint not found.');
  };
}

export default createWaterbodySafetyHandler();
