/**
 * Serverless API handler for the Traffic E-Challan Evidence Review and Grievance
 * Preparation Workspace (#4299, backward-compatible with #4319).
 *
 * Routes (mounted at /api/traffic-echallan-review via api/[...path].js):
 *   GET  /api/traffic-echallan-review                      Legacy review state map (#4319)
 *   POST /api/traffic-echallan-review                      Legacy fixed-reason report / review (#4319)
 *   GET  /api/traffic-echallan-review/catalog              Public multi-state catalog + live review overlay (zero PII)
 *   POST /api/traffic-echallan-review/corrections          Public rate-limited zero-PII correction or appeal
 *   GET  /api/traffic-echallan-review/reviews              Maintainer-only review queue & pending corrections
 *   GET  /api/traffic-echallan-review/audit                Maintainer-only append-only review audit trail
 *   POST /api/traffic-echallan-review/review               Maintainer-only approve / correct / needs_correction / retire / reopen
 *   POST /api/traffic-echallan-review/correction-decision  Maintainer-only resolve / dismiss / escalate request
 *
 * Security invariants:
 *  - Maintainer role comes strictly from verified Clerk JWT + publicMetadata.role (never email/displayName).
 *  - Jurisdiction scoping is enforced server-side when reviewer metadata specifies a jurisdiction.
 *  - Rate limiting and single-flight deduplication protect public write endpoints.
 *  - Optimistic concurrency (`expectedRevision`) prevents silent overwrites (`409`).
 *  - All relative imports use explicit `.js` extensions for Node ESM runtime compatibility.
 */

import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, createSingleFlight, clientKey } from '../abuseGuard.js';
import {
  records as legacyRecords,
  indexRecords as indexLegacyRecords,
  reasons as legacyReasons,
  actions as legacyActions,
} from '../../../src/features/challanReview/catalog.js';
import {
  CHALLAN_CATALOG_VERSION,
  CHALLAN_SOURCE_CATALOG,
} from '../../../src/data/trafficChallanReviewCatalog.js';
import {
  CHALLAN_SCHEMA_VERSION,
  FRESHNESS_MAX_AGE_DAYS,
} from '../../../src/constants/trafficChallanReview.js';
import {
  computeRecordDiff,
  getChallanCatalog,
  validateCorrectionPayload,
  validateCorrectionResolution,
  validateReviewTransition,
} from '../../../src/services/trafficChallanReviewEngine.js';

const LEGACY_CATALOG = indexLegacyRecords(legacyRecords);
const LEGACY_INITIAL = { state: 'approved', revision: 0, reason: null };

const REVIEWS_COLLECTION = 'challanSourceReviews';
const CORRECTIONS_COLLECTION = 'challanCorrectionReports';
const AUDIT_COLLECTION = 'challanReviewAudit';

