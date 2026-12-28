/**
 * Serverless API handler for the Government Hospital Queue Transparency and
 * Appointment Access Navigator (#4301).
 *
 * Routes (mounted at /api/hospital-queue-navigator via api/[...path].js):
 *   GET  /api/hospital-queue-navigator/catalog              Public multi-state catalog + review overlays (zero PII)
 *   POST /api/hospital-queue-navigator/corrections          Public rate-limited zero-PII correction or appeal
 *   GET  /api/hospital-queue-navigator/reviews              Maintainer-only review queue & pending corrections
 *   GET  /api/hospital-queue-navigator/audit                Maintainer-only append-only review audit trail
 *   POST /api/hospital-queue-navigator/review               Maintainer-only approve / correct / needs_correction / retire / reopen
 *   POST /api/hospital-queue-navigator/correction-decision  Maintainer-only resolve / dismiss / escalate request
 *
 * Security invariants:
 *  - Maintainer authorization uses verified Clerk JWT + `publicMetadata.role` (never email or displayName).
 *  - Jurisdiction scope is enforced server-side when reviewer metadata specifies a jurisdiction.
 *  - Rate limiting, 16 KB body limit, PII blocking, and single-flight deduplication protect public endpoints.
 *  - Optimistic concurrency (`expectedRevision`) prevents silent overwrites (`409`).
 *  - All relative imports use explicit `.js` extensions for Node ESM compatibility.
 */

import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { clientKey, createRateLimiter, createSingleFlight } from '../abuseGuard.js';
import {
  HOSPITAL_QUEUE_CATALOG_VERSION,
  HOSPITAL_QUEUE_SOURCE_CATALOG,
} from '../../../src/data/hospitalQueueNavigatorCatalog.js';
import {
  FRESHNESS_MAX_AGE_DAYS,
  HOSPITAL_QUEUE_SCHEMA_VERSION,
} from '../../../src/constants/hospitalQueueNavigator.js';
import {
  computeRecordDiff,
  getHospitalQueueCatalog,
  validateCorrectionPayload,
  validateCorrectionResolution,
  validateReviewTransition,
} from '../../../src/services/hospitalQueueNavigatorEngine.js';

const REVIEWS_COLLECTION = 'hospitalQueueNavigatorReviews';
const CORRECTIONS_COLLECTION = 'hospitalQueueNavigatorCorrections';
const AUDIT_COLLECTION = 'hospitalQueueNavigatorAudit';

const defaultRateLimiter = createRateLimiter({ limit: 12, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

const STATE_ALIASES = Object.freeze({
  mh: 'maharashtra',
  tn: 'tamil nadu',
  ka: 'karnataka',
  dl: 'delhi',
  up: 'uttar pradesh',
  wb: 'west bengal',
});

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
    .replace(/^\/api\/(?:v\d+\/)?hospital-queue-navigator\/?/, '')
    .replace(/^\/+|\/+$/g, '');
}

function isJurisdictionPermitted(actorJurisdiction, record) {
  if (!actorJurisdiction || actorJurisdiction === '*') return true;
  const rawScope = String(actorJurisdiction).trim().toLowerCase();
  if (!rawScope) return false;
  const normalizedScope = STATE_ALIASES[rawScope] || rawScope;
  const candidates = [
    record?.id,
    record?.jurisdiction?.state,
    record?.jurisdiction?.district,
    record?.jurisdiction?.municipality,
  ]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());
  return candidates.includes(rawScope) || candidates.includes(normalizedScope);
}

