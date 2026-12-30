import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  detectSensitiveSignals,
  neutralizeCsvCell,
  redactDraftObject,
  redactGuideText,
  sanitizeOfficialUrl,
  sanitizePublicHelplineHref,
} from './privacy.js';
import {
  isPublicHttpsUrl,
  isValidIsoDate,
  validateGapReportInput,
  validateStationRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  loadDraftState,
  saveDraftState,
  withdrawConsentAndClearStorage,
} from './storage.js';

describe('schema validation', () => {
  it('validates strict calendar ISO dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('allows only public HTTPS URLs', () => {
    expect(isPublicHttpsUrl('https://railmadad.indianrailways.gov.in/')).toBe(true);
    expect(isPublicHttpsUrl('http://railmadad.indianrailways.gov.in/')).toBe(false);
    expect(isPublicHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isPublicHttpsUrl('https://user:pass@indianrailways.gov.in/')).toBe(false);
    expect(isPublicHttpsUrl('https://localhost:3000/')).toBe(false);
    expect(isPublicHttpsUrl('https://127.0.0.1/status')).toBe(false);
    expect(isPublicHttpsUrl('https://192.168.1.10/admin')).toBe(false);
    expect(isPublicHttpsUrl('https://10.0.0.5/internal')).toBe(false);
    expect(isPublicHttpsUrl('https://station.local/help')).toBe(false);
  });

  it('rejects station records claiming live staff availability', () => {
    const res = validateStationRecord({
      id: 'bad',
      code: 'BAD',
      name: 'Bad',
      jurisdiction: 'zonal_divisional_railway',
      sourceStatus: 'verified',
      contactStatus: 'verified_national',
      dataKind: 'illustrative_edge_case',
      claimsLiveAvailability: true,
      claimsStaffAvailable: true,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).toContain('live staff');
  });

  it('validates gap-report form inputs', () => {
    const invalid = validateGapReportInput({
      stationCode: '',
      issueCategory: 'bad_cat',
      officialUrl: 'http://example.com',
      description: 'too short',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.stationCode).toBeTruthy();
    expect(invalid.errors.issueCategory).toBeTruthy();
    expect(invalid.errors.officialUrl).toBeTruthy();
    expect(invalid.errors.description).toBeTruthy();

    const valid = validateGapReportInput({
      stationCode: 'NDLS',
      issueCategory: 'missing_accessibility_detail',
      officialUrl: 'https://nr.indianrailways.gov.in/',
      description: 'Step-free access location is missing from official station listing.',
    });
    expect(valid).toEqual({ valid: true, errors: {} });
  });
});

describe('privacy redaction & URL sanitization', () => {
  it('detects and redacts railway, medical, financial, credential, and personal identifiers', () => {
    const raw =
      'PNR 1234567890 UDID MH12345678 phone 9876543210 email user@example.org aadhaar 1234 5678 9012 diagnosis: diabetes upi: alice@oksbi otp: 445566 passenger: Asha Verma';
    const signals = detectSensitiveSignals(raw);
    expect(signals).toEqual(
      expect.arrayContaining(['pnr', 'disability_id', 'phone', 'email', 'aadhaar', 'medical', 'financial', 'secret', 'labeled_name']),
    );
    const cleaned = redactGuideText(raw);
    expect(cleaned).not.toContain('1234567890');
    expect(cleaned).not.toContain('MH12345678');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('user@example.org');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('diabetes');
    expect(cleaned).not.toContain('alice@oksbi');
    expect(cleaned).not.toContain('445566');
    expect(cleaned).not.toContain('Asha Verma');
  });

  it('strips disallowed upload and PII keys recursively', () => {
    const safe = redactDraftObject({
      note: 'Meet near board',
      pnrNumber: '1234567890',
      medicalReport: 'base64data',
      upload: 'file',
      nested: { diagnosis: 'secret', ok: 'kept' },
    });
    expect(safe).toEqual({ note: 'Meet near board', nested: { ok: 'kept' } });
  });

  it('strips URL query/fragment and validates tel hrefs and CSV formula escaping', () => {
    expect(sanitizeOfficialUrl('https://railmadad.indianrailways.gov.in/home?pnr=123#frag')).toBe(
      'https://railmadad.indianrailways.gov.in/home',
    );
    expect(sanitizePublicHelplineHref('tel:139')).toBe('tel:139');
    expect(sanitizePublicHelplineHref('TEL:112')).toBe('tel:112');
    expect(sanitizePublicHelplineHref('139')).toBe('tel:139');
    expect(sanitizePublicHelplineHref('tel:javascript:alert(1)')).toBe('');
    expect(sanitizePublicHelplineHref('javascript:alert(1)')).toBe('');
    expect(neutralizeCsvCell('=1+2')).toBe(`"'=1+2"`);
    expect(neutralizeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
  });
});

describe('consent-gated local storage', () => {
  beforeEach(() => {
    const store = new Map();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
      },
    });
    withdrawConsentAndClearStorage();
  });

  it('blocks saving without consent, redacts before save, and clears on withdrawal', () => {
    const denied = saveDraftState({ consentGiven: false, meetingPointNote: 'Gate 1' });
    expect(denied.ok).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveDraftState({
      consentGiven: true,
      selectedStationId: 'stn-mas',
      meetingPointNote: 'Meet near hall; phone 9876543210',
    });
    expect(saved.ok).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain('9876543210');

    const loaded = loadDraftState();
    expect(loaded.draft.selectedStationId).toBe('stn-mas');
    expect(loaded.draft.meetingPointNote).not.toContain('9876543210');

    withdrawConsentAndClearStorage();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
