import { createRateLimiter } from '../abuseGuard.js';
import { createChecklistHandler } from './municipal-checklists.js';
import { directory, flags, validCommand, validReview } from '../../../src/features/buildingCertificates/model.js';

const policy = {
  collection: 'buildingCertificateReviews',
  reviewAppeals: true,
  validCommand,
  validReview,
  canPublish: (record, review) => flags(record, review, review.checked).length === 0,
};

export function createCertificateHandler(options = {}) {
  return createChecklistHandler({
    records: directory.records, policy,
    rate: createRateLimiter({ limit: 12, windowMs: 60000 }),
    readLimit: createRateLimiter({ limit: 60, windowMs: 60000 }),
    ...options,
  });
}

export default createCertificateHandler();
