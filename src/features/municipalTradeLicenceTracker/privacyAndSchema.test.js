// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  STORAGE_KEY,
  isOfficialGovUrl,
  isValidIsoDate,
  validateDeficiencyItem,
  validateProfile,
} from './schema.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  maskReferenceLast4,
  sanitizeAndRedactText,
  sanitizeOfficialUrl,
  stripUploadKeys,
} from './privacy.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import { VALID_STATE_IDS } from './engine.js';

describe('municipalTradeLicenceTracker schema & privacy', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearTrackerState();
  });

  it('validates real Gregorian dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('31-03-2027')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('rejects reversed deficiency notice dates and short descriptions', () => {
    const profileRes = validateProfile(
      {
        stateId: 'delhi_nct',
        noticeIssuedDate: '2026-12-20',
        noticeDueDate: '2026-12-10',
      },
      VALID_STATE_IDS,
    );
    expect(profileRes.valid).toBe(false);
    expect(profileRes.errors[0]).toMatch(/earlier than/i);

    const defRes = validateDeficiencyItem({ summary: 'Fix', dueDate: '2026-02-30' });
    expect(defRes.valid).toBe(false);
    expect(defRes.errors.length).toBe(2);
  });

  it('allows only HTTPS .gov.in / .nic.in official URLs and strips query/fragment', () => {
    expect(isOfficialGovUrl('https://mcdonline.nic.in/portal')).toBe(true);
    expect(isOfficialGovUrl('https://bbmptax.karnataka.gov.in')).toBe(true);
    expect(isOfficialGovUrl('http://mcdonline.nic.in')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@mcdonline.nic.in')).toBe(false);
    expect(isOfficialGovUrl('https://mcdonline.nic.in.evil.example')).toBe(false);
    expect(sanitizeOfficialUrl('https://pgportal.gov.in/Status?id=123#top')).toBe(
      'https://pgportal.gov.in/Status',
    );
  });

  it('redacts personal identifiers, GSTIN, CIN, IFSC, bank numbers, secrets, and HTML tags', () => {
    const raw =
      '<script>alert(1)</script> Aadhaar 2345 6789 0123 PAN ABCDE1234F GSTIN 27ABCDE1234F1Z5 CIN U12345MH2020PTC123456 IFSC HDFC0001234 phone 9876543210 mail test@example.com TL-2026-998877 token=secretvalue UDYAM-MH-12-1234567';
    const cleaned = sanitizeAndRedactText(raw);
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('2345 6789 0123');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('27ABCDE1234F1Z5');
    expect(cleaned).not.toContain('U12345MH2020PTC123456');
    expect(cleaned).not.toContain('HDFC0001234');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('test@example.com');
    expect(cleaned).not.toContain('998877');
    expect(cleaned).not.toContain('secretvalue');
    expect(cleaned).not.toContain('UDYAM-MH-12-1234567');

    const findings = detectSensitiveData(
      'Email owner@example.org PAN ABCDE1234F GSTIN 27ABCDE1234F1Z5 IFSC HDFC0001234',
    );
    expect(findings).toContain('email address');
    expect(findings).toContain('PAN');
    expect(findings).toContain('GSTIN');
    expect(findings).toContain('IFSC code');
  });

  it('masks tracking references down to last 4 alphanumeric characters', () => {
    expect(maskReferenceLast4('MCD/TL/2026/009812')).toBe('****9812');
    expect(maskReferenceLast4('AB-1')).toBe('****AB1');
    expect(maskReferenceLast4('')).toBe('');
  });

  it('strips upload/binary keys and neutralizes spreadsheet formula prefixes', () => {
    const stripped = stripUploadKeys({
      note: 'ok',
      aadhaarFile: 'binary',
      uploads: ['x'],
      nested: { attachment: 'y', safe: true },
    });
    expect(stripped).toEqual({ note: 'ok', nested: { safe: true } });

    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('+CMD')).toBe(`"'+CMD"`);
    expect(escapeCsvCell('-2')).toBe(`"'-2"`);
    expect(escapeCsvCell('@SUM')).toBe(`"'@SUM"`);
  });

  it('recovers cleanly from corrupted localStorage JSON and honors sessionOnlyMode', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupted-json');
    const recovered = loadTrackerState(VALID_STATE_IDS);
    expect(recovered.recovered).toBe(true);
    expect(recovered.error).toMatch(/corrupted/i);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    saveTrackerState(
      {
        profile: {
          stateId: 'delhi_nct',
          sessionOnlyMode: false,
          localNote: 'Contact 9876543210',
          maskedReferenceHint: 'TL-99887766',
        },
        aadhaarFile: 'should-be-dropped',
      },
      VALID_STATE_IDS,
    );
    const rawSaved = window.localStorage.getItem(STORAGE_KEY);
    expect(rawSaved).toContain('****7766');
    expect(rawSaved).not.toContain('9876543210');
    expect(rawSaved).not.toContain('aadhaarFile');

    const sessionRes = saveTrackerState(
      { profile: { stateId: 'delhi_nct', sessionOnlyMode: true } },
      VALID_STATE_IDS,
    );
    expect(sessionRes.storageMode).toBe('session');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
