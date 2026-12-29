import { createRateLimiter } from '../abuseGuard.js';
import { createChecklistHandler } from './municipal-checklists.js';
import { documents } from '../../../src/features/ruralRoadMaintenance/catalog.js';
import { assessSource } from '../../../src/features/ruralRoadMaintenance/model.js';
import { validCommand, validReview } from '../../../src/services/sourceReviewContract.js';

const records = documents.map(source => ({
  ...source, source, state: 'India', jurisdiction: 'India', version: source.version,
}));
const policy = {
  collection: 'ruralRoadSourceReviews', reviewAppeals: true, validCommand, validReview,
  canPublish: (record, review) => assessSource({ ...record.source, checked: review.checked }, review.checked).status === 'current',
};

export function createRuralRoadReviewHandler(options = {}) {
  return createChecklistHandler({
    records, policy,
    rate: createRateLimiter({ limit: 12, windowMs: 60000 }),
    readLimit: createRateLimiter({ limit: 60, windowMs: 60000 }),
    ...options,
  });
}

export default createRuralRoadReviewHandler();
