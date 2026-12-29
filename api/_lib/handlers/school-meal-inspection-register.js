/**
 * Serverless API handler for the Public Government School Meal Quality
 * Inspection and Corrective Action Register (#5231).
 *
 * Routes (mounted at /api/school-meal-inspection-register via api/[...path].js):
 *   GET  /api/school-meal-inspection-register/records      Public redacted register + aggregations + filters
 *   POST /api/school-meal-inspection-register/observations Public rate-limited zero-PII community observation / correction request
 *   GET  /api/school-meal-inspection-register/queue        Inspector/Admin-only review queue & pending observations
 *   GET  /api/school-meal-inspection-register/audit        Inspector/Admin-only chronological append-only audit trail
 *   POST /api/school-meal-inspection-register/records      Inspector/Admin-only create, transition, supersede, or add corrective action/follow-up
 *   POST /api/school-meal-inspection-register/moderate     Inspector/Admin-only moderate community observation or correction request
 *
 * Security invariants:
 * - Role & jurisdiction come strictly from verified Clerk JWT metadata via verifyActor.
 * - Cross-jurisdiction writes are rejected with 403.
 * - Child identities and personal PII are rejected (400) and stripped from public views & audit logs.
 * - Optimistic concurrency (`expectedVersion`) returns 409 on stale updates.
 * - Public write endpoints enforce rate limiting and single-flight deduplication.
 */

import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, createSingleFlight, clientKey } from '../abuseGuard.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';
import {
  PUBLISHED_REGISTER_RECORDS,
  RECORD_TIERS,
  EVENT_TYPES,
  detectSensitiveData,
  sanitizeText,
  redactRecordForPublic,
  validateSourceUrl,
} from '../../../src/features/5231-public-government-school-meal-quality-inspection/catalog.js';
import {
  validateRecord,
  addCorrectiveAction,
  addFollowUpVisit,
  addAmendment,
  computeMissingFields,
} from '../../../src/features/5231-public-government-school-meal-quality-inspection/storage.js';
import {
  createNewRecord,
  transitionStatus,
  supersedeRecord,
  detectConflicts,
  filterRecords,
  aggregateRecords,
} from '../../../src/features/5231-public-government-school-meal-quality-inspection/model.js';

const RECORDS_COLLECTION = 'schoolMealInspectionRecords';
const OBSERVATIONS_COLLECTION = 'schoolMealInspectionObservations';
const AUDIT_COLLECTION = 'schoolMealInspectionAudit';

