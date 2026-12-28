import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  inspectAndRedactText,
  validateMaskedReference,
  validateOfficialUrl,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearReferenceEntries,
  loadReferenceEntries,
  saveReferenceEntries,
} from './storage.js';

describe('validateOfficialUrl', () => {
  it('accepts allowlisted official HTTPS .gov.in/.nic.in URLs', () => {
    const res = validateOfficialUrl('https://cpcb.gov.in/spcbs-pccs', {
      allowIllustrative: false,
    });
    expect(res.valid).toBe(true);
    expect(res.hostKind).toBe('official_gov');
  });

  it('flags illustrative placeholder URLs separately and blocks them when disallowed', () => {
    const allowed = validateOfficialUrl('https://example.gov.in/sample/notice.pdf', {
      allowIllustrative: true,
    });
    expect(allowed.valid).toBe(true);
    expect(allowed.hostKind).toBe('illustrative_placeholder');

    const disallowed = validateOfficialUrl('https://example.gov.in/sample/notice.pdf', {
      allowIllustrative: false,
    });
    expect(disallowed.valid).toBe(false);
    expect(disallowed.reason).toBe('placeholder_disallowed');
  });

  it('rejects HTTP, javascript:, embedded credentials, IP literals, shorteners, and unknown hosts', () => {
    expect(validateOfficialUrl('http://cpcb.gov.in/').reason).toBe('non_https');
    expect(validateOfficialUrl('javascript:alert(1)').reason).toBe('non_https');
    expect(validateOfficialUrl('https://user:pass@cpcb.gov.in/').reason).toBe(
      'embedded_credentials'
    );
    expect(validateOfficialUrl('https://127.0.0.1/status').reason).toBe('ip_or_local_host');
    expect(validateOfficialUrl('https://bit.ly/cremation').reason).toBe('url_shortener');
    expect(validateOfficialUrl('https://unknown-example.org/doc').reason).toBe('unlisted_host');
  });
});

describe('inspectAndRedactText', () => {
  it('redacts Aadhaar, PAN, phone, email, UPI, IFSC, secrets, GPS, and labeled names', () => {
    const input =
      'deceased: Ramesh Kumar, phone 9876543210, email test@example.com, id 1234 5678 9012, pan ABCDE1234F, upi user@okaxis, ifsc SBIN0001234, otp: 998811, gps 18.52043, 73.85674';
    const result = inspectAndRedactText(input);
    expect(result.hasRedactions).toBe(true);
    expect(result.sanitized).not.toContain('Ramesh Kumar');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('test@example.com');
    expect(result.sanitized).not.toContain('1234 5678 9012');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('user@okaxis');
    expect(result.sanitized).not.toContain('SBIN0001234');
    expect(result.sanitized).not.toContain('998811');
    expect(result.sanitized).not.toContain('18.52043');
    expect(result.sanitized).toContain('[REDACTED-NAME]');
    expect(result.sanitized).toContain('[REDACTED-PHONE]');
    expect(result.sanitized).toContain('[REDACTED-EMAIL]');
    expect(result.sanitized).toContain('[REDACTED-ID]');
    expect(result.sanitized).toContain('[REDACTED-PAN]');
    expect(result.sanitized).toContain('[REDACTED-UPI]');
    expect(result.sanitized).toContain('[REDACTED-IFSC]');
    expect(result.sanitized).toContain('[REDACTED-SECRET]');
    expect(result.sanitized).toContain('[REDACTED-GPS]');
  });

  it('leaves neutral factual text untouched', () => {
    const result = inspectAndRedactText('Checked quarterly stack monitoring PDF on board.');
    expect(result.hasRedactions).toBe(false);
    expect(result.sanitized).toBe('Checked quarterly stack monitoring PDF on board.');
  });
});

describe('validateMaskedReference', () => {
  it('accepts properly masked references and normalizes uppercase', () => {
    const res = validateMaskedReference('mpcb-****-402');
    expect(res.valid).toBe(true);
    expect(res.normalized).toBe('MPCB-****-402');
  });

  it('rejects unmasked references, long digit runs, and embedded PII', () => {
    expect(validateMaskedReference('MPCB-12345').valid).toBe(false);
    expect(validateMaskedReference('MPCB-****-12345678').valid).toBe(false);
    expect(validateMaskedReference('9876543210-***').valid).toBe(false);
    expect(validateMaskedReference('').valid).toBe(false);
  });
});

describe('escapeCsvCell', () => {
  it('neutralizes formula injection prefixes (CWE-1236) and escapes quotes', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(escapeCsvCell('+cmd')).toBe(`"'+cmd"`);
    expect(escapeCsvCell('-1+1')).toBe(`"'-1+1"`);
    expect(escapeCsvCell('@evil')).toBe(`"'@evil"`);
    expect(escapeCsvCell('hello "world"')).toBe(`"hello ""world"""`);
  });
});

describe('storage fallback and corrupt-payload recovery', () => {
  it('saves, loads, clears, and recovers safely from corrupt localStorage JSON', () => {
    clearReferenceEntries();
    saveReferenceEntries([
      { id: 'local-1', maskedReference: 'MPCB-****-101', facilityName: 'Sample' },
    ]);
    expect(loadReferenceEntries()).toHaveLength(1);

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
      expect(loadReferenceEntries()).toEqual([]);
    }

    clearReferenceEntries();
    expect(loadReferenceEntries()).toEqual([]);
  });
});
