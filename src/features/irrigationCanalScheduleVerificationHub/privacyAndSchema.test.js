import { describe, expect, it } from 'vitest';
import {
  hasPotentialPii,
  isAllowlistedOfficialUrl,
  isSafeEmergencyTel,
  redactSensitiveText,
  sanitizeCsvCell,
  scrubControlChars,
} from './privacy.js';
import {
  diffDaysUtc,
  isValidIsoDate,
  validateCommunityObservationDraft,
  validateNoticeDraft,
  validateVerificationNoteDraft,
} from './schema.js';

describe('privacy safeguards', () => {
  it('accepts only HTTPS allowlisted official government URLs', () => {
    expect(isAllowlistedOfficialUrl('https://wrd.maharashtra.gov.in/notice')).toBe(true);
    expect(isAllowlistedOfficialUrl('https://cwc.gov.in/')).toBe(true);
    expect(isAllowlistedOfficialUrl('https://example.nic.in/doc.pdf')).toBe(true);
    expect(isAllowlistedOfficialUrl('http://wrd.maharashtra.gov.in/')).toBe(false);
    expect(isAllowlistedOfficialUrl('https://example.com/fake.gov.in')).toBe(false);
    expect(isAllowlistedOfficialUrl('https://user:pass@cwc.gov.in/')).toBe(false);
    expect(isAllowlistedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowlistedOfficialUrl('not-a-url')).toBe(false);
  });

  it('validates emergency tel: links safely', () => {
    expect(isSafeEmergencyTel('tel:112')).toBe(true);
    expect(isSafeEmergencyTel('tel:18001801551')).toBe(true);
    expect(isSafeEmergencyTel('javascript:alert(1)')).toBe(false);
    expect(isSafeEmergencyTel('https://example.com')).toBe(false);
  });

  it('redacts Aadhaar, PAN, IFSC, phone, email, GPS, parcel IDs, and labeled names', () => {
    const sample =
      'Farmer: Ramesh Kumar phone 9876543210 Aadhaar 1234 5678 9012 PAN ABCDE1234F IFSC SBIN0001234 mail test@example.com GPS 19.0760, 72.8777 Khasra No. 45/2';
    const result = redactSensitiveText(sample);
    expect(result.hadRedactions).toBe(true);
    expect(result.text).toContain('[REDACTED-NAME]');
    expect(result.text).toContain('[REDACTED-PHONE]');
    expect(result.text).toContain('[REDACTED-AADHAAR]');
    expect(result.text).toContain('[REDACTED-PAN]');
    expect(result.text).toContain('[REDACTED-IFSC]');
    expect(result.text).toContain('[REDACTED-EMAIL]');
    expect(result.text).toContain('[REDACTED-GPS]');
    expect(result.text).toContain('[REDACTED-PARCEL]');
    expect(result.text).not.toContain('9876543210');
    expect(hasPotentialPii('Normal neutral canal observation at tail reach.')).toBe(false);
  });

  it('neutralizes CSV formula injection (CWE-1236) and strips control chars', () => {
    expect(sanitizeCsvCell('=CMD|calc')).toBe(`"'=CMD|calc"`);
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe(`"'+SUM(A1:A2)"`);
    expect(sanitizeCsvCell('@HYPERLINK("http://x")')).toBe(`"'@HYPERLINK(""http://x"")"`);
    expect(sanitizeCsvCell('-10+20')).toBe(`"'-10+20"`);
    expect(sanitizeCsvCell('Normal text')).toBe('"Normal text"');
    expect(scrubControlChars('ab\x00cd\x07ef')).toBe('abcdef');
  });
});

describe('schema validation', () => {
  it('validates real ISO calendar dates and UTC day diffs', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(diffDaysUtc('2026-12-19', '2026-12-29')).toBe(10);
    expect(diffDaysUtc('invalid', '2026-12-29')).toBeNull();
  });

  it('rejects non-official URLs and short summaries in notice correction drafts', () => {
    const bad = validateNoticeDraft(
      {
        canalSystemId: 'mh-mula-left',
        issueType: 'broken_official_link',
        officialUrl: 'https://evil.example.com/fake',
        noticeDate: 'bad-date',
        summary: 'short',
      },
      isAllowlistedOfficialUrl,
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const good = validateNoticeDraft(
      {
        canalSystemId: 'mh-mula-left',
        issueType: 'newer_notice_published',
        officialUrl: 'https://wrd.maharashtra.gov.in/new-order',
        noticeDate: '2026-12-28',
        summary: 'Newer rotation PDF published with updated discharge dates.',
      },
      isAllowlistedOfficialUrl,
    );
    expect(good.valid).toBe(true);
  });

  it('validates community observation and personal verification note drafts', () => {
    expect(
      validateCommunityObservationDraft({
        canalSystemId: 'mh-mula-left',
        category: 'water_not_reached',
        reach: 'tail',
        observedDate: '2026-12-28',
        note: 'No flow observed at tail distributary point during afternoon window.',
      }).valid,
    ).toBe(true);

    expect(
      validateCommunityObservationDraft({
        canalSystemId: 'mh-mula-left',
        category: 'invalid',
        reach: 'invalid',
        observedDate: 'bad',
        note: 'tiny',
      }).valid,
    ).toBe(false);

    expect(validateVerificationNoteDraft({ note: 'ok' }).valid).toBe(false);
    expect(
      validateVerificationNoteDraft({ note: 'Confirm notice board copy Friday' }).valid,
    ).toBe(true);
  });
});