function makeReceiptCode(seedKey, timestamp) {
  const seed = `${seedKey}|${timestamp}|HOSPITAL_QUEUE_NAVIGATOR_CORRECTION`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `HQN-COR-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

async function authorizeMaintainer(verifyActor, req) {
  let actor;
  try {
    actor = await verifyActor(req);
  } catch {
    return { ok: false, status: 401, error: 'Authentication verification failed.' };
  }
  if (!actor || actor.ok === false) {
    return {
      ok: false,
      status: actor?.status || 401,
      error: actor?.error || 'Authentication required.',
    };
  }
  const resolvedId = actor.actorId || actor.id;
  if (actor.role !== 'admin' || !resolvedId) {
    return {
      ok: false,
      status: 403,
      error: 'Maintainer role required (verified server-side from Clerk metadata).',
    };
  }
  return {
    ok: true,
    actor: {
      id: resolvedId,
      role: actor.role,
      jurisdiction: actor.jurisdiction || '*',
    },
  };
}

function extractReviewOverlays(docs = []) {
  const overlays = {};
  for (const doc of docs) {
    const data = doc && typeof doc.data === 'function' ? doc.data() : null;
    if (!data || typeof data !== 'object') continue;
    if (data.statusOverride) {
      overlays[doc.id] = {
        statusOverride: data.statusOverride,
        revision: data.revision ?? 0,
        correctedUrl: data.correctedUrl !== undefined ? data.correctedUrl : undefined,
        correctedRequirement: data.correctedRequirement || null,
        correctedLastVerifiedDate: data.correctedLastVerifiedDate || null,
        recordVersion: data.recordVersion,
        lastAction: data.lastAction || null,
        lastReviewedAt: data.lastReviewedAt || null,
        lastReviewedBy: data.lastReviewedBy || null,
        lastReason: data.lastReason || null,
        pendingFlag: Boolean(data.pendingFlag),
      };
    }
  }
  return overlays;
}

export function handlerFor({
  verify = defaultVerifyApprovalActor,
  verifyActor,
  store = getFirestoreAdmin,
  getStore,
  limiter = defaultRateLimiter,
  rateLimiter,
  singleFlight = defaultSingleFlight,
  now = () => new Date(),
} = {}) {
  const effectiveVerify = verifyActor || verify;
  const effectiveGetStore = getStore || store;
  const effectiveLimiter = rateLimiter || limiter;

  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');

    const method = (req.method || 'GET').toUpperCase();
    const action = getAction(req);
    const reply = (code, data = {}) => res.status(code).json(data);

    try {
      // ── 1. Public GET /api/hospital-queue-navigator/catalog ─────────────────
      if (method === 'GET' && (action === '' || action === 'catalog')) {
        let liveReviewStatus = 'unavailable';
        let reviewOverlays = {};
        try {
          const db = await effectiveGetStore();
          if (db) {
            const refs = HOSPITAL_QUEUE_SOURCE_CATALOG.map((row) =>
              db.collection(REVIEWS_COLLECTION).doc(row.id)
            );
            const docs =
              typeof db.getAll === 'function'
                ? await db.getAll(...refs)
                : await Promise.all(refs.map((r) => r.get()));
            reviewOverlays = extractReviewOverlays(docs);
            liveReviewStatus = 'connected';
          }
        } catch {
          liveReviewStatus = 'unavailable';
        }

        const items = getHospitalQueueCatalog({
          reviewOverlays,
          referenceDate: now(),
          includeRetired: false,
        });

        return reply(200, {
          schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
          catalogVersion: HOSPITAL_QUEUE_CATALOG_VERSION,
          liveReviewStatus,
          freshnessPolicyDays: FRESHNESS_MAX_AGE_DAYS,
          items,
        });
      }

      // ── 2. Public POST /api/hospital-queue-navigator/corrections ────────────
      if (method === 'POST' && action === 'corrections') {
        const key = clientKey(req.headers || {});
        const limitCheck = effectiveLimiter.take(key);
        if (!limitCheck.allowed) {
          if (limitCheck.retryAfterSeconds) {
            res.setHeader('Retry-After', String(limitCheck.retryAfterSeconds));
          }
          return reply(429, {
            error: 'Too many correction requests. Wait before submitting again.',
            retryAfterSeconds: limitCheck.retryAfterSeconds || 60,
          });
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const validation = validateCorrectionPayload(parsed.value);
        if (!validation.valid) {
          return reply(400, { error: validation.error, errors: [validation.error] });
        }

        const currentNow = now();
        const ts = currentNow.toISOString();
        const s = validation.sanitized;
        const dedupKey = `${key || 'anon'}:${s.submissionKind}:${s.recordId}:${s.reason}:${s.note.slice(0, 64)}`;
        const isAppeal = s.submissionKind === 'classification_appeal';

        const result = await singleFlight.run(dedupKey, async () => {
          const receiptCode = makeReceiptCode(
            `${s.recordId}|${s.reason}|${s.note}`,
            currentNow.getTime()
          );
          const db = await effectiveGetStore();
          if (!db) {
            return { persisted: false, receiptCode, queuedAt: ts };
          }
          await db.collection(CORRECTIONS_COLLECTION).doc(receiptCode).set({
            receiptCode,
            submissionKind: s.submissionKind,
            appealTarget: s.appealTarget,
            recordId: s.recordId,
            reason: s.reason,
            note: s.note,
            suggestedUrl: s.suggestedUrl,
            status: 'pending_review',
            createdAt: ts,
          });
          return { persisted: true, receiptCode, queuedAt: ts };
        });

        return reply(result.persisted ? 201 : 202, {
          status: 'pending_review',
          submissionKind: s.submissionKind,
          receiptCode: result.receiptCode,
          queuedAt: result.queuedAt,
          persisted: result.persisted,
          message: result.persisted
            ? isAppeal
              ? 'Classification/routing appeal queued for maintainer review. No hospital complaint or appointment was submitted.'
              : 'Correction request queued for maintainer review. Live records stay unchanged until verified.'
            : 'Live review store is currently unavailable; request validated locally only.',
        });
      }

      // ── 3. Maintainer GET /api/hospital-queue-navigator/reviews ─────────────
      if (method === 'GET' && action === 'reviews') {
        const auth = await authorizeMaintainer(effectiveVerify, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const db = await effectiveGetStore();
        if (!db) return reply(503, { error: 'Review store unavailable.' });

        const [reviewSnap, correctionSnap] = await Promise.all([
          db.collection(REVIEWS_COLLECTION).limit(100).get(),
          db.collection(CORRECTIONS_COLLECTION).where('status', '==', 'pending_review').limit(50).get(),
        ]);

        const reviewOverlays = extractReviewOverlays(reviewSnap.docs || []);
        const catalog = getHospitalQueueCatalog({
          reviewOverlays,
          referenceDate: now(),
          includeRetired: true,
        }).filter((r) => isJurisdictionPermitted(auth.actor.jurisdiction, r));

        const pendingCorrections = (correctionSnap.docs || [])
          .map((d) => d.data())
          .filter((c) => {
            if (c.recordId === 'CASE-CLASSIFICATION') {
              return !auth.actor.jurisdiction || auth.actor.jurisdiction === '*';
            }
            const rec = HOSPITAL_QUEUE_SOURCE_CATALOG.find((r) => r.id === c.recordId);
            return rec ? isJurisdictionPermitted(auth.actor.jurisdiction, rec) : false;
          });

        return reply(200, {
          reviewerId: auth.actor.id,
          jurisdiction: auth.actor.jurisdiction || '*',
          records: catalog,
          pendingCorrections,
        });
      }

      // ── 4. Maintainer GET /api/hospital-queue-navigator/audit ───────────────
      if (method === 'GET' && action === 'audit') {
        const auth = await authorizeMaintainer(effectiveVerify, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const db = await effectiveGetStore();
        if (!db) return reply(503, { error: 'Audit store unavailable.' });

        const snap = await db.collection(AUDIT_COLLECTION).orderBy('at', 'desc').limit(100).get();
        const entries = (snap.docs || [])
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((entry) => {
            if (!auth.actor.jurisdiction || auth.actor.jurisdiction === '*') return true;
            if (entry.recordId === 'CASE-CLASSIFICATION') return false;
            const rec = HOSPITAL_QUEUE_SOURCE_CATALOG.find((r) => r.id === entry.recordId);
            return rec ? isJurisdictionPermitted(auth.actor.jurisdiction, rec) : false;
          });

        return reply(200, { entries });
      }

      // ── 5. Maintainer POST /api/hospital-queue-navigator/review ─────────────
      if (method === 'POST' && action === 'review') {
        const auth = await authorizeMaintainer(effectiveVerify, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const recordId = parsed.value?.recordId;
        const record = HOSPITAL_QUEUE_SOURCE_CATALOG.find((r) => r.id === recordId);
        if (!record) return reply(400, { error: 'Unknown catalog recordId.' });
        if (!isJurisdictionPermitted(auth.actor.jurisdiction, record)) {
          return reply(403, { error: 'Reviewer jurisdiction scope does not cover this record.' });
        }

        const db = await effectiveGetStore();
        if (!db) return reply(503, { error: 'Review store unavailable.' });

        const currentNow = now();
        const ts = currentNow.toISOString();
        const reviewRef = db.collection(REVIEWS_COLLECTION).doc(record.id);

        const outcome = await db.runTransaction(async (tx) => {
          const snap = await tx.get(reviewRef);
          const currentReview = snap && typeof snap.data === 'function' ? snap.data() : null;
          const transition = validateReviewTransition(currentReview, parsed.value, ts);
          if (!transition.valid) {
            return {
              ok: false,
              status: transition.conflict ? 409 : 400,
              error: transition.error,
            };
          }

          const nextDoc = {
            ...transition.nextOverlay,
            lastReviewedBy: auth.actor.id,
          };

          const baselineBefore = currentReview || {
            statusOverride: record.verificationStatus,
            revision: 0,
            correctedUrl: record.source.url,
            correctedRequirement: record.officialRequirement,
            correctedLastVerifiedDate: record.source.lastVerifiedDate,
            recordVersion: record.recordVersion,
            pendingFlag: false,
          };
          const changes = computeRecordDiff(baselineBefore, nextDoc);

          tx.set(reviewRef, nextDoc);

          const auditId = `${record.id}-rev-${nextDoc.revision}-${currentNow.getTime()}`;
          tx.set(db.collection(AUDIT_COLLECTION).doc(auditId), {
            recordId: record.id,
            action: nextDoc.lastAction,
            previousStatus: baselineBefore.statusOverride || record.verificationStatus,
            nextStatus: nextDoc.statusOverride,
            revision: nextDoc.revision,
            changes,
            reason: nextDoc.lastReason,
            reviewer: auth.actor.id,
            at: ts,
            linkedReceiptCode: parsed.value?.linkedReceiptCode || null,
          });

          if (
            typeof parsed.value?.linkedReceiptCode === 'string' &&
            parsed.value.linkedReceiptCode.trim()
          ) {
            tx.set(
              db.collection(CORRECTIONS_COLLECTION).doc(parsed.value.linkedReceiptCode.trim()),
              { status: 'resolved', resolvedBy: auth.actor.id, resolvedAt: ts },
              { merge: true }
            );
          }

          return {
            ok: true,
            status: 200,
            review: nextDoc,
            changes,
            auditId,
          };
        });

        if (!outcome.ok) {
          return reply(outcome.status, { error: outcome.error, errors: [outcome.error] });
        }

        return reply(200, {
          review: outcome.review,
          changes: outcome.changes,
          auditId: outcome.auditId,
        });
      }

      // ── 6. Maintainer POST /api/hospital-queue-navigator/correction-decision ─
      if (method === 'POST' && action === 'correction-decision') {
        const auth = await authorizeMaintainer(effectiveVerify, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const check = validateCorrectionResolution(parsed.value);
        if (!check.valid) {
          return reply(400, { error: check.error, errors: [check.error] });
        }
        const { receiptCode, resolution, resolutionReason } = check.sanitized;

        const db = await effectiveGetStore();
        if (!db) return reply(503, { error: 'Review store unavailable.' });

        const corrRef = db.collection(CORRECTIONS_COLLECTION).doc(receiptCode);
        const corrDoc = await corrRef.get();
        if (!corrDoc?.exists) {
          return reply(404, { error: 'Correction or appeal receipt not found.' });
        }
        const corrData = corrDoc.data() || {};
        if (corrData.recordId === 'CASE-CLASSIFICATION') {
          if (auth.actor.jurisdiction && auth.actor.jurisdiction !== '*') {
            return reply(403, { error: 'Reviewer jurisdiction scope does not cover national appeals.' });
          }
        } else {
          const matchedRecord = HOSPITAL_QUEUE_SOURCE_CATALOG.find((r) => r.id === corrData.recordId);
          if (matchedRecord && !isJurisdictionPermitted(auth.actor.jurisdiction, matchedRecord)) {
            return reply(403, { error: 'Reviewer jurisdiction scope does not cover this record.' });
          }
        }

        const currentNow = now();
        const ts = currentNow.toISOString();
        const previousStatus = corrData.status || 'pending_review';
        const updatedCorrection = {
          ...corrData,
          status: resolution,
          resolutionReason,
          resolvedBy: auth.actor.id,
          resolvedAt: ts,
        };
        await corrRef.set(updatedCorrection, { merge: true });

        const auditId = `COR-${receiptCode}-${currentNow.getTime()}`;
        await db.collection(AUDIT_COLLECTION).doc(auditId).set({
          recordId: corrData.recordId || 'CASE-CLASSIFICATION',
          action: 'correction_decision',
          receiptCode,
          previousStatus,
          nextStatus: resolution,
          revision: 1,
          changes: [{ field: 'correctionStatus', before: previousStatus, after: resolution }],
          reason: resolutionReason,
          reviewer: auth.actor.id,
          at: ts,
        });

        return reply(200, {
          ok: true,
          correction: updatedCorrection,
          auditId,
        });
      }

      return reply(404, { error: `Unknown hospital queue navigator route: ${method} /${action}` });
    } catch {
      return reply(500, { error: 'Internal server error handling hospital queue navigator request.' });
    }
  };
}

export default handlerFor();
