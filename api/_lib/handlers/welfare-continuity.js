import { createRateLimiter } from '../abuseGuard.js';
import { createChecklistHandler } from './municipal-checklists.js';
import { validCommand, validReview } from '../../../src/services/sourceReviewContract.js';
import { directory, evaluate } from '../../../src/features/welfareContinuity/model.js';

const policy = {
  collection: 'welfareContinuityReviews', reviewAppeals: true, validCommand, validReview,
  canPublish: (record, review) => evaluate(record, review, review.checked).alerts.length === 0,
};

export function createContinuityHandler(options = {}) {
  return createChecklistHandler({
    records: directory.records, policy,
    rate: createRateLimiter({ limit: 12, windowMs: 60000 }),
    readLimit: createRateLimiter({ limit: 60, windowMs: 60000 }),
    ...options,
  });
}

export default createContinuityHandler();
