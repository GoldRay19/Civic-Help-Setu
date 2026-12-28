/**
 * Human review, correction, appeal, retention and audit primitives.
 * The UI is a prototype; production authorization and audit storage belong on the server.
 */
export {
  SLA_REVIEW_STATUSES,
  validateReviewDecision,
  validateCorrectionAppeal,
  validateRetentionRequest,
  calculateRetentionExpiry,
  createSlaAuditEvent,
} from './slaRiskService';

export function canTransitionReview(from, to) {
  const transitions = {
    pending: ['in-review', 'appealed'],
    'in-review': ['corrected', 'appealed', 'closed'],
    corrected: ['appealed', 'closed'],
    appealed: ['in-review', 'closed'],
    closed: [],
  };
  return Boolean(transitions[from]?.includes(to));
}

export function summarizeReviewQueue(items = []) {
  return {
    total: items.length,
    pending: items.filter((item) => item.status === 'pending').length,
    inReview: items.filter((item) => item.status === 'in-review').length,
    corrected: items.filter((item) => item.status === 'corrected').length,
    appealed: items.filter((item) => item.status === 'appealed').length,
    closed: items.filter((item) => item.status === 'closed').length,
  };
}
