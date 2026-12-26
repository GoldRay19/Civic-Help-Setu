/* global process */
/**
 * api/_lib/handlers/inland-waterway.js
 *
 * Backend API for Inland Waterway Terminal Facility and Cargo Service Notice Directory (#6225).
 *
 * Public (read-only or rate-limited; PII & restricted navigation details rejected):
 *   GET  /api/inland-waterway             health, storage status & schema versions
 *   GET  /api/inland-waterway/directory   projected sources, terminals, notices, timeline, conflicts, glossary
 *   POST /api/inland-waterway/evaluate    stateless filtering + service enquiry validation
 *   POST /api/inland-waterway/flags       submit editorial conflict / stale-data / notice-amendment flag
 *
 * Authenticated Citizen / Reviewer (strictly isolated by pseudonymous actorRef):
 *   GET    /api/inland-waterway/enquiries
 *   GET    /api/inland-waterway/enquiries/:id
 *   POST   /api/inland-waterway/enquiries
 *   DELETE /api/inland-waterway/enquiries/:id
 *
 * Privileged Reviewer / Admin ONLY (server-verified from Clerk publicMetadata):
 *   GET  /api/inland-waterway/review-queue
 *   POST /api/inland-waterway/review-queue/:id/decide
 *   GET  /api/inland-waterway/audit
 */

import { createHash } from 'node:crypto';
import { createRateLimiter, clientKey } from '../abuseGuard.js';
import { bearerToken } from '../firebaseToken.js';
import { resolveRole } from '../../../src/services/roleService.js';
import {
  DEFAULT_REFERENCE_DATE,
  DIRECTORY_SCHEMA_VERSION,
  ENQUIRY_TYPES,
  OFFICIAL_CARGO_CATEGORIES,
  SOURCE_SCHEMA_VERSION,
  WATERWAY_GLOSSARY,
  buildNoticeTimeline,
  computeRecordFingerprint,
  computeStableId,
  createWaterwayGovernanceEngine,
  detectRestrictedNavigationDetails,
  detectTerminalConflicts,
  filterAndSearchTerminals,
  hasForbiddenWaterwayPII,
  indexTerminals,
  projectPublicNotices,
  projectPublicSources,
  projectPublicTerminals,
  validateServiceEnquiry,
} from '../../../src/services/inlandWaterwayService.js';
import {
  getProductionInlandWaterwayStore,
  isDeployedEnv,
} from '../inlandWaterwayStore.js';
import { minimizeForExternal } from '../../../src/utils/dataMinimization.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

export const SERVICE_NAME = 'inland-waterway';
const MAX_BODY_CHARS = 24000;
const ID_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,80}$/;
const DEV_ACTOR_SALT = 'inland-waterway-dev-salt-not-for-production';
const MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);

const defaultReadLimiter = createRateLimiter({ limit: 120, windowMs: 60 * 1000 });
const defaultPublicWriteLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });
const defaultActorWriteLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 1000 });

export function resolveWaterwayRole(publicMetadata) {
  const customRole =
    typeof publicMetadata?.inlandWaterwayRole === 'string'
      ? publicMetadata.inlandWaterwayRole.trim().toLowerCase()
      : '';
  if (MODERATION_ROLES.has(customRole)) return customRole;
  return resolveRole(publicMetadata) === 'admin' ? 'admin' : 'citizen';
}

export function resolveActorSalt(env = process.env || {}) {
  const salt = env.INLAND_WATERWAY_ACTOR_SALT;
  if (typeof salt === 'string' && salt.length >= 16) return salt;
  return isDeployedEnv(env) ? null : DEV_ACTOR_SALT;
}

export function pseudonymousActorRef(actorId, salt) {
  return `iwai-${createHash('sha256').update(`${salt}|${String(actorId)}`).digest('hex').slice(0, 24)}`;
}

export async function defaultVerifyWaterwayActor(req) {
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
      role: resolveWaterwayRole(user?.publicMetadata),
    };
  } catch {
    return { ok: false, status: 401, code: 'unauthenticated', error: 'Invalid or expired sign-in.' };
  }
}

function sendJson(res, status, body, extraHeaders = {}) {
  if (res.setHeader) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  }
  return res.status(status).json(body);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    const size = JSON.stringify(req.body).length;
    if (size > MAX_BODY_CHARS) return { ok: false, status: 413, error: 'Request payload is too large.' };
    return { ok: true, data: req.body };
  }
  if (typeof req.body === 'string') {
    if (req.body.length > MAX_BODY_CHARS) return { ok: false, status: 413, error: 'Request payload is too large.' };
    try {
      return { ok: true, data: JSON.parse(req.body) };
    } catch {
      return { ok: false, status: 400, error: 'Invalid JSON request body.' };
    }
  }
  return { ok: true, data: {} };
}

