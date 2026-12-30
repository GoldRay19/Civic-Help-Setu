import { describe, it, expect, beforeEach } from 'vitest';
import { DESKS, LANGUAGE_CATALOG, OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  redactUserText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionDraft,
  validateDeskRecord,
  validateDirectoryDataset,
  validateOfficialSource,
} from './schema.js';
import {
  clearCorrectionDrafts,
  deleteCorrectionDraft,
  loadCorrectionDrafts,
  saveCorrectionDraft,
} from './storage.js';

describe('schema & dataset integrity', () => {
  it('validates the full shipped directory dataset with zero errors', () => {
    const result = validateDirectoryDataset({
      sources: OFFICIAL_SOURCES,
      desks: DESKS,
      languages: LANGUAGE_CATALOG,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.deskErrors).toEqual([]);
  });

  it('rejects impossible calendar ISO dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('catches unsafe URLs, unknown source IDs, and conflicting records missing variants', () => {
    expect(
      validateOfficialSource({
        id: 'bad-url',
        title: 'Bad',
        url: 'javascript:alert(1)',
        jurisdiction: 'National',
        lastVerifiedAt: '2026-12-30',
        dataKind: 'official_reference',
      }).valid,
    ).toBe(false);

    const res = validateDeskRecord(
      {
        id: 'bad-conflict',
        name: 'Conflict without variants',
        jurisdiction: 'State',
        status: 'conflicting',
        interpretationStatus: 'unconfirmed',
        dataKind: 'illustrative_demo',
        lastVerifiedAt: '2026-12-30',
        channels: [{ type: 'voice', value: '1077' }],
        languages: [{ code: 'xx', confirmation: 'unconfirmed' }],
        sourceIds: ['missing-src'],
      },
      new Set(['erss-112']),
      new Set(['en', 'hi']),
    );
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('contactVariants'))).toBe(true);
    expect(res.errors.some((e) => e.includes('unknown language code'))).toBe(true);
    expect(res.errors.some((e) => e.includes('unknown source id'))).toBe(true);
  });

  it('validates correction drafts with plain-language field errors', () => {
    const bad = validateCorrectionDraft({
      deskId: '',
      submitterRole: '',
      section: '',
      currentIssue: 'short',
      proposedCorrection: 'tiny',
      evidenceUrl: 'ftp://example.com',
      observedDate: '2026-13-40',
      privacyConfirmed: false,
    });
    expect(bad.valid).toBe(false);
    expect(Object.keys(bad.fieldErrors)).toEqual(
      expect.arrayContaining([
        'deskId',
        'submitterRole',
        'section',
        'currentIssue',
        'proposedCorrection',
        'evidenceUrl',
        'observedDate',
        'privacyConfirmed',
      ]),
    );
  });
});

describe('privacy redaction & local storage', () => {
  beforeEach(() => {
    clearCorrectionDrafts();
  });

  it('redacts PII, HTML tags, reference IDs, card IDs, and OTPs', () => {
    const raw =
      '<script>x()</script> Call 9876543210 or mail citizen@example.org ref SEOC-2026-1122 UDID-AB123456 OTP: 123456';
    const out = redactUserText(raw);
    expect(out).not.toContain('<script>');
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('citizen@example.org');
    expect(out).not.toContain('SEOC-2026-1122');
    expect(out).not.toContain('AB123456');
    expect(out).not.toContain('123456');
    expect(detectSensitiveRedactions(raw).changed).toBe(true);
  });

  it('masks reference IDs and strips URL query parameters', () => {
    expect(maskReferenceId('SEOC-2026-4412')).toBe('••••4412');
    expect(maskReferenceId('123')).toBe('••••');
    expect(safeOfficialUrl('https://112.gov.in/info?user=abc#hash')).toBe('https://112.gov.in/info');
    expect(safeOfficialUrl('javascript:void(0)')).toBe('');
  });

  it('saves, deletes, and clears redacted drafts cleanly', () => {
    const saved = saveCorrectionDraft({
      id: 'd1',
      deskId: 'erss-112-national',
      deskName: 'ERSS 112',
      currentIssue: 'Contact 9876543210 outdated',
      proposedCorrection: 'Verify official portal',
      referenceId: 'REF-2026-7788',
      checksum: 'deadbeef',
    });
    expect(saved.saved).toBe(true);
    const loaded = loadCorrectionDrafts();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].currentIssue).not.toContain('9876543210');
    expect(loaded[0].referenceIdMasked).toBe('••••7788');
    expect(loaded[0].submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');

    expect(deleteCorrectionDraft('d1')).toHaveLength(0);
    clearCorrectionDrafts();
    expect(loadCorrectionDrafts()).toHaveLength(0);
  });
});
