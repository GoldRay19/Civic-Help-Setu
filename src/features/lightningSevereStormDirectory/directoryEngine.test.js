import { describe, expect, it } from 'vitest';
import catalog from './catalog.js';
import {
  buildRedactedCorrectionDraft,
  evaluateAdvisoryStatus,
  filterAdvisories,
  formatLowBandwidthSummary,
  isReviewStale,
  parseAdvisories,
  resolveDistrictCoverage,
  validateCatalog,
  validateOfficialUrl,
} from './directoryEngine.js';
import { MS_PER_DAY, STALE_REVIEW_DAYS, isValidIsoDate, isValidIsoUtcTimestamp } from './schema.js';

const BASE_ALERT = {
  id: 'imd-test-alert',
  version: 1,
  status: 'issued',
  advisoryClass: 'time_bounded_alert',
  hazards: ['lightning', 'thunderstorm'],
  title: 'Test district thunderstorm alert',
  authority: 'India Meteorological Department',
  jurisdictionCode: 'OD',
  jurisdictionLabel: 'Odisha (test fixture)',
  sourceUrl: 'https://mausam.imd.gov.in/',
  publishedAt: '2026-12-30T06:00:00Z',
  effectiveFrom: '2026-12-30T06:00:00Z',
  expiresAt: '2026-12-30T18:00:00Z',
  lastVerifiedDate: '2026-12-30',
  checkedAt: '2026-12-30T07:00:00Z',
  plainSummary: 'Plain storm safety summary.',
  technicalSummary: 'Technical storm safety summary.',
  uncertaintyNote: 'Verify directly on IMD.',
  changeNote: null,
};

describe('schema date and URL validation', () => {
  it('validates ISO dates and strict UTC timestamps including leap years', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2023-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoUtcTimestamp('2026-12-30T12:00:00Z')).toBe(true);
    expect(isValidIsoUtcTimestamp('2026-12-30T12:00:00+05:30')).toBe(false);
    expect(isValidIsoUtcTimestamp('2026-02-30T00:00:00Z')).toBe(false);
  });

  it('permits only credential-free allowlisted HTTPS URLs or null', () => {
    expect(validateOfficialUrl(null)).toEqual({ ok: true, url: null });
    expect(validateOfficialUrl('https://mausam.imd.gov.in/').ok).toBe(true);
    expect(validateOfficialUrl('http://mausam.imd.gov.in/').ok).toBe(false);
    expect(validateOfficialUrl('https://user:pass@mausam.imd.gov.in/').ok).toBe(false);
    expect(validateOfficialUrl('https://untrusted.example.com/').ok).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').ok).toBe(false);
  });

  it('validates the real curated catalog cleanly', () => {
    const validated = validateCatalog(catalog);
    expect(validated.advisories.length).toBeGreaterThanOrEqual(7);
    expect(validated.states.length).toBeGreaterThanOrEqual(15);
    expect(validated.nationalHelplines.some((h) => h.number === '112')).toBe(true);
  });
});

