// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactNavigatorText,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateGrievancePrepInput,
  validateSourceRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearNavigatorState();
});

describe('schema validation', () => {
  it('validates every catalog record cleanly', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.errors, `Record ${source.id}`).toEqual([]);
      expect(check.valid).toBe(true);
    }
  });

  it('accepts only HTTPS .gov.in, .nic.in, and exact verified portal hosts', () => {
    expect(isOfficialHttpsUrl('https://wcd.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://bhuvan-app1.nrsc.gov.in/anganwadi/')).toBe(true);
    expect(isOfficialHttpsUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://www.poshantracker.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://support.poshantracker.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://awc.tgwdcw.in/')).toBe(true);

    // Rejected URLs
    expect(isOfficialHttpsUrl('http://wcd.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://gov.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('https://evilposhantracker.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@wcd.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('')).toBe(false);
  });

  it('validates real calendar ISO dates strictly', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
  });

  it('rejects short summaries, invalid dates, and unknown jurisdictions', () => {
    const result = validateGrievancePrepInput({
      jurisdictionId: 'invalid',
      issueId: 'invalid',
      locality: 'A',
      observedDate: '2026-02-30',
      summary: 'Too short',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(4);
  });
});

describe('privacy & redaction guards', () => {
  it('redacts child/family PII, IDs, OTPs, bank details, and coordinates', () => {
    const sample =
      'Child: Aarav, DOB: 01/02/2023, Aadhaar 2345 6789 0123, phone 9876543210, ' +
      'OTP: 482913, RCH ID: RCH-998877, email a@b.co, IFSC SBIN0001234, ' +
      'UPI test@okaxis, location 18.5204, 73.8567';
    const redacted = redactNavigatorText(sample);
    expect(redacted).not.toContain('Aarav');
    expect(redacted).not.toContain('01/02/2023');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('482913');
    expect(redacted).not.toContain('RCH-998877');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('test@okaxis');
    expect(redacted).not.toContain('18.5204');

    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories).toEqual(
      expect.arrayContaining([
        'personal_or_child_name',
        'date_of_birth',
        'aadhaar',
        'phone',
        'otp_or_pin',
        'beneficiary_or_card_ref',
        'email',
        'ifsc',
        'upi',
        'coordinates',
      ])
    );
  });

  it('strips disallowed upload, photo, and scan keys', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      locality: 'Pune District',
      childPhoto: 'data:image/png;base64,abc',
      attachment: 'scan.pdf',
      healthRecord: 'private',
    });
    expect(cleaned).toEqual({ locality: 'Pune District' });
    expect(strippedKeys).toEqual(['childPhoto', 'attachment', 'healthRecord']);
  });

  it('redacts HTML tags and PII inside draft objects', () => {
    const { draft, redactedFields } = redactDraftObject({
      summary: '<script>alert(1)</script>Call 9876543210 about closed centre',
      photo: 'blocked',
    });
    expect(draft.photo).toBeUndefined();
    expect(draft.summary).not.toContain('<script>');
    expect(draft.summary).not.toContain('9876543210');
    expect(redactedFields).toContain('photo');
    expect(redactedFields).toContain('summary');
  });
});

describe('consent-gated storage', () => {
  it('performs zero writes prior to explicit opt-in consent', () => {
    const result = saveNavigatorState({ locality: 'Pune' }, { consent: false });
    expect(result.saved).toBe(false);
    expect(result.reason).toBe('consent_required');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('redacts sensitive content before saving with consent and clears cleanly', () => {
    const saved = saveNavigatorState(
      { locality: 'Block A', summary: 'Phone 9876543210', childPhoto: 'nope' },
      { consent: true }
    );
    expect(saved.saved).toBe(true);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('childPhoto');

    expect(loadNavigatorState().state.locality).toBe('Block A');
    expect(clearNavigatorState().cleared).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('handles corrupted JSON in localStorage safely without throwing', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupted-json');
    const loaded = loadNavigatorState();
    expect(loaded.corrupted).toBe(true);
    expect(loaded.state).toBeNull();
  });
});
