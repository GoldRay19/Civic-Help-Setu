import { describe, it, expect } from 'vitest';
import {
  buildCsvDocument,
  escapeCsvCell,
  redactSensitiveText,
  sanitizeExternalUrl,
  stripProtectedFields,
} from './privacy.js';

describe('publicWorksQualityPortal privacy & sanitization (#6228)', () => {
  it('allows only http and https URLs and rejects unsafe schemes', () => {
    expect(sanitizeExternalUrl('https://pwd.maharashtra.gov.in/')).toBe(
      'https://pwd.maharashtra.gov.in/'
    );
    expect(sanitizeExternalUrl('http://example.gov.in/notice')).toBe(
      'http://example.gov.in/notice'
    );
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalUrl('not a valid url')).toBeNull();
    expect(sanitizeExternalUrl('')).toBeNull();
    expect(sanitizeExternalUrl(null)).toBeNull();
  });

  it('redacts emails, Indian phone numbers, Aadhaar, PAN, IFSC, and bank account patterns', () => {
    const raw =
      'Reach me at officer.name@example.org or +91 98765 43210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, A/C No: 123456789012.';
    const { redacted, findings, hasRedactions } = redactSensitiveText(raw);

    expect(hasRedactions).toBe(true);
    expect(redacted).toContain('[REDACTED_EMAIL]');
    expect(redacted).toContain('[REDACTED_PHONE]');
    expect(redacted).toContain('[REDACTED_AADHAAR]');
    expect(redacted).toContain('[REDACTED_PAN]');
    expect(redacted).toContain('[REDACTED_IFSC]');
    expect(redacted).toContain('[REDACTED_ACCOUNT]');
    expect(redacted).not.toContain('officer.name@example.org');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(findings.length).toBe(6);
  });

  it('recursively strips protected procurement and personal keys without mutating input', () => {
    const rawRecord = {
      id: 'RPT-TEST-1',
      contractRef: 'PWD/2026/01',
      bidBreakdown: { earthwork: 500000 },
      unitRates: [120, 450],
      bankGuaranteeRef: 'BG-9988',
      committeeMembers: ['Private Name'],
      nested: {
        milestoneRef: 'MS-01',
        privatePhone: '9876543210',
        aadhaarNumber: '1234 5678 9012',
      },
    };

    const { record, redactedFields } = stripProtectedFields(rawRecord);

    expect(record.id).toBe('RPT-TEST-1');
    expect(record.nested.milestoneRef).toBe('MS-01');
    expect(record).not.toHaveProperty('bidBreakdown');
    expect(record).not.toHaveProperty('unitRates');
    expect(record).not.toHaveProperty('bankGuaranteeRef');
    expect(record).not.toHaveProperty('committeeMembers');
    expect(record.nested).not.toHaveProperty('privatePhone');
    expect(record.nested).not.toHaveProperty('aadhaarNumber');
    expect(redactedFields).toEqual(
      expect.arrayContaining([
        'bidBreakdown',
        'unitRates',
        'bankGuaranteeRef',
        'committeeMembers',
        'nested.privatePhone',
        'nested.aadhaarNumber',
      ])
    );
    expect(rawRecord).toHaveProperty('bidBreakdown');
  });

  it('neutralizes CSV formula injection prefixes and quotes special characters', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+cmd|"/C calc"!A0')).toBe('"\'+cmd|""/C calc""!A0"');
    expect(escapeCsvCell('-1+2')).toBe('"\'-1+2"');
    expect(escapeCsvCell('@RISK')).toBe('"\'@RISK"');
    expect(escapeCsvCell('Normal, text')).toBe('"Normal, text"');
    expect(escapeCsvCell(null)).toBe('""');

    const csv = buildCsvDocument(['A', 'B'], [['=1+1', 'ok']], ['Disclaimer line']);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('"Disclaimer line"');
    expect(lines[1]).toBe('"A","B"');
    expect(lines[2]).toBe('"\'=1+1","ok"');
  });
});
