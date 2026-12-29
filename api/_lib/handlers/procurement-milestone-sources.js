import { createRateLimiter } from '../abuseGuard.js';
import { createChecklistHandler } from './municipal-checklists.js';
import { sourceCatalog, validateSourceCatalog } from '../../../src/features/procurementMilestonePaymentExplorer/catalog.js';
import { assessSourceHealth } from '../../../src/features/procurementMilestonePaymentExplorer/model.js';
import { validCommand, validReview } from '../../../src/services/sourceReviewContract.js';

const policy = {
  collection: 'procurementMilestoneSourceReviews',
  reviewAppeals: true,
  validCommand,
  validReview,
  canPublish: (record, review) =>
    validateSourceCatalog([record]).length === 0 &&
    record.availability === 'available' &&
    typeof review.checked === 'string' &&
    review.checked >= record.source.checked &&
    assessSourceHealth({ ...record.source, checked: review.checked }, review.checked).status === 'healthy',
};

export function createProcurementMilestoneSourceHandler(options = {}) {
  return createChecklistHandler({
    records: sourceCatalog,
    policy,
    rate: createRateLimiter({ limit: 12, windowMs: 60_000 }),
    readLimit: createRateLimiter({ limit: 60, windowMs: 60_000 }),
    ...options,
  });
}

export default createProcurementMilestoneSourceHandler();
