import { describe, expect, it, beforeEach } from 'vitest';
import {
  detectSensitiveData,
  redactDraftObject,
  redactTrackerText,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateFollowUpInput,
  validateSourceRecord,
} from './schema.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
  STORAGE_KEY,
} from './storage.js';

describe('privacy redaction and upload blocking', () => {
  it('redacts sensitive personal, financial, secret, and ticket identifiers', () => {
    const sample =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone 9876543210, email test@example.com, OTP 445566, IFSC SBIN0001234, UPI user@okaxis, ticket no: GRV-44556, caretaker: Ramesh Kumar, lat 19.0760, 72.8777';
    const out = redactTrackerText(sample);
    expect(out).not.toContain('1234 5678 9012');
    expect(out).not.toContain('ABCDE1234F');
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('test@example.com');
    expect(out).not.toContain('445566');
    expect(out).not.toContain('SBIN0001234');
    expect(out).not.toContain('user@okaxis');
    expect(out).not.toContain('GRV-44556');
    expect(out).not.toContain('Ramesh Kumar');
    expect(out).not.toContain('19.0760');

    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories).toEqual(
      expect.arrayContaining(['aadhaar', 'pan', 'phone', 'email', 'otp_or_pin', 'ifsc', 'upi'])
    );
  });

  it('strips disallowed photo/file upload keys from payloads and drafts', () => {
    const stripped = stripDisallowedUploadKeys({
      facilityLabel: 'East Market Gate',
      photo: 'data:image/png;base64,abc',
      attachments: ['receipt.jpg'],
      dataUrl: 'data:text/plain,xyz',
    });
    expect(stripped.cleaned).toEqual({ facilityLabel: 'East Market Gate' });
    expect(stripped.strippedKeys).toEqual(
      expect.arrayContaining(['photo', 'attachments', 'dataUrl'])
    );

    const draftRes = redactDraftObject({
      photo: 'blocked',
      followUpHistory: [
        {
          id: 'fu_1',
          photo: 'blocked_nested',
          note: 'Phone 9876543210 reported broken door latch',
        },
      ],
    });
    expect(draftRes.draft.photo).toBeUndefined();
    expect(draftRes.draft.followUpHistory[0].photo).toBeUndefined();
    expect(draftRes.draft.followUpHistory[0].note).not.toContain('9876543210');
    expect(draftRes.redactedFields.length).toBeGreaterThanOrEqual(2);
  });
});

describe('schema validation', () => {
  it('validates ISO dates strictly', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('accepts only HTTPS .gov.in or .nic.in URLs as official', () => {
    expect(isOfficialHttpsUrl('https://mohua.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://mcdonline.nic.in/portal')).toBe(true);
    expect(isOfficialHttpsUrl('http://mohua.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/gov.in')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('rejects invalid source records', () => {
    const res = validateSourceRecord({
      id: 'bad',
      title: '',
      authority: 'Test',
      sourceUrl: 'https://unofficial.example.com',
      lastVerifiedAt: '2026-99-99',
      geography: 'India',
      ruleVersion: 'v1',
      tier: 'city',
      freshnessState: 'unknown',
      dataKind: 'guess',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('blocks sensitive data in follow-up entries and correction drafts without echoing it', () => {
    const fu = validateFollowUpInput({
      actionDate: '2026-12-28',
      statusId: 'submitted_official',
      categoryId: 'unusable_facility',
      jurisdictionId: 'delhi_mcd',
      facilityLabel: 'Gate 2 Ward 10',
      note: 'My phone is 9876543210 and the toilet is completely flooded.',
    });
    expect(fu.valid).toBe(false);
    expect(fu.errors.join(' ')).not.toContain('9876543210');

    const corr = validateCorrectionReport({
      issueType: 'outdated_url',
      geography: 'Mumbai, Maharashtra',
      sourceUrl: 'https://not-official.example.org',
      summary: 'Contact citizen@example.com for updated municipal toilet link.',
    });
    expect(corr.valid).toBe(false);
    expect(corr.errors.join(' ')).not.toContain('citizen@example.com');
  });
});

describe('consent-gated local storage', () => {
  beforeEach(() => {
    clearTrackerState();
  });

  it('writes zero data when consent is not granted', () => {
    const res = saveTrackerState(
      { jurisdictionId: 'delhi_mcd', followUpHistory: [] },
      { consentGiven: false }
    );
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(loadTrackerState()).toBeNull();
  });

  it('saves redacted data when consent is granted and purges cleanly on clear', () => {
    const res = saveTrackerState(
      {
        jurisdictionId: 'mumbai_bmc',
        followUpHistory: [
          {
            id: 'fu_1',
            actionDate: '2026-12-28',
            statusId: 'drafted',
            note: 'Aadhaar 1234 5678 9012 near gate',
          },
        ],
      },
      { consentGiven: true }
    );
    expect(res.saved).toBe(true);
    const loaded = loadTrackerState();
    expect(loaded).not.toBeNull();
    expect(loaded.jurisdictionId).toBe('mumbai_bmc');
    expect(JSON.stringify(loaded)).not.toContain('1234 5678 9012');

    clearTrackerState();
    expect(loadTrackerState()).toBeNull();
    expect(STORAGE_KEY).toBe('chs_public_toilet_contract_tracker_v1');
  });
});
