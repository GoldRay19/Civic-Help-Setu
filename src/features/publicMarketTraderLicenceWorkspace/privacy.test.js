import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  inspectSensitiveIdentifiers,
  isVerifiedOfficialGovUrl,
  maskDocumentReference,
  redactCaseForExport,
  redactTextForExport,
  sanitizeExportObject,
} from './privacy.js';

describe('Public Market Trader Licence Privacy & Redaction (#5509)', () => {
  it('detects and redacts personal, bank, and tax identifiers in free text', () => {
    const raw =
      'Trader: Ramesh Verma, S/o Mohan Verma, Phone 9876543210, Email ramesh@example.in, Aadhaar 1234 5678 9012, PAN ABCDE1234F, GSTIN 07ABCDE1234F1Z5, TAN DELM12345A, Bank Account 123456789012, IFSC SBIN0000300, UPI ramesh@okicici';

    const scan = inspectSensitiveIdentifiers(raw);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.groups).toEqual(expect.arrayContaining(['personal', 'bank', 'tax']));

    const redacted = redactTextForExport(raw, { knownPersonalNames: ['Ramesh Verma'] });
    expect(redacted).not.toContain('Ramesh Verma');
    expect(redacted).not.toContain('Mohan Verma');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('ramesh@example.in');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('07ABCDE1234F1Z5');
    expect(redacted).not.toContain('DELM12345A');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('SBIN0000300');
    expect(redacted).not.toContain('ramesh@okicici');
    expect(redacted).toContain('[REDACTED-NAME]');
    expect(redacted).toContain('[REDACTED-PHONE]');
    expect(redacted).toContain('[REDACTED-EMAIL]');
    expect(redacted).toContain('[REDACTED-AADHAAR]');
    expect(redacted).toContain('[REDACTED-GSTIN]');
    expect(redacted).toContain('[REDACTED-TAN]');
    expect(redacted).toContain('[REDACTED-UPI]');
  });

  it('redacts labeled TIN, PTIN, residential address, and UTR references', () => {
    const raw =
      'TIN: 09123456789, UTR: UTR9988776655, Residential Address: 42 Bazaar Lane, Delhi';
    const redacted = redactTextForExport(raw);
    expect(redacted).not.toContain('09123456789');
    expect(redacted).not.toContain('UTR9988776655');
    expect(redacted).not.toContain('42 Bazaar Lane');
    expect(redacted).toContain('[REDACTED-TAX-ID]');
    expect(redacted).toContain('[REDACTED-BANK-REF]');
    expect(redacted).toContain('[REDACTED-ADDRESS]');
  });

  it('masks document and receipt references while preserving structure', () => {
    expect(maskDocumentReference('MCD/CH/2025/9012')).toBe('MCD/***/***/***12');
    expect(maskDocumentReference('')).toBe('REF-UNSPECIFIED');
  });

  it('sanitizes structured export objects and redacts nested case records', () => {
    const sanitized = sanitizeExportObject(
      {
        traderName: 'Sunita Kamble',
        gstin: '27ABCDE1234F1Z2',
        bankAccount: '998877665544',
        note: 'Paid via IFSC HDFC0001234 by Sunita Kamble',
      },
      ['Sunita Kamble'],
    );

    expect(sanitized.gstin).toBe('[REDACTED-IDENTIFIER]');
    expect(sanitized.bankAccount).toBe('[REDACTED-IDENTIFIER]');
    expect(sanitized.note).not.toContain('HDFC0001234');
    expect(sanitized.note).not.toContain('Sunita Kamble');

    const safeCase = redactCaseForExport({
      caseId: 'TEST-1',
      traderName: 'Asha Tiwari',
      personalTaxNote: 'PAN ABCDE9876K / Bank 998877665544',
      renewalNotice: {
        noticeRef: 'LMC/BZR/2025/1904',
        assessmentBasis: 'Issued to Asha Tiwari with PAN ABCDE9876K',
      },
      receipts: [
        {
          receiptRef: 'LMC/CH/2025/0411',
          notes: 'UPI asha@ybl',
        },
      ],
    });

    expect(safeCase.traderName).toBe('[REDACTED-TRADER-NAME]');
    expect(safeCase.personalTaxNote).toBe('[REDACTED-PERSONAL-BANK-TAX-ID]');
    expect(safeCase.renewalNotice.assessmentBasis).not.toContain('Asha Tiwari');
    expect(safeCase.renewalNotice.assessmentBasis).not.toContain('ABCDE9876K');
    expect(safeCase.receipts[0].notes).toBe('UPI [REDACTED-UPI]');
  });

  it('neutralizes CSV formula injection prefixes and verifies official government HTTPS URLs', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell('@evil')).toBe("'@evil");

    expect(isVerifiedOfficialGovUrl('https://mcdonline.nic.in/')).toBe(true);
    expect(isVerifiedOfficialGovUrl('https://pgms.delhi.gov.in/')).toBe(true);
    expect(isVerifiedOfficialGovUrl('http://mcdonline.nic.in/')).toBe(false);
    expect(isVerifiedOfficialGovUrl('https://unverified-broker.example.com/')).toBe(false);
    expect(isVerifiedOfficialGovUrl('javascript:alert(1)')).toBe(false);
  });
});
