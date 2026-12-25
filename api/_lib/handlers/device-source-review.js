import { createHash } from 'node:crypto';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { defaultVerifyStudentGrievanceActor as verifyEditor } from './student-grievance-reports.js';
import { sourceReport } from '../../../src/components/deviceLifecycle/lifecycle.js';

const limiter = createRateLimiter({ limit: 20, windowMs: 60000 });

export function createDeviceReviewHandler(database = getFirestoreAdmin, verify = verifyEditor) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    if (!limiter.take(clientKey(req.headers)).allowed) return res.status(429).json({ error: 'Try again later.' });
    try {
      if (req.method === 'POST') {
        const report = sourceReport(req.body?.source, req.body?.reason);
        if (!report) return res.status(400).json({ error: 'Invalid source flag.' });
        const db = await database();
        if (!db) return res.status(503).json({ error: 'Review service unavailable.' });
        const id = createHash('sha256').update(JSON.stringify(report)).digest('hex');
        const ref = db.collection('deviceSourceReviews').doc(id);
        await db.runTransaction(async tx => {
          const doc = await tx.get(ref);
          if (!doc.exists || doc.data().status === 'reviewed') {
            const previous = doc.exists ? doc.data() : null;
            const reviewHistory = previous ? [...(previous.reviewHistory || []), {
              decision: previous.decision, reviewedAt: previous.reviewedAt, reviewer: previous.reviewer,
            }] : [];
            tx.set(ref, { ...report, status: 'pending', createdAt: new Date().toISOString(), reviewHistory });
          }
        });
        return res.status(202).json({ id });
      }
      if (!['GET', 'PATCH'].includes(req.method)) return res.status(405).json({ error: 'Method unavailable.' });
      const actor = await verify(req);
      if (!actor.ok) return res.status(actor.status || 401).json({ error: actor.error });
      if (actor.role !== 'admin') return res.status(403).json({ error: 'Editor access required.' });
      const db = await database();
      if (!db) return res.status(503).json({ error: 'Review service unavailable.' });
      const collection = db.collection('deviceSourceReviews');
      if (req.method === 'GET') {
        const result = await collection.where('status', '==', 'pending').limit(100).get();
        return res.status(200).json({ items: result.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
      }
      const { id, decision } = req.body || {};
      if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id) || !['Checked', 'Needs follow-up'].includes(decision)) {
        return res.status(400).json({ error: 'Invalid review.' });
      }
      const ref = collection.doc(id);
      const updated = await db.runTransaction(async tx => {
        const doc = await tx.get(ref);
        if (!doc.exists || doc.data().status !== 'pending') return false;
        tx.update(ref, { status: 'reviewed', decision, reviewer: actor.actorId, reviewedAt: new Date().toISOString() });
        return true;
      });
      return res.status(updated ? 200 : 409).json({ updated });
    } catch { return res.status(503).json({ error: 'Review service unavailable.' }); }
  };
}

export default createDeviceReviewHandler();
