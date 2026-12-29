import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, SAMPLE_ASSET_RECORDS } from './catalog.js';
import {
  escapeCsvCell,
  findDisallowedUploadKeys,
  inspectPrivacyFindings,
  maskAcknowledgementRef,
  redactFreeText,
  scrubRecordForPublicShare,
} from './privacy.js';
import {
  diffIsoDays,
  isOfficialGovernmentUrl,
  isValidIsoDate,
  validateAssetCode,
  validateSourceRecord,
} from './schema.js';

describe('schema validation', () => {
  it('validates real ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(diffIsoDays('2026-12-20', '2026-12-29')).toBe(9);
  });

  it('enforces strictly HTTPS official government URLs and blocks spoofed domains', () => {
    expect(isOfficialGovernmentUrl('https://mohua.gov.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('https://mcdonline.nic.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('https://www.kmcgov.in')).toBe(true);
    expect(isOfficialGovernmentUrl('http://mohua.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://pgportal.gov.in.evil.com/')).toBe(false);
    expect(isOfficialGovernmentUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovernmentUrl('https://user:pass@mohua.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://fakekmcgov.in/')).toBe(false);
  });

  it('validates public asset stencil codes and blocks personal identifiers', () => {
    expect(validateAssetCode('').valid).toBe(true);
    expect(validateAssetCode('w14 p08')).toEqual({
      valid: true,
      normalized: 'W14-P08',
      error: '',
    });
    expect(validateAssetCode('FDR-102/A#3').valid).toBe(true);
    expect(validateAssetCode('9876543210').valid).toBe(false);
    expect(validateAssetCode('1234 5678 9012').valid).toBe(false);
    expect(validateAssetCode('ABCDE1234F').valid).toBe(false);
    expect(validateAssetCode('person@example.com').valid).toBe(false);
    expect(validateAssetCode('A'.repeat(45)).valid).toBe(false);
  });

  it('validates every catalog source entry conforms to the schema contract', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });
});

describe('privacy & redaction safeguards', () => {
  it('masks acknowledgement references keeping at most the last 3 alphanumeric characters', () => {
    expect(maskAcknowledgementRef('')).toBe('');
    expect(maskAcknowledgementRef('GCC-2026-98431X')).toBe('[MASKED_ACK:***31X]');
    expect(maskAcknowledgementRef('AB')).toBe('[MASKED_ACK:***]');
    expect(maskAcknowledgementRef('[MASKED_ACK:***19A]')).toBe('[MASKED_ACK:***19A]');
  });

  it('redacts Aadhaar, PAN, phone, email, UPI, IFSC, OTP, bank numbers, GPS, and reporter labels', () => {
    const raw =
      'Name: Sample Citizen, phone 9876543210, email test@example.org, Aadhaar 2345 6789 0123, PAN ABCDE1234F, UPI user@okaxis, IFSC SBIN0001234, OTP: 482910, acct 4111222233334444, loc 19.0760, 72.8777, ticket: BMC-991234, flat: 402';
    const scrubbed = redactFreeText(raw);
    expect(scrubbed).not.toContain('9876543210');
    expect(scrubbed).not.toContain('test@example.org');
    expect(scrubbed).not.toContain('2345 6789 0123');
    expect(scrubbed).not.toContain('ABCDE1234F');
    expect(scrubbed).not.toContain('user@okaxis');
    expect(scrubbed).not.toContain('SBIN0001234');
    expect(scrubbed).not.toContain('482910');
    expect(scrubbed).not.toContain('4111222233334444');
    expect(scrubbed).not.toContain('19.0760');
    expect(scrubbed).not.toContain('BMC-991234');
    expect(scrubbed).not.toContain('Sample Citizen');
    expect(scrubbed).not.toContain('402');

    const inspected = inspectPrivacyFindings('Call 9876543210 near 12.9716, 77.5946');
    expect(inspected.changed).toBe(true);
    expect(inspected.findings).toContain('Phone number');
    expect(inspected.findings).toContain('GPS coordinates');
    expect(redactFreeText('Track the official receipt deadline and reference date')).toBe(
      'Track the official receipt deadline and reference date'
    );
    expect(redactFreeText('docket 98712A filed')).toBe('[MASKED_ACK_REF] filed');
  });

  it('blocks disallowed upload keys and neutralizes CSV formula injection', () => {
    expect(
      findDisallowedUploadKeys({ wardLabel: 'W1', photo: 'data.jpg', exif: '{lat:1}' })
    ).toEqual(['photo', 'exif']);
    expect(findDisallowedUploadKeys({ wardLabel: 'W1', photo: '' })).toEqual([]);
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe(`"'=CMD|""/C calc""!A0"`);
    expect(escapeCsvCell('+1+1')).toBe(`"'+1+1"`);
    expect(escapeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
  });

  it('ensures synthetic sample records contain no unredacted personal details', () => {
    for (const sample of SAMPLE_ASSET_RECORDS) {
      expect(sample.dataKind).toBe('synthetic_sample');
      const finding = inspectPrivacyFindings(
        `${sample.wardLabel} ${sample.corridorLabel} ${sample.landmarkNote} ${sample.summaryNote}`
      );
      expect(finding.findings, sample.id).toEqual([]);
      const scrubbed = scrubRecordForPublicShare(sample);
      expect(scrubbed.maskedAckRef).toBe(sample.maskedAckRef);
    }
  });
});
