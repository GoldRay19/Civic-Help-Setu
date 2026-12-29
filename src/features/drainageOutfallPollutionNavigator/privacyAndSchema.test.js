// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  escapeCsvCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  sanitizePlainLine,
  stripForbiddenKeys,
  validateMaskedReference,
} from './privacy.js';
import {
  diffIsoDays,
  isValidIsoDate,
  validateApproxCoords,
  validateCaseRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';

describe('privacy safeguards', () => {
  it('allows verified official HTTPS URLs and blocks unsafe/unlisted URLs', () => {
    expect(safeOfficialHttpsUrl('https://cpcb.gov.in/')).toBe('https://cpcb.gov.in/');
    expect(safeOfficialHttpsUrl('https://airquality.cpcb.gov.in/')).toBe(
      'https://airquality.cpcb.gov.in/',
    );
    expect(safeOfficialHttpsUrl('https://pgportal.gov.in/')).toBe('https://pgportal.gov.in/');
    expect(safeOfficialHttpsUrl('http://cpcb.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@cpcb.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://bit.ly/abc')).toBeNull();
    expect(safeOfficialHttpsUrl('https://127.0.0.1/status')).toBeNull();
    expect(safeOfficialHttpsUrl('https://localhost/status')).toBeNull();
    expect(safeOfficialHttpsUrl('https://evil.example.com/cpcb.gov.in')).toBeNull();
    expect(safeOfficialHttpsUrl('')).toBeNull();
  });

  it('redacts Aadhaar-like, PAN, email, UPI, phone, precise GPS, secret, bank, and labeled party names', () => {
    const sample =
      'Call 9876543210, email test@example.org, UPI abc@okaxis, Aadhaar 1234 5678 9012, PAN ABCDE1234F, GPS 18.52041, 73.85674, otp: 9988, IFSC SBIN0001234, complainant: Rohan Verma.';
    const res = redactSensitiveText(sample);
    expect(res.hadRedactions).toBe(true);
    expect(res.text).toContain('[REDACTED-PHONE]');
    expect(res.text).toContain('[REDACTED-EMAIL]');
    expect(res.text).toContain('[REDACTED-UPI]');
    expect(res.text).toContain('[REDACTED-AADHAAR]');
    expect(res.text).toContain('[REDACTED-PAN]');
    expect(res.text).toContain('[REDACTED-COORDS]');
    expect(res.text).toContain('[REDACTED-SECRET]');
    expect(res.text).toContain('[REDACTED-BANK]');
    expect(res.text).toContain('[REDACTED-PARTY]');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('Rohan Verma');
  });

  it('validates masked docket references and rejects raw PII or long unmasked numeric IDs', () => {
    expect(validateMaskedReference('').valid).toBe(true);
    expect(validateMaskedReference('SPCB-***42').valid).toBe(true);
    expect(validateMaskedReference('ULB-12345').warning).toMatch(/Replace middle digits/);
    expect(validateMaskedReference('12345678901').valid).toBe(false);
    expect(validateMaskedReference('9876543210').valid).toBe(false);
    expect(validateMaskedReference('user@example.com').valid).toBe(false);
    expect(validateMaskedReference('bad ref with spaces!').valid).toBe(false);
  });

  it('strips control characters and neutralizes spreadsheet formula injection (CWE-1236)', () => {
    expect(sanitizePlainLine('hello\u0000\u0007 world\tnow')).toBe('hello world now');
    expect(escapeCsvCell('=CMD|"/c calc"!A0')).toBe('"\'=CMD|""/c calc""!A0"');
    expect(escapeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(escapeCsvCell('-10')).toBe('"\'-10"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(escapeCsvCell('normal text')).toBe('"normal text"');
  });

  it('recursively strips forbidden export keys', () => {
    const cleaned = stripForbiddenKeys({
      id: 'case-1',
      phone: '9999999999',
      nested: { email: 'a@b.in', ok: true, overrideCode: 'secret' },
    });
    expect(cleaned).toEqual({ id: 'case-1', nested: { ok: true } });
  });
});

describe('schema validation', () => {
  it('validates strict ISO calendar dates without rollover', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(diffIsoDays('2026-12-20', '2026-12-29')).toBe(9);
  });

  it('caps optional approximate coordinates at 3 decimals within India bounds', () => {
    expect(validateApproxCoords('', '').valid).toBe(true);
    expect(validateApproxCoords('18.520', '73.856').valid).toBe(true);
    expect(validateApproxCoords('18.520', '').valid).toBe(false);
    expect(validateApproxCoords('18.5204', '73.856').valid).toBe(false);
    expect(validateApproxCoords('51.507', '-0.127').valid).toBe(false);
  });

  it('forbids claiming official submission or verification and rejects future dates', () => {
    const res = validateCaseRecord(
      {
        title: 'Test Culvert Outfall',
        stateCode: 'MH',
        localityLabel: 'Public Bridge East',
        issueCategory: 'polluted_outfall_discoloration',
        frequency: 'recurring_daily',
        serviceVariation: 'urban_municipal_corporation',
        observedDate: '2026-12-31',
        observationSummary: 'Discoloured discharge seen from footpath.',
        officiallySubmitted: true,
        officiallyVerified: true,
      },
      { referenceDate: '2026-12-29' },
    );
    expect(res.valid).toBe(false);
    expect(res.errors.observedDate).toMatch(/cannot be later/);
    expect(res.errors.officiallySubmitted).toMatch(/cannot be marked/);
    expect(res.errors.officiallyVerified).toMatch(/cannot mark/);
  });
});

describe('storage persistence and recovery', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('saves, loads, and clears local state cleanly', () => {
    const saved = saveNavigatorState({
      cases: [{ id: 'c1', title: 'Synthetic entry' }],
      completedStepIds: ['step-safe-doc'],
      selectedContext: { stateCode: 'KL' },
    });
    expect(saved.saved).toBe(true);

    const loaded = loadNavigatorState();
    expect(loaded.recoveredFromCorrupt).toBe(false);
    expect(loaded.state.cases).toHaveLength(1);
    expect(loaded.state.completedStepIds).toEqual(['step-safe-doc']);

    clearNavigatorState();
    expect(loadNavigatorState().state.cases).toEqual([]);
  });

  it('recovers cleanly from corrupted JSON payloads', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
    const loaded = loadNavigatorState();
    expect(loaded.recoveredFromCorrupt).toBe(true);
    expect(loaded.state.cases).toEqual([]);
  });
});
