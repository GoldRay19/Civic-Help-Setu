import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  isValidIsoDate,
  isOfficialHttpsUrl,
  validateSourceRecord,
  validateGuideState,
  validateCorrectionInput,
} from './schema.js';
import {
  redactSensitiveText,
  containsSensitiveData,
  stripDisallowedKeys,
  sanitizeExportUrl,
  csvSafeCell,
} from './privacy.js';
import {
  STORAGE_KEY,
  saveGuideState,
  loadGuideState,
  clearGuideState,
} from './storage.js';

describe('schema validation', () => {
  it('validates calendar-accurate ISO dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });

  it('enforces official HTTPS government URLs and rejects unsafe/spoofed URLs', () => {
    expect(isOfficialHttpsUrl('https://www.upsc.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://kpsc.kar.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('http://www.upsc.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@upsc.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://upsc.gov.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/recruitment')).toBe(false);
  });

  it('validates every record in OFFICIAL_SOURCES', () => {
    for (const src of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(src);
      expect(result, `${src.id}: ${result.errors.join(', ')}`).toEqual({
        valid: true,
        errors: [],
      });
    }
  });

  it('normalizes invalid guide state safely', () => {
    const clean = validateGuideState({
      stateId: 'nonexistent',
      tierId: 'invalid',
      areaType: 'space',
      checkedDocIds: ['doc_class10_dob', 'bad_key', 123],
    });
    expect(clean.stateId).toBe('maharashtra');
    expect(clean.tierId).toBe('central');
    expect(clean.areaType).toBe('urban');
    expect(clean.checkedDocIds).toEqual(['doc_class10_dob']);
  });

  it('validates correction input constraints', () => {
    const invalid = validateCorrectionInput({
      issueType: 'bad',
      affectedScope: 'x',
      sourceUrl: 'https://evil.example/',
      summary: 'too short',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(4);
  });
});

describe('privacy & data minimization', () => {
  it('redacts recruitment IDs, Aadhaar, PAN, phone, email, OTP, bank, IFSC, UPI, DOB, and names', () => {
    const raw =
      'Candidate Name: Asha Verma, DOB: 1998-05-14, ROLL-12345678, OTR998877, 1234 5678 9012, ABCDE1234F, 9876543210, asha@example.com, OTP: 445566, IFSC SBIN0001234, 12345678901234, user@okaxis';
    const clean = redactSensitiveText(raw);
    expect(containsSensitiveData(raw)).toBe(true);
    expect(clean).not.toContain('Asha Verma');
    expect(clean).not.toContain('1998-05-14');
    expect(clean).not.toContain('ROLL-12345678');
    expect(clean).not.toContain('OTR998877');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('asha@example.com');
    expect(clean).not.toContain('445566');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('12345678901234');
    expect(clean).not.toContain('user@okaxis');

    // Plain prose must not trigger false-positive redaction or blocking
    expect(containsSensitiveData('SSC regional DV checklist notice updated for app portal')).toBe(false);
    expect(redactSensitiveText('Review the DV checklist and reg rules')).toBe('Review the DV checklist and reg rules');
  });

  it('recursively strips disallowed upload, credential, biometric, and ID keys', () => {
    const dirty = {
      stateId: 'maharashtra',
      rollNumber: '999999',
      aadhaar: '123456789012',
      upload: { filename: 'cert.pdf' },
      nested: {
        password: 'secret',
        dob: '2000-01-01',
        keep: 'safe note',
      },
    };
    const stripped = stripDisallowedKeys(dirty);
    expect(stripped).toEqual({
      stateId: 'maharashtra',
      nested: { keep: 'safe note' },
    });
  });

  it('strips URL queries/fragments and neutralizes CSV formulas (CWE-1236)', () => {
    expect(sanitizeExportUrl('https://ssc.gov.in/notice?id=123#top')).toBe('https://ssc.gov.in/notice');
    expect(sanitizeExportUrl('javascript:alert(1)')).toBe('');
    expect(csvSafeCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(csvSafeCell('+1+1')).toBe('"\'+1+1"');
    expect(csvSafeCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
  });
});

describe('consent-gated storage', () => {
  beforeEach(() => {
    clearGuideState();
  });

  it('writes zero bytes without consent and wipes on withdrawal', () => {
    const store = new Map();
    const mockLS = {
      getItem: vi.fn((k) => store.get(k) ?? null),
      setItem: vi.fn((k, v) => store.set(k, v)),
      removeItem: vi.fn((k) => store.delete(k)),
    };
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: mockLS },
      configurable: true,
    });

    const denied = saveGuideState({ stateId: 'karnataka' }, false);
    expect(denied.saved).toBe(false);
    expect(mockLS.setItem).not.toHaveBeenCalled();

    const allowed = saveGuideState({ stateId: 'karnataka', aadhaar: '123456789012' }, true);
    expect(allowed.saved).toBe(true);
    expect(store.has(STORAGE_KEY)).toBe(true);
    expect(store.get(STORAGE_KEY)).not.toContain('123456789012');

    const loaded = loadGuideState();
    expect(loaded.consentGiven).toBe(true);
    expect(loaded.state.stateId).toBe('karnataka');

    clearGuideState();
    expect(store.has(STORAGE_KEY)).toBe(false);
    delete globalThis.window;
  });

  it('falls back safely to memory when localStorage throws', () => {
    const throwingLS = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: throwingLS },
      configurable: true,
    });

    const saved = saveGuideState({ stateId: 'tamil_nadu' }, true);
    expect(saved).toEqual({ saved: true, mode: 'memory' });
    const loaded = loadGuideState();
    expect(loaded.consentGiven).toBe(true);
    expect(loaded.state.stateId).toBe('tamil_nadu');
    clearGuideState();
    delete globalThis.window;
  });
});
