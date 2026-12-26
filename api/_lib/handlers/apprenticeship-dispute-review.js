import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, clientKey } from '../abuseGuard.js';
import {
  records,
  indexRecords,
  correctionReasons,
  moderationActions,
} from '../../../src/features/apprenticeshipDispute/catalog.js';

const catalogue = indexRecords(records);
const defaultLimiter = createRateLimiter({ limit: 12, windowMs: 60000 });
const initialEntry = { state: 'approved', revision: 0, reason: null };
const allowedBodyKeys = ['id', 'action', 'reason', 'revision'];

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
        if (!db) return reply(503);

        const docs = await db.getAll(
          ...catalogue.map((row) => db.collection('apprenticeshipDisputeReviews').doc(row.id)),
        );

        return reply(
          200,
          Object.fromEntries(
            docs.map((doc) => {
              const { state, revision, reason } = doc.data() || initialEntry;
              return [
                doc.id,
                {
                  state,
                  revision,
                  reason: correctionReasons.includes(reason) ? reason : null,
                },
              ];
            }),
          ),
        );
      }

      if (!limiter.take(clientKey(req.headers)).allowed) return reply(429);

      const body = req.body;
      if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).some((key) => !allowedBodyKeys.includes(key))
      ) {
        return reply(400);
      }

      const { id, action, reason, revision } = body;
      const source = catalogue.find((row) => row.id === id);
      if (
        !source ||
        !Number.isSafeInteger(revision) ||
        revision < 0 ||
        typeof action !== 'string'
      ) {
        return reply(400);
      }

      const isReport = action === 'report';
      let actorId = null;

      if (isReport) {
        if (!correctionReasons.includes(reason)) return reply(400);
      } else {
        if (!Object.hasOwn(moderationActions, action)) return reply(400);
        const actor = await verify(req);
        if (!actor.ok) return reply(actor.status);
        if (
          actor.role !== 'admin' ||
          !actor.actorId ||
          !['*', source.jurisdiction].includes(actor.jurisdiction)
        ) {
          return reply(403);
        }
        if (typeof reason !== 'string' || !reason.trim() || reason.length > 240) {
          return reply(400);
        }
        actorId = actor.actorId;
      }

      const db = await store();
      if (!db) return reply(503);

      const ref = db.collection('apprenticeshipDisputeReviews').doc(id);
      const statusCode = await db.runTransaction(async (tx) => {
        const current = (await tx.get(ref)).data() || initialEntry;
        if (current.revision !== revision || current.state === 'retired') return 409;
        if (isReport && ['pending', 'revise'].includes(current.state)) return 409;

        const nextState = isReport ? 'pending' : moderationActions[action];
        const nextEntry = {
          state: nextState,
          revision: revision + 1,
          reason: isReport ? reason : null,
        };

        tx.set(ref, nextEntry);
        tx.create(ref.collection('events').doc(String(nextEntry.revision)), {
          ...nextEntry,
          reason,
          actorId,
          action,
          at: new Date().toISOString(),
          source,
        });
        return 200;
      });

      return reply(statusCode);
    } catch {
      return reply(503);
    }
  };
}

export default handlerFor();
