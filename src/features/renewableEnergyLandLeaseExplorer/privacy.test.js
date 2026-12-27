import { describe, expect, it } from 'vitest';
import { GLOSSARY_TERMS, PROJECTS } from './dataset.js';
import {
  assertNoPrivateLandownerData,
  containsPrivateLandownerData,
  formatCsvRow,
  neutralizeFormulaCell,
  redactSensitiveText,
  sanitizePublicSummary,
} from './privacy.js';

describe('privacy safeguards — keeping private landowner data out (#6209)', () => {
  it('ensures the built-in dataset and glossary contain zero private landowner data', () => {
    expect(assertNoPrivateLandownerData(PROJECTS)).toBe(true);
    expect(assertNoPrivateLandownerData(GLOSSARY_TERMS)).toBe(true);
  });

  it('detects forbidden private landowner keys and unredacted personal identifiers', () => {
    const violations = containsPrivateLandownerData({
      parcels: [
        {
          landownerName: 'Private Person',
          mobile: '9876543210',
          note: 'Contact owner@example.org Aadhaar 1234 5678 9012 PAN ABCDE1234F',
        },
      ],
    });
    expect(violations.length).toBeGreaterThanOrEqual(4);
    expect(() => assertNoPrivateLandownerData({ aadhaar: '123456789012' })).toThrow(
      /Private landowner data blocked/i
    );
  });

  it('redacts sensitive identifiers in user-entered consultation notes', () => {
    const scrubbed = redactSensitiveText(
      'Landowner: Ramesh Kumar, phone +91 98765 43210, email test@example.com, Aadhaar 1111 2222 3333, PAN ABCDE1234F, IFSC SBIN0001234, Account: 12345678901234'
    );
    expect(scrubbed).toContain('[REDACTED-IDENTITY]');
    expect(scrubbed).toContain('[REDACTED-PHONE]');
    expect(scrubbed).toContain('[REDACTED-EMAIL]');
    expect(scrubbed).toContain('[REDACTED-AADHAAR]');
    expect(scrubbed).toContain('[REDACTED-PAN]');
    expect(scrubbed).toContain('[REDACTED-IFSC]');
    expect(scrubbed).toContain('[REDACTED-ACCOUNT]');
    expect(scrubbed).not.toContain('98765');
    expect(scrubbed).not.toContain('test@example.com');
    expect(scrubbed).not.toContain('ABCDE1234F');
  });

  it('strips unexpected private fields and hides undisclosed lease numbers in public summaries', () => {
    const summary = sanitizePublicSummary({
      id: 'test-1',
      name: 'Demo Solar',
      technology: 'solar_utility',
      district: 'Pune',
      developer: 'Dev Co',
      approvingAuthority: 'Authority',
      capacityValue: 10,
      capacityUnit: 'MW',
      ownerName: 'SHOULD NOT LEAK',
      parcels: [
        {
          id: 'p1',
          phaseId: 'ph-1',
          publicNoticeRef: 'PUB-1',
          ownershipType: 'private',
          landownerName: 'SHOULD NOT LEAK',
          originalArea: 10,
          originalUnit: 'hectares',
          areaHectares: 10,
        },
      ],
      leaseDisclosure: {
        disclosureStatus: 'not_disclosed',
        termYears: 99,
        annualPaymentInr: 99999,
      },
      sourceRecord: { jurisdiction: 'IN-MH' },
      editorialExplanation: 'Safe explanation',
    });

    expect(JSON.stringify(summary)).not.toContain('SHOULD NOT LEAK');
    expect(summary.leaseDisclosure.termYears).toBeNull();
    expect(summary.leaseDisclosure.annualPaymentInr).toBeNull();
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(neutralizeFormulaCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(neutralizeFormulaCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(formatCsvRow(['=1+1', 'Safe "Text"'])).toBe(`"'=1+1","Safe ""Text"""`);
  });
});
