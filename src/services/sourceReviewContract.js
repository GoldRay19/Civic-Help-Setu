import { parseDay } from './issue2356ScholarshipAlertService.js';

// An anonymous report contains only a catalog key, revision and enumerated reason.
export const reasons = ['broken', 'changed', 'conflict', 'appeal'];

export function validReview(value, record) {
  return value?.id === record.id && value.version === record.version &&
    Number.isSafeInteger(value.revision) && value.revision >= 0 &&
    ['listed', 'withheld'].includes(value.publication) &&
    (value.checked === null ? value.publication === 'withheld' : !!parseDay(value.checked)) &&
    Array.isArray(value.pending) && value.pending.every(code => reasons.includes(code)) &&
    new Set(value.pending).size === value.pending.length;
}

export function validCommand(body, record) {
  if (!record || !body || Object.keys(body).sort().join() !== 'action,id,reason,revision,version' ||
      body.id !== record.id || body.version !== record.version ||
      !Number.isSafeInteger(body.revision) || body.revision < 0) return false;
  return body.action === 'publish' ? body.reason === 'verified' :
    ['submit', 'withhold'].includes(body.action) && reasons.includes(body.reason);
}
