/**
 * Serverless API handler for the Urban Flooding and Stormwater Drainage Incident
 * Accountability Network (#4306).
 *
 * Routes (mounted at /api/stormwater-accountability via api/[...path].js):
 *   GET  /api/stormwater-accountability              Public catalog + live review metadata (no PII)
 *   POST /api/stormwater-accountability/corrections  Public rate-limited correction request (zero PII)
 *   GET  /api/stormwater-accountability/reviews      Maintainer-only review queue & pending corrections
 *   GET  /api/stormwater-accountability/audit        Maintainer-only append-only audit trail
 *   POST /api/stormwater-accountability/review       Maintainer-only approve / correct / retire / reopen
 *
 * Security invariants:
 *  - Maintainer permissions come strictly from verified Clerk JWT + publicMetadata.role === 'admin'
 *    (never from email address or display name).
 *  - Jurisdiction scoping enforced server-side when operator metadata restricts jurisdiction.
 *  - Public endpoints return sanitized metadata only — never citizen notes, emails, or IPs.
 *  - Optimistic concurrency (`revision`) prevents silent overwrites during concurrent reviews.
 *  - Rate limiting and single-flight deduplication protect public submission endpoints.
 */

import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, createSingleFlight, clientKey } from '../abuseGuard.js';
import {
  STORMWATER_CATALOG_VERSION,
  STORMWATER_SOURCE_CATALOG,
} from '../../../src/data/stormwaterSourceCatalog.js';
import {
  getStormwaterCatalog,
  validateCorrectionPayload,
  validateReviewTransition,
} from '../../../src/services/stormwaterAccountabilityEngine.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

const REVIEWS_COLLECTION = 'stormwaterSourceReviews';
const CORRECTIONS_COLLECTION = 'stormwaterCorrectionReports';
const AUDIT_COLLECTION = 'stormwaterReviewAudit';

const defaultLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

function parseBody(raw) {
  if (typeof raw === 'string') {
    if (raw.length > 16 * 1024) return { tooLarge: true };
    try {
      return { value: JSON.parse(raw) };
    } catch {
      return { invalidJson: true };
    }
  }
  return { value: raw };
}

function getAction(req) {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];
  return pathname
    .replace(/^\/api\/(?:v\d+\/)?stormwater-accountability\/?/, '')
    .replace(/^\/+|\/+$/g, '');
}

function isJurisdictionPermitted(actorJurisdiction, record) {
  if (!actorJurisdiction || actorJurisdiction === '*') return true;
  const scope = String(actorJurisdiction).trim().toLowerCase();
  if (!scope) return false;
  const candidates = [
    record?.id,
    record?.jurisdiction?.state,
    record?.jurisdiction?.district,
    record?.jurisdiction?.municipality,
  ]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());
  return candidates.includes(scope);
}

