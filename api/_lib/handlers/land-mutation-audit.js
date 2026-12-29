import { randomUUID } from 'node:crypto';
import { defaultVerifyApprovalActor } from './agent-approval-inbox.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { MUTATION_SOURCES } from '../../../src/features/4285-land-record-mutation-audit-workspace/catalog.js';
import { ingestSources, validDate } from '../../../src/features/4285-land-record-mutation-audit-workspace/engine.js';

const limiter = createRateLimiter({ limit: 10, windowMs: 60000 });
const REVIEWS = 'landMutationSourceReviews';
const CORRECTIONS = 'landMutationSourceCorrections';
const AUDIT = 'landMutationSourceAudit';
const REASONS = ['broken_link', 'wrong_jurisdiction', 'outdated', 'conflict', 'source_checked', 'withdrawn'];
const PUBLIC_REASONS = REASONS.slice(0, 4);
const permitted = (actor, source) => actor.jurisdiction === '*' ||
  String(actor.jurisdiction || '').toLowerCase() === source.jurisdiction.toLowerCase();

export function createLandMutationAuditHandler({ store = getFirestoreAdmin, verifyActor = defaultVerifyApprovalActor, rateLimiter = limiter, now = () => new Date() } = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const reply = (status, data) => res.status(status).json(data);
    const action = (req.url || '').split('?')[0].split('/').filter(Boolean).at(-1);
    const body = req.body || {};
    try {
      const sources = ingestSources(MUTATION_SOURCES);
      if (req.method === 'GET' && action === 'catalog') {
        const db = await store();
        if (!db) return reply(200, { sources, reviewState: 'unavailable' });
        const docs = await db.getAll(...sources.map((s) => db.collection(REVIEWS).doc(s.id)));
        return reply(200, {
          sources: sources.map((s, i) => {
            const overlay = docs[i]?.data?.();
            if (!overlay) return { ...s, revision: 0 };
            if (overlay.sourceVersion !== s.version) return { ...s, status: 'needs_review', revision: overlay.revision };
            return { ...s, status: overlay.status, verifiedOn: overlay.verifiedOn || s.verifiedOn,
              revision: overlay.revision, reviewReason: overlay.reviewReason || null };
          }),
          reviewState: 'available',
        });
      }
      if (req.method === 'POST' && action === 'corrections') {
        if (!rateLimiter.take(clientKey(req.headers) || 'unknown').allowed) return reply(429, { error: 'Try again later.' });
        const source = sources.find((s) => s.id === body.sourceId);
        if (!source || !PUBLIC_REASONS.includes(body.reason)) return reply(400, { error: 'Invalid correction request.' });
        const db = await store();
        if (!db) return reply(503, { error: 'Review service unavailable.' });
        const receipt = randomUUID();
        await db.collection(CORRECTIONS).doc(receipt).set({
          sourceId: source.id, reason: body.reason, status: 'pending', createdAt: now().toISOString(),
        });
        return reply(202, { receipt, status: 'pending' });
      }
      if (!((req.method === 'GET' && action === 'reviews') || (req.method === 'POST' && action === 'review'))) {
        return reply(404, { error: 'Unknown route.' });
      }
      const actor = await verifyActor(req);
      if (!actor?.ok) return reply(actor?.status || 401, { error: 'Verified authentication required.' });
      if (actor.role !== 'admin' || !actor.actorId) return reply(403, { error: 'Maintainer role required.' });
      const db = await store();
      if (!db) return reply(503, { error: 'Review service unavailable.' });
      if (req.method === 'GET') {
        const [reviews, corrections, audit] = await Promise.all([
          db.getAll(...sources.map((s) => db.collection(REVIEWS).doc(s.id))),
          db.collection(CORRECTIONS).where('status', '==', 'pending').limit(100).get(),
          db.collection(AUDIT).orderBy('at', 'desc').limit(100).get(),
        ]);
        const allowed = sources.filter((s) => permitted(actor, s));
        const ids = new Set(allowed.map((s) => s.id));
        return reply(200, {
          sources: sources.flatMap((s, i) => {
            if (!ids.has(s.id)) return [];
            const overlay = reviews[i]?.data?.();
            return [{ ...s, ...(overlay?.sourceVersion === s.version ? overlay : {}),
              ...(overlay && overlay.sourceVersion !== s.version ? { status: 'needs_review' } : {}),
              revision: overlay?.revision || 0 }];
          }),
          corrections: corrections.docs.map((d) => ({ receipt: d.id, ...d.data() })).filter((d) => ids.has(d.sourceId)),
          audit: audit.docs.map((d) => d.data()).filter((d) => ids.has(d.sourceId)),
        });
      }
      const source = sources.find((s) => s.id === body.sourceId);
      if (!source || !permitted(actor, source)) return reply(403, { error: 'Source outside reviewer scope.' });
      const statusByAction = { approve: 'approved', revise: 'needs_review', retire: 'retired' };
      const status = Object.hasOwn(statusByAction, body.action) ? statusByAction[body.action] : null;
      const today = now().toISOString().slice(0, 10);
      if (!status || !REASONS.includes(body.reason) || !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 0 ||
          (body.action === 'approve' && (!validDate(body.verifiedOn) || body.verifiedOn > today ||
            (source.publishedOn && body.verifiedOn < source.publishedOn)))) {
        return reply(400, { error: 'Invalid review action, reason, revision or verification date.' });
      }
      if (body.receipt && (typeof body.receipt !== 'string' || !/^[a-f0-9-]{36}$/.test(body.receipt))) {
        return reply(400, { error: 'Invalid correction receipt.' });
      }
      const ref = db.collection(REVIEWS).doc(source.id);
      const auditRef = db.collection(AUDIT).doc(randomUUID());
      const outcome = await db.runTransaction(async (tx) => {
        const existing = await tx.get(ref);
        const previous = existing.data?.() || {};
        if ((previous.revision || 0) !== body.expectedRevision) return false;
        const correctionRef = body.receipt ? db.collection(CORRECTIONS).doc(body.receipt) : null;
        if (correctionRef) {
          const correction = await tx.get(correctionRef);
          if (!correction.exists || correction.data().sourceId !== source.id || correction.data().status !== 'pending') return false;
        }
        const next = { status, sourceVersion: source.version, revision: body.expectedRevision + 1,
          reviewReason: body.reason, verifiedOn: body.action === 'approve' ? body.verifiedOn : previous.verifiedOn || source.verifiedOn };
        tx.set(ref, next);
        tx.set(auditRef, { sourceId: source.id, previousStatus: previous.status || source.status, ...next, reason: body.reason, reviewer: actor.actorId, at: now().toISOString(), receipt: body.receipt || null });
        if (correctionRef) tx.set(correctionRef, { status: 'reviewed', reviewedAt: now().toISOString() }, { merge: true });
        return true;
      });
      return outcome ? reply(200, { status: 'saved' }) : reply(409, { error: 'Review changed or correction already handled. Reload the queue.' });
    } catch {
      return reply(503, { error: 'Mutation source service unavailable.' });
    }
  };
}

export default createLandMutationAuditHandler();
