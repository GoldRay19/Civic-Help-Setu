import { describe, expect, it } from 'vitest';
import {
  CONTRACT_STATUSES,
  buildClarificationDraft,
  compareFeeNotice,
  contractStatus,
  filterContracts,
  isAllowedSourceUrl,
  normalizeAmount,
  parseDate,
  sourceFreshness,
  validateContract,
} from './model.js';

const today = new Date('2026-12-30T12:00:00.000Z');

describe('parking contract date and amount rules', () => {
  it('rejects impossible dates and accepts strict ISO calendar dates', () => {
    expect(parseDate('2026-02-30')).toBeNull();
    expect(parseDate('30-12-2026')).toBeNull();
    expect(parseDate('2026-12-30')?.toISOString()).toContain('2026-12-30');
  });

  it('classifies expired, expiring, undated and unverified contracts', () => {
    expect(contractStatus({ endDate: '2026-12-01' }, today)).toBe(CONTRACT_STATUSES.EXPIRED);
    expect(contractStatus({ endDate: '2027-02-01' }, today)).toBe(CONTRACT_STATUSES.EXPIRING);
    expect(contractStatus({}, today)).toBe(CONTRACT_STATUSES.UNDATED);
    expect(contractStatus({ endDate: 'not-a-date' }, today)).toBe(CONTRACT_STATUSES.UNVERIFIED);
  });

  it('normalizes rupee amounts without accepting negative or nonnumeric values', () => {
    expect(normalizeAmount('₹1,250.50')).toBe(1250.5);
    expect(normalizeAmount('-20')).toBeNull();
    expect(normalizeAmount('unknown')).toBeNull();
  });

  it('flags differences without declaring a legal violation', () => {
    const result = compareFeeNotice({ publishedFee: '20', displayedFee: '30', feeType: 'Hourly parking' });
    expect(result.result).toBe('difference');
    expect(result.difference).toBe(10);
    expect(result.message).toContain('Ask the issuing authority');
  });

  it('does not treat an expired contract as current fee authority', () => {
    expect(compareFeeNotice({ publishedFee: 20, displayedFee: 30, contractStatus: 'expired' }).result).toBe('expired-source');
  });
});

describe('source, filtering and request preparation', () => {
  it('marks old sources stale and does not trust unavailable sources', () => {
    expect(sourceFreshness({ lastVerified: '2025-01-01' }, today)).toBe('stale');
    expect(sourceFreshness({ state: 'unavailable' }, today)).toBe('unavailable');
  });

  it('allows only HTTPS source URLs without credentials', () => {
    expect(isAllowedSourceUrl('https://municipality.gov.in/parking')).toBe(true);
    expect(isAllowedSourceUrl('http://example.com')).toBe(false);
    expect(isAllowedSourceUrl('https://user:pass@example.com')).toBe(false);
  });

  it('validates contract essentials and date order', () => {
    expect(validateContract({ municipality: 'City', location: 'Zone A', operator: 'Operator', contractReference: 'T-1', startDate: '2027-02-01', endDate: '2027-01-01' })).toContain('End date cannot be earlier than start date.');
  });

  it('filters by text, region and contract status', () => {
    const records = [
      { municipality: 'North City', region: 'North', location: 'Market Zone', operator: 'ParkCo', contractReference: 'A-1', endDate: '2027-12-31' },
      { municipality: 'South City', region: 'South', location: 'Station Road', operator: 'Transit Ltd', contractReference: 'B-2', endDate: '2025-01-01' },
    ];
    expect(filterContracts(records, { query: 'parkco' })).toHaveLength(1);
    expect(filterContracts(records, { region: 'South', status: 'expired', today })).toHaveLength(1);
  });

  it('creates a neutral clarification draft and removes angle-bracket markup', () => {
    const draft = buildClarificationDraft({ municipality: '<script>Town', location: 'Main Street', feeType: 'Hourly parking', publishedFee: 20, displayedFee: 30 });
    expect(draft).not.toContain('<script>');
    expect(draft).toContain('not making an allegation');
    expect(draft).toContain('₹20');
  });
});
