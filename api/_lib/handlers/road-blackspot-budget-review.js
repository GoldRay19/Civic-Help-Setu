import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { indexCatalog, REVIEW_REASONS } from '../../../src/features/roadBlackspotBudget/catalog.js';

const catalog = indexCatalog().rows;
const records = new Map(catalog.map(row => [row.id, row]));
const limiter = createRateLimiter({ limit: 20, windowMs: 60000 });
const initial = { state: 'unreviewed', revision: 0, reason: null };
const decisions = ['needs-clarification', 'reviewed', 'dismissed'];

export function createBudgetReviewHandler({ store = getFirestoreAdmin, verify = defaultVerifyApprovalActor,
  rateLimiter = limiter, now = () => new Date().toISOString() } = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const reply = (status, data = {}) => res.status(status).json(data);
    try {
      const rate = rateLimiter.take(clientKey(req.headers || {}));
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        return reply(429, { error: 'Try again later.' });
      }
      if (req.method === 'GET') {
        const historyId = new URL(req.url || '/', 'https://localhost').searchParams.get('history');
        if (historyId) {
          const record = records.get(historyId);
          if (!record) return reply(400, { error: 'Unknown record.' });
          const actor = await verify(req);
          if (!actor.ok) return reply(actor.status || 401, { error: 'Authentication required.' });
          if (actor.role !== 'admin' || !actor.actorId ||
              !['*', record.jurisdiction.toLowerCase()].includes(String(actor.jurisdiction || '').toLowerCase())) {
            return reply(403, { error: 'Reviewer is outside this jurisdiction.' });
          }
          const db = await store();
          if (!db) return reply(503, { error: 'Review storage unavailable.' });
          const events = await db.collection('roadBlackspotBudgetReviews').doc(historyId).collection('events')
            .orderBy('revision', 'desc').limit(50).get();
          return reply(200, { events: events.docs.map(doc => {
            const { revision, state, action, reason, at } = doc.data();
            return { revision, state, action, reason: REVIEW_REASONS.includes(reason) ? reason : null, at };
          }) });
        }
        const db = await store();
        if (!db) return reply(503, { error: 'Review history unavailable.' });
        const snapshots = await db.getAll(...catalog.map(row => db.collection('roadBlackspotBudgetReviews').doc(row.id)));
        return reply(200, { reviews: Object.fromEntries(snapshots.map(doc => {
          const data = doc.data() || initial;
          return [doc.id, { state: data.state, revision: data.revision, reason: REVIEW_REASONS.includes(data.reason) ? data.reason : null }];
        })) });
      }
      if (req.method !== 'POST') return reply(405);
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body) ||
          Object.keys(body).some(key => !['id', 'action', 'reason', 'revision'].includes(key)) ||
          !records.has(body.id) || !Number.isSafeInteger(body.revision) || body.revision < 0) {
        return reply(400, { error: 'Invalid record or revision.' });
      }
      const record = records.get(body.id);
      const report = body.action === 'report';
      if (report ? !REVIEW_REASONS.includes(body.reason) : !decisions.includes(body.action) || body.reason != null) {
        return reply(400, { error: 'Invalid action or reason.' });
      }
      let actorId = null;
      if (!report) {
        const actor = await verify(req);
        if (!actor.ok) return reply(actor.status || 401, { error: 'Authentication required.' });
        if (actor.role !== 'admin' || !actor.actorId ||
            !['*', record.jurisdiction.toLowerCase()].includes(String(actor.jurisdiction || '').toLowerCase())) {
          return reply(403, { error: 'Reviewer is outside this jurisdiction.' });
        }
        actorId = actor.actorId;
      }
      const db = await store();
      if (!db) return reply(503, { error: 'Review storage unavailable.' });
      const ref = db.collection('roadBlackspotBudgetReviews').doc(record.id);
      const updated = await db.runTransaction(async tx => {
        const old = (await tx.get(ref)).data() || initial;
        if (report && old.state === 'pending' && old.reason === body.reason) return old;
        if (report && old.reason === 'conflicting-value' && old.state !== 'dismissed' && body.reason !== 'conflicting-value') return null;
        if (old.revision !== body.revision) return null;
        if (report && ['pending', 'needs-clarification'].includes(old.state)) return null;
        if (!report && !['pending', 'needs-clarification'].includes(old.state)) return null;
        if (!report && old.state === body.action) return null;
        const next = { state: report ? 'pending' : body.action, revision: old.revision + 1, reason: report ? body.reason : old.reason };
        tx.set(ref, next);
        tx.create(ref.collection('events').doc(String(next.revision)), { ...next, action: body.action, actorId, at: now() });
        return next;
      });
      return updated ? reply(200, { review: updated }) : reply(409, { error: 'Review changed. Refresh and retry.' });
    } catch { return reply(503, { error: 'Review service temporarily unavailable.' }); }
  };
}

export default createBudgetReviewHandler();