const defaultRateLimiter = createRateLimiter({ limit: 12, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

function parseBody(raw) {
  if (typeof raw === 'string') {
    if (raw.length > 32 * 1024) return { tooLarge: true };
    try {
      return { value: JSON.parse(raw) };
    } catch {
      return { invalidJson: true };
    }
  }
  if (raw && typeof raw === 'object') {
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
    .replace(/^\/api\/(?:v\d+\/)?school-meal-inspection-register\/?/, '')
    .replace(/^\/+|\/+$/g, '');
}

function makeReceiptCode(seedKey, timestamp, prefix = 'SMIR-OBS') {
  const seed = `${seedKey}|${timestamp}|SCHOOL_MEAL_INSPECTION_5231`;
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
  if (!['inspector', 'admin'].includes(actor.role)) {
    return { ok: false, status: 403, error: 'Inspector or admin role required.' };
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

async function loadMergedPublicRecords(db, referenceDate) {
  const byId = new Map(PUBLISHED_REGISTER_RECORDS.map((r) => [r.stableId, redactRecordForPublic(r)]));
  let liveStatus = 'unavailable';

  if (db) {
    try {
      const snap = await db.collection(RECORDS_COLLECTION).limit(200).get();
      for (const doc of snap.docs || []) {
        const data = typeof doc.data === 'function' ? doc.data() : null;
        if (!data || !data.stableId) continue;
        const clean = redactRecordForPublic({
          ...data,
          missingFields: computeMissingFields(data),
        });
        clean.conflicts = detectConflicts(clean, referenceDate);
        byId.set(clean.stableId, clean);
      }
      liveStatus = 'connected';
    } catch {
      liveStatus = 'unavailable';
    }
  }

  return {
    liveStatus,
    records: Array.from(byId.values()).map((rec) => ({
      ...rec,
      missingFields: computeMissingFields(rec),
      conflicts: detectConflicts(rec, referenceDate),
    })),
  };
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
  let auditSeq = 0;
  const nextAuditId = (timestamp, tag) => `aud-${Date.parse(timestamp) || Date.now()}-${++auditSeq}-${tag}`;

  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');

    const method = (req.method || 'GET').toUpperCase();
    const action = getAction(req);
    const query = parseQuery(req);
    const reply = (code, data = {}) => res.status(code).json(data);

    try {
      // ── 1. Public GET /records ───────────────────────────────────────────────
      if (method === 'GET' && (action === '' || action === 'records')) {
        const referenceDate = now();
        let db = null;
        try {
          db = await effectiveGetStore();
        } catch {
          db = null;
        }
        const { liveStatus, records } = await loadMergedPublicRecords(db, referenceDate);

        const filtered = filterRecords(
          records,
          {
            jurisdiction: query.jurisdiction || '',
            locality: query.locality || '',
            authority: query.authority || '',
            status: query.status || '',
            recordType: query.recordType || '',
            recordTier: query.recordTier || '',
            dateFrom: query.dateFrom || '',
            dateTo: query.dateTo || '',
            searchTerm: query.q || query.searchTerm || '',
            staleOnly: query.staleOnly === 'true' || query.staleOnly === true,
            sortBy: query.sortBy || 'default_stale_first',
            includePrivate: false,
          },
          referenceDate
        );

        return reply(200, {
          liveStatus,
          count: filtered.length,
          summary: aggregateRecords(filtered, referenceDate),
          records: filtered.map((r) => redactRecordForPublic(r)),
          disclaimer:
            'Civic Help Setu is an independent register and preparation tool, not a government portal. Unverified community observations are shown separately from official findings.',
        });
      }

      // ── 2. Public POST /observations (community observation or correction) ───
      if (method === 'POST' && action === 'observations') {
        const key = clientKey(req.headers || {});
        const limitCheck = effectiveLimiter.take(`smir-obs:${key}`);
        if (!limitCheck.allowed) {
          if (limitCheck.retryAfterSeconds) {
            res.setHeader('Retry-After', String(limitCheck.retryAfterSeconds));
          }
          return reply(429, { error: 'Rate limit exceeded. Please wait before submitting again.' });
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const body = parsed.value || {};
        const kind = body.submissionKind === 'correction_request' ? 'correction_request' : 'community_observation';
        const jurisdiction = sanitizePlainText(body.jurisdiction || '', { max: 16, multiline: false });
        const locality = sanitizePlainText(body.locality || '', { max: 160, multiline: false });
        const targetRecordId = sanitizePlainText(body.targetRecordId || '', { max: 120, multiline: false });
        const noteText = sanitizePlainText(body.text || body.note || '', { max: 600, multiline: true });
        const suggestedUrlRaw = typeof body.suggestedUrl === 'string' ? body.suggestedUrl.trim() : '';

        const errors = [];
        if (!jurisdiction) errors.push('Jurisdiction is required.');
        if (!noteText || noteText.length < 10) {
          errors.push('Observation or correction details must be at least 10 characters.');
        }

        // Reject any child identity or personal PII rather than publishing it
        for (const [label, val] of [
          ['locality', locality],
          ['text', noteText],
        ]) {
          const findings = detectSensitiveData(val);
          if (findings.length > 0) {
            errors.push(
              `Sensitive or child-identifying data is not permitted in ${label}: ${findings.map((f) => f.label).join(', ')}`
            );
          }
        }

        let cleanSuggestedUrl = '';
        if (suggestedUrlRaw) {
          const urlCheck = validateSourceUrl(suggestedUrlRaw);
          if (!urlCheck.valid) errors.push(urlCheck.message);
          else cleanSuggestedUrl = urlCheck.url;
        }

        if (errors.length > 0) {
          return reply(400, { error: 'Validation failed.', errors });
        }

        const flightKey = `smir-obs:${key}:${kind}:${jurisdiction}:${targetRecordId}:${noteText.slice(0, 60)}`;
        const result = await singleFlight.run(flightKey, async () => {
          const ts = now().toISOString();
          const prefix = kind === 'correction_request' ? 'SMIR-COR' : 'SMIR-OBS';
          const receiptCode = makeReceiptCode(`${kind}:${jurisdiction}:${targetRecordId}`, ts, prefix);
          const db = await effectiveGetStore().catch(() => null);
          const entry = {
            receiptCode,
            submissionKind: kind,
            jurisdiction,
            locality,
            targetRecordId: targetRecordId || null,
            text: sanitizeText(noteText, 600),
            suggestedUrl: cleanSuggestedUrl || null,
            recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
            verified: false,
            moderationStatus: 'pending_review',
            createdAt: ts,
          };
          if (!db) {
            return { persisted: false, entry };
          }
          await db.collection(OBSERVATIONS_COLLECTION).doc(receiptCode).set(entry);
          return { persisted: true, entry };
        });

        return reply(result.persisted ? 201 : 202, {
          persisted: result.persisted,
          receiptCode: result.entry.receiptCode,
          submissionKind: result.entry.submissionKind,
          recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
          verified: false,
          moderationStatus: 'pending_review',
          createdAt: result.entry.createdAt,
          officialSubmissionPerformed: false,
          message:
            'Recorded as an unverified community observation/correction request for moderator review. No official government complaint was filed.',
        });
      }

      // ── 3. Staff GET /queue ──────────────────────────────────────────────────
      if (method === 'GET' && action === 'queue') {
        const auth = await authorizeStaff(effectiveVerify, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const db = await effectiveGetStore().catch(() => null);
        if (!db) return reply(503, { error: 'Register store unavailable.' });

        const referenceDate = now();
        const [{ records }, obsSnap] = await Promise.all([
          loadMergedPublicRecords(db, referenceDate),
          db.collection(OBSERVATIONS_COLLECTION).limit(100).get(),
        ]);

        const scopedRecords = records.filter((r) =>
          isJurisdictionPermitted(auth.actor.jurisdiction, r.jurisdiction)
        );
        const pendingObservations = (obsSnap.docs || [])
          .map((d) => d.data())
          .filter((o) => isJurisdictionPermitted(auth.actor.jurisdiction, o.jurisdiction));

        return reply(200, {
          actorId: auth.actor.id,
          role: auth.actor.role,
          jurisdiction: auth.actor.jurisdiction,
          records: scopedRecords,
          pendingObservations,
        });
      }

      // ── 4. Staff GET /audit ──────────────────────────────────────────────────
      if (method === 'GET' && action === 'audit') {
        const auth = await authorizeStaff(effectiveVerify, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const db = await effectiveGetStore().catch(() => null);
        if (!db) return reply(503, { error: 'Audit store unavailable.' });

        const snap = await db.collection(AUDIT_COLLECTION).orderBy('at', 'desc').limit(150).get();
        const entries = (snap.docs || [])
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((entry) => isJurisdictionPermitted(auth.actor.jurisdiction, entry.jurisdiction));

        return reply(200, {
          role: auth.actor.role,
          jurisdiction: auth.actor.jurisdiction,
          entries,
        });
      }

      // ── 5. Staff POST /records (create, update, transition, supersede) ──────
      if (method === 'POST' && action === 'records') {
        const auth = await authorizeStaff(effectiveVerify, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const body = parsed.value || {};
        const op = body.operation || 'create';
        const targetJurisdiction = body.jurisdiction || body.record?.jurisdiction;

        const db = await effectiveGetStore().catch(() => null);
        if (!db) return reply(503, { error: 'Register store unavailable.' });

        const ts = now().toISOString();

        if (op === 'create') {
          if (!isJurisdictionPermitted(auth.actor.jurisdiction, targetJurisdiction)) {
            return reply(403, { error: 'Actor jurisdiction scope does not permit this state/UT.' });
          }
          let created;
          try {
            created = createNewRecord(
              {
                ...body,
                actor: auth.actor.id,
              },
              ts
            );
          } catch (err) {
            return reply(400, { error: err.message });
          }
          const clean = redactRecordForPublic(created);
          const ref = db.collection(RECORDS_COLLECTION).doc(clean.stableId);
          const outcome = await db.runTransaction(async (tx) => {
            const snap = await tx.get(ref);
            if (snap?.exists) {
              return { ok: false, status: 409, error: `Record ${clean.stableId} already exists.` };
            }
            tx.set(ref, clean);
            const auditRef = db.collection(AUDIT_COLLECTION).doc(nextAuditId(ts, clean.stableId));
            tx.set(auditRef, {
              at: ts,
              actor: auth.actor.id,
              role: auth.actor.role,
              jurisdiction: clean.jurisdiction,
              stableId: clean.stableId,
              eventType: EVENT_TYPES.RECORD_CREATED,
              summary: `Created record ${clean.stableId} (${clean.status})`,
            });
            return { ok: true, status: 201, record: clean };
          });
          return reply(outcome.status, outcome.ok ? { record: outcome.record } : { error: outcome.error });
        }

        const stableId = sanitizePlainText(body.stableId || '', { max: 120, multiline: false });
        if (!stableId) return reply(400, { error: 'stableId is required.' });

        const seeded = PUBLISHED_REGISTER_RECORDS.find((r) => r.stableId === stableId) || null;
        const ref = db.collection(RECORDS_COLLECTION).doc(stableId);

        const outcome = await db.runTransaction(async (tx) => {
          const snap = await tx.get(ref);
          const existing = snap?.exists ? snap.data() : seeded ? { ...seeded } : null;
          if (!existing) {
            return { ok: false, status: 404, error: `Record ${stableId} not found.` };
          }
          if (!isJurisdictionPermitted(auth.actor.jurisdiction, existing.jurisdiction)) {
            return { ok: false, status: 403, error: 'Actor jurisdiction scope does not cover this record.' };
          }
          const currentVersion = Number(existing.version) || 1;
          if (body.expectedVersion !== undefined && Number(body.expectedVersion) !== currentVersion) {
            return {
              ok: false,
              status: 409,
              error: `Version conflict: expected ${body.expectedVersion}, found ${currentVersion}.`,
            };
          }

          let nextRecord;
          let eventType;
          let summary;

          try {
            if (op === 'transition_status') {
              const resTransition = transitionStatus(
                existing,
                body.newStatus,
                body.note || '',
                ts,
                auth.actor.id
              );
              nextRecord = resTransition.record;
              eventType = EVENT_TYPES.STATUS_CHANGED;
              summary = `Status changed from ${existing.status} to ${nextRecord.status}`;
            } else if (op === 'add_corrective_action') {
              nextRecord = addCorrectiveAction(
                existing,
                body.owner,
                body.dueDate,
                body.description,
                ts,
                auth.actor.id
              );
              eventType = EVENT_TYPES.CORRECTIVE_ACTION_ADDED;
              summary = `Added corrective action assigned to ${body.owner}`;
            } else if (op === 'add_follow_up') {
              nextRecord = addFollowUpVisit(
                existing,
                body.date,
                body.visitStatus || 'pending',
                body.notes || '',
                ts,
                auth.actor.id
              );
              eventType = EVENT_TYPES.FOLLOW_UP_ADDED;
              summary = `Logged follow-up visit for ${body.date}`;
            } else if (op === 'add_amendment') {
              nextRecord = addAmendment(
                existing,
                body.amendedRecordId,
                body.reason || 'Amendment linked',
                ts,
                auth.actor.id
              );
              eventType = EVENT_TYPES.AMENDMENT_ADDED;
              summary = `Linked amendment ${body.amendedRecordId}`;
            } else if (op === 'supersede') {
              const { supersededOldRecord, newRecord } = supersedeRecord(
                existing,
                body.newRecord || {},
                ts,
                auth.actor.id
              );
              const cleanOld = redactRecordForPublic(supersededOldRecord);
              const cleanNew = redactRecordForPublic(newRecord);
              const checkNew = validateRecord(cleanNew);
              if (!checkNew.isValid) {
                return { ok: false, status: 400, error: checkNew.errors.join(', ') };
              }
              tx.set(ref, cleanOld);
              tx.set(db.collection(RECORDS_COLLECTION).doc(cleanNew.stableId), cleanNew);
              const auditRef = db.collection(AUDIT_COLLECTION).doc(nextAuditId(ts, cleanNew.stableId));
              tx.set(auditRef, {
                at: ts,
                actor: auth.actor.id,
                role: auth.actor.role,
                jurisdiction: cleanNew.jurisdiction,
                stableId: cleanNew.stableId,
                supersedesStableId: cleanOld.stableId,
                eventType: EVENT_TYPES.SUPERSEDED,
                summary: `Superseded ${cleanOld.stableId} with ${cleanNew.stableId}`,
              });
              return { ok: true, status: 201, record: cleanNew, supersededOldRecord: cleanOld };
            } else {
              return { ok: false, status: 400, error: `Unsupported operation: ${op}` };
            }
          } catch (err) {
            return { ok: false, status: 400, error: err.message };
          }

          nextRecord.version = currentVersion + 1;
          nextRecord.missingFields = computeMissingFields(nextRecord);
          const check = validateRecord(nextRecord);
          if (!check.isValid) {
            return { ok: false, status: 400, error: check.errors.join(', ') };
          }
          const cleanNext = redactRecordForPublic(nextRecord);
          tx.set(ref, cleanNext);
          const auditRef = db.collection(AUDIT_COLLECTION).doc(nextAuditId(ts, stableId));
          tx.set(auditRef, {
            at: ts,
            actor: auth.actor.id,
            role: auth.actor.role,
            jurisdiction: cleanNext.jurisdiction,
            stableId,
            version: cleanNext.version,
            eventType,
            summary: sanitizeText(summary, 280),
          });
          return { ok: true, status: 200, record: cleanNext };
        });

        return reply(
          outcome.status,
          outcome.ok
            ? { record: outcome.record, ...(outcome.supersededOldRecord ? { supersededOldRecord: outcome.supersededOldRecord } : {}) }
            : { error: outcome.error }
        );
      }

      // ── 6. Staff POST /moderate (community observation / correction review) ──
      if (method === 'POST' && action === 'moderate') {
        const auth = await authorizeStaff(effectiveVerify, req);
        if (!auth.ok) return reply(auth.status, { error: auth.error });

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'Payload too large.' });
        if (parsed.invalidJson) return reply(400, { error: 'Invalid JSON payload.' });

        const body = parsed.value || {};
        const receiptCode = sanitizePlainText(body.receiptCode || '', { max: 64, multiline: false });
        const resolution = sanitizePlainText(body.resolution || '', { max: 40, multiline: false });
        const reason = sanitizePlainText(body.reason || '', { max: 300, multiline: false });

        if (!receiptCode) return reply(400, { error: 'receiptCode is required.' });
        if (!['corroborated_note', 'needs_clarification', 'resolved', 'dismissed'].includes(resolution)) {
          return reply(400, { error: 'Invalid moderation resolution.' });
        }
        if (!reason) return reply(400, { error: 'Moderation reason is required.' });
        if (detectSensitiveData(reason).length > 0) {
          return reply(400, { error: 'Moderation reason cannot contain personal or child identifiers.' });
        }

        const db = await effectiveGetStore().catch(() => null);
        if (!db) return reply(503, { error: 'Register store unavailable.' });

        const ts = now().toISOString();
        const obsRef = db.collection(OBSERVATIONS_COLLECTION).doc(receiptCode);
        const outcome = await db.runTransaction(async (tx) => {
          const snap = await tx.get(obsRef);
          if (!snap?.exists) return { ok: false, status: 404, error: 'Observation/correction receipt not found.' };
          const current = snap.data();
          if (!isJurisdictionPermitted(auth.actor.jurisdiction, current.jurisdiction)) {
            return { ok: false, status: 403, error: 'Actor jurisdiction scope does not cover this observation.' };
          }
          const updated = {
            ...current,
            moderationStatus: resolution,
            moderationReason: sanitizeText(reason, 300),
            moderatedBy: auth.actor.id,
            moderatedAt: ts,
            // Preserves separate unverified origin; never converts community note into official authority finding
            recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
          };
          tx.set(obsRef, updated);
          const auditRef = db.collection(AUDIT_COLLECTION).doc(nextAuditId(ts, `mod-${receiptCode}`));
          tx.set(auditRef, {
            at: ts,
            actor: auth.actor.id,
            role: auth.actor.role,
            jurisdiction: current.jurisdiction,
            receiptCode,
            eventType: EVENT_TYPES.COMMUNITY_OBSERVATION_MODERATED,
            summary: `Moderated ${receiptCode} -> ${resolution}`,
          });
          return { ok: true, status: 200, observation: updated };
        });

        return reply(outcome.status, outcome.ok ? { observation: outcome.observation } : { error: outcome.error });
      }

      return reply(404, { error: 'Unknown school-meal-inspection-register endpoint.' });
    } catch (err) {
      return reply(500, { error: err?.message || 'Unexpected server error.' });
    }
  };
}

export default handlerFor();
