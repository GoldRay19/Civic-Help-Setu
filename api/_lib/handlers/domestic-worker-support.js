import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { createRateLimiter, clientKey } from '../abuseGuard.js';
import {
  records,
  indexRecords,
  reasons,
  actions,
} from '../../../src/features/domesticWorker/catalog.js';
import { wageSourcesAsReviewRecords } from '../../../src/features/domesticWorker/wageNotifications.js';

const catalogue = indexRecords([...records, ...wageSourcesAsReviewRecords()]);
const limit = createRateLimiter({ limit: 12, windowMs: 60000 });
const initial = { state: 'approved', revision: 0, reason: null };
export function handlerFor({
  verify = defaultVerifyApprovalActor,
  store = getFirestoreAdmin,
  limiter = limit,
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
          ...catalogue.map((row) => db.collection('workerSourceReviews').doc(row.id)),
        );
        return reply(
          200,
          Object.fromEntries(
            docs.map((doc) => {
              const { state, revision, reason } = doc.data() || initial;
              return [doc.id, { state, revision, reason }];
            }),
          ),
        );
      }
      if (!limiter.take(clientKey(req.headers)).allowed) return reply(429);
      const body = req.body;
      if (
        !body ||
        typeof body !== 'object' ||
        Object.keys(body).some((k) => !['id', 'action', 'reason', 'revision'].includes(k))
      )
        return reply(400);
      const { id, action, reason, revision } = body;
      const source = catalogue.find((row) => row.id === id);
      if (!source || !Number.isSafeInteger(revision) || revision < 0 || typeof action !== 'string')
        return reply(400);
      const report = action === 'report';
      let actorId = null;
      if (report) {
        if (!reasons.includes(reason)) return reply(400);
      } else {
        if (!Object.hasOwn(actions, action)) return reply(400);
        const actor = await verify(req);
        if (!actor.ok) return reply(actor.status);
        if (
          actor.role !== 'admin' ||
          !actor.actorId ||
          !['*', source.area].includes(actor.jurisdiction)
        )
          return reply(403);
        if (typeof reason !== 'string' || !reason.trim() || reason.length > 240) return reply(400);
        actorId = actor.actorId;
      }
      const db = await store();
      if (!db) return reply(503);
      const ref = db.collection('workerSourceReviews').doc(id);
      const code = await db.runTransaction(async (tx) => {
        const old = (await tx.get(ref)).data() || initial;
        if (old.revision !== revision || old.state === 'retired') return 409;
        if (report && ['pending', 'revise'].includes(old.state)) return 409;
        const state = report ? 'pending' : actions[action];
        const next = { state, revision: revision + 1, reason: report ? reason : null };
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
      return reply(503);
    }
  };
}
export default handlerFor();
