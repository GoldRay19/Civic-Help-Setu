import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import { escapeCsvCell, redactNavigatorText, safeOfficialHttpsUrl } from './privacy.js';
import {
  isValidIsoDate,
  validateGapReportDraft,
  validateNavigatorInput,
  validateSourceRecord,
} from './schema.js';
import { clearNavigatorState, loadNavigatorState, saveNavigatorState } from './storage.js';

describe('privacy helpers', () => {
  it('redacts Aadhaar, phone, email, UDID, OTP, IFSC, UPI, and certificate IDs', () => {
    const input =
      'Call 9876543210 mail user@example.org Aadhaar 2345 6789 0123 UDID: MH0123456789012345 OTP 482910 IFSC SBIN0001234 raj@okaxis cert: CERT-998877';
    const out = redactNavigatorText(input);
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('user@example.org');
    expect(out).not.toContain('2345 6789 0123');
    expect(out).not.toContain('MH0123456789012345');
    expect(out).not.toContain('482910');
    expect(out).not.toContain('SBIN0001234');
    expect(out).not.toContain('raj@okaxis');
    expect(out).not.toContain('CERT-998877');
  });

  it('strips HTML tags from plain text', () => {
    expect(redactNavigatorText('<script>alert(1)</script>Safe text')).toBe('Safe text');
  });

  it('allows only https URLs and rejects http/javascript/data', () => {
    expect(safeOfficialHttpsUrl('https://www.swavlambancard.gov.in/?token=abc', { stripQuery: true })).toBe(
      'https://www.swavlambancard.gov.in/',
    );
    expect(safeOfficialHttpsUrl('http://example.com')).toBe('');
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialHttpsUrl('data:text/html,hi')).toBe('');
  });

  it('neutralizes CSV formula injection prefixes', () => {
    expect(escapeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('-1+2')).toBe('"\'-1+2"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
  });
});

describe('schema validation', () => {
  it('validates real ISO calendar dates accurately', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('validates every catalog source record', () => {
    for (const src of OFFICIAL_SOURCES) {
      const res = validateSourceRecord(src);
      expect(res.valid, `Source ${src.id}: ${res.errors.join(', ')}`).toBe(true);
    }
  });

  it('rejects invalid navigator input combinations', () => {
    const res = validateNavigatorInput({
      journey: 'cross_state_move',
      originStateCode: 'MH',
      destinationStateCode: 'MH',
      rejectionDate: 'bad-date',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.destinationStateCode).toBeTruthy();

    const appeal = validateNavigatorInput({
      journey: 'appeal_rejection',
      originStateCode: 'KA',
      rejectionDate: '2026-02-30',
    });
    expect(appeal.valid).toBe(false);
    expect(appeal.errors.rejectionDate).toBeTruthy();
  });

  it('validates gap-report drafts strictly', () => {
    const bad = validateGapReportDraft({
      topic: 'ab',
      stateCode: '',
      issueType: 'unknown',
      officialUrl: 'http://insecure.example.com',
      details: 'too short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.topic).toBeTruthy();
    expect(bad.errors.officialUrl).toBeTruthy();
    expect(bad.errors.details).toBeTruthy();

    const good = validateGapReportDraft({
      topic: 'Swavlamban link change',
      stateCode: 'CENTRAL',
      issueType: 'broken_link',
      officialUrl: 'https://www.swavlambancard.gov.in/',
      details: 'The circular section moved to a different submenu on the official portal.',
    });
    expect(good.valid).toBe(true);
  });
});

describe('storage persistence & sanitization', () => {
  beforeEach(() => {
    clearNavigatorState();
  });

  it('saves and loads only allow-listed non-sensitive fields', () => {
    const save = saveNavigatorState({
      journey: 'renewal',
      originStateCode: 'TN',
      aadhaar: '123456789012',
      diagnosis: 'should never persist',
      checkedItems: { rn_expiry: true, 'bad id!': true },
    });
    expect(save.ok).toBe(true);
    const loaded = loadNavigatorState();
    expect(loaded.journey).toBe('renewal');
    expect(loaded.originStateCode).toBe('TN');
    expect(loaded.aadhaar).toBeUndefined();
    expect(loaded.diagnosis).toBeUndefined();
    expect(loaded.checkedItems).toEqual({ rn_expiry: true });
  });
});
