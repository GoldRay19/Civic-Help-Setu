/**
 * Serverless API handler for Municipal Parking Fee Dispute and Digital Receipt Verification (#4318).
 *
 * Routes (mounted at /api/parking-fee-dispute via api/[...path].js):
 *   GET  /api/parking-fee-dispute              Public catalog + live review status metadata (no PII)
 *   POST /api/parking-fee-dispute/corrections  Public rate-limited correction or classification appeal (zero PII)
 *   GET  /api/parking-fee-dispute/reviews      Maintainer-only review queue & pending corrections
 *   GET  /api/parking-fee-dispute/audit        Maintainer-only append-only review audit trail
 *   POST /api/parking-fee-dispute/review       Maintainer-only approve / correct / retire / reopen
 *   POST /api/parking-fee-dispute/correction-decision  Maintainer-only resolve / dismiss / escalate appeal or correction
 *
 * Security invariants:
 *  - Maintainer role comes strictly from verified Clerk JWT + publicMetadata (never email/displayName).
 *  - Jurisdiction scoping enforced server-side when operator metadata restricts jurisdiction.
 *  - Public endpoints return sanitized metadata only — never citizen notes, names, emails, or IPs.
 *  - Optimistic concurrency (`revision`) prevents silent overwrite of concurrent maintainer edits.
 *  - Rate limiting and single-flight deduplication protect public submission endpoints.
 *  - All relative imports carry explicit `.js` extensions for plain Node ESM runtime compatibility.
 */

import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, createSingleFlight, clientKey } from '../abuseGuard.js';
import {
  CORRECTION_RESOLUTION_ACTIONS,
  REVIEW_ACTIONS,
} from '../../../src/constants/parkingDispute.js';
import {
  PARKING_CATALOG_VERSION,
  PARKING_TARIFF_CATALOG,
} from '../../../src/data/parkingTariffCatalog.js';
import {
  computeParkingRecordDiff,
  getParkingCatalog,
  validateCorrectionPayload,
  validateCorrectionResolution,
  validateReviewTransition,
} from '../../../src/services/parkingDisputeEngine.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

const REVIEWS_COLLECTION = 'parkingTariffReviews';
const CORRECTIONS_COLLECTION = 'parkingCorrectionReports';
const AUDIT_COLLECTION = 'parkingReviewAudit';

const defaultLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

