/* global process */
import { createRateLimiter } from '../abuseGuard.js';
import { bearerToken } from '../firebaseToken.js';
import { createChecklistHandler } from './municipal-checklists.js';
import { resolveRole } from '../../../src/services/roleService.js';
import { validCommand, validReview } from '../../../src/services/sourceReviewContract.js';
import { catalog } from '../../../src/features/cropLossEvidenceReconciliation/catalog.js';
import { sourceState, usableRecords, validCatalogHistory } from '../../../src/features/cropLossEvidenceReconciliation/model.js';

export async function verifyCropLossReviewer(req) {
  const token = bearerToken(req.headers || {});
  if (!token) return { ok: false, status: 401 };
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) return { ok: false, status: 503 };
  try {
    const { verifyToken, createClerkClient } = await import('@clerk/backend');
    const claims = await verifyToken(token, { secretKey });
    if (!claims.sub || !claims.sid) return { ok: false, status: 401 };
    const clerk = createClerkClient({ secretKey });
    const session = await clerk.sessions.getSession(claims.sid);
    if (session.status !== 'active' || session.userId !== claims.sub) return { ok: false, status: 401 };
    const user = await clerk.users.getUser(claims.sub);
    const scope = user.publicMetadata?.jurisdiction;
    return {
      ok: true, actorId: claims.sub, role: resolveRole(user.publicMetadata),
      jurisdiction: typeof scope === 'string' ? scope.trim() : '',
    };
  } catch { return { ok: false, status: 401 }; }
}

const policy = {
  collection: 'cropLossEvidenceSourceReviews',
  reviewAppeals: true,
  validCommand,
  validReview,
  canPublish: (record, review) => sourceState(record, review, review.checked) === 'Reference checked',
};

export function createCropLossReviewHandler(options = {}) {
  return createChecklistHandler({
    records: validCatalogHistory(catalog) ? usableRecords(catalog.records) : [], policy, verify: verifyCropLossReviewer,
    rate: createRateLimiter({ limit: 12, windowMs: 60000 }),
    readLimit: createRateLimiter({ limit: 60, windowMs: 60000 }),
    ...options,
  });
}
export default createCropLossReviewHandler();
