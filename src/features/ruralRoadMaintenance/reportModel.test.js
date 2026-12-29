import { describe, expect, it } from 'vitest';
import { publicObservationPayload, validPublicObservation } from './reportModel.js';

const today = '2026-12-28';
const report = { state: 'Maharashtra', district: 'Pune', block: 'Haveli', segmentId: 'PMGSY/PN/07',
  kind: 'seasonal-access', observedOn: today, consent: true };

describe('public rural-road observation contract', () => {
  it('accepts only a coarse, consented, dated report with a known observation category', () => {
    expect(validPublicObservation(report, today)).toBe(true);
    expect(publicObservationPayload(report)).toEqual(report);
    expect(validPublicObservation({ ...report, observedOn: '2027-01-01' }, today)).toBe(false);
    expect(validPublicObservation({ ...report, state: 'Unknown' }, today)).toBe(false);
    expect(validPublicObservation({ ...report, consent: false }, today)).toBe(false);
  });

  it('rejects free-text fields, contact information, and identity-like numbers', () => {
    expect(validPublicObservation({ ...report, narrative: 'unsafe road' }, today)).toBe(false);
    expect(validPublicObservation({ ...report, block: 'caregiver@example.org' }, today)).toBe(false);
    expect(validPublicObservation({ ...report, segmentId: '9876543210' }, today)).toBe(false);
    expect(validPublicObservation({ ...report, segmentId: '123 Main Street' }, today)).toBe(false);
  });
});