function extractSubpath(req) {
  const urlPath = String(req.url || '/').split('?')[0];
  const prefix = `/api/${SERVICE_NAME}`;
  if (urlPath.startsWith(prefix)) {
    const rest = urlPath.slice(prefix.length).replace(/^\/+/, '');
    return rest ? rest.split('/') : [];
  }
  const pathParam = req.query?.path;
  if (Array.isArray(pathParam) && pathParam[0] === SERVICE_NAME) {
    return pathParam.slice(1).filter(Boolean);
  }
  return [];
}

function getQueryObject(req) {
  const raw = String(req.url || '');
  const idx = raw.indexOf('?');
  const out = { ...(req.query || {}) };
  if (idx >= 0) {
    const params = new URLSearchParams(raw.slice(idx + 1));
    for (const [k, v] of params.entries()) out[k] = v;
  }
  return out;
}

export function createInlandWaterwayHandler({
  store = null,
  verifyActor = defaultVerifyWaterwayActor,
  readLimiter = defaultReadLimiter,
  publicWriteLimiter = defaultPublicWriteLimiter,
  actorWriteLimiter = defaultActorWriteLimiter,
  env = process.env || {},
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  return async function inlandWaterwayHandler(req, res) {
    const method = String(req.method || 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      return sendJson(res, 200, { ok: true });
    }

    const activeStore = store || await getProductionInlandWaterwayStore(env);
    if (!activeStore) {
      return sendJson(res, 503, {
        ok: false,
        code: 'storage_unavailable',
        error: 'Directory persistence is unavailable in this environment.',
      });
    }

    const parts = extractSubpath(req);
    const query = getQueryObject(req);
    const key = clientKey(req.headers || {});

    if (method === 'GET' && parts.length === 0) {
      const rate = readLimiter.take(key);
      if (!rate.allowed) {
        return sendJson(res, 429, { ok: false, error: 'Too many requests.' }, { 'Retry-After': String(rate.retryAfterSeconds) });
      }
      const [sources, terminals, notices] = await Promise.all([
        activeStore.listSources(),
        activeStore.listTerminals(),
        activeStore.listNotices(),
      ]);
      return sendJson(res, 200, {
        ok: true,
        service: SERVICE_NAME,
        schemaVersion: DIRECTORY_SCHEMA_VERSION,
        sourceSchemaVersion: SOURCE_SCHEMA_VERSION,
        storage: { kind: activeStore.kind, persistent: activeStore.persistent },
        counts: { sources: sources.length, terminals: terminals.length, notices: notices.length },
        referenceDate,
      });
    }

    if (method === 'GET' && parts[0] === 'directory' && parts.length === 1) {
      const rate = readLimiter.take(key);
      if (!rate.allowed) {
        return sendJson(res, 429, { ok: false, error: 'Too many requests.' }, { 'Retry-After': String(rate.retryAfterSeconds) });
      }
      const refDate = typeof query.referenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.referenceDate)
        ? query.referenceDate
        : referenceDate;
      const [rawSources, rawTerminals, rawNotices] = await Promise.all([
        activeStore.listSources(),
        activeStore.listTerminals(),
        activeStore.listNotices(),
      ]);
      const sources = projectPublicSources(rawSources, { referenceDate: refDate });
      const projectedTerminals = projectPublicTerminals(rawTerminals, rawSources, { referenceDate: refDate });
      const filtered = filterAndSearchTerminals(
        projectedTerminals,
        {
          query: query.q || '',
          waterway: query.waterway || 'all',
          jurisdiction: query.jurisdiction || 'all',
          district: query.district || 'all',
          authority: query.authority || 'all',
          serviceMode: query.serviceMode || 'all',
          cargoCategory: query.cargoCategory || 'all',
          freshness: query.freshness || 'all',
          season: query.season || 'all',
          multiAgencyOnly: query.multiAgencyOnly === 'true',
          sortBy: query.sortBy || 'name',
        },
        { referenceDate: refDate }
      );
      const notices = projectPublicNotices(rawNotices, {
        referenceDate: refDate,
        includeHistorical: query.includeHistorical !== 'false',
      });
      const timeline = buildNoticeTimeline(notices, query.terminalId || null);
      const conflicts = detectTerminalConflicts(projectedTerminals, notices);

      return sendJson(res, 200, {
        ok: true,
        schemaVersion: DIRECTORY_SCHEMA_VERSION,
        referenceDate: refDate,
        sources,
        terminals: filtered.items,
        totalTerminals: filtered.total,
        orderingNote: filtered.orderingNote,
        indexes: indexTerminals(projectedTerminals),
        notices,
        noticeTimeline: timeline,
        conflicts,
        cargoCategories: OFFICIAL_CARGO_CATEGORIES,
        enquiryTypes: ENQUIRY_TYPES,
        glossary: WATERWAY_GLOSSARY,
      });
    }

    if (method === 'POST' && parts[0] === 'evaluate' && parts.length === 1) {
      const rate = readLimiter.take(key);
      if (!rate.allowed) {
        return sendJson(res, 429, { ok: false, error: 'Too many requests.' }, { 'Retry-After': String(rate.retryAfterSeconds) });
      }
      const parsed = await readJsonBody(req);
      if (!parsed.ok) return sendJson(res, parsed.status, { ok: false, error: parsed.error });
      const validation = validateServiceEnquiry(parsed.data?.enquiry || parsed.data || {});
      return sendJson(res, 200, { ok: true, validation });
    }

    if (method === 'POST' && parts[0] === 'flags' && parts.length === 1) {
      const rate = publicWriteLimiter.take(key);
      if (!rate.allowed) {
        return sendJson(res, 429, { ok: false, error: 'Too many submissions. Please try later.' }, { 'Retry-After': String(rate.retryAfterSeconds) });
      }
      const parsed = await readJsonBody(req);
      if (!parsed.ok) return sendJson(res, parsed.status, { ok: false, error: parsed.error });
      const targetId = sanitizePlainText(parsed.data?.targetId || '', { max: 80, multiline: false });
      const reason = sanitizePlainText(parsed.data?.reason || '', { max: 600, multiline: true });
      const flagType = sanitizePlainText(parsed.data?.flagType || 'conflict', { max: 40, multiline: false });
      if (!targetId || reason.length < 10) {
        return sendJson(res, 400, { ok: false, error: 'Provide a target record ID and a neutral description (at least 10 characters).' });
      }
      const pii = hasForbiddenWaterwayPII(`${targetId} ${reason}`);
      if (pii.hasPII) {
        return sendJson(res, 400, { ok: false, code: 'pii_rejected', error: `Remove personal/sensitive data (${pii.reasons.join(', ')}).` });
      }
      const restricted = detectRestrictedNavigationDetails(`${targetId} ${reason}`);
      if (restricted.restricted) {
        return sendJson(res, 400, { ok: false, code: 'restricted_content_rejected', error: 'Restricted navigation or security details cannot be submitted.' });
      }
      const fingerprint = computeRecordFingerprint({ targetId, flagType, reason: reason.toLowerCase() });
      const existing = await activeStore.listFlags();
      if (existing.some((f) => f.fingerprint === fingerprint)) {
        return sendJson(res, 409, { ok: false, code: 'duplicate_flag', error: 'An identical editorial flag is already queued for review.' });
      }
      const flag = {
        id: computeStableId('iwf', `${fingerprint}-${Date.now()}`),
        targetId,
        flagType,
        reason: minimizeForExternal(reason),
        fingerprint,
        status: 'awaiting_verification',
        createdAt: new Date().toISOString(),
      };
      await activeStore.putFlag(flag);
      return sendJson(res, 201, { ok: true, flag });
    }

    // Authenticated private enquiry drafts
    if (parts[0] === 'enquiries') {
      const auth = await verifyActor(req);
      if (!auth.ok) return sendJson(res, auth.status, { ok: false, code: auth.code, error: auth.error });
      const salt = resolveActorSalt(env);
      if (!salt) {
        return sendJson(res, 503, { ok: false, code: 'actor_salt_missing', error: 'Private draft isolation is not configured.' });
      }
      const actorRef = pseudonymousActorRef(auth.actorId, salt);

      if (method === 'GET' && parts.length === 1) {
        const items = await activeStore.listEnquiriesByActor(actorRef);
        return sendJson(res, 200, { ok: true, items });
      }

      if (method === 'GET' && parts.length === 2 && ID_SEGMENT.test(parts[1])) {
        const hit = await activeStore.getEnquiry(parts[1]);
        if (!hit) return sendJson(res, 404, { ok: false, error: 'Enquiry draft not found.' });
        if (hit.actorRef !== actorRef) return sendJson(res, 403, { ok: false, error: 'Forbidden.' });
        return sendJson(res, 200, { ok: true, item: hit });
      }

      if (method === 'POST' && parts.length === 1) {
        const rate = actorWriteLimiter.take(actorRef);
        if (!rate.allowed) {
          return sendJson(res, 429, { ok: false, error: 'Too many draft saves.' }, { 'Retry-After': String(rate.retryAfterSeconds) });
        }
        const parsed = await readJsonBody(req);
        if (!parsed.ok) return sendJson(res, parsed.status, { ok: false, error: parsed.error });
        const validation = validateServiceEnquiry(parsed.data || {});
        if (!validation.valid) {
          return sendJson(res, 400, { ok: false, errors: validation.errors, error: 'Enquiry draft validation failed.' });
        }
        const fingerprint = computeRecordFingerprint({ actorRef, ...validation.sanitized });
        const existing = await activeStore.listEnquiriesByActor(actorRef);
        if (existing.some((e) => e.fingerprint === fingerprint)) {
          return sendJson(res, 409, { ok: false, code: 'duplicate_enquiry', error: 'This enquiry draft is already saved.' });
        }
        const record = {
          id: computeStableId('iwe', `${fingerprint}-${Date.now()}`),
          actorRef,
          fingerprint,
          ...validation.sanitized,
          createdAt: new Date().toISOString(),
        };
        await activeStore.putEnquiry(record);
        return sendJson(res, 201, { ok: true, item: record });
      }

      if (method === 'DELETE' && parts.length === 2 && ID_SEGMENT.test(parts[1])) {
        const hit = await activeStore.getEnquiry(parts[1]);
        if (!hit) return sendJson(res, 404, { ok: false, error: 'Enquiry draft not found.' });
        if (hit.actorRef !== actorRef) return sendJson(res, 403, { ok: false, error: 'Forbidden.' });
        await activeStore.deleteEnquiry(parts[1]);
        return sendJson(res, 200, { ok: true, deletedId: parts[1] });
      }
    }

    // Reviewer / Admin moderation endpoints
    if (parts[0] === 'review-queue' || parts[0] === 'audit') {
      const auth = await verifyActor(req);
      if (!auth.ok) return sendJson(res, auth.status, { ok: false, code: auth.code, error: auth.error });
      if (!MODERATION_ROLES.has(auth.role)) {
        return sendJson(res, 403, { ok: false, code: 'forbidden', error: 'Reviewer or admin access required.' });
      }
      const salt = resolveActorSalt(env);
      if (!salt) {
        return sendJson(res, 503, { ok: false, code: 'actor_salt_missing', error: 'Audit pseudonymization is not configured.' });
      }
      const actorRef = pseudonymousActorRef(auth.actorId, salt);

      if (method === 'GET' && parts[0] === 'audit' && parts.length === 1) {
        const entries = await activeStore.listAudit();
        return sendJson(res, 200, { ok: true, entries });
      }

      if (method === 'GET' && parts[0] === 'review-queue' && parts.length === 1) {
        const [sources, terminals, notices, flags] = await Promise.all([
          activeStore.listSources(),
          activeStore.listTerminals(),
          activeStore.listNotices(),
          activeStore.listFlags(),
        ]);
        const engine = createWaterwayGovernanceEngine({ sources, terminals, notices });
        return sendJson(res, 200, { ok: true, queue: { ...engine.getReviewQueue(), flags } });
      }

      if (method === 'POST' && parts[0] === 'review-queue' && parts.length === 3 && parts[2] === 'decide' && ID_SEGMENT.test(parts[1])) {
        const parsed = await readJsonBody(req);
        if (!parsed.ok) return sendJson(res, parsed.status, { ok: false, error: parsed.error });
        const targetKind = sanitizePlainText(parsed.data?.targetKind || 'source', { max: 30, multiline: false });
        const decision = sanitizePlainText(parsed.data?.decision || '', { max: 30, multiline: false });
        const reason = sanitizePlainText(parsed.data?.reason || '', { max: 400, multiline: false });
        const [sources, terminals, notices] = await Promise.all([
          activeStore.listSources(),
          activeStore.listTerminals(),
          activeStore.listNotices(),
        ]);
        const engine = createWaterwayGovernanceEngine({ sources, terminals, notices });
        const result = engine.moderateItem(null, {
          targetKind,
          targetId: parts[1],
          decision,
          reason,
          actorRef,
        });
        if (!result.ok) {
          return sendJson(res, result.status, { ok: false, error: result.error });
        }
        if (targetKind === 'terminal') await activeStore.putTerminal(result.item);
        else if (targetKind === 'notice') await activeStore.putNotice(result.item);
        else await activeStore.putSource(result.item);
        await activeStore.appendAudit(result.audit);
        return sendJson(res, 200, { ok: true, item: result.item, audit: result.audit });
      }
    }

    return sendJson(res, 404, { ok: false, error: 'Route not found.' });
  };
}

export default createInlandWaterwayHandler();
