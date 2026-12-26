import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, clientKey } from '../abuseGuard.js';
import {
  records,
  indexRecords,
  CORRECTION_REASONS,
  REVIEW_ACTIONS,
} from '../../../src/features/foodInspectionTracker/catalog.js';

const catalogue = indexRecords(records);
const defaultLimiter = createRateLimiter({ limit: 12, windowMs: 60000 });
const initialState = { state: 'approved', revision: 0, reason: null };
const ALLOWED_BODY_KEYS = ['id', 'action', 'reason', 'revision'];

export function handlerFor({
  verify = defaultVerifyApprovalActor,
  store = getFirestoreAdmin,
  limiter = defaultLimiter,
} = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const reply = (code, data = {}) => res.status(code).json(data);

    if (!['GET', 'POST'].includes(req.method)) {
      return reply(405, { error: 'Method not allowed' });
    }

    try {
      if (req.method === 'GET') {
        const db = await store();
        if (!db) {
          return reply(503, { error: 'Source review store unavailable' });
        }
        const docs = await db.getAll(
          ...catalogue.map((row) => db.collection('foodInspectionSourceReviews').doc(row.id)),
        );
        const statuses = Object.fromEntries(
          docs.map((doc) => {
            const raw = doc.data() || initialState;
            return [
              doc.id,
              {
                state: raw.state,
                revision: Number.isSafeInteger(raw.revision) ? raw.revision : 0,
                reason: CORRECTION_REASONS.includes(raw.reason) ? raw.reason : null,
              },
            ];
          }),
        );
        return reply(200, statuses);
      }

      if (!limiter.take(clientKey(req.headers)).allowed) {
        return reply(429, { error: 'Too many requests; please wait before reporting again' });
      }

      const body = req.body;
      if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).some((k) => !ALLOWED_BODY_KEYS.includes(k))
      ) {
        return reply(400, { error: 'Invalid request payload' });
      }

      const { id, action, reason, revision } = body;
      const source = catalogue.find((row) => row.id === id);
      if (
        !source ||
        !Number.isSafeInteger(revision) ||
        revision < 0 ||
        typeof action !== 'string'
      ) {
        return reply(400, { error: 'Invalid source id, revision, or action' });
      }

      const isPublicReport = action === 'report';
      let actorId = null;

      if (isPublicReport) {
        if (!CORRECTION_REASONS.includes(reason)) {
          return reply(400, { error: 'Choose one of the fixed correction reason categories' });
        }
      } else {
        if (!Object.hasOwn(REVIEW_ACTIONS, action)) {
          return reply(400, { error: 'Unsupported review action' });
        }
        const actor = await verify(req);
        if (!actor || !actor.ok) {
          return reply(actor?.status || 401, { error: 'Authentication required' });
        }
        if (
          actor.role !== 'admin' ||
          !actor.actorId ||
          !['*', source.jurisdiction].includes(actor.jurisdiction)
        ) {
          return reply(403, { error: 'Forbidden for this jurisdiction' });
        }
        if (typeof reason !== 'string' || !reason.trim() || reason.length > 240) {
          return reply(400, { error: 'Provide a concise moderation reason (1-240 characters)' });
        }
        actorId = actor.actorId;
      }

      const db = await store();
      if (!db) {
        return reply(503, { error: 'Source review store unavailable' });
      }

      const ref = db.collection('foodInspectionSourceReviews').doc(id);
      const outcomeCode = await db.runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        const current = snapshot.data() || initialState;
        if (current.revision !== revision || current.state === 'retired') {
          return 409;
        }
        if (isPublicReport && ['pending', 'revise'].includes(current.state)) {
          return 409;
        }
        const nextState = isPublicReport ? 'pending' : REVIEW_ACTIONS[action];
        const next = {
          state: nextState,
          revision: revision + 1,
          reason: isPublicReport ? reason : null,
        };
        tx.set(ref, next);
        tx.create(ref.collection('events').doc(String(next.revision)), {
          ...next,
          reason,
          actorId,
          action,
          at: new Date().toISOString(),
          sourceSnapshot: {
            id: source.id,
            title: source.title,
            jurisdiction: source.jurisdiction,
            officialUrl: source.officialUrl,
            lastVerifiedDate: source.lastVerifiedDate,
          },
        });
        return 200;
      });

      if (outcomeCode === 409) {
        return reply(409, { error: 'Record revision changed or already has an open review' });
      }
      return reply(200, { ok: true, id, revision: revision + 1 });
    } catch {
      return reply(503, { error: 'Source review service temporarily unavailable' });
    }
  };
}

export default handlerFor();
