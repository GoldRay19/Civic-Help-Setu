import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  validateMaskedIncidentRef,
} from './privacy.js';
import {
  validateIncidentEntrySchema,
  validateSourceRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  loadGuideState,
  purgeGuideState,
  resetGuideMemoryForTests,
  saveGuideState,
} from './storage.js';

describe('biomedicalWasteComplaintGuide privacy, schema & consent storage (#7822)', () => {
  const originalLocalStorage = globalThis.localStorage;

  function createMemoryStorage() {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
      clear: () => map.clear(),
    };
  }

  beforeEach(() => {
    resetGuideMemoryForTests();
    const store = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: store },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
      value: store,
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    resetGuideMemoryForTests();
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('validates every catalog source record strictly against schema and HTTPS allowlist', () => {
    for (const src of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(src);
      expect(check.valid, `${src.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('redacts patient IDs, ward/bed labels, bar-code manifests, PII, secrets, and high-precision GPS', () => {
    const raw = [
      'Patient: Ramesh Kumar',
      'UHID: HOSP-99881',
      'MRN: 445566',
      'Ward 4B Bed 12',
      'Manifest No: MAN-2026-0091',
      'Aadhaar 1234 5678 9012',
      'PAN ABCDE1234F',
      'Phone +91 9876543210',
      'Email test@example.com',
      'UPI user@okicici',
      'IFSC SBIN0001234',
      'OTP: 482910',
      'Coords 19.07609, 72.87742',
    ].join(' | ');

    const result = redactSensitiveText(raw);
    expect(result.redactedCount).toBeGreaterThanOrEqual(8);
    expect(result.sanitized).not.toContain('Ramesh Kumar');
    expect(result.sanitized).not.toContain('HOSP-99881');
    expect(result.sanitized).not.toContain('445566');
    expect(result.sanitized).not.toContain('MAN-2026-0091');
    expect(result.sanitized).not.toContain('1234 5678 9012');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('test@example.com');
    expect(result.sanitized).not.toContain('user@okicici');
    expect(result.sanitized).not.toContain('482910');
    expect(result.sanitized).not.toContain('19.07609');
  });

  it('allows only HTTPS official .gov.in/.nic.in URLs and blocks unsafe schemes/hosts', () => {
    expect(safeOfficialHttpsUrl('https://cpcb.nic.in/')).toBe('https://cpcb.nic.in/');
    expect(safeOfficialHttpsUrl('https://www.mpcb.gov.in/')).toBe('https://www.mpcb.gov.in/');
    expect(safeOfficialHttpsUrl('http://cpcb.nic.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@cpcb.nic.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://localhost/admin')).toBeNull();
    expect(safeOfficialHttpsUrl('https://127.0.0.1/test')).toBeNull();
    expect(safeOfficialHttpsUrl('https://bit.ly/bmw-link')).toBeNull();
    expect(safeOfficialHttpsUrl('https://random-blog.example.com/')).toBeNull();
  });

  it('rejects unmasked phones, Aadhaar, PAN, and patient tags in incident refs', () => {
    expect(validateMaskedIncidentRef('BMW-MH-2026-014').valid).toBe(true);
    expect(validateMaskedIncidentRef('9876543210').valid).toBe(false);
    expect(validateMaskedIncidentRef('1234-5678-9012').valid).toBe(false);
    expect(validateMaskedIncidentRef('ABCDE1234F').valid).toBe(false);
    expect(validateMaskedIncidentRef('UHID-9988').valid).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula injection (CWE-1236)', () => {
    expect(neutralizeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(neutralizeCsvCell('+cmd|calc')).toBe(`"'+cmd|calc"`);
    expect(neutralizeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(neutralizeCsvCell('Safe text')).toBe('"Safe text"');
  });

  it('rejects disallowed upload keys and premature officiallyConfirmed flags in schema', () => {
    const check = validateIncidentEntrySchema({
      maskedRef: 'BMW-MH-2026-001',
      stateCode: 'MH',
      incidentTypeId: 'mixing_municipal_garbage',
      facilityTypeId: 'offsite_unknown_dump',
      statusId: 'preparing_notes',
      observedDate: '2026-12-22',
      followUpDate: '2026-12-20',
      shortSummary: 'Open bags beside municipal bin',
      attachment: 'photo.jpg',
      officiallyConfirmed: true,
    });
    expect(check.valid).toBe(false);
    expect(check.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('enforces consent-gated localStorage, recovers from corrupt JSON, and wipes cleanly', () => {
    const sampleEntry = {
      id: 'bmw-1',
      maskedRef: 'BMW-MH-2026-001',
      stateCode: 'MH',
      incidentTypeId: 'mixing_municipal_garbage',
      facilityTypeId: 'offsite_unknown_dump',
      statusId: 'preparing_notes',
      observedDate: '2026-12-22',
      followUpDate: '',
      districtLabel: 'Ward 5',
      shortSummary: 'Yellow bags placed near open street bin',
      redactedNotes: '',
      provenance: 'user_entered',
      isIllustrativeSample: false,
      officiallyConfirmed: false,
    };

    // Without consent: ZERO writes to localStorage.
    const noConsent = saveGuideState({
      consentGranted: false,
      entries: [sampleEntry],
      checkedEvidence: ['ev-safety-distance'],
    });
    expect(noConsent.persisted).toBe(false);
    expect(globalThis.window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    // With consent: persists to localStorage.
    const withConsent = saveGuideState({
      consentGranted: true,
      entries: [sampleEntry],
      checkedEvidence: ['ev-safety-distance'],
    });
    expect(withConsent.persisted).toBe(true);
    expect(globalThis.window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    // Purge wipes localStorage completely.
    const wiped = purgeGuideState();
    expect(wiped.consentGranted).toBe(false);
    expect(globalThis.window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    // Corrupt payload recovers safely.
    globalThis.window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
    const recovered = loadGuideState();
    expect(recovered.entries).toEqual([]);
    expect(recovered.consentGranted).toBe(false);
  });
});
