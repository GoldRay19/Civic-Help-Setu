import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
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

describe('schema validation (#6949)', () => {
  it('validates ISO YYYY-MM-DD dates strictly', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('allows only HTTPS .gov.in and .nic.in official URLs', () => {
    expect(isOfficialHttpsUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://sakala.kar.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('http://sakala.kar.nic.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/rtps')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates every record in OFFICIAL_SOURCES and STATE_PROFILES', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
    for (const profile of STATE_PROFILES) {
      expect(isOfficialHttpsUrl(profile.portalUrl), `${profile.id} portalUrl`).toBe(true);
      expect(isValidIsoDate(profile.lastVerifiedAt), `${profile.id} lastVerifiedAt`).toBe(true);
    }
  });

  it('rejects uploads in source records and correction reports', () => {
    expect(hasDisallowedUpload({ attachments: ['receipt.pdf'] })).toBe(true);
    expect(hasDisallowedUpload({ notes: 'safe note' })).toBe(false);

    const sourceCheck = validateSourceRecord({
      ...OFFICIAL_SOURCES[0],
      files: ['scan.png'],
    });
    expect(sourceCheck.valid).toBe(false);

    const reportCheck = validateCorrectionReport({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      summary: 'Updated official notification link after portal restructuring.',
      idDocument: 'aadhaar.pdf',
    });
    expect(reportCheck.valid).toBe(false);
    expect(reportCheck.errors.form).toBeTruthy();
  });
});

describe('privacy detection & redaction (#6949)', () => {
  it('flags sensitive personal, credential, financial, and application reference data', () => {
    const sample =
      'My name is Rahul Sharma, Aadhaar 2345 6789 0123, PAN ABCDE1234F, phone 9876543210, email user@example.org, OTP: 482913, IFSC SBIN0001234, UPI test@ybl, ref RTPS-20269999';
    const issues = findSensitiveDataIssues(sample);
    expect(issues.length).toBeGreaterThanOrEqual(5);
    expect(issues.join(' ')).not.toContain('482913');
    expect(issues.join(' ')).not.toContain('9876543210');
    expect(issues.join(' ')).not.toContain('ABCDE1234F');
  });

  it('redacts sensitive text and strips disallowed upload keys before saving', () => {
    const redacted = redactGuideText(
      'Call 9876543210 or check RTPS-202612345 with OTP: 998877 and IFSC HDFC0001234',
    );
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('998877');
    expect(redacted).not.toContain('HDFC0001234');
    expect(redacted).not.toContain('RTPS-202612345');

    const { draft, redactedFields } = redactDraftObject({
      notes: 'Email citizen@example.org',
      receiptScan: 'base64-data',
      stateId: 'maharashtra',
    });
    expect(draft.receiptScan).toBeUndefined();
    expect(draft.notes).not.toContain('citizen@example.org');
    expect(redactedFields).toContain('notes');
    expect(redactedFields).toContain('receiptScan');
  });
});

describe('consent-gated local storage (#6949)', () => {
  beforeEach(() => {
    clearGuideState();
  });

  it('writes nothing before explicit opt-in consent', () => {
    const res = saveGuideState({ notes: 'check holiday list' }, { consentGiven: false });
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(loadGuideState()).toBeNull();
  });

  it('redacts on opt-in save and purges on clearGuideState', () => {
    const res = saveGuideState(
      {
        stateId: 'karnataka',
        notes: 'phone 9876543210 verify Sakala working days',
      },
      { consentGiven: true },
    );
    expect(res.saved).toBe(true);
    expect(res.redactedFields).toContain('notes');

    const loaded = loadGuideState();
    expect(loaded.data.stateId).toBe('karnataka');
    expect(loaded.data.notes).not.toContain('9876543210');

    clearGuideState();
    expect(loadGuideState()).toBeNull();
  });
});
