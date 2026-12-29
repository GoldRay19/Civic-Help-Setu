// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { FACILITY_DIRECTORY, OFFICIAL_SOURCES } from './catalog.js';
import {
  hasDisallowedUploadKeys,
  redactSensitiveText,
  safeOfficialLink,
  sanitizeDraftFields,
} from './privacy.js';
import {
  isOfficialGovUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateFacilityRecord,
  validateFollowUpEntry,
  validateSourceRecord,
} from './schema.js';
import { STORAGE_KEY, clearLocalLog, loadLocalLog, saveLocalLog } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearLocalLog();
});

describe('catalog schema invariants', () => {
  it('validates every OFFICIAL_SOURCES record strictly', () => {
    OFFICIAL_SOURCES.forEach((source) => {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    });
  });

  it('validates every FACILITY_DIRECTORY record strictly with valid source references', () => {
    const knownSourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    FACILITY_DIRECTORY.forEach((facility) => {
      const result = validateFacilityRecord(facility);
      expect(result.valid, `${facility.id}: ${result.errors.join('; ')}`).toBe(true);
      facility.sourceIds.forEach((id) => {
        expect(knownSourceIds.has(id), `${facility.id} missing sourceId ${id}`).toBe(true);
      });
    });
  });
});

describe('date and official URL validation', () => {
  it('accepts valid ISO dates and rejects invalid calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('allows only HTTPS .gov.in and .nic.in URLs', () => {
    expect(isOfficialGovUrl('https://mcdonline.nic.in/portal')).toBe(true);
    expect(isOfficialGovUrl('https://crsorgi.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('http://mcdonline.nic.in/portal')).toBe(false);
    expect(isOfficialGovUrl('https://example.com/cremation')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@crsorgi.gov.in/')).toBe(false);
    expect(safeOfficialLink('https://crsorgi.gov.in/home?token=abc#frag')).toBe('https://crsorgi.gov.in/home');
  });
});

describe('privacy redaction and upload blocking', () => {
  it('redacts sensitive personal data, secrets, OTPs, UPI, IFSC, receipts, and labeled names', () => {
    const sample =
      'Aadhaar 1234 5678 9012, phone +91 9876543210, email citizen@example.org, ' +
      'PAN ABCDE1234F, OTP 482910, UPI user@okaxis, IFSC SBIN0001234, ' +
      'receipt no. REC-998811, deceased: Test Person, Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig';
    const { text, wasRedacted } = redactSensitiveText(sample);
    expect(wasRedacted).toBe(true);
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('citizen@example.org');
    expect(text).not.toContain('ABCDE1234F');
    expect(text).not.toContain('482910');
    expect(text).not.toContain('user@okaxis');
    expect(text).not.toContain('SBIN0001234');
    expect(text).not.toContain('REC-998811');
    expect(text).not.toContain('Test Person');
    expect(text).not.toContain('eyJhbGciOiJIUzI1NiJ9');
  });

  it('blocks disallowed file/photo upload keys', () => {
    expect(hasDisallowedUploadKeys({ note: 'ok' })).toBe(false);
    expect(hasDisallowedUploadKeys({ note: 'ok', deathCertificate: 'file.pdf' })).toBe(true);
    const cleaned = sanitizeDraftFields({ note: 'safe text', photo: 'blob://123' });
    expect(cleaned.blockedUploads).toBe(true);
    expect(cleaned.draft.photo).toBeUndefined();
  });

  it('rejects upload keys inside follow-up and correction validators', () => {
    expect(
      validateFollowUpEntry({
        date: '2026-12-29',
        facilityLabel: 'Zone A',
        category: 'accessibility_failure',
        note: 'Ramp blocked near gate entrance.',
        attachment: 'a.jpg',
      }).valid,
    ).toBe(false);
    expect(
      validateCorrectionReport({
        facilityLabel: 'Zone A',
        correctionType: 'wrong_fee',
        proofUrl: '',
        details: 'Displayed notice differs from circular.',
        file: 'notice.pdf',
      }).valid,
    ).toBe(false);
  });
});

describe('consent-gated localStorage persistence', () => {
  it('writes ZERO data when consent is false', () => {
    const res = saveLocalLog([{ id: '1', date: '2026-12-29', facilityLabel: 'Ghat', category: 'wrong_fee', note: 'hello world' }], {
      consentGiven: false,
    });
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('saves redacted entries after consent and purges immediately on clear', () => {
    const saveRes = saveLocalLog(
      [{ id: '1', date: '2026-12-29', facilityLabel: 'Ghat', category: 'overcharging_fee_mismatch', note: 'Call 9876543210' }],
      { consentGiven: true },
    );
    expect(saveRes.saved).toBe(true);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('9876543210');

    const loaded = loadLocalLog();
    expect(loaded.consentGiven).toBe(true);
    expect(loaded.entries.length).toBe(1);

    clearLocalLog();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadLocalLog().entries).toEqual([]);
  });
});
