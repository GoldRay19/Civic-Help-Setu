import { describe, expect, it } from 'vitest';
import {
  EMERGENCY_NOTICE_MAX_AGE_MS,
  emergencyNoticeFreshness,
  findNoticeOverlaps,
  selectEmergencyNotices,
  validateEmergencyNotice,
} from './emergencyNoticeEngine.js';

const NOW = '2026-12-30T12:00:00.000Z';

function notice(overrides = {}) {
  return {
    id: 'notice-dmrc-1',
    authorityId: 'dmrc-delhi',
    sourceId: 'src-dmrc',
    serviceArea: 'Delhi NCT',
    operatorName: 'Delhi Metro Rail Corporation',
    mode: 'metro_rail',
    noticeType: 'accessibility_advisory',
    routeSummary: 'Airport line entry advisory; confirm before travel.',
    pickupPoint: '',
    accessibilitySummary: 'Step-free access is not stated by the notice.',
    status: 'active',
    publishedAt: '2026-12-30T10:00:00.000Z',
    lastVerifiedAt: '2026-12-30T11:00:00.000Z',
    effectiveFrom: '2026-12-30T10:00:00.000Z',
    effectiveUntil: '2026-12-30T18:00:00.000Z',
    supersedesId: '',
    dataOrigin: 'official_notice',
    verificationStatus: 'verified',
    ...overrides,
  };
}

describe('emergency transport notice workflow (#8061)', () => {
  it('accepts only an official source matched to the named operator and redacts sensitive text', () => {
    const accepted = validateEmergencyNotice(notice({ routeSummary: 'Use the marked exit; contact 9876543210.' }));
    expect(accepted.ok).toBe(true);
    expect(accepted.notice.sourceUrl).toBe('https://new.delhimetrorail.com/');
    expect(accepted.notice.routeSummary).toContain('[REDACTED_PHONE]');

    const wrongOperator = validateEmergencyNotice(notice({ authorityId: 'pmpml-pune' }));
    expect(wrongOperator.ok).toBe(false);
    expect(wrongOperator.errors.join(' ')).toContain('matching official operator source');
    const crowdRoute = validateEmergencyNotice(notice({ dataOrigin: 'user_submitted_unverified' }));
    expect(crowdRoute.ok).toBe(false);
  });

  it('filters by operator and service area without merging overlapping operators', () => {
    const secondOperator = notice({
      id: 'notice-dtc-1',
      authorityId: 'dtc-delhi',
      sourceId: 'src-dtc-charter',
      operatorName: 'Delhi Transport Corporation',
      mode: 'city_bus',
    });
    const rows = [notice(), secondOperator];
    expect(selectEmergencyNotices(rows, { operatorId: 'dtc-delhi', now: NOW }).active.map((item) => item.id)).toEqual(['notice-dtc-1']);
    expect(selectEmergencyNotices(rows, { serviceArea: 'Mumbai', now: NOW }).active).toHaveLength(0);
    expect(findNoticeOverlaps([
      notice({ mode: 'city_bus' }),
      secondOperator,
    ])).toEqual([['notice-dmrc-1', 'notice-dtc-1']]);
  });

  it('keeps withdrawn and superseded records in history while showing the revised route only', () => {
    const revised = notice({ id: 'notice-dmrc-2', supersedesId: 'notice-dmrc-1', routeSummary: 'Revised entrance advisory.' });
    const withdrawn = notice({ id: 'notice-dmrc-3', status: 'withdrawn' });
    const result = selectEmergencyNotices([notice(), revised, withdrawn], { now: NOW });
    expect(result.active.map((item) => item.id)).toEqual(['notice-dmrc-2']);
    expect(result.history.map((item) => item.displayStatus).sort()).toEqual(['superseded', 'withdrawn']);
  });

  it('withholds stale and future-checked notices from the active view', () => {
    const stale = notice({ lastVerifiedAt: new Date(Date.parse(NOW) - EMERGENCY_NOTICE_MAX_AGE_MS - 1).toISOString() });
    const future = notice({ id: 'notice-future', lastVerifiedAt: '2026-12-31T12:00:00.000Z' });
    const result = selectEmergencyNotices([stale, future], { now: NOW });
    expect(result.active).toHaveLength(0);
    expect(result.stale).toHaveLength(2);
    expect(emergencyNoticeFreshness(stale, NOW)).toBe('stale');
  });

  it('keeps not-yet-effective notices scheduled and expired notices out of the active feed', () => {
    const upcoming = notice({ id: 'notice-upcoming', effectiveFrom: '2026-12-31T12:00:00.000Z' });
    const expired = notice({ id: 'notice-expired', effectiveUntil: '2026-12-30T11:59:00.000Z' });
    const result = selectEmergencyNotices([upcoming, expired], { now: NOW });
    expect(result.active).toHaveLength(0);
    expect(result.upcoming.map((item) => item.id)).toEqual(['notice-upcoming']);
    expect(result.history[0].displayStatus).toBe('expired');
  });

  it('rejects invalid date ranges and unlisted sources', () => {
    expect(validateEmergencyNotice(notice({ effectiveUntil: '2026-12-30T09:00:00.000Z' })).ok).toBe(false);
    expect(validateEmergencyNotice(notice({ sourceId: 'community-social-post' })).ok).toBe(false);
  });
});
