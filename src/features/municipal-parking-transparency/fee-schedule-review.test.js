import { describe, expect, it } from 'vitest';
import {
  BILLING_UNITS,
  buildScheduleAuditRow,
  buildScheduleQuestionList,
  calculateIndicativeCharge,
  compareScheduleAndReceipt,
  findApplicableSchedules,
  isScheduleEffective,
  scheduleVersionWarnings,
  validateFeeSchedule,
} from './fee-schedule-review.js';

const validSchedule = {
  scheduleReference: 'PUBLIC-SAMPLE-01',
  effectiveFrom: '2026-01-01',
  effectiveTo: '2026-12-31',
  vehicleClass: 'Four-wheeler',
  billingUnit: 'per-hour',
  baseAmount: 30,
  graceMinutes: 10,
  maximumAmount: 180,
  issuingAuthority: 'Example municipal authority',
  sourceUrl: 'https://example.gov.in/parking/fees',
  location: 'Central public lot',
};

describe('fee schedule validation and applicability', () => {
  it('defines supported billing units explicitly', () => {
    expect(BILLING_UNITS.map((unit) => unit.id)).toContain('per-30-minutes');
    expect(BILLING_UNITS.length).toBeGreaterThanOrEqual(5);
  });

  it('accepts a complete schedule without certifying its source', () => {
    expect(validateFeeSchedule(validSchedule)).toEqual([]);
  });

  it('reports missing schedule fields', () => {
    expect(validateFeeSchedule({}).length).toBeGreaterThan(5);
  });

  it('rejects negative amounts, invalid grace periods and reversed dates', () => {
    const errors = validateFeeSchedule({ ...validSchedule, baseAmount: -1, graceMinutes: -2, effectiveFrom: '2026-12-31', effectiveTo: '2026-01-01' });
    expect(errors.some((error) => error.includes('Base amount'))).toBe(true);
    expect(errors.some((error) => error.includes('Grace period'))).toBe(true);
    expect(errors.some((error) => error.includes('precede'))).toBe(true);
  });

  it('rejects insecure or credential-bearing source URLs', () => {
    expect(validateFeeSchedule({ ...validSchedule, sourceUrl: 'http://example.gov.in' })).toContain('Schedule source must be a public HTTPS URL without credentials.');
    expect(validateFeeSchedule({ ...validSchedule, sourceUrl: 'https://user:secret@example.gov.in' })).toContain('Schedule source must be a public HTTPS URL without credentials.');
  });

  it('checks effective dates inclusively', () => {
    expect(isScheduleEffective(validSchedule, '2026-01-01')).toBe(true);
    expect(isScheduleEffective(validSchedule, '2026-12-31')).toBe(true);
    expect(isScheduleEffective(validSchedule, '2027-01-01')).toBe(false);
  });

  it('filters schedules by vehicle class, unit, location and date', () => {
    const schedules = [validSchedule, { ...validSchedule, scheduleReference: 'OTHER', vehicleClass: 'Two-wheeler' }];
    expect(findApplicableSchedules(schedules, { vehicleClass: 'Four-wheeler', date: '2026-07-01', location: 'Central public lot' })).toHaveLength(1);
  });
});

describe('indicative billing and audit prompts', () => {
  it('applies the grace period before charging', () => {
    expect(calculateIndicativeCharge(validSchedule, { minutes: 8 }).amount).toBe(0);
  });

  it('rounds partial hourly units upward', () => {
    expect(calculateIndicativeCharge(validSchedule, { minutes: 61 }).amount).toBe(60);
  });

  it('caps the total when a maximum is supplied', () => {
    const result = calculateIndicativeCharge(validSchedule, { minutes: 600 });
    expect(result.amount).toBe(180);
    expect(result.capped).toBe(true);
  });

  it('rejects invalid duration and unknown units', () => {
    expect(calculateIndicativeCharge(validSchedule, { minutes: -5 }).valid).toBe(false);
    expect(calculateIndicativeCharge({ ...validSchedule, billingUnit: 'unknown' }, { minutes: 60 }).valid).toBe(false);
  });

  it('compares a receipt with the indicative schedule result', () => {
    const result = compareScheduleAndReceipt(validSchedule, { minutes: 60, amount: 30 });
    expect(result.status).toBe('match');
    expect(result.difference).toBe(0);
  });

  it('explains that differences require authority verification', () => {
    const result = compareScheduleAndReceipt(validSchedule, { minutes: 60, amount: 50 });
    expect(result.status).toBe('difference');
    expect(result.explanation).toContain('Verify schedule applicability');
  });

  it('detects duplicate and overlapping schedule references', () => {
    const warnings = scheduleVersionWarnings([validSchedule, { ...validSchedule, scheduleReference: 'PUBLIC-SAMPLE-01', effectiveFrom: '2026-06-01' }]);
    expect(warnings.some((warning) => warning.includes('Duplicate'))).toBe(true);
    expect(warnings.some((warning) => warning.includes('Overlapping'))).toBe(true);
  });

  it('prepares clarification questions without making legal conclusions', () => {
    const questions = buildScheduleQuestionList(validSchedule, { amount: 50 });
    expect(questions).toHaveLength(6);
    expect(questions.join(' ')).toContain('amendment');
  });

  it('creates a review row marked as not independently verified', () => {
    const row = buildScheduleAuditRow(validSchedule, '2026-12-30');
    expect(row.verifiedByUser).toBe(false);
    expect(row.scheduleReference).toBe('PUBLIC-SAMPLE-01');
  });
});
