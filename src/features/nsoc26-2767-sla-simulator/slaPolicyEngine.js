/**
 * Deterministic statutory / service-policy layer.
 * This module owns official deadline calculation; the predictive model cannot mutate it.
 */
export {
  validateSlaPolicy,
  isPolicyEffective,
  addBusinessDays,
  calculateOfficialDeadline,
  classifyOfficialSla,
} from './slaRiskService';

export const SLA_POLICY_SOURCE_RECHECK_DAYS = 90;
export const SLA_POLICY_SOURCE_REQUIREMENTS = Object.freeze([
  'Publishing authority',
  'Jurisdiction',
  'Official HTTPS URL',
  'Publication date',
  'Effective date range',
  'Last checked date',
  'Published service duration',
  'Policy version',
]);

export function explainPolicyDeadline(deadline) {
  if (!deadline || deadline.status !== 'verified-policy-deadline') {
    return {
      available: false,
      message: deadline?.reason || 'A current verified policy is required.',
      authority: 'The responsible public authority remains the source of truth.',
    };
  }
  return {
    available: true,
    dueAt: deadline.dueAt,
    message: 'Calculated from the published SLA rule and receipt timestamp.',
    authority: 'Only the published policy determines the official deadline.',
  };
}
