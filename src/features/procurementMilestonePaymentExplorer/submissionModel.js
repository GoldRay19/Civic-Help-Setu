import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions.js';
import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { containsSensitiveIdentifier, safeHttpsUrl } from './model.js';

export const SUBMISSION_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'missing_milestone_disclosure', label: 'Delivery milestone disclosure not found' }),
  Object.freeze({ id: 'missing_inspection_certificate', label: 'Inspection / acceptance certificate (CRAC/MB) not found' }),
  Object.freeze({ id: 'missing_payment_certificate', label: 'Payment certificate / sanction disclosure not found' }),
  Object.freeze({ id: 'missing_completion_notice', label: 'Completion or handover notice not found' }),
  Object.freeze({ id: 'conflicting_record_details', label: 'Conflicting dates, values, or status across public records' }),
  Object.freeze({ id: 'broken_or_unreachable_source', label: 'Broken or changed official document link' }),
]);

export const SUBMISSION_CATEGORY_IDS = Object.freeze(SUBMISSION_CATEGORIES.map((c) => c.id));

export const SUBMISSION_STAGES = Object.freeze(['award', 'milestone', 'inspection', 'payment', 'completion']);

export const MODERATION_DECISIONS = Object.freeze([
  'approved',
  'rejected',
  'withheld_sensitive',
  'escalated_conflict_review',
]);

export const MODERATION_REASON_CODES = Object.freeze([
  'verified_public_gap',
  'insufficient_reference',
  'duplicate_record',
  'sensitive_or_pii_withheld',
  'conflicting_records_escalated',
]);

const ALLOWED_FIELDS = [
  'category',
  'consent',
  'contractReference',
  'district',
  'observedOn',
  'sourceUrl',
  'stage',
  'state',
];

const SHORT_TEXT = (value, max = 100) =>
  typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= max && !/[<>]/.test(value);
const CONTRACT_REF_RE = /^[\p{L}\d][\p{L}\d._/-]{1,79}$/u;

export function validPublicSubmission(input, today) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  if (Object.keys(input).sort().join() !== ALLOWED_FIELDS.join()) return false;
  if (input.consent !== true) return false;
  if (!INDIAN_STATES_AND_UTS.includes(input.state)) return false;
  if (!SHORT_TEXT(input.district, 100) || !SHORT_TEXT(input.contractReference, 80)) return false;
  if (!CONTRACT_REF_RE.test(input.contractReference.trim())) return false;
  if (containsSensitiveIdentifier(input.district) || containsSensitiveIdentifier(input.contractReference)) return false;
  if (!SUBMISSION_STAGES.includes(input.stage) || !SUBMISSION_CATEGORY_IDS.includes(input.category)) return false;
  if (!parseDay(input.observedOn) || input.observedOn > today) return false;

  const urlValue = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  if (urlValue !== 'unavailable') {
    if (!safeHttpsUrl(urlValue) || containsSensitiveIdentifier(urlValue)) return false;
    try {
      const host = new URL(urlValue).hostname.toLowerCase();
      if (!/\.(gov|nic)\.in$/.test(host)) return false;
    } catch {
      return false;
    }
  }
  return true;
}

export function publicSubmissionPayload(input) {
  return {
    state: input.state,
    district: input.district.trim(),
    contractReference: input.contractReference.trim(),
    stage: input.stage,
    category: input.category,
    sourceUrl: input.sourceUrl.trim(),
    observedOn: input.observedOn,
    consent: true,
  };
}

export function canModerateSubmission(actor, submission) {
  if (!actor || actor.ok === false || actor.role !== 'admin') return false;
  const scope = typeof actor.jurisdiction === 'string' ? actor.jurisdiction.trim().toLowerCase() : '';
  if (!scope) return false;
  if (scope === '*' || scope === 'india') return true;
  if (!submission) return true;
  const targets = [submission.state, submission.district]
    .filter((value) => typeof value === 'string')
    .map((value) => value.trim().toLowerCase());
  return targets.includes(scope);
}
