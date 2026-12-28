import { describe, expect, it } from 'vitest';
import { ILLUSTRATIVE_SAMPLES, OFFICIAL_SOURCES } from './catalog.js';
import {
  isOfficialReplacementUrlValid,
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  scanSensitiveText,
  validateMaskedAwardReference,
} from './privacy.js';
import {
  isValidIsoDate,
  validateQueryEntry,
  validateSourceRecord,
} from './schema.js';

describe('schema validation', () => {
  it('validates every official source record in catalog', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join(', ')}`).toBe(true);
      expect(safeHttpsUrl(source.sourceUrl), `Unsafe URL in ${source.id}`).toBeTruthy();
    }
  });

  it('rejects invalid ISO dates and officiallyConfirmed=true local entries', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);

    const badEntry = {
      ...ILLUSTRATIVE_SAMPLES[0],
      officiallyConfirmed: true,
    };
    const result = validateQueryEntry(badEntry);
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toContain('official confirmation');
  });

  it('validates illustrative sample entries cleanly', () => {
    for (const sample of ILLUSTRATIVE_SAMPLES) {
      expect(validateQueryEntry(sample).valid).toBe(true);
      expect(sample.provenance).toBe('illustrative_sample');
      expect(sample.officiallyConfirmed).toBe(false);
    }
  });
});

describe('privacy, URL allowlist, and CSV neutralization', () => {
  it('accepts only allowlisted HTTPS government URLs', () => {
    expect(safeHttpsUrl('https://eprocure.gov.in/cppp/')).toBe('https://eprocure.gov.in/cppp/');
    expect(safeHttpsUrl('https://sub.gem.gov.in/orders')).toBe('https://sub.gem.gov.in/orders');
    expect(safeHttpsUrl('http://eprocure.gov.in/cppp/')).toBeNull();
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpsUrl('https://user:pass@eprocure.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://localhost/tender')).toBeNull();
    expect(safeHttpsUrl('https://127.0.0.1/tender')).toBeNull();
    expect(safeHttpsUrl('https://bit.ly/fake-gov')).toBeNull();
    expect(safeHttpsUrl('https://eprocure.gov.in.evil.example/')).toBeNull();
  });

  it('validates replacement URLs for correction reports strictly', () => {
    expect(isOfficialReplacementUrlValid('')).toBe(true);
    expect(isOfficialReplacementUrlValid('https://eprocure.gov.in/new')).toBe(true);
    expect(isOfficialReplacementUrlValid('https://etender.up.nic.in/new')).toBe(true);
    expect(isOfficialReplacementUrlValid('http://eprocure.gov.in/new')).toBe(false);
    expect(isOfficialReplacementUrlValid('https://evil.example/portal')).toBe(false);
  });

  it('detects and redacts Aadhaar, PAN, email, UPI, phone, IFSC, bank, secret, GPS, and labeled names', () => {
    const raw =
      'Aadhaar 2345 6789 0123, PAN ABCDE1234F, email user@example.org, UPI rahul@oksbi, phone +91 9876543210, IFSC SBIN0001234, acct 123456789012, otp: 998877, gps 18.52043, 73.85674, contractor: Rajesh Kumar';
    const findings = scanSensitiveText(raw);
    const keys = findings.map((f) => f.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        'aadhaar',
        'pan',
        'email',
        'upi',
        'phone',
        'ifsc',
        'bank_account',
        'credential',
        'gps',
        'labeled_person',
      ]),
    );

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('rahul@oksbi');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('998877');
    expect(redacted).not.toContain('18.52043, 73.85674');
    expect(redacted).not.toContain('Rajesh Kumar');
  });

  it('validates masked award references and rejects raw PII digits', () => {
    expect(validateMaskedAwardReference('AOC-WARD12-XXXX').valid).toBe(true);
    expect(validateMaskedAwardReference('ab').valid).toBe(false);
    expect(validateMaskedAwardReference('9876543210').valid).toBe(false);
    expect(validateMaskedAwardReference('TENDER-ABCDE1234F').valid).toBe(false);
    expect(validateMaskedAwardReference('REF<script>').valid).toBe(false);
  });

  it('neutralizes CSV formula prefixes (CWE-1236)', () => {
    expect(neutralizeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(neutralizeCsvCell('+cmd')).toBe(`"'+cmd"`);
    expect(neutralizeCsvCell('-10')).toBe(`"'-10"`);
    expect(neutralizeCsvCell('@alert')).toBe(`"'@alert"`);
    expect(neutralizeCsvCell('normal "quoted" text')).toBe(`"normal ""quoted"" text"`);
  });
});
