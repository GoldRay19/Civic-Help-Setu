import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  isIsoDateString,
  isSafeOfficialGovUrl,
  validateComplaintDraft,
  validateDealerLookupInput,
  validateSourceRecord,
} from './schema.js';
import {
  csvCell,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeDraftForLocalStorage,
  scanSensitiveInput,
} from './privacy.js';
import { OFFICIAL_SOURCES, SAMPLE_DEALER_FIXTURES } from './catalog.js';

describe('schema validation & URL safety (#6449)', () => {
  it('accepts only strict HTTPS .gov.in and .nic.in URLs without credentials', () => {
    expect(isSafeOfficialGovUrl('https://seedtrace.gov.in/')).toBe(true);
    expect(isSafeOfficialGovUrl('https://urvarak.nic.in/')).toBe(true);
    expect(isSafeOfficialGovUrl('https://dbtagriculture.bihar.gov.in/Licence/')).toBe(true);

    expect(isSafeOfficialGovUrl('http://seednet.gov.in/')).toBe(false);
    expect(isSafeOfficialGovUrl('https://example.com/')).toBe(false);
    expect(isSafeOfficialGovUrl('https://fake-gov.in.evil.com/')).toBe(false);
    expect(isSafeOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialGovUrl('https://user:pass@seedtrace.gov.in/')).toBe(false);
    expect(isSafeOfficialGovUrl('https://.gov.in/')).toBe(false);
  });

  it('validates real calendar ISO dates accurately', () => {
    expect(isIsoDateString('2026-12-29')).toBe(true);
    expect(isIsoDateString('2026-02-29')).toBe(false);
    expect(isIsoDateString('29-12-2026')).toBe(false);
    expect(isIsoDateString('')).toBe(false);
  });

  it('validates every cataloged official source record has complete provenance metadata', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.complete, `Source ${source.id} missing: ${check.missingFields.join(',')}`).toBe(
        true,
      );
      if (source.url !== null) {
        expect(isSafeOfficialGovUrl(source.url), `Unsafe URL on ${source.id}`).toBe(true);
      }
    }
  });

  it('validates dealer lookup inputs and rejects missing state or oversized reference', () => {
    expect(validateDealerLookupInput({ stateCode: 'MH', inputType: 'seeds', licenceRef: 'SYN-1' }).valid).toBe(true);
    const bad = validateDealerLookupInput({ stateCode: '', inputType: 'invalid', licenceRef: 'X'.repeat(70) });
    expect(bad.valid).toBe(false);
    expect(bad.errors.stateCode).toBeTruthy();
    expect(bad.errors.inputType).toBeTruthy();
    expect(bad.errors.licenceRef).toBeTruthy();
  });

  it('validates complaint drafts including future dates and negative prices', () => {
    const valid = validateComplaintDraft({
      stateCode: 'BR',
      district: 'Sample District',
      inputType: 'fertilizers',
      categoryId: 'denial_of_receipt',
      productName: 'DAP 18-46-0',
      summary: 'Dealer declined to issue Form M or e-POS printed slip at counter.',
      incidentDate: DEFAULT_REFERENCE_DATE,
      listedPrice: 1350,
      chargedPrice: 1500,
    });
    expect(valid.valid).toBe(true);

    const invalid = validateComplaintDraft({
      stateCode: '',
      district: 'A',
      inputType: 'other',
      categoryId: 'unknown',
      productName: 'X',
      summary: 'Too short',
      incidentDate: '2099-01-01',
      listedPrice: -10,
      chargedPrice: 2000000,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.stateCode).toBeTruthy();
    expect(invalid.errors.district).toBeTruthy();
    expect(invalid.errors.inputType).toBeTruthy();
    expect(invalid.errors.categoryId).toBeTruthy();
    expect(invalid.errors.productName).toBeTruthy();
    expect(invalid.errors.summary).toBeTruthy();
    expect(invalid.errors.incidentDate).toBeTruthy();
    expect(invalid.errors.listedPrice).toBeTruthy();
    expect(invalid.errors.chargedPrice).toBeTruthy();
  });
});

