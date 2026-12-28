/**
 * @file government-school-building-safety.js
 * @description Serverless API handler for Government School Building Safety
 * and Essential Facilities Audit (#4290).
 *
 * Routes (mounted at /api/government-school-building-safety via api/[...path].js):
 *   GET  /api/government-school-building-safety                     Public catalog + live overlay
 *   GET  /api/government-school-building-safety/catalog             Public catalog + live overlay
 *   POST /api/government-school-building-safety/corrections         Public rate-limited zero-PII correction / appeal
 *   GET  /api/government-school-building-safety/reviews             Maintainer-only review queue & pending corrections
 *   GET  /api/government-school-building-safety/audit               Maintainer-only append-only change audit log
 *   POST /api/government-school-building-safety/review              Maintainer-only approve / correct / flag / retire / reopen
 *   POST /api/government-school-building-safety/correction-decision Maintainer-only resolve / dismiss user correction
 */

import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, createSingleFlight, clientKey } from '../abuseGuard.js';
import {
  GOVERNMENT_SCHOOL_SAFETY_CATALOG_VERSION,
  INITIAL_SAFETY_SOURCE_CATALOG,
} from '../../../src/features/government-school-building-safety/data/governmentSchoolBuildingSources.js';
import { searchAndFilterSources } from '../../../src/features/government-school-building-safety/utils/sourceUtils.js';
import {
  validateCorrectionOrAppealPayload,
  validateReviewTransition,
} from '../../../src/services/governmentSchoolBuildingSafetyService.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

const REVIEWS_COLLECTION = 'schoolBuildingSafetyReviews';
const CORRECTIONS_COLLECTION = 'schoolBuildingSafetyCorrections';
const AUDIT_COLLECTION = 'schoolBuildingSafetyAudit';