describe('evaluateAdvisoryStatus', () => {
  it('marks a time-bounded alert current ONLY with valid source, timestamps, and fresh review', () => {
    const active = evaluateAdvisoryStatus(BASE_ALERT, '2026-12-30T12:00:00Z');
    expect(active.code).toBe('current');
    expect(active.isCurrent).toBe(true);

    // Boundary: 1 ms before expiry is current; exact expiry is expired
    const expiryMs = Date.parse(BASE_ALERT.expiresAt);
    expect(evaluateAdvisoryStatus(BASE_ALERT, expiryMs - 1).code).toBe('current');
    expect(evaluateAdvisoryStatus(BASE_ALERT, expiryMs).code).toBe('expired');
    expect(evaluateAdvisoryStatus(BASE_ALERT, expiryMs).isCurrent).toBe(false);
  });

  it('never implies currency when timestamps, expiry order, or source URL are missing or invalid', () => {
    expect(evaluateAdvisoryStatus({ ...BASE_ALERT, publishedAt: null }, '2026-12-30T12:00:00Z').code).toBe(
      'unverified_timestamp'
    );
    expect(evaluateAdvisoryStatus({ ...BASE_ALERT, expiresAt: null }, '2026-12-30T12:00:00Z').code).toBe(
      'unverified_timestamp'
    );
    expect(
      evaluateAdvisoryStatus({ ...BASE_ALERT, expiresAt: '2026-12-30T05:00:00Z' }, '2026-12-30T04:00:00Z').code
    ).toBe('unverified_timestamp');
    expect(
      evaluateAdvisoryStatus({ ...BASE_ALERT, effectiveFrom: '2026-12-30T14:00:00Z' }, '2026-12-30T12:00:00Z').code
    ).toBe('unverified_timestamp');
    expect(evaluateAdvisoryStatus({ ...BASE_ALERT, sourceUrl: null }, '2026-12-30T12:00:00Z').code).toBe(
      'unavailable_source'
    );
    expect(
      evaluateAdvisoryStatus({ ...BASE_ALERT, sourceUrl: 'https://evil.example.org/' }, '2026-12-30T12:00:00Z').code
    ).toBe('unavailable_source');
  });

  it('detects stale reviews, future check timestamps, superseded, cancelled, and conflicting statuses', () => {
    const checkMs = Date.parse(BASE_ALERT.checkedAt);
    expect(isReviewStale(BASE_ALERT, checkMs + STALE_REVIEW_DAYS * MS_PER_DAY - 1)).toBe(false);
    expect(isReviewStale(BASE_ALERT, checkMs + STALE_REVIEW_DAYS * MS_PER_DAY)).toBe(true);
    expect(isReviewStale(BASE_ALERT, checkMs - 1000)).toBe(true);

    const staleAlert = {
      ...BASE_ALERT,
      expiresAt: '2027-03-01T00:00:00Z',
    };
    expect(evaluateAdvisoryStatus(staleAlert, '2027-02-15T00:00:00Z').code).toBe('stale');

    expect(evaluateAdvisoryStatus({ ...BASE_ALERT, status: 'superseded' }, '2026-12-30T12:00:00Z').code).toBe(
      'superseded'
    );
    expect(evaluateAdvisoryStatus({ ...BASE_ALERT, status: 'cancelled' }, '2026-12-30T12:00:00Z').code).toBe(
      'cancelled'
    );
    expect(evaluateAdvisoryStatus({ ...BASE_ALERT, status: 'conflicting' }, '2026-12-30T12:00:00Z').code).toBe(
      'conflicting'
    );
  });

  it('never marks standing guidance or live portal pointers as active alerts', () => {
    const validated = validateCatalog(catalog);
    const nowcast = validated.advisories.find((a) => a.id === 'imd-nowcast-gis');
    const guidance = validated.advisories.find((a) => a.id === 'imd-thunderstorm-dos-donts');
    expect(evaluateAdvisoryStatus(nowcast, '2026-12-30').isCurrent).toBe(false);
    expect(evaluateAdvisoryStatus(nowcast, '2026-12-30').code).toBe('live_portal_link');
    expect(evaluateAdvisoryStatus(guidance, '2026-12-30').code).toBe('standing_guidance');
  });
});

describe('parseAdvisories revision chains and validation', () => {
  it('groups issued -> revised -> cancelled versions newest-first', () => {
    const v2 = {
      ...BASE_ALERT,
      version: 2,
      status: 'revised',
      publishedAt: '2026-12-30T09:00:00Z',
      expiresAt: '2026-12-30T21:00:00Z',
      changeNote: 'Extended validity window due to moving squall line.',
    };
    const v3 = {
      ...BASE_ALERT,
      version: 3,
      status: 'cancelled',
      publishedAt: '2026-12-30T11:00:00Z',
      expiresAt: '2026-12-30T21:00:00Z',
      changeNote: 'Withdrawn early by IMD.',
    };
    const grouped = parseAdvisories([BASE_ALERT, v2, v3]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].version).toBe(3);
    expect(grouped[0].status).toBe('cancelled');
    expect(grouped[0].hasRevisions).toBe(true);
    expect(grouped[0].history.map((r) => r.version)).toEqual([3, 2, 1]);
  });

  it('rejects malformed rows, version gaps, jurisdiction drift, and backwards timestamps', () => {
    expect(() => parseAdvisories(null)).toThrow();
    expect(() => parseAdvisories([{ ...BASE_ALERT, version: 2 }])).toThrow();
    expect(() => parseAdvisories([BASE_ALERT, BASE_ALERT])).toThrow();
    expect(() =>
      parseAdvisories([BASE_ALERT, { ...BASE_ALERT, version: 2, jurisdictionCode: 'KL' }])
    ).toThrow();
    expect(() =>
      parseAdvisories([BASE_ALERT, { ...BASE_ALERT, version: 2, publishedAt: '2026-12-30T04:00:00Z' }])
    ).toThrow();
    expect(() => parseAdvisories([{ ...BASE_ALERT, sourceUrl: null }])).toThrow();
    expect(() => parseAdvisories([{ ...BASE_ALERT, sourceUrl: 'https://bad.example.net/' }])).toThrow();
  });
});

