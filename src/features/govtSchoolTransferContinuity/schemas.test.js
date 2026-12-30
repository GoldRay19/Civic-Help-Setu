import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATUSES,
  computeFreshnessStatus,
  daysSinceDate,
  isSafeOfficialUrl,
  isValidIsoDate,
  summarizeSourceHealth,
  validateSourceRecord,
  validateWorkflowInput,
} from './schemas.js';
import { OFFICIAL_SOURCE_RECORDS } from './catalog.js';

describe('schemas — dates, URL safety & freshness (#6898)', () => {
  it('validates real ISO calendar dates and rejects impossible ones', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('computes ageDays and respects 180-day stale boundary strictly', () => {
    expect(daysSinceDate('2026-07-03', '2026-12-30')).toBe(180);
    expect(daysSinceDate('2026-07-02', '2026-12-30')).toBe(181);

    const day180 = computeFreshnessStatus(
      { status: 'verified', sourceUrl: 'https://udiseplus.gov.in', lastVerified: '2026-07-03' },
      '2026-12-30',
    );
    expect(day180.id).toBe(FRESHNESS_STATUSES.VERIFIED);

    const day181 = computeFreshnessStatus(
      { status: 'verified', sourceUrl: 'https://udiseplus.gov.in', lastVerified: '2026-07-02' },
      '2026-12-30',
    );
    expect(day181.id).toBe(FRESHNESS_STATUSES.STALE);
    expect(day181.requiresVerification).toBe(true);
  });

  it('blocks unsafe URLs and recognises official Indian gov/nic/edu/ac domains', () => {
    expect(isSafeOfficialUrl('https://udiseplus.gov.in').isOfficialGovDomain).toBe(true);
    expect(isSafeOfficialUrl('https://www.edudel.nic.in').isOfficialGovDomain).toBe(true);
    expect(isSafeOfficialUrl('https://upmsp.edu.in').isOfficialGovDomain).toBe(true);
    expect(isSafeOfficialUrl('https://www.nios.ac.in').isOfficialGovDomain).toBe(true);

    expect(isSafeOfficialUrl('http://udiseplus.gov.in').safe).toBe(false);
    expect(isSafeOfficialUrl('javascript:alert(1)').safe).toBe(false);
    expect(isSafeOfficialUrl('data:text/html,<script>').safe).toBe(false);
    expect(isSafeOfficialUrl('https://user:pass@udiseplus.gov.in').safe).toBe(false);
    expect(isSafeOfficialUrl('https://example.com/fake').isOfficialGovDomain).toBe(false);
  });

  it('flags future-dated, missing-date, conflicting, superseded, and unavailable records', () => {
    const future = computeFreshnessStatus(
      { status: 'verified', sourceUrl: 'https://udiseplus.gov.in', lastVerified: '2027-01-05' },
      '2026-12-30',
    );
    expect(future.id).toBe(FRESHNESS_STATUSES.INCOMPLETE);
    expect(future.futureDated).toBe(true);

    const missingDate = computeFreshnessStatus(
      { status: 'verified', sourceUrl: 'https://udiseplus.gov.in', lastVerified: null },
      '2026-12-30',
    );
    expect(missingDate.id).toBe(FRESHNESS_STATUSES.INCOMPLETE);

    const conflict = computeFreshnessStatus(
      {
        status: 'conflicting',
        sourceUrl: 'https://udiseplus.gov.in',
        lastVerified: '2026-12-01',
        conflictSummary: 'Paper vs digital discrepancy.',
      },
      '2026-12-30',
    );
    expect(conflict.id).toBe(FRESHNESS_STATUSES.CONFLICTING);
    expect(conflict.summary).toBe('Paper vs digital discrepancy.');

    const superseded = computeFreshnessStatus(
      {
        status: 'superseded',
        sourceUrl: 'https://dsel.education.gov.in/rte',
        lastVerified: '2026-04-01',
        supersededBy: 'v2',
      },
      '2026-12-30',
    );
    expect(superseded.id).toBe(FRESHNESS_STATUSES.SUPERSEDED);
    expect(superseded.summary).toContain('v2');

    const unavailable = computeFreshnessStatus(
      { status: 'unavailable', sourceUrl: null, lastVerified: null },
      '2026-12-30',
    );
    expect(unavailable.id).toBe(FRESHNESS_STATUSES.UNAVAILABLE);
  });

  it('validates every record in OFFICIAL_SOURCE_RECORDS with zero schema errors', () => {
    for (const record of OFFICIAL_SOURCE_RECORDS) {
      const check = validateSourceRecord(record, { referenceDate: DEFAULT_REFERENCE_DATE });
      expect(check.errors, `Record ${record.id} had errors: ${check.errors.join('; ')}`).toEqual([]);
      expect(check.valid).toBe(true);
    }

    const summary = summarizeSourceHealth(OFFICIAL_SOURCE_RECORDS, DEFAULT_REFERENCE_DATE);
    expect(summary.invalidCount).toBe(0);
    expect(summary.verified).toBeGreaterThan(0);
    expect(summary.stale).toBeGreaterThan(0);
    expect(summary.conflicting).toBeGreaterThan(0);
    expect(summary.incomplete).toBeGreaterThan(0);
    expect(summary.unavailable).toBeGreaterThan(0);
    expect(summary.superseded).toBeGreaterThan(0);
  });

  it('rejects invalid workflow inputs and surfaces elementary withheld-TC notice', () => {
    const sameStateInterState = validateWorkflowInput({
      transferScope: 'inter_state',
      originState: 'Delhi',
      destinationState: 'Delhi',
      schoolManagement: 'local_body',
      localBodyType: '',
      gradeStage: 'elementary_1_8',
      tcStatus: 'withheld',
      boardTransition: 'same_board',
    });
    expect(sameStateInterState.valid).toBe(false);
    expect(sameStateInterState.fieldErrors.destinationState).toBeTruthy();
    expect(sameStateInterState.fieldErrors.localBodyType).toBeTruthy();
    expect(sameStateInterState.warnings.some((w) => w.includes('5(3)'))).toBe(true);

    const valid = validateWorkflowInput({
      transferScope: 'inter_state',
      originState: 'Maharashtra',
      destinationState: 'Karnataka',
      schoolManagement: 'state_govt',
      gradeStage: 'elementary_1_8',
      tcStatus: 'available',
      boardTransition: 'inter_board_state_to_state',
    });
    expect(valid.valid).toBe(true);
    expect(valid.fieldErrors).toEqual({});
  });
});
