import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_UTS } from '../data/unorganisedWorkerWelfareJourneyData';
import {
  buildWelfarePreparationSummary,
  getSourceFreshness,
  getWelfareGap,
  getWorkerCategory,
  validateWelfareJourneyInput,
} from './unorganisedWorkerWelfareJourneyService';

describe('unorganised worker welfare journey service', () => {
  it('reports missing information without making an eligibility conclusion', () => {
    const result = getWelfareGap();
    expect(result.status).toBe('incomplete');
    expect(result.gaps.map(({ id }) => id)).toContain('worker-category');
    expect(result.gaps.map(({ id }) => id)).toContain('current-state');
    expect(JSON.stringify(result)).not.toMatch(/eligible|ineligible|entitled/i);
  });

  it('marks state routes unverified and migration as a confirmation task', () => {
    const result = getWelfareGap({
      workerCategory: 'domestic',
      currentState: 'Maharashtra',
      previousState: 'Karnataka',
      evidenceChecked: [],
    });
    expect(result.status).toBe('needs-official-confirmation');
    expect(result.gaps.map(({ id }) => id)).toContain('state-source');
    expect(result.gaps.map(({ id }) => id)).toContain('migration');
    expect(result.gaps.find(({ id }) => id === 'migration').message).toMatch(/does not establish/i);
  });

  it('rejects invalid broad categories and jurisdictions', () => {
    expect(validateWelfareJourneyInput(null).valid).toBe(false);
    expect(validateWelfareJourneyInput({ workerCategory: 'unknown' }).valid).toBe(false);
    expect(validateWelfareJourneyInput({ currentState: 'Not a State' }).valid).toBe(false);
    expect(validateWelfareJourneyInput({ evidenceChecked: 'identity' }).valid).toBe(false);
  });

  it('accepts multiple work categories without producing an eligibility result', () => {
    const categories = ['home-based', 'street-vendor', 'domestic', 'casual-wage', 'platform-gig', 'construction', 'other'];
    for (const workerCategory of categories) {
      expect(validateWelfareJourneyInput({ workerCategory, currentState: 'Tamil Nadu' }).valid).toBe(true);
      expect(getWelfareGap({ workerCategory, currentState: 'Tamil Nadu' }).status).toBe('needs-official-confirmation');
    }
  });

  it('keeps every State/UT route versioned and explicitly unverified until a source is reviewed', () => {
    expect(STATE_UTS).toHaveLength(36);
    expect(new Set(STATE_UTS.map(({ name }) => name)).size).toBe(36);
    expect(STATE_UTS.every((item) => item.status === 'unverified' && item.source === null && item.version && item.lastReviewedAt)).toBe(true);
  });

  it('labels current, stale, unverified, and unknown source freshness', () => {
    const asOf = new Date('2026-12-24T00:00:00Z');
    expect(getSourceFreshness({ lastVerifiedAt: '2026-12-24' }, asOf)).toBe('current');
    expect(getSourceFreshness({ lastVerifiedAt: '2026-01-01' }, asOf)).toBe('stale');
    expect(getSourceFreshness({ status: 'unverified', source: null }, asOf)).toBe('unverified');
    expect(getSourceFreshness({}, asOf)).toBe('unknown');
  });

  it('exports broad selections and source citations, never user-entered identity data', () => {
    const summary = buildWelfarePreparationSummary({
      workerCategory: 'domestic',
      currentState: 'Kerala',
      aadhaarNumber: 'should-not-export',
      accountPassword: 'should-not-export',
    }, ['identity']);
    expect(summary.valid).toBe(true);
    expect(summary.text).toContain('Kerala');
    expect(summary.text).toContain(OFFICIAL_SOURCES[0].url);
    expect(summary.text).not.toContain('should-not-export');
    expect(summary.text).toMatch(/no eligibility, registration, portability, or benefit decision/i);
  });

  it('keeps related journey routing separate from the broad category match', () => {
    expect(getWorkerCategory('street-vendor').relatedPath).toBe('/street-vendor-certificate');
    expect(getWorkerCategory('home-based').relatedPath).toBeNull();
  });
});