describe('filterAdvisories, district coverage, low-bandwidth text, and privacy redaction', () => {
  it('filters advisories and sorts active alerts ahead of expired entries', () => {
    const expiredAlert = {
      ...BASE_ALERT,
      id: 'imd-old',
      expiresAt: '2026-12-29T18:00:00Z',
      publishedAt: '2026-12-29T06:00:00Z',
    };
    const advisories = parseAdvisories([expiredAlert, BASE_ALERT]);
    const all = filterAdvisories(advisories, {}, '2026-12-30T12:00:00Z');
    expect(all.map((x) => x.record.id)).toEqual(['imd-test-alert', 'imd-old']);
    expect(filterAdvisories(advisories, { includeExpired: false }, '2026-12-30T12:00:00Z')).toHaveLength(1);
    expect(filterAdvisories(advisories, { stateCode: 'KL' }, '2026-12-30T12:00:00Z')).toHaveLength(0);
    expect(filterAdvisories(advisories, { statusFilter: 'current' }, '2026-12-30T12:00:00Z')).toHaveLength(1);
  });

  it('reports missing district coverage and unavailable state portals honestly', () => {
    const validated = validateCatalog(catalog);
    const missing = resolveDistrictCoverage(validated, { stateCode: 'KL', districtQuery: 'Wayanad' });
    expect(missing.coverageStatus).toBe('missing');
    expect(missing.matches).toEqual([]);
    expect(missing.fallbackActions.some((a) => a.includes('112'))).toBe(true);

    const mp = resolveDistrictCoverage(validated, { stateCode: 'MP' });
    expect(mp.coverageStatus).toBe('state_unavailable');

    const hit = resolveDistrictCoverage(validated, { stateCode: 'UK', districtQuery: 'Dehradun' });
    expect(hit.coverageStatus).toBe('portal_only');
    expect(hit.matches).toHaveLength(1);
  });

  it('formats low-bandwidth summary text and redacts PII in correction drafts', () => {
    const validated = validateCatalog(catalog);
    const evaluated = filterAdvisories(validated.advisories, { hazard: 'hail' }, '2026-12-30');
    const text = formatLowBandwidthSummary(evaluated, '2026-12-30');
    expect(text).toContain('Not a live weather forecast');
    expect(text).toContain('[UNAVAILABLE]');
    expect(text).toContain('Unavailable (do not cite unverified link)');

    const draft = buildRedactedCorrectionDraft({
      entryId: 'imd-nowcast-gis',
      category: 'broken_source',
      observedDate: '2026-12-30',
      officialUrl: 'https://mausam.imd.gov.in/responsive/districtWiseNowcastGIS.php?token=secret',
      note: 'Call 9876543210 or email citizen@example.com Aadhaar 1234 5678 9012 at 22.5726, 88.3639',
    });
    expect(draft.isPublicView).toBe(false);
    expect(draft.submittedToServer).toBe(false);
    expect(draft.redactionApplied).toBe(true);
    expect(draft.officialUrl).toBe('https://mausam.imd.gov.in/responsive/districtWiseNowcastGIS.php');
    expect(draft.summaryText).not.toContain('9876543210');
    expect(draft.summaryText).not.toContain('citizen@example.com');
    expect(draft.summaryText).not.toContain('1234 5678 9012');
    expect(draft.summaryText).not.toContain('22.5726');
    expect(draft.summaryText).not.toContain('token=secret');

    const badUrlDraft = buildRedactedCorrectionDraft({
      officialUrl: 'https://unofficial-weather.example.org/alert',
      note: 'Updated advisory.',
    });
    expect(badUrlDraft.officialUrl).toBeNull();
    expect(badUrlDraft.urlWarning).toBeTruthy();
  });
});
