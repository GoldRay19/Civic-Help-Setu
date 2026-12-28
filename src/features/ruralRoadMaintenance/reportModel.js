import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions.js';
import { observationKinds } from './catalog.js';

const fields = ['block', 'consent', 'district', 'kind', 'observedOn', 'segmentId', 'state'];
const shortText = (value, max) => typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= max && !/[<>]/.test(value);
const hasLikelyIdentifier = value => /(?:\+?\d[\d\s()-]{8,}\d)/.test(value) ||
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value);
const publicSegmentId = value => typeof value === 'string' && /^[\p{L}\d][\p{L}\d._/-]{1,79}$/u.test(value.trim());

export function validPublicObservation(input, today) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).sort().join() !== fields.join() || input.consent !== true ||
      !INDIAN_STATES_AND_UTS.includes(input.state) || !shortText(input.district, 100) ||
      !shortText(input.block, 100) || !shortText(input.segmentId, 80) || !publicSegmentId(input.segmentId) ||
      [input.district, input.block, input.segmentId].some(hasLikelyIdentifier) || !observationKinds.includes(input.kind) ||
      !parseDay(input.observedOn) || input.observedOn > today) return false;
  return true;
}

export function publicObservationPayload(input) {
  return {
    state: input.state,
    district: input.district.trim(),
    block: input.block.trim(),
    segmentId: input.segmentId.trim(),
    kind: input.kind,
    observedOn: input.observedOn,
    consent: true,
  };
}

export const publicObservationDecisions = ['approved', 'rejected'];
