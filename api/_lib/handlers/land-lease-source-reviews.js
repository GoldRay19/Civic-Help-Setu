import { createRateLimiter } from '../abuseGuard.js';
import { createChecklistHandler } from './municipal-checklists.js';
import { SOURCE_DIRECTORY } from '../../../src/features/publicLandLeaseRecordLinker/catalog.js';
import { validCommand, validReview } from '../../../src/services/sourceReviewContract.js';

const records = SOURCE_DIRECTORY.map(source => ({
  id: source.id,
  version: source.version,
  state: source.state,
  jurisdiction: source.jurisdiction,
  source: { checked: source.checked },
}));

const policy = {
  collection: 'publicLandLeaseSourceReviews',
  reviewAppeals: true,
  validCommand,
  validReview,
  canPublish: (record, review) => !!record && !!review.checked,
};

export function createLandLeaseSourceReviewHandler(options = {}) {
  return createChecklistHandler({
    records,
    policy,
    rate: createRateLimiter({ limit: 12, windowMs: 60000 }),
    readLimit: createRateLimiter({ limit: 60, windowMs: 60000 }),
    ...options,
  });
}

export default createLandLeaseSourceReviewHandler();
