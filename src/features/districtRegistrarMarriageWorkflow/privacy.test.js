import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ALLOWED_OFFICIAL_HOSTS, SAMPLE_CASES } from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  scanSensitiveText,
  validateMaskedReference,
} from './privacy.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
  STORAGE_KEY,
} from './storage.js';

function createMemoryLocalStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

let originalWindow;

beforeEach(() => {
  originalWindow = globalThis.window;
  globalThis.window = { localStorage: createMemoryLocalStorage() };
  clearTrackerState();
});

afterEach(() => {
  clearTrackerState();
  if (originalWindow === undefined) {
    delete globalThis.window;
  } else {
    globalThis.window = originalWindow;
  }
});

describe('districtRegistrarMarriageWorkflow privacy & storage', () => {
  it('allows only allowlisted HTTPS official hosts and blocks unsafe URLs', () => {
    expect(safeHttpsUrl('https://tnreginet.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBe(
      'https://tnreginet.gov.in/',
    );
    expect(safeHttpsUrl('http://tnreginet.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('javascript:alert(1)', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('https://user:pass@tnreginet.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('https://127.0.0.1/status', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('https://bit.ly/fake-gov', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('https://not-official.example.com/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
  });

  it('detects and redacts Aadhaar, PAN, passport, phone, email, OTP, bank, and labeled party names', () => {
    const raw =
      'Bride: Sample Name, Aadhaar 1234 5678 9012, PAN ABCDE1234F, Passport A1234567, email user@example.com, phone +91 98765 43210, otp=123456, IFSC SBIN0001234';
    const flags = scanSensitiveText(raw);
    expect(flags.length).toBeGreaterThanOrEqual(6);

    const { sanitized, wasRedacted } = redactSensitiveText(raw);
    expect(wasRedacted).toBe(true);
    expect(sanitized).toContain('[REDACTED-PARTY-NAME]');
    expect(sanitized).toContain('[REDACTED-AADHAAR]');
    expect(sanitized).toContain('[REDACTED-PAN]');
    expect(sanitized).toContain('[REDACTED-PASSPORT]');
    expect(sanitized).toContain('[REDACTED-EMAIL]');
    expect(sanitized).toContain('[REDACTED-PHONE]');
    expect(sanitized).toContain('[REDACTED-SECRET]');
    expect(sanitized).toContain('[REDACTED-BANK]');
    expect(sanitized).not.toContain('98765');
  });

  it('enforces masked references and blocks raw unmasked IDs', () => {
    expect(validateMaskedReference('DL-****-412').valid).toBe(true);
    expect(validateMaskedReference('').valid).toBe(false);
    expect(validateMaskedReference('123456789012').valid).toBe(false);
    expect(validateMaskedReference('DL-2026-412').valid).toBe(false);
    expect(validateMaskedReference('DL-****-123456').valid).toBe(false);
    expect(validateMaskedReference('DL **** @#').valid).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula injection characters', () => {
    expect(neutralizeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(neutralizeCsvCell('+cmd')).toBe('"\'+cmd"');
    expect(neutralizeCsvCell('-10')).toBe('"\'-10"');
    expect(neutralizeCsvCell('@test')).toBe('"\'@test"');
    expect(neutralizeCsvCell('plain "text"')).toBe('"plain ""text"""');
  });

  it('recovers cleanly from corrupt or wrong-version localStorage payloads', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    expect(loadTrackerState().recoveredFromCorruption).toBe(true);

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 99, entries: [] }));
    expect(loadTrackerState().recoveredFromCorruption).toBe(true);

    saveTrackerState({
      entries: SAMPLE_CASES,
      checklistDone: { 'correction:doc-original-cert': true },
    });
    const loaded = loadTrackerState();
    expect(loaded.recoveredFromCorruption).toBe(false);
    expect(loaded.entries).toHaveLength(SAMPLE_CASES.length);
    expect(loaded.entries[0].officiallyConfirmed).toBe(false);
    expect(loaded.checklistDone['correction:doc-original-cert']).toBe(true);
  });

  it('falls back cleanly to in-memory storage when window is absent (SSR)', () => {
    delete globalThis.window;
    const saved = saveTrackerState({ entries: SAMPLE_CASES, checklistDone: {} });
    expect(saved.usedFallbackStorage).toBe(true);
    const loaded = loadTrackerState();
    expect(loaded.usedFallbackStorage).toBe(true);
    expect(loaded.entries).toHaveLength(SAMPLE_CASES.length);
  });
});
