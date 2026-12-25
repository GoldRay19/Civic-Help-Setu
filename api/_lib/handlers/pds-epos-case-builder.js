/**
 * Serverless API handler for PDS ePoS Transaction Failure and Ration Denial Case Builder (#4307).
 *
 * Routes (mounted at /api/pds-epos-case-builder via api/[...path].js):
 *   GET  /api/pds-epos-case-builder              Public catalog + live review status overlay (no PII)
 *   POST /api/pds-epos-case-builder/corrections  Public rate-limited zero-PII correction request
 *   GET  /api/pds-epos-case-builder/reviews      Maintainer-only review queue & pending corrections
 *   GET  /api/pds-epos-case-builder/audit        Maintainer-only append-only review audit trail
 *   POST /api/pds-epos-case-builder/review       Maintainer-only approve / correct / retire / reopen
 *
 * Security invariants:
 *  - Maintainer role comes strictly from verified Clerk JWT + publicMetadata.role (never email/displayName).
 *  - Jurisdiction scoping is enforced server-side when reviewer metadata specifies a jurisdiction.
 *  - Rate limiting and single-flight deduplication protect public submission endpoints.
 *  - Optimistic concurrency (`expectedRevision`) prevents silent overwrites (`409`).
 *  - All relative imports use explicit `.js` extensions for Node ESM runtime compatibility.
 */

import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, createSingleFlight, clientKey } from '../abuseGuard.js';
import {
  PDS_EPOS_CATALOG_VERSION,
  PDS_EPOS_SOURCE_CATALOG,
} from '../../../src/data/pdsEposSourceCatalog.js';
import {
  getPdsEposCatalog,
  validateCorrectionPayload,
  validateReviewTransition,
} from '../../../src/services/pdsEposCaseEngine.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

