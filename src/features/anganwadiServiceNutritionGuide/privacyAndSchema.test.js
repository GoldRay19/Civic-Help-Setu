import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactGuideText,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateSourceRecord,
} from './schema.js';

describe('schema validation', () => {
  it('validates every catalog source record against strict metadata schema', () => {
    for (const src of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(src);
      expect(result.valid, `${src.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('allows only HTTPS .gov.in, .nic.in, and exact official Poshan Tracker hosts', () => {
    expect(isOfficialHttpsUrl('https://wcd.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://www.poshantracker.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://support.poshantracker.in/')).toBe(true);

    // Reject insecure, spoofed, credentialed, and non-HTTP URLs
    expect(isOfficialHttpsUrl('http://wcd.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://evil-poshantracker.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://poshantracker.in.evil.com/')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@wcd.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.org/')).toBe(false);
  });

  it('validates ISO calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
  });

  it('rejects malformed correction reports without echoing sensitive input', () => {
    const res = validateCorrectionReport({
      issueType: 'invalid_type',
      geography: 'X',
      sourceUrl: 'https://bad.example.com',
      summary: 'Aadhaar 1234 5678 9012 short',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).not.toContain('1234 5678 9012');
  });
});

describe('child & family privacy safeguards', () => {
  it('redacts Aadhaar, PAN, phone, email, OTP, bank account, IFSC, UPI, DOB, beneficiary IDs, and names', () => {
    const sample =
      'Child: Riya Sharma, DOB: 12/05/2023, Mother: Kavita, Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone 9876543210, test@example.com, OTP 654321, A/C No 12345678901234, IFSC SBIN0001234, ramesh@oksbi, RCH ID: RCH998877';
    const redacted = redactGuideText(sample);
    expect(redacted).not.toContain('Riya Sharma');
    expect(redacted).not.toContain('12/05/2023');
    expect(redacted).not.toContain('Kavita');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('654321');
    expect(redacted).not.toContain('12345678901234');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('ramesh@oksbi');
    expect(redacted).not.toContain('RCH998877');

    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories).toEqual(
      expect.arrayContaining([
        'personal_or_child_name',
        'date_of_birth',
        'aadhaar',
        'pan',
        'phone',
        'email',
        'otp_or_pin',
        'bank_account',
        'ifsc',
        'upi',
        'beneficiary_or_card_ref',
      ])
    );
  });

  it('strips disallowed child/document photo upload keys', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      notes: 'Centre noticeboard noted',
      childPhoto: 'base64...',
      mcpCardScan: 'blob...',
      rationCardScan: 'data:...',
      attachments: [],
    });
    expect(cleaned).toEqual({ notes: 'Centre noticeboard noted' });
    expect(strippedKeys).toEqual(
      expect.arrayContaining(['childPhoto', 'mcpCardScan', 'rationCardScan', 'attachments'])
    );
  });

  it('reports redacted fields in redactDraftObject', () => {
    const { draft, redactedFields } = redactDraftObject({
      notes: 'DOB: 01/02/2024',
      authorityNote: 'Block ICDS Office',
      childPhoto: 'should-be-stripped',
    });
    expect(draft.notes).toBe('[REDACTED_DOB]');
    expect(draft.authorityNote).toBe('Block ICDS Office');
    expect('childPhoto' in draft).toBe(false);
    expect(redactedFields).toEqual(expect.arrayContaining(['childPhoto', 'notes']));
  });
});
