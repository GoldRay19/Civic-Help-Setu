import { describe, it, expect } from 'vitest';
import {
  DISTRIBUTION_POINTS,
  OFFICIAL_SOURCES,
  SEED_REVIEW_REPORTS,
} from './catalog.js';
import {
  detectSensitiveRedactions,
  escapeCsvCell,
  maskReferenceId,
  redactUserText,
  safeDownloadFilename,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  isValidIsoTimestamp,
  validateDirectoryDataset,
  validateReviewReport,
  validateReviewReportDraft,
} from './schema.js';

describe('schema validation', () => {
  it('validates the bundled sources, distribution points, and seed review reports', () => {
    const res = validateDirectoryDataset({
      sources: OFFICIAL_SOURCES,
      points: DISTRIBUTION_POINTS,
      reports: SEED_REVIEW_REPORTS,
    });
    expect(res.valid).toBe(true);
    expect(res.sourceErrors).toEqual([]);
    expect(res.pointErrors).toEqual([]);
    expect(res.reportErrors).toEqual([]);
  });

  it('rejects impossible calendar dates and timestamps without timezone', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);

    expect(isValidIsoTimestamp('2026-12-30T09:15:00+05:30')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-30T09:15Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-30T09:15:00')).toBe(false);
    expect(isValidIsoTimestamp('2026-02-29T09:15:00+05:30')).toBe(false);
  });

  it('rejects review-queue records claiming verifiedByAuthority=true', () => {
    const res = validateReviewReport({
      id: 'rev-bad',
      pointId: 'pt-bls-kitchen-01',
      reportType: 'reopened_claim',
      queueStatus: 'pending_review',
      observedAt: '2026-12-30T10:00:00+05:30',
      verifiedByAuthority: true,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).toContain('verifiedByAuthority');
  });

  it('validates user report drafts with accessible field-level rules', () => {
    const empty = validateReviewReportDraft({});
    expect(empty.valid).toBe(false);
    expect(empty.fieldErrors.pointId).toBeTruthy();
    expect(empty.fieldErrors.summary).toBeTruthy();
    expect(empty.fieldErrors.privacyConfirmed).toBeTruthy();

    const inaccessible = validateReviewReportDraft({
      pointId: 'pt-bls-water-02',
      reportType: 'inaccessible',
      summary: 'Approach path near tanker is blocked for wheelchair users today.',
      accessibilityImpact: 'No',
      observedDate: '2026-12-30',
      observedTime: '25:99',
      evidenceUrl: 'javascript:alert(1)',
      privacyConfirmed: true,
    });
    expect(inaccessible.valid).toBe(false);
    expect(inaccessible.fieldErrors.accessibilityImpact).toBeTruthy();
    expect(inaccessible.fieldErrors.observedTime).toBeTruthy();
    expect(inaccessible.fieldErrors.evidenceUrl).toBeTruthy();
  });
});

describe('privacy, URL safety, and CSV hardening', () => {
  it('redacts personal identifiers, secrets, OTPs, coordinates, and memo references', () => {
    const input =
      'Call 9876543210 or mail citizen@example.org ref DDMA-2026-4410 ration RATION:1234567890 OTP 482910 at 21.4942, 86.9317 Aadhaar 2345 6789 0123';
    const check = detectSensitiveRedactions(input);
    expect(check.changed).toBe(true);
    expect(check.redacted).not.toContain('9876543210');
    expect(check.redacted).not.toContain('citizen@example.org');
    expect(check.redacted).not.toContain('DDMA-2026-4410');
    expect(check.redacted).not.toContain('1234567890');
    expect(check.redacted).not.toContain('482910');
    expect(check.redacted).not.toContain('21.4942');
    expect(check.redacted).not.toContain('2345 6789 0123');
    expect(redactUserText('<b>Safe text</b>')).toBe('Safe text');
  });

  it('masks reference IDs and strips query/fragment strings from official URLs', () => {
    expect(maskReferenceId('DDMA-2026-7788')).toBe('••••7788');
    expect(maskReferenceId('123')).toBe('••••');
    expect(safeOfficialUrl('https://sachet.ndma.gov.in/alerts?token=secret#top')).toBe(
      'https://sachet.ndma.gov.in/alerts',
    );
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('data:text/html,<script>alert(1)</script>')).toBe('');
  });

  it('neutralizes CSV spreadsheet formula injection and sanitizes filenames', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('-10')).toBe("'-10");
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell('Balasore, Ward 4')).toBe('"Balasore, Ward 4"');
    expect(safeDownloadFilename('../../Food Water List?.csv')).toBe('food-water-list-.csv');
  });
});
