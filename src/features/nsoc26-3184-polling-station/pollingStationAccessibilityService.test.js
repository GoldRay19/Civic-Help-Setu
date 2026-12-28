import { describe, expect, it } from 'vitest';
import {
  createOfflineChecklistText,
  getFacilityChecklistSummary,
  getStationSnapshotStatus,
  getVoterPrivacyNotice,
  POLLING_AMF_ITEMS,
  validateFacilityObservation,
  validateStationSnapshot,
} from './pollingStationAccessibilityService';

const validSnapshot = (overrides = {}) => ({
  stationName: 'Government Primary School Polling Station',
  locality: 'Ward 12',
  district: 'Ghaziabad',
  state: 'Uttar Pradesh',
  sourceUrl: 'https://eci.gov.in/public-station-notice',
  lastVerifiedAt: '2026-12-20',
  electionCycle: 'Public source reference',
  boundaryChanged: false,
  ...overrides,
});

const validObservation = (overrides = {}) => ({
  stationPublicName: 'Government Primary School Polling Station',
  facilityId: 'ramp',
  observedAt: '2026-12-28',
  location: 'Main entrance',
  details: 'The access ramp is blocked by stored construction material.',
  ...overrides,
});

describe('public station snapshot and boundary changes', () => {
  it('accepts a public-source snapshot without collecting an individual voter assignment', () => {
    const result = validateStationSnapshot(validSnapshot());
    expect(result.ok).toBe(true);
    expect(result.snapshot.provenance).toContain('not an individual voter assignment');
    expect(result.snapshot).not.toHaveProperty('epic');
    expect(result.snapshot).not.toHaveProperty('voterName');
  });

  it('requires a public station name, locality, district, state and official HTTPS source', () => {
    const result = validateStationSnapshot(validSnapshot({
      stationName: '',
      locality: '',
      sourceUrl: 'http://untrusted.example',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('public polling-station name');
    expect(result.errors.join(' ')).toContain('public locality');
    expect(result.errors.join(' ')).toContain('official HTTPS');
  });

  it('rejects invalid source verification dates', () => {
    expect(validateStationSnapshot(validSnapshot({ lastVerifiedAt: '2026-02-31' })).ok).toBe(false);
  });

  it('marks a boundary change as requiring immediate official recheck', () => {
    const result = validateStationSnapshot(validSnapshot({ boundaryChanged: true }));
    expect(result.ok).toBe(true);
    expect(getStationSnapshotStatus(result.snapshot).status).toBe('review-required');
  });

  it('marks old public snapshots stale after the maximum age', () => {
    const snapshot = validateStationSnapshot(validSnapshot({ lastVerifiedAt: '2026-01-01' })).snapshot;
    expect(getStationSnapshotStatus(snapshot, '2026-12-28').status).toBe('stale');
  });

  it('marks future or missing verification dates unknown', () => {
    expect(getStationSnapshotStatus({ lastVerifiedAt: '2027-01-01' }, '2026-12-28').status).toBe('unknown');
    expect(getStationSnapshotStatus({ lastVerifiedAt: '' }, '2026-12-28').status).toBe('unknown');
  });
});

describe('polling station facility checklist', () => {
  it('includes ECI assured minimum facilities and accessibility support', () => {
    const ids = POLLING_AMF_ITEMS.map((item) => item.id);
    expect(ids).toContain('ramp');
    expect(ids).toContain('drinking-water');
    expect(ids).toContain('shade-waiting');
    expect(ids).toContain('accessible-toilet');
    expect(ids).toContain('lighting');
    expect(ids).toContain('signage');
    expect(ids).toContain('queue-benches');
    expect(ids).toContain('voter-assistance-booth');
  });

  it('calculates checklist completion percentage', () => {
    const summary = getFacilityChecklistSummary(['ramp', 'drinking-water']);
    expect(summary.completed).toBe(2);
    expect(summary.total).toBe(POLLING_AMF_ITEMS.length);
    expect(summary.percent).toBe(Math.round(200 / POLLING_AMF_ITEMS.length));
  });

  it('creates a printable offline checklist with official links and privacy warning', () => {
    const output = createOfflineChecklistText(['ramp']);
    expect(output).toContain('[x] Ramp with usable gradient');
    expect(output).toContain('[ ] Drinking water');
    expect(output).toContain('https://electoralsearch.eci.gov.in/');
    expect(output).toContain('Do not record voter ID numbers');
  });
});

describe('non-identifying facility observations', () => {
  it('accepts a factual observation about a public facility gap', () => {
    const result = validateFacilityObservation(validObservation());
    expect(result.ok).toBe(true);
    expect(result.observation.status).toBe('draft-not-submitted');
    expect(result.observation.privacy).toBe('non-identifying-observation-only');
    expect(result.observation.notice).toContain('has not been sent');
  });

  it('rejects EPIC, voter ID, roll serial and identity numbers', () => {
    const cases = [
      'Voter ID number is 1234567890 and the queue is blocked.',
      'EPIC 123456789012 cannot access the ramp.',
      'Roll serial number 1234 is missing.',
      'Aadhaar 123456789012 was written on the notice.',
    ];
    for (const details of cases) {
      expect(validateFacilityObservation(validObservation({ details })).ok).toBe(false);
    }
  });

  it('rejects disability diagnosis, phone numbers and personal identifiers', () => {
    expect(validateFacilityObservation(validObservation({ details: 'The voter has a disability diagnosis and needs assistance.' })).ok).toBe(false);
    expect(validateFacilityObservation(validObservation({ details: 'Call 9876543210 because the toilet is locked.' })).ok).toBe(false);
  });

  it('requires public station name, known facility and valid date', () => {
    const result = validateFacilityObservation(validObservation({
      stationPublicName: '',
      facilityId: 'unknown',
      observedAt: '2026-02-31',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('public polling-station name');
    expect(result.errors.join(' ')).toContain('facility');
    expect(result.errors.join(' ')).toContain('observation date');
  });

  it('does not collect a vote choice or a personal voter record', () => {
    const privacy = getVoterPrivacyNotice();
    expect(privacy).toContain('EPIC / voter ID');
    expect(privacy).toContain('does not receive or store the result');
  });
});
