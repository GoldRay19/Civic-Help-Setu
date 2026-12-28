import { createHash } from 'node:crypto';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { istDay } from '../../../src/services/issue2356ScholarshipAlertService.js';
import { catalog, jurisdictions, reasons, usable, validReview } from '../../../src/features/landAcquisition/catalog.js';

const reads = createRateLimiter({ limit: 60, windowMs: 60000 });
const writes = createRateLimiter({ limit: 12, windowMs: 60000 });
const hash = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const refFor = (db, r) => db.collection('landAcquisitionReviews').doc(r.id);

function current(record, snapshot) {
  const { id, version, checked } = record;
  const stored = snapshot.data();
  const base = { id, version, checked, revision: 0, state: 'listed', pending: [] };
  if (!stored) return base;
  const { revision, state, pending } = stored;
  if (!Number.isSafeInteger(revision) || revision < 1) throw Error('Invalid revision');
  // A changed source can never inherit approval from an older content digest.
  if (stored.digest !== hash(record)) return { ...base, revision, state: 'withheld', pending: ['changed'] };
  if (!validReview(record, stored)) throw Error('Invalid review');
  return { id, version, revision, state, pending, checked: stored.checked };
}

function transition(db, record, command, actor, now) {
  const ref = refFor(db, record);
  const { revision, action, reason } = command;
  const event = ref.collection('events').doc(String(revision + 1));
  const fingerprint = hash([record, actor, action, reason]);
  return db.runTransaction(async tx => {
    const before = current(record, await tx.get(ref));
    if (before.revision !== revision) {
      return (await tx.get(event)).data()?.fingerprint === fingerprint ? before : null;
    }
    const next = { ...before, revision: revision + 1 };
    if (action === 'report') {
      if (before.pending.includes(reason)) return before;
      next.pending = [...before.pending, reason];
    } else {
      next.pending = [];
      next.state = action === 'approve' ? 'approved' : 'withheld';
      if (action === 'approve') {
        next.checked = istDay(now);
        if (next.checked < before.checked || record.effective > next.checked) return null;
      }
      if (!before.pending.length && before.state === next.state && before.checked === next.checked) return before;
    }
    const digest = hash(record);
    tx.set(ref, { ...next, digest });
    tx.create(event, { actor, before, next, action, reason, fingerprint, digest, at: now.toISOString() });
    return next;
  });
}

export function createAcquisitionHandler({
  getDb = getFirestoreAdmin, verify = defaultVerifyApprovalActor, now = () => new Date(),
  readLimit = reads, writeLimit = writes, records = catalog,
} = {}) {
  const sources = usable(records);
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const fail = (code, error) => res.status(code).json({ error });
    try {
      if (!['GET', 'POST'].includes(req.method)) return fail(405, 'Unsupported method');
      const limit = (req.method === 'GET' ? readLimit : writeLimit).take(clientKey(req.headers) || 'unknown');
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        return fail(429, 'Retry later');
      }
      if (req.method === 'GET') {
        const db = await getDb();
        if (!db) return fail(503, 'Unavailable');
        const snapshots = await db.getAll(...sources.map(r => refFor(db, r)));
        return res.status(200).json({ reviews: sources.map((r, i) => current(r, snapshots[i])) });
      }
      let body = req.body;
      if (typeof body === 'string') {
        if (body.length > 512) return fail(413, 'Too large');
        try { body = JSON.parse(body); } catch { return fail(400, 'Invalid JSON'); }
      }
      const record = sources.find(r => r.id === body?.id);
      if (!record || Object.keys(body).sort().join() !== 'action,id,reason,revision,version' ||
          record.version !== body.version || !Number.isSafeInteger(body.revision) || body.revision < 0 ||
          !['approve', 'withhold', 'report'].includes(body.action) ||
          !(body.action === 'approve' ? body.reason === 'checked' : reasons.includes(body.reason))) {
        return fail(400, 'Invalid review');
      }
      let actor = 'resident';
      if (body.action !== 'report') {
        const user = await verify(req);
        if (!user.ok) return fail(user.status || 401, 'Authentication required');
        const area = jurisdictions[record.office].area.toLowerCase();
        if (!user.actorId || user.role !== 'admin' ||
          !['*', area, ...area.split(', ')].includes(user.jurisdiction?.trim().toLowerCase())) {
          return fail(403, 'Outside review permissions');
        }
        actor = hash(user.actorId);
      }
      const db = await getDb();
      if (!db) return fail(503, 'Unavailable');
      const review = await transition(db, record, body, actor, now());
      if (!review) return fail(409, 'Refresh and check the source again');
      return res.status(200).json({ review });
    } catch { return fail(503, 'Review service unavailable'); }
  };
}

export default createAcquisitionHandler();