const REVIEWS_COLLECTION = 'pdsEposSourceReviews';
const CORRECTIONS_COLLECTION = 'pdsEposCorrectionReports';
const AUDIT_COLLECTION = 'pdsEposReviewAudit';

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
  const pathname = (req.url || '/').split('?')[0];
  return pathname
    .replace(/^\/api\/(?:v\d+\/)?pds-epos-case-builder\/?/, '')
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
  const seed = `${recordId}|${timestamp}|PDS_EPOS_CORRECTION`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `PDS-COR-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

async function authorizeMaintainer(verifyActor, req) {
  let actor;
  try {
    actor = await verifyActor(req);
  } catch {
    return { ok: false, status: 401, error: 'Authentication verification failed.' };
  }
  if (!actor || !actor.id) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }
  // Role must come strictly from verified server metadata, never email/displayName.
  if (actor.role !== 'admin') {
    return { ok: false, status: 403, error: 'Maintainer (admin) role required.' };
  }
  return { ok: true, actor };
}

export function createPdsEposCaseBuilderHandler({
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
      // 1. Public GET /api/pds-epos-case-builder
      if (method === 'GET' && action === '') {
        let overlay = {};
        let liveReviewStatus = 'unavailable';

        try {
          const db = await getStore();
          if (db) {
            const refs = PDS_EPOS_SOURCE_CATALOG.map((row) =>
              db.collection(REVIEWS_COLLECTION).doc(row.id)
            );
            const docs = typeof db.getAll === 'function'
              ? await db.getAll(...refs)
              : await Promise.all(refs.map((r) => r.get()));
            for (const doc of docs) {
              if (doc?.exists) {
                const data = doc.data();
                overlay[doc.id] = {
                  status: data.status,
                  revision: data.revision ?? 0,
                  lastVerifiedDate: data.lastVerifiedDate || null,
                  action: data.lastAction || null,
                  reviewedAt: data.reviewedAt || null,
                };
              }
            }
            liveReviewStatus = 'connected';
          }
        } catch {
          liveReviewStatus = 'unavailable';
        }

        const records = getPdsEposCatalog({
          overlay,
          referenceDate: now(),
          includeRetired: false,
        });

        return reply(200, {
          catalogVersion: PDS_EPOS_CATALOG_VERSION,
          liveReviewStatus,
          count: records.length,
          items: records,
        });
      }

      // 2. Public POST /api/pds-epos-case-builder/corrections
      if (method === 'POST' && action === 'corrections') {
        const key = clientKey(req.headers || {});
        const limitResult = rateLimiter.take(`pds-epos-cor:${key}`);
        if (!limitResult.allowed) {
          return reply(429, { error: 'Too many correction requests. Please wait before trying again.' });
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Request payload is too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const validation = validateCorrectionPayload(parsed.value);
        if (!validation.valid) {
          return reply(400, { error: 'Validation failed.', errors: validation.errors });
        }

        const catalogMatch = PDS_EPOS_SOURCE_CATALOG.find((r) => r.id === validation.sanitized.recordId);
        if (!catalogMatch) {
          return reply(404, { error: 'Referenced recordId does not exist in catalog.' });
        }

        const flightKey = `pds-cor:${key}:${validation.sanitized.recordId}:${validation.sanitized.reason}`;
        const result = await singleFlight.run(flightKey, async () => {
          const ts = now().toISOString();
          const receiptCode = makeReceiptCode(validation.sanitized.recordId, ts);
          const db = await getStore();
          if (!db) {
            return { persisted: false, receiptCode, queuedAt: ts };
          }
          await db.collection(CORRECTIONS_COLLECTION).doc(receiptCode).set({
            receiptCode,
            recordId: validation.sanitized.recordId,
            reason: validation.sanitized.reason,
            note: validation.sanitized.note,
            suggestedUrl: validation.sanitized.suggestedUrl,
            status: 'pending_review',
            createdAt: ts,
          });
          return { persisted: true, receiptCode, queuedAt: ts };
        });

        return reply(result.persisted ? 201 : 202, {
          status: 'pending_review',
          receiptCode: result.receiptCode,
          queuedAt: result.queuedAt,
          persisted: result.persisted,
          message: result.persisted
            ? 'Correction request queued for maintainer review. Live records remain unchanged until verified.'
            : 'Live review store is currently unavailable; correction validated locally only.',
        });
      }

      // 3. Maintainer GET /api/pds-epos-case-builder/reviews
      if (method === 'GET' && action === 'reviews') {
        const auth = await authorizeMaintainer(verifyActor, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const db = await getStore();
        if (!db) return reply(503, { error: 'Review store unavailable.' });

        const [reviewSnap, correctionSnap] = await Promise.all([
          db.collection(REVIEWS_COLLECTION).limit(100).get(),
          db.collection(CORRECTIONS_COLLECTION).where('status', '==', 'pending_review').limit(50).get(),
        ]);

        const overlay = {};
        for (const doc of reviewSnap.docs || []) {
          overlay[doc.id] = doc.data();
        }
        const catalog = getPdsEposCatalog({ overlay, referenceDate: now(), includeRetired: true })
          .filter((r) => isJurisdictionPermitted(auth.actor.jurisdiction, r));

        const pendingCorrections = (correctionSnap.docs || [])
          .map((d) => d.data())
          .filter((c) => {
            const rec = PDS_EPOS_SOURCE_CATALOG.find((r) => r.id === c.recordId);
            return rec ? isJurisdictionPermitted(auth.actor.jurisdiction, rec) : false;
          });

        return reply(200, {
          reviewerId: auth.actor.id,
          jurisdiction: auth.actor.jurisdiction || '*',
          records: catalog,
          pendingCorrections,
        });
      }

      // 4. Maintainer GET /api/pds-epos-case-builder/audit
      if (method === 'GET' && action === 'audit') {
        const auth = await authorizeMaintainer(verifyActor, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const db = await getStore();
        if (!db) return reply(503, { error: 'Audit store unavailable.' });

        const snap = await db.collection(AUDIT_COLLECTION).orderBy('at', 'desc').limit(100).get();
        const entries = (snap.docs || []).map((d) => ({ id: d.id, ...d.data() }));
        return reply(200, { entries });
      }

      // 5. Maintainer POST /api/pds-epos-case-builder/review
      if (method === 'POST' && action === 'review') {
        const auth = await authorizeMaintainer(verifyActor, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const recordId = sanitizePlainText(parsed.value?.recordId || '', { max: 40, multiline: false });
        const record = PDS_EPOS_SOURCE_CATALOG.find((r) => r.id === recordId);

        const db = await getStore();
        if (!db) return reply(503, { error: 'Review store unavailable.' });

        const reviewRef = db.collection(REVIEWS_COLLECTION).doc(recordId || '_missing');
        const ts = now().toISOString();
        const dateOnly = ts.slice(0, 10);

        const outcome = await db.runTransaction(async (tx) => {
          const snap = await tx.get(reviewRef);
          const currentReview = snap?.exists ? snap.data() : null;
          const decision = validateReviewTransition({
            record,
            currentReview,
            action: parsed.value?.action,
            reason: parsed.value?.reason,
            expectedRevision: parsed.value?.expectedRevision,
            isJurisdictionAllowed: isJurisdictionPermitted(auth.actor.jurisdiction, record),
          });
          if (!decision.valid) {
            return { ok: false, status: decision.status, errors: decision.errors };
          }

          const nextDoc = {
            recordId: record.id,
            status: decision.nextStatus,
            revision: decision.nextRevision,
            lastAction: parsed.value.action,
            reason: decision.cleanReason,
            reviewer: auth.actor.id,
            reviewedAt: ts,
            lastVerifiedDate:
              parsed.value.action === 'approve' ? dateOnly : currentReview?.lastVerifiedDate || record.source.lastVerifiedDate,
          };
          tx.set(reviewRef, nextDoc);

          const auditId = `${record.id}-${decision.nextRevision}-${Date.now()}`;
          const auditRef = db.collection(AUDIT_COLLECTION).doc(auditId);
          tx.set(auditRef, {
            recordId: record.id,
            action: parsed.value.action,
            previousStatus: currentReview?.status || record.verificationStatus,
            nextStatus: decision.nextStatus,
            revision: decision.nextRevision,
            reason: decision.cleanReason,
            reviewer: auth.actor.id,
            at: ts,
          });

          if (parsed.value?.correctionReceiptCode) {
            const corCode = sanitizePlainText(parsed.value.correctionReceiptCode, { max: 40, multiline: false });
            if (corCode) {
              tx.set(
                db.collection(CORRECTIONS_COLLECTION).doc(corCode),
                { status: 'resolved', resolvedBy: auth.actor.id, resolvedAt: ts },
                { merge: true }
              );
            }
          }

          return { ok: true, status: 200, review: nextDoc };
        });

        if (!outcome.ok) {
          return reply(outcome.status, { error: outcome.errors[0], errors: outcome.errors });
        }
        return reply(200, { review: outcome.review });
      }

      return reply(404, { error: `Unknown PDS ePoS route: ${method} /${action}` });
    } catch {
      return reply(500, { error: 'Internal server error handling PDS ePoS request.' });
    }
  };
}

export default createPdsEposCaseBuilderHandler();
