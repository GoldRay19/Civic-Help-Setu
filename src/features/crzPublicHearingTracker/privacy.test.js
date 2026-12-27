import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  isAllowedHost,
  sanitizeRecordForExport,
  scanPersonalNoteForSensitiveData,
  validateOfficialSourceUrl,
} from './privacy.js';

describe('privacy safeguards', () => {
  it('accepts allowlisted official HTTPS authority domains and rejects untrusted hosts', () => {
    expect(isAllowedHost('mczma.gov.in')).toBe(true);
    expect(isAllowedHost('www.keralaczma.gov.in')).toBe(true);
    expect(isAllowedHost('evil.example.org')).toBe(false);
    expect(isAllowedHost('crz-demo.gov.example', { allowDemoExample: false })).toBe(false);
    expect(isAllowedHost('crz-demo.gov.example', { allowDemoExample: true })).toBe(true);
  });

  it('rejects non-HTTPS, credentialed, malformed, and javascript URLs', () => {
    expect(validateOfficialSourceUrl('http://mczma.gov.in/notice.pdf').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://user:pass@mczma.gov.in/notice.pdf').valid).toBe(false);
    expect(validateOfficialSourceUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialSourceUrl('not a url').valid).toBe(false);
    expect(validateOfficialSourceUrl('').valid).toBe(false);

    const valid = validateOfficialSourceUrl('https://egazette.gov.in/WriteReadData/2022/240560.pdf');
    expect(valid.valid).toBe(true);
    expect(valid.isDemoHost).toBe(false);
  });

  it('detects emails, phone numbers, Aadhaar-like numbers, PAN numbers, and precise GPS', () => {
    const clean = scanPersonalNoteForSensitiveData('Request publication of missing Annexure C before the hearing.');
    expect(clean.hasSensitiveData).toBe(false);

    const risky = scanPersonalNoteForSensitiveData(
      'Contact citizen@example.com or +91 98765 43210, ID 1234 5678 9012, ABCDE1234F, 16.99421, 73.28561'
    );
    expect(risky.hasSensitiveData).toBe(true);
    expect(risky.hasHighRiskData).toBe(true);
    const types = risky.findings.map((f) => f.type);
    expect(types).toContain('email');
    expect(types).toContain('phone');
    expect(types).toContain('aadhaar_like');
    expect(types).toContain('pan_like');
    expect(types).toContain('precise_gps');
  });

  it('strips restricted personal/sensitive keys recursively during export sanitization', () => {
    const input = {
      id: 'n1',
      personalPhone: '9876543210',
      aadhaar: '111122223333',
      nested: {
        exactGps: '16.99,73.28',
        safeLabel: 'Public harbour jetty',
      },
    };
    const sanitized = sanitizeRecordForExport(input);
    expect(sanitized).toEqual({
      id: 'n1',
      nested: { safeLabel: 'Public harbour jetty' },
    });
  });

  it('neutralizes CSV formula injection and escapes quotes/commas', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(escapeCsvCell('-1+2')).toBe("'-1+2");
    expect(escapeCsvCell('@evil')).toBe("'@evil");
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell(null)).toBe('');
  });
});
