import { describe, expect, it } from 'vitest';
import { ENDOWMENT_RECORDS } from './dataset.js';
import {
  assertPublicRecordSafe,
  buildQueryObjectionMemo,
  detectSensitiveContent,
  exportProvenanceCsv,
  neutralizeCsvCell,
  redactSensitiveText,
} from './privacy.js';

describe('privacy & site-security safeguards (#6221)', () => {
  it('confirms every bundled public record contains zero PII or sensitive site-security info', () => {
    for (const record of ENDOWMENT_RECORDS) {
      const check = assertPublicRecordSafe(record);
      expect(check.safe, `Unsafe record ${record.id}: ${check.violations.join('; ')}`).toBe(true);
    }
  });

  it('detects and redacts Indian PII and site-security phrases', () => {
    const raw =
      'Call 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, email user@example.org, IFSC SBIN0001234, account no: 123456789012, CCTV blind spot, alarm code, strongroom key custody, security guard roster, treasury transfer route.';
    const scan = detectSensitiveContent(raw);
    expect(scan.clean).toBe(false);
    expect(scan.piiFindings).toEqual(expect.arrayContaining(['aadhaar', 'pan', 'email', 'phone', 'ifsc', 'bank_account']));
    expect(scan.securityFindings.length).toBeGreaterThanOrEqual(4);

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).toContain('[REDACTED-SITE-SECURITY]');
  });

  it('rejects forbidden public keys in records', () => {
    const bad = { id: 'X', beneficiaryName: 'Private Person', cctvMap: 'north-corner' };
    const check = assertPublicRecordSafe(bad);
    expect(check.safe).toBe(false);
    expect(check.violations.some((v) => v.includes('beneficiaryName'))).toBe(true);
    expect(check.violations.some((v) => v.includes('cctvMap'))).toBe(true);
  });

  it('neutralizes CSV spreadsheet formula injection', () => {
    expect(neutralizeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(neutralizeCsvCell('+1+1')).toBe("'+1+1");
    expect(neutralizeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(neutralizeCsvCell('-10')).toBe("'-10");
    expect(neutralizeCsvCell('hello, "world"')).toBe('"hello, ""world"""');

    const csv = exportProvenanceCsv([
      {
        recordId: 'END-1',
        fieldPath: '=HYPERLINK("bad")',
        sourceRef: 'REF-1',
        sourceUrl: 'https://charity.maharashtra.gov.in/',
        extractionMethod: 'manual_transcription',
        extractedAt: '2026-12-20',
        verifiedByRole: 'Editor',
        lastVerifiedDate: '2026-12-20',
        confidenceNote: 'safe note',
      },
    ]);
    expect(csv).toContain("'=HYPERLINK");
  });

  it('builds a redacted offline query/objection memo under 4 KB', () => {
    const memo = buildQueryObjectionMemo({
      record: ENDOWMENT_RECORDS[0],
      submissionType: 'objection',
      topic: 'Clause 4 deadline check 9876543210',
      draftNote: 'My Aadhaar is 1234 5678 9012 and note CCTV blind spot.',
      applicantCategory: 'Member of the Public',
      preparedDate: '2026-12-26',
    });
    expect(memo.length).toBeLessThan(4000);
    expect(memo).toContain('LOCAL ONLY — NOT SUBMITTED');
    expect(memo).toContain('[REDACTED-PHONE]');
    expect(memo).toContain('[REDACTED-AADHAAR]');
    expect(memo).toContain('[REDACTED-SITE-SECURITY]');
  });
});
