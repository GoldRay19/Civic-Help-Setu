import { describe, expect, it } from 'vitest';
import {
  cleanPortalUrlForShare,
  csvEscapeCell,
  isOfficialAuthorityUrl,
  isSafeHttpsUrl,
  redactSensitiveText,
} from './privacy.js';
import {
  computeEffectiveStatus,
  isValidIsoDate,
  validateSourceRecordInput,
  validateStagingBundle,
} from './schema.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
  STORAGE_KEY,
} from './storage.js';

describe('SHG Navigator privacy, schema, and storage (#7296)', () => {
  it('redacts Aadhaar, PAN, phone, email, OTP, IFSC, UPI, bank account, and SHG refs', () => {
    const sample =
      'Name Asha, phone +91 9876543210, email asha@example.org, PAN ABCDE1234F, Aadhaar 2345 6789 0123, OTP: 123456, IFSC HDFC0001234, UPI asha@oksbi, a/c 123456789012, ref SHG-2026-0091.';
    const { sanitized, redactionCount } = redactSensitiveText(sample);
    expect(redactionCount).toBeGreaterThanOrEqual(5);
    expect(sanitized).not.toContain('9876543210');
    expect(sanitized).not.toContain('asha@example.org');
    expect(sanitized).not.toContain('ABCDE1234F');
    expect(sanitized).not.toContain('2345 6789 0123');
    expect(sanitized).not.toContain('123456');
    expect(sanitized).not.toContain('HDFC0001234');
    expect(sanitized).not.toContain('asha@oksbi');
    expect(sanitized).not.toContain('123456789012');
    expect(sanitized).not.toContain('SHG-2026-0091');
  });

  it('validates HTTPS URLs and official Indian authority domains safely', () => {
    expect(isSafeHttpsUrl('https://www.pib.gov.in/test?id=1')).toBe(true);
    expect(isSafeHttpsUrl('http://www.pib.gov.in/')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('https://user:pass@example.com/')).toBe(false);

    expect(isOfficialAuthorityUrl('https://www.pib.gov.in/')).toBe(true);
    expect(isOfficialAuthorityUrl('https://cms.rbi.org.in/')).toBe(true);
    expect(isOfficialAuthorityUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isOfficialAuthorityUrl('https://www.umed.in/')).toBe(false);

    expect(cleanPortalUrlForShare('https://www.pib.gov.in/page?token=abc#sec')).toBe(
      'https://www.pib.gov.in/page'
    );
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(csvEscapeCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(csvEscapeCell('+1+2')).toBe(`"'+1+2"`);
    expect(csvEscapeCell('@cmd')).toBe(`"'@cmd"`);
    expect(csvEscapeCell('normal "quoted"')).toBe(`"normal ""quoted"""`);
  });

  it('enforces strict calendar dates, freshness, expiry, and schema rules', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);

    expect(
      computeEffectiveStatus(
        { status: 'verified', category: 'credit_support', lastVerifiedDate: '2026-01-01' },
        '2026-12-29'
      )
    ).toBe('stale');

    expect(
      computeEffectiveStatus(
        { status: 'verified', category: 'grievance', lastVerifiedDate: '2026-08-01' },
        '2026-12-29'
      )
    ).toBe('stale');

    expect(
      computeEffectiveStatus(
        { status: 'verified', category: 'subsidy', periodEndsOn: '2026-09-30', continuationConfirmed: false },
        '2026-12-29'
      )
    ).toBe('expired');

    const bad = validateSourceRecordInput({
      id: 'BAD ID',
      title: 'Hi',
      category: 'nope',
      jurisdiction: '',
      area: 'space',
      authority: '',
      status: 'verified',
      sourceUrl: 'javascript:void(0)',
      lastVerifiedDate: '',
      summary: 'short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.id).toBeTruthy();
    expect(bad.errors.sourceUrl).toBeTruthy();
    expect(bad.errors.lastVerifiedDate).toBeTruthy();

    const dup = validateStagingBundle({
      records: [
        {
          id: 'dup-id-1',
          title: 'Valid Record One',
          category: 'formation',
          jurisdiction: 'Central',
          area: 'rural',
          authority: 'MoRD',
          sourceUrl: 'https://www.pib.gov.in/',
          status: 'verified',
          lastVerifiedDate: '2026-12-07',
          summary: 'Valid summary description for duplicate check.',
        },
        {
          id: 'dup-id-1',
          title: 'Valid Record Two',
          category: 'formation',
          jurisdiction: 'Central',
          area: 'rural',
          authority: 'MoRD',
          sourceUrl: 'https://www.pib.gov.in/',
          status: 'verified',
          lastVerifiedDate: '2026-12-07',
          summary: 'Valid summary description for duplicate check.',
        },
      ],
    });
    expect(dup.valid).toBe(false);
    expect(dup.error).toMatch(/duplicate/i);
  });

  it('persists, redacts on save, and recovers from corrupt storage safely', () => {
    clearNavigatorState();
    saveNavigatorState({
      checklistDoneIds: ['chk-panchasutra-books'],
      followUpNotes: 'Call 9876543210 regarding SHG-2026-1122',
      customRecords: null,
      adminAuditLog: [],
    });
    const loaded = loadNavigatorState();
    expect(loaded.recovered).toBe(false);
    expect(loaded.state.checklistDoneIds).toContain('chk-panchasutra-books');
    expect(loaded.state.followUpNotes).not.toContain('9876543210');

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{broken json');
      const recovered = loadNavigatorState();
      expect(recovered.recovered).toBe(true);
    }
    clearNavigatorState();
  });
});
