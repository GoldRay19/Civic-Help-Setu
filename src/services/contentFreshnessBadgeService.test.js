import { describe, it, expect, vi } from 'vitest';
import {
  DEFAULT_FRESHNESS_POLICY,
  FRESHNESS_STATUSES,
  MAX_FRESHNESS_THRESHOLD_DAYS,
  describeFreshnessMetadataIssue,
  evaluateContentFreshness,
  formatUtcDateIso,
  normalizeFreshnessPolicy,
  parseUtcDateOnly,
  resolveRecordedReviewDate
} from './contentFreshnessBadgeService.js';

describe('contentFreshnessBadgeService (#1946 / #1966)', () => {
  it('evaluates deterministic boundary dates (0d, 30d fresh, 31d due soon, 90d due soon, 91d overdue)', () => {
    const policy = { freshMaxDays: 30, agingMaxDays: 90 };
    const service = { id: 'svc-1', lastReviewedAt: '2026-10-01' };

    const sameDay = evaluateContentFreshness(service, { now: '2026-10-01', policy });
    expect(sameDay.status.id).toBe('FRESH');
    expect(sameDay.ageDays).toBe(0);
    expect(sameDay.sourceField).toBe('lastReviewedAt');
    expect(sameDay.metadataIssue).toBeNull();
    expect(sameDay.evaluationError).toBe(false);

    expect(evaluateContentFreshness(service, { now: '2026-10-31', policy }).status.id).toBe('FRESH');
    expect(evaluateContentFreshness(service, { now: '2026-11-01', policy }).status.id).toBe('DUE_SOON');
    expect(evaluateContentFreshness(service, { now: '2026-12-30', policy }).status.id).toBe('DUE_SOON');

    const overdue = evaluateContentFreshness(service, { now: '2026-12-31', policy });
    expect(overdue.status.id).toBe('OVERDUE_REVIEW');
    expect(overdue.status.isOverdue).toBe(true);
    expect(overdue.status.isInaccurate).toBe(false);
    expect(overdue.lastReviewedDate).toBe('2026-10-01');
  });

  it('supports equal freshMaxDays and agingMaxDays without a due-soon gap', () => {
    const policy = { freshMaxDays: 30, agingMaxDays: 30 };
    const service = { id: 'svc-eq', lastReviewedAt: '2026-10-01' };

    expect(evaluateContentFreshness(service, { now: '2026-10-31', policy }).status.id).toBe('FRESH');
    expect(evaluateContentFreshness(service, { now: '2026-11-01', policy }).status.id).toBe('OVERDUE_REVIEW');
  });

  it('normalizes timezone offsets deterministically and never mutates recorded review dates', () => {
    // 2026-11-01T23:30:00+05:30 is 2026-11-01T18:00:00Z -> UTC date 2026-11-01
    expect(formatUtcDateIso(parseUtcDateOnly('2026-11-01T23:30:00+05:30'))).toBe('2026-11-01');
    // 2026-11-01T00:30:00+05:30 is 2026-10-31T19:00:00Z -> UTC date 2026-10-31
    expect(formatUtcDateIso(parseUtcDateOnly('2026-11-01T00:30:00+05:30'))).toBe('2026-10-31');
    // Bare ISO datetime without offset is treated as UTC.
    expect(formatUtcDateIso(parseUtcDateOnly('2026-11-01 23:30:00'))).toBe('2026-11-01');
    // Valid leap day and Date object.
    expect(formatUtcDateIso(parseUtcDateOnly('2024-02-29'))).toBe('2024-02-29');
    expect(formatUtcDateIso(parseUtcDateOnly(new Date('2026-11-05T12:00:00Z')))).toBe('2026-11-05');

    const service = Object.freeze({
      id: 'svc-2',
      officialSources: Object.freeze([
        Object.freeze({ name: 'Portal', url: 'https://example.gov.in', lastVerified: '2026-11-05' })
      ])
    });
    const snapshotBefore = JSON.stringify(service);
    const evalResult = evaluateContentFreshness(service, { now: '2026-11-10' });
    expect(evalResult.status.id).toBe('FRESH');
    expect(evalResult.lastReviewedDate).toBe('2026-11-05');
    expect(evalResult.sourceField).toBe('officialSources[].lastVerified');
    expect(JSON.stringify(service)).toBe(snapshotBefore);
  });

  it('rejects impossible calendar dates, bad times/offsets, non-ISO text, and non-string values', () => {
    const invalidInputs = [
      '',
      '   ',
      'not-a-date',
      '2026-02-30',
      '2026-02-29',
      '2026-02-30T10:00:00Z',
      '2026-13-01',
      '2026-11-01T25:00:00Z',
      '2026-11-01T10:99:00Z',
      '2026-11-01T10:00:00+24:00',
      '01/11/2026',
      '2026',
      '123456789012',
      '9876543210',
      'resident@example.com',
      'x'.repeat(80),
      12345,
      {},
      true,
      new Date('invalid')
    ];

    for (const input of invalidInputs) {
      expect(parseUtcDateOnly(input)).toBeNull();
    }
  });

  it('handles missing, invalid, future-dated, and mixed metadata without echoing raw values', () => {
    const missing = evaluateContentFreshness({ id: 'svc-missing' }, { now: '2026-12-01' });
    expect(missing.status.id).toBe('MISSING_DATE');
    expect(missing.lastReviewedDate).toBeNull();
    expect(missing.metadataIssue).toBe('missing_date');

    expect(resolveRecordedReviewDate({ id: 'svc-bad', lastReviewedAt: 'not-a-date' })).toBeNull();
    expect(evaluateContentFreshness(null, { now: '2026-12-01' }).status.id).toBe('MISSING_DATE');
    expect(evaluateContentFreshness([], { now: '2026-12-01' }).metadataIssue).toBe('missing_service');

    const sensitiveBad = evaluateContentFreshness(
      {
        id: 'svc-pii',
        lastReviewedAt: '999988887777',
        reviewDate: 'alice@example.com',
        reviewedBy: 'Private Reviewer Name'
      },
      { now: '2026-12-01' }
    );
    expect(sensitiveBad.status.id).toBe('MISSING_DATE');
    expect(sensitiveBad.metadataIssue).toBe('invalid_date');
    expect(sensitiveBad.ignoredInvalidDateCount).toBe(2);
    const serialized = JSON.stringify({
      sensitiveBad,
      notice: describeFreshnessMetadataIssue(sensitiveBad)
    });
    expect(serialized).not.toContain('999988887777');
    expect(serialized).not.toContain('alice@example.com');
    expect(serialized).not.toContain('Private Reviewer Name');

    const future = evaluateContentFreshness(
      { id: 'svc-future', lastReviewedAt: '2026-12-02' },
      { now: '2026-12-01' }
    );
    expect(future.status.id).toBe('MISSING_DATE');
    expect(future.lastReviewedDate).toBeNull();
    expect(future.ageDays).toBeNull();
    expect(future.metadataIssue).toBe('future_date');
    expect(future.ignoredFutureDateCount).toBe(1);

    const mixed = evaluateContentFreshness(
      {
        id: 'svc-mixed',
        lastReviewedAt: '2099-01-01',
        officialSources: [
          { name: 'Portal', url: 'https://example.gov.in', lastVerified: '2026-11-20' },
          { name: 'Alt', url: 'https://example.gov.in/alt', lastVerified: 'not-a-date' }
        ]
      },
      { now: '2026-12-01' }
    );
    expect(mixed.status.id).toBe('FRESH');
    expect(mixed.lastReviewedDate).toBe('2026-11-20');
    expect(mixed.sourceField).toBe('officialSources[].lastVerified');
    expect(mixed.ignoredFutureDateCount).toBe(1);
    expect(mixed.ignoredInvalidDateCount).toBe(1);
    expect(mixed.metadataIssue).toBe('future_date_ignored');
  });

  it('distinguishes overdue review from confirmed inaccuracy and strips invalid/future dates', () => {
    const inaccurate = evaluateContentFreshness(
      { id: 'svc-inaccurate', lastReviewedAt: '2026-11-28', confirmedInaccurate: true },
      { now: '2026-12-01' }
    );
    expect(inaccurate.status.id).toBe('CONFIRMED_INACCURATE');
    expect(inaccurate.status.isInaccurate).toBe(true);
    expect(inaccurate.status.isOverdue).toBe(false);
    expect(inaccurate.lastReviewedDate).toBe('2026-11-28');

    const inaccurateByStatus = evaluateContentFreshness(
      { id: 'svc-inaccurate-2', lastReviewedAt: '2026-12-05', accuracyStatus: 'confirmed_inaccurate' },
      { now: '2026-12-01' }
    );
    expect(inaccurateByStatus.status.id).toBe('CONFIRMED_INACCURATE');
    expect(inaccurateByStatus.lastReviewedDate).toBeNull();
    expect(inaccurateByStatus.ageDays).toBeNull();
    expect(inaccurateByStatus.metadataIssue).toBe('future_date');
  });

  it('validates policy overrides and falls back safely on invalid configurations', () => {
    expect(normalizeFreshnessPolicy(undefined)).toEqual({
      policy: DEFAULT_FRESHNESS_POLICY,
      usedFallbackPolicy: false,
      policyWarning: null
    });

    const partial = normalizeFreshnessPolicy({ freshMaxDays: 14 });
    expect(partial.usedFallbackPolicy).toBe(false);
    expect(partial.policy).toEqual({ freshMaxDays: 14, agingMaxDays: 90 });

    const invalidPolicies = [
      'bad',
      [],
      { freshMaxDays: -1, agingMaxDays: 30 },
      { freshMaxDays: 30.5, agingMaxDays: 90 },
      { freshMaxDays: 90, agingMaxDays: 30 },
      { freshMaxDays: 120 },
      { freshMaxDays: Number.NaN, agingMaxDays: 90 },
      { freshMaxDays: 10, agingMaxDays: MAX_FRESHNESS_THRESHOLD_DAYS + 1 }
    ];

    for (const raw of invalidPolicies) {
      const normalized = normalizeFreshnessPolicy(raw);
      expect(normalized.policy).toEqual(DEFAULT_FRESHNESS_POLICY);
      expect(normalized.usedFallbackPolicy).toBe(true);
      expect(normalized.policyWarning).toMatch(/default 30\/90-day thresholds/i);
    }
  });

  it('returns UNAVAILABLE when the reference clock is invalid while preserving valid review dates', () => {
    const result = evaluateContentFreshness(
      { id: 'svc-clock', lastReviewedAt: '2026-11-20' },
      { now: 'not-a-date' }
    );
    expect(result.status).toBe(FRESHNESS_STATUSES.UNAVAILABLE);
    expect(result.evaluationError).toBe(true);
    expect(result.metadataIssue).toBe('invalid_clock');
    expect(result.lastReviewedDate).toBe('2026-11-20');
    expect(result.ageDays).toBeNull();
  });

  it('recovers gracefully from runtime getter failures without exposing exception messages', () => {
    const logSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const brokenService = { id: 'svc-broken' };
      Object.defineProperty(brokenService, 'officialSources', {
        enumerable: true,
        get() {
          throw new Error('sensitive-internal-secret-999');
        }
      });

      const failed = evaluateContentFreshness(brokenService, { now: '2026-12-01' });
      expect(failed.status.id).toBe('UNAVAILABLE');
      expect(failed.evaluationError).toBe(true);
      expect(failed.metadataIssue).toBe('evaluation_failed');
      expect(JSON.stringify(failed)).not.toContain('sensitive-internal-secret-999');
      expect(describeFreshnessMetadataIssue(failed)).not.toContain('sensitive-internal-secret-999');
      expect(logSpy).toHaveBeenCalledTimes(1);
    } finally {
      logSpy.mockRestore();
    }
  });
});