function parseBody(raw) {
  if (typeof raw === 'string') {
    if (raw.length > 16 * 1024) return { tooLarge: true };
    try {
      const parsed = JSON.parse(raw);
      return { value: parsed };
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
    .replace(/^\/api\/(?:v\d+\/)?parking-fee-dispute\/?/, '')
    .replace(/^\/+|\/+$/g, '');
}

function isJurisdictionPermitted(actorJurisdiction, record) {
  if (!actorJurisdiction || actorJurisdiction === '*') return true;
  const scope = String(actorJurisdiction).trim().toLowerCase();
  if (!scope) return false;
  const candidates = [
    record?.id,
    record?.jurisdiction?.state,
    record?.jurisdiction?.municipality,
    record?.jurisdiction?.district,
  ]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());
  return candidates.includes(scope);
}

function makeReceiptCode(recordId, timestamp) {
  const seed = `${recordId}|${timestamp}|PARKING_CORRECTION`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `PRK-COR-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

export function createParkingFeeDisputeHandler({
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
      // 1. Public GET /api/parking-fee-dispute
      if (method === 'GET' && action === '') {
        let reviewOverlay = {};
        let liveReviewStatus = 'unavailable';

        try {
          const db = await getStore();
          if (db) {
            const refs = PARKING_TARIFF_CATALOG.map((row) =>
              db.collection(REVIEWS_COLLECTION).doc(row.id)
            );
            const docs = typeof db.getAll === 'function'
              ? await db.getAll(...refs)
              : await Promise.all(refs.map((r) => r.get()));
            reviewOverlay = Object.fromEntries(
              docs.map((doc) => {
                const data = doc.data() || {};
                const state = ['approved', 'pending_review', 'needs_correction', 'retired'].includes(data.state)
                  ? data.state
                  : 'approved';
                return [
                  doc.id,
                  {
                    state,
                    revision: Number.isInteger(data.revision) ? data.revision : 0,
                    // Never expose citizen free-text notes on public read
                    reason: null,
                  },
                ];
              })
            );
            liveReviewStatus = 'connected';
          }
        } catch {
          liveReviewStatus = 'unavailable';
        }

        const records = getParkingCatalog({ reviewOverlay, referenceDate: now() });
        return reply(200, {
          ok: true,
          catalogVersion: PARKING_CATALOG_VERSION,
          liveReviewStatus,
          partialData: liveReviewStatus !== 'connected',
          records,
          notice:
            'Official source references only. Discrepancies are user observations, not verified rulings or submitted complaints.',
        });
      }

      // 2. Maintainer-only GET /reviews
      if (method === 'GET' && action === 'reviews') {
        const actor = await verifyActor(req);
        if (!actor?.ok) {
          return reply(actor?.status || 401, { error: actor?.error || 'Authentication required.' });
        }
        if (actor.role !== 'admin' || !actor.actorId) {
          return reply(403, { error: 'Maintainer admin role required.' });
        }

        const db = await getStore();
        if (!db) {
          return reply(503, { error: 'Review store is temporarily unavailable.' });
        }

        const refs = PARKING_TARIFF_CATALOG.map((row) =>
          db.collection(REVIEWS_COLLECTION).doc(row.id)
        );
        const docs = typeof db.getAll === 'function'
          ? await db.getAll(...refs)
          : await Promise.all(refs.map((r) => r.get()));

        const items = PARKING_TARIFF_CATALOG
          .filter((row) => isJurisdictionPermitted(actor.jurisdiction, row))
          .map((row) => {
            const snap = docs.find((d) => d.id === row.id);
            const data = snap?.data() || {};
            return {
              recordId: row.id,
              title: row.title,
              issuingAuthority: row.issuingAuthority,
              jurisdiction: row.jurisdiction,
              lastVerifiedDate: row.source?.lastVerifiedDate || null,
              state: data.state || 'approved',
              revision: Number.isInteger(data.revision) ? data.revision : 0,
              lastReason: data.lastReason || null,
              lastReviewedBy: data.lastReviewedBy || null,
              lastReviewedAt: data.lastReviewedAt || null,
            };
          });

        let pendingCorrections = [];
        try {
          const snap = await db
            .collection(CORRECTIONS_COLLECTION)
            .where('status', '==', 'pending_review')
            .limit(50)
            .get();
          pendingCorrections = (snap?.docs || [])
            .map((d) => d.data())
            .filter((item) => {
              if (item.recordId === 'CASE-CLASSIFICATION') {
                return !actor.jurisdiction || actor.jurisdiction === '*';
              }
              const rec = PARKING_TARIFF_CATALOG.find((r) => r.id === item.recordId);
              return rec && isJurisdictionPermitted(actor.jurisdiction, rec);
            });
        } catch {
          pendingCorrections = [];
        }

        return reply(200, { ok: true, items, pendingCorrections });
      }

      // 3. Maintainer-only GET /audit
      if (method === 'GET' && action === 'audit') {
        const actor = await verifyActor(req);
        if (!actor?.ok) {
          return reply(actor?.status || 401, { error: actor?.error || 'Authentication required.' });
        }
        if (actor.role !== 'admin' || !actor.actorId) {
          return reply(403, { error: 'Maintainer admin role required.' });
        }

        const db = await getStore();
        if (!db) {
          return reply(503, { error: 'Audit store is temporarily unavailable.' });
        }

        const snap = await db
          .collection(AUDIT_COLLECTION)
          .orderBy('at', 'desc')
          .limit(50)
          .get();

        const entries = (snap?.docs || [])
          .map((d) => d.data())
          .filter((entry) => {
            if (entry.recordId === 'CASE-CLASSIFICATION') {
              return !actor.jurisdiction || actor.jurisdiction === '*';
            }
            const rec = PARKING_TARIFF_CATALOG.find((r) => r.id === entry.recordId);
            return rec && isJurisdictionPermitted(actor.jurisdiction, rec);
          });

        return reply(200, { ok: true, entries });
      }

      // 4. Public rate-limited POST /corrections
      if (method === 'POST' && action === 'corrections') {
        const key = clientKey(req.headers || {});
        if (key) {
          const rate = rateLimiter.take(key);
          if (!rate.allowed) {
            res.setHeader('Retry-After', String(rate.retryAfterSeconds));
            return reply(429, {
              error: 'Too many correction submissions. Please wait before trying again.',
              retryAfterSeconds: rate.retryAfterSeconds,
            });
          }
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Request payload is too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Malformed JSON body.' });

        const check = validateCorrectionPayload(parsed.value);
        if (!check.valid) {
          return reply(400, { error: 'Validation failed.', details: check.errors });
        }

        const {
          recordId,
          reason,
          details,
          officialSourceUrl,
          submissionKind = 'record_correction',
          appealTarget = null,
        } = parsed.value;
        const cleanDetails = sanitizePlainText(details, { max: 1200, multiline: true });
        const cleanUrl = officialSourceUrl ? String(officialSourceUrl).trim() : null;
        const normalizedKind = submissionKind === 'classification_appeal' ? 'classification_appeal' : 'record_correction';
        const normalizedTarget = appealTarget ? String(appealTarget).trim() : null;

        const flightKey = `corr:${key || 'anon'}:${normalizedKind}:${recordId}:${reason}`;
        return singleFlight.run(flightKey, async () => {
          const db = await getStore();
          if (!db) {
            return reply(503, { error: 'Correction queue is temporarily unavailable.' });
          }

          const timestamp = now().toISOString();
          const receiptCode = makeReceiptCode(recordId, timestamp);
          const record = {
            receiptCode,
            submissionKind: normalizedKind,
            appealTarget: normalizedTarget,
            recordId: recordId.trim(),
            reason,
            details: cleanDetails,
            officialSourceUrl: cleanUrl,
            status: 'pending_review',
            submittedAt: timestamp,
            // No reporter email, name, phone, or IP stored
          };

          await db.collection(CORRECTIONS_COLLECTION).doc(receiptCode).set(record);

          return reply(201, {
            ok: true,
            receiptCode,
            submissionKind: normalizedKind,
            status: 'pending_review',
            submittedAt: timestamp,
            message:
              normalizedKind === 'classification_appeal'
                ? 'Classification/mapping appeal queued for maintainer review. This does NOT submit a parking complaint to any authority.'
                : 'Correction request queued for maintainer review. This does NOT submit a parking complaint to any authority.',
          });
        });
      }

      // 5. Maintainer-only POST /review (optimistic concurrency + append-only audit log)
      if (method === 'POST' && action === 'review') {
        const actor = await verifyActor(req);
        if (!actor?.ok) {
          return reply(actor?.status || 401, { error: actor?.error || 'Authentication required.' });
        }
        if (actor.role !== 'admin' || !actor.actorId) {
          return reply(403, { error: 'Maintainer admin role required.' });
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Request payload is too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Malformed JSON body.' });

        const check = validateReviewTransition(parsed.value);
        if (!check.valid) {
          return reply(400, { error: 'Validation failed.', details: check.errors });
        }

        const { recordId, action: reviewAction, reason, revision } = parsed.value;
        const catalogRecord = PARKING_TARIFF_CATALOG.find((r) => r.id === recordId.trim());
        if (!catalogRecord) {
          return reply(404, { error: 'Catalog record not found.' });
        }
        if (!isJurisdictionPermitted(actor.jurisdiction, catalogRecord)) {
          return reply(403, { error: 'Maintainer jurisdiction does not cover this record.' });
        }

        const db = await getStore();
        if (!db) {
          return reply(503, { error: 'Review store is temporarily unavailable.' });
        }

        const cleanReason = sanitizePlainText(reason, { max: 400, multiline: false });
        const nextState = REVIEW_ACTIONS[reviewAction];
        const timestamp = now().toISOString();
        const ref = db.collection(REVIEWS_COLLECTION).doc(catalogRecord.id);

        const result = await db.runTransaction(async (tx) => {
          const snap = await tx.get(ref);
          const current = snap?.data() || { state: 'approved', revision: 0 };
          if ((Number.isInteger(current.revision) ? current.revision : 0) !== revision) {
            return { status: 409, error: 'Record revision conflict. Reload the queue and retry.' };
          }
          if (current.state === 'retired' && reviewAction !== 'reopen') {
            return { status: 409, error: 'Retired records must be reopened before further changes.' };
          }
          const next = {
            recordId: catalogRecord.id,
            state: nextState,
            revision: revision + 1,
            lastReason: cleanReason,
            lastReviewedBy: actor.actorId,
            lastReviewedAt: timestamp,
          };
          const changes = computeParkingRecordDiff(current, next);
          tx.set(ref, next);

          const auditId = `${catalogRecord.id}_r${next.revision}`;
          tx.set(db.collection(AUDIT_COLLECTION).doc(auditId), {
            auditId,
            recordId: catalogRecord.id,
            action: reviewAction,
            previousState: current.state || 'approved',
            nextState,
            revision: next.revision,
            changes,
            reason: cleanReason,
            actorId: actor.actorId,
            at: timestamp,
          });
          return { status: 200, data: next, changes };
        });

        if (result.status !== 200) {
          return reply(result.status, { error: result.error });
        }
        return reply(200, { ok: true, review: result.data, changes: result.changes });
      }

      // 6. Maintainer-only POST /correction-decision (resolve / dismiss / escalate correction or appeal)
      if (method === 'POST' && action === 'correction-decision') {
        const actor = await verifyActor(req);
        if (!actor?.ok) {
          return reply(actor?.status || 401, { error: actor?.error || 'Authentication required.' });
        }
        if (actor.role !== 'admin' || !actor.actorId) {
          return reply(403, { error: 'Maintainer admin role required.' });
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Request payload is too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Malformed JSON body.' });

        const check = validateCorrectionResolution(parsed.value);
        if (!check.valid) {
          return reply(400, { error: 'Validation failed.', details: check.errors });
        }

        const db = await getStore();
        if (!db) {
          return reply(503, { error: 'Correction store is temporarily unavailable.' });
        }

        const receiptCode = parsed.value.receiptCode.trim();
        const ref = db.collection(CORRECTIONS_COLLECTION).doc(receiptCode);
        const snap = await ref.get();
        const existing = snap?.data ? snap.data() : null;
        if (!existing) {
          return reply(404, { error: 'Correction or appeal receipt not found.' });
        }

        if (existing.recordId === 'CASE-CLASSIFICATION') {
          if (actor.jurisdiction && actor.jurisdiction !== '*') {
            return reply(403, { error: 'Maintainer jurisdiction does not cover cross-jurisdiction appeals.' });
          }
        } else {
          const catalogRecord = PARKING_TARIFF_CATALOG.find((r) => r.id === existing.recordId);
          if (catalogRecord && !isJurisdictionPermitted(actor.jurisdiction, catalogRecord)) {
            return reply(403, { error: 'Maintainer jurisdiction does not cover this record.' });
          }
        }

        const cleanReason = sanitizePlainText(parsed.value.resolutionReason, { max: 400, multiline: false });
        const nextStatus = CORRECTION_RESOLUTION_ACTIONS[parsed.value.resolution];
        const timestamp = now().toISOString();
        const updated = {
          ...existing,
          status: nextStatus,
          resolutionReason: cleanReason,
          resolvedBy: actor.actorId,
          resolvedAt: timestamp,
        };
        await ref.set(updated);

        const auditId = `COR_${receiptCode}_${nextStatus}`;
        await db.collection(AUDIT_COLLECTION).doc(auditId).set({
          auditId,
          recordId: existing.recordId,
          receiptCode,
          action: 'correction_decision',
          previousState: existing.status || 'pending_review',
          nextState: nextStatus,
          revision: 1,
          changes: [{ field: 'correctionStatus', before: existing.status || 'pending_review', after: nextStatus }],
          reason: cleanReason,
          actorId: actor.actorId,
          at: timestamp,
        });

        return reply(200, { ok: true, correction: updated });
      }

      if (!['GET', 'POST'].includes(method)) {
        res.setHeader('Allow', 'GET, POST');
        return reply(405, { error: 'Method not allowed.' });
      }

      return reply(404, { error: 'Unknown parking-fee-dispute route.' });
    } catch {
      return reply(503, { error: 'Service temporarily unavailable.' });
    }
  };
}

export default createParkingFeeDisputeHandler();
