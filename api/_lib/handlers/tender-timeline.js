import { createHash } from 'node:crypto';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { identify, validAction } from '../../../src/features/tenderTimeline/review.js';

const limit = createRateLimiter({ limit: 12, windowMs: 60000 });
const allowed = (actor, office) => ['*', office.area.toLowerCase(), office.locality.toLowerCase()]
  .includes(actor.jurisdiction?.trim().toLowerCase());

export function createTenderTimelineHandler({
  getDb = getFirestoreAdmin, verify = defaultVerifyApprovalActor, limiter = limit,
} = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const fail = status => res.status(status).json({ error: 'Review request not completed' });
    if (!['GET', 'POST'].includes(req.method)) return fail(405);
    if (!limiter.take(clientKey(req.headers) || 'unknown').allowed) return fail(429);
    const read = req.method === 'GET';
    let data = req.body;
    if (!read && typeof data === 'string') {
      if (data.length > 512) return fail(413);
      try { data = JSON.parse(data); } catch { return fail(400); }
    }
    if (!read && !validAction(data)) return fail(400);
    const listing = read ? null : identify(data);
    const report = !read && data.action === 'report';
    try {
      let reviewer = 'public';
      let actor;
      if (!report) {
        actor = await verify(req);
        if (!actor.ok) return fail(actor.status || 401);
        if (actor.role !== 'admin' || !actor.actorId || (!read && !allowed(actor, listing.office))) return fail(403);
        reviewer = createHash('sha256').update(actor.actorId).digest('hex').slice(0, 20);
      }
      const db = await getDb();
      if (!db) return fail(503);
      const queue = db.collection('tenderTimelineReports');
      if (read) {
        const snapshot = await queue.where('status', '==', 'pending').get();
        const items = [];
        for (const doc of snapshot.docs) {
          const { tender, event, reason } = doc.data();
          const entry = identify({ tender, event, reason });
          if (entry?.id === doc.id && allowed(actor, entry.office)) items.push({ tender, event, reason });
        }
        return res.status(200).json({ items });
      }
      const ref = queue.doc(listing.id);
      const result = await db.runTransaction(async tx => {
        const previous = (await tx.get(ref)).data();
        if (report && previous) return 'received';
        if (!report && previous?.status !== 'pending') return previous?.status === data.action ? 'resolved' : null;
        const status = report ? 'pending' : data.action;
        const at = new Date().toISOString();
        tx.set(ref, { tender: data.tender, event: data.event, reason: data.reason, status, at });
        tx.create(ref.collection('audit').doc(status), {
          from: previous?.status || 'new', to: status, at, reviewer, source: listing.url,
        });
        return report ? 'received' : 'resolved';
      });
      return result ? res.status(200).json({ status: result }) : fail(409);
    } catch {
      return fail(503);
    }
  };
}

export default createTenderTimelineHandler();
