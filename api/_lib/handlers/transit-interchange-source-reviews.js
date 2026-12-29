import { createRateLimiter } from '../abuseGuard.js';
import { createChecklistHandler } from './municipal-checklists.js';
import { officialSources, sourceReviewPolicy } from '../../../src/features/transitInterchangePlanner/catalog.js';
import { validCommand, validReview } from '../../../src/services/sourceReviewContract.js';

const reviewPolicy = {
  collection: sourceReviewPolicy.collection,
  reviewAppeals: true,
  validCommand,
  validReview,
  canPublish: (record, review) => record.source?.availability === 'available' &&
    typeof review.checked === 'string' && review.checked >= record.source.checked,
};

export function createTransitInterchangeSourceReviewHandler(options = {}) {
  return createChecklistHandler({
    records: officialSources,
    policy: reviewPolicy,
    rate: createRateLimiter({ limit: 12, windowMs: 60000 }),
    readLimit: createRateLimiter({ limit: 60, windowMs: 60000 }),
    ...options,
  });
}

export default createTransitInterchangeSourceReviewHandler();
