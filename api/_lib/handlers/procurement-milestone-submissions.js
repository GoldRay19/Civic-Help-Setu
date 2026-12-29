import { createHash } from 'node:crypto';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { resolveRole } from '../../../src/services/roleService.js';
import { istDay } from '../../../src/services/issue2356ScholarshipAlertService.js';
import {
  MODERATION_DECISIONS,
  MODERATION_REASON_CODES,
  canModerateSubmission,
  publicSubmissionPayload,
  validPublicSubmission,
} from '../../../src/features/procurementMilestonePaymentExplorer/submissionModel.js';

const limiter = createRateLimiter({ limit: 12, windowMs: 60_000 });
const readLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function requestView(req) {
  if (typeof req.query?.view === 'string') return req.query.view;
  try {
    return new URL(req.url || '', 'https://local.invalid').searchParams.get('view') || '';
  } catch {
    return '';
  }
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
  } catch {
    return { ok: false, status: 401 };
  }
}

function allowedTransition(currentStatus, nextDecision) {
  if (currentStatus === 'pending_review') return MODERATION_DECISIONS.includes(nextDecision);
  if (currentStatus === 'escalated_conflict_review') {
    return ['approved', 'rejected', 'withheld_sensitive'].includes(nextDecision);
  }
  return false;
}

export function createProcurementMilestoneSubmissionsHandler({
  connect = getFirestoreAdmin,
  identify = verifyReviewer,
  limit = limiter,
  readLimit = readLimiter,
  now = () => new Date(),
} = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const fail = (code, error) => res.status(code).json({ error });
    const callerKey = clientKey(req.headers || {});
    if (callerKey && !limit.take(callerKey).allowed) {
      return fail(429, 'Please wait before retrying.');
    }
    const view = requestView(req);
    const queue = req.method === 'GET' && view === 'queue';
    if (!['GET', 'POST', 'PATCH'].includes(req.method)) return fail(405, 'Method unavailable.');

    let actor;
    if (queue || req.method === 'PATCH') {
      try {
        actor = await identify(req);
      } catch {
        actor = null;
      }
      if (!actor?.ok) return fail(actor?.status || 401, 'Reviewer sign-in required.');
      if (actor.role !== 'admin') return fail(403, 'Administrator moderation is required.');
    }

    if (req.method === 'GET' && callerKey) {
      const read = readLimit.take(callerKey);
      if (!read.allowed) {
        res.setHeader('Retry-After', String(read.retryAfterSeconds));
        return fail(429, 'Please wait before retrying.');
      }
    }

    let body = req.body;
    if (typeof body === 'string') {
      if (body.length > 2048) return fail(413, 'Request too large.');
      try {
        body = JSON.parse(body);
      } catch {
        return fail(400, 'Invalid JSON.');
      }
    }

    const today = istDay(now());
    if (req.method === 'POST' && !validPublicSubmission(body, today)) {
      return fail(400, 'Invalid public submission. Remove personal data and verify the contract reference, HTTPS official URL, stage, and date.');
    }
    if (
      req.method === 'PATCH' &&
      (!body ||
        Object.keys(body).sort().join() !== 'decision,id,reasonCode' ||
        !/^[a-f0-9]{64}$/.test(body.id || '') ||
        !MODERATION_DECISIONS.includes(body.decision) ||
        !MODERATION_REASON_CODES.includes(body.reasonCode))
    ) {
      return fail(400, 'Invalid moderation decision payload.');
    }

    try {
      const db = await connect();
      if (!db) return fail(503, 'Moderation service unavailable.');
      const collection = db.collection('procurementMilestoneSubmissions');

      if (req.method === 'POST') {
        const record = publicSubmissionPayload(body);
        delete record.consent;
        const id = digest(record);
        const ref = collection.doc(id);
        const submittedAt = now().toISOString();
        let currentStatus = 'pending_review';
        let duplicate = false;

        await db.runTransaction(async (tx) => {
          const existing = await tx.get(ref);
          if (existing.exists) {
            duplicate = true;
            currentStatus = existing.data()?.status || 'pending_review';
          } else {
            tx.create(ref, {
              ...record,
              id,
              status: 'pending_review',
              classification: 'public_submission',
              isOfficialFinding: false,
              submittedAt,
              auditHistory: [{ action: 'submitted', status: 'pending_review', at: submittedAt }],
            });
          }
        });

        return res.status(202).json({
          id,
          status: currentStatus,
          duplicate,
          isOfficialFinding: false,
          message:
            'Submission recorded for editorial review or already queued. Civic Help Setu does not certify performance, approve payments, or file official actions.',
        });
      }

      if (req.method === 'PATCH') {
        const ref = collection.doc(body.id);
        const outcome = await db.runTransaction(async (tx) => {
          const snapshot = await tx.get(ref);
          if (!snapshot.exists) return null;
          const current = snapshot.data();
          if (!allowedTransition(current?.status, body.decision)) return null;
          if (!canModerateSubmission(actor, current)) return 'forbidden';

          const checkedAt = now().toISOString();
          const reviewer = digest(actor.actorId).slice(0, 20);
          tx.update(ref, {
            status: body.decision,
            reasonCode: body.reasonCode,
            reviewedAt: checkedAt,
            reviewer,
            auditHistory: [
              ...(Array.isArray(current.auditHistory) ? current.auditHistory : []),
              {
                action: 'moderated',
                prior: current.status,
                status: body.decision,
                reasonCode: body.reasonCode,
                at: checkedAt,
                reviewer,
              },
            ],
          });
          return { ...current, status: body.decision, reasonCode: body.reasonCode, reviewedAt: checkedAt };
        });

        if (outcome === 'forbidden') return fail(403, 'This submission is outside your jurisdiction scope.');
        if (!outcome) return fail(409, 'Submission could not be found or has already reached a terminal moderation decision.');
        return res.status(200).json({
          submission: {
            id: outcome.id,
            status: outcome.status,
            reasonCode: outcome.reasonCode,
            reviewedAt: outcome.reviewedAt,
          },
        });
      }

      let rawRows = [];
      if (queue) {
        const [pendingSnap, escalatedSnap] = await Promise.all([
          collection.where('status', '==', 'pending_review').limit(100).get(),
          collection.where('status', '==', 'escalated_conflict_review').limit(100).get(),
        ]);
        rawRows = [...pendingSnap.docs, ...escalatedSnap.docs].map((doc) => doc.data());
      } else {
        const approvedSnap = await collection.where('status', '==', 'approved').limit(100).get();
        rawRows = approvedSnap.docs.map((doc) => doc.data());
      }

      const submissions = rawRows
        .filter((row) => row?.classification === 'public_submission')
        .filter((row) => !queue || canModerateSubmission(actor, row))
        .sort((a, b) => b.observedOn.localeCompare(a.observedOn) || a.id.localeCompare(b.id))
        .map(({ id, state, district, contractReference, stage, category, sourceUrl, observedOn, status, reasonCode, submittedAt, reviewedAt }) => ({
          id,
          state,
          district,
          contractReference,
          stage,
          category,
          sourceUrl,
          observedOn,
          status,
          reasonCode: reasonCode || null,
          submittedAt,
          reviewedAt: reviewedAt || null,
          provenance: 'public_submission',
          isOfficialFinding: false,
        }));

      return res.status(200).json({ submissions });
    } catch {
      return fail(503, 'Moderation service unavailable.');
    }
  };
}

export default createProcurementMilestoneSubmissionsHandler();
