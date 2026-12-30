import { describe, it, expect } from 'vitest';
import {
  DISTRIBUTION_POINTS,
  OFFICIAL_SOURCES,
  SEED_REVIEW_REPORTS,
} from './catalog.js';
import {
  escapeCsvCell,
  maskReferenceId,
  redactUserText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  isValidIsoDateTime,
  validateDirectoryDataset,
  validateReportDraft,
  validateReportRecord,
} from './schema.js';

describe('emergencyFoodWaterDirectory privacy and schema', () => {
  it('validates the full catalog dataset with zero errors', () => {
    const result = validateDirectoryDataset({
      sources: OFFICIAL_SOURCES,
      points: DISTRIBUTION_POINTS,
      seedReports: SEED_REVIEW_REPORTS,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.pointErrors).toEqual([]);
    expect(result.reportErrors).toEqual([]);
  });

  it('rejects invalid calendar dates and timestamps', () => {
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDateTime('2026-12-30T09:15:00Z')).toBe(true);
    expect(isValidIsoDateTime('2026-12-30')).toBe(false);
    expect(isValidIsoDateTime('2026-02-30T10:00:00Z')).toBe(false);
  });

  it('rejects review-queue reports that attempt to mark confirmedAvailability=true', () => {
    const bad = validateReportRecord({
      id: 'bad-1',
      pointId: 'pt-bal-food-01',
      reportType: 'closed',
      reviewState: 'pending_review',
      confirmedAvailability: true,
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.join(' ')).toContain('confirmedAvailability');
  });

  it('requires observedWindow when reportType is timing_changed', () => {
    const res = validateReportDraft({
      pointId: 'pt-bal-food-01',
      reportType: 'timing_changed',
      reporterRole: 'Community member',
      observedDate: '2026-12-30',
      observedWindow: '',
      summary: 'Posted timings at gate changed this morning.',
      privacyConfirmed: true,
    });
    expect(res.valid).toBe(false);
    expect(res.fieldErrors.observedWindow).toBeTruthy();
  });

  it('redacts sensitive personal data, references, and unsafe URLs', () => {
    const raw =
      'Contact 9876543210, citizen@example.org, RATION:AB123456, DDMA-2026-4455, OTP 123456, <b>alert</b>';
    const cleaned = redactUserText(raw);
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('citizen@example.org');
    expect(cleaned).not.toContain('AB123456');
    expect(cleaned).not.toContain('DDMA-2026-4455');
    expect(cleaned).not.toContain('123456');
    expect(cleaned).not.toContain('<b>');

    expect(maskReferenceId('EFW-2026-7788')).toBe('••••7788');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://sachet.ndma.gov.in/alerts?token=secret#top')).toBe(
      'https://sachet.ndma.gov.in/alerts',
    );
  });

  it('neutralizes CSV formula injection and escapes commas/quotes', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+12345')).toBe("'+12345");
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell('Ward 4, North')).toBe('"Ward 4, North"');
  });

  it('contains zero personal phone numbers or emails inside seed distribution points', () => {
    const serialized = JSON.stringify(DISTRIBUTION_POINTS);
    expect(serialized).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    expect(serialized).not.toMatch(/(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/);
  });
});