const defaultRateLimiter = createRateLimiter({ limit: 12, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

const STATE_SCOPE_ALIASES = Object.freeze({
  dl: 'delhi (nct)',
  up: 'uttar pradesh',
  mh: 'maharashtra',
  tn: 'tamil nadu',
  ka: 'karnataka',
  hp: 'himachal pradesh',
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
    .replace(/^\/api\/(?:v\d+\/)?government-school-building-safety\/?/, '')
    .replace(/^\/+|\/+$/g, '');
}

function isJurisdictionPermitted(actorJurisdiction, record) {
  if (!actorJurisdiction || actorJurisdiction === '*') return true;
  const rawScope = String(actorJurisdiction).trim().toLowerCase();
  if (!rawScope) return false;
  const alias = STATE_SCOPE_ALIASES[rawScope] || rawScope;
  const candidates = [
    record?.id,
    record?.stateCode,
    record?.jurisdiction,
    record?.localAuthority,
  ]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());
  return candidates.some((c) => c === rawScope || c === alias || c.includes(alias));
}

function makeReceiptCode(seedKey, timestamp) {
  const seed = `${seedKey}|${timestamp}|GSBS_CORRECTION`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `GSB-COR-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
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
  const actorId = actor.actorId || actor.id;
  if (!actorId) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }
  // Role comes strictly from verified Clerk JWT + publicMetadata.role (never email or displayName).
  if (actor.role !== 'admin') {
    return { ok: false, status: 403, error: 'Maintainer (admin) role required.' };
  }
  return {
    ok: true,
    actor: {
      id: actorId,
      role: actor.role,
      jurisdiction: actor.jurisdiction || '*',
    },
  };
}

function mergeCatalogWithOverlay(overlay = {}, referenceDate = new Date()) {
  const merged = INITIAL_SAFETY_SOURCE_CATALOG.map((row) => {
    const rev = overlay[row.id];
    if (!rev) return { ...row };
    return {
      ...row,
      ...(rev.title ? { title: rev.title } : {}),
      ...(rev.url !== undefined ? { url: rev.url } : {}),
      ...(rev.publicationDate !== undefined ? { publicationDate: rev.publicationDate } : {}),
      ...(rev.availabilityState ? { availabilityState: rev.availabilityState } : {}),
      ...(rev.maintainerNotes !== undefined ? { maintainerNotes: rev.maintainerNotes } : {}),
      verificationStatus: rev.verificationStatus || rev.status || row.verificationStatus,
      lastVerifiedDate: rev.lastVerifiedDate || row.lastVerifiedDate,
      reviewedAt: rev.lastVerifiedDate || row.reviewedAt,
      revision: rev.revision ?? row.revision ?? 1,
    };
  });
  return searchAndFilterSources(merged, { referenceDate }).items;
}

export function createGovernmentSchoolBuildingSafetyHandler({
  verifyActor = defaultVerifyApprovalActor,
  getStore = getFirestoreAdmin,
  rateLimiter = defaultRateLimiter,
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
      // 1. Public GET catalog
      if (method === 'GET' && (action === '' || action === 'catalog')) {
        let overlay = {};
        let liveReviewStatus = 'unavailable';

        try {
          const db = await getStore();
          if (db) {
            const refs = INITIAL_SAFETY_SOURCE_CATALOG.map((row) =>
              db.collection(REVIEWS_COLLECTION).doc(row.id)
            );
            const docs =
              typeof db.getAll === 'function'
                ? await db.getAll(...refs)
                : await Promise.all(refs.map((r) => r.get()));
            for (const doc of docs) {
              if (doc?.exists) {
                overlay[doc.id] = doc.data();
              }
            }
            liveReviewStatus = 'connected';
          }
        } catch {
          liveReviewStatus = 'unavailable';
        }

        const items = mergeCatalogWithOverlay(overlay, now());
        return reply(200, {
          catalogVersion: GOVERNMENT_SCHOOL_SAFETY_CATALOG_VERSION,
          liveReviewStatus,
          count: items.length,
          items,
        });
      }

      // 2. Public POST /corrections (rate-limited, zero-PII)
      if (method === 'POST' && action === 'corrections') {
        const ipKey = clientKey(req.headers || {}) || 'anonymous-caller';
        const rate = rateLimiter.take(`gsbs-cor:${ipKey}`);
        if (!rate.allowed) {
          res.setHeader('Retry-After', String(rate.retryAfterSeconds));
          return reply(429, {
            error: 'Too many correction or appeal requests. Please wait before retrying.',
            code: 'ERR_RATE_LIMIT',
          });
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload exceeds 16 KB limit.' });
        if (parsed.invalidJson) return reply(400, { error: 'Request body must be valid JSON.' });

        const validation = validateCorrectionOrAppealPayload(parsed.value);
        if (!validation.valid) {
          return reply(400, { error: validation.errors[0], errors: validation.errors });
        }

        const san = validation.sanitized;
        if (san.targetType === 'source_record') {
          const exists = INITIAL_SAFETY_SOURCE_CATALOG.some((r) => r.id === san.recordId);
          if (!exists) {
            return reply(404, { error: 'Referenced source recordId not found in catalog.' });
          }
        }

        const flightKey = `gsbs:${ipKey}:${san.targetType}:${san.recordId}:${san.reason}`;
        const result = await singleFlight.run(flightKey, async () => {
          const ts = now().toISOString();
          const receiptCode = makeReceiptCode(`${san.recordId}:${san.reason}`, ts);
          const db = await getStore();
          if (!db) {
            return { persisted: false, receiptCode, queuedAt: ts };
          }
          await db.collection(CORRECTIONS_COLLECTION).doc(receiptCode).set({
            receiptCode,
            targetType: san.targetType,
            recordId: san.recordId,
            reason: san.reason,
            note: san.note,
            suggestedUrl: san.suggestedUrl,
            dimensionId: san.dimensionId || null,
            requestedSeverity: san.requestedSeverity || null,
            requestedTier: san.requestedTier || null,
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
            ? 'Correction or appeal queued for maintainer review. Public records remain unchanged until verified.'
            : 'Review store unavailable; submission validated locally only.',
        });
      }

      // 3. Maintainer GET /reviews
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
        const records = INITIAL_SAFETY_SOURCE_CATALOG.map((row) => ({
          ...row,
          ...(overlay[row.id] || {}),
        })).filter((r) => isJurisdictionPermitted(auth.actor.jurisdiction, r));

        const pendingCorrections = (correctionSnap.docs || [])
          .map((d) => d.data())
          .filter((c) => {
            if (c.targetType === 'automated_classification') return auth.actor.jurisdiction === '*';
            const rec = INITIAL_SAFETY_SOURCE_CATALOG.find((r) => r.id === c.recordId);
            return rec ? isJurisdictionPermitted(auth.actor.jurisdiction, rec) : false;
          });

        return reply(200, {
          reviewerId: auth.actor.id,
          jurisdiction: auth.actor.jurisdiction,
          records,
          pendingCorrections,
        });
      }

      // 4. Maintainer GET /audit
      if (method === 'GET' && action === 'audit') {
        const auth = await authorizeMaintainer(verifyActor, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const db = await getStore();
        if (!db) return reply(503, { error: 'Audit store unavailable.' });

        const snap = await db.collection(AUDIT_COLLECTION).orderBy('at', 'desc').limit(100).get();
        const entries = (snap.docs || []).map((d) => ({ id: d.id, ...d.data() }));
        return reply(200, { entries });
      }

      // 5. Maintainer POST /review
      if (method === 'POST' && action === 'review') {
        const auth = await authorizeMaintainer(verifyActor, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const recordId = sanitizePlainText(parsed.value?.recordId || '', { max: 80, multiline: false });
        const baseRecord = INITIAL_SAFETY_SOURCE_CATALOG.find((r) => r.id === recordId);

        const db = await getStore();
        if (!db) return reply(503, { error: 'Review store unavailable.' });

        const reviewRef = db.collection(REVIEWS_COLLECTION).doc(recordId || '_missing');
        const ts = now().toISOString();

        const outcome = await db.runTransaction(async (tx) => {
          const snap = await tx.get(reviewRef);
          const currentReview = snap?.exists ? snap.data() : null;
          const decision = validateReviewTransition({
            record: baseRecord,
            currentReview,
            action: parsed.value?.action,
            reason: parsed.value?.reason,
            expectedRevision: parsed.value?.expectedRevision,
            isJurisdictionAllowed: isJurisdictionPermitted(auth.actor.jurisdiction, baseRecord),
            patch: parsed.value?.patch || {},
            referenceDate: now(),
          });

          if (!decision.valid) {
            return { ok: false, status: decision.status, errors: decision.errors };
          }

          const nextDoc = {
            recordId: baseRecord.id,
            title: decision.nextRecord.title,
            url: decision.nextRecord.url,
            publicationDate: decision.nextRecord.publicationDate ?? null,
            availabilityState: decision.nextRecord.availabilityState,
            maintainerNotes: decision.nextRecord.maintainerNotes || '',
            verificationStatus: decision.nextStatus,
            status: decision.nextStatus,
            revision: decision.nextRevision,
            lastAction: parsed.value.action,
            reason: decision.cleanReason,
            reviewer: auth.actor.id,
            reviewedAt: ts,
            lastVerifiedDate: decision.nextRecord.lastVerifiedDate,
          };
          tx.set(reviewRef, nextDoc);

          const auditId = `${baseRecord.id}-rev${decision.nextRevision}-${Date.now()}`;
          tx.set(db.collection(AUDIT_COLLECTION).doc(auditId), {
            recordId: baseRecord.id,
            action: parsed.value.action,
            previousStatus: currentReview?.verificationStatus || baseRecord.verificationStatus,
            nextStatus: decision.nextStatus,
            revision: decision.nextRevision,
            changes: decision.changes,
            reason: decision.cleanReason,
            reviewer: auth.actor.id,
            at: ts,
          });

          return { ok: true, status: 200, review: nextDoc };
        });

        if (!outcome.ok) {
          return reply(outcome.status, { error: outcome.errors[0], errors: outcome.errors });
        }
        return reply(200, { review: outcome.review });
      }

      // 6. Maintainer POST /correction-decision
      if (method === 'POST' && action === 'correction-decision') {
        const auth = await authorizeMaintainer(verifyActor, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const receiptCode = sanitizePlainText(parsed.value?.receiptCode || '', { max: 40, multiline: false });
        const decision = sanitizePlainText(parsed.value?.decision || '', { max: 20, multiline: false });
        const reason = sanitizePlainText(parsed.value?.reason || '', { max: 300, multiline: false });
        if (!receiptCode || !['resolved', 'dismissed'].includes(decision) || reason.length < 6) {
          return reply(400, { error: 'Provide receiptCode, decision (resolved|dismissed), and reason (min 6 chars).' });
        }

        const db = await getStore();
        if (!db) return reply(503, { error: 'Review store unavailable.' });

        const corRef = db.collection(CORRECTIONS_COLLECTION).doc(receiptCode);
        const ts = now().toISOString();

        const outcome = await db.runTransaction(async (tx) => {
          const snap = await tx.get(corRef);
          if (!snap?.exists) return { ok: false, status: 404, error: 'Correction receipt not found.' };
          const existing = snap.data();
          const rec = INITIAL_SAFETY_SOURCE_CATALOG.find((r) => r.id === existing.recordId);
          if (rec && !isJurisdictionPermitted(auth.actor.jurisdiction, rec)) {
            return { ok: false, status: 403, error: 'Jurisdiction scope does not permit resolving this correction.' };
          }
          tx.set(
            corRef,
            {
              status: decision,
              resolutionNote: reason,
              resolvedBy: auth.actor.id,
              resolvedAt: ts,
            },
            { merge: true }
          );
          const auditId = `${receiptCode}-${decision}-${Date.now()}`;
          tx.set(db.collection(AUDIT_COLLECTION).doc(auditId), {
            recordId: existing.recordId,
            action: `correction_${decision}`,
            previousStatus: existing.status,
            nextStatus: decision,
            changes: { correctionStatus: { from: existing.status, to: decision }, receiptCode: { from: receiptCode, to: receiptCode } },
            reason,
            reviewer: auth.actor.id,
            at: ts,
          });
          return { ok: true, status: 200, receiptCode, decision };
        });

        if (!outcome.ok) return reply(outcome.status, { error: outcome.error });
        return reply(200, { receiptCode: outcome.receiptCode, status: outcome.decision });
      }

      return reply(404, { error: `Unknown school building safety endpoint: ${method} /${action}` });
    } catch {
      return reply(500, { error: 'Internal server error handling school building safety request.' });
    }
  };
}

export default createGovernmentSchoolBuildingSafetyHandler();
