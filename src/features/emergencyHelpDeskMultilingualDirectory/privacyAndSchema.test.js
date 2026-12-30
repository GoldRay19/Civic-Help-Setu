import { describe, it, expect, beforeEach } from 'vitest';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  redactUserText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionDraft,
  validateHelpDeskRecord,
  validateOfficialSource,
} from './schema.js';
import {
  clearCorrectionDrafts,
  deleteCorrectionDraft,
  loadCorrectionDrafts,
  saveCorrectionDraft,
} from './storage.js';

describe('schema validators', () => {
  it('validates strict ISO calendar dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('rejects unsafe source URLs and missing fields', () => {
    const res = validateOfficialSource({
      id: 'bad-src',
      title: 'Bad',
      owner: 'Test',
      jurisdiction: 'National',
      url: 'javascript:alert(1)',
      lastVerifiedAt: '2026-12-30',
      dataKind: 'official_reference',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('URL'))).toBe(true);
  });

  it('catches conflicting language overlap, missing conflict entries, and unsafe text-alt URLs', () => {
    const res = validateHelpDeskRecord(
      {
        id: 'test-desk',
        name: 'Test Desk',
        stateId: 'national',
        districtId: 'all-india',
        jurisdiction: 'National',
        status: 'conflicting',
        interpretationStatus: 'unconfirmed',
        dataKind: 'illustrative_demo',
        primaryChannel: 'voice',
        channels: ['voice'],
        supportedLanguages: ['hi'],
        unconfirmedLanguages: ['hi'],
        textAlternatives: [{ channel: 'web_portal', label: 'Bad', url: 'data:text/html,hi' }],
        conflicts: [],
        sourceIds: ['missing-src'],
      },
      new Set(['erss-112']),
      new Set(['hi', 'en']),
    );
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('both supported and unconfirmed'))).toBe(true);
    expect(res.errors.some((e) => e.includes('at least one conflict detail'))).toBe(true);
    expect(res.errors.some((e) => e.includes('Unsafe textAlternative URL'))).toBe(true);
    expect(res.errors.some((e) => e.includes('unknown source id'))).toBe(true);
  });

  it('validates correction draft fields inline', () => {
    const bad = validateCorrectionDraft({
      deskId: '',
      submitterRole: '',
      section: '',
      observedDate: 'bad-date',
      currentIssue: 'short',
      proposedCorrection: 'short',
      evidenceUrl: 'ftp://example.com',
      privacyConfirmed: false,
    });
    expect(bad.valid).toBe(false);
    expect(Object.keys(bad.fieldErrors)).toEqual(
      expect.arrayContaining([
        'deskId',
        'submitterRole',
        'section',
        'observedDate',
        'currentIssue',
        'proposedCorrection',
        'evidenceUrl',
        'privacyConfirmed',
      ]),
    );

    const ok = validateCorrectionDraft({
      deskId: 'erss-112-national',
      submitterRole: 'citizen',
      section: 'supported_languages',
      observedDate: '2026-12-30',
      currentIssue: 'Regional language note on portal page appears outdated.',
      proposedCorrection: 'Update cited source note with latest official language roster.',
      evidenceUrl: 'https://112.gov.in/',
      privacyConfirmed: true,
    });
    expect(ok.valid).toBe(true);
  });
});

describe('privacy & storage', () => {
  beforeEach(() => {
    clearCorrectionDrafts();
  });

  it('redacts phone, landline, toll-free, email, OTP, ID, and memo codes', () => {
    const raw =
      'Call 9876543210 or 0674-2534177 or 1800-123-4567, email user@example.org, OTP: 482910, ref DEOC-2026-4412, UDID: AB12345678';
    const out = redactUserText(raw);
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('0674-2534177');
    expect(out).not.toContain('1800-123-4567');
    expect(out).not.toContain('user@example.org');
    expect(out).not.toContain('482910');
    expect(out).not.toContain('DEOC-2026-4412');
    expect(out).not.toContain('AB12345678');

    expect(detectSensitiveRedactions('Clean language update note').changed).toBe(false);
    expect(detectSensitiveRedactions('Call 9876543210').changed).toBe(true);
    expect(maskReferenceId('DEOC-2026-4412')).toBe('••••4412');
    expect(maskReferenceId('123')).toBe('••••');
    expect(safeOfficialUrl('https://112.gov.in/?ref=abc#sec')).toBe('https://112.gov.in/');
    expect(safeOfficialUrl('javascript:void(0)')).toBe('');
  });

  it('redacts before saving and supports delete/clear cleanly', () => {
    saveCorrectionDraft({
      id: 'd1',
      deskId: 'erss-112-national',
      deskName: 'ERSS 112',
      submitterRole: 'citizen',
      section: 'conflicting_contact',
      observedDate: '2026-12-30',
      referenceId: 'ERSS-2026-7788',
      currentIssue: 'Conflicting callback 9876543210 on older handout.',
      proposedCorrection: 'Verify official text routing on portal.',
      evidenceUrl: 'https://112.gov.in/?utm_medium=social',
      checksum: 'abcd1234',
    });

    const loaded = loadCorrectionDrafts();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(loaded[0].referenceIdMasked).toBe('••••7788');
    expect(loaded[0].currentIssue).not.toContain('9876543210');
    expect(loaded[0].evidenceUrl).toBe('https://112.gov.in/');

    const afterDelete = deleteCorrectionDraft('d1');
    expect(afterDelete).toHaveLength(0);
  });
});
