import { describe, it, expect, beforeEach } from 'vitest';
import {
  INITIAL_REVIEW_QUEUE,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  SAFETY_BOUNDARIES,
  SERVICE_RECORDS,
  TRIAGE_META,
} from './catalog.js';
import { checkForUnsafeHandlingInstructions } from './engine.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  redactUserText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateDirectoryDataset,
  validateOfficialSource,
  validateReviewSubmission,
  validateServiceRecord,
} from './schema.js';
import {
  clearLocalReviewItems,
  deleteLocalReviewItem,
  loadLocalReviewItems,
  saveLocalReviewItem,
} from './storage.js';

describe('schema integrity & catalog safety', () => {
  it('validates the entire catalog dataset with zero errors', () => {
    const result = validateDirectoryDataset({
      sources: OFFICIAL_SOURCES,
      records: SERVICE_RECORDS,
      reviewQueue: INITIAL_REVIEW_QUEUE,
    });
    expect(result).toEqual({
      valid: true,
      sourceErrors: [],
      recordErrors: [],
      reviewErrors: [],
    });
  });

  it('rejects invalid calendar dates, unsafe URLs, unpublished hours text, and misclassified hazards', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);

    expect(
      validateOfficialSource({
        id: 'bad',
        title: 'Bad',
        url: 'javascript:alert(1)',
        jurisdiction: 'National',
        owner: 'Test',
        lastVerifiedAt: '2026-12-30',
        dataKind: 'official_reference',
      }).valid,
    ).toBe(false);

    const unpublishedWithHours = {
      ...SERVICE_RECORDS[0],
      id: 'bad-unpub',
      serviceWindow: {
        published: false,
        windowText: '09:00–17:00',
        changedFromPrevious: false,
      },
    };
    expect(validateServiceRecord(unpublishedWithHours).valid).toBe(false);

    const hazardAsRoutine = {
      ...SERVICE_RECORDS.find((r) => r.facilityType === 'hazardous_waste_channel'),
      triageClass: 'routine_civic',
    };
    expect(validateServiceRecord(hazardAsRoutine).valid).toBe(false);
  });

  it('contains no personal phone numbers, emails, or unsafe DIY handling guidance in catalog text', () => {
    const texts = [
      ...SAFETY_BOUNDARIES,
      ...Object.values(TRIAGE_META).flatMap((m) => [m.summary, ...m.guidance]),
      ...PLAIN_LANGUAGE_GLOSSARY.map((g) => g.definition),
      ...SERVICE_RECORDS.flatMap((r) => [
        r.name,
        r.reportingNote,
        r.uncertaintyNote,
        r.serviceWindow?.notes || '',
        r.accessibility?.notes || '',
      ]),
    ];

    for (const line of texts) {
      expect(checkForUnsafeHandlingInstructions(line)).toMatchObject({ safe: true });
      expect(line).not.toMatch(/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/);
      expect(line).not.toMatch(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
    }
  });

  it('validates review submission rules for duplicates and changed service hours', () => {
    const missing = validateReviewSubmission({});
    expect(missing.valid).toBe(false);
    expect(missing.fieldErrors.recordId).toBeTruthy();
    expect(missing.fieldErrors.summary).toBeTruthy();
    expect(missing.fieldErrors.privacyConfirmed).toBeTruthy();

    const badDup = validateReviewSubmission({
      recordId: 'esw-od-001',
      reason: 'duplicate_location',
      duplicateTargetId: 'esw-od-001',
      reporterRole: 'Resident',
      summary: 'These two records point to the same ward entrance.',
      privacyConfirmed: true,
    });
    expect(badDup.valid).toBe(false);
    expect(badDup.fieldErrors.duplicateTargetId).toBeTruthy();

    const badHours = validateReviewSubmission({
      recordId: 'esw-od-002',
      reason: 'changed_service_hours',
      proposedWindow: '',
      reporterRole: 'Resident',
      summary: 'The posted board now shows different opening hours.',
      privacyConfirmed: true,
    });
    expect(badHours.valid).toBe(false);
    expect(badHours.fieldErrors.proposedWindow).toBeTruthy();

    const valid = validateReviewSubmission({
      recordId: 'esw-od-002',
      reason: 'changed_service_hours',
      proposedWindow: '07:00–19:00 IST',
      reporterRole: 'Resident',
      summary: 'The posted board at the grounds shows revised closing hours.',
      observedDate: '2026-12-29',
      evidenceUrl: 'https://www.osdma.org/emergency-contacts/',
      privacyConfirmed: true,
    });
    expect(valid.valid).toBe(true);
  });
});

describe('privacy redaction and local storage fallback', () => {
  beforeEach(() => {
    clearLocalReviewItems();
  });

  it('redacts PII, secrets, UPI/emails, reference IDs, and strips query/fragment URLs', () => {
    const raw =
      'Reach user@example.org or 9876543210, Aadhaar 1234 5678 9012, ref SAN-2026-1234, otp: 456789';
    const check = detectSensitiveRedactions(raw);
    expect(check.changed).toBe(true);
    expect(check.redacted).not.toContain('user@example.org');
    expect(check.redacted).not.toContain('9876543210');
    expect(check.redacted).not.toContain('1234 5678 9012');
    expect(check.redacted).not.toContain('SAN-2026-1234');
    expect(check.redacted).not.toContain('456789');

    expect(maskReferenceId('ULB-2026-4410')).toBe('••••4410');
    expect(maskReferenceId('12')).toBe('••••');
    expect(safeOfficialUrl('https://sbmurban.org/path?token=1#sec')).toBe('https://sbmurban.org/path');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(redactUserText('<b>Safe text</b>')).toBe('Safe text');
  });

  it('stores redacted items in memory fallback and supports delete/clear', () => {
    const res = saveLocalReviewItem({
      id: 'rev-test-1',
      recordId: 'esw-od-001',
      reason: 'stale_confirmation',
      summary: 'Old phone 9876543210 listed on outdated board notice.',
      evidenceUrl: 'https://sbmurban.org/?x=1',
    });
    expect(res.saved).toBe(true);
    const loaded = loadLocalReviewItems();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe('rev-test-1');
    expect(loaded[0].recordId).toBe('esw-od-001');
    expect(loaded[0].summary).not.toContain('9876543210');
    expect(loaded[0].evidenceUrl).toBe('https://sbmurban.org/');
    expect(loaded[0].submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');

    expect(deleteLocalReviewItem('rev-test-1')).toHaveLength(0);
  });
});
