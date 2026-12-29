import { createRateLimiter } from '../abuseGuard.js';
import { createChecklistHandler } from './municipal-checklists.js';
import { directory, assess } from '../../../src/features/hospitalReferralPolicies/model.js';
import { validCommand, validReview } from '../../../src/services/sourceReviewContract.js';

const policy = {
  collection: 'hospitalReferralPolicyReviews',
  reviewAppeals: true, validCommand, validReview,
  canPublish: (record, review) => !assess(record, review, review.checked).alerts.length,
};

export function createReferralHandler(options = {}) {
  return createChecklistHandler({
    records: directory.records, policy,
    rate: createRateLimiter({ limit: 12, windowMs: 60000 }),
    readLimit: createRateLimiter({ limit: 60, windowMs: 60000 }),
    ...options,
  });
}

export default createReferralHandler();
