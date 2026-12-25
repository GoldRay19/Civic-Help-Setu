import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { authorizeToiletModerator as authorizeAdmin } from '../toiletModerator.js';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { validReport } from '../../../src/components/childcare/catalog.js';

const limiter = createRateLimiter({ limit: 6, windowMs: 60000 });

export function createHandler(database = getFirestoreAdmin, authorize = authorizeAdmin, rate = limiter) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const fail = code => res.status(code).json({ ok: false });
    const body = req.body || {};
    try {
      if (req.method === 'POST') {
        if (!rate.take(clientKey(req.headers) || 'unknown').allowed) return fail(429);
        if (!validReport(body)) return fail(400);
        const db = await database();
        const ref = db.collection('childcareFeedback').doc(body.site + '-' + body.topic);
        // One pending or published flag per topic. Repeat reports cannot overwrite moderation.
        await db.runTransaction(async tx => {
          const prior = (await tx.get(ref)).data();
          if (!prior || prior.status === 'dismissed') {
            tx.set(ref, { site: body.site, topic: body.topic, status: 'pending' });
          }
        });
        return res.status(202).json({ received: true });
      }
      if (!['GET','PATCH'].includes(req.method)) return fail(405);
      let actor;
      if (req.method === 'PATCH') {
        actor = await authorize(req);
        if (!actor?.userId || actor.status) return fail(actor?.status || 403);
      }
      const db = await database();
      const reports = db.collection('childcareFeedback');
      if (!actor || body.decision === 'list') {
        const snapshot = await reports.where('status','==', actor ? 'pending' : 'published').limit(50).get();
        const items = snapshot.docs.map(doc => {
          const { site, topic } = doc.data();
          return { site, topic };
        }).filter(validReport);
        return res.status(200).json({ items });
      }
      const { site, topic, decision } = body;
      if (!validReport({ site, topic }) || !['published','dismissed'].includes(decision)) return fail(400);
      const ref = reports.doc(site + '-' + topic);
      const changed = await db.runTransaction(async tx => {
        const prior = (await tx.get(ref)).data();
        if (prior?.status !== 'pending' && !(prior?.status === 'published' && decision === 'dismissed')) return false;
        tx.update(ref, { status: decision, reviewer: actor.userId, reviewed: new Date().toISOString() });
        return true;
      });
      return changed ? res.status(200).json({ ok: true }) : fail(409);
    } catch {
      return fail(503);
    }
  };
}
export default createHandler();
