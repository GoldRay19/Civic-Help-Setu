import { describe, expect, it } from 'vitest';
import {
  containsSensitivePatterns,
  escapeCsvCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
} from './privacy.js';
import {
  daysBetweenIsoDates,
  isValidIsoDate,
  validateApplicationEntry,
  validateCorrectionDraft,
  validateEligibilityInput,
  validateSourceRecord,
} from './schema.js';

describe('privacy helpers', () => {
  it('redacts Aadhaar, PAN, phone, email, OTP, IFSC, UPI, bank accounts, address, and BOCW IDs', () => {
    const raw =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone +91 9876543210, email user@example.org, ' +
      'OTP: 482910, IFSC SBIN0001234, UPI worker@ybl, account 12345678901234, ' +
      'Flat No 42B, ref BOCW-2026-998877, HTML <script>alert(1)</script>';
    const clean = redactSensitiveText(raw);

    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('user@example.org');
    expect(clean).not.toContain('482910');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('worker@ybl');
    expect(clean).not.toContain('12345678901234');
    expect(clean).not.toContain('Flat No 42B');
    expect(clean).not.toContain('BOCW-2026-998877');
    expect(clean).not.toContain('<script>');
    expect(containsSensitivePatterns(raw)).toBe(true);
    expect(containsSensitivePatterns('Renewal submitted at district office')).toBe(false);
  });

  it('allows only credential-free https:// URLs and strips query/fragment strings', () => {
    expect(safeOfficialHttpsUrl('https://mahabocw.in/schemes?foo=bar#top')).toBe('https://mahabocw.in/schemes');
    expect(safeOfficialHttpsUrl('http://mahabocw.in/')).toBe('');
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialHttpsUrl('https://user:pass@mahabocw.in/')).toBe('');
    expect(safeOfficialHttpsUrl('')).toBe('');
  });

  it('neutralizes spreadsheet formula injection in CSV cells', () => {
    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(escapeCsvCell('+cmd')).toBe('"\'+cmd"');
    expect(escapeCsvCell('-10')).toBe('"\'-10"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell('Safe "note"')).toBe('"Safe ""note"""');
  });
});

describe('schema validators', () => {
  it('validates real ISO calendar dates accurately', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(daysBetweenIsoDates('2026-12-01', '2026-12-30')).toBe(29);
    expect(daysBetweenIsoDates('bad', '2026-12-30')).toBeNull();
  });

  it('validates source records, eligibility inputs, tracker entries, and correction drafts', () => {
    expect(
      validateSourceRecord({
        id: 's1',
        title: 'Test Source',
        authority: 'Board',
        jurisdiction: 'Maharashtra',
        dataStatus: 'verified',
        dataKind: 'official_reference',
        lastVerifiedDate: '2026-12-30',
      }).valid
    ).toBe(true);
    expect(validateSourceRecord({ id: '', dataStatus: 'bogus', lastVerifiedDate: '2026-02-30' }).valid).toBe(false);

    expect(
      validateEligibilityInput({
        boardId: 'maharashtra',
        benefitType: 'registration',
        registrationStatus: 'unregistered',
        age: '10',
        workDaysLast12Months: '400',
        unpaidContributionMonths: '-1',
      }).valid
    ).toBe(false);

    expect(
      validateApplicationEntry(
        {
          label: 'Hi',
          boardId: 'invalid',
          benefitType: 'registration',
          stage: 'submitted',
          submittedDate: '2026-12-20',
          lastCheckedDate: '2026-12-10',
        },
        ['maharashtra']
      ).valid
    ).toBe(false);

    expect(
      validateCorrectionDraft({
        issueType: 'outdated_link',
        summary: 'Short',
        officialUrl: 'http://insecure.gov.in',
      }).valid
    ).toBe(false);

    expect(
      validateCorrectionDraft({
        issueType: 'outdated_link',
        summary: 'The renewal fee circular link moved to a new path.',
        officialUrl: 'https://mahabocw.in/',
      }).valid
    ).toBe(true);
  });
});
