import { describe, expect, it } from 'vitest';
import { ALLOWED_OFFICIAL_HOSTS, ILLUSTRATIVE_SAMPLES, OFFICIAL_SOURCES } from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizePlainLine,
  scanSensitiveText,
  validateMaskedReference,
} from './privacy.js';
import { isIsoDate, validateLocalNoteSchema, validateSourceMetadata } from './schema.js';

describe('schema & official source metadata (#6953)', () => {
  it('validates every official source carries authority, URL, tier, geography, ruleVersion, and date format', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceMetadata(source);
      expect(result.valid, `${source.id}: ${result.errors.join(', ')}`).toBe(true);
      expect(safeHttpsUrl(source.sourceUrl, ALLOWED_OFFICIAL_HOSTS)).toBeTruthy();
    }
  });

  it('rejects malformed source metadata and invalid calendar dates', () => {
    expect(isIsoDate('2026-12-28')).toBe(true);
    expect(isIsoDate('2026-02-31')).toBe(false);
    expect(isIsoDate('28-12-2026')).toBe(false);

    const bad = validateSourceMetadata({ id: 'x', tier: 'invalid', lastVerifiedDate: 'bad' });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(2);
  });

  it('ensures all illustrative samples are flagged as fictional and unconfirmed', () => {
    for (const sample of ILLUSTRATIVE_SAMPLES) {
      expect(sample.isIllustrativeSample).toBe(true);
      expect(sample.officiallyConfirmed).toBe(false);
      expect(sample.provenance).toBe('illustrative_sample');
      expect(validateLocalNoteSchema(sample).valid).toBe(true);
    }
  });
});

describe('privacy safeguards (#6953)', () => {
  it('allows only allowlisted HTTPS URLs and blocks unsafe schemes, credentials, IPs, and shorteners', () => {
    expect(safeHttpsUrl('https://pgportal.gov.in/home', ALLOWED_OFFICIAL_HOSTS)).toBe(
      'https://pgportal.gov.in/home',
    );
    expect(safeHttpsUrl('http://pgportal.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('javascript:alert(1)', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('https://user:pass@pgportal.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('https://127.0.0.1/status', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('https://localhost:3000/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('https://bit.ly/abc123', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeHttpsUrl('https://evil.example.com/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
  });

  it('detects and redacts Aadhaar, PAN, email, UPI, phone, GPS, secrets, bank tokens, and private party names', () => {
    const raw =
      'owner: Demo Person, complainant: Sample Citizen, phone 9876543210, email test@example.org, ' +
      'upi demo@okaxis, aadhaar 2345 6789 0123, pan ABCDE1234F, coords 18.52043, 73.85674, ' +
      'otp=445566, ifsc:SBIN0001234.';
    const scan = scanSensitiveText(raw);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.flags.length).toBeGreaterThanOrEqual(8);

    const { sanitized, redacted } = redactSensitiveText(raw);
    expect(redacted).toBe(true);
    expect(sanitized).not.toContain('Demo Person');
    expect(sanitized).not.toContain('Sample Citizen');
    expect(sanitized).not.toContain('9876543210');
    expect(sanitized).not.toContain('test@example.org');
    expect(sanitized).not.toContain('demo@okaxis');
    expect(sanitized).not.toContain('2345 6789 0123');
    expect(sanitized).not.toContain('ABCDE1234F');
    expect(sanitized).not.toContain('18.52043');
    expect(sanitized).not.toContain('445566');
    expect(sanitized).not.toContain('SBIN0001234');
  });

  it('accepts masked references and rejects raw IDs or long unmasked digit sequences', () => {
    expect(validateMaskedReference('REV-****-401').valid).toBe(true);
    expect(validateMaskedReference('').valid).toBe(false);
    expect(validateMaskedReference('1234 5678 9012').valid).toBe(false);
    expect(validateMaskedReference('DOCKET123456789').valid).toBe(false);
    expect(validateMaskedReference('REV<script>').valid).toBe(false);
  });

  it('neutralizes CSV spreadsheet formulas (CWE-1236) and strips control characters', () => {
    expect(neutralizeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    expect(neutralizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(neutralizeCsvCell('He said "ok"')).toBe('"He said ""ok"""');
    expect(sanitizePlainLine('hello\u0000\n\tworld')).toBe('hello world');
  });
});
