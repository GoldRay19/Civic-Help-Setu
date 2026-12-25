import { describe, expect, it } from 'vitest';
import { capacityConfidence, createCommunityAudit, facilities, filterFacilities, matchExplanation, matchStatus, printableSummary, reportReasons, summarizeCommunityAudits, validReport } from './model';
import { shelterText } from './messages';

describe('shelter readiness', () => {
  it('keeps unknown features out of confirmed matches and respects jurisdiction', () => {
    expect(filterFacilities({ state: 'Odisha', required: ['stepFree'] })).toEqual([]);
    expect(filterFacilities({ state: 'Odisha', required: ['stepFree'], includeUnknown: true })).toHaveLength(5);
    expect(filterFacilities({ state: 'Kerala' })).toEqual([]);
    expect(filterFacilities({ required: ['not-a-feature'] })).toEqual([]);
    expect(matchExplanation(facilities[0], ['stepFree']).unknown).toEqual(['stepFree']);
  });
  it('requires a recent human authority check and never infers availability', () => {
    const now = Date.parse('2026-12-24T10:00:00Z');
    const confirmation = { authorityChecked: true, attributes: { stepFree: true },
      capacity: { state: 'available', observedAt: '2026-12-24T09:45:00Z' } };
    expect(capacityConfidence(confirmation.capacity, now)).toBe('recentUnconfirmed');
    expect(matchStatus(facilities[0], ['stepFree'], confirmation, now).readyForFollowUp).toBe(true);
    expect(matchStatus(facilities[0], ['stepFree'], confirmation, now + 3600001).readyForFollowUp).toBe(false);
    expect(matchStatus(facilities[0], ['stepFree'], { ...confirmation, authorityChecked: false }, now).readyForFollowUp).toBe(false);
    expect(capacityConfidence({ state: 'available', observedAt: '2099-01-01' }, now)).toBe('unknown');
    expect(capacityConfidence({ state: 'available', observedAt: '2026-12-24T08:59:00Z' }, now)).toBe('stale');
  });
  it('validates privacy-safe route audit records and flags contradictory observations', () => {
    const now = Date.parse('2026-12-24T10:00:00Z');
    const base = { facilityId: facilities[0].id, target: 'approachRoute', attribute: 'ramps', confidence: 'directObservation' };
    const first = createCommunityAudit({ ...base, value: 'yes', observedAt: '2026-12-24T09:00' }, now);
    const second = createCommunityAudit({ ...base, value: 'no', observedAt: '2026-12-24T09:30' }, now);
    expect(first.valid).toBe(true);
    expect(createCommunityAudit({ ...base, value: 'yes', observedAt: '2099-01-01T00:00' }, now).valid).toBe(false);
    expect(createCommunityAudit({ ...base, value: 'yes', observedAt: '2026-12-24T09:00', homeAddress: 'secret' }, now).valid).toBe(false);
    const summary = summarizeCommunityAudits([first.record, second.record], facilities[0].id, 'approachRoute', 'ramps');
    expect(summary.status).toBe('conflicting');
    expect(summary.value).toBe('unknown');
    expect(summary.confidence).toBe('conflicting');
  });
  it('accepts only categorical consented reports and exports source references', () => {
    const report = { facilityId: facilities[0].id, kind: 'unverified', reason: 'capacityUnclear', consent: true };
    expect(validReport(report)).toBe(true);
    expect(validReport({ ...report, consent: false })).toBe(false);
    expect(validReport({ ...report, name: 'Private' })).toBe(false);
    expect(validReport({ ...report, reason: 'routeAccessConcern' })).toBe(true);
    expect(reportReasons).toContain('routeAccessConcern');
    expect(printableSummary([facilities[0]], ['stepFree'])).toContain('https://www.osdma.org/');
    for (const lang of ['en', 'hi', 'bn', 'ta']) expect(shelterText(lang)('warning')).not.toBe('warning');
  });
});
