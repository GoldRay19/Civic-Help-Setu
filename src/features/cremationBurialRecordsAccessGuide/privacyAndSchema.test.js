import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  findSensitiveDataIssues,
  hasDisallowedUpload,
  redactDraftObject,
  redactGuideText,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateSourceRecord,
} from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';

describe('cremationBurialRecordsAccessGuide privacy & schema', () => {
  beforeEach(() => {
    clearGuideState();
  });

  it('validates every catalogued source record against strict HTTPS gov/nic schema', () => {
    for (const source of OFFICIAL_SOURCES) {
      const res = validateSourceRecord(source);
      expect(res.errors, `Source ${source.id} failed schema`).toEqual([]);
      expect(res.valid).toBe(true);
    }
  });

  it('rejects unsafe, non-HTTPS, and non-government URLs and invalid dates', () => {
    expect(isOfficialHttpsUrl('https://crsorgi.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://mcdonline.nic.in/portal')).toBe(true);
    expect(isOfficialHttpsUrl('http://crsorgi.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/fake')).toBe(false);
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-31')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });

  it('blocks disallowed file uploads across privacy helpers and correction validation', () => {
    expect(hasDisallowedUpload({ deathCertificateScan: 'data:image/png;base64,...' })).toBe(true);
    expect(hasDisallowedUpload({ notes: 'safe question' })).toBe(false);

    const validation = validateCorrectionReport({
      issueType: 'outdated_url',
      geography: 'Mumbai',
      officialUrl: 'https://portal.mcgm.gov.in/',
      summary: 'Official circular URL moved to a new path on portal.',
      attachments: ['file.pdf'],
    });
    expect(validation.valid).toBe(false);
    expect(validation.errors.form).toContain('File uploads');
  });

  it('detects and redacts sensitive personal, bereavement, credential, and financial data without echoing it', () => {
    const sample =
      'OTP: 991234 UPI raj@okaxis IFSC HDFC0001234 Phone 9876543210 Email a@b.in Aadhaar 1234 5678 9012';
    const issues = findSensitiveDataIssues(sample);
    expect(issues.length).toBeGreaterThanOrEqual(2);
    issues.forEach((msg) => {
      expect(msg).not.toContain('991234');
      expect(msg).not.toContain('raj@okaxis');
      expect(msg).not.toContain('9876543210');
    });

    const redacted = redactGuideText(sample, 500);
    expect(redacted).not.toContain('991234');
    expect(redacted).not.toContain('raj@okaxis');
    expect(redacted).not.toContain('HDFC0001234');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.in');
    expect(redacted).not.toContain('1234 5678 9012');

    const draftResult = redactDraftObject({
      notes: 'deceased name: Example Person, cause of death: Example',
      photos: ['grave.jpg'],
    });
    expect(draftResult.draft.photos).toBeUndefined();
    expect(draftResult.redactedFields).toContain('photos');
    expect(draftResult.redactedFields).toContain('notes');
    expect(draftResult.draft.notes).not.toContain('Example Person');
  });

  it('writes zero data without explicit consent and purges cleanly when cleared', () => {
    const blocked = saveGuideState(
      { notes: 'Ask about archive timing', stateId: 'delhi' },
      { consentGiven: false },
    );
    expect(blocked.saved).toBe(false);
    expect(blocked.reason).toBe('consent_required');
    expect(loadGuideState()).toBeNull();

    const saved = saveGuideState(
      {
        notes: 'Ask about archive timing 9876543210',
        stateId: 'karnataka',
        checkedDocIds: ['doc-facility-id'],
      },
      { consentGiven: true },
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toContain('notes');
    const loaded = loadGuideState();
    expect(loaded?.data?.stateId).toBe('karnataka');
    expect(loaded?.data?.notes).not.toContain('9876543210');

    clearGuideState();
    expect(loadGuideState()).toBeNull();
  });
});
