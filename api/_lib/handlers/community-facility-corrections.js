/* global Buffer */
import { createHash } from 'node:crypto';
import { createRateLimiter, createSingleFlight, clientKey } from '../abuseGuard.js';
import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import {
  FacilityCorrectionStoreError,
  getProductionCommunityFacilityCorrectionStore,
} from '../communityFacilityCorrectionStore.js';
import {
  FACILITY_CORRECTION_SCHEMA_VERSION,
  validateFacilityCorrectionReport,
  validateFacilityCorrectionReview,
} from '../../../src/services/communityFacilityCorrectionService.js';

const defaultRateLimiter = createRateLimiter({ limit: 8, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();
const MAX_BODY_BYTES = 16 * 1024;

function parseBody(raw) {
  if (raw === undefined || raw === null || raw === '') return { value: {} };
  if (typeof raw === 'string') {
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) return { tooLarge: true };
    try {
      const value = JSON.parse(raw);
      return value && typeof value === 'object' && !Array.isArray(value) ? { value } : { invalid: true };
    } catch {
      return { invalid: true };
    }
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) return { invalid: true };
  let serialized;
  try { serialized = JSON.stringify(raw); } catch { return { invalid: true }; }
  if (typeof serialized !== 'string') return { invalid: true };
  if (Buffer.byteLength(serialized, 'utf8') > MAX_BODY_BYTES) return { tooLarge: true };
  return { value: raw };
}

function routeAction(req) {
  const pathname = String(req.url || '/').split('?')[0];
  return pathname
    .replace(/^\/api\/(?:v\d+\/)?community-facility-corrections\/?/, '')
    .replace(/^\/+|\/+$/g, '');
}

function queryValue(req, name) {
  const fromQuery = req.query?.[name];
  if (Array.isArray(fromQuery)) return fromQuery[0] || '';
  if (typeof fromQuery === 'string') return fromQuery;
  try { return new URL(req.url || '/', 'http://localhost').searchParams.get(name) || ''; } catch { return ''; }
}

const response = (res, status, body) => res.status(status).json(body);
const reviewerRef = (actorId) => `rev-${createHash('sha256').update(String(actorId || '')).digest('hex').slice(0, 12)}`;
const scopeFor = (actor) => typeof actor.jurisdiction === 'string' && actor.jurisdiction.trim() ? actor.jurisdiction.trim() : '*';

function errorStatus(error) {
  if (!(error instanceof FacilityCorrectionStoreError)) return 500;
  return ({
    invalid_cursor: 400,
    invalid_idempotency_key: 400,
    invalid_limit: 400,
    invalid_report_id: 400,
    idempotency_conflict: 409,
    revision_conflict: 409,
    invalid_transition: 409,
    source_required: 400,
    not_found: 404,
    jurisdiction_denied: 403,
    storage_unavailable: 503,
  })[error.code] || 500;
}

async function requireCorrectionStore(getStore) {
  try {
    return await getStore();
  } catch {
    throw new FacilityCorrectionStoreError('storage_unavailable');
  }
}

export function createCommunityFacilityCorrectionsHandler({
  verifyActor = defaultVerifyApprovalActor,
  getStore = getProductionCommunityFacilityCorrectionStore,
  rateLimiter = defaultRateLimiter,
  singleFlight = defaultSingleFlight,
} = {}) {
  return async function communityFacilityCorrectionsHandler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const method = String(req.method || 'GET').toUpperCase();
    const action = routeAction(req);

    try {
      // Health only. No submission queue or report contents are public.
      if (method === 'GET' && action === '') {
        return response(res, 200, {
          ok: true,
          service: 'community-facility-corrections',
          schemaVersion: FACILITY_CORRECTION_SCHEMA_VERSION,
          status: 'health_only',
          storageStatus: 'not_checked',
        });
      }

      if (method === 'POST' && (action === '' || action === 'reports')) {
        const rate = rateLimiter.take(clientKey(req.headers || {}) || 'unaddressed-client');
        if (!rate.allowed) {
          res.setHeader('Retry-After', String(rate.retryAfterSeconds));
          return response(res, 429, { ok: false, error: 'Too many reports. Please wait and try again.', retryAfterSeconds: rate.retryAfterSeconds });
        }
        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return response(res, 413, { ok: false, error: 'Report is too large.' });
        if (parsed.invalid) return response(res, 400, { ok: false, error: 'Send a valid JSON object.' });
        const validation = validateFacilityCorrectionReport(parsed.value);
        if (!validation.valid) return response(res, 400, { ok: false, error: 'Please review the report fields.', errors: validation.errors });
        const idempotencyKey = req.headers?.['idempotency-key'] || req.headers?.['Idempotency-Key'];
        if (typeof idempotencyKey !== 'string' || !/^[a-zA-Z0-9_-]{16,128}$/.test(idempotencyKey)) {
          return response(res, 400, { ok: false, error: 'A valid Idempotency-Key is required so retries cannot create duplicate reports.' });
        }

        const store = await requireCorrectionStore(getStore);
        let result;
        try {
          result = await singleFlight.run(`${clientKey(req.headers || {}) || 'unaddressed-client'}:${idempotencyKey}`, () => store.submit(validation.value, idempotencyKey));
        } catch (error) {
          if (error instanceof FacilityCorrectionStoreError) throw error;
          throw new FacilityCorrectionStoreError('storage_unavailable');
        }
        return response(res, result.duplicate ? 200 : 201, {
          ok: true,
          reportId: result.report.id,
          status: result.report.status,
          submittedAt: result.report.submittedAt,
          message: result.duplicate
            ? 'This report was already received. Its review status is unchanged.'
            : 'Report received for moderator review. This does not change the public facility listing.',
        });
      }

      if ((method === 'GET' && (action === 'reviews' || action === 'audit')) || (method === 'POST' && action === 'review')) {
        const actor = await verifyActor(req);
        if (!actor?.ok) return response(res, actor?.status || 401, { ok: false, error: actor?.error || 'Moderator sign-in is required.' });
        if (actor.role !== 'admin') return response(res, 403, { ok: false, error: 'Moderator permission is required.' });
        const store = await requireCorrectionStore(getStore);
        const jurisdiction = scopeFor(actor);

        if (method === 'GET' && action === 'reviews') {
          const rawLimit = queryValue(req, 'limit') || '20';
          if (!/^\d+$/.test(rawLimit)) return response(res, 400, { ok: false, error: 'Page size must be a whole number.' });
          const limit = Number(rawLimit);
          const result = await store.list({ limit, cursor: queryValue(req, 'cursor') || null, jurisdiction });
          return response(res, 200, { ok: true, items: result.items, nextCursor: result.nextCursor, jurisdiction });
        }

        if (method === 'GET' && action === 'audit') {
          const reportId = queryValue(req, 'reportId');
          const entries = await store.listAudit(reportId, { jurisdiction });
          return response(res, 200, { ok: true, entries });
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return response(res, 413, { ok: false, error: 'Review request is too large.' });
        if (parsed.invalid) return response(res, 400, { ok: false, error: 'Send a valid JSON object.' });
        const validation = validateFacilityCorrectionReview(parsed.value);
        if (!validation.valid) return response(res, 400, { ok: false, error: 'Please review the moderator action.', errors: validation.errors });
        const updated = await store.review({
          ...validation.value,
          reviewerRef: reviewerRef(actor.actorId),
          jurisdiction,
        });
        return response(res, 200, {
          ok: true,
          item: updated,
          message: updated.status === 'verified_pending_catalog_update'
            ? 'Source review was recorded. The public facility listing has not changed.'
            : 'Moderator status and audit entry were recorded.',
        });
      }

      if (method !== 'GET' && method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        return response(res, 405, { ok: false, error: 'Method not allowed.' });
      }
      return response(res, 404, { ok: false, error: 'Route not found.' });
    } catch (error) {
      const status = errorStatus(error);
      let message = 'The report service is temporarily unavailable. No success was recorded; please retry.';
      if (status === 503) message = 'Correction storage is unavailable. No report was recorded; keep this page open and retry.';
      else if (status === 409) message = 'The report changed or this request conflicts with an earlier action. Reload the queue and review its current status.';
      else if (status === 404) message = 'The requested report was not found.';
      else if (status === 403) message = 'This moderator account is not authorized for that jurisdiction.';
      else if (status === 400 && error?.code === 'source_required') message = 'A moderator-checked source reference is required before marking a report verified.';
      else if (status === 400) message = 'The request could not be processed. Check the fields and retry.';
      return response(res, status, { ok: false, error: message });
    }
  };
}

export default createCommunityFacilityCorrectionsHandler();
