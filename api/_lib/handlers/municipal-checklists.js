import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { applyReview, listReviews } from '../municipalChecklistStore.js';
import { catalog } from '../../../src/features/municipalChecklists/catalog.js';
import { usableRecords, validCommand } from '../../../src/features/municipalChecklists/model.js';

const limiter = createRateLimiter({ limit: 12, windowMs: 60000 });
const defaultRecords = usableRecords(catalog);

export function createChecklistHandler({
  getDb = getFirestoreAdmin, verify = defaultVerifyApprovalActor, rate = limiter, now = () => new Date(),
  reviewRoles = ['admin'],
  records = defaultRecords, policy, readLimit,
} = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const fail = (code, error) => res.status(code).json({ error });
    try {
      if (req.method === 'GET') {
        const limit = readLimit?.take(clientKey(req.headers) || 'unknown');
        if (limit && !limit.allowed) {
          res.setHeader('Retry-After', String(limit.retryAfterSeconds));
          return fail(429, 'Please wait before retrying');
        }
        const db = await getDb();
        if (!db) return fail(503, 'Review service unavailable');
        return res.status(200).json({ reviews: await listReviews(db, records, policy) });
      }
      if (req.method !== 'POST') return fail(405, 'Unsupported method');
      const limit = rate.take(clientKey(req.headers) || 'unknown');
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        return fail(429, 'Please wait before retrying');
      }
      let body = req.body;
      if (typeof body === 'string') {
        if (body.length > 1024) return fail(413, 'Request too large');
        try { body = JSON.parse(body); } catch { return fail(400, 'Invalid JSON'); }
      }
      const record = records.find(r => r.id === body?.id);
      if (!(policy?.validCommand ?? validCommand)(body, record)) return fail(400, 'Invalid checklist action');
      let actorId = null;
      if (body.action !== 'submit') {
        const user = await verify(req);
        if (!user.ok) return fail(user.status || 401, 'Sign in again');
        const scope = user.jurisdiction?.trim().toLowerCase();
        if (!user.actorId || !reviewRoles.includes(user.role) ||
            !['*', record.state.toLowerCase(), record.jurisdiction.toLowerCase()].includes(scope)) {
          return fail(403, 'Administrator outside scope');
        }
        actorId = user.actorId;
      }
      const db = await getDb();
      if (!db) return fail(503, 'Review service unavailable');
      const review = await applyReview(db, record, body, actorId, now(), policy);
      if (!review) return fail(409, 'Refresh the record and verify its current source');
      return res.status(200).json({ review });
    } catch {
      return fail(503, 'Review service unavailable');
    }
  };
}

export default createChecklistHandler();
