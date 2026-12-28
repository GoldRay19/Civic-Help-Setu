/**
 * Serverless API handler for Public Government Pension Family Benefit Transition
 * and Document Readiness Planner (#5233).
 *
 * Mounted at /api/pension-family-transition via api/[...path].js:
 *   GET  /api/pension-family-transition/records       Public redacted records, filters & match explanations
 *   POST /api/pension-family-transition/observations  Public zero-PII observation, correction, or duplicate proposal
 *   GET  /api/pension-family-transition/queue         Reviewer/Admin-only moderation queue (jurisdiction-scoped)
 *   GET  /api/pension-family-transition/audit         Reviewer/Admin-only chronological audit history
 *   POST /api/pension-family-transition/records       Reviewer/Admin-only create/supersede/transition (with 409 version check)
 *   POST /api/pension-family-transition/moderate      Reviewer/Admin-only moderate pending observation or duplicate proposal
 *
 * Security invariants:
 * - Role & jurisdiction come strictly from verified Clerk JWT metadata via verifyActor.
 * - Cross-jurisdiction writes return 403.
 * - Sensitive identifiers (Aadhaar, PAN, PPO, UAN, PRAN, bank/IFSC, phone, email, OTP) rejected with 400.
 * - Never claims an official pension filing or determines legal heirship / eligibility.
 * - Optimistic concurrency (`expectedVersion`) returns 409 on stale updates.
 */

import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, createSingleFlight, clientKey } from '../abuseGuard.js';
import {
  BASELINE_RECORDS,
  NON_LEGAL_HEIRSHIP_NOTICE,
  PRIVACY_MINIMIZATION_NOTICE,
  RECORD_STATUSES,
  detectSensitiveData,
  redactRecordForPublic,
  sanitizeText,
} from '../../../src/features/5233-public-government-pension-family-benefit-transition/catalog.js';
import {
  addCommunityObservation,
  createTransitionRecord,
  filterAndSearchRecords,
  isAuthorityValidForJurisdiction,
  linkDuplicateObservation,
  supersedeTransitionRecord,
  todayUtc,
  transitionRecordStatus,
} from '../../../src/features/5233-public-government-pension-family-benefit-transition/model.js';

const RECORDS_COLLECTION = 'pensionFamilyTransitionRecords';
const OBSERVATIONS_COLLECTION = 'pensionFamilyTransitionObservations';
const AUDIT_COLLECTION = 'pensionFamilyTransitionAudit';

