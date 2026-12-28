import { describe, expect, it } from 'vitest';
import {
  createPrivateFollowUp,
  createStateProfile,
  getStateRecordState,
  INDIAN_STATES_AND_UTS,
  validateStateProfile,
} from './domesticWorkerWelfareService';

const source = {
  department: 'State Labour Department',
  url: 'https://example.gov.in/labour/domestic-workers',
  checkedAt: '2026-12-20',
};

describe('domestic worker State welfare guide', () => {
  it('keeps absent State information unknown rather than extrapolating', () => {
    expect(getStateRecordState(null).status).toBe('unknown');
    expect(INDIAN_STATES_AND_UTS).toContain('Delhi');
    expect(INDIAN_STATES_AND_UTS).toContain('Maharashtra');
  });

  it('requires a current official source before displaying a State profile as current', () => {
    const input = {
      state: 'Delhi',
      registrationStatus: 'operational',
      eligibility: 'As stated by the department',
      renewal: 'As stated by the department',
      benefits: 'As stated by the department',
      complaintRoute: 'Labour department grievance desk',
      source,
    };
    expect(validateStateProfile(input)).toEqual([]);
    expect(getStateRecordState({ ...input, source: { ...source, checkedAt: '2020-01-01' } }).status).toBe('stale');
    expect(getStateRecordState({ ...input, source: null }).status).toBe('incomplete');
  });

  it('stores State information as a community candidate pending review', () => {
    const result = createStateProfile({
      state: 'Delhi',
      registrationStatus: 'unknown',
      eligibility: 'Not published',
      renewal: 'Not published',
      benefits: 'Not published',
      complaintRoute: 'Not published',
      source,
    }, 'profile-1');
    expect(result.ok).toBe(true);
    expect(result.profile.reviewStatus).toBe('pending-review');
    expect(result.profile.origin).toBe('community-entered');
  });

  it('creates private follow-up notes without identity or employer address details', () => {
    const result = createPrivateFollowUp({
      state: 'Delhi',
      date: '2026-12-28',
      event: 'Asked labour office about registration window',
    }, 'follow-up-1');
    expect(result.ok).toBe(true);
    expect(result.entry.status).toBe('private-local-note');
    expect(createPrivateFollowUp({
      state: 'Delhi',
      date: '2026-12-28',
      event: 'Employer address house no 15, Aadhaar details',
    }).ok).toBe(false);
  });
});