function makeReceiptCode(recordId, timestamp) {
  const seed = `${recordId}|${timestamp}|STORMWATER_CORRECTION`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `SW-COR-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

export function createStormwaterAccountabilityHandler({
  verifyActor = defaultVerifyApprovalActor,
  getStore = getFirestoreAdmin,
  rateLimiter = defaultLimiter,
  singleFlight = defaultSingleFlight,
  now = () => new Date(),
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');

    const method = (req.method || 'GET').toUpperCase();
    const action = getAction(req);
    const reply = (status, body) => res.status(status).json(body);

    try {
      // 1. Public GET /api/stormwater-accountability
      if (method === 'GET' && action === '') {
        let reviewOverlay = {};
        let liveReviewStatus = 'unavailable';

        try {
          const db = await getStore();
          if (db) {
            const refs = STORMWATER_SOURCE_CATALOG.map((row) =>
              db.collection(REVIEWS_COLLECTION).doc(row.id)
            );
            const docs =
              typeof db.getAll === 'function'
                ? await db.getAll(...refs)
                : await Promise.all(refs.map((r) => r.get()));

            reviewOverlay = {};
            for (const doc of docs) {
              if (doc?.exists) {
                const data = doc.data() || {};
                reviewOverlay[doc.id] = {
                  verificationStatus: data.verificationStatus,
                  lastVerifiedDate: data.lastVerifiedDate,
                  revision: data.revision ?? 0,
                  updatedAt: data.updatedAt || null,
                  reviewerRole: data.reviewerRole || null,
                  maintainerNote: data.maintainerNote || null,
                };
              }
            }
            liveReviewStatus = 'connected';
          }
        } catch {
          liveReviewStatus = 'unavailable';
        }

        const catalog = getStormwaterCatalog({
          reviewOverlay,
          now: now(),
        });

        return reply(200, {
          schemaVersion: STORMWATER_CATALOG_VERSION,
          service: 'stormwater-accountability',
          liveReviewStatus,
          records: catalog.records,
          staleCount: catalog.staleCount,
          verifiedCurrentCount: catalog.verifiedCurrentCount,
          duplicateCount: catalog.duplicateCount,
          generatedAt: now().toISOString(),
        });
      }

      // 2. Public POST /api/stormwater-accountability/corrections
      if (method === 'POST' && action === 'corrections') {
        const key = clientKey(req.headers || {});
        const rl = rateLimiter.take(key || 'anonymous-no-ip');
        if (!rl.allowed) {
          res.setHeader('Retry-After', String(rl.retryAfterSeconds));
          return reply(429, {
            error: 'Too many correction requests. Please wait before trying again.',
            code: 'RATE_LIMITED',
            retryAfterSeconds: rl.retryAfterSeconds,
          });
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.', code: 'PAYLOAD_TOO_LARGE' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON body.', code: 'INVALID_JSON' });

        const check = validateCorrectionPayload(parsed.value);
        if (!check.valid) {
          return reply(400, {
            error: check.errors[0],
            errors: check.errors,
            code: 'VALIDATION_ERROR',
          });
        }

        const targetExists = STORMWATER_SOURCE_CATALOG.some((r) => r.id === check.sanitized.recordId);
        if (!targetExists) {
          return reply(404, {
            error: 'Target source record identifier was not found.',
            code: 'RECORD_NOT_FOUND',
          });
        }

        const flightKey = `${check.sanitized.recordId}:${check.sanitized.issueType}:${check.sanitized.note.slice(0, 60)}`;
        const result = await singleFlight.run(flightKey, async () => {
          const ts = now().toISOString();
          const receiptCode = makeReceiptCode(check.sanitized.recordId, ts);

          const db = await getStore();
          if (!db) {
            return { ok: false, status: 503, error: 'Correction storage is temporarily unavailable.' };
          }

          await db.collection(CORRECTIONS_COLLECTION).doc(receiptCode).set({
            receiptCode,
            recordId: check.sanitized.recordId,
            issueType: check.sanitized.issueType,
            note: check.sanitized.note,
            referenceUrl: check.sanitized.referenceUrl,
            status: 'pending_review',
            createdAt: ts,
          });

          return { ok: true, status: 201, receiptCode, createdAt: ts };
        });

        if (!result.ok) {
          return reply(result.status, { error: result.error, code: 'STORE_UNAVAILABLE' });
        }

        return reply(201, {
          receiptCode: result.receiptCode,
          recordId: check.sanitized.recordId,
          status: 'pending_review',
          createdAt: result.createdAt,
          message: 'Correction request queued for maintainer review. No government complaint was submitted.',
        });
      }

      // Maintainer-authenticated endpoints below
      if (action === 'reviews' || action === 'audit' || action === 'review') {
        const actor = await verifyActor(req);
        if (!actor?.ok) {
          return reply(actor?.status || 401, {
            error: actor?.error || 'Authentication required.',
            code: 'UNAUTHENTICATED',
          });
        }
        if (actor.role !== 'admin') {
          return reply(403, {
            error: 'Maintainer role required. Privileges are verified strictly server-side.',
            code: 'FORBIDDEN',
          });
        }

        const db = await getStore();
        if (!db) {
          return reply(503, { error: 'Review database unavailable.', code: 'STORE_UNAVAILABLE' });
        }

        // 3. GET /api/stormwater-accountability/reviews
        if (method === 'GET' && action === 'reviews') {
          const refs = STORMWATER_SOURCE_CATALOG.map((row) =>
            db.collection(REVIEWS_COLLECTION).doc(row.id)
          );
          const docs =
            typeof db.getAll === 'function'
              ? await db.getAll(...refs)
              : await Promise.all(refs.map((r) => r.get()));

          const reviewMap = new Map();
          for (const doc of docs) {
            if (doc?.exists) reviewMap.set(doc.id, doc.data() || {});
          }

          const items = STORMWATER_SOURCE_CATALOG
            .filter((row) => isJurisdictionPermitted(actor.jurisdiction, row))
            .map((row) => {
              const overlay = reviewMap.get(row.id) || {};
              return {
                recordId: row.id,
                title: row.title,
                state: row.jurisdiction?.state || 'All States / UTs',
                authorityLevel: row.authorityLevel,
                verificationStatus: overlay.verificationStatus || row.verificationStatus,
                lastVerifiedDate: overlay.lastVerifiedDate || row.lastVerifiedDate,
                revision: overlay.revision ?? 0,
                updatedAt: overlay.updatedAt || null,
                maintainerNote: overlay.maintainerNote || null,
              };
            });

          const corrSnap = await db.collection(CORRECTIONS_COLLECTION).limit(50).get();
          const pendingCorrections = (corrSnap?.docs || [])
            .map((d) => (typeof d.data === 'function' ? d.data() : d))
            .filter((c) => c && c.status === 'pending_review');

          return reply(200, {
            items,
            pendingCorrections,
            actorJurisdiction: actor.jurisdiction || '*',
          });
        }

        // 4. GET /api/stormwater-accountability/audit
        if (method === 'GET' && action === 'audit') {
          const auditSnap = await db.collection(AUDIT_COLLECTION).limit(100).get();
          const entries = (auditSnap?.docs || [])
            .map((d) => (typeof d.data === 'function' ? d.data() : d))
            .filter(Boolean)
            .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

          return reply(200, { entries });
        }

        // 5. POST /api/stormwater-accountability/review
        if (method === 'POST' && action === 'review') {
          const parsed = parseBody(req.body);
          if (parsed.tooLarge) return reply(413, { error: 'Payload too large.', code: 'PAYLOAD_TOO_LARGE' });
          if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON body.', code: 'INVALID_JSON' });

          const body = parsed.value || {};
          const recordId = sanitizePlainText(body.recordId || '', { max: 64, multiline: false }).trim();
          const target = STORMWATER_SOURCE_CATALOG.find((row) => row.id === recordId);

          if (!target) {
            return reply(404, { error: 'Source record not found.', code: 'RECORD_NOT_FOUND' });
          }

          if (!isJurisdictionPermitted(actor.jurisdiction, target)) {
            return reply(403, {
              error: 'Your maintainer jurisdiction scope does not permit modifying this record.',
              code: 'JURISDICTION_DENIED',
            });
          }

          const reviewRef = db.collection(REVIEWS_COLLECTION).doc(recordId);
          const currentDoc = await reviewRef.get();
          const currentData = currentDoc?.exists ? currentDoc.data() || {} : {};
          const currentRevision = Number(currentData.revision ?? 0);

          const check = validateReviewTransition({
            record: target,
            action: body.action,
            reason: body.reason,
            currentRevision,
            expectedRevision: body.revision,
            now: now(),
          });

          if (!check.valid) {
            return reply(check.statusCode, {
              error: check.errors[0],
              errors: check.errors,
              code: check.statusCode === 409 ? 'REVISION_CONFLICT' : 'VALIDATION_ERROR',
            });
          }

          const ts = now().toISOString();
          const updatedReview = {
            recordId,
            verificationStatus: check.update.verificationStatus,
            lastVerifiedDate: check.update.lastVerifiedDate,
            revision: check.update.revision,
            maintainerNote: check.update.maintainerNote,
            reviewerRole: actor.role,
            reviewerId: actor.actorId || 'admin',
            updatedAt: ts,
          };

          await reviewRef.set(updatedReview);

          const auditId = `SW-AUD-${recordId}-${updatedReview.revision}-${Date.now().toString(36)}`;
          await db.collection(AUDIT_COLLECTION).doc(auditId).set({
            auditId,
            recordId,
            action: body.action,
            previousStatus: currentData.verificationStatus || target.verificationStatus,
            nextStatus: updatedReview.verificationStatus,
            reason: sanitizePlainText(body.reason || '', { max: 500, multiline: true }).trim(),
            reviewerId: actor.actorId || 'admin',
            reviewerRole: actor.role,
            revision: updatedReview.revision,
            timestamp: ts,
          });

          return reply(200, {
            ok: true,
            review: updatedReview,
            auditId,
          });
        }
      }

      return reply(404, { error: 'Route not found.', code: 'NOT_FOUND' });
    } catch {
      return reply(500, {
        error: 'Internal server error handling stormwater accountability request.',
        code: 'INTERNAL_ERROR',
      });
    }
  };
}

export default createStormwaterAccountabilityHandler();