const defaultRateLimiter = createRateLimiter({ limit: 12, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

function parseBody(raw) {
  if (typeof raw === 'string') {
    if (raw.length > 24 * 1024) return { tooLarge: true };
    try {
      return { value: JSON.parse(raw) };
    } catch {
      return { invalidJson: true };
    }
  }
  if (raw && typeof raw === 'object') {
    try {
      if (JSON.stringify(raw).length > 24 * 1024) return { tooLarge: true };
    } catch {
      return { invalidJson: true };
    }
    return { value: raw };
  }
  return { value: {} };
}

function parseQuery(req) {
  const out = { ...(req.query || {}) };
  const idx = (req.url || '').indexOf('?');
  if (idx !== -1) {
    const params = new URLSearchParams(req.url.slice(idx + 1));
    for (const [k, v] of params.entries()) {
      if (!(k in out)) out[k] = v;
    }
  }
  return out;
}

function getAction(req) {
  const pathname = (req.url || '/').split('?')[0];
  return pathname
    .replace(/^\/api\/(?:v\d+\/)?pension-family-transition\/?/, '')
    .replace(/^\/+|\/+$/g, '');
}

function makeReceiptCode(seedKey, timestamp, prefix = 'PFT-OBS') {
  const seed = `${seedKey}|${timestamp}|PENSION_FAMILY_5233`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `${prefix}-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

function isJurisdictionPermitted(actorJurisdiction, targetJurisdiction) {
  if (!actorJurisdiction || actorJurisdiction === '*') return true;
  if (!targetJurisdiction) return false;
  return String(actorJurisdiction).trim().toUpperCase() === String(targetJurisdiction).trim().toUpperCase();
}

async function authorizeStaff(verifyActor, req) {
  let actor;
  try {
    actor = await verifyActor(req);
  } catch {
    return { ok: false, status: 401, error: 'Authentication verification failed.' };
  }
  if (!actor?.ok) {
    return { ok: false, status: actor?.status || 401, error: actor?.error || 'Authentication required.' };
  }
  const role = String(actor.role || '').toLowerCase();
  if (role !== 'admin' && role !== 'reviewer' && role !== 'inspector') {
    return { ok: false, status: 403, error: 'Reviewer or admin permissions required.' };
  }
  return { ok: true, actor };
}

async function loadAllRecords(db) {
  const recordMap = new Map(BASELINE_RECORDS.map((r) => [r.stableId, structuredClone(r)]));
  let liveStatus = 'fallback';
  if (db) {
    try {
      const snap = await db.collection(RECORDS_COLLECTION).limit(200).get();
      for (const doc of snap.docs || []) {
        const data = typeof doc.data === 'function' ? doc.data() : doc.data;
        if (data?.stableId) {
          recordMap.set(data.stableId, redactRecordForPublic(data));
        }
      }
      liveStatus = 'connected';
    } catch {
      liveStatus = 'fallback';
    }
  }
  return { records: [...recordMap.values()], liveStatus };
}

async function appendAudit(db, entry) {
  if (!db) return;
  const auditId = `AUD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  await db.collection(AUDIT_COLLECTION).doc(auditId).set({
    id: auditId,
    ...entry,
  });
}

export function handlerFor({
  verifyActor = defaultVerifyApprovalActor,
  getStore = getFirestoreAdmin,
  rateLimiter = defaultRateLimiter,
  singleFlight = defaultSingleFlight,
  now = () => new Date(),
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const method = String(req.method || 'GET').toUpperCase();
    const action = getAction(req);
    const currentNow = now();
    const nowIso = currentNow.toISOString();
    const today = todayUtc(currentNow);

    let db = null;
    try {
      db = await getStore();
    } catch {
      db = null;
    }

    if (method === 'GET' && (action === '' || action === 'records')) {
      const query = parseQuery(req);
      const { records, liveStatus } = await loadAllRecords(db);
      const results = filterAndSearchRecords(records, query, today);
      return res.status(200).json({
        ok: true,
        liveStatus,
        count: results.length,
        totalRecords: records.length,
        records: results.map((item) => ({
          ...redactRecordForPublic(item.record),
          matchReasons: item.matchReasons,
          freshness: item.freshness,
          conflicts: item.conflicts,
          missingFields: item.missingFields,
        })),
        privacyNotice: PRIVACY_MINIMIZATION_NOTICE,
        nonDeterminationNotice: NON_LEGAL_HEIRSHIP_NOTICE,
      });
    }

    if (method === 'POST' && action === 'observations') {
      const key = clientKey(req.headers || {}) || 'anonymous';
      const rate = rateLimiter.take(key);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          error: 'Rate limit exceeded. Please wait before submitting another observation.',
          retryAfterSeconds: rate.retryAfterSeconds,
        });
      }

      const parsed = parseBody(req.body);
      if (parsed.tooLarge) return res.status(413).json({ ok: false, error: 'Payload exceeds 24 KB limit.' });
      if (parsed.invalidJson) return res.status(400).json({ ok: false, error: 'Malformed JSON body.' });

      const body = parsed.value || {};
      const pii = detectSensitiveData(body);
      if (pii.length > 0) {
        return res.status(400).json({
          ok: false,
          error: `Rejected for privacy: remove ${pii.join(', ')}. Never submit Aadhaar, PAN, PPO, UAN, bank, phone, email, or OTP details.`,
        });
      }

      if (
        body.submissionKind === 'duplicate_link_proposal' &&
        body.primaryObsId &&
        body.duplicateObsId &&
        body.primaryObsId === body.duplicateObsId
      ) {
        return res.status(400).json({
          ok: false,
          error: 'A record or observation cannot be linked as a duplicate of itself.',
        });
      }

      const flightKey = `${key}:${body.targetRecordId || ''}:${sanitizeText(body.summary || '', 80)}`;
      try {
        const result = await singleFlight.run(flightKey, async () => {
          const { records } = await loadAllRecords(db);
          const target = records.find((r) => r.stableId === body.targetRecordId) || null;
          if (body.targetRecordId && !target) {
            return { status: 404, body: { ok: false, error: 'Target pension transition record not found.' } };
          }
          if (target && body.jurisdiction && target.jurisdiction !== 'IN' && body.jurisdiction !== target.jurisdiction) {
            return {
              status: 400,
              body: { ok: false, error: 'Cross-jurisdiction duplicate or observation mismatch rejected.' },
            };
          }

          const { observation } = addCommunityObservation(target, body, nowIso);
          const receiptCode = makeReceiptCode(flightKey, nowIso);
          const savedObs = {
            ...observation,
            id: observation.id || receiptCode,
            receiptCode,
            submittedAt: nowIso,
          };

          if (db) {
            await db.collection(OBSERVATIONS_COLLECTION).doc(receiptCode).set(savedObs);
          }

          return {
            status: 201,
            body: {
              ok: true,
              receiptCode,
              observation: savedObs,
              disclaimer:
                'Recorded as unverified community feedback for editorial review. Civic Help Setu has NOT submitted any application or death report to any pension authority or bank.',
            },
          };
        });
        return res.status(result.status).json(result.body);
      } catch (err) {
        return res.status(400).json({ ok: false, error: err.message || 'Invalid observation payload.' });
      }
    }

    if (method === 'GET' && action === 'queue') {
      const auth = await authorizeStaff(verifyActor, req);
      if (!auth.ok) return res.status(auth.status).json({ ok: false, error: auth.error });

      let pendingObservations = [];
      if (db) {
        const snap = await db.collection(OBSERVATIONS_COLLECTION).limit(200).get();
        pendingObservations = (snap.docs || [])
          .map((d) => (typeof d.data === 'function' ? d.data() : d.data))
          .filter(
            (obs) =>
              obs &&
              obs.moderationStatus === 'pending_review' &&
              isJurisdictionPermitted(auth.actor.jurisdiction, obs.jurisdiction)
          );
      }
      return res.status(200).json({ ok: true, pendingObservations });
    }

    if (method === 'GET' && action === 'audit') {
      const auth = await authorizeStaff(verifyActor, req);
      if (!auth.ok) return res.status(auth.status).json({ ok: false, error: auth.error });

      let auditLog = [];
      if (db) {
        const snap = await db.collection(AUDIT_COLLECTION).orderBy('timestamp', 'desc').limit(100).get();
        auditLog = (snap.docs || []).map((d) => (typeof d.data === 'function' ? d.data() : d.data));
      }
      return res.status(200).json({ ok: true, auditLog });
    }

    if (method === 'POST' && action === 'records') {
      const auth = await authorizeStaff(verifyActor, req);
      if (!auth.ok) return res.status(auth.status).json({ ok: false, error: auth.error });

      const parsed = parseBody(req.body);
      if (parsed.tooLarge) return res.status(413).json({ ok: false, error: 'Payload exceeds 24 KB limit.' });
      if (parsed.invalidJson) return res.status(400).json({ ok: false, error: 'Malformed JSON body.' });

      const body = parsed.value || {};
      const pii = detectSensitiveData(body);
      if (pii.length > 0) {
        return res.status(400).json({ ok: false, error: `Sensitive data rejected: ${pii.join(', ')}.` });
      }

      const { records } = await loadAllRecords(db);
      const existing = records.find((r) => r.stableId === body.stableId) || null;
      const targetJur = body.jurisdiction || existing?.jurisdiction;

      if (!isJurisdictionPermitted(auth.actor.jurisdiction, targetJur)) {
        return res.status(403).json({
          ok: false,
          error: `Cross-jurisdiction write forbidden for actor scope ${auth.actor.jurisdiction}.`,
        });
      }

      if (body.authority && targetJur && !isAuthorityValidForJurisdiction(targetJur, body.authority)) {
        return res.status(400).json({
          ok: false,
          error: `Authority ${body.authority} does not belong to jurisdiction ${targetJur}.`,
        });
      }

      if (existing && body.expectedVersion !== undefined && Number(body.expectedVersion) !== Number(existing.version)) {
        return res.status(409).json({
          ok: false,
          error: `Version conflict: expected v${body.expectedVersion}, current is v${existing.version}.`,
        });
      }

      try {
        const op = body.operation || (existing ? 'transition' : 'create');
        if (op === 'create') {
          const { record, validation } = createTransitionRecord(
            { ...body, actorRole: auth.actor.role },
            nowIso
          );
          if (!validation.valid) {
            return res.status(400).json({ ok: false, error: validation.errors.join('; ') });
          }
          if (db) {
            await db.collection(RECORDS_COLLECTION).doc(record.stableId).set(record);
            await appendAudit(db, {
              timestamp: nowIso,
              action: 'create_record',
              targetId: record.stableId,
              jurisdiction: record.jurisdiction,
              actorRole: auth.actor.role,
            });
          }
          return res.status(201).json({ ok: true, record: redactRecordForPublic(record) });
        }

        if (!existing) {
          return res.status(404).json({ ok: false, error: 'Target record not found.' });
        }

        if (op === 'supersede') {
          const { supersededRecord, replacementRecord } = supersedeTransitionRecord(
            existing,
            { ...body.replacement, actorRole: auth.actor.role },
            nowIso
          );
          if (db) {
            await db.collection(RECORDS_COLLECTION).doc(supersededRecord.stableId).set(supersededRecord);
            await db.collection(RECORDS_COLLECTION).doc(replacementRecord.stableId).set(replacementRecord);
            await appendAudit(db, {
              timestamp: nowIso,
              action: 'supersede_record',
              targetId: existing.stableId,
              replacementId: replacementRecord.stableId,
              jurisdiction: existing.jurisdiction,
              actorRole: auth.actor.role,
            });
          }
          return res.status(200).json({
            ok: true,
            supersededRecord: redactRecordForPublic(supersededRecord),
            replacementRecord: redactRecordForPublic(replacementRecord),
          });
        }

        if (op === 'link_duplicate') {
          const updated = linkDuplicateObservation(existing, body.primaryObsId, body.duplicateObsId, {
            actorRole: auth.actor.role,
            now: nowIso,
          });
          if (db) {
            await db.collection(RECORDS_COLLECTION).doc(updated.stableId).set(updated);
            await appendAudit(db, {
              timestamp: nowIso,
              action: 'link_duplicate',
              targetId: updated.stableId,
              jurisdiction: updated.jurisdiction,
              actorRole: auth.actor.role,
            });
          }
          return res.status(200).json({ ok: true, record: redactRecordForPublic(updated) });
        }

        const transitioned = transitionRecordStatus(existing, body.nextStatus, {
          actorRole: auth.actor.role,
          reason: body.reason || '',
          now: nowIso,
        });
        if (db) {
          await db.collection(RECORDS_COLLECTION).doc(transitioned.stableId).set(transitioned);
          await appendAudit(db, {
            timestamp: nowIso,
            action: 'transition_status',
            targetId: transitioned.stableId,
            nextStatus: body.nextStatus,
            jurisdiction: transitioned.jurisdiction,
            actorRole: auth.actor.role,
          });
        }
        return res.status(200).json({ ok: true, record: redactRecordForPublic(transitioned) });
      } catch (err) {
        return res.status(400).json({ ok: false, error: err.message || 'Record update failed.' });
      }
    }

    if (method === 'POST' && action === 'moderate') {
      const auth = await authorizeStaff(verifyActor, req);
      if (!auth.ok) return res.status(auth.status).json({ ok: false, error: auth.error });

      const parsed = parseBody(req.body);
      if (parsed.tooLarge) return res.status(413).json({ ok: false, error: 'Payload exceeds 24 KB limit.' });
      if (parsed.invalidJson) return res.status(400).json({ ok: false, error: 'Malformed JSON body.' });

      const { observationId, decision, note = '' } = parsed.value || {};
      if (!observationId || !['approve_as_note', 'flag_conflict', 'reject'].includes(decision)) {
        return res.status(400).json({ ok: false, error: 'Valid observationId and moderation decision are required.' });
      }
      if (detectSensitiveData(note).length > 0) {
        return res.status(400).json({ ok: false, error: 'Sensitive data rejected in moderation note.' });
      }

      if (!db) {
        return res.status(503).json({ ok: false, error: 'Database unavailable for moderation.' });
      }

      const snap = await db.collection(OBSERVATIONS_COLLECTION).doc(observationId).get();
      const obs = snap?.exists ? (typeof snap.data === 'function' ? snap.data() : snap.data) : null;
      if (!obs) {
        return res.status(404).json({ ok: false, error: 'Queued observation not found.' });
      }
      if (!isJurisdictionPermitted(auth.actor.jurisdiction, obs.jurisdiction)) {
        return res.status(403).json({ ok: false, error: 'Cross-jurisdiction moderation forbidden.' });
      }

      const nextModerationStatus =
        decision === 'approve_as_note'
          ? 'verified_note'
          : decision === 'flag_conflict'
            ? 'flagged_conflict'
            : 'rejected';

      const updatedObs = {
        ...obs,
        moderationStatus: nextModerationStatus,
        moderatedAt: nowIso,
        moderatedByRole: auth.actor.role,
        moderationNote: sanitizeText(note, 200),
      };
      await db.collection(OBSERVATIONS_COLLECTION).doc(observationId).set(updatedObs);

      if (decision === 'flag_conflict' && obs.targetRecordId) {
        const { records } = await loadAllRecords(db);
        const rec = records.find((r) => r.stableId === obs.targetRecordId);
        if (rec && rec.status !== RECORD_STATUSES.CONFLICTING_NOTICE) {
          const flagged = transitionRecordStatus(rec, RECORD_STATUSES.CONFLICTING_NOTICE, {
            actorRole: auth.actor.role,
            reason: `Flagged conflict from observation ${observationId}`,
            now: nowIso,
          });
          await db.collection(RECORDS_COLLECTION).doc(flagged.stableId).set(flagged);
        }
      }

      await appendAudit(db, {
        timestamp: nowIso,
        action: `moderate:${decision}`,
        targetId: observationId,
        jurisdiction: obs.jurisdiction,
        actorRole: auth.actor.role,
      });

      return res.status(200).json({ ok: true, observation: updatedObs });
    }

    return res.status(405).json({ ok: false, error: 'Method or action not allowed.' });
  };
}

export default handlerFor();
