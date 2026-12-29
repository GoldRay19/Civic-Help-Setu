import { createRateLimiter } from '../abuseGuard.js';
import { createChecklistHandler } from './municipal-checklists.js';
import { sourceCatalog, validateSourceCatalog } from '../../../src/features/waterQualityReportExplorer/catalog.js';
import { validCommand, validReview } from '../../../src/services/sourceReviewContract.js';

const policy = {
  collection: 'waterQualityReportSourceReviews',
  validCommand,
  validReview,
  canPublish: (record, review) => validateSourceCatalog([record]).length === 0 &&
    record.availability === 'available' && typeof review.checked === 'string' && review.checked >= record.source.checked,
};

export function createWaterQualityReportSourceHandler(options = {}) {
  return createChecklistHandler({
    records: sourceCatalog,
    policy,
    rate: createRateLimiter({ limit: 12, windowMs: 60_000 }),
    readLimit: createRateLimiter({ limit: 60, windowMs: 60_000 }),
    ...options,
  });
}

export default createWaterQualityReportSourceHandler();
