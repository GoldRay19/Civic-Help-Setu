import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, clientKey } from '../abuseGuard.js';
import {
  records,
  indexRecords,
  REVIEW_REASONS,
  REVIEW_ACTIONS,
} from '../../../src/features/roadSafetyAudit/catalog.js';

const catalogue = indexRecords(records);
const defaultLimiter = createRateLimiter({ limit: 12, windowMs: 60000 });
const initial = { state: 'approved', revision: 0, reason: null };

export function handlerFor({
  verify = defaultVerifyApprovalActor,
  store = getFirestoreAdmin,
  limiter = defaultLimiter,
} = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const reply = (code, data = {}) => res.status(code).json(data);
    if (!['GET', 'POST'].includes(req.method)) return reply(405);

    try {
      if (req.method === 'GET') {
        const db = await store();
        if (!db) return reply(503, { error: 'Review storage unavailable' });
        const docs = await db.getAll(
          ...catalogue.map((row) => db.collection('roadSafetyAuditSourceReviews').doc(row.id)),
        );
        return reply(
          200,
          Object.fromEntries(
            docs.map((doc) => {
              const { state, revision, reason } = doc.data() || initial;
              return [
                doc.id,
                {
                  state,
                  revision,
                  reason: REVIEW_REASONS.includes(reason) ? reason : null,
                },
              ];
            }),
          ),
        );
      }

      if (!limiter.take(clientKey(req.headers)).allowed) {
        return reply(429, { error: 'Too many requests' });
      }

      const body = req.body;
      if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).some((k) => !['id', 'action', 'reason', 'revision'].includes(k))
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
        return reply(400, { error: 'Invalid source reference or revision' });
      }

      const isReport = action === 'report';
      let actorId = null;

      if (isReport) {
        if (!REVIEW_REASONS.includes(reason)) {
          return reply(400, { error: 'Select one of the supported issue categories' });
        }
      } else {
        if (!Object.hasOwn(REVIEW_ACTIONS, action)) {
          return reply(400, { error: 'Unsupported review action' });
        }
        const actor = await verify(req);
        if (!actor.ok) return reply(actor.status);
        if (
          actor.role !== 'admin' ||
          !actor.actorId ||
          !['*', source.jurisdiction].includes(actor.jurisdiction)
        ) {
          return reply(403, { error: 'Forbidden for this jurisdiction' });
        }
        if (typeof reason !== 'string' || !reason.trim() || reason.length > 240) {
          return reply(400, { error: 'A review note up to 240 characters is required' });
        }
        actorId = actor.actorId;
      }

      const db = await store();
      if (!db) return reply(503, { error: 'Review storage unavailable' });

      const ref = db.collection('roadSafetyAuditSourceReviews').doc(id);
      const code = await db.runTransaction(async (tx) => {
        const old = (await tx.get(ref)).data() || initial;
        if (old.revision !== revision || old.state === 'retired') return 409;
        if (isReport && ['pending', 'revise'].includes(old.state)) return 409;

        const state = isReport ? 'pending' : REVIEW_ACTIONS[action];
        const next = {
          state,
          revision: revision + 1,
          reason: isReport ? reason : null,
        };
        tx.set(ref, next);
        tx.create(ref.collection('events').doc(String(next.revision)), {
          ...next,
          reason,
          actorId,
          action,
          at: new Date().toISOString(),
          source,
        });
        return 200;
      });

      return reply(code);
    } catch {
      return reply(503, { error: 'Review service temporarily unavailable' });
    }
  };
}

export default handlerFor();