describe('privacy guardrails & zero real PII (#6449)', () => {
  it('detects and redacts synthetic personal identifiers without echoing raw matches', () => {
    const syntheticInput =
      'Call 9876543210, Aadhaar 2345 6789 0123, PAN ABCDE1234F, email farmer@example.test, UPI user@ybl, IFSC SBIN0001234, acct 12345678901234, OTP 9999';
    const scan = scanSensitiveInput(syntheticInput);
    expect(scan.hasSensitiveData).toBe(true);
    const types = scan.findings.map((f) => f.type);
    expect(types).toEqual(
      expect.arrayContaining(['aadhaar', 'pan', 'ifsc', 'bank_account', 'upi', 'email', 'mobile', 'secret_keyword']),
    );
    expect(JSON.stringify(scan)).not.toContain('9876543210');
    expect(JSON.stringify(scan)).not.toContain('ABCDE1234F');

    const redacted = redactSensitiveText(syntheticInput);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('farmer@example.test');
    expect(redacted).not.toContain('user@ybl');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('12345678901234');
    expect(redacted).toContain('[REDACTED-PHONE]');
    expect(redacted).toContain('[REDACTED-AADHAAR]');
    expect(redacted).toContain('[REDACTED-PAN]');
    expect(redacted).toContain('[REDACTED-EMAIL]');
    expect(redacted).toContain('[REDACTED-UPI]');
  });

  it('masks reference codes and sanitizes drafts before local storage', () => {
    expect(maskReferenceCode('SYN-MH-2026-0001', 4)).toContain('0001');
    expect(maskReferenceCode('SYN-MH-2026-0001', 4)).not.toContain('SYN-MH');
    expect(maskReferenceCode('123', 4)).toBe('***');
    expect(maskReferenceCode('')).toBe('');

    const { sanitized, redactionApplied } = sanitizeDraftForLocalStorage({
      id: 'd1',
      stateCode: 'MH',
      district: 'Sample District',
      inputType: 'fertilizers',
      categoryId: 'denial_of_receipt',
      shopLabel: 'Shop near bus stand',
      productName: 'Urea 45 kg',
      licenceRef: 'MH-LIC-99887766',
      batchOrLot: 'LOT-AB12-9012',
      acknowledgementRef: 'ACK-2026-5544',
      summary: 'Refused receipt; contact 9876543210 given verbally.',
      checkedEvidence: ['invoice_or_memo', 'invoice_or_memo'],
    });
    expect(redactionApplied).toBe(true);
    expect(sanitized.licenceRefMasked).toBe('***********7766');
    expect(sanitized.batchOrLotMasked).toBe('*********9012');
    expect(sanitized.acknowledgementRefMasked).toBe('*********5544');
    expect(sanitized.summary).toContain('[REDACTED-PHONE]');
    expect(sanitized.checkedEvidence).toEqual(['invoice_or_memo']);
  });

  it('neutralizes CSV spreadsheet formula injection prefixes', () => {
    expect(csvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(csvCell('+1+1')).toBe('"\'+1+1"');
    expect(csvCell('-2+3')).toBe('"\'-2+3"');
    expect(csvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(csvCell('\tformula')).toBe('"\'\tformula"');
    expect(csvCell('Plain text')).toBe('"Plain text"');
  });

  it('confirms synthetic dealer fixtures contain zero real personal identifiers', () => {
    for (const fixture of SAMPLE_DEALER_FIXTURES) {
      expect(fixture.isSyntheticSample).toBe(true);
      expect(fixture.licenceRef.startsWith('SYN-')).toBe(true);
      const scan = scanSensitiveInput(JSON.stringify(fixture));
      expect(scan.hasSensitiveData, `Unexpected PII pattern in ${fixture.id}`).toBe(false);
    }
  });
});
