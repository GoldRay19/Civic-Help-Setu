import { campHandler } from './relief-camps.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { authorizeToiletModerator as authorizeAdmin } from '../toiletModerator.js';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { sites, concerns, validCheck } from '../../../src/components/shelterAccess/model.js';

const limiter = createRateLimiter({ limit: 10, windowMs: 60000 });
const known = (dict, key) => typeof key === 'string' && Object.hasOwn(dict, key);

export function createHandler(database = getFirestoreAdmin, authorize = authorizeAdmin, rate = limiter) {
  const relief = campHandler(database, authorize, rate);
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.query?.view === 'relief') return relief(req, res);
    const fail = code => res.status(code).json({ ok: false });
    const body = req.body || {};
    const { site, origin, concern, decision, id } = body;
    try {
      if (req.method === 'GET') {
        const db = await database();
        const entries = await Promise.all(Object.keys(sites).map(async key => {
          const data = (await db.collection('shelterChecks').doc(key).get()).data();
          return [key, validCheck(data) ? { spaces: data.spaces, features: data.features, checked: data.checked } : null];
        }));
        return res.status(200).json({ checks: Object.fromEntries(entries) });
      }
      if (req.method === 'POST') {
        if (!rate.take(clientKey(req.headers) || 'unknown').allowed) return fail(429);
        if (Object.keys(body).length !== 3 || !known(sites, site) || !known(concerns, concern) ||
          !['community','volunteer'].includes(origin)) return fail(400);
        const db = await database();
        await db.collection('shelterConcerns').add({ site, origin, concern, status: 'pending', created: Date.now() });
        return res.status(201).json({ pending: true });
      }
      if (req.method !== 'PATCH') return fail(405);
      const actor = await authorize(req);
      if (!actor?.userId || actor.status) return fail(actor?.status || 403);
      const db = await database();
      const reports = db.collection('shelterConcerns');
      if (decision === 'list') {
        const result = await reports.where('status', '==', 'pending').limit(50).get();
        return res.status(200).json({ items: result.docs.map(doc => ({ ...doc.data(), id: doc.id })) });
      }
      const audit = { reviewer: actor.userId, checked: Date.now() };
      if (decision === 'verify') {
        if (!known(sites, site) || !validCheck(body) || body.confirmed !== true) return fail(400);
        await db.collection('shelterChecks').doc(site).set({ ...audit, spaces: body.spaces, features: body.features });
      } else {
        if (!['dismiss','hold'].includes(decision) || typeof id !== 'string' || !/^[\w-]{1,100}$/.test(id)) return fail(400);
        const ref = reports.doc(id);
        const updated = await db.runTransaction(async tx => {
          const report = (await tx.get(ref)).data();
          if (report?.status !== 'pending') return false;
          if (decision === 'hold') tx.delete(db.collection('shelterChecks').doc(report.site));
          tx.update(ref, { ...audit, status: decision });
          return true;
        });
        if (!updated) return fail(409);
      }
      return res.status(200).json({ ok: true });
    } catch {
      return fail(503);
    }
  };
}
export default createHandler();
