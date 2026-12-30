import { describe, expect, it } from 'vitest';
import { DISTRICTS, OFFICIAL_SOURCES, SERVICE_DIRECTORY } from './catalog.js';
import {
  findForbiddenKeys,
  isOfficialGovHttpsUrl,
  sanitizeAndRedactText,
  sanitizeExportPayload,
  scanForSensitiveContent,
} from './privacy.js';
import {
  validateDistrictRecord,
  validateServiceRecord,
  validateSourceRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  loadSavedState,
  purgeSavedState,
  saveStateWithConsent,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    size: () => map.size,
  };
}

describe('probationAftercareReferralNavigator privacy & schema', () => {
  it('validates every catalog source, district, and service record', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    const districtIds = new Set(DISTRICTS.map((d) => d.id));

    for (const source of OFFICIAL_SOURCES) {
      expect(validateSourceRecord(source)).toEqual({ valid: true, errors: [] });
    }
    for (const district of DISTRICTS) {
      expect(validateDistrictRecord(district)).toEqual({ valid: true, errors: [] });
    }
    for (const service of SERVICE_DIRECTORY) {
      expect(validateServiceRecord(service, sourceIds, districtIds)).toEqual({
        valid: true,
        errors: [],
      });
    }
  });

  it('contains zero forbidden sensitive keys anywhere in catalog data', () => {
    expect(findForbiddenKeys(OFFICIAL_SOURCES)).toEqual([]);
    expect(findForbiddenKeys(DISTRICTS)).toEqual([]);
    expect(findForbiddenKeys(SERVICE_DIRECTORY)).toEqual([]);
  });

  it('only accepts official HTTPS .gov.in or .nic.in URLs', () => {
    expect(isOfficialGovHttpsUrl('https://nalsa.gov.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('http://nalsa.gov.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://user:pass@nalsa.gov.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://fake-gov.in.example.com/')).toBe(false);
    expect(isOfficialGovHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('detects sensitive identifiers without echoing their raw values', () => {
    const samples = [
      'Aadhaar 1234 5678 9012',
      'PAN ABCDE1234F',
      'Phone 9876543210',
      'Email person@example.org',
      'FIR/2026/98765',
      'JJB/2025/4421',
      'PRN/MH/99881',
      'OTP: 445566',
      'password=MySecretPass!',
      '18.5204, 73.8567',
      'data:image/png;base64,iVBORw0KGgo=',
    ];

    for (const sample of samples) {
      const scan = scanForSensitiveContent(sample);
      expect(scan.hasSensitiveData).toBe(true);
      const serializedIssues = JSON.stringify(scan.issues);
      expect(serializedIssues).not.toContain('9876543210');
      expect(serializedIssues).not.toContain('MySecretPass');
      expect(serializedIssues).not.toContain('1234 5678 9012');
    }
  });

  it('strips forbidden keys and redacts free text in export payloads', () => {
    const dirty = {
      ok: true,
      prisonerId: 'PRN-1122',
      aadhaarNumber: '123456789012',
      medicalHistory: 'private',
      note: '<script>alert(1)</script> Contact 9876543210 or FIR/2026/101',
    };
    const clean = sanitizeExportPayload(dirty);
    expect(clean.prisonerId).toBeUndefined();
    expect(clean.aadhaarNumber).toBeUndefined();
    expect(clean.medicalHistory).toBeUndefined();
    expect(clean.note).not.toContain('<script>');
    expect(clean.note).not.toContain('9876543210');
    expect(clean.note).not.toContain('FIR/2026/101');
    expect(sanitizeAndRedactText('safe public note')).toBe('safe public note');
  });

  it('enforces consent-gated local storage and full purge', () => {
    const store = createMemoryStorage();
    const denied = saveStateWithConsent(
      { consentGiven: false, privacyMode: 'session_only', currentDistrictId: 'pune-mh' },
      store,
    );
    expect(denied.saved).toBe(false);
    expect(store.size()).toBe(0);

    const saved = saveStateWithConsent(
      {
        consentGiven: true,
        privacyMode: 'consent_saved',
        homeDistrictId: 'pune-mh',
        currentDistrictId: 'bengaluru-urban-ka',
        prisonerId: 'MUST_NOT_SAVE',
      },
      store,
    );
    expect(saved.saved).toBe(true);
    expect(store.getItem(STORAGE_KEY)).not.toContain('MUST_NOT_SAVE');

    const loaded = loadSavedState(store);
    expect(loaded.persisted).toBe(true);
    expect(loaded.state.currentDistrictId).toBe('bengaluru-urban-ka');

    purgeSavedState(store);
    expect(store.size()).toBe(0);
    expect(loadSavedState(store).persisted).toBe(false);
  });

  it('safely ignores corrupted stored JSON', () => {
    const broken = {
      getItem: () => '{bad json',
      setItem: () => {},
      removeItem: () => {},
    };
    const res = loadSavedState(broken);
    expect(res.ok).toBe(false);
    expect(res.persisted).toBe(false);
  });
});
