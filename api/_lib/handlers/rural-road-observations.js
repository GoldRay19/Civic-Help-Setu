import { createHash } from 'node:crypto';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { resolveRole } from '../../../src/services/roleService.js';
import { istDay } from '../../../src/services/issue2356ScholarshipAlertService.js';
import { validPublicObservation, publicObservationDecisions, publicObservationPayload } from '../../../src/features/ruralRoadMaintenance/reportModel.js';

const limiter = createRateLimiter({ limit: 12, windowMs: 60000 });
const readLimiter = createRateLimiter({ limit: 60, windowMs: 60000 });
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function requestView(req) {
  if (typeof req.query?.view === 'string') return req.query.view;
  try { return new URL(req.url || '', 'https://local.invalid').searchParams.get('view') || ''; } catch { return ''; }
}

async function verifyReviewer(req) {
  const token = /^Bearer (\S+)$/.exec(req.headers?.authorization || '')?.[1];
  const secretKey = globalThis.process?.env?.CLERK_SECRET_KEY;
  if (!token) return { ok: false, status: 401 };
  if (!secretKey) return { ok: false, status: 503 };
  try {
    const { verifyToken, createClerkClient } = await import('@clerk/backend');
    const claims = await verifyToken(token, { secretKey });
    if (!claims.sub) return { ok: false, status: 401 };
    const clerk = createClerkClient({ secretKey });
    if (claims.sid) {
      const session = await clerk.sessions.getSession(claims.sid);
      if (session.status !== 'active' || session.userId !== claims.sub) return { ok: false, status: 401 };
    }
    const user = await clerk.users.getUser(claims.sub);
    return {
      ok: true,
      actorId: claims.sub,
      role: resolveRole(user?.publicMetadata),
      jurisdiction: typeof user?.publicMetadata?.jurisdiction === 'string' ? user.publicMetadata.jurisdiction : '',
    };
  } catch { return { ok: false, status: 401 }; }
}

export function createRuralRoadObservationsHandler({
  connect = getFirestoreAdmin,
  identify = verifyReviewer,
  limit = limiter,
  readLimit = readLimiter,
  now = () => new Date(),
} = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const fail = (code, error) => res.status(code).json({ error });
    if (!limit.take(clientKey(req.headers || {})).allowed) return fail(429, 'Please wait before retrying.');
    const view = requestView(req);
    const queue = req.method === 'GET' && view === 'queue';
    if (!['GET', 'POST', 'PATCH'].includes(req.method)) return fail(405, 'Method unavailable.');

    let actor;
    if (queue || req.method === 'PATCH') {
      try { actor = await identify(req); } catch { actor = null; }
      if (!actor?.ok) return fail(actor?.status || 401, 'Reviewer sign-in required.');
      if (actor.role !== 'admin') return fail(403, 'Administrator review is required.');
    }
    if (req.method === 'GET') {
      const read = readLimit.take(clientKey(req.headers || {}));
      if (!read.allowed) {
        res.setHeader('Retry-After', String(read.retryAfterSeconds));
        return fail(429, 'Please wait before retrying.');
      }
    }

    let body = req.body;
    if (typeof body === 'string') {
      if (body.length > 1200) return fail(413, 'Request too large.');
      try { body = JSON.parse(body); } catch { return fail(400, 'Invalid JSON.'); }
    }
    const today = istDay(now());
    if (req.method === 'POST' && !validPublicObservation(body, today)) return fail(400, 'Invalid observation. Remove personal data and check the public segment reference, date and fields.');
    if (req.method === 'PATCH' && (!body || Object.keys(body).sort().join() !== 'decision,id' ||
      !/^[a-f0-9]{64}$/.test(body.id || '') || !publicObservationDecisions.includes(body.decision))) return fail(400, 'Invalid review decision.');

    try {
      const db = await connect();
      if (!db) return fail(503, 'Observation review service unavailable.');
      const collection = db.collection('ruralRoadObservations');
      if (req.method === 'POST') {
        const report = publicObservationPayload(body);
        delete report.consent;
        const id = digest(report);
        const ref = collection.doc(id);
        const submittedAt = now().toISOString();
        let currentStatus = 'pending_review';
        let duplicate = false;
        await db.runTransaction(async tx => {
          const existing = await tx.get(ref);
          if (existing.exists) {
            duplicate = true;
            currentStatus = existing.data()?.status || 'pending_review';
          } else tx.create(ref, {
              ...report,
              id,
              status: 'pending_review',
              classification: 'community_observation',
              submittedAt,
              auditHistory: [{ action: 'submitted', status: 'pending_review', at: submittedAt }],
            });
        });
        return res.status(202).json({ id, status: currentStatus, duplicate,
          message: 'Observation received or an identical record already exists. It is not an official inspection or complaint.' });
      }

      if (req.method === 'PATCH') {
        const ref = collection.doc(body.id);
        const report = await db.runTransaction(async tx => {
          const snapshot = await tx.get(ref);
          if (!snapshot.exists || snapshot.data()?.status !== 'pending_review') return null;
          const current = snapshot.data();
          const scope = actor.jurisdiction?.trim().toLowerCase();
          const target = [current.state, current.district].map(value => value.toLowerCase());
          if (!scope || (scope !== '*' && scope !== 'india' && !target.includes(scope))) return 'forbidden';
          const checkedAt = now().toISOString();
          const status = body.decision;
          tx.update(ref, {
            status,
            reviewedAt: checkedAt,
            reviewer: digest(actor.actorId).slice(0, 20),
            auditHistory: [...(Array.isArray(current.auditHistory) ? current.auditHistory : []),
              { action: 'reviewed', prior: current.status, status, at: checkedAt, reviewer: digest(actor.actorId).slice(0, 20) }],
          });
          return { ...current, status, reviewedAt: checkedAt };
        });
        if (report === 'forbidden') return fail(403, 'This review is outside your jurisdiction.');
        if (!report) return fail(409, 'Observation was already reviewed or could not be found.');
        return res.status(200).json({ report: { id: report.id, status: report.status, reviewedAt: report.reviewedAt } });
      }

      const snapshot = await collection.where('status', '==', queue ? 'pending_review' : 'approved').limit(100).get();
      const scope = actor?.jurisdiction?.trim().toLowerCase();
      const reports = snapshot.docs.map(doc => doc.data())
        .filter(report => report.classification === 'community_observation')
        .filter(report => !queue || scope === '*' || scope === 'india' ||
          [report.state, report.district].some(value => value.toLowerCase() === scope))
        .sort((a, b) => b.observedOn.localeCompare(a.observedOn) || a.id.localeCompare(b.id))
        .map(({ id, state, district, block, segmentId, kind, observedOn, status, submittedAt, reviewedAt }) => ({
          id, state, district, block, segmentId, kind, observedOn, status, submittedAt, reviewedAt: reviewedAt || null,
          provenance: 'community_observation',
        }));
      return res.status(200).json({ reports });
    } catch {
      return fail(503, 'Observation review service unavailable.');
    }
  };
}

export default createRuralRoadObservationsHandler();