const defaultRateLimiter = createRateLimiter({ limit: 12, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

const STATE_ALIASES = Object.freeze({
  dl: 'delhi',
  mh: 'maharashtra',
  tn: 'tamil nadu',
  ka: 'karnataka',
  up: 'uttar pradesh',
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
    .replace(/^\/api\/(?:v\d+\/)?traffic-echallan-review\/?/, '')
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
  const seed = `${seedKey}|${timestamp}|CHALLAN_REVIEW_CORRECTION`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `ECR-COR-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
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
    if (!data.statusOverride && data.state === 'retired') {
      overlays[doc.id] = { statusOverride: 'retired', revision: data.revision ?? 0 };
      continue;
    }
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
      // ── Legacy Root Endpoints (backward-compatible with #4319 tests) ────────
      if (action === '') {
        if (!['GET', 'POST'].includes(method)) return reply(405, { error: 'Method not allowed.' });

        if (method === 'GET') {
          const db = await effectiveGetStore();
          if (!db) return reply(503, { error: 'Review store unavailable.' });
          const refs = LEGACY_CATALOG.map((row) => db.collection(REVIEWS_COLLECTION).doc(row.id));
          const docs =
            typeof db.getAll === 'function'
              ? await db.getAll(...refs)
              : await Promise.all(refs.map((r) => r.get()));
          return reply(
            200,
            Object.fromEntries(
              docs.map((doc) => {
                const { state, revision, reason } =
                  (doc && typeof doc.data === 'function' ? doc.data() : null) || LEGACY_INITIAL;
                return [
                  doc.id,
                  { state, revision, reason: legacyReasons.includes(reason) ? reason : null },
                ];
              })
            )
          );
        }

        const key = clientKey(req.headers || {});
        const limitCheck = effectiveLimiter.take(key);
        if (!limitCheck.allowed) {
          if (limitCheck.retryAfterSeconds) {
            res.setHeader('Retry-After', String(limitCheck.retryAfterSeconds));
          }
          return reply(429, { error: 'Too many requests.' });
        }
        const body = req.body;
        if (
          !body ||
          typeof body !== 'object' ||
          Object.keys(body).some((k) => !['id', 'action', 'reason', 'revision'].includes(k))
        ) {
          return reply(400, { error: 'Invalid request fields.' });
        }
        const { id, action: legacyAction, reason, revision } = body;
        const source = LEGACY_CATALOG.find((row) => row.id === id);
        if (
          !source ||
          !Number.isSafeInteger(revision) ||
          revision < 0 ||
          typeof legacyAction !== 'string'
        ) {
          return reply(400, { error: 'Invalid record id, revision, or action.' });
        }
        const isReport = legacyAction === 'report';
        let actorId = null;
        if (isReport) {
          if (!legacyReasons.includes(reason)) return reply(400, { error: 'Invalid report reason.' });
        } else {
          if (!Object.hasOwn(legacyActions, legacyAction)) {
            return reply(400, { error: 'Invalid action.' });
          }
          const actor = await effectiveVerify(req);
          if (!actor || actor.ok === false) return reply(actor?.status || 401, { error: 'Unauthorized.' });
          const resolvedId = actor.actorId || actor.id;
          const actorJurisdiction = actor.jurisdiction || '*';
          if (
            actor.role !== 'admin' ||
            !resolvedId ||
            !['*', source.area].includes(actorJurisdiction)
          ) {
            return reply(403, { error: 'Forbidden.' });
          }
          if (typeof reason !== 'string' || !reason.trim() || reason.length > 240) {
            return reply(400, { error: 'Reason required.' });
          }
          actorId = resolvedId;
        }
        const db = await effectiveGetStore();
        if (!db) return reply(503, { error: 'Review store unavailable.' });
        const ref = db.collection(REVIEWS_COLLECTION).doc(id);
        const code = await db.runTransaction(async (tx) => {
          const old = (await tx.get(ref))?.data?.() || LEGACY_INITIAL;
          if (old.revision !== revision || old.state === 'retired') return 409;
          if (isReport && ['pending', 'revise'].includes(old.state)) return 409;
          const state = isReport ? 'pending' : legacyActions[legacyAction];
          const next = { state, revision: revision + 1, reason: isReport ? reason : null };
          tx.set(ref, next);
          tx.create(ref.collection('events').doc(String(next.revision)), {
            ...next,
            reason,
            actorId,
            action: legacyAction,
            at: now().toISOString(),
            source,
          });
          return 200;
        });
        return reply(code, code === 200 ? { ok: true } : { error: 'Revision conflict.' });
      }

      // ── 1. Public GET /api/traffic-echallan-review/catalog ──────────────────
      if (method === 'GET' && action === 'catalog') {
        let liveReviewStatus = 'unavailable';
        let reviewOverlays = {};
        try {
          const db = await effectiveGetStore();
          if (db) {
            const refs = CHALLAN_SOURCE_CATALOG.map((row) =>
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

        const items = getChallanCatalog({
          reviewOverlays,
          referenceDate: now(),
          includeRetired: false,
        });

        return reply(200, {
          schemaVersion: CHALLAN_SCHEMA_VERSION,
          catalogVersion: CHALLAN_CATALOG_VERSION,
          liveReviewStatus,
          freshnessPolicyDays: FRESHNESS_MAX_AGE_DAYS,
          items,
        });
      }

      // ── 2. Public POST /api/traffic-echallan-review/corrections ─────────────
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
              ? 'Classification/routing appeal queued for maintainer review. No traffic challan grievance was filed.'
              : 'Correction request queued for maintainer review. Live records stay unchanged until verified.'
            : 'Live review store is currently unavailable; request validated locally only.',
        });
      }

      // ── 3. Maintainer GET /api/traffic-echallan-review/reviews ──────────────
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
        const catalog = getChallanCatalog({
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
            const rec = CHALLAN_SOURCE_CATALOG.find((r) => r.id === c.recordId);
            return rec ? isJurisdictionPermitted(auth.actor.jurisdiction, rec) : false;
          });

        return reply(200, {
          reviewerId: auth.actor.id,
          jurisdiction: auth.actor.jurisdiction || '*',
          records: catalog,
          pendingCorrections,
        });
      }

      // ── 4. Maintainer GET /api/traffic-echallan-review/audit ────────────────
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
            const rec = CHALLAN_SOURCE_CATALOG.find((r) => r.id === entry.recordId);
            return rec ? isJurisdictionPermitted(auth.actor.jurisdiction, rec) : false;
          });

        return reply(200, { entries });
      }

      // ── 5. Maintainer POST /api/traffic-echallan-review/review ──────────────
      if (method === 'POST' && action === 'review') {
        const auth = await authorizeMaintainer(effectiveVerify, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const recordId = parsed.value?.recordId;
        const record = CHALLAN_SOURCE_CATALOG.find((r) => r.id === recordId);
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

      // ── 6. Maintainer POST /api/traffic-echallan-review/correction-decision ─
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
            return reply(403, {
              error: 'Reviewer jurisdiction scope does not cover national appeals.',
            });
          }
        } else {
          const matchedRecord = CHALLAN_SOURCE_CATALOG.find((r) => r.id === corrData.recordId);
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

      return reply(404, { error: `Unknown traffic e-challan review route: ${method} /${action}` });
    } catch {
      return reply(500, { error: 'Internal server error handling traffic e-challan review request.' });
    }
  };
}

export default handlerFor();
